using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.CompilerServices;

namespace Ew4.Core;

// One faction's land connections and field supply routes in a world snapshot.
public sealed partial class SupplyNetwork
{
    private static readonly ConditionalWeakTable<WorldState, ConcurrentDictionary<string, SupplyNetwork>> cache = new();
    private readonly WorldState world;
    private readonly string owner;
    private readonly HexMap map;
    private readonly int[] district, region;
    internal sealed record Route(int Source, int Group, int[] Path, bool Coastal = false);
    private const int FieldRange = 6, RelayRange = 9;
    private const int SeaRange = 9, ShoreRange = 2;
    private readonly Lazy<Distribution> distribution;
    private readonly Lazy<int[]>? storeGroups;
    private readonly int capitalCell;
    private sealed class Distribution
    {
        internal readonly int[] Groups;
        internal readonly List<Route>?[] Routes;
        internal readonly Dictionary<int,Dictionary<int,int[]>> Links = new();
        internal readonly HashSet<int> Large = new();
        internal Distribution(int size)
        {
            Groups = Enumerable.Range(0,size).ToArray();
            Routes = new List<Route>?[size];
        }
    }
    private readonly HashSet<int> fortTeaching = new();
    private readonly HashSet<int> blocked;
    private readonly Dictionary<int, float> economics = new();
    private readonly HashSet<int> logistics = new(), architects = new(), adjacentArchitects = new();
    private readonly Dictionary<int, UnitState> occupants = new();
    public HashSet<int> AdjacentUnits { get; }
    private readonly HashSet<string> landHosts;
    private readonly HashSet<int> leasedPorts;
    public int Home => Capital >= 0 ? RegionOfStore(Capital) : capitalCell >= 0 ? -3 : -1;
    public int Capital { get; }
    internal int DepositStore { get; }
    public static SupplyNetwork For(WorldState w, string owner) =>
        cache.GetValue(w, _ => new()).GetOrAdd(owner, id => new(w, id));

    private SupplyNetwork(WorldState w, string id)
    {
        world = w; owner = id; map = new(w.Width, w.Height);
        var faction = w.Factions.First(f => f.Id == id);
        var agreements=faction.Transit.Where(t=>TransitDiplomacy.Grants(w,faction,t)).ToArray();
        landHosts=agreements.Where(t=>t.Port<0).Select(t=>t.Host).Append(id).ToHashSet();
        leasedPorts=agreements.Where(t=>t.Port>=0).Select(t=>t.Port).ToHashSet();
        var districts = w.Jurisdictions!;
        district = districts.CellCenters.ToArray();
        // A port is outside the territorial partition. Connect it to adjacent friendly land.
        for (int i = 0; i < district.Length; i++)
        {
            if (district[i] >= 0 || (w.Cells[i].Owner != id && !leasedPorts.Contains(i)) || w.Cells[i].BuildingKind != "port") continue;
            district[i] = map.Within(i, 1).Select(n => districts.CellCenters[n])
                .Where(c => c >= 0).OrderByDescending(c=>w.Cells[c].Owner==w.Cells[i].Owner).ThenByDescending(c=>landHosts.Contains(w.Cells[c].Owner ?? "")).ThenBy(c=>c).DefaultIfEmpty(i).First();
        }
        region = Enumerable.Range(0, district.Length).ToArray();
        int Root(int i) { while (region[i] != i) { region[i] = region[region[i]]; i = region[i]; } return i; }
        foreach (var border in districts.Borders)
        {
            if (w.Cells[border.First].Owner != id || w.Cells[border.Second].Owner != id) continue;
            int a = Root(border.First), b = Root(border.Second);
            region[Math.Max(a,b)] = Math.Min(a,b);
        }
        for (int i = 0; i < region.Length; i++) region[i] = Root(i);
        capitalCell = faction.Capital?.Cell ?? faction.SupplyCapital ?? -1;
        Capital = capitalCell >= 0 && w.Cells[capitalCell].Owner == id ? StoreAt(capitalCell) : -1;
        // A captured capital cannot service the navy. A naval-only opening with no capital
        // retains the scenario's offshore treasury until it gains a foothold.
        DepositStore = Capital >= 0 || capitalCell < 0 ? Capital : Enumerable.Range(0,w.Cells.Count)
            .Where(i => w.Cells[i].Owner == owner && (TerritorialJurisdictions.IsCenter(w.Cells[i]) || w.Cells[i].BuildingKind == "port"))
            .Select(StoreAt).DefaultIfEmpty(-1).First();
        AdjacentUnits = w.Units.Where(u => u.Owner == id).SelectMany(u => map.Within(u.Cell,1)).ToHashSet();
        blocked = WorldUnitLayers.Surface(w).Where(u => u.Owner != id && WorldDiplomacy.Hostile(w,id,u.Owner,w.DiplomacyNeutralCamps))
            .Select(u => u.Cell).ToHashSet();
        foreach (var u in WorldUnitLayers.Surface(w).Where(u => u.Owner == id && u.CommanderId != null))
        {
            occupants.TryAdd(u.Cell, u);
            int d = OwnedDistrict(u.Cell);
            if (u.Combatant.TrainedSkill(30))
            {
                adjacentArchitects.UnionWith(map.Within(u.Cell,1));
                if (d >= 0) architects.Add(d);
            }
            if (d < 0) continue;
            if (u.Combatant.TrainedSkill(37)) fortTeaching.Add(d);
            if (u.Combatant.TrainedSkill(22)) logistics.Add(d);
            economics[d] = Math.Max(economics.GetValueOrDefault(d,1f), EconomicFactor(u));
        }
        distribution = new Lazy<Distribution>(() => BuildDistribution(false));
        unobstructed = new Lazy<Distribution>(() => BuildDistribution(true));
        // Simulated moves reconcile stock in many candidate worlds. Most only ask
        // which depots share food and never request a delivery path for a unit.
        if (WorldExecutionContext.ObservingAllCountries && w.Cells is FrozenWorldCells frozen)
            storeGroups = new(() => BuildStoreGroups(frozen));
    }

    private bool Passable(int cell) => world.Cells[cell].Terrain.CanTraverse() && !world.Cells[cell].Terrain.Sea;
    internal bool GuestSite(int cell) => world.Cells[cell].Owner != owner && (world.Cells[cell].BuildingKind=="port"
        ? leasedPorts.Contains(cell) : TerritorialJurisdictions.IsCenter(world.Cells[cell]) && landHosts.Contains(world.Cells[cell].Owner ?? ""));
    private bool Depot(int cell) => (world.Cells[cell].Owner == owner || GuestSite(cell)) && world.Cells[cell].BuildingConstructionTurns == 0
        && world.Cells[cell].BuildingKind is "city" or "industry" or "stable" or "port"
        && (Passable(cell) || world.Cells[cell].BuildingKind == "port" && world.Cells[cell].Terrain.Active);
    internal int OwnedDistrict(int cell) => district[cell] >= 0 && world.Cells[district[cell]].Owner == owner ? district[cell] : -1;
    public int StoreAt(int cell) => world.Cells[cell].BuildingKind is "city" or "industry" or "stable" or "port"
        ? cell : OwnedDistrict(cell) is int d && d >= 0 ? d : cell;
    public int RegionOfStore(int store) => store < 0 ? -1
        : storeGroups != null && !distribution.IsValueCreated ? storeGroups.Value[store] : distribution.Value.Groups[store];
    public bool Mainland(int cell) => world.Cells[cell].Owner == owner && Capital >= 0 && OwnedDistrict(cell) is int d
        && d >= 0 && district[Capital] >= 0 && region[d] == region[district[Capital]];
    public bool TeachesForts(int cell) => fortTeaching.Contains(OwnedDistrict(cell));
    public bool Architect(int cell, bool adjacent) => architects.Contains(OwnedDistrict(cell)) || adjacent && adjacentArchitects.Contains(cell);

    private HashSet<(int,int)> DistrictBorders() => world.Jurisdictions!.Borders
        .Select(b => (Math.Min(b.First,b.Second),Math.Max(b.First,b.Second))).ToHashSet();

    private bool CanRelay(int source, int dest, HashSet<(int,int)> borders)
    {
        int a = district[source], b = district[dest];
        return a == b || borders.Contains((Math.Min(a,b),Math.Max(a,b)));
    }

    // Same land search as field delivery. Only the relay endpoints are needed
    // for stock accounting. Ports are valid endpoints; inland steps need land.
    private int[] BuildStoreGroups(FrozenWorldCells cells)
    {
        var groups = Enumerable.Range(0,map.Count).ToArray();
        var depots = cells.IncomeCells.Where(i => Depot(i) && !blocked.Contains(i)).ToArray();
        int components = depots.Length;
        if (components < 2) return groups;
        var borders = DistrictBorders();
        var isDepot = new bool[map.Count];
        foreach (int depot in depots) isDepot[depot] = true;
        var visited = new int[map.Count];
        var queue = new Queue<(int Cell,int Distance)>();
        int Root(int i)
        {
            while (groups[i] != i) { groups[i] = groups[groups[i]]; i = groups[i]; }
            return i;
        }
        foreach (int source in depots)
        {
            // A range-limited search can skip an isolated port entirely. Above
            // this bound the flood is cheaper than scanning all depot pairs.
            if (depots.Length <= 32 && !depots.Any(other => other > source && Root(other) != Root(source)
                && map.Distance(source,other) <= RelayRange && CanRelay(source,other,borders))) continue;
            visited[source] = source+1;
            queue.Enqueue((source,0));
            while (queue.TryDequeue(out var step))
            {
                for (int d=0;d<6;d++)
                {
                    int n=map.Neighbor(step.Cell,d);
                    if (n < 0 || visited[n] == source+1 || blocked.Contains(n)) continue;
                    visited[n] = source+1;
                    if (n > source && isDepot[n] && CanRelay(source,n,borders))
                    {
                        int a=Root(source), b=Root(n);
                        if (a != b) { groups[Math.Max(a,b)]=Math.Min(a,b); components--; }
                    }
                    if (step.Distance+1 < RelayRange && Passable(n)) queue.Enqueue((n,step.Distance+1));
                }
            }
            if (components == 1) break;
        }
        foreach (int depot in depots) groups[depot] = Root(depot);
        return groups;
    }

    private Distribution BuildDistribution(bool ignoreBlockers)
    {
        var net = new Distribution(map.Count);
        var borders = DistrictBorders();
        var members = Enumerable.Range(0,map.Count).Where(i => district[i] >= 0 && Passable(i)).ToLookup(i => district[i]);
        foreach (var group in members)
            if (landHosts.Contains(world.Cells[group.Key].Owner ?? "") && LargeDistrict(group.Key,group.Count())) net.Large.Add(group.Key);

        int Root(int i)
        {
            while (i != net.Groups[i]) { net.Groups[i] = net.Groups[net.Groups[i]]; i = net.Groups[i]; }
            return i;
        }
        for (int source=0; source<map.Count; source++)
        {
            if (!Depot(source) || !ignoreBlockers && blocked.Contains(source)) continue;
            var links = net.Links[source] = new();
            var parent = new Dictionary<int,int> { [source] = -1 };
            var queue = new Queue<(int Cell,int Steps)>();
            queue.Enqueue((source,0));
            while (queue.TryDequeue(out var step))
            {
                int cell = step.Cell, steps = step.Steps;
                int a = district[source], b = district[cell];
                bool relay = source != cell && Depot(cell) && CanRelay(source,cell,borders);
                bool field = steps <= FieldRange || a == b && net.Large.Contains(a);
                if (field || relay)
                {
                    var path = new int[steps+1];
                    for (int j=0, n=cell; j<path.Length; j++,n=parent[n]) path[j]=n;
                    if (field) (net.Routes[cell] ??= new()).Add(new(source,source,path));
                    if (relay)
                    {
                        links[cell] = path;
                        int first=Root(source), second=Root(cell);
                        net.Groups[Math.Max(first,second)]=Math.Min(first,second);
                    }
                }
                if (steps == RelayRange || cell != source && !Passable(cell)) continue;
                for (int direction=0; direction<6; direction++)
                {
                    int n = map.Neighbor(cell,direction);
                    if (n < 0 || !ignoreBlockers && blocked.Contains(n) || !(Passable(n) || Depot(n)) || !parent.TryAdd(n,cell)) continue;
                    queue.Enqueue((n,steps+1));
                }
            }
            if (world.Cells[source].BuildingKind == "port")
                foreach (var delivery in CoastalDeliveries(source, ignoreBlockers))
                {
                    int cell = delivery.Path[0];
                    var routes = net.Routes[cell] ??= new();
                    if (!routes.Any(r => r.Source == source && r.Path.Length <= delivery.Path.Length))
                        routes.Add(delivery);
                }
        }
        for (int i=0; i<map.Count; i++)
        {
            net.Groups[i]=Root(i);
            if (net.Routes[i] is not { } list) continue;
            for (int j=0;j<list.Count;j++) list[j]=list[j] with { Group=Root(list[j].Source) };
            list.Sort((a,b) => a.Path.Length != b.Path.Length ? a.Path.Length.CompareTo(b.Path.Length) : a.Source.CompareTo(b.Source));
        }
        return net;
    }

    // A shore reached as the second land cell can still be reached by sea as the first.
    // Keep the two search states distinct so the shorter inland path cannot hide a beachhead.
    private IEnumerable<Route> CoastalDeliveries(int port, bool ignoreBlockers, int target = -1)
    {
        if (!world.Cells[port].Terrain.CanTraverse()) yield break;
        var steps = new List<(int Cell, int Parent, int Sea, int Land)> { (port, -1, 0, 0) };
        var visited = new HashSet<(int Cell, int Land)> { (port, 0) };
        var delivered = new HashSet<int>();
        for (int head = 0; head < steps.Count; head++)
        {
            var step = steps[head];
            if (step.Land > 0 && (target < 0 || target == step.Cell) && delivered.Add(step.Cell))
            {
                var path = new int[step.Sea + step.Land + 1];
                for (int j = 0, k = head; k >= 0; k = steps[k].Parent) path[j++] = steps[k].Cell;
                yield return new(port, port, path, Coastal: true);
                if (target >= 0) yield break;
            }
            if (step.Land == ShoreRange) continue;
            for (int direction = 0; direction < 6; direction++)
            {
                int next = map.Neighbor(step.Cell, direction);
                if (next < 0 || next == port || !ignoreBlockers && blocked.Contains(next)) continue;
                var terrain = world.Cells[next].Terrain;
                if (!terrain.CanTraverse()) continue;
                if (terrain.Sea)
                {
                    if (step.Land != 0 || step.Sea == SeaRange || !terrain.AllowsSeaEntry((direction + 3) % 6)) continue;
                    if (visited.Add((next, 0))) steps.Add((next, head, step.Sea + 1, 0));
                }
                else if (step.Sea > 0 && visited.Add((next, step.Land + 1)))
                    steps.Add((next, head, step.Sea, step.Land + 1));
            }
        }
    }

    // Size uses terrain alone. A temporary blockade changes delivery paths, never the area's size.
    private bool LargeDistrict(int center,int memberCount)
    {
        if (!Passable(center)) return false;
        var queue = new Queue<(int Cell,int Steps)>();
        var seen = new HashSet<int> {center};
        queue.Enqueue((center,0));
        while (queue.TryDequeue(out var step))
        {
            if (district[step.Cell] == center)
            {
                if (step.Steps > FieldRange) return true;
                if (--memberCount == 0) return false;
            }
            for (int direction=0; direction<6; direction++)
            {
                int n=map.Neighbor(step.Cell,direction);
                if (n >= 0 && Passable(n) && seen.Add(n)) queue.Enqueue((n,step.Steps+1));
            }
        }
        return false;
    }

    internal bool OpenPort(int cell) => world.Cells[cell].BuildingKind=="port" && Depot(cell) && !blocked.Contains(cell);
    internal bool SupplyBlocked(int cell) => blocked.Contains(cell);
    internal IEnumerable<Route> Routes(int cell, bool includeCoastal = true)
    {
        var routes=distribution.Value.Routes[cell] ?? Enumerable.Empty<Route>();
        if (world.Cells[cell].Terrain.Sea) return routes.Where(r=>r.Source==cell && OpenPort(cell));
        return includeCoastal ? routes : routes.Where(r=>!r.Coastal);
    }
    internal int ReturnStore(Route route) => !GuestSite(route.Source) || OpenPort(route.Source) ? route.Source :
        distribution.Value.Links.Keys.Where(i=>RegionOfStore(i)==route.Group && (!GuestSite(i) || OpenPort(i)))
            .OrderBy(i=>i).DefaultIfEmpty(-1).First();
    internal int LandingPort(int cell) => Routes(cell, includeCoastal: false).Where(r=>r.Path.Length<=7 && OpenPort(r.Source))
        .Select(r=>r.Source).DefaultIfEmpty(-1).First();
    public int[] Coverage() => Enumerable.Range(0,map.Count).Where(i => distribution.Value.Routes[i] != null && (!world.Cells[i].Terrain.Sea || OpenPort(i))).ToArray();

    // Starting at the last-mile depot, walk back to the store that can fund delivery.
    internal (int[] Path,int[] Depots) Trace(Route route,int store)
    {
        if (store < 0 || route.Source == store) return (route.Path,new[] {route.Source});
        var parent = new Dictionary<int,int> { [route.Source] = -1 };
        var queue = new Queue<int>(); queue.Enqueue(route.Source);
        var links = distribution.Value.Links;
        while (queue.TryDequeue(out int current) && !parent.ContainsKey(store))
            foreach (int next in links[current].Keys)
                if (parent.TryAdd(next,current)) queue.Enqueue(next);
        var depots = new List<int>();
        for (int next=store; next>=0; next=parent[next]) depots.Add(next);
        var path = new List<int>(route.Path);
        for (int j=depots.Count-1;j>0;j--) path.AddRange(links[depots[j-1]][depots[j]].Skip(1));
        return (path.ToArray(),depots.ToArray());
    }

    public int? Obstruction(int cell) => Obstruction(cell, null);

    internal int? Obstruction(int cell, Func<int,bool>? funded)
    {
        var net = distribution.Value;
        if (!Passable(cell) || net.Routes[cell]?.Any(r => funded == null || funded(r.Group)) == true) return null;
        var queue = new Queue<(int Cell,int Steps,int? Blocker)>();
        queue.Enqueue((cell,0,null));
        var visited = new HashSet<int> {cell};
        while (queue.TryDequeue(out var p))
        {
            if (Depot(p.Cell) && (funded == null || funded(RegionOfStore(p.Cell))) && (p.Steps <= FieldRange || district[p.Cell] == district[cell] && net.Large.Contains(district[cell]))) return p.Blocker;
            if (p.Steps == RelayRange || !Passable(p.Cell)) continue;
            for (int d=0;d<6;d++)
            {
                int n = map.Neighbor(p.Cell,d);
                if (n >= 0 && (Passable(n) || Depot(n)) && visited.Add(n))
                    queue.Enqueue((n,p.Steps+1,p.Blocker ?? (blocked.Contains(n) ? n : null)));
            }
        }
        // Show the occupying unit on an otherwise valid coastal route. Terrain barriers
        // and the sea/land limits still apply when tracing a disrupted delivery.
        foreach (int port in map.Within(cell, SeaRange + ShoreRange))
        {
            if (world.Cells[port].BuildingKind != "port" || !Depot(port)
                || funded != null && !funded(RegionOfStore(port))) continue;
            foreach (var route in CoastalDeliveries(port, true, cell))
                foreach (int site in route.Path)
                    if (blocked.Contains(site)) return site;
        }
        return null;
    }

    private static float EconomicFactor(UnitState u) => u.Combatant.TrainedSkill(24) ? 1.8f : u.Combatant.TrainedSkill(23) ? 1.4f : 1f;

    public Resources Income(int cell, WorldTurnRules rules)
    {
        Resources basis = rules.Income(world.Cells[cell],cell);
        if (basis.Money == 0 && basis.Industry == 0 && basis.Food == 0) return basis;
        int d = OwnedDistrict(cell);
        float multiplier = economics.GetValueOrDefault(d,1f);
        if (occupants.TryGetValue(cell,out var u))
        {
            // Printed equipment and other local income bonuses stay on the occupied tile.
            float local = u.Support.IncomeMultiplier;
            multiplier = Math.Max(local, multiplier + Math.Max(0, local - EconomicFactor(u)));
        }
        var result = EconomyProduction.Scale(basis,multiplier);
        if (logistics.Contains(d)) result = result with { Food = checked(result.Food + result.Food * 15 / 100) };
        return CommandOrders.Income(world,cell,basis,result,rules.Extensions);
    }
}
