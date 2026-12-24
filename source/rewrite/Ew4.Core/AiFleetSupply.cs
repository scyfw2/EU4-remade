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
        var routes=NavalSupplyRoutes.For(world,ship.Owner);
        if (assigned is {} mission && ship.Rations>=mission.DepartStock)
        {
            int target=mission.Route?.Forts.FirstOrDefault(f=>f.BeforeDelivery)?.Cell ?? mission.Rendezvous;
            if (SailTo(world,ship,rules.Movement,routes,target) is {} action)
                return action with { ReliefRecipient=mission.Recipient, ReliefPort=mission.Port, ReliefRoute=mission.Route };
        }
        var faction=world.Factions.First(f=>f.Id==ship.Owner);
        if (docked && !SupplyNetwork.For(world,ship.Owner).OpenPort(ship.Cell)) docked=false;
        int factor=WorldArmyCapacity.IsOverLimit(world,ship.Owner) ? 2 : 1;
        var portMeals=new Lazy<(RegionalFood.Ledger Bank,Dictionary<(string,int),long> Own)>(()=>
        {
            // Match settlement priority on a private ledger. Overlapping ports can
            // share a warehouse and the whole fleet has only one national reserve.
            var bank=new AiFoodBudget(world,faction,turns).Ledger;
            var own=new Dictionary<(string,int),long>();
            var slots=Enumerable.Range(0,world.Units.Count).Where(i=>world.Units[i].Owner==ship.Owner);
            foreach (int slot in RegionalFood.FleetQueue(world,world.Units,slots))
            {
                var waiting=world.Units[slot];
                long owed=checked(RegionalFood.BaseNeed(waiting)*factor)-waiting.Rations;
                if (owed<=0) continue;
                var groups=routes.NearbyPorts(waiting.Cell).Select(bank.Group).Distinct().ToArray();
                foreach (int group in groups)
                {
                    long paid=bank.Take(group,owed);
                    if (paid<=0) continue;
                    own[(waiting.Id,group)]=paid;
                    owed-=paid;
                    if (owed==0) break;
                }
                long emergency=owed>0 ? bank.TakeEmergency(groups,owed) : 0;
                if (emergency>0)
                {
                    var key=(waiting.Id,bank.Net.Home);
                    own[key]=own.GetValueOrDefault(key)+emergency;
                }
            }
            return (bank,own);
        });

        long PortStock(UnitState candidate,int port)
        {
            var meals=portMeals.Value;
            int group=meals.Bank.Group(port);
            long daily=checked(RegionalFood.BaseNeed(candidate)*factor);
            long rescue=Math.Min(checked(3*daily),RegionalFood.EmergencyStock(meals.Bank,group));
            return (long)Math.Min(long.MaxValue,(decimal)meals.Bank.Total(group)+rescue+
                meals.Own.GetValueOrDefault((candidate.Id,group)));
        }

        var returnPorts=NavalPortForecast.For(world,ship.Owner,turns);
        var destinations=new Dictionary<string,NavalSupplyRoutes.LoadingPort?>(StringComparer.Ordinal);
        NavalSupplyRoutes.LoadingPort? LoadingPort(UnitState candidate,long need)
        {
            if (!destinations.TryGetValue(candidate.Id,out var destination))
            {
                int speed=Speed(candidate,rules.Movement);
                int? port=missions.ForShip(candidate.Id)?.Port;
                if (port==null)
                {
                    bool OnArrival(int p,int days)
                    {
                        // The ship moves into port before settlement pays its arrival meal.
                        long carried=Math.Max(0,candidate.Rations-checked(Math.Max(0L,days-1L)*need));
                        return returnPorts.CanReplenish(candidate,p,Math.Min(2*need,carried),Math.Max(0,days-1));
                    }
                    port=routes.NearestRefuge(candidate,_=>true,rules.Movement.Search,speed,OnArrival)?.Port;
                }
                destination=port is int target ? routes.ChooseLoadingPort(candidate,speed,rules.Movement.Search,need,
                    p=>PortStock(candidate,p),target) : null;
                destinations.Add(candidate.Id,destination);
            }
            return destination;
        }

        Stop? RequiredStop(UnitState candidate)
        {
            long need=checked(RegionalFood.BaseNeed(candidate)*factor);
            if (need<=0 || candidate.Rations>=RegionalFood.ShipCapacity(candidate)) return null;
            var task=missions.ForShip(candidate.Id);
            if (task!=null && candidate.Rations>=task.DepartStock) return null;
            var destination=LoadingPort(candidate,need);
            if (destination is not {} port) return null;
            decimal days=(decimal)candidate.Rations/need;
            bool loading=candidate.SupplyLoadingRound>0 && candidate.SupplyLoadingRound>=world.Round-1;
            if (task==null && !loading && days>port.Turns+2L) return null;
            return new(candidate,port,days<=port.Turns+1L);
        }

        var stop=RequiredStop(ship);
        long daily=checked(RegionalFood.BaseNeed(ship)*factor);
        var returning=assigned==null ? ship.ReliefRoute : null;
        bool dryBerth=docked && daily>0 && !returnPorts.CanReplenish(ship,ship.Cell,Math.Min(2*daily,ship.Rations));
        bool mustReturn=returning!=null && (!docked || dryBerth);
        bool shelter=false;
        if (assigned==null && daily>0 && (!docked || dryBerth))
        {
            int speed=Speed(ship,rules.Movement);
            var home=LoadingPort(ship,daily);
            bool canReachHome=home is {} h && (ship.Rations/daily>=h.Turns ||
                PortStock(ship,h.Port)>=daily && ship.Rations/daily+1>=h.ContactTurns);
            bool Funded(int p) => returnPorts.CanReplenish(ship,p);
            bool OnArrival(int p,int days) => world.Cells[p].Owner==ship.Owner ||
                returnPorts.CanReplenishAt(ship,p,Math.Max(0,days-1));
            bool protectedHome=home is {} destinationPort && ship.Rations/daily>=destinationPort.Turns+2L;
            if (!canReachHome || !protectedHome && returning?.Forts.Count>0)
            {
                // Recheck the complete itinerary when fort stock, the final port or treaty life changes.
                var viaFort=routes.FortReturn(ship,rules.Movement.Search,speed,daily,Funded,OnArrival);
                if (viaFort?.Forts.FirstOrDefault() is {} call &&
                    SailTo(world,ship,rules.Movement,routes,call.Cell) is {} detour)
                    return detour with {ReliefRoute=viaFort};
            }
            if (!canReachHome)
            {
                if (returning?.RaidPort!=null && returning.Forts.FirstOrDefault(c=>!c.BeforeDelivery) is {} booked &&
                    NavalVoyage.BookedReserve(world,ship,returning,rules.Movement.Search,speed,daily,Funded) is long cost &&
                    cost<=ship.Rations && SailTo(world,ship,rules.Movement,routes,booked.Cell) is {} visit)
                    return visit with {ReliefRoute=returning};
                var assault=RaidingOrder(world,ship,rules,routes,returning?.RaidPort,daily);
                if (assault!=null) return assault;
                if (home==null)
                {
                    // A dry berth is still shelter. Never record it as a completed supply return.
                    if (docked) return null;
                    var refuge=routes.NearestRefuge(ship,_=>true,rules.Movement.Search,speed);
                    if (refuge==null) return new AiHoldCommand(world.Revision,ship.Id);
                    if (returning==null && ship.Rations/daily>refuge.Value.Turns+2L) return null;
                    var berth=routes.ChooseLoadingPort(ship,speed,rules.Movement.Search,daily,_=>0,refuge.Value.Port);
                    if (berth==null) return new AiHoldCommand(world.Revision,ship.Id);
                    stop=new(ship,berth.Value,true);
                    shelter=true;
                }
            }
            if (mustReturn && home is {} destination) stop=new(ship,destination,ship.Rations/daily<=destination.Turns+1L);
        }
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
        WorldAiCommand MarkLoading(WorldAiCommand command)
        {
            if (assigned!=null && stop?.Destination.Port==assigned.Port)
                return command with {ReliefRecipient=assigned.Recipient,ReliefPort=assigned.Port,ReliefRoute=assigned.Route};
            bool travelingToPort=stop!=null && ship.Cell!=port && command is AiMoveCommand;
            return !shelter && (mustReturn || travelingToPort) ? command with {ReliefRoute=new NavalReliefRoute(port,null,[])} : command;
        }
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

    internal static AiUnitPlan CheckOrdinaryOrders(WorldState world,UnitState ship,WorldAiRules rules,AiUnitPlan plan,WorldTurnRules? turns=null)
    {
        if (!world.RegionalSupply || world.Jurisdictions==null || !world.Cells[ship.Cell].Terrain.Sea ||
            RegionalFood.BaseNeed(ship)==0 || !plan.Candidates.Any(c=>c.Action is AiMoveCommand or AiStrategicCommand)) return plan;
        long daily=RegionalFood.Daily(world,ship);
        int speed=Speed(ship,rules.Movement);
        var network=SupplyNetwork.For(world,ship.Owner);
        var routes=NavalSupplyRoutes.For(world,ship.Owner);
        var returnPorts=NavalPortForecast.For(world,ship.Owner,turns);
        bool Funded(int port) => returnPorts.CanReplenish(ship,port);
        bool OnArrival(int p,int days) => world.Cells[p].Owner==ship.Owner || returnPorts.CanReplenishAt(ship,p,days);
        var remaining=new List<AiCandidate<WorldAiCommand>>();
        foreach (var candidate in plan.Candidates)
        {
            int target=candidate.Action switch { AiMoveCommand m=>m.Destination,AiStrategicCommand s=>s.Destination,_=>ship.Cell };
            if (target==ship.Cell || !world.Cells[target].Terrain.Sea ||
                world.Cells[target].BuildingKind=="port" && (network.OpenPort(target) &&
                    returnPorts.CanReplenish(ship,target,ship.Rations) ||
                    world.Cells[target].Owner is {} owner && WorldDiplomacy.Hostile(world,ship.Owner,owner,rules.NeutralCamps)))
            {
                remaining.Add(candidate);
                continue;
            }
            var afterMove=ship with { Cell=target,ReliefRoute=null,Rations=Math.Max(0,ship.Rations-daily) };
            long reserve=NavalVoyage.ProtectedReserve(world,afterMove,Funded,rules.Movement.Search,speed,dailyNeed:daily,eligibleAtArrival:OnArrival);
            if (afterMove.Rations>=reserve) remaining.Add(candidate);
            else if (routes.FortReturn(afterMove,rules.Movement.Search,speed,daily,Funded,OnArrival) is {} detour)
                remaining.Add(candidate with { Action=candidate.Action with {ReliefRoute=detour} });
            else if (routes.NearestRefuge(afterMove,Funded,rules.Movement.Search,speed,OnArrival)==null &&
                routes.NearestRefuge(afterMove,_=>true,rules.Movement.Search,speed) is {} shelter &&
                afterMove.Rations/daily>=shelter.Turns+2L)
                // A provisioned ship can fight around a dry harbour. This exception
                // authorizes a tactical move only; it never releases cargo to a recipient.
                remaining.Add(candidate);
        }
        if (remaining.Count==0) remaining.Add(new(new AiHoldCommand(world.Revision,ship.Id),0));
        return plan with { Candidates=remaining };
    }

    private static WorldAiCommand? RaidingOrder(WorldState world,UnitState ship,WorldAiRules rules,
        NavalSupplyRoutes routes,int? previous,long daily)
    {
        if (ship.Morale.Effective==-3) return null;
        int speed=Speed(ship,rules.Movement);
        long sailingDays=ship.Rations/daily+1; // It can still move before its next meal.
        (int Port,NavalSupplyRoutes.Destination Route)? choice=null;
        if (previous is int old && (uint)old<(uint)world.Cells.Count && world.Cells[old].Owner is {} owner &&
            world.Cells[old].BuildingKind=="port" && WorldDiplomacy.Hostile(world,ship.Owner,owner,rules.NeutralCamps) &&
            routes.RaidApproach(ship,old,rules.Movement.Search,speed) is {} approach && approach.Turns<=sailingDays)
            choice=(old,approach);
        choice??=routes.NearestRaid(ship,rules.Movement.Search,speed);
        if (choice is not {} raid || raid.Route.Turns>sailingDays || world.Cells[raid.Port].Owner is not {} defender ||
            !WorldDiplomacy.Hostile(world,ship.Owner,defender,rules.NeutralCamps)) return null;
        var itinerary=new NavalReliefRoute(null,raid.Port,[]);
        var range=WorldActions.MovementRange(world,ship,rules.Movement);
        if (range.ContainsKey(raid.Port) && WorldUnitLayers.HasSpace(world,ship.Combatant.Profile,ship.Owner,raid.Port,ship.Id))
            return new AiMoveCommand(world.Revision,ship.Id,raid.Port) { ReliefRoute=itinerary };

        var guards=world.Units.Where(u=>u.Cell==raid.Port && WorldDiplomacy.Hostile(world,ship.Owner,u.Owner,rules.NeutralCamps))
            .Select(u=>u.Id).ToHashSet(StringComparer.Ordinal);
        AiStrikeCommand? Strike(WorldState at) => guards.Count>0 && at.Phase==TurnPhase.Active &&
            at.ActiveFaction==ship.Owner && at.PendingDialogue==null && at.PendingOrderAction==null &&
            at.Units.Any(u=>u.Id==ship.Id) ? WorldAi.StrikeCandidates(at,ship.Id,rules)
                .Where(c=>guards.Contains(c.Action.TargetId)).OrderByDescending(c=>c.Score).Select(c=>c.Action).FirstOrDefault() : null;
        if (Strike(world) is {} attack) return attack with {ReliefRoute=itinerary};
        var advance=SailTo(world,ship,rules.Movement,routes,raid.Route.Port);
        if (advance is AiMoveCommand move && guards.Count>0)
        {
            var projected=WorldActions.ProjectMove(world,ship.Id,move.Destination,rules.Movement,range).State;
            advance=move with {TargetId=Strike(projected)?.TargetId};
        }
        return advance==null ? null : advance with {ReliefRoute=itinerary};
    }

    private static int Speed(UnitState ship,WorldMoveRules movement) => Math.Max(ship.ExtensionMovementLimit??
        ship.Combatant.Profile.Movement,movement.Extensions?.MovementBudget(ship.Combatant)??0);

    private static WorldAiCommand? SailTo(WorldState world,UnitState ship,WorldMoveRules movement,
        NavalSupplyRoutes routes,int target)
    {
        var hold=new AiHoldCommand(world.Revision,ship.Id);
        if (ship.Cell==target) return hold;
        var route=routes.SailingTo(ship,target,movement.Search,Speed(ship,movement));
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
