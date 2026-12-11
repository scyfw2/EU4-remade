using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

internal sealed partial class NavalSupplyRoutes
{
    private readonly int[] allPorts;
    private readonly ConcurrentDictionary<(int Fort,int Speed,string Profile,MovementRules Rules),Func<int,Destination?>> fortApproaches=new();
    private readonly ConcurrentDictionary<(int Port,int Speed,int Min,int Max,string Profile,MovementRules Rules),Func<int,Destination?>> raidApproaches=new();

    // An accessible berth can shelter a ship without being able to replenish it.
    // Only an effective port can shorten the voyage a relief ship must reserve.
    internal Destination? NearestRefuge(UnitState ship,Func<int,bool> canReplenish,MovementRules rules,int speed,
        Func<int,int,bool>? onArrival=null)
    {
        foreach (var group in ports.GroupBy(p=>world.Cells[p].Owner==ship.Owner).OrderByDescending(g=>g.Key))
        {
            Destination? best=null;
            long shortest=long.MaxValue;
            foreach (int port in group.OrderBy(p=>map.Distance(ship.Cell,p)).ThenBy(p=>p))
            {
                if (map.Distance(ship.Cell,port)>=shortest || !canReplenish(port) ||
                    SailingTo(ship,port,rules,speed) is not {} route) continue;
                long cost=route.Cost(ship.Cell);
                if (cost<shortest && (onArrival==null || onArrival(port,route.Turns)))
                { shortest=cost; best=route; }
            }
            if (best!=null) return best;
        }
        return null;
    }

    internal Destination? FortApproach(UnitState ship,UnitState fort,MovementRules rules,int speed)
    {
        if (fort.Owner!=ship.Owner || fort.Combatant.ConstructionTurns>0 || RegionalFood.FortCapacity(fort)==0) return null;
        var approach=fortApproaches.GetOrAdd((fort.Cell,speed,ship.Combatant.Profile.Id,rules),k=>Approach(RelayCoverage(k.Fort)
            .Where(c=>world.Cells[c].Terrain.Sea && !network.SupplyBlocked(c) &&
                WorldUnitLayers.HasSpace(world,ship.Combatant.Profile,ship.Owner,c)),
            k.Speed,k.Rules));
        // An already-occupied friendly vessel can always use its own current position.
        if (Reaches(fort.Cell,ship.Cell)) return new(ship.Cell,0,_=>0);
        return approach(ship.Cell);
    }

    internal Destination? RaidApproach(UnitState ship,int port,MovementRules rules,int speed)
    {
        if ((uint)port>=(uint)map.Count || world.Cells[port].BuildingKind!="port" || !world.Cells[port].Terrain.Sea ||
            world.Cells[port].Owner is not {} defender || !WorldDiplomacy.Hostile(world,ship.Owner,defender,world.DiplomacyNeutralCamps))
            return null;
        if (WorldUnitLayers.HasSpace(world,ship.Combatant.Profile,ship.Owner,port,ship.Id))
            return SailingTo(ship,port,rules,speed);
        var enemies=WorldUnitLayers.Surface(world).Where(u=>u.Cell==port).ToArray();
        if (!enemies.Any(u=>WorldDiplomacy.Hostile(world,ship.Owner,u.Owner,world.DiplomacyNeutralCamps) && WorldUnitLayers.CanAttack(world,ship,u))) return null;
        int min=ship.Combatant.Profile.MinimumRange,max=ship.Combatant.MaximumRange;
        int d=map.Distance(ship.Cell,port);
        if (d>=min && d<=max) return new(ship.Cell,0,_=>0);
        return raidApproaches.GetOrAdd((port,speed,min,max,ship.Combatant.Profile.Id,rules),k=>Approach(map.Within(port,k.Max,true).Where(c=>
            map.Distance(c,port)>=k.Min && c!=port && world.Cells[c].Terrain.Sea && world.Cells[c].Terrain.CanTraverse() &&
            !network.SupplyBlocked(c) && WorldUnitLayers.HasSpace(world,ship.Combatant.Profile,ship.Owner,c)),speed,rules))(ship.Cell);
    }

    internal (int Port,Destination Route)? NearestRaid(UnitState ship,MovementRules rules,int speed)
    {
        (int Port,Destination Route)? best=null;
        int days=int.MaxValue;
        foreach (int port in allPorts.OrderBy(p=>map.Distance(ship.Cell,p)).ThenBy(p=>p))
        {
            if (days!=int.MaxValue && map.Distance(ship.Cell,port)>days*(long)speed+ship.Combatant.MaximumRange) continue;
            if (RaidApproach(ship,port,rules,speed) is not {} approach) continue;
            int distance=checked(approach.Turns+(approach.Port==port ? 0 : 1));
            if (distance<days) { best=(port,approach); days=distance; }
        }
        return best;
    }

    internal NavalReliefRoute? FortReturn(UnitState ship,MovementRules rules,int speed,long daily,Func<int,bool> funded,
        Func<int,int,bool>? eligibleAtArrival=null)
    {
        if (daily<=0) return null;
        var stocks=NavalVoyage.FortStocks(world,ship);
        return NavalVoyage.Find(world,ship,null,0,rules,speed,daily,funded,ship.Rations,stocks,false,eligibleAtArrival:eligibleAtArrival)?.Route is {Forts.Count:>0} itinerary
            ? itinerary : null;
    }
}
