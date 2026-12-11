using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public static partial class RegionalFood
{
    internal sealed class FieldRelays
    {
        private readonly WorldState world;
        private readonly Ledger ledger;
        private readonly UnitState[] units;
        private readonly int[] donors;
        private readonly NavalSupplyRoutes routes;
        private readonly int dailyFactor;

        internal FieldRelays(WorldState world, string owner, Ledger ledger, UnitState[] units)
        {
            this.world = world;
            this.ledger = ledger;
            this.units = units;
            routes = NavalSupplyRoutes.For(world, owner);
            dailyFactor = WorldArmyCapacity.IsOverLimit(world,owner) ? 2 : 1;
            donors = Enumerable.Range(0,units.Length).Where(i => units[i].Owner == owner &&
                (Warship(units[i]) || FortCapacity(units[i]) > 0)).OrderBy(i => Warship(units[i]))
                .ThenBy(i => units[i].Id,StringComparer.Ordinal).ToArray();
        }

        internal bool Funded(int port) => ledger.Total(ledger.Group(port)) > 0;
        internal int? ReturnTurns(UnitState ship) => routes.ReturnTurns(ship,Funded);
        internal long ReturnReserve(UnitState ship,int? turns) => turns is int t
            ? Math.Min(ShipCapacity(ship),checked((t + 2L) * BaseNeed(ship) * dailyFactor)) : ShipCapacity(ship);
        internal long Available(UnitState donor)
        {
            if (!Warship(donor)) return donor.Combatant.ConstructionTurns == 0 ? donor.Rations : 0;
            if (donor.SupplyLoadingRound == world.Round || donor.Rations == 0) return 0;
            return Math.Max(0,donor.Rations - ReturnReserve(donor,ReturnTurns(donor)));
        }

        internal long AvailableAt(int target) => donors.Where(i => units[i].Rations > 0 && routes.Reaches(units[i].Cell,target))
            .Sum(i => Available(units[i]));

        internal long Transfer(int target,long wanted,bool shipsOnly,Dictionary<string,long>? debits = null)
        {
            long added = 0;
            foreach (int i in donors)
            {
                if (added == wanted) break;
                var donor = units[i];
                if (donor.Rations <= 0 || shipsOnly && !Warship(donor) || !routes.Reaches(donor.Cell,target)) continue;
                long amount = Math.Min(wanted-added,Available(donor));
                if (amount <= 0) continue;
                units[i] = donor with { Rations = donor.Rations - amount };
                if (debits != null) debits[donor.Id] = checked(debits.GetValueOrDefault(donor.Id) + amount);
                added += amount;
            }
            return added;
        }

        internal void FeedShips(IEnumerable<int> slots, Action? refillPacks)
        {
            var titles = world.Commanders.ToDictionary(c => c.Id,c => c.Title.Level);
            var loads = new List<(int Slot,long Daily,long Target,int[] Groups)>();
            foreach (int i in slots.Where(i => Warship(units[i]))
                .OrderByDescending(i => units[i].HungryTurns)
                .ThenByDescending(i => units[i].CommanderId != null)
                .ThenByDescending(i => titles.GetValueOrDefault(units[i].CommanderId ?? ""))
                .ThenByDescending(i => int.TryParse(units[i].Veterancy,out int grade) ? grade : 0)
                .ThenByDescending(i => units[i].Experience)
                .ThenByDescending(i => units[i].Combatant.Profile.MaxHealth)
                .ThenBy(i => units[i].Id,StringComparer.Ordinal))
            {
                var ship = units[i];
                long capacity = ShipCapacity(ship);
                long daily = checked(BaseNeed(ship)*dailyFactor);
                long unpaid = Math.Max(0,daily-ship.Rations);
                long afterMeal = Math.Max(0,ship.Rations-daily);
                long paid = 0;
                // A full escort can use its stores for an operation before it needs to reload.
                if (ship.Rations < capacity)
                {
                    var ports = routes.NearbyPorts(ship.Cell).Where(Funded).ToArray();
                    bool atCenter = ports.Contains(ship.Cell);
                    if (ports.Length > 0)
                    {
                        long duration = atCenter ? 2 : 5;
                        long target = Math.Min(capacity,ship.Rations + (capacity + duration - 1)/duration);
                        int[] groups = ports.Select(ledger.Group).Distinct().ToArray();
                        paid = TakeFromGroups(ledger,groups,unpaid);
                        loads.Add((i,daily,target,groups));
                    }
                }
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
            refillPacks();
            Load(days:null);

            void Load(int? days)
            {
                foreach (var (slot,daily,target,groups) in loads)
                {
                    var ship=units[slot];
                    long goal = days.HasValue ? Math.Min(target,checked(days.Value*daily)) : target;
                    if (goal <= ship.Rations) continue;
                    long added = TakeFromGroups(ledger,groups,goal - ship.Rations);
                    if (added > 0) units[slot] = ship with { Rations = ship.Rations+added, SupplyLoadingRound = world.Round };
                }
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
                received += Transfer(fort.Cell,wanted-received,shipsOnly:true);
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

    private static long TakeFromGroups(Ledger ledger,IEnumerable<int> groups,long wanted)
    {
        long added = 0;
        foreach (int group in groups.Distinct())
        {
            if (added >= wanted) break;
            added += ledger.Take(group,wanted-added);
        }
        return added;
    }
}
