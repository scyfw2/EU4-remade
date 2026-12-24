using System;
using System.Linq;

namespace Ew4.Core;

// A campaign heading is an incentive shared by ordinary tactical moves and
// strategic goals. It does not replace targets with a scripted move command.
internal sealed class CampaignDirection
{
    private readonly HexMap map;
    private readonly int origin, target, distance, bonus;

    private CampaignDirection(HexMap map, int origin, int target, int distance, int bonus)
    {
        this.map = map; this.origin = origin; this.target = target;
        this.distance = distance; this.bonus = bonus;
    }

    internal static CampaignDirection? For(WorldState state, UnitState unit)
    {
        if (CampaignAiOrders.Get(state,unit.Id) is not { Task: "advance", Target: int target } order
            || order.Locked(state.Round)) return null;
        var map = new HexMap(state.Width,state.Height);
        int distance = map.Distance(unit.Cell,target);
        // The last hex belongs to normal combat/occupation, not to a queue of
        // units all trying to occupy a single designer-selected cell.
        if (distance <= 1) return null;
        // A healthy attack usually scores 100+; even a strong preference must
        // leave room for taking an undefended town or engaging a nearby enemy.
        int bonus = order.Strength switch { 1 => 10, 2 => 30, _ => 65 };
        return new(map,unit.Cell,target,distance,bonus);
    }

    internal long Bias(int destination)
    {
        int progress = distance - map.Distance(destination,target);
        if (progress == 0) return 0;
        // Normalise by the length of this move. A distant goal gets no extra
        // weight just because it is further away than a local opportunity.
        long score = (long)bonus * progress / map.Distance(origin,destination);
        return score > 0 ? score : score / 2;
    }

    // Equally aligned moves can advance one or several hexes. Break a tie by
    // progress instead of map index, without rewarding distance on its own.
    internal bool Closer(int destination, int other) =>
        map.Distance(destination,target) < map.Distance(other,target);

    // An empty road through friendly land has no ordinary hostile goal. Supply
    // a competing option, measured along legal routes (which may bend away from
    // the heading). The same search gets outlying defenders back to their area.
    internal static AiCandidate<AiStrategicCommand>? Approach(WorldState state, UnitState unit,
        WorldAiRules rules, AiSupplyRoute? supply, CampaignAiOrder order, CampaignDirection? heading)
    {
        bool defend = order.Task == "defend";
        if ((!defend && heading == null) || order.Target is not int target || unit.RemainingMovement < 1
            || unit.Morale.Effective == -3 || unit.Acted || unit.Combatant.ConstructionTurns != 0) return null;
        var map = new HexMap(state.Width,state.Height);
        int radius = defend ? order.Radius : 1;
        if (map.Distance(unit.Cell,target) <= radius) return null;

        var profile = unit.Combatant.Profile;
        bool air = WorldUnitLayers.Air(state,unit), naval = profile.Category == rules.Tactics.NavalCategory;
        var occupied = PlanningScope.Queries(state)?.Occupants;
        bool Open(int i) => WorldUnitLayers.ValidTerrain(state,profile,i)
            && (air || (naval ? state.Cells[i].Terrain.Sea : !state.Cells[i].Terrain.Sea || unit.Transport))
            && (WorldUnitLayers.Enabled(state) ? WorldUnitLayers.HasSpace(state,profile,unit.Owner,i,unit.Id)
                : occupied != null ? !occupied.ContainsKey(i) : !state.Units.Any(u => u.Cell == i));
        var goals = map.Within(target,radius,true).Where(Open).ToArray();
        // A hostile garrison may occupy the sole defended cell. Get within
        // striking range instead of treating the order as impassable.
        if (goals.Length == 0 && defend && state.Units.Any(u => u.Cell == target &&
            WorldDiplomacy.Hostile(state,unit.Owner,u.Owner,rules.NeutralCamps)))
            goals = map.Within(target,unit.Combatant.MaximumRange)
                .Where(i => map.Distance(i,target) >= profile.MinimumRange && (i == unit.Cell || Open(i))).ToArray();
        if (goals.Length == 0 || goals.Contains(unit.Cell)) return null;
        var range = WorldActions.MovementRange(state,unit,rules.Movement);
        var options = range.Keys.Where(i => i != unit.Cell && Open(i)
            && (!rules.Strategy.Landing.AvoidHazards || state.Cells[i].Environment == 0)
            && !(state.Cells[i].Owner is { } owner && owner != unit.Owner && WorldDiplomacy.Allied(state,owner,unit.Owner)
                && state.Cells[i].BuildingKind != null)
            && supply?.CanBoard(range[i]) != false).OrderBy(i => i).ToArray();
        if (options.Length == 0) return null;
        var (cells,actor) = WorldActions.MovementContext(state,unit,rules.Movement);
        var routes = Movement.DistancesForAdvance(map,cells,goals,actor,rules.Movement.Search,unit.Cell,options);
        if (!routes.TryGetValue(unit.Cell,out long before)) return null;
        long weight = defend ? 180 : heading!.bonus * (long)unit.Combatant.Health / unit.Combatant.MaximumHealth;
        long best = 0, remaining = before;
        int chosen = -1;
        foreach (int i in options)
        {
            if (!routes.TryGetValue(i,out long after) || after >= before) continue;
            long adjustment = 0;
            if (supply != null)
            {
                long carried = unit.Transport ? RegionalFood.VoyageRations(state,unit,range[i].Path,rules.Movement.SupplyTurns) : unit.Rations;
                adjustment = supply.Adjustment(i,carried:carried) - supply.ReembarkPenalty(i);
            }
            long score = weight + Math.Min(0,adjustment);
            if (score > best || score == best && score > 0 && after < remaining)
            {
                best = score; chosen = i; remaining = after;
            }
        }
        return chosen < 0 ? null : new(new(state.Revision,unit.Id,chosen,target,false),best);
    }
}
