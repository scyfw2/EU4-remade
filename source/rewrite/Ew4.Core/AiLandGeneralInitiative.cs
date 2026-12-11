using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public static partial class WorldAi
{
    private static void ApplyLandGeneralInitiative(WorldState world, UnitState unit, WorldAiRules rules,
        List<AiCandidate<WorldAiCommand>> candidates, Lazy<AiSupplyRoute?> supply)
    {
        if (!world.RegionalSupply || world.Theater != null || unit.QuietCommandTurns < 2 || unit.CommanderId == null
            || unit.Behavior is not ("0" or "default" or "1") || unit.Acted || unit.MovedThisTurn || unit.RemainingMovement < 1
            || !RegionalFood.Carries(world,unit) || unit.Morale.Effective < 0 || unit.HungryTurns > 0
            || unit.Combatant.Health < unit.Combatant.MaximumHealth * 2L / 3
            || rules.DefendOrders.ContainsKey(unit.Id) || rules.LandingOrders.ContainsKey(unit.Id)) return;
        int best = AiPlanning.Best(candidates);
        if (best < 0 || candidates[best].Action is not AiHoldCommand) return;
        var origin = world.Cells[unit.Cell];
        if (origin.Terrain.Sea || origin.Objective || world.Factions.Any(f => f.Capital?.Cell == unit.Cell)
            || origin.BuildingKind is "city" or "port"
            || origin.InstallationKind == null && origin.BuildingKind is not ("industry" or "stable")) return;

        var map = new HexMap(world.Width,world.Height);
        bool Hostile(string owner) => WorldDiplomacy.Hostile(world,unit.Owner,owner,rules.NeutralCamps);
        var enemies = world.Units.Where(u => map.Distance(unit.Cell,u.Cell) <= 10 && Hostile(u.Owner)
            && WorldUnitLayers.CanAttack(world,unit,u)).ToArray();
        if (enemies.Length == 0) return;
        bool ThreatensGarrison(UnitState enemy, int cell) => !world.Cells[enemy.Cell].Terrain.Sea
            && enemy.Combatant.Profile.Movement > 0 && map.Distance(enemy.Cell,cell) <= 3;
        // A gun in a factory and infantry in an adjoining trench can be the only local garrison.
        if (map.Within(unit.Cell,1,true).Any(i => world.Cells[i].Owner == unit.Owner
            && world.Cells[i].BuildingKind is "city" or "industry" or "stable" or "port"
            && !world.Units.Any(u => u.Cell == i && u.Id != unit.Id && u.Owner == unit.Owner)
            && enemies.Any(enemy => ThreatensGarrison(enemy,i)))) return;

        int attack = candidates.FindIndex(c => c.Action is AiStrikeCommand or AiMoveCommand {TargetId: not null});
        if (attack >= 0)
        {
            // Only overturn a close combat decision. Very poor trades retain the original scores.
            foreach (int i in Enumerable.Range(0,candidates.Count))
                if (candidates[i].Action is AiStrikeCommand or AiMoveCommand {TargetId: not null})
                    candidates[i] = candidates[i] with { Score = checked(candidates[i].Score + 16) };
            return;
        }
        if (!rules.Behaviors[unit.Behavior].StrategicAdvance) return;
        long daily = RegionalFood.Daily(world,unit);
        var route = supply.Value;
        // Each queue edge is an actual legal march for this unit. An island, river or mountain
        // can put an apparently nearby enemy beyond a three-turn support mission.
        var (terrain,actor) = WorldActions.MovementContext(world,unit,rules.Movement);
        var occupants = world.Units.Where(u => u.Id != unit.Id && WorldUnitLayers.Same(world,unit,u))
            .Select(u => u.Cell).ToHashSet();
        var refreshed = actor with { Transport=false, Remaining=actor.FullBudget };
        var queue = new Queue<(int Cell,int First,int Turns)>();
        queue.Enqueue((unit.Cell,-1,0));
        var seen = new HashSet<int> {unit.Cell};
        int bestFirst = -1, bestScore = int.MinValue;
        while (queue.TryDequeue(out var stage))
        {
            var mover = stage.Turns == 0 ? actor with { Transport=false } : refreshed;
            var steps = Movement.Reachable(map,terrain,stage.Cell,mover,rules.Movement.Search);
            foreach (int next in steps.Keys.OrderBy(i => enemies.Min(e => map.Distance(e.Cell,i))).ThenBy(i => i))
            {
                if (terrain[next].Sea || occupants.Contains(next) || world.Cells[next].Environment != 0 || !seen.Add(next)) continue;
                int turns = stage.Turns+1, first = turns == 1 ? next : stage.First;
                if (daily > 0 && (unit.Rations / daily < turns && route?.CanFeed(next) != true
                    || turns == 1 && route?.Adjustment(next) < 0)) continue;
                foreach (var enemy in enemies)
                {
                    int distance = map.Distance(next,enemy.Cell);
                    if (distance < unit.Combatant.Profile.MinimumRange || distance > unit.Combatant.MaximumRange) continue;
                    int support = world.Units.Any(u => u.Id != unit.Id && u.Owner == unit.Owner
                        && !world.Cells[u.Cell].Terrain.Sea && map.Distance(u.Cell,enemy.Cell) <= 3) ? 1 : 0;
                    int value = 20*support - 30*turns - map.Distance(first,enemy.Cell);
                    if (value > bestScore) { bestScore=value; bestFirst=first; }
                }
                if (turns < 3) queue.Enqueue((next,first,turns));
            }
        }
        if (bestFirst >= 0)
            candidates.Add(new(new AiMoveCommand(world.Revision,unit.Id,bestFirst),checked(candidates[best].Score+1)));
    }
}
