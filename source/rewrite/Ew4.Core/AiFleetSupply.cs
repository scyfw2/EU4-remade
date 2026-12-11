using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

internal static class AiFleetSupply
{
    private sealed record Stop(UnitState Ship,NavalSupplyRoutes.LoadingPort Destination,bool Critical);

    internal static WorldAiCommand? Plan(WorldState world,UnitState ship,WorldAiRules rules,WorldTurnRules? turns=null,bool delegated=false)
    {
        if (!world.RegionalSupply || world.Jurisdictions==null || ship.Combatant.Profile.Category!="naval"
            || WorldUnitLayers.Air(world,ship) || ship.Combatant.ConstructionTurns>0 || !world.Cells[ship.Cell].Terrain.Sea) return null;
        bool docked=world.Cells[ship.Cell].BuildingKind=="port";
        var missions=AiPortRelief.For(world,ship.Owner,rules,turns,delegated);
        var assigned=missions.ForShip(ship.Id);
        if (!docked && assigned==null && ship.Rations>=RegionalFood.ShipCapacity(ship)) return null;
        var routes=NavalSupplyRoutes.For(world,ship.Owner);
        if (assigned is {} mission && ship.Rations>=mission.DepartStock &&
            FollowRelief(world,ship,rules.Movement,mission,routes) is {} action)
            return action with { ReliefRecipient=mission.Recipient, ReliefPort=mission.Port };
        var faction=world.Factions.First(f=>f.Id==ship.Owner);
        var budget=new Lazy<AiFoodBudget>(()=>new(world,faction,turns));
        if (docked && !SupplyNetwork.For(world,ship.Owner).OpenPort(ship.Cell)) docked=false;
        int factor=WorldArmyCapacity.IsOverLimit(world,ship.Owner) ? 2 : 1;
        var portMeals=new Lazy<(Dictionary<int,long> Total,Dictionary<(string,int),long> Own)>(()=>
        {
            var forecast=budget.Value;
            var total=new Dictionary<int,long>();
            var own=new Dictionary<(string,int),long>();
            foreach (var waiting in world.Units.Where(u=>u.Owner==ship.Owner && u.Combatant.Profile.Category=="naval")
                .OrderByDescending(u=>u.HungryTurns).ThenBy(u=>u.Id,StringComparer.Ordinal))
            {
                long owed=checked(RegionalFood.BaseNeed(waiting)*factor)-waiting.Rations;
                if (owed<=0) continue;
                foreach (int port in routes.NearbyPorts(waiting.Cell))
                {
                    int group=forecast.Ledger.Group(port);
                    long paid=Math.Min(owed,forecast.FleetLoadingStock(port)-total.GetValueOrDefault(group));
                    if (paid<=0) continue;
                    own[(waiting.Id,group)]=own.GetValueOrDefault((waiting.Id,group))+paid;
                    total[group]=total.GetValueOrDefault(group)+paid;
                    owed-=paid;
                    if (owed==0) break;
                }
            }
            return (total,own);
        });

        Stop? RequiredStop(UnitState candidate)
        {
            long need=checked(RegionalFood.BaseNeed(candidate)*factor);
            if (need<=0 || candidate.Rations>=RegionalFood.ShipCapacity(candidate)) return null;
            var task=missions.ForShip(candidate.Id);
            if (task!=null && candidate.Rations>=task.DepartStock) return null;
            int speed=Math.Max(candidate.ExtensionMovementLimit??candidate.Combatant.Profile.Movement,
                rules.Movement.Extensions?.MovementBudget(candidate.Combatant)??0);
            long Available(int p)
            {
                var meals=portMeals.Value;
                int group=budget.Value.Ledger.Group(p);
                return budget.Value.FleetLoadingStock(p)-meals.Total.GetValueOrDefault(group)+meals.Own.GetValueOrDefault((candidate.Id,group));
            }
            var destination=routes.ChooseLoadingPort(candidate,speed,rules.Movement.Search,need,Available,task?.Port);
            if (destination is not {} port) return null;
            decimal days=(decimal)candidate.Rations/need;
            bool loading=candidate.SupplyLoadingRound>0 && candidate.SupplyLoadingRound>=world.Round-1;
            if (task==null && !loading && days>port.Turns+2L) return null;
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
        int Title(Stop a) => a.Ship.CommanderId is {} id ? world.Commanders.FirstOrDefault(c=>c.Id==id)?.Title.Level??0 : -1;
        int Veteran(Stop a) => rules.ExperienceLevels.GetValueOrDefault(a.Ship.Veterancy);
        int Grade(Stop a) => int.TryParse(a.Ship.Combatant.Profile.Grade,out int grade) ? grade : 0;
        var first=arrivals.OrderByDescending(a=>a.Critical).ThenByDescending(Title).ThenByDescending(Veteran)
            .ThenByDescending(a=>a.Ship.Experience).ThenByDescending(Grade)
            .ThenByDescending(a=>a.Ship.Combatant.Profile.MaximumAttack).ThenBy(a=>a.Ship.Id,StringComparer.Ordinal).FirstOrDefault();
        bool yieldBerth=first!=null && first.Ship.Id!=ship.Id;
        if (stop==null && !yieldBerth) return null;
        WorldAiCommand MarkLoading(WorldAiCommand command) => assigned!=null && stop?.Destination.Port==assigned.Port
            ? command with {ReliefRecipient=assigned.Recipient,ReliefPort=assigned.Port} : command;
        var hold=MarkLoading(new AiHoldCommand(world.Revision,ship.Id));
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
            var target=stop!.Destination;
            long contact=target.ContactCost(ship.Cell),before=target.Cost(ship.Cell);
            next=open.Where(c=>(!yieldBerth || c!=port) && (target.ContactCost(c)<contact ||
                    target.ContactCost(c)==contact && target.Cost(c)<before))
                .OrderBy(target.ContactCost).ThenBy(target.Cost).ThenBy(c=>world.Cells[c].Environment!=0)
                .ThenBy(c=>c).DefaultIfEmpty(-1).First();
        }
        return next>=0 ? MarkLoading(new AiMoveCommand(world.Revision,ship.Id,next)) : hold;

    }

    private static WorldAiCommand? FollowRelief(WorldState world,UnitState ship,WorldMoveRules movement,
        AiPortRelief.Assignment mission,NavalSupplyRoutes routes)
    {
        var patient=world.Units.FirstOrDefault(u=>u.Id==mission.Recipient);
        if (patient==null || !world.Cells[patient.Cell].Terrain.Sea) return null;
        var hold=new AiHoldCommand(world.Revision,ship.Id);
        int target=mission.Rendezvous;
        if (ship.Cell==target) return hold;
        int speed=Math.Max(ship.ExtensionMovementLimit??ship.Combatant.Profile.Movement,
            movement.Extensions?.MovementBudget(ship.Combatant)??0);
        var route=routes.SailingTo(ship,target,movement.Search,speed);
        if (route is not {} voyage) return null;
        if (ship.Morale.Effective==-3 || ship.RemainingMovement<1) return hold;
        long before=voyage.Cost(ship.Cell);
        var range=WorldActions.MovementRange(world,ship,movement);
        int next=range.Keys.Where(c=>c!=ship.Cell && world.Cells[c].Terrain.Sea &&
                WorldUnitLayers.HasSpace(world,ship.Combatant.Profile,ship.Owner,c,ship.Id))
            .Select(c=>(Cell:c,Cost:voyage.Cost(c))).Where(p=>p.Cost<before)
            .OrderBy(p=>p.Cost).ThenBy(p=>world.Cells[p.Cell].Environment!=0).ThenBy(p=>p.Cell)
            .Select(p=>p.Cell).DefaultIfEmpty(-1).First();
        return next<0 ? hold : new AiMoveCommand(world.Revision,ship.Id,next);
    }
}
