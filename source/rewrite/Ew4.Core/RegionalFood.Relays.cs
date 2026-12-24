using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public static partial class RegionalFood
{
    internal static bool HungerConfused(UnitState u) => u.Morale.Effective == -3 && u.HungryTurns > 0 &&
        (u.HungerPenalty ?? u.HungryTurns) > 0 &&
        TurnEconomy.Morale(u.Morale.Baseline,u.Morale.Duration,u.LocalPenalty,0,u.IgnoresShortageMorale,
            u.Combatant.Has(Ew4Combat.Skill(3)),0,u.HasFlagBearer) > -3;

    internal static long NavalDistressCargo(UnitState u,long daily) => Math.Max(0,checked(3*daily)-u.Rations);

    // A reachable national reserve can keep a ship alive, but cannot fund ordinary cargo.
    internal static long EmergencyStock(Ledger ledger,int group) =>
        ledger.Net.Capital >= 0 && group == ledger.Net.Home ? ledger.National : 0;

    internal static IEnumerable<int> FleetQueue(WorldState world,IReadOnlyList<UnitState> units,IEnumerable<int> slots)
    {
        var titles = world.Commanders.ToDictionary(c => c.Id,c => c.Title.Level);
        return slots.Where(i => Warship(units[i]))
            .OrderByDescending(i => units[i].HungryTurns)
            .ThenByDescending(i => units[i].CommanderId != null)
            .ThenByDescending(i => titles.GetValueOrDefault(units[i].CommanderId ?? ""))
            .ThenByDescending(i => int.TryParse(units[i].Veterancy,out int grade) ? grade : 0)
            .ThenByDescending(i => units[i].Experience)
            .ThenByDescending(i => units[i].Combatant.Profile.MaxHealth)
            .ThenBy(i => units[i].Id,StringComparer.Ordinal);
    }

    internal static UnitState CompleteDelivery(UnitState ship) => ship with
    {
        ReliefRecipient = null, ReliefPort = null,
        ReliefRoute = ship.ReliefRoute is {} route
            ? route with { Forts = route.Forts.Where(call => !call.BeforeDelivery).ToArray() } : null
    };

    internal sealed class FieldRelays
    {
        private readonly WorldState world;
        private readonly Ledger ledger;
        private readonly UnitState[] units;
        private readonly int[] donors;
        private readonly NavalSupplyRoutes routes;
        private readonly int dailyFactor;
        private readonly Lazy<NavalPortForecast> returnPorts;
        private static readonly MovementRules standardMovement=new();
        private readonly int settlementOffset;
        private List<(int Ship,NavalFortCall Call,long Unpaid)>? fortVisits;
        private readonly Dictionary<string,UnitState>? missions;

        internal FieldRelays(WorldState world, string owner, Ledger ledger, UnitState[] units,
            WorldTurnRules? turns=null,bool mealsPaid=true,bool settling=false)
        {
            this.world = world;
            this.ledger = ledger;
            this.units = units;
            settlementOffset=settling ? 1 : 0;
            routes = NavalSupplyRoutes.For(world, owner);
            dailyFactor = WorldArmyCapacity.IsOverLimit(world,owner) ? 2 : 1;
            returnPorts=new(()=>NavalPortForecast.ForSettlement(world,owner,ledger,units,turns,mealsPaid));
            if (units.Any(u => u.Owner == owner && u.ReliefRecipient != null))
            {
                var targets = units.Where(u => u.Owner == owner && u.ReliefRecipient != null)
                    .Select(u => u.ReliefRecipient!).ToHashSet(StringComparer.Ordinal);
                missions = world.Units.Where(u => u.Owner == owner && targets.Contains(u.Id) && world.Cells[u.Cell].Terrain.Sea)
                    .ToDictionary(u => u.Id,StringComparer.Ordinal);
            }
            donors = Enumerable.Range(0,units.Length).Where(i => units[i].Owner == owner &&
                (Warship(units[i]) || FortCapacity(units[i]) > 0)).OrderBy(i => Warship(units[i]))
                .ThenBy(i => units[i].Id,StringComparer.Ordinal).ToArray();
        }

        internal bool Funded(int port)
        {
            int group = ledger.Group(port);
            return ledger.Total(group) > 0 || EmergencyStock(ledger,group) > 0;
        }
        private bool OpenOnArrival(UnitState ship,int port,int days) => world.Cells[port].Owner==ship.Owner ||
            returnPorts.Value.CanReplenishAt(ship,port,checked(Math.Max(0,days-1)+settlementOffset));
        internal int? ReturnTurns(UnitState ship) => routes.NearestRefuge(ship,p=>returnPorts.Value.CanReplenish(ship,p),
            standardMovement,Math.Max(0,ship.ExtensionMovementLimit??ship.Combatant.Profile.Movement),
            (p,days)=>OpenOnArrival(ship,p,days))?.Turns;
        internal long ReturnReserve(UnitState ship) =>
            NavalVoyage.ProtectedReserve(world,ship,p=>returnPorts.Value.CanReplenish(ship,p),
                currentUnits:units,dailyNeed:checked(BaseNeed(ship)*dailyFactor),eligibleAtArrival:(p,days)=>OpenOnArrival(ship,p,days));
        internal long Available(UnitState donor,long? protectedReserve = null)
        {
            if (donor.Combatant.ConstructionTurns > 0) return 0;
            if (!Warship(donor)) return donor.Rations;
            if (donor.SupplyLoadingRound == world.Round || donor.Rations == 0) return 0;
            if (DockedCall(donor) != null) return 0;
            return Math.Max(0,donor.Rations - (protectedReserve ?? ReturnReserve(donor)));
        }

        private long MissionCargo(UnitState donor,out UnitState? target)
        {
            target = donor.ReliefRecipient is string id ? missions?.GetValueOrDefault(id) : null;
            if (target == null || target.Id == donor.Id) return 0;
            long daily = checked(BaseNeed(target)*dailyFactor);
            if (Warship(target)) return HungerConfused(target) ? NavalDistressCargo(target,daily) : 0;
            return Carries(world,target) && (target.Rations < 5m*daily || HungerConfused(target))
                ? Capacity(target,daily,sea:false) : 0;
        }

        internal long SpareFor(UnitState donor,string? recipient)
        {
            long free = Available(donor);
            if (free <= 0 || donor.ReliefRecipient == null || donor.ReliefRecipient == recipient) return free;
            long cargo = MissionCargo(donor,out var patient);
            if (cargo > 0 && donor.ReliefRoute != null && patient != null &&
                !(Warship(patient) ? routes.ReachesAtSea(donor.Cell,patient.Cell) : routes.Reaches(donor.Cell,patient.Cell))) return 0;
            return Math.Max(0,free-cargo);
        }

        private NavalFortCall? DockedCall(UnitState ship)
        {
            var call = ship.ReliefRoute?.Forts.FirstOrDefault(c => c.BeforeDelivery == (ship.ReliefRecipient != null));
            return call?.Cell == ship.Cell && world.Cells[ship.Cell].Terrain.Sea ? call : null;
        }

        internal long AvailableAt(int target,string? recipient = null) => donors.Where(i => units[i].Rations > 0 && routes.Reaches(units[i].Cell,target))
            .Sum(i => SpareFor(units[i],recipient));

        internal long Transfer(int target,long wanted,bool shipsOnly,Dictionary<string,long>? debits = null,string? recipient = null,
            long mealDue = 0,bool storingAtFort = false)
        {
            long added = 0;
            int promised = -1;
            foreach (int i in donors)
            {
                if (added == wanted) break;
                var donor = units[i];
                if (donor.Rations <= 0 || shipsOnly && !Warship(donor) ||
                    !routes.Reaches(donor.Cell,target)) continue;
                if (storingAtFort && (donor.ReliefRoute?.Forts.Any(c=>c.FortId==recipient)==true ||
                    fortVisits?.Any(v=>v.Ship==i && v.Call.FortId==recipient)==true)) continue;
                long amount = Math.Min(wanted-added,SpareFor(donor,recipient));
                if (amount <= 0) continue;
                units[i] = donor with { Rations = donor.Rations - amount };
                if (recipient != null && donor.ReliefRecipient == recipient) promised = i;
                if (debits != null) debits[donor.Id] = checked(debits.GetValueOrDefault(donor.Id) + amount);
                added += amount;
            }
            if (promised >= 0 && added >= mealDue) units[promised] = CompleteDelivery(units[promised]);
            return added;
        }

        internal void FeedShips(IEnumerable<int> slots, Action? refillPacks, int forecastShip = -1, int forecastPort = -1)
        {
            var loads = new List<(int Slot,long Daily,long Target,int[] Groups)>();
            var distress = new List<(int Slot,long Unpaid,long Daily)>();
            foreach (int i in FleetQueue(world,units,slots))
            {
                var ship = units[i];
                long capacity = ShipCapacity(ship);
                long daily = checked(BaseNeed(ship)*dailyFactor);
                long unpaid = Math.Max(0,daily-ship.Rations);
                long afterMeal = Math.Max(0,ship.Rations-daily);
                long paid = 0;
                // A full escort can use its stores for an operation before it needs to reload.
                // A coverage forecast includes every other vessel currently waiting for food.
                // It never books or executes another rescue while forecasting the port queue.
                UnitState? recipient = null;
                long mission = forecastShip < 0 ? MissionCargo(ship,out recipient) : 0;
                bool onStation = recipient != null && mission > 0 && ship.Combatant.ConstructionTurns == 0 &&
                    DockedCall(ship) == null && ship.SupplyLoadingRound != world.Round && (Warship(recipient)
                        ? routes.ReachesAtSea(ship.Cell,recipient.Cell) && afterMeal - mission >= ReturnReserve(ship)
                        : routes.Reaches(ship.Cell,recipient.Cell) &&
                          afterMeal - checked(BaseNeed(recipient)*dailyFactor) >= ReturnReserve(ship));
                if (ship.Rations < capacity && !onStation)
                {
                    var ports = i == forecastShip ? (Funded(forecastPort) ? [forecastPort] : Array.Empty<int>())
                        : routes.NearbyPorts(ship.Cell).Where(Funded).ToArray();
                    // A dry berth eligible for emergency rations does not accelerate
                    // bulk loading from a different, offshore source.
                    bool atCenter = ports.Contains(ship.Cell) && ledger.Total(ledger.Group(ship.Cell)) > 0;
                    if (ports.Length > 0)
                    {
                        long duration = atCenter ? 2 : 5;
                        long target = Math.Min(capacity,ship.Rations + (capacity + duration - 1)/duration);
                        int[] groups = ports.Select(ledger.Group).Distinct().ToArray();
                        paid = TakeFromGroups(ledger,groups,unpaid,emergency:true);
                        loads.Add((i,daily,target,groups));
                    }
                }
                if (DockedCall(ship) is {} call)
                    (fortVisits ??= new()).Add((i,call,unpaid-paid));
                if (forecastShip < 0 && unpaid > paid && missions?.ContainsKey(ship.Id) == true && HungerConfused(ship) &&
                    ship.LastSupplyRound != world.Round)
                    distress.Add((i,unpaid-paid,daily));
                int hunger = unpaid == paid ? 0 : Math.Min(3,ship.HungryTurns + 1);
                units[i] = ship with { Rations = afterMeal,
                    SupplyLoadingRound = paid > 0 ? world.Round : ship.Rations == capacity ? 0 : ship.SupplyLoadingRound,
                    HungryTurns = hunger, HungerPenalty = Officer(ship) ? Math.Min(hunger,1) : hunger };
            }

            // Pay every reachable ship's meal before storing any surplus. Issue one day
            // to all needy ships before issuing the second, then let field units pack.
            Load(days:1);
            Load(days:2);
            if (refillPacks == null) return;
            foreach (var (slot,unpaid,daily) in distress)
            {
                var patient = units[slot];
                long reserve = Math.Min(ShipCapacity(patient),checked(2*daily));
                long needed = checked(unpaid + Math.Max(0,reserve-patient.Rations));
                foreach (int index in donors)
                {
                    var escort = units[index];
                    if (escort.ReliefRecipient != patient.Id || escort.Id == patient.Id || !Warship(escort) ||
                        !routes.ReachesAtSea(escort.Cell,patient.Cell) || Available(escort) < needed) continue;
                    units[index] = CompleteDelivery(escort with { Rations = escort.Rations-needed });
                    units[slot] = patient with { Rations = Math.Max(reserve,patient.Rations), LastSupplyRound = world.Round,
                        HungryTurns = 0, HungerPenalty = 0 };
                    break;
                }
            }
            refillPacks();
            Load(days:null);

            void Load(int? days)
            {
                foreach (var (slot,daily,target,groups) in loads)
                {
                    var ship=units[slot];
                    long goal = days.HasValue ? Math.Min(target,checked(days.Value*daily)) : target;
                    if (goal <= ship.Rations) continue;
                    long added = TakeFromGroups(ledger,groups,goal - ship.Rations,emergency:days.HasValue);
                    if (added > 0) units[slot] = ship with { Rations = ship.Rations+added, SupplyLoadingRound = world.Round };
                }
            }
        }

        // Consume a booked fort call after the field army has eaten and before forts refill.
        // Both ledgers are updated together. A missing, captured or drained fort yields no credit.
        internal void ReceiveFromForts()
        {
            if (fortVisits == null) return;
            foreach (var (slot,call,unpaid) in fortVisits)
            {
                var ship = units[slot];
                if (DockedCall(ship) != call) continue;
                var route = ship.ReliefRoute!;
                var remaining = route.Forts.ToList();
                remaining.Remove(call);
                ship = ship with { ReliefRoute = route with { Forts = remaining.ToArray() } };
                units[slot] = ship;
                if (call.Rations <= 0 || ship.Combatant.ConstructionTurns > 0) continue;
                int fortIndex = Array.FindIndex(units,u => u.Id == call.FortId && u.Owner == ship.Owner);
                if (fortIndex < 0) continue;
                var fort = units[fortIndex];
                if (fort.Combatant.ConstructionTurns > 0 || FortCapacity(fort) == 0 ||
                    fort.Rations <= 0 || !routes.Reaches(fort.Cell,ship.Cell)) continue;
                long bill = ship.HungryTurns > 0 ? unpaid : 0;
                long load = Math.Min(Math.Min(call.Rations,fort.Rations),checked(ShipCapacity(ship)-ship.Rations+bill));
                if (load <= 0) continue;
                units[fortIndex] = fort with { Rations = fort.Rations-load };
                bool fed = load >= bill;
                units[slot] = ship with { Rations = ship.Rations+Math.Max(0,load-bill), SupplyLoadingRound = world.Round,
                    HungryTurns = fed ? 0 : ship.HungryTurns, HungerPenalty = fed ? 0 : ship.HungerPenalty };
            }
        }

        internal void FillForts(IEnumerable<int> slots)
        {
            foreach (int i in slots)
            {
                var fort = units[i];
                if (fort.Combatant.ConstructionTurns > 0) continue;
                long wanted = Math.Min(100,FortCapacity(fort) - fort.Rations);
                if (wanted <= 0) continue;
                int local = ledger.Group(ledger.Net.StoreAt(fort.Cell));
                var served = ledger.Net.Routes(fort.Cell).Where(r => r.Group == local || ledger.Net.OpenPort(r.Source));
                long received = TakeFromGroups(ledger,served.Select(r=>r.Group),wanted);
                received += Transfer(fort.Cell,wanted-received,shipsOnly:true,recipient:fort.Id,storingAtFort:true);
                if (received > 0) units[i] = fort with { Rations = fort.Rations + received };
            }
        }
    }

    internal static void ReserveFleetRelief(WorldState w,string owner,Ledger forecast,int factor)
    {
        // Recruitment may spend the surplus after emergency loading. Only a ship
        // below three meals at the start of settlement can make an emergency claim.
        var low = w.Units.Where(u => u.Owner == owner && Warship(u) &&
            u.Rations < 3m*BaseNeed(u)*factor).ToArray();
        if (low.Length > 0)
            new FieldRelays(w,owner,forecast,low).FeedShips(Enumerable.Range(0,low.Length),null);
    }

    internal static void RefillPacks(WorldState w,Ledger ledger,UnitState[] units,IEnumerable<int> slots,int factor)
    {
        var refill = new SortedSet<(decimal Days,int Slot,long Need)>();
        foreach (int i in slots)
        {
            var u = units[i];
            if (!Carries(w,u)) continue;
            long need = checked(BaseNeed(u)*factor);
            if (need > 0 && u.Rations < Capacity(u,need,w.Cells[u.Cell].Terrain.Sea))
                refill.Add(((decimal)u.Rations/need,i,need));
        }
        foreach (var (_,i,need) in refill)
        {
            var u = units[i];
            long wanted = Math.Min(need,Capacity(u,need,w.Cells[u.Cell].Terrain.Sea)-u.Rations);
            long added = TakeFromGroups(ledger,ledger.Net.Routes(u.Cell).Select(r=>r.Group),wanted);
            if (added > 0) units[i] = u with { Rations = u.Rations+added };
        }
    }

    private static long TakeFromGroups(Ledger ledger,IEnumerable<int> groups,long wanted,bool emergency = false)
    {
        long added = 0;
        foreach (int group in groups.Distinct())
        {
            if (added >= wanted) break;
            added += ledger.Take(group,wanted-added);
        }
        // All accessible local stores share priority over the one national payment.
        if (emergency && added < wanted) added += ledger.TakeEmergency(groups,wanted-added);
        return added;
    }
}
