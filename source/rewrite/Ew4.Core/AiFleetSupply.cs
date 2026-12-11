using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

internal static class AiFleetSupply
{
    private sealed record Stop(UnitState Ship,NavalSupplyRoutes.Destination Destination,bool Critical);

    internal static WorldAiCommand? Plan(WorldState world,UnitState ship,WorldAiRules rules)
    {
        if (!world.RegionalSupply || world.Jurisdictions==null || ship.Combatant.Profile.Category!="naval"
            || WorldUnitLayers.Air(world,ship) || ship.Combatant.ConstructionTurns>0 || !world.Cells[ship.Cell].Terrain.Sea) return null;
        bool docked=world.Cells[ship.Cell].BuildingKind=="port";
        if (!docked && ship.Rations>=RegionalFood.ShipCapacity(ship)) return null;
        var faction=world.Factions.First(f=>f.Id==ship.Owner);
        var ledger=new RegionalFood.Ledger(world,faction);
        var routes=NavalSupplyRoutes.For(world,ship.Owner);
        bool Funded(int port) => ledger.Total(ledger.Group(port))>0;
        if (docked && !ledger.Net.OpenPort(ship.Cell)) docked=false;
        int factor=WorldArmyCapacity.IsOverLimit(world,ship.Owner) ? 2 : 1;

        Stop? RequiredStop(UnitState candidate)
        {
            long need=checked(RegionalFood.BaseNeed(candidate)*factor);
            if (need<=0 || candidate.Rations>=RegionalFood.ShipCapacity(candidate)) return null;
            int speed=Math.Max(candidate.ExtensionMovementLimit??candidate.Combatant.Profile.Movement,
                rules.Movement.Extensions?.MovementBudget(candidate.Combatant)??0);
            var destination=routes.NearestPort(candidate,Funded,rules.Movement.Search,speed);
            if (destination is not {} port) return null;
            decimal days=(decimal)candidate.Rations/need;
            bool loading=candidate.SupplyLoadingRound>0 && candidate.SupplyLoadingRound>=world.Round-1;
            if (!loading && days>port.Turns+2L) return null;
            return new(candidate,port,days<=port.Turns+1L);
        }

        var stop=RequiredStop(ship);
        if (stop==null && !docked) return null;
        int port=stop?.Destination.Port ?? ship.Cell;
        var map=new HexMap(world.Width,world.Height);
        var arrivals=new List<Stop>();
        foreach (var other in world.Units)
        {
            if (other.Id==ship.Id || other.Owner!=ship.Owner || other.Combatant.Profile.Category!="naval"
                || WorldUnitLayers.Air(world,other) || other.Combatant.ConstructionTurns>0) continue;
            // A distant convoy cannot reserve an empty berth ahead of a ship that can use it this turn.
            int speed=Math.Max(other.ExtensionMovementLimit??other.Combatant.Profile.Movement,
                rules.Movement.Extensions?.MovementBudget(other.Combatant)??0);
            if (other.Cell!=port && (other.Morale.Effective==-3 || other.RemainingMovement<=0)
                || map.Distance(other.Cell,port)>Math.Min(speed,other.RemainingMovement)
                || RequiredStop(other) is not {} request || request.Destination.Port!=port || request.Destination.Turns>1
                || other.RemainingMovement<speed && request.Destination.Cost(other.Cell)>other.RemainingMovement) continue;
            arrivals.Add(request);
        }
        if (stop is { Destination.Turns: <=1 }) arrivals.Add(stop);
        if (stop==null && arrivals.Count==0) return null;
        int Title(Stop a) => a.Ship.CommanderId is {} id ? world.Commanders.FirstOrDefault(c=>c.Id==id)?.Title.Level??0 : -1;
        int Veteran(Stop a) => rules.ExperienceLevels.GetValueOrDefault(a.Ship.Veterancy);
        int Grade(Stop a) => int.TryParse(a.Ship.Combatant.Profile.Grade,out int grade) ? grade : 0;
        var first=arrivals.OrderByDescending(a=>a.Critical).ThenByDescending(Title).ThenByDescending(Veteran)
            .ThenByDescending(a=>a.Ship.Experience).ThenByDescending(Grade)
            .ThenByDescending(a=>a.Ship.Combatant.Profile.MaximumAttack).ThenBy(a=>a.Ship.Id,StringComparer.Ordinal).FirstOrDefault();
        bool yieldBerth=first!=null && first.Ship.Id!=ship.Id;
        if (stop==null && !yieldBerth) return null;
        var hold=new AiHoldCommand(world.Revision,ship.Id);
        if (ship.RemainingMovement<1 || ship.Morale.Effective==-3) return hold;
        if (ship.Cell==port && !yieldBerth) return hold;
        var range=WorldActions.MovementRange(world,ship,rules.Movement);
        var open=range.Keys.Where(c=>c!=ship.Cell && world.Cells[c].Terrain.Sea
            && WorldUnitLayers.HasSpace(world,ship.Combatant.Profile,ship.Owner,c,ship.Id));
        int next;
        if (ship.Cell==port)
        {
            next=open.Where(c=>world.Cells[c].BuildingKind!="port" && routes.NearbyPorts(c).Contains(port))
                .OrderBy(c=>world.Cells[c].Environment!=0).ThenBy(c=>map.Distance(c,port)).ThenBy(c=>c).DefaultIfEmpty(-1).First();
        }
        else
        {
            var cost=stop!.Destination.Cost;
            long before=cost(ship.Cell);
            next=open.Where(c=>(!yieldBerth || c!=port) && cost(c)<before)
                .OrderBy(cost).ThenBy(c=>world.Cells[c].Environment!=0).ThenBy(c=>c).DefaultIfEmpty(-1).First();
        }
        return next>=0 ? new AiMoveCommand(world.Revision,ship.Id,next) : hold;
    }
}
