using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

internal sealed partial class AiSupplyRoute
{
    // Mission priority competes with the normal tactical and strategic candidates.
    private const long LandingPriority=800;

    internal AiCandidate<AiStrategicCommand>? ExpeditionLanding(int objective,
        IReadOnlyDictionary<int,ReachableCell> reachable, IReadOnlyCollection<string> neutralCamps, bool foothold=false,
        bool followUp=false)
    {
        if (!embarked || !unit.Transport || unit.Landing!=null && !foothold && !followUp || reachable.Count<=1) return null;
        bool Hostile(string owner) => WorldDiplomacy.Hostile(world,unit.Owner,owner,neutralCamps);
        if (world.Cells[objective].Owner is not string target || target!=unit.Owner && !Hostile(target)) return null;
        var (cells,actor)=movementContext.Value;
        var ship=Movement.AtOrigin(actor,cells[unit.Cell]);
        if (ship.FullBudget<=0) return null;
        var navy=ship with {Category="naval",Transport=false};
        var nearbyForce=WorldUnitLayers.Surface(world).ToArray();
        var beaches=new List<(int Beach,int Water,long Rank,long Score)>();
        foreach (var (beach,steps) in BeachesNearObjective(objective,cells,actor))
        {
            long? score=BeachScore(beach,nearbyForce,neutralCamps);
            if (score==null) continue;
            for (int direction=0;direction<6;direction++)
            {
                int water=map.Neighbor(beach,direction);
                if (water<0 || !cells[water].Sea || occupied.Contains(water) || !seaCosts.Value.TryGetValue(water,out long sailing)
                    || !Movement.CanEnter(Movement.EntryCost(cells[water],cells[beach],direction,ship,movement.Search),ship.FullBudget,true,movement.Search)) continue;
                long seaTurns=(sailing+ship.FullBudget-1)/ship.FullBudget;
                if (need>0 && ((decimal)unit.Rations/need<seaTurns ||
                    !foothold && (decimal)unit.Rations/need<seaTurns+2 && budget.Available(beach)<need)) continue;
                // A screened port can still be reached by marching along the same coastline.
                // Try the outer beaches only after exhausting the immediate approaches.
                beaches.Add((beach,water,(steps>2 ? 10000L : 0)+30*sailing+20*steps+LandingPriority-score.Value,score.Value));
            }
        }
        foreach (var option in beaches.OrderBy(p=>p.Rank).ThenBy(p=>p.Beach).ThenBy(p=>p.Water))
        {
            if (reachable.ContainsKey(option.Beach))
                return new(new(world.Revision,unit.Id,option.Beach,objective,false),option.Score);
            var distances=Movement.DistancesForAdvance(map,cells,new[]{option.Water},navy,movement.Search,
                unit.Cell,reachable.Keys.ToArray());
            if (!distances.TryGetValue(unit.Cell,out long before)) continue;
            int step=reachable.Keys.Where(i=>cells[i].Sea && !occupied.Contains(i) && world.Cells[i].Environment==0
                    && distances.TryGetValue(i,out long after) && after<before)
                .OrderBy(i=>distances[i]).ThenBy(i=>i).DefaultIfEmpty(-1).First();
            if (step>=0) return new(new(world.Revision,unit.Id,step,objective,false),option.Score);
        }
        return null;
    }
    // Walk backwards from the objective without crossing water. A nearby island
    // across a strait cannot stand in for a beach on the intended landmass.
    private IEnumerable<(int Cell,int Steps)> BeachesNearObjective(int objective,MovementCell[] cells,MovementActor actor)
    {
        var inland=new Queue<(int Cell,int Steps)>();
        var seen=new HashSet<int>{objective};
        inland.Enqueue((objective,0));
        while (inland.TryDequeue(out var leg))
        {
            var tile=cells[leg.Cell];
            if (!tile.CanTraverse()) continue;
            if (!occupied.Contains(leg.Cell) && world.Cells[leg.Cell].Environment==0) yield return leg;
            if (leg.Steps==4 || leg.Steps>0 && tile.OccupantCamp!=null && tile.OccupantCamp!=actor.Camp) continue;
            var approach=tile with {OccupantCamp=null};
            for (int d=0;d<6;d++)
            {
                int n=map.Neighbor(leg.Cell,d);
                if (n<0 || cells[n].Sea || seen.Contains(n)) continue;
                if (!Movement.CanEnter(Movement.EntryCost(cells[n],approach,d,actor,movement.Search),actor.FullBudget,true,movement.Search)) continue;
                seen.Add(n);
                inland.Enqueue((n,leg.Steps+1));
            }
        }
    }

    private long? BeachScore(int beach,UnitState[] nearbyForce,IReadOnlyCollection<string> neutralCamps)
    {
        decimal ready=unit.Combatant.Health, danger=0, pressure=0;
        var wave=supportingLandings.FirstOrDefault(m=>m.Covers(world.Round,map,beach));
        foreach (var other in nearbyForce)
        {
            if (other.Id==unit.Id) continue;
            int range=map.Distance(other.Cell,beach);
            if (other.Owner==unit.Owner)
            {
                if (range<=2 || map.Distance(other.Cell,unit.Cell)<=2) ready+=other.Combatant.Health/2m;
            }
            else if (range<=2 && WorldDiplomacy.Hostile(world,unit.Owner,other.Owner,neutralCamps))
            {
                decimal strength=(decimal)other.Combatant.Health/(1+range);
                danger+=strength;
                pressure+=strength*LandingRetreatWeight(other,wave);
            }
        }
        return danger>2*ready ? null : LandingPriority-(long)(100*pressure/ready);
    }

}
