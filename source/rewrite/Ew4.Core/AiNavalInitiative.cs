using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

internal static class AiNavalInitiative
{
    internal static void AddSortie(WorldState world, UnitState ship, WorldAiRules rules,
        List<AiCandidate<WorldAiCommand>> candidates)
    {
        if (ship.CommanderId == null || ship.Combatant.Profile.Category != "naval" || ship.QuietCommandTurns < 2
            || !world.RegionalSupply || world.Jurisdictions == null || world.Theater != null
            || world.Cells[ship.Cell] is not { BuildingKind: "port", Terrain.Sea: true } port || port.Owner != ship.Owner
            || ship.Behavior is not ("0" or "default" or "1") || ship.RemainingMovement <= 0 || ship.Acted || ship.MovedThisTurn
            || ship.Morale.Effective < 0 || ship.HungryTurns > 0
            || ship.Combatant.Health < ship.Combatant.MaximumHealth * 0.75m || ship.Burning > 0
            || ship.ReliefRoute != null || ship.ReliefRecipient != null || WorldUnitLayers.Air(world, ship)
            || rules.DefendOrders.ContainsKey(ship.Id) || rules.LandingOrders.ContainsKey(ship.Id)) return;

        long capacity = RegionalFood.ShipCapacity(ship);
        if (capacity <= 0 || ship.Rations < capacity / 2) return;
        int best = AiPlanning.Best(candidates);
        if (best < 0 || candidates[best].Action is not AiHoldCommand) return;
        var map = new HexMap(world.Width, world.Height);
        var nearby = world.Units.Where(u => map.Distance(ship.Cell, u.Cell) <= 8 && !WorldUnitLayers.Air(world, u)).ToArray();
        var enemies = nearby.Where(u => WorldDiplomacy.Hostile(world, ship.Owner, u.Owner, rules.NeutralCamps)
            && WorldUnitLayers.CanAttack(world, ship, u)).ToArray();
        if (enemies.Length == 0 || enemies.Any(u => world.Cells[u.Cell].Terrain.Sea && map.Distance(ship.Cell, u.Cell) <= 2)) return;

        var friendly = nearby.Where(u => u.Owner == ship.Owner && u.Id != ship.Id).ToArray();
        var routes = NavalSupplyRoutes.For(world, ship.Owner);
        var network = SupplyNetwork.For(world, ship.Owner);
        int speed = Math.Max(ship.ExtensionMovementLimit ?? ship.Combatant.Profile.Movement,
            rules.Movement.Extensions?.MovementBudget(ship.Combatant) ?? 0);
        if (speed <= 0) return;
        var reachable = WorldActions.MovementRange(world, ship, rules.Movement);
        bool Station(int cell) => world.Cells[cell].Terrain is { Sea: true } sea && sea.CanTraverse()
            && !network.SupplyBlocked(cell) && WorldUnitLayers.HasSpace(world, ship.Combatant.Profile, ship.Owner, cell, ship.Id);

        // Each sortie has a real firing or screening station at most two sailing turns away.
        // These ordinary candidates still go through the standard return-provisions check.
        int ordinaryCount = candidates.Count;
        void Offer(UnitState objective, int minimum, int maximum, bool intercept)
        {
            var stations = map.Within(objective.Cell, maximum).Where(c => Station(c) && map.Distance(c, objective.Cell) >= minimum);
            if (routes.Approach(stations, speed, rules.Movement.Search)(ship.Cell) is not { Turns: <= 2 } route) return;
            int bonus = intercept ? 20 : 14;
            bool hasAdvance = false;
            for (int i = 0; i < ordinaryCount; i++)
            {
                var candidate = candidates[i];
                bool engages = intercept && (candidate.Action is AiStrikeCommand strike && strike.TargetId == objective.Id
                    || candidate.Action is AiMoveCommand attack && attack.TargetId == objective.Id);
                bool advances = intercept && candidate.Action is AiStrategicCommand advance && advance.GoalCell == objective.Cell
                    && route.Cost(advance.Destination) < route.Cost(ship.Cell);
                if (advances) hasAdvance = true;
                if (engages || advances) candidates[i] = candidate with { Score = checked(candidate.Score + bonus) };
            }
            if (hasAdvance || route.Turns == 0) return;
            long before = route.Cost(ship.Cell);
            int next = reachable.Keys.Where(c => c != ship.Cell && Station(c) && route.Cost(c) < before)
                .OrderBy(route.Cost).ThenBy(c => world.Cells[c].Environment != 0).ThenBy(c => c).DefaultIfEmpty(-1).First();
            if (next < 0) return;
            // An ordinary, unthreatened legacy port has a hold score of 45. Existing combat
            // and urgent defense candidates remain free to win against a local sortie.
            candidates.Add(new(new AiStrategicCommand(world.Revision, ship.Id, next, objective.Cell, false),
                (intercept ? 50 : 48) - route.Turns));
        }

        foreach (var enemy in enemies.OrderBy(u => u.Cell).ThenBy(u => u.Id, StringComparer.Ordinal))
        {
            // Shore bombardment is useful when allied troops can exploit it locally.
            if (!world.Cells[enemy.Cell].Terrain.Sea && !friendly.Any(u => u.Combatant.Profile.Category != "naval"
                && map.Distance(u.Cell, enemy.Cell) <= 4)) continue;
            Offer(enemy, ship.Combatant.Profile.MinimumRange, ship.Combatant.MaximumRange, true);
        }
        foreach (var transport in friendly.Where(u => u.Transport && world.Cells[u.Cell].Terrain.Sea
            && u.Combatant.Profile.Category != "naval").OrderBy(u => u.Cell).ThenBy(u => u.Id, StringComparer.Ordinal))
        {
            if (!enemies.Any(u => map.Distance(u.Cell, transport.Cell) <= u.Combatant.MaximumRange + 1)
                || friendly.Any(u => u.Combatant.Profile.Category == "naval" && map.Distance(u.Cell, transport.Cell) <= 2)) continue;
            Offer(transport, 1, 2, false);
        }
    }
}
