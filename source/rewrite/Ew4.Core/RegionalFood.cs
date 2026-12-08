using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public static class RegionalFood
{
    internal const int NavalEndurance = 20;
    private static bool Warship(UnitState unit) => unit.Combatant.Profile.Category == "naval";
    public static bool Carries(WorldState w, UnitState u) => u.Combatant.Profile.Category != "naval" && !WorldUnitLayers.Air(w,u);
    public static object? DistrictView(WorldState w,string owner,int cell)
    {
        if (!w.RegionalSupply) return null;
        var net=SupplyNetwork.For(w,owner);
        if (w.Cells[cell].Owner!=owner && !net.GuestSite(cell)) return null;
        var ledger = new Ledger(w,w.Factions.Single(f => f.Id == owner));
        int store = ledger.Net.StoreAt(cell), group = ledger.Group(store);
        return new { mainland = group == ledger.Net.Home, local = ledger.Stock(store), available = ledger.Total(group) };
    }

    public static object View(WorldState w,UnitState u)
    {
        var network = SupplyNetwork.For(w,u.Owner);
        bool sea = w.Cells[u.Cell].Terrain.Sea;
        bool carried = Carries(w,u);
        var ledger = new Ledger(w,w.Factions.Single(f => f.Id == u.Owner));
        var routes = !carried ? Array.Empty<SupplyNetwork.Route>() : network.Routes(u.Cell)
            .GroupBy(r => r.Group).Select(g => g.First()).OrderByDescending(r => ledger.Total(r.Group) > 0).ToArray();
        long need = Daily(w,u), capacity = Capacity(u,need,sea);
        long wanted = checked(need + Math.Min(need,Math.Max(0,capacity-u.Rations)));
        var deliveries = new List<(int Source,int[] Path,int[] Depots)>();
        foreach (var route in routes)
        {
            foreach (int store in ledger.FundedStores(route.Group))
            {
                if (wanted <= 0) break;
                var trace = network.Trace(route,store < 0 ? network.Capital : store);
                deliveries.Add((route.Source,trace.Path,trace.Depots));
                wanted -= Math.Min(wanted,ledger.Stock(store));
            }
            if (wanted <= 0) break;
        }
        if (deliveries.Count == 0 && routes.Length > 0)
            deliveries.Add((routes[0].Source,routes[0].Path,new[] {routes[0].Source}));
        string Name(int cell) => w.Cells[cell].Name ?? (w.Cells[cell].BuildingKind switch {
            "port" => "港口", "industry" => "工厂", "stable" => "马厩", _ => "城市" });
        int source = deliveries.Count > 0 ? deliveries[0].Source : -1;
        return new { carried, sea, navalReserveDays = Warship(u) ? u.NavalReserveDays ?? NavalEndurance : (decimal?)null,
            navalReserveMax = NavalEndurance, docked=sea && network.OpenPort(u.Cell), need, rations = u.Rations, capacity, hunger = u.HungryTurns,
            path = routes.FirstOrDefault()?.Path ?? Array.Empty<int>(), source, sourceName = source < 0 ? null : Name(source),
            routes = deliveries.Select(d => new { path = d.Path, depots = d.Depots, names = d.Depots.Select(Name) }).ToArray(),
            blocker = !sea && carried && source < 0 ? network.Obstruction(u.Cell) : null,
            available = routes.Sum(r => ledger.Total(r.Group)), mainland = source >= 0 && network.RegionOfStore(source) == network.Home };
    }
    internal static bool Officer(UnitState u) => u.CommanderId != null && u.Combatant.TrainedSkill(22);
    internal static long BaseNeed(UnitState u)
    {
        var c = u.Combatant;
        bool exempt = c.FoodExempt || NativeSkillComposition.Has(NativeSkillComposition.Slots(c),Ew4Combat.Skill(22))
            || c.Profile.SkillSlots.Any(s => s.Id == Ew4Combat.Skill(22))
            || u.Support.Logistics && !Officer(u);
        return exempt ? 0 : u.Support.FoodConsumption;
    }
    public static long Daily(WorldState w, UnitState u) =>
        checked(BaseNeed(u) * (WorldArmyCapacity.IsOverLimit(w,u.Owner) ? 2 : 1));
    internal static long Capacity(UnitState u, long need, bool sea) =>
        checked(need * (sea ? Math.Max(12,u.VoyageDays) : 5 + (Officer(u) ? 2 : 0) + u.TrainingBonus(2,4)));

    public static WorldState Initialize(WorldState w, WorldState? opening = null)
    {
        if (w.Jurisdictions == null) return w;
        if (w.RegionalSupply)
        {
            if (w.FoodRelayRules) return NormalizePacks(w);
            var map = new HexMap(w.Width,w.Height);
            var protection = WorldUnitLayers.Surface(w).Where(Officer).ToLookup(u => u.Owner);
            var updated = w.Units.Select(u => {
                if (!Carries(w,u)) return u;
                bool covered = protection[u.Owner].Any(o => map.Distance(o.Cell,u.Cell) <= 1);
                return u with { SuppliedAtTurnStart=covered, HungerPenalty=covered ? Math.Min(1,u.HungryTurns) : u.HungryTurns };
            }).ToArray();
            w = Reconcile(w with { FoodRelayRules=true,Units=updated });
            return WorldDeaths.RefreshMorale(w,w.DiplomacyNeutralCamps);
        }
        var initial = opening ?? w;
        var defaults = CapitalTreasury.Initialize(initial).Factions.ToDictionary(f => f.Id, f => f.Capital?.Cell ?? f.SupplyCapital);
        var cells = w.Cells.ToArray();
        var factions = w.Factions.Select(f => f with { SupplyCapital = f.Capital?.Cell ?? defaults.GetValueOrDefault(f.Id) }).ToArray();
        w = w with { RegionalSupply = true, FoodRelayRules = true, Factions = factions };
        for (int i=0;i<factions.Length;i++)
        {
            var f = factions[i]; long stock = Math.Max(0,f.Resources.Food);
            int store = SupplyNetwork.For(w,f.Id).Capital;
            if (store >= 0) cells[store] = cells[store] with { StoredFood = checked(cells[store].StoredFood + stock) };
            factions[i] = f with { FoodMirror = f.Resources.Food, ReserveFood = store < 0 ? stock : 0 };
        }
        var factors = factions.ToDictionary(f => f.Id,f => WorldArmyCapacity.IsOverLimit(w,f.Id) ? 2 : 1);
        return w with { Cells = cells, Factions = factions, Units = w.Units.Select(u => Carries(w,u)
            ? u with { Rations = Capacity(u,checked(BaseNeed(u)*factors[u.Owner]),w.Cells[u.Cell].Terrain.Sea),
                HungerPenalty = 0, SuppliedAtTurnStart = false, SupervisedFort = false } : u).ToArray() };
    }

    // StoredFood is physical stock. Resources.Food is its mainland subtotal exposed to legacy purchases.
    // FoodMirror accounts for purchases, event grants and treasury captures exactly once.
    internal sealed class Ledger
    {
        internal readonly SupplyNetwork Net;
        private readonly FactionState faction;
        private readonly Dictionary<int,long> stock = new();
        private readonly Dictionary<int,long> cargo;
        private readonly HashSet<int> openCargo = new();
        private readonly Dictionary<int,List<int>> stores = new();

        internal Ledger(WorldState w, FactionState f)
        {
            faction = f; Net = SupplyNetwork.For(w,f.Id);
            var stocked = w.Cells is FrozenWorldCells frozen ? frozen.StockedCells : Enumerable.Range(0, w.Cells.Count);
            foreach (int i in stocked)
                if (w.Cells[i].Owner == f.Id && w.Cells[i].StoredFood != 0) Credit(i,w.Cells[i].StoredFood);
            cargo=f.PortCargo.ToDictionary(p=>p.Key,p=>p.Value);
            foreach (var pair in cargo)
            {
                if (!Net.OpenPort(pair.Key)) continue;
                openCargo.Add(pair.Key); Credit(pair.Key,pair.Value);
            }
            Credit(-1,f.ReserveFood);
            long delta = checked(f.Resources.Food-f.FoodMirror);
            if (delta >= 0) Credit(Net.DepositStore,delta);
            else Take(Net.Home,-delta);
        }
        internal int Group(int store) => store < 0 && Net.Capital >= 0 ? Net.Home : Net.RegionOfStore(store);
        internal void Credit(int store,long amount)
        {
            if (amount == 0) return;
            if (!stock.ContainsKey(store))
            {
                int group = Group(store);
                if (!stores.TryGetValue(group,out var list)) stores[group] = list = new();
                list.Add(store);
            }
            stock[store] = checked(stock.GetValueOrDefault(store)+amount);
        }
        internal void Unload(int port,long amount)
        {
            if (amount<=0) return;
            openCargo.Add(port);
            cargo[port]=checked(cargo.GetValueOrDefault(port)+amount);
            Credit(port,amount);
        }
        internal long Stock(int store) => stock.GetValueOrDefault(store);
        internal IEnumerable<int> FundedStores(int group) => stores.TryGetValue(group,out var list)
            ? list.Where(s => stock[s] > 0) : Enumerable.Empty<int>();
        internal IEnumerable<int> FundedGroups => stores.Keys;
        internal long Total(int group) => stores.TryGetValue(group,out var list) ? list.Sum(c => stock[c]) : 0;
        internal long Take(int group,long wanted)
        {
            if (wanted <= 0 || !stores.TryGetValue(group,out var list)) return 0;
            long remaining = wanted;
            foreach (int s in list)
            {
                long used = Math.Min(remaining,stock[s]); stock[s] -= used; remaining -= used;
                if (openCargo.Contains(s))
                {
                    long held=cargo.GetValueOrDefault(s);
                    if(used>=held) cargo.Remove(s); else cargo[s]=held-used;
                }
                if (remaining == 0) break;
            }
            return wanted-remaining;
        }
        internal WorldState Apply(WorldState w)
        {
            long home = Total(Net.Home);
            var f = w.Factions.Single(p => p.Id == faction.Id);
            var updated = f with { Resources = f.Resources with { Food = home }, FoodMirror = home, ReserveFood = stock.GetValueOrDefault(-1) };
            if (cargo.Count!=f.PortCargo.Count || cargo.Any(p=>f.PortCargo.GetValueOrDefault(p.Key)!=p.Value))
                updated=updated with { PortCargo=cargo };
            CellState[]? cells = null;
            foreach (var (s,total) in stock)
            {
                if (s<0 || Net.GuestSite(s)) continue;
                long n=total-(openCargo.Contains(s)?cargo.GetValueOrDefault(s):0);
                if (w.Cells[s].StoredFood==n) continue;
                cells ??= w.Cells.ToArray(); cells[s]=cells[s] with { StoredFood=n };
            }
            if (cells == null && updated == f) return w;
            return w with { Cells = cells ?? w.Cells, Factions = w.Factions.Select(p => p.Id == f.Id ? updated : p).ToArray() };
        }
    }

    public static WorldState ReconcileChanges(WorldState before,WorldState w)
    {
        if (!w.RegionalSupply) return w;
        w=TransitDiplomacy.CancelInvalid(w);
        bool SiteChanged(int i) {
            var a=before.Cells[i]; var b=w.Cells[i];
            return a.BuildingKind != b.BuildingKind || a.BuildingConstructionTurns != b.BuildingConstructionTurns ||
                a.Terrain != b.Terrain || a.Owner != b.Owner && (a.StoredFood != 0 || b.StoredFood != 0 ||
                TerritorialJurisdictions.IsCenter(b) || b.BuildingKind == "port");
        }
        bool sites = !ReferenceEquals(before.Cells,w.Cells) &&
            (before.Cells is FrozenWorldCells old && w.Cells is FrozenWorldCells next && next.TryChangesFrom(old, out var changed)
                ? changed.Any(SiteChanged) : Enumerable.Range(0, w.Cells.Count).Any(SiteChanged));
        bool roads = sites || !ReferenceEquals(before.DiplomaticRelations,w.DiplomaticRelations)
            || !ReferenceEquals(before.DiplomacyNeutralCamps,w.DiplomacyNeutralCamps)
            || !ReferenceEquals(before.Units,w.Units) && !WorldUnitLayers.Surface(before).Select(u => (u.Cell,u.Owner))
                .SequenceEqual(WorldUnitLayers.Surface(w).Select(u => (u.Cell,u.Owner)));
        var cells = w.Cells;
        var stocked = cells is FrozenWorldCells frozen ? frozen.StockedCells : Enumerable.Range(0, cells.Count);
        var stores = new Lazy<ILookup<string?,int>>(() => stocked
            .Where(i => cells[i].Owner != null && cells[i].StoredFood > 0).ToLookup(i => cells[i].Owner));
        foreach (var f in w.Factions)
        {
            int? capital = f.Capital?.Cell ?? f.SupplyCapital;
            var previous = before.Factions.FirstOrDefault(p => p.Id == f.Id);
            if (sites || previous==null || !f.Transit.SequenceEqual(previous.Transit)
                || roads && f.PortCargo.Count>0 || f.Resources.Food != f.FoodMirror || capital != (previous?.Capital?.Cell ?? previous?.SupplyCapital)
                || roads && stores.Value[f.Id].Any(i => i != capital))
                w = f.PortCargo.Count != 0 || f.Resources.Food != f.FoodMirror
                    ? new Ledger(w,f).Apply(w) : RefreshHomeFood(w, f, capital, stores.Value[f.Id]);
        }
        return NormalizePacks(w);
    }

    // With no port cargo or external grant/purchase, reconciliation only updates the
    // treasury's mainland subtotal. Every physical store already contains its final amount.
    private static WorldState RefreshHomeFood(WorldState w, FactionState f, int? capital, IEnumerable<int> stores)
    {
        long home = f.ReserveFood;
        if (capital is int cell)
        {
            if (w.Cells[cell].Owner != f.Id) home = 0;
            else
            {
                SupplyNetwork? network = null;
                foreach (int store in stores)
                {
                    if (store != cell || w.Cells[cell].BuildingKind is not ("city" or "industry" or "stable" or "port"))
                    {
                        network ??= SupplyNetwork.For(w, f.Id);
                        if (network.RegionOfStore(store) != network.Home) continue;
                    }
                    home = checked(home + w.Cells[store].StoredFood);
                }
            }
        }
        if (home == f.FoodMirror) return w;
        var updated = f with { FoodMirror = home, Resources = f.Resources with { Food = home } };
        return w with { Factions = w.Factions.Select(p => p.Id == f.Id ? updated : p).ToArray() };
    }

    private static WorldState NormalizePacks(WorldState w)
    {
        var factors = new Dictionary<string,int>();
        var ledgers = new Dictionary<string,Ledger>();
        UnitState[]? units = null;
        for (int i=0;i<w.Units.Count;i++)
        {
            var u = w.Units[i];
            if (u.Rations <= 0 || !Carries(w,u)) continue;
            bool sea=w.Cells[u.Cell].Terrain.Sea;
            long normal=Capacity(u,BaseNeed(u),sea);
            if (u.Rations <= normal) continue;
            if (!factors.TryGetValue(u.Owner,out int factor))
                factors[u.Owner] = factor = WorldArmyCapacity.IsOverLimit(w,u.Owner) ? 2 : 1;
            long cap=checked(normal*factor);
            if (u.Rations <= cap) continue;
            units ??= w.Units.ToArray();
            units[i]=u with { Rations=cap };
            if (sea) continue;
            var route=SupplyNetwork.For(w,u.Owner).Routes(u.Cell, includeCoastal: false).FirstOrDefault();
            if (route == null) continue;
            if (!ledgers.TryGetValue(u.Owner,out var ledger))
                ledgers[u.Owner]=ledger=new(w,w.Factions.Single(f => f.Id == u.Owner));
            int store=ledger.Net.ReturnStore(route);
            if (store>=0)
            {
                if (ledger.Net.OpenPort(store)) ledger.Unload(store,u.Rations-cap);
                else ledger.Credit(store,u.Rations-cap);
            }
        }
        if (units == null) return w;
        w=w with { Units=units };
        foreach (var ledger in ledgers.Values) w=ledger.Apply(w);
        return w;
    }

    public static WorldState Reconcile(WorldState w)
    {
        if (!w.RegionalSupply) return w;
        foreach (var f in w.Factions) w = new Ledger(w,f).Apply(w);
        return NormalizePacks(w);
    }

    internal static WorldState TransferCapitalFood(WorldState before, WorldState after, string victim, string winner, long amount)
    {
        // Debit the pre-capture district stocks before the new owner can use the captured stores.
        var old = new Ledger(before,before.Factions.Single(f => f.Id == victim));
        long paid = old.Take(old.Net.Home,amount);
        after = old.Apply(after);
        var receiving = new Ledger(after,after.Factions.Single(f => f.Id == winner));
        receiving.Credit(receiving.Net.DepositStore,paid);
        return receiving.Apply(after);
    }

    internal static WorldState EquipRecruit(WorldState w, string id)
    {
        if (!w.RegionalSupply) return w;
        var u = w.Units.Single(x => x.Id == id);
        if (!Carries(w,u)) return w;
        var ledger = new Ledger(w,w.Factions.Single(f => f.Id == u.Owner));
        int group = ledger.Group(ledger.Net.StoreAt(u.Cell));
        long carried = ledger.Take(group,Capacity(u,Daily(w,u),w.Cells[u.Cell].Terrain.Sea));
        return ledger.Apply(w with { Units = w.Units.Select(p => p.Id == id ? p with { Rations = carried, HungerPenalty = 0 } : p).ToArray() });
    }

    public sealed record LandingLoad(long Carried,long Deposited,long Lost,int Port);
    public static LandingLoad? LandingPreview(WorldState w,UnitState actor,IReadOnlyList<int> path)
    {
        if (!w.RegionalSupply || !Carries(w,actor) || path.Count==0 || w.Cells[path[path.Count-1]].Terrain.Sea ||
            !path.Any(c=>w.Cells[c].Terrain.Sea)) return null;
        PlanVoyage(w,actor,path,out _,out _,out _,out var landing);
        return landing;
    }

    private static void PlanVoyage(WorldState w,UnitState actor,IReadOnlyList<int> path,out Ledger? ledger,
        out long carried,out int days,out LandingLoad? landing)
    {
        int previous=actor.Cell;
        ledger=null; landing=null; carried=actor.Rations; days=actor.VoyageDays;
        long need=0;
        foreach (int cell in path)
        {
            bool sea=w.Cells[cell].Terrain.Sea;
            if (w.Cells[previous].Terrain.Sea!=sea)
            {
                if (ledger==null) { ledger=new Ledger(w,w.Factions.Single(f=>f.Id==actor.Owner)); need=Daily(w,actor); }
                if (sea)
                {
                    // Original map ports are water tiles. Stepping aboard there uses that port.
                    int port=ledger.Net.OpenPort(previous)?previous:ledger.Net.OpenPort(cell)?cell:-1;
                    days=port>=0 ? checked(14+w.Cells[port].BuildingLevel) : 12;
                    long free=Math.Max(0,checked(need*days)-carried);
                    foreach(var route in ledger.Net.Routes(port>=0?port:previous, includeCoastal: false))
                    {
                        if (free==0) break;
                        long loaded=ledger.Take(route.Group,free); carried+=loaded; free-=loaded;
                    }
                }
                else
                {
                    days=0;
                    long excess=Math.Max(0,carried-Capacity(actor,need,false)); carried-=excess;
                    int port=excess>0 ? ledger.Net.LandingPort(cell) : -1;
                    if (port>=0) ledger.Unload(port,excess);
                    landing=new(carried,port>=0?excess:0,port<0?excess:0,port);
                }
            }
            previous=cell;
        }
    }

    internal static long VoyageRations(WorldState world,UnitState actor,IReadOnlyList<int> path)
    {
        PlanVoyage(world,actor,path,out _,out long carried,out _,out _);
        return carried;
    }

    internal static WorldState Voyage(WorldState before,WorldState after,UnitState actor,IReadOnlyList<int> path)
    {
        if (!before.RegionalSupply || !Carries(before,actor)) return after;
        PlanVoyage(before,actor,path,out var ledger,out long carried,out int days,out _);
        if (ledger==null) return after;
        var landing = actor.Landing;
        if (!before.Cells[path[^1]].Terrain.Sea)
        {
            int previous = actor.Cell, water = actor.Cell, beach = path[^1];
            foreach (int cell in path)
            {
                if (before.Cells[previous].Terrain.Sea && !before.Cells[cell].Terrain.Sea)
                    (water, beach) = (previous, cell);
                previous = cell;
            }
            landing = LandingRecord.Arrive(before,actor,water,beach);
        }
        return ledger.Apply(after with { Units=after.Units.Select(u=>u.Id==actor.Id
            ? u with {Rations=carried,VoyageDays=days,Landing=landing} : u).ToArray() });
    }

    internal static void CreditTurnIncome(WorldState w, FactionState f, WorldTurnRules rules, Ledger ledger, bool over)
    {
        long accumulated = 0;
        void Produce(int store,long value)
        {
            long before = accumulated; accumulated = checked(accumulated+value);
            ledger.Credit(store,over ? accumulated/2-before/2 : value);
        }
        Produce(ledger.Net.DepositStore,f.IncomeBonus.Food);
        // An override can produce income on an empty cell. Keep it in the ascending
        // sequence, since the rounding of army-over-limit income depends on order.
        var income = w.Cells is FrozenWorldCells frozen ? frozen.IncomeCells : Enumerable.Range(0, w.Cells.Count);
        foreach (int i in income)
            if (w.Cells[i].Owner == f.Id) Produce(ledger.Net.StoreAt(i),ledger.Net.Income(i,rules).Food);
        if (rules.ResourceCap is long cap)
            ledger.Take(ledger.Net.Home,Math.Max(0,ledger.Total(ledger.Net.Home)-cap));
    }

    internal static WorldState Settle(WorldState w, FactionState f, WorldTurnRules rules)
    {
        if (w.Round == 1) return w;
        w=NormalizePacks(w);
        f=w.Factions.Single(p => p.Id==f.Id);
        var ledger = new Ledger(w,f);
        bool over = WorldArmyCapacity.IsOverLimit(w,f.Id);
        CreditTurnIncome(w,f,rules,ledger,over);
        var units = w.Units.ToArray();
        var army = Enumerable.Range(0,units.Length).Where(i => units[i].Owner == f.Id)
            .OrderBy(i => units[i].Id,StringComparer.Ordinal).ToArray();
        var map = new HexMap(w.Width,w.Height);
        var protectedCells = army.Select(i => units[i]).Where(u => Officer(u) && !WorldUnitLayers.Air(w,u))
            .SelectMany(u => map.Within(u.Cell,1,true)).ToHashSet();
        var refill = new SortedSet<(decimal Turns,int Slot,long Need)>();
        long fleetNeed = 0;
        foreach (int i in army.Where(i => !Carries(w,units[i]))) fleetNeed = checked(fleetNeed+BaseNeed(units[i])*(over?2:1));
        long fleetPaid = ledger.Take(ledger.Net.Home,fleetNeed);
        int navalShortage = fleetPaid == fleetNeed ? 0 : ((decimal)fleetPaid/fleetNeed) switch
        { >= .75m => 1, >= .50m => 2, >= .25m => 3, _ => 4 };
        // Share the global pool at the same coverage rate used for fleet shortages.
        // The uncovered fraction of a day comes from each ship's own provisions.
        decimal unmet = fleetNeed == 0 ? 0 : (decimal)(fleetNeed-fleetPaid)/fleetNeed;
        foreach (int i in army.Where(i => Warship(units[i])))
        {
            var ship = units[i];
            decimal missing = BaseNeed(ship) == 0 ? 0 : unmet;
            decimal stock = ship.NavalReserveDays ?? NavalEndurance;
            decimal spent = Math.Min(stock,missing);
            decimal unpaid = missing-spent;
            int penalty = unpaid switch { <= .25m => 0, <= .50m => 1, <= .75m => 2, _ => 3 };
            units[i] = ship with { NavalReserveDays = stock-spent, HungerPenalty = Officer(ship) ? Math.Min(penalty,1) : penalty,
                HungryTurns = unpaid > 0 ? Math.Min(3,ship.HungryTurns+1) : 0 };
        }
        foreach (int i in army.OrderBy(i => BaseNeed(units[i]) == 0 ? decimal.MaxValue : (decimal)units[i].Rations/BaseNeed(units[i])))
        {
            var u = units[i];
            if (!Carries(w,u)) continue;
            long need = checked(BaseNeed(u)*(over?2:1));
            bool sea = w.Cells[u.Cell].Terrain.Sea;
            var routes=ledger.Net.Routes(u.Cell).ToArray();
            if(sea && ledger.Net.OpenPort(u.Cell))
                u=u with { VoyageDays=Math.Max(u.VoyageDays,checked(14+w.Cells[u.Cell].BuildingLevel)) };
            long unpaid = need;
            foreach (var route in routes)
            {
                unpaid -= ledger.Take(route.Group,unpaid);
                if (unpaid == 0) break;
            }
            long fromPack = Math.Min(u.Rations,unpaid);
            int hunger = fromPack == unpaid ? 0 : Math.Min(3,u.HungryTurns+1);
            int penalty = protectedCells.Contains(u.Cell) ? Math.Min(1,hunger) : hunger;
            u = units[i] = u with { Rations = u.Rations-fromPack, HungryTurns = hunger, HungerPenalty = penalty, SuppliedAtTurnStart = protectedCells.Contains(u.Cell) };
            if (routes.Length > 0 && need > 0 && u.Rations < Capacity(u,need,sea))
                refill.Add(((decimal)u.Rations/need,i,need));
        }
        foreach (var entry in refill)
        {
            var (_,i,need) = entry; var u = units[i];
            long capacity = Capacity(u,need,w.Cells[u.Cell].Terrain.Sea);
            long wanted = Math.Min(need,capacity-u.Rations);
            long added = 0;
            foreach (var route in ledger.Net.Routes(u.Cell))
            {
                added += ledger.Take(route.Group,wanted-added);
                if (added == wanted) break;
            }
            if (added == 0) continue;
            units[i] = u with { Rations = u.Rations+added };
        }
        if (fleetPaid == fleetNeed)
        {
            // Current meals and land pack refills have already been funded.
            foreach (int i in army.Where(i => Warship(units[i]) && units[i].NavalReserveDays < NavalEndurance)
                .OrderBy(i => units[i].NavalReserveDays))
            {
                var ship = units[i];
                long daily = checked(BaseNeed(ship)*(over ? 2 : 1));
                if (daily == 0) continue;
                decimal stock = ship.NavalReserveDays!.Value;
                decimal refillDays = Math.Min(1m,NavalEndurance-stock);
                long wanted = (long)Math.Ceiling(decimal.Round(refillDays*daily,12));
                long received = ledger.Take(ledger.Net.Home,wanted);
                if (received == 0) break;
                units[i] = ship with { NavalReserveDays = stock+(received==wanted ? refillDays : (decimal)received/daily) };
            }
        }
        return TransitDiplomacy.AfterSettlement(ledger.Apply(w with { Units = units, Factions = w.Factions.Select(x =>
            x.Id == f.Id ? x with { Shortage = navalShortage } : x).ToArray() }),f.Id);
    }
}
