using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public sealed record IslandExpedition(int Origin,int Objective,int Round,string Escort,int? Embark=null,bool Reinforce=false);
internal sealed record AiIslandDeparture(long ExpectedRevision,string UnitId,string General,string? Guard,
    int FirstStep,bool BuyTransport,IslandExpedition Mission) : WorldAiCommand(ExpectedRevision,UnitId);

public static partial class WorldAi
{
    internal static AiUnitPlan? PlanFundedIslandDeparture(WorldState state,WorldAiRules rules,WorldProductionRules production,
        WorldTurnRules turns,AiProductionPlan spending)
    {
        if (state.Round<3 || !state.RegionalSupply || state.Jurisdictions==null || state.Theater!=null
            || !rules.InitiativeFactions.Contains(state.ActiveFaction) || rules.Strategy.Transport is not {} transport
            || spending.Command is not (AiUpgradeCommand or AiInstallationCommand or AiBuildingCommand or AiRecruitCommand)) return null;
        var faction=state.Factions.First(f=>f.Id==state.ActiveFaction);
        if (faction.Human || faction.Capital is not {} capital) return null;
        var general=state.Units.FirstOrDefault(u=>u.Owner==faction.Id && u.Cell==capital.Cell && u.CommanderId!=null);
        if (general==null || CampaignAiOrders.IsLocked(state,general) || general.Transport || general.Acted || general.MovedThisTurn || rules.LandingOrders.ContainsKey(general.Id)
            || rules.DefendOrders.ContainsKey(general.Id) || !WorldSupportActions.CanBuyTransport(state,general.Id,transport)) return null;
        if (spending.Command is AiRecruitCommand recruitment && (recruitment.ReliefRecipient!=null ||
            !state.Units.Any(u=>u.Owner==faction.Id && u.Cell==recruitment.Cell))) return null;
        var defender=production.Offers.Values.Where(o=>o.Template?.Profile.Category=="infantry" && faction.Recruitment.ContainsKey(o.Id))
            .OrderBy(o=>(decimal)o.Cost.Money+o.Cost.Industry).FirstOrDefault();
        var cost=WorldSupportActions.TransportCost(state,general.Id,transport);
        if (faction.Resources.Money-cost.Money<(defender?.Cost.Money??0) ||
            faction.Resources.Industry-cost.Industry<(defender?.Cost.Industry??0) ||
            faction.Resources.Food-cost.Food<(defender?.Cost.Food??0)) return null;
        var projected=PlanningScope.WithAiRandomState(state,spending.FinalRandomState);
        var order=PlanIslandExpedition(projected,general,rules,new(()=>AiSupplyRoute.For(projected,general,rules,turns)));
        return order is AiIslandDeparture ? new(state.Revision,general.Id,spending.FinalRandomState,spending.FinalRandomState,
            [new(order,1)]) : null;
    }

    private static WorldAiCommand? PlanIslandExpedition(WorldState state,UnitState unit,WorldAiRules rules,
        Lazy<AiSupplyRoute?> supply)
    {
        if (unit.Acted || unit.RemainingMovement<1 || unit.Morale.Effective<0 || state.Jurisdictions==null)
            return null;
        var faction=state.Factions.First(f=>f.Id==unit.Owner);
        if (faction.Capital is not {} capital || state.Cells[capital.Cell].Owner!=faction.Id) return null;
        var map=new HexMap(state.Width,state.Height);
        bool Hostile(string? id) => id!=null && WorldDiplomacy.Hostile(state,unit.Owner,id,rules.NeutralCamps);
        bool Active(UnitState army,IslandExpedition mission) => (uint)mission.Objective<(uint)map.Count
            && state.Round-mission.Round is >=0 and <=20 && (Hostile(state.Cells[mission.Objective].Owner) ||
                mission.Reinforce && state.Cells[mission.Objective].Owner==unit.Owner &&
                (army.Landing==null || army.Landing.Round<mission.Round || state.Cells[army.Cell].Terrain.Sea));
        var mission=unit.IslandMission;
        if (mission!=null && Active(unit,mission))
        {
            bool previouslyLanded=unit.Landing is {} landing && landing.Round<mission.Round;
            if (mission.Embark is int water && (unit.Landing==null || previouslyLanded) && !state.Cells[unit.Cell].Terrain.Sea)
            {
                var range=WorldActions.MovementRange(state,unit,rules.Movement);
                if (range.TryGetValue(water,out var leg) && WorldUnitLayers.HasSpace(state,unit.Combatant.Profile,unit.Owner,water)
                    && RegionalFood.VoyageRations(state,unit,leg.Path,rules.Movement.SupplyTurns)>=
                        RegionalFood.Daily(state,unit)*(2m+(map.Distance(water,mission.Objective)+1)/2)
                    && supply.Value?.CanBoard(leg)!=false) return new AiMoveCommand(state.Revision,unit.Id,water);
                return null;
            }
            // Low-ration diversions and ordinary attacks remain available when the beach is no longer viable.
            if (mission.Reinforce && state.Cells[mission.Objective].Owner==unit.Owner && state.Cells[unit.Cell].Terrain.Sea)
            {
                var range=WorldActions.MovementRange(state,unit,rules.Movement);
                return supply.Value?.ExpeditionLanding(mission.Objective,range,rules.NeutralCamps,followUp:previouslyLanded)?.Action;
            }
            return CoastalMission(state,unit,rules,supply.Value,mission.Objective,followUp:previouslyLanded);
        }
        bool naval=unit.Combatant.Profile.Category==rules.Tactics.NavalCategory;
        bool field=unit.CommanderId!=null && unit.Cell!=capital.Cell && unit.QuietCommandTurns>=2 &&
            state.Cells[unit.Cell] is {InstallationKind:not null,BuildingKind:null} && !state.Cells[unit.Cell].Terrain.Sea;
        if (!naval && !field && map.Distance(unit.Cell,capital.Cell)>1) return null;
        var expedition=state.Units.FirstOrDefault(u=>u.Owner==unit.Owner && u.IslandMission is {} m && Active(u,m));
        if (expedition?.IslandMission is {} assigned)
        {
            if (naval && assigned.Escort==unit.Id)
            {
                if (state.Cells[expedition.Cell].Terrain.Sea && map.Distance(expedition.Cell,assigned.Objective)>4)
                {
                    var strike=StrikeCandidates(state,unit.Id,rules).OrderByDescending(c=>c.Score).FirstOrDefault();
                    if (strike!=null) return strike.Action;
                    if (map.Distance(expedition.Cell,unit.Cell)>2)
                        return PlayerAi.GoalMoveSequence(state,unit,expedition.Cell,rules).LastOrDefault();
                    return new AiHoldCommand(state.Revision,unit.Id);
                }
                return CoastalMission(state,unit,rules,null,assigned.Objective);
            }
            if (assigned.Origin==capital.Cell && unit.Cell==capital.Cell && unit.CommanderId==null)
                return (WorldAiCommand?)StrikeCandidates(state,unit.Id,rules).OrderByDescending(c=>c.Score)
                    .FirstOrDefault()?.Action ?? new AiHoldCommand(state.Revision,unit.Id);
            return null;
        }
        if (naval || state.Round<3 || state.Cells[unit.Cell].Terrain.Sea || WorldUnitLayers.Air(state,unit)
            || !PlanningScope.CanQuery(rules.Movement) || !PlanningScope.CanQueryWorld(state)) return null;
        int origin=field ? unit.Cell : capital.Cell;
        if (!map.Within(origin,2).Any(c=>state.Cells[c].Terrain.Sea && state.Cells[c].Terrain.CanTraverse())) return null;
        var troops=WorldUnitLayers.Surface(state).ToArray();
        var general=field ? unit : troops.FirstOrDefault(u=>u.Cell==origin && u.Owner==unit.Owner && u.CommanderId!=null);
        bool Ready(UnitState u) => !CampaignAiOrders.IsLocked(state,u) && !u.Acted && !u.MovedThisTurn && u.RemainingMovement>0 && u.Morale.Effective>=0
            && u.Combatant.ConstructionTurns==0 && u.Combatant.Health>=u.Combatant.MaximumHealth*2L/3
            && RegionalFood.Carries(state,u) && !u.Objective && !rules.DefendOrders.ContainsKey(u.Id)
            && !rules.LandingOrders.ContainsKey(u.Id) && rules.Behaviors.TryGetValue(u.Behavior,out var b) && b.StrategicAdvance;
        if (general==null || !Ready(general) || general.HungryTurns>0 || general.IslandMission is {} recent && state.Round-recent.Round<20
            || troops.Any(u=>map.Distance(u.Cell,origin)<=(field?2:4) && Hostile(u.Owner))) return null;
        var guard=field ? null : troops.Where(u=>u.Owner==unit.Owner && u.CommanderId==null && Ready(u)
                && map.Distance(u.Cell,capital.Cell)==1 && !state.Cells[u.Cell].Terrain.Sea
                && !TerritorialJurisdictions.IsCenter(state.Cells[u.Cell]))
            .OrderByDescending(u=>u.Combatant.Health).ThenBy(u=>u.Cell).FirstOrDefault();
        if (!field && (guard==null || unit.Id!=guard.Id && unit.Id!=general.Id)) return null;
        if (!general.Transport && (rules.Strategy.Transport==null ||
            !WorldSupportActions.CanBuyTransport(state,general.Id,rules.Strategy.Transport))) return null;
        var escorts=troops.Where(u=>u.Owner==unit.Owner && u.Combatant.Profile.Category==rules.Tactics.NavalCategory
                && !CampaignAiOrders.IsLocked(state,u) && map.Distance(origin,u.Cell)<=5 && u.ReliefRecipient==null && u.ReliefRoute==null
                && !rules.DefendOrders.ContainsKey(u.Id) && !rules.LandingOrders.ContainsKey(u.Id)
                && u.Morale.Effective>=0 && u.Combatant.ConstructionTurns==0 && u.Rations>=6m*RegionalFood.Daily(state,u))
            .OrderBy(u=>map.Distance(origin,u.Cell)).ThenBy(u=>u.Cell).ToArray();
        if (escorts.Length==0) return null;

        // A ground connection to the enemy already gives this army an ordinary front.
        var mover=general with {Transport=true};
        var (cells,actor)=WorldActions.MovementContext(state,mover,rules.Movement);
        var land=Movement.DistancesFrom(map,cells,origin,actor with {Transport=false},rules.Movement.Search);
        var centers=state.Cells is FrozenWorldCells frozen ? frozen.IncomeCells.Where(c=>TerritorialJurisdictions.IsCenter(state.Cells[c]))
            : Enumerable.Range(0,map.Count).Where(c=>TerritorialJurisdictions.IsCenter(state.Cells[c]));
        if (centers.Any(c=>Hostile(state.Cells[c].Owner) && (land.ContainsKey(c) || map.Within(c,1).Any(land.ContainsKey))))
            return null;
        var coastal=centers.Where(c=>map.Distance(origin,c)<=28 && !land.ContainsKey(c)
            && !map.Within(c,1).Any(land.ContainsKey) && map.Within(c,2).Any(i=>cells[i].CanTraverse() && cells[i].Sea)).ToArray();
        var fronts=coastal.Where(c=>state.Cells[c].Owner==unit.Owner && troops.Any(u=>Hostile(u.Owner) && map.Distance(u.Cell,c)<=6));
        var goals=coastal.Where(c=>Hostile(state.Cells[c].Owner)).OrderBy(c=>map.Distance(origin,c)).ThenBy(c=>c)
            .Concat(fronts.OrderBy(c=>map.Distance(origin,c)).ThenBy(c=>c)).ToArray();
        if (goals.Length==0) return null;
        bool Open(int i) => state.Cells[i].Environment==0 && !troops.Any(u=>u.Cell==i);
        var first=WorldActions.MovementRange(state,mover,rules.Movement);
        IEnumerable<(int Step,WorldState World,UnitState Mover,ReachableCell Water)> Departures()
        {
            var knownWater=new HashSet<int>();
            foreach (var leg in first.Values.Where(p=>cells[p.Cell].Sea && Open(p.Cell)).OrderBy(p=>map.Distance(p.Cell,goals[0])))
            {
                knownWater.Add(leg.Cell);
                yield return (leg.Cell,state,mover,leg);
            }
            // A busy harbour can be the only adjacent water hex. Verify an actual
            // embarkation from a nearby supplied friendly shore on the following turn.
            var coast=first.Values.Where(p=>!cells[p.Cell].Sea && state.Cells[p.Cell].Owner==unit.Owner && Open(p.Cell)
                    && p.Path.All(i=>!cells[i].Sea) && map.Within(p.Cell,1).Any(i=>cells[i].Sea && Open(i)))
                .OrderBy(p=>map.Distance(p.Cell,goals[0])).ThenBy(p=>p.Cell);
            foreach (var stage in coast)
            {
                var rested=mover with {Cell=stage.Cell,RemainingMovement=actor.FullBudget};
                var next=state with {Units=state.Units.Select(u=>u.Id==general.Id?rested:u).ToArray()};
                foreach (var water in WorldActions.MovementRange(next,rested,rules.Movement).Values
                             .Where(p=>cells[p.Cell].Sea && Open(p.Cell)).OrderBy(p=>map.Distance(p.Cell,goals[0])))
                    if (knownWater.Add(water.Cell)) yield return (stage.Cell,next,rested,water);
            }
        }
        long daily=RegionalFood.Daily(state,mover);
        foreach (var departure in Departures())
        {
            var leg=departure.Water;
            long cargo=RegionalFood.VoyageRations(departure.World,departure.Mover,leg.Path,rules.Movement.SupplyTurns);
            if (cargo<3m*daily) continue;
            var escort=escorts.FirstOrDefault(u=>NavalSupplyRoutes.For(state,unit.Owner)
                .SailingTo(u,leg.Cell,rules.Movement.Search,u.Combatant.Profile.Movement) is {Turns:<=2});
            if (escort==null) continue;
            var afloat=mover with {Cell=leg.Cell,Rations=Math.Max(0,cargo-daily),Landing=null,
                RemainingMovement=actor.FullBudget,Combatant=mover.Combatant with {AtSea=true}};
            var projected=state with {Units=state.Units.Select(u=>u.Id==general.Id?afloat:u).ToArray()};
            if (guard!=null && !WorldActions.MovementRange(projected,guard,rules.Movement).ContainsKey(origin)) continue;
            var seaRange=WorldActions.MovementRange(projected,afloat,rules.Movement);
            var route=AiSupplyRoute.For(projected,afloat,rules,rules.Movement.SupplyTurns);
            foreach (int goal in goals)
            {
                if (route?.ExpeditionLanding(goal,seaRange,rules.NeutralCamps)==null) continue;
                var orders=new IslandExpedition(origin,goal,state.Round,escort.Id,departure.Step==leg.Cell?null:leg.Cell,
                    Reinforce:state.Cells[goal].Owner==unit.Owner);
                return new AiIslandDeparture(state.Revision,unit.Id,general.Id,guard?.Id,departure.Step,!general.Transport,orders);
            }
        }
        return null;
    }

    private static WorldChange ExecuteIslandDeparture(WorldState state,AiIslandDeparture order,WorldAiRules rules)
    {
        // Both moves use normal expenditure, capture, morale, event and animation paths.
        // The guard enters the vacated capital within the same AI action.
        var before=state;
        state=state.Copy();
        var notices=new List<WorldNotice>();
        var movements=new List<WorldMovement>();
        void Apply(WorldChange change)
        {
            state=change.State;
            notices.AddRange(change.Notices);
            movements.AddRange(change.Movements);
        }
        long revision=state.Revision;
        if (order.BuyTransport) Apply(WorldSupportActions.BuyTransport(state,state.Revision,order.General,rules.Strategy.Transport!));
        Apply(WorldActions.MoveAiUnit(state,state.Revision,order.General,order.FirstStep,rules.Movement));
        WorldChange Wait()
        {
            var actor=before.Units.Single(u=>u.Id==order.UnitId);
            return new(before with {Revision=checked(revision+1),Units=FrozenWorldUnits.Replace(before.Units,actor.Id,
                actor with {Acted=true,RemainingMovement=0})},[new("ai.unit_held",actor.Id,actor.Cell)]);
        }
        if (order.Guard!=null)
        {
            if (state.Phase!=TurnPhase.Active || state.PendingDialogue!=null || state.PendingOrderAction!=null
                || state.Units.FirstOrDefault(u=>u.Id==order.Guard) is not {} guard || guard.Owner!=state.ActiveFaction
                || guard.RemainingMovement==0 || guard.Morale.Effective==-3
                || !WorldUnitLayers.HasSpace(state,guard.Combatant.Profile,guard.Owner,order.Mission.Origin,guard.Id)
                || !WorldActions.MovementRange(state,guard,rules.Movement).ContainsKey(order.Mission.Origin)) return Wait();
            Apply(WorldActions.MoveAiUnit(state,state.Revision,order.Guard,order.Mission.Origin,rules.Movement));
            if (!state.Units.Any(u=>u.Id==guard.Id && u.Cell==order.Mission.Origin)) return Wait();
        }
        if (!state.Units.Any(u=>u.Id==order.General && u.Cell==order.FirstStep)) return Wait();
        notices.Add(new("ai.island_departure",order.General,order.Mission.Objective));
        state=state with {Revision=checked(revision+1),Units=state.Units.Select(u=>u.Id==order.General
            ? u with {IslandMission=order.Mission} : u).ToArray()};
        return new WorldChange(state,notices) {Movements=movements};
    }
}
