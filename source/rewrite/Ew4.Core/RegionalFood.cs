using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public static partial class RegionalFood
{
    internal const int LegacyNavalEndurance = 20;
    private static bool Warship(UnitState unit) => unit.Combatant.Profile.Category == "naval";
    public static bool Carries(WorldState w, UnitState u) => u.Combatant.Profile.Category is not ("naval" or "fort") && !WorldUnitLayers.Air(w,u);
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
        checked(need * (sea ? Math.Max(15,u.VoyageDays) : 5 + (Officer(u) ? 2 : 0) + u.TrainingBonus(2,4)));

    public static WorldState Initialize(WorldState w, WorldState? opening = null)
    {
        if (w.Jurisdictions == null) return w;
        if (w.RegionalSupply)
        {
            w = SplitLegacyStocks(MigrateUnitStores(w));
            if (w.FoodRelayRules) return Reconcile(w);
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
        var factions = w.Factions.Select(f => f with { SupplyCapital = f.Capital?.Cell ?? defaults.GetValueOrDefault(f.Id) }).ToArray();
        w = w with { RegionalSupply = true, FoodRelayRules = true, Factions = factions };
        return opening == null ? AllocateOpeningFood(w) : WithEmptyAccounts(Reconcile(MigrateUnitStores(w)));
    }

    // The treasury survives movement and ownership changes independently of local stores.
    internal sealed partial class Ledger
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
            National = f.Resources.Food;
        }
        internal Ledger(Ledger source)
        {
            Net = source.Net; National = source.National;
            faction = source.faction;
            stock = new(source.stock);
            cargo = new(source.cargo);
            openCargo = new(source.openCargo);
            stores = source.stores.ToDictionary(pair => pair.Key,pair => new List<int>(pair.Value));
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
        internal IEnumerable<int> FundedGroups => stores.Keys;
        internal long Total(int group) => stores.TryGetValue(group,out var list) ? list.Sum(c => stock[c]) : 0;
        internal long Take(int group,long wanted)
        {
            if (wanted <= 0 || !stores.TryGetValue(group,out var list)) return 0;
            long remaining = wanted;
            // A connected network uses this turn's harvest first. Otherwise an
            // old, low-index warehouse could pay for meals while fresh food is taxed.
            if (opening != null && produced != null)
            {
                foreach (int s in list)
                {
                    if (!produced.ContainsKey(s)) continue;
                    long fresh = Math.Max(0,DistrictStock(s)-opening.GetValueOrDefault(s));
                    long amount = Math.Min(fresh,remaining);
                    stock[s] -= amount;
                    remaining -= amount;
                    if (remaining == 0) return wanted;
                }
            }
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
        // Cargo unloaded at a port is private expedition stock. It can feed local
        // units, but never becomes district grain just because a treaty is active.
        private long DistrictStock(int store) => stock[store] - (openCargo.Contains(store) ? cargo.GetValueOrDefault(store) : 0);

        internal WorldState Apply(WorldState w)
        {
            var f = w.Factions.Single(p => p.Id == faction.Id);
            long balance = checked(f.Resources.Food + (National - faction.Resources.Food));
            var updated = f with { Resources = f.Resources with { Food = balance }, ReserveFood = stock.GetValueOrDefault(-1) };
            if (cargo.Count!=f.PortCargo.Count || cargo.Any(p=>f.PortCargo.GetValueOrDefault(p.Key)!=p.Value))
                updated=updated with { PortCargo=cargo };
            CellState[]? cells = null;
            foreach (int s in stock.Keys)
            {
                if (s<0 || Net.GuestSite(s)) continue;
                long n=DistrictStock(s);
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
        return NormalizePacks(w);
    }

    private static WorldState NormalizePacks(WorldState w)
    {
        var factors = new Dictionary<string,int>();
        var ledgers = new Dictionary<string,Ledger>();
        UnitState[]? units = null;
        for (int i=0;i<w.Units.Count;i++)
        {
            var u = w.Units[i];
            if (u.Rations <= 0) continue;
            if (Warship(u) || u.Combatant.Profile.Category == "fort")
            {
                long limit = Warship(u) ? ShipCapacity(u) : FortCapacity(u);
                if (u.Rations > limit)
                {
                    units ??= w.Units.ToArray();
                    units[i] = u with { Rations=limit };
                }
                continue;
            }
            if (!Carries(w,u)) continue;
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
        return NormalizePacks(w);
    }

    internal static WorldState EquipRecruit(WorldState w, string id)
    {
        if (!w.RegionalSupply) return w;
        var u = w.Units.Single(x => x.Id == id);
        // Newly built ships use the normal dock loading schedule. Only scenario deployment
        // commissions a ship with a full hold, independently of the designed opening budget.
        if (!Carries(w,u)) return w;
        var ledger = new Ledger(w,w.Factions.Single(f => f.Id == u.Owner));
        int group = ledger.Group(ledger.Net.StoreAt(u.Cell));
        bool embarked = w.Cells[u.Cell].Terrain.Sea;
        if (embarked) u = u with { VoyageDays=VoyageCapacityDays(w,u,u.Cell) };
        long capacity = Capacity(u,Daily(w,u),embarked);
        long carried = ledger.Take(group,capacity);
        return ledger.Apply(w with { Units = w.Units.Select(p => p.Id == id ? u with { Rations = carried, HungerPenalty = 0 } : p).ToArray() });
    }

    public sealed record LandingLoad(long Carried,long Deposited,long Lost,int Port,long Supplied = 0);
    public static LandingLoad? LandingPreview(WorldState w,UnitState actor,IReadOnlyList<int> path,WorldTurnRules? turns=null)
    {
        if (!w.RegionalSupply || !Carries(w,actor) || path.Count==0 || w.Cells[path[path.Count-1]].Terrain.Sea ||
            !w.Cells[actor.Cell].Terrain.Sea && !path.Any(c=>w.Cells[c].Terrain.Sea)) return null;
        PlanVoyage(w,actor,path,turns,out _,out _,out _,out var landing,out _);
        return landing;
    }

    private static void PlanVoyage(WorldState w,UnitState actor,IReadOnlyList<int> path,WorldTurnRules? turns,out Ledger? ledger,
        out long carried,out int days,out LandingLoad? landing,out Dictionary<string,long>? debits)
    {
        int previous=actor.Cell;
        ledger=null; landing=null; debits=null; carried=actor.Rations; days=actor.VoyageDays;
        long need=0;
        int beach=-1;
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
                    beach=-1;
                    landing=null;
                    days=VoyageCapacityDays(w,actor,port>=0?port:previous);
                    long free=Math.Max(0,checked(need*days)-carried);
                    foreach(var route in ledger.Net.Routes(port>=0?port:previous, includeCoastal: false))
                    {
                        if (free==0) break;
                        long loaded=ledger.Take(route.Group,free); carried+=loaded; free-=loaded;
                    }
                }
                else
                {
                    days=0; beach=cell;
                    long excess=Math.Max(0,carried-Capacity(actor,need,false)); carried-=excess;
                    int port=excess>0 ? ledger.Net.LandingPort(cell) : -1;
                    if (port>=0) ledger.Unload(port,excess);
                    landing=new(carried,port>=0?excess:0,port<0?excess:0,port);
                }
            }
            previous=cell;
        }
        if (beach < 0 || ledger == null || landing == null || actor.LastSupplyRound == w.Round) return;
        long room = Capacity(actor,need,false)-carried;
        if (room <= 0 || !w.Units.Any(u => u.Owner == actor.Owner && Warship(u) && u.Rations > 0)) return;
        var relays = new FieldRelays(w,actor.Owner,ledger,w.Units.ToArray(),turns,mealsPaid:false);
        debits = new(StringComparer.Ordinal);
        long added = relays.Transfer(beach,room,shipsOnly:true,debits,actor.Id);
        carried += added;
        landing = landing with { Carried=carried, Supplied=added };
    }

    internal static long VoyageRations(WorldState world,UnitState actor,IReadOnlyList<int> path,WorldTurnRules? turns=null)
    {
        PlanVoyage(world,actor,path,turns,out _,out long carried,out _,out _,out _);
        return carried;
    }

    internal static WorldState Voyage(WorldState before,WorldState after,UnitState actor,IReadOnlyList<int> path,WorldTurnRules? turns=null)
    {
        if (!before.RegionalSupply || !Carries(before,actor)) return after;
        PlanVoyage(before,actor,path,turns,out var ledger,out long carried,out int days,out var load,out var debits);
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
            ? u with {Rations=carried,VoyageDays=days,Landing=landing,
                LastSupplyRound=load?.Supplied > 0 ? before.Round : u.LastSupplyRound}
            : debits != null && debits.TryGetValue(u.Id,out long spent) ? (u.ReliefRecipient == actor.Id ? CompleteDelivery(u) : u) with { Rations=u.Rations-spent } : u).ToArray() });
    }

    internal static void CreditTurnIncome(WorldState w, FactionState f, WorldTurnRules rules, Ledger ledger, bool over)
    {
        long accumulated = 0;
        void Produce(int store,long value)
        {
            long before = accumulated; accumulated = checked(accumulated+value);
            ledger.Harvest(store,over ? accumulated/2-before/2 : value);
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

    // Forecast and settlement must use the same pack priority, including ties.
    internal static IEnumerable<(int Index,long Need)> GroundMealQueue(WorldState w,UnitState[] units,IEnumerable<int> army) =>
        army.Where(i => Carries(w,units[i]))
            .Select(i => (Index:i,Need:BaseNeed(units[i])))
            .OrderBy(t => t.Need == 0 ? decimal.MaxValue : (decimal)units[t.Index].Rations/t.Need);

    internal static long GroundBill(Ledger ledger,int cell,long need) =>
        need - TakeFromGroups(ledger,ledger.Net.Routes(cell).Select(r=>r.Group),need,emergency:true);

    internal static IReadOnlyList<int> PayGroundMeals(WorldState w,Ledger ledger,UnitState[] units,IEnumerable<int> army,
        int factor,Dictionary<int,long>? unpaidMeals = null)
    {
        var troops = new List<int>();
        foreach (var (i,baseNeed) in GroundMealQueue(w,units,army))
        {
            troops.Add(i);
            var u = units[i];
            long need = checked(baseNeed*factor);
            bool sea = w.Cells[u.Cell].Terrain.Sea;
            if (sea && ledger.Net.OpenPort(u.Cell))
                u = u with { VoyageDays = Math.Max(u.VoyageDays,VoyageCapacityDays(w,u,u.Cell)) };
            long bill = GroundBill(ledger,u.Cell,need);
            long fromPack = Math.Min(u.Rations,bill);
            if (unpaidMeals != null) unpaidMeals[i] = bill - fromPack;
            units[i] = u with { Rations = u.Rations-fromPack };
        }
        return troops;
    }

    internal static WorldState Settle(WorldState w, FactionState f, WorldTurnRules rules)
    {
        if (w.Round == 1) return w;
        w=NormalizePacks(w);
        f=w.Factions.Single(p => p.Id==f.Id);
        var ledger = new Ledger(w,f);
        bool over = WorldArmyCapacity.IsOverLimit(w,f.Id);
        ledger.BeginSettlement();
        CreditTurnIncome(w,f,rules,ledger,over);
        var units = w.Units.ToArray();
        var army = Enumerable.Range(0,units.Length).Where(i => units[i].Owner == f.Id)
            .OrderBy(i => units[i].Id,StringComparer.Ordinal).ToArray();
        var map = new HexMap(w.Width,w.Height);
        var protectedCells = army.Select(i => units[i]).Where(u => Officer(u) && !WorldUnitLayers.Air(w,u))
            .SelectMany(u => map.Within(u.Cell,1,true)).ToHashSet();
        var relays = new FieldRelays(w,f.Id,ledger,units,rules,settling:true);
        int factor = over ? 2 : 1;
        long airNeed = army.Where(i => WorldUnitLayers.Air(w,units[i])).Sum(i => checked(BaseNeed(units[i])*factor));
        long airPaid = ledger.Take(ledger.Net.Home,airNeed);
        int shortage = airPaid == airNeed ? 0 : ((decimal)airPaid/airNeed) switch
            { >= .75m => 1, >= .50m => 2, >= .25m => 3, _ => 4 };

        var unpaidMeals = new Dictionary<int,long>();
        var troops = PayGroundMeals(w,ledger,units,army,factor,unpaidMeals);

        relays.FeedShips(army, () => RefillPacks(w,ledger,units,troops,factor));
        foreach (int i in troops)
        {
            var u = units[i];
            long unpaid = unpaidMeals[i];
            if (u.Rations == 0 && u.LastSupplyRound != w.Round)
            {
                long wanted = Capacity(u,checked(BaseNeed(u)*factor),sea:false);
                long delivered = relays.Transfer(u.Cell,wanted,shipsOnly:false,recipient:u.Id,mealDue:unpaid);
                if (delivered > 0)
                {
                    long paid = Math.Min(unpaid,delivered);
                    unpaid -= paid;
                    u = u with { Rations = delivered-paid, LastSupplyRound = w.Round };
                }
            }
            int hunger = unpaid == 0 ? 0 : Math.Min(3,u.HungryTurns+1);
            bool covered = protectedCells.Contains(u.Cell);
            units[i] = u with { HungryTurns=hunger, HungerPenalty=covered ? Math.Min(1,hunger) : hunger,
                SuppliedAtTurnStart=covered };
        }
        relays.ReceiveFromForts();
        relays.FillForts(army);
        w = ledger.CloseSettlement(w,rules.ResourceCap);
        return TransitDiplomacy.AfterSettlement(ledger.Apply(w with { Units = units, Factions = w.Factions.Select(x =>
            x.Id == f.Id ? x with { Shortage = shortage } : x).ToArray() }),f.Id);
    }
}
