using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.CompilerServices;

namespace Ew4.Core;

// Keep the four-step land/sea delivery route separate from the ship's water-only voyage home.
internal sealed partial class NavalSupplyRoutes
{
    private const int PortLoadingRange = 9;
    private const int RelayRange = 4;
    private static readonly ConditionalWeakTable<WorldState,ConcurrentDictionary<string,NavalSupplyRoutes>> cache = new();
    private readonly WorldState world;
    private readonly HexMap map;
    private readonly SupplyNetwork network;
    private readonly int[] ports;
    private readonly ConcurrentDictionary<int,Dictionary<int,(int Parent,int Steps)>> relays = new();
    private readonly ConcurrentDictionary<int,Dictionary<int,(int Parent,int Steps)>> waters = new();
    private readonly ConcurrentDictionary<(int Port,int Speed,MovementRules Rules),Sailing> sailings = new();
    private readonly ConcurrentDictionary<(int Port,int Speed,MovementRules Rules),Sailing> loadAreas = new();
    private static readonly MovementRules standard = new();

    internal static NavalSupplyRoutes For(WorldState world,string owner) =>
        cache.GetValue(world,_=>new()).GetOrAdd(owner,id=>new(world,id));
    private NavalSupplyRoutes(WorldState w,string owner)
    {
        world=w;
        map=new(w.Width,w.Height);
        network=SupplyNetwork.For(w,owner);
        IEnumerable<int> sites=w.Cells is FrozenWorldCells frozen ? frozen.IncomeCells : Enumerable.Range(0,map.Count);
        allPorts=sites.Where(i=>w.Cells[i].BuildingKind=="port" && w.Cells[i].Terrain.Sea && w.Cells[i].Terrain.CanTraverse()).ToArray();
        ports=allPorts.Where(i=>network.OpenPort(i) && w.Cells[i].Terrain is {Sea:true} terrain && terrain.CanTraverse()).ToArray();
    }

    private Dictionary<int,(int Parent,int Steps)> Delivery(int source,bool seaOnly)
    {
        var seen=new Dictionary<int,(int Parent,int Steps)>();
        if (!world.Cells[source].Terrain.CanTraverse() || network.SupplyBlocked(source)) return seen;
        var queue=new Queue<int>();
        seen.Add(source,(-1,0));
        queue.Enqueue(source);
        while (queue.TryDequeue(out int cell))
        {
            int steps=seen[cell].Steps;
            if (steps==(seaOnly ? PortLoadingRange : RelayRange)) continue;
            for (int d=0;d<6;d++)
            {
                int next=map.Neighbor(cell,d);
                if (next<0 || seen.ContainsKey(next) || network.SupplyBlocked(next)) continue;
                var terrain=world.Cells[next].Terrain;
                if (!terrain.CanTraverse() || seaOnly && !terrain.Sea
                    || terrain.Sea && !terrain.AllowsSeaEntry((d+3)%6)) continue;
                seen.Add(next,(cell,steps+1));
                queue.Enqueue(next);
            }
        }
        return seen;
    }

    internal bool Reaches(int source,int target) => map.Distance(source,target)<=RelayRange
        && relays.GetOrAdd(source,i=>Delivery(i,false)).ContainsKey(target);

    internal bool ReachesAtSea(int source,int target) => world.Cells[source].Terrain.Sea && map.Distance(source,target)<=RelayRange &&
        waters.GetOrAdd(source,i=>Delivery(i,true)).TryGetValue(target,out var path) && path.Steps<=RelayRange;

    internal IEnumerable<int> RelayCoverage(int source) => relays.GetOrAdd(source,i=>Delivery(i,false)).Keys;

    // Endpoints are included; path runs from the depot to the recipient.
    internal int[] RelayPath(int source,int target)
    {
        if (!Reaches(source,target)) return Array.Empty<int>();
        var routes=relays[source];
        var path=new int[routes[target].Steps+1];
        for (int i=path.Length-1,cell=target;i>=0;i--,cell=routes[cell].Parent) path[i]=cell;
        return path;
    }

    internal IEnumerable<int> NearbyPorts(int cell) => ports.Where(p=>map.Distance(p,cell)<=PortLoadingRange)
        .Select(p=>(Port:p,Route:waters.GetOrAdd(p,i=>Delivery(i,true))))
        .Where(r=>r.Route.ContainsKey(cell)).OrderBy(r=>r.Route[cell].Steps).ThenBy(r=>r.Port).Select(r=>r.Port);

    // Reverse Dijkstra packs consecutive sea entries into full sailing days. A blocked or
    // forbidden incoming edge is never traversed backwards as a shortcut. Cost increases
    // monotonically, even when the next entry must wait for a fresh movement budget.
    private sealed class Sailing
    {
        private readonly NavalSupplyRoutes routes;
        private readonly int speed;
        private readonly MovementRules rules;
        private readonly Dictionary<int,long> elapsed=new();
        private readonly Dictionary<int,int>? endpoints;
        private readonly SortedSet<(long Cost,int Cell)> frontier=new();
        private readonly MovementActor actor;
        private long settled=-1;
        internal Sailing(NavalSupplyRoutes routes,IEnumerable<int> targets,int speed,MovementRules rules,bool trackEndpoint=false)
        {
            this.routes=routes; this.speed=speed; this.rules=rules;
            actor=new() { Category="naval", FullBudget=speed, Remaining=speed };
            if (trackEndpoint) endpoints=new();
            foreach (int cell in targets) { elapsed[cell]=0; frontier.Add((0,cell)); if (trackEndpoint) endpoints![cell]=cell; }
        }

        internal Destination? Approach(int source)
        {
            lock (frontier)
            {
                long cost=Cost(source);
                return cost==long.MaxValue ? null : new(endpoints![source],cost==0 ? 0 : checked((int)((cost-1)/speed+1)),Cost);
            }
        }

        internal long Cost(int target)
        {
            lock (frontier)
            {
                if (elapsed.TryGetValue(target,out long initial) && initial==0) return 0;
                if (speed==0) return long.MaxValue;
                while (frontier.Count>0 && (!elapsed.TryGetValue(target,out long known) || known>settled))
                {
                    var entry=frontier.Min;
                    frontier.Remove(entry);
                    Expand(entry.Cell,entry.Cost);
                    settled=entry.Cost;
                }
                return elapsed.GetValueOrDefault(target,long.MaxValue);
            }
        }

        private void Expand(int cell,long spent)
        {
            var to=routes.world.Cells[cell].Terrain;
            for (int d=0;d<6;d++)
            {
                int previous=routes.map.Neighbor(cell,d);
                if (previous<0 || routes.network.SupplyBlocked(previous)) continue;
                var from=routes.world.Cells[previous].Terrain;
                if (!from.Sea) continue;
                int? cost=Movement.EntryCost(from,to,d,actor,rules);
                if (!Movement.CanEnter(cost,speed,true,rules)) continue;
                long step=Math.Min(speed,cost!.Value);
                long available=speed-spent%speed;
                long next;
                if (rules.AllowOverdrawnEntry)
                {
                    // A last edge may use the final single movement point. Earlier edges
                    // must leave enough budget to execute the suffix in the same day.
                    long first=spent==0 ? 0 : (spent-1)%speed+1;
                    next=spent==0 ? 1 : first+step<=speed ? spent+step : spent+(speed-first)+1;
                }
                else next=spent+(step>available ? available : 0)+step;
                if (elapsed.TryGetValue(previous,out long old))
                {
                    if (old<=next) continue;
                    frontier.Remove((old,previous));
                }
                elapsed[previous]=next;
                if (endpoints!=null) endpoints[previous]=endpoints[cell];
                frontier.Add((next,previous));
            }
        }
    }
    internal readonly record struct Destination(int Port,int Turns,Func<int,long> Cost);
    internal Func<int,Destination?> Approach(IEnumerable<int> stations,int speed,MovementRules rules) =>
        new Sailing(this,stations,speed,rules,trackEndpoint:true).Approach;

    internal Destination? SailingTo(UnitState ship,int target,MovementRules rules,int speed)
    {
        if ((uint)target >= (uint)map.Count || !world.Cells[target].Terrain.Sea ||
            !world.Cells[target].Terrain.CanTraverse() || network.SupplyBlocked(target)) return null;
        speed=Math.Max(0,speed);
        var sailing=sailings.GetOrAdd((target,speed,rules),k=>new(this,[k.Port],k.Speed,k.Rules));
        long cost=sailing.Cost(ship.Cell);
        if (cost==long.MaxValue) return null;
        int turns=cost==0 ? 0 : checked((int)((cost-1)/speed+1));
        return new(target,turns,sailing.Cost);
    }

    internal Destination? NearestPort(UnitState ship,Func<int,bool> funded,MovementRules? rules=null,int? movementBudget=null)
    {
        int speed=Math.Max(0,movementBudget ?? ship.ExtensionMovementLimit ?? ship.Combatant.Profile.Movement);
        Destination? best=null;
        long shortest=long.MaxValue;
        foreach (var group in ports.GroupBy(funded).OrderByDescending(g=>g.Key))
        {
            foreach (int port in group.OrderBy(i=>map.Distance(ship.Cell,i)).ThenBy(i=>i))
            {
                if (map.Distance(ship.Cell,port)>=shortest) continue;
                var sailing=sailings.GetOrAdd((port,speed,rules??standard),k=>new(this,[k.Port],k.Speed,k.Rules));
                long cost=sailing.Cost(ship.Cell);
                if (cost>=shortest) continue;
                shortest=cost;
                int turns=cost==0 ? 0 : checked((int)((cost-1)/speed+1));
                best=new(port,turns,sailing.Cost);
            }
            if (best.HasValue) break;
        }
        return best;
    }

    internal int? ReturnTurns(UnitState ship,Func<int,bool> funded) => NearestPort(ship,funded)?.Turns;

    internal readonly record struct LoadingPort(int Port,int Turns,int ContactTurns,Func<int,long> Cost,Func<int,long> ContactCost);

    internal LoadingPort? ChooseLoadingPort(UnitState ship,int speed,MovementRules rules,long daily,Func<int,long> supply,int? assignedPort=null)
    {
        LoadingPort? best=null;
        (int danger,int stock,long contact,long berth,int port) bestScore=default;
        // The settlement on the arrival turn can feed the ship before it takes a hunger penalty.
        long days=ship.Rations/daily;
        long lastSafeArrival=days+Math.Max(0,3-ship.HungryTurns);
        var loading=ship.SupplyLoadingRound>0 && ship.SupplyLoadingRound>=world.Round-1
            ? NearbyPorts(ship.Cell).ToHashSet() : null;
        foreach (int port in ports.OrderBy(p=>map.Distance(ship.Cell,p)).ThenBy(p=>p))
        {
            if (assignedPort.HasValue && assignedPort.Value!=port) continue;
            long stock=supply(port);
            int stockClass=stock>=3m*daily || stock>daily && loading?.Contains(port)==true ? 0 :
                stock>=daily ? 1 : stock>0 ? 2 : 3;
            if (best.HasValue && bestScore.danger==0 && bestScore.stock<stockClass) continue;
            if (best.HasValue && bestScore.danger==0 && bestScore.stock==stockClass &&
                map.Distance(ship.Cell,port)-PortLoadingRange>bestScore.contact) continue;
            var key=(port,speed,rules);
            var area=loadAreas.GetOrAdd(key,k=>new(this,waters.GetOrAdd(k.Port,i=>Delivery(i,true)).Keys,k.Speed,k.Rules));
            long contact=area.Cost(ship.Cell);
            if (contact==long.MaxValue) continue;
            int contactTurns=contact==0 ? 0 : checked((int)((contact-1)/speed+1));
            var center=sailings.GetOrAdd(key,k=>new(this,[k.Port],k.Speed,k.Rules));
            long berth=center.Cost(ship.Cell);
            int turns=berth==long.MaxValue ? contactTurns : berth==0 ? 0 : checked((int)((berth-1)/speed+1));
            var score=(stock>0 && contactTurns<=lastSafeArrival ? 0 : 1,stockClass,contact,berth,port);
            if (best.HasValue && score.CompareTo(bestScore)>=0) continue;
            bestScore=score;
            best=new(port,turns,contactTurns,center.Cost,area.Cost);
        }
        return best;
    }
}
