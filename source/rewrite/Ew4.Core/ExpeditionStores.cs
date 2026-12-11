using System;
using System.Linq;

namespace Ew4.Core;

public static partial class RegionalFood
{
    public static long ShipCapacity(UnitState unit) => Warship(unit)
        ? checked(unit.Support.FoodConsumption * (Officer(unit) ? 100L : 80L)) : 0;

    public static long FortCapacity(UnitState unit)
    {
        if (unit.Combatant.Profile.Category != "fort") return 0;
        foreach (string part in unit.Combatant.Profile.Id.Split('.'))
        {
            if (part == "small_fortress") return 60;
            if (part == "fortress") return 100;
            if (part == "large_fortress") return 200;
        }
        return 0;
    }

    public static int VoyageCapacityDays(WorldState w, UnitState unit, int cell)
    {
        if (cell < 0 || w.Jurisdictions == null || w.Cells[cell].BuildingKind != "port"
            || !SupplyNetwork.For(w,unit.Owner).OpenPort(cell)) return 15;
        return Math.Max(15, checked(14 + w.Cells[cell].BuildingLevel));
    }

    private static WorldState MigrateUnitStores(WorldState w)
    {
        if (w.PersistedSupplyStores) return w;
        var units = w.Units.Select(u =>
        {
            if (Warship(u))
            {
                decimal days = u.NavalReserveDays ?? LegacyNavalEndurance;
                // Legacy proportional payments used decimal days. Undo recurring-fraction noise
                // (for example one third of a three-point meal) before dropping sub-ration stock.
                long stock = checked((long)decimal.Floor(decimal.Round(days * u.Support.FoodConsumption,12)));
                return u with { Rations = stock, NavalReserveDays = null };
            }
            if (u.Combatant.Profile.Category == "fort") return u with { Rations = 0 };
            if (Carries(w,u) && w.Cells[u.Cell].Terrain.Sea)
                return u with { VoyageDays = Math.Max(u.VoyageDays,VoyageCapacityDays(w,u,u.Cell)) };
            return u;
        }).ToArray();
        return w with { Units = units, PersistedSupplyStores = true };
    }

    internal static WorldState AllocateOpeningFood(WorldState w)
    {
        if (w.Jurisdictions == null) return w;
        var unissued = w.Factions.ToDictionary(f => f.Id, f => Math.Max(0, f.OpeningFoodBudget ?? f.Resources.Food));
        var factors = w.Factions.ToDictionary(f => f.Id, f => WorldArmyCapacity.IsOverLimit(w,f.Id) ? 2 : 1);
        var units = w.Units.Select(u =>
        {
            bool embarked = Carries(w,u) && w.Cells[u.Cell].Terrain.Sea;
            if (embarked) u = u with { VoyageDays = VoyageCapacityDays(w,u,u.Cell) };
            long rations = Warship(u) ? ShipCapacity(u) : Carries(w,u)
                ? Capacity(u,checked(BaseNeed(u)*factors[u.Owner]),embarked) : 0;
            unissued[u.Owner] = Math.Max(0, unissued[u.Owner] - rations);
            return u with { Rations = rations, NavalReserveDays = null, HungryTurns = 0, HungerPenalty = 0,
                SuppliedAtTurnStart = false, SupervisedFort = false };
        }).ToArray();
        var cells = w.Cells.Select(c => c.StoredFood == 0 ? c : c with { StoredFood=0 }).ToArray();
        var centers = w.Jurisdictions!.CellCenters.Where(i => i >= 0).Distinct().OrderBy(i => i)
            .Where(i => cells[i].Owner != null).ToLookup(i => cells[i].Owner);
        var factions = w.Factions.Select(f =>
        {
            long remaining = unissued[f.Id];
            var network = SupplyNetwork.For(w,f.Id);
            var owned = centers[f.Id].ToArray();
            long reserve = 0;
            if (owned.Length == 0)
            {
                if (network.Capital >= 0) cells[network.Capital] = cells[network.Capital] with { StoredFood = remaining };
                else reserve = remaining;
            }
            else
            {
                int capital = network.Capital >= 0 ? network.OwnedDistrict(network.Capital) : -1;
                int weight = owned.Length + (owned.Contains(capital) ? 2 : 0);
                long share = remaining / weight, remainder = remaining % weight;
                int remainderStore = owned.Contains(capital) ? capital : owned[0];
                foreach (int center in owned)
                    cells[center] = cells[center] with { StoredFood = share * (center == capital ? 3 : 1)
                        + (center == remainderStore ? remainder : 0) };
            }
            // The ledger mirrors the mainland subtotal after physical stores have been placed.
            return f with { OpeningFoodBudget = f.OpeningFoodBudget ?? Math.Max(0,f.Resources.Food), ReserveFood = reserve,
                Resources = f.Resources with { Food = 0 }, FoodMirror = 0 };
        }).ToArray();
        return Reconcile(w with { Units = units, Cells = cells, Factions = factions, PersistedSupplyStores = true });
    }
}
