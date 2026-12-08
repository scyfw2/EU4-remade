using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public static partial class WorldAi
{
    private static WorldAiCommand? CoastalMission(WorldState state, UnitState unit, WorldAiRules rules,
        AiSupplyRoute? supply, int city, bool followUp = false)
    {
        var map = new HexMap(state.Width, state.Height);
        bool Hostile(string? owner) => owner != null && WorldDiplomacy.Hostile(state, unit.Owner, owner, rules.NeutralCamps);
        bool Friendly(string? owner) => owner == unit.Owner || owner != null && WorldDiplomacy.Allied(state, unit.Owner, owner);
        if (!Hostile(state.Cells[city].Owner) && !Friendly(state.Cells[city].Owner)) return null;

        var troops = WorldUnitLayers.Surface(state).ToArray();
        var occupied = troops.Where(u=>u.Id!=unit.Id).Select(u=>u.Cell).ToHashSet();
        bool Open(int i) => !occupied.Contains(i);
        var ports = map.Within(city, 1).Where(i => state.Cells[i].BuildingKind == "port" && state.Cells[i].Terrain.Sea).ToArray();
        bool EnemyPort(int i) => ports.Contains(i) && Hostile(state.Cells[i].Owner);
        var enemy = troops.Where(u => Hostile(u.Owner) && map.Distance(u.Cell, city) <= 3).ToArray();
        bool naval = unit.Combatant.Profile.Category == rules.Tactics.NavalCategory;
        bool atSea = state.Cells[unit.Cell].Terrain.Sea;
        bool secured = Friendly(state.Cells[city].Owner) && !ports.Any(EnemyPort);
        bool crossing = state.Units.Any(u => u.Owner == unit.Owner && RegionalFood.Carries(state,u) && u.Transport
            && u.Landing == null && state.Cells[u.Cell].Terrain.Sea && rules.LandingOrders.TryGetValue(u.Id,out int target) && target == city);
        bool garrison = !naval && unit.Cell == city && state.Cells[city].Owner == unit.Owner &&
            (enemy.Length != 0 || !troops.Any(u => u.Owner == unit.Owner && u.Id != unit.Id && !rules.LandingOrders.ContainsKey(u.Id)
                && !state.Cells[u.Cell].Terrain.Sea && RegionalFood.Carries(state,u) && map.Distance(u.Cell,city) <= 1));
        // A ship already on the port covers it, including another escort from this expedition.
        bool cover = naval && ports.Any(p=>EnemyPort(p) || state.Cells[p].Owner==unit.Owner && Open(p));
        if (secured && !crossing && enemy.Length == 0 && !garrison && !cover)
        {
            if (followUp || map.Distance(unit.Cell,city)>11) return null;
            // The first landing is also the expedition's staging port. Release its surplus
            // units toward nearby enemy depots, keeping the city and port garrisons in place.
            var nextSites=map.Within(city,10).Where(i=>Hostile(state.Cells[i].Owner)
                && !state.Cells[i].Terrain.Sea && TerritorialJurisdictions.IsCenter(state.Cells[i])
                && map.Within(i,2).Any(n=>state.Cells[n].Terrain.Sea && state.Cells[n].Terrain.CanTraverse()))
                .OrderBy(i=>map.Distance(city,i)).ThenBy(i=>i);
            foreach (int site in nextSites)
                if (CoastalMission(state,unit,rules,supply,site,followUp:true) is {} nextOrder) return nextOrder;
            return null;
        }
        // After the landing a column that has already advanced inland can fight its next battle.
        if (!followUp && !naval && unit.Landing != null && map.Distance(unit.Cell, city) > 5) return null;
        var range = WorldActions.MovementRange(state,unit,rules.Movement);
        WorldAiCommand Act(int destination)
        {
            var projected = destination == unit.Cell ? state :
                WorldActions.ProjectMove(state,unit.Id,destination,rules.Movement,range).State;
            AiStrikeCommand? strike = null;
            if (projected.Phase == TurnPhase.Active && projected.ActiveFaction == unit.Owner &&
                projected.PendingDialogue == null && projected.PendingOrderAction == null && projected.Units.Any(u => u.Id == unit.Id))
            {
                var targets = projected.Units.ToDictionary(u=>u.Id,u=>u.Cell);
                strike = StrikeCandidates(projected,unit.Id,rules).Where(c => c.Score > 0)
                    .OrderByDescending(c => targets[c.Action.TargetId] == city || ports.Contains(targets[c.Action.TargetId]))
                    .ThenByDescending(c => c.Score).Select(c => c.Action).FirstOrDefault();
            }
            if (destination != unit.Cell) return new AiMoveCommand(state.Revision,unit.Id,destination,strike?.TargetId);
            return (WorldAiCommand?)strike ?? new AiHoldCommand(state.Revision,unit.Id);
        }

        bool Direct(int i) => i != unit.Cell && Open(i) && range.ContainsKey(i) && Hostile(state.Cells[i].Owner)
            && WorldActions.ProjectMove(state,unit.Id,i,rules.Movement,range).State.Cells[i].Owner == unit.Owner;
        if (!naval && Direct(city)) return Act(city);
        if (garrison) return Act(city);
        if (naval || atSea)
            foreach (int port in ports.Where(EnemyPort))
                if (Direct(port)) return Act(port);
        if (!naval && atSea)
        {
            bool foothold = troops.Any(u => u.Owner == unit.Owner && !state.Cells[u.Cell].Terrain.Sea
                && map.Distance(u.Cell,city) <= 4 && rules.LandingOrders.TryGetValue(u.Id,out int target) && target == city);
            var beach = supply?.ExpeditionLanding(city,range,rules.NeutralCamps,foothold,followUp);
            return beach != null ? Act(beach.Action.Destination) : null;
        }

        var context = WorldActions.MovementContext(state,unit,rules.Movement);
        var actor = context.Actor with {Transport=false};
        // Only legal positions on this side of the shoreline may serve as firing or staging points.
        bool Station(int i) => state.Cells[i].Terrain.Sea == naval && context.Cells[i].CanTraverse()
            && state.Cells[i].Environment == 0 && Open(i);
        bool InRange(int from,int to)
        {
            int distance = map.Distance(from,to);
            return distance >= unit.Combatant.Profile.MinimumRange && distance <= unit.Combatant.MaximumRange;
        }
        var goals = ports.Where(i => naval && Station(i) && (EnemyPort(i) || cover && state.Cells[i].Owner == unit.Owner)).ToArray();
        if (goals.Length == 0 && !naval && Hostile(state.Cells[city].Owner) && Station(city)) goals = [city];
        if (goals.Length == 0)
        {
            var stations = map.Within(city,3,true).Where(Station).ToArray();
            var defenders = enemy.Where(u=>u.Cell == city || ports.Contains(u.Cell)).ToArray();
            var targets = defenders.Length == 0 ? enemy : defenders;
            goals = stations.Where(i => targets.Any(u => InRange(i,u.Cell) && WorldUnitLayers.CanAttack(state,unit,u))).ToArray();
            if (goals.Length == 0)
            {
                if (!naval && secured) return null;
                // Without a bombardment target or troops to escort, an empty stretch of
                // water off the next town is not a reason to keep a spare ship on station.
                if (followUp && naval && !troops.Any(u=>u.Owner==unit.Owner && u.Transport && RegionalFood.Carries(state,u)
                        && state.Cells[u.Cell].BuildingKind!="city" && map.Distance(u.Cell,city)<=10)) return null;
                goals = stations.Where(i => map.Distance(i,city) <= 2).ToArray();
            }
        }
        if (goals.Length == 0) return null;
        if (goals.Contains(unit.Cell)) return Act(unit.Cell);
        var distances = Movement.DistancesForAdvance(map,context.Cells,goals,actor,rules.Movement.Search,unit.Cell,range.Keys.ToArray());
        if (distances.TryGetValue(unit.Cell,out long before))
        {
            var next = range.Values.Where(p => Station(p.Cell) && distances.TryGetValue(p.Cell,out long d) && d < before
                && (naval || p.Path.All(i => !state.Cells[i].Terrain.Sea)))
                .OrderBy(p => distances[p.Cell]).ThenBy(p => map.Distance(p.Cell,city)).ThenBy(p => p.Cell).FirstOrDefault();
            if (next!=null) return Act(next.Cell);
        }
        if (!followUp || naval || !unit.Transport || unit.Landing is {} last && state.Round-last.Round<=3) return null;
        // A settled beachhead may face a second strait. Prefer land whenever possible;
        // otherwise use a legal embarking step on a route toward the next depot.
        var overseas=Movement.DistancesForAdvance(map,context.Cells,goals,context.Actor,rules.Movement.Search,unit.Cell,range.Keys.ToArray());
        if (!overseas.TryGetValue(unit.Cell,out long origin)) return null;
        var departure=range.Values.Where(p=>p.Cell!=unit.Cell && Open(p.Cell) && state.Cells[p.Cell].Environment==0
                && overseas.TryGetValue(p.Cell,out long d) && d<origin)
            .OrderBy(p=>overseas[p.Cell]).ThenBy(p=>p.Cell).FirstOrDefault(p=>!state.Cells[p.Cell].Terrain.Sea
                || RegionalFood.VoyageRations(state,unit,p.Path)>=RegionalFood.Daily(state,unit)*(1L+(map.Distance(p.Cell,city)+1)/2));
        return departure!=null ? Act(departure.Cell) : null;
    }
}
