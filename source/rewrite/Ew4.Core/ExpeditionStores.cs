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
        var treasury = w.Factions.ToDictionary(f => f.Id, f => Math.Max(0, f.OpeningFoodBudget ?? f.Resources.Food));
        var factors = w.Factions.ToDictionary(f => f.Id, f => WorldArmyCapacity.IsOverLimit(w,f.Id) ? 2 : 1);
        var units = w.Units.Select(u =>
        {
            bool embarked = Carries(w,u) && w.Cells[u.Cell].Terrain.Sea;
            if (embarked) u = u with { VoyageDays = VoyageCapacityDays(w,u,u.Cell) };
            long rations = Warship(u) ? ShipCapacity(u) : Carries(w,u)
                ? Capacity(u,checked(BaseNeed(u)*factors[u.Owner]),embarked) : FortCapacity(u);
            return u with { Rations = rations, NavalReserveDays = null, HungryTurns = 0, HungerPenalty = 0,
                SuppliedAtTurnStart = false, SupervisedFort = false };
        }).ToArray();
        var cells = w.Cells.Select(c => c.StoredFood == 0 ? c : c with { StoredFood=0 }).ToArray();
        var factions = w.Factions.Select(f => f with {
            OpeningFoodBudget = treasury[f.Id], Resources = f.Resources with { Food = treasury[f.Id] },
            ReserveFood = 0, FoodMirror = 0, PortCargo = new System.Collections.Generic.Dictionary<int,long>()
        }).ToArray();
        return WithEmptyAccounts(w with { Units = units, Cells = cells, Factions = factions, PersistedSupplyStores = true });
    }
}
