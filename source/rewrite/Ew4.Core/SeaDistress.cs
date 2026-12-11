using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

internal static class SeaDistress
{
    private const int AbandonAfter = 10;

    internal static WorldState EndFaction(WorldState world, WorldTurnRules turns, WorldAiRules? ai,
        List<WorldNotice> notices)
    {
        if (!world.RegionalSupply || world.Jurisdictions == null) return world;
        var faction = world.Factions.Single(f => f.Id == world.ActiveFaction);
        if (faction.Defeated) return world;
        bool Distressed(UnitState u) => !faction.Human && world.Cells[u.Cell].Terrain.Sea &&
            !WorldUnitLayers.Air(world,u) && (u.Combatant.Profile.Category == "naval" || RegionalFood.Carries(world,u)) &&
            RegionalFood.BaseNeed(u) > 0 && RegionalFood.HungerConfused(u);

        UnitState[]? updated = null;
        var expired = new List<UnitState>();
        AiPortRelief? relief = null;
        WorldState? nextMeal = null;
        for (int i=0; i<world.Units.Count; i++)
        {
            var u = world.Units[i];
            if (u.Owner != faction.Id) continue;
            int count = 0;
            if (Distressed(u))
            {
                relief ??= AiPortRelief.For(world,faction.Id,ai ?? new(),turns);
                if (!relief.HasCommittedRescue(u.Id))
                {
                    count = u.LastUnrelievedSeaRound == world.Round ? u.UnrelievedSeaTurns :
                        u.LastUnrelievedSeaRound == world.Round-1 ? u.UnrelievedSeaTurns+1 : 1;
                    if (count >= AbandonAfter)
                    {
                        // An escort need not be assigned to a unit already receiving its next meal
                        // from a port or a fort. Reconcile competing claims on a private forecast.
                        nextMeal ??= RegionalFood.Settle(world with { Round=checked(world.Round+1) },faction,turns);
                        if (nextMeal.Units.First(v => v.Id == u.Id).HungryTurns == 0) count = 0;
                        else { expired.Add(u); continue; }
                    }
                }
            }
            int round = count == 0 ? 0 : world.Round;
            if (count == u.UnrelievedSeaTurns && round == u.LastUnrelievedSeaRound) continue;
            updated ??= world.Units.ToArray();
            updated[i] = u with { UnrelievedSeaTurns=count, LastUnrelievedSeaRound=round };
        }
        var result = updated == null ? world : world with { Units=updated };
        if (expired.Count == 0) return result;
        foreach (var u in expired)
        {
            result = ScenarioArmies.Retire(result,u,withdrawCommander:false,notices);
            notices.Add(new("unit.disbanded_unrelieved",u.Id,u.Cell));
        }
        result = ScenarioArmies.Settle(result,[faction.Id],notices);
        return WorldDeaths.RefreshMorale(result,turns.NeutralCamps);
    }
}
