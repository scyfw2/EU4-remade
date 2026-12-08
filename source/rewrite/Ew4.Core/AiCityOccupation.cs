using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public static partial class WorldAi
{
    // A move into a vacant enemy city is worth its district even if the local
    // store is empty. Verify ownership with the same move projection used for combat.
    private static AiCandidate<WorldAiCommand>? PlanCityOccupation(WorldState state,UnitState unit,WorldAiRules rules,out bool immediate)
    {
        immediate=false;
        var map=new HexMap(state.Width,state.Height);
        var occupants=PlanningScope.Queries(state)?.Occupants;
        bool Empty(int i) => occupants!=null ? !occupants.ContainsKey(i) : !state.Units.Any(u=>u.Cell==i);
        rules.DefendOrders.TryGetValue(unit.Id,out var defend);
        bool Allowed(int i) => defend==null || map.Distance(i,defend.Center)<=defend.Radius;
        bool Hostile(int i) => state.Cells[i].Owner is string owner && WorldDiplomacy.Hostile(state,unit.Owner,owner,rules.NeutralCamps);
        int radius=Math.Max(4,(int)Math.Min(map.Count,(long)unit.RemainingMovement+1));
        var cities=map.Within(unit.Cell,radius).Where(i=>state.Cells[i].BuildingKind=="city" && !state.Cells[i].Terrain.Sea
            && state.Cells[i].Terrain.CanTraverse() && Allowed(i) && Hostile(i) && Empty(i)).ToArray();
        if (cities.Length==0) return null;
        var faction=state.Factions.First(f=>f.Id==unit.Owner);
        if (faction.Transit.Count>0) cities=cities.Where(i=>!SupplyNetwork.For(state,unit.Owner).GuestSite(i)).ToArray();
        var range=WorldActions.MovementRange(state,unit,rules.Movement);
        var districts=PlanningScope.Queries(state)?.Jurisdictions;
        WorldState? bestState=null;
        int bestCell=-1;
        long bestValue=long.MinValue;
        long SiteValue(int city) => 12L*state.Cells[city].BuildingLevel + Math.Min(60L,state.Cells[city].StoredFood)
            + (faction.Capital?.Cell==city ? CapitalRecoveryPriority(map.Distance(unit.Cell,city)) :
                state.Factions.Any(f=>f.Capital?.Cell==city) ? 80 : 0);
        foreach (int city in cities.Where(range.ContainsKey))
        {
            var projected=WorldActions.ProjectMove(state,unit.Id,city,rules.Movement,range).State;
            if (projected.Cells[city].Owner!=unit.Owner) continue;
            districts??=new JurisdictionQueries(state);
            int gained=districts.Cells(city).Count(i=>state.Cells[i].Owner!=unit.Owner && projected.Cells[i].Owner==unit.Owner);
            long value=SiteValue(city)+gained;
            if (value<=bestValue) continue;
            bestState=projected; bestCell=city; bestValue=value;
        }
        if (bestState!=null)
        {
            immediate=true;
            return OccupyAndStrike(state,bestState,unit,rules,bestCell,bestValue);
        }

        // A nearby city can take two sailing moves and a landing, or two marches
        // across difficult terrain. Count actual movement actions, not hex distance alone.
        var local=cities.Where(i=>!range.ContainsKey(i) && map.Distance(unit.Cell,i)<=4).ToArray();
        if (local.Length==0) return null;
        var (cells,actor)=WorldActions.MovementContext(state,unit,rules.Movement);
        bool Stage(int i) => i!=unit.Cell && Allowed(i) && Empty(i) && state.Cells[i].Environment==0;
        var legs=range.Keys.Where(i=>Stage(i) && (!cells[i].Sea || cells[unit.Cell].Sea)).ToArray();
        var future=new Dictionary<int,IReadOnlyDictionary<int,ReachableCell>>();
        IReadOnlyDictionary<int,ReachableCell> AfterRest(int from)
        {
            if (!future.TryGetValue(from,out var destinations))
            {
                // Once ashore, the approach continues on land. Keep the offshore
                // transport speed cap and the ordinary full cost of disembarkation.
                var mover=actor with {Remaining=actor.FullBudget,Transport=actor.Transport && cells[from].Sea};
                destinations=Movement.Reachable(map,cells,from,mover,rules.Movement.Search);
                future.Add(from,destinations);
            }
            return destinations;
        }
        foreach (int city in local)
        {
            // Search in turns. On a narrow coast the last few hexes can require a
            // sailing turn, a landing turn, then two separate marches for field guns.
            var queue=new Queue<(int Cell,int First,int Moves)>();
            var seen=new HashSet<int>{unit.Cell};
            foreach (int leg in legs.OrderBy(i=>map.Distance(i,city)).ThenBy(i=>cells[i].Sea).ThenBy(i=>i))
            {
                if (map.Distance(leg,city)>5) continue;
                seen.Add(leg); queue.Enqueue((leg,leg,1));
            }
            while (queue.TryDequeue(out var node))
            {
                var destinations=AfterRest(node.Cell);
                if (destinations.ContainsKey(city))
                {
                    long value=SiteValue(city)+(cells[node.First].Sea ? 0 : 20)-5*map.Distance(node.First,city)-100*(node.Moves-1);
                    if (value>bestValue) { bestCell=node.First; bestValue=value; }
                    break;
                }
                if (node.Moves==3) continue;
                foreach (int next in destinations.Keys.OrderBy(i=>map.Distance(i,city)).ThenBy(i=>i))
                {
                    if (map.Distance(next,city)>5 || !Stage(next) || !seen.Add(next)) continue;
                    queue.Enqueue((next,node.First,node.Moves+1));
                }
            }
        }
        if (bestCell>=0)
        {
            var next=WorldActions.ProjectMove(state,unit.Id,bestCell,rules.Movement,range).State;
            return OccupyAndStrike(state,next,unit,rules,bestCell,800+bestValue);
        }
        return null;
    }

    private static AiCandidate<WorldAiCommand> OccupyAndStrike(WorldState state,WorldState projected,UnitState unit,
        WorldAiRules rules,int cell,long value)
    {
        string? target=null;
        if (projected.Phase==TurnPhase.Active && projected.PendingDialogue==null && projected.PendingOrderAction==null &&
            projected.ActiveFaction==unit.Owner && projected.Units.Any(u=>u.Id==unit.Id))
        {
            var attacks=StrikeCandidates(projected,unit.Id,rules);
            int best=AiPlanning.Best(attacks);
            if (best>=0 && attacks[best].Score>0) target=attacks[best].Action.TargetId;
        }
        return new(new AiMoveCommand(state.Revision,unit.Id,cell,target),value);
    }
}
