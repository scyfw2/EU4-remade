using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public sealed record AiUnitPlan(long ExpectedRevision, string UnitId, ulong InitialRandomState, ulong FinalRandomState,
    IReadOnlyList<AiCandidate<WorldAiCommand>> Candidates);

public static partial class WorldAi
{
    public static AiUnitPlan PlanUnit(WorldState state, string unitId, WorldAiRules rules)
    {
        using var planning = PlanningScope.Begin(rules);
        using var work = new UnitWork(state, unitId, rules);
        while (!work.Advance()) { }
        return work.Result!;
    }

    // Candidates and private random draws retain their original order across yields.
    internal sealed class UnitWork : IDisposable
    {
        private readonly WorldState state;
        private readonly string unitId;
        private readonly WorldAiRules rules;
        private readonly WorldTurnRules? turnRules;
        private readonly bool delegated;
        private readonly bool regionalInitiative;
        private readonly UnitState unit;
        private readonly CampaignAiOrder? campaignOrder;
        private readonly Lazy<AiSupplyRoute?> supply;
        private readonly AiCandidateKind[] kinds;
        private readonly bool eligible;
        private readonly List<AiCandidate<WorldAiCommand>> result = new();
        private ulong finalRandom;
        private int index;
        private IEnumerator<WorldAiCommand?>? theaterMove;
        private bool theaterChecked;
        private bool checkedFleet;
        private bool fleetOrder;
        private bool checkedCities;
        private IEnumerator<AiCandidate<AiMoveCommand>?>? tactical;
        public void Dispose() { tactical?.Dispose(); theaterMove?.Dispose(); tactical = null; theaterMove = null; }
        internal AiUnitPlan? Result { get; private set; }
        internal UnitWork(WorldState state, string unitId, WorldAiRules rules, WorldTurnRules? turns = null,bool delegated=false)
        {
            this.state = state; this.unitId = unitId; this.rules = rules; turnRules = turns; this.delegated=delegated;
            var faction = WorldActions.Ready(state, state.Revision);
            regionalInitiative = !faction.Human && state.RegionalSupply && state.Jurisdictions != null
                && state.Theater == null && rules.InitiativeFactions.Contains(faction.Id);
            rules.Validate();
            unit = (PlanningScope.Queries(state) is { } queries ? queries.Units.GetValueOrDefault(unitId)
                : state.Units.SingleOrDefault(u => u.Id == unitId))!;
            if (unit == null || unit.Owner != faction.Id) throw new RuleViolation("ai.unit", "Unknown active faction unit");
            campaignOrder = CampaignAiOrders.Get(state, unit.Id);
            supply = new(() => AiSupplyRoute.For(state,unit,rules,turns));
            finalRandom = state.AiRandomState;
            if (WorldDiplomacy.Dormant(state, faction.Id, rules.NeutralCamps))
            { kinds = []; return; }
            if (!rules.Behaviors.TryGetValue(unit.Behavior, out var behavior)) throw new RuleViolation("ai.behavior", "Unmapped unit AI behavior");
            var requests = AiPlanning.Requests(behavior, new(unit.RemainingMovement, unit.Morale.Effective, unit.Combatant.ConstructionTurns, unit.Acted));
            kinds = requests.Kinds.ToArray(); eligible = requests.Eligible;
            if (eligible && rules.DefendOrders.ContainsKey(unitId))
                kinds = kinds.Append(AiCandidateKind.Hold).Distinct().ToArray();
        }
        internal bool Advance()
        {
            if (Result != null) return true;
            if (!AdvanceCore()) return false;
            if (!fleetOrder && Result is {} plan && unit.Combatant.Profile.Category=="naval")
                Result=AiFleetSupply.CheckOrdinaryOrders(state,unit,rules,plan,turnRules);
            return true;
        }

        private bool AdvanceCore()
        {
            using var planning = PlanningScope.Begin(rules);
            // A designer's lock precedes every automatic mission, including naval
            // relief and immediate captures. Counterattacks belong to WorldBattle.
            if (eligible && campaignOrder?.Locked(state.Round) == true)
            {
                if (campaignOrder.Mode == "guard" && kinds.Contains(AiCandidateKind.Strike))
                    foreach (var strike in StrikeCandidates(state, unitId, rules))
                        if (strike.Score > 0) result.Add(new(strike.Action, strike.Score));
                if (result.Count == 0) result.Add(new(new AiHoldCommand(state.Revision, unitId), 0));
                Result = new(state.Revision, unitId, state.AiRandomState, finalRandom, result.ToArray());
                return true;
            }
            if (!checkedFleet && eligible)
            {
                checkedFleet=true;
                if (AiFleetSupply.Plan(state,unit,rules,turnRules,delegated) is {} order)
                {
                    fleetOrder=true;
                    Result=new(state.Revision,unitId,state.AiRandomState,finalRandom,[new(order,1)]);
                    return true;
                }
            }
            if (!theaterChecked && eligible && state.Theater is { } campaign)
            {
                if (theaterMove == null && campaign.Order(state, unit) is {} order)
                {
                    int mission=order[1],objective=order[2];
                    if(mission<2 || unit.Cell==objective)
                    {
                        var strikes=StrikeCandidates(state, unitId, rules);
                        if(strikes.Count!=0)
                        {
                            Result=new(state.Revision,unitId,state.AiRandomState,finalRandom,
                                strikes.Select(c=>new AiCandidate<WorldAiCommand>(c.Action,c.Score)).ToArray());
                            return true;
                        }
                        if(unit.Cell==objective)
                        {
                            Result=new(state.Revision,unitId,state.AiRandomState,finalRandom,
                                new[]{new AiCandidate<WorldAiCommand>(new AiHoldCommand(state.Revision,unitId),1)});
                            return true;
                        }
                    }
                    theaterMove=PlayerAi.GoalMoveSequence(state,unit,objective,rules).GetEnumerator();
                }
                if (theaterMove != null && theaterMove.MoveNext())
                {
                    if (theaterMove.Current is not { } move) return false;
                    if (supply.Value?.CanBoard(move)!=false)
                    {
                        Result = new(state.Revision, unitId, state.AiRandomState, finalRandom,
                            new[] {new AiCandidate<WorldAiCommand>(move, 1)});
                        return true;
                    }
                }
                theaterChecked = true;
            }
            if (!checkedCities)
            {
                checkedCities=true;
                if (state.RegionalSupply && state.Theater==null && !rules.DefendOrders.ContainsKey(unitId)
                    && kinds.Any(k=>k is AiCandidateKind.TacticalMove or AiCandidateKind.StrategicAdvance)
                    && rules.LandingOrders.TryGetValue(unitId,out int objective))
                {
                    using var conditions=rules.Movement.Extensions?.Scripts?.BeginScenarioConditionBatch();
                    if (CoastalMission(state,unit,rules,supply.Value,objective) is {} order && supply.Value?.CanBoard(order)!=false)
                    {
                        Result=new(state.Revision,unitId,state.AiRandomState,finalRandom,[new(order,1)]);
                        return true;
                    }
                }
                if (eligible && unit.Transport && state.Cells[unit.Cell].Terrain.Sea && state.RegionalSupply &&
                    RegionalFood.BaseNeed(unit)>0 && unit.Rations<=RegionalFood.Capacity(unit,RegionalFood.Daily(state,unit),false))
                {
                    int? goal=rules.LandingOrders.TryGetValue(unit.Id,out int landingSite) ? landingSite : null;
                    if (supply.Value?.SeekFood(goal) is {} relief)
                    {
                        Result=new(state.Revision,unitId,state.AiRandomState,finalRandom,[new(relief,1)]);
                        return true;
                    }
                }
                if (regionalInitiative && campaignOrder?.Task != "advance" && kinds.Contains(AiCandidateKind.StrategicAdvance)
                    && !rules.DefendOrders.ContainsKey(unitId) && !rules.LandingOrders.ContainsKey(unitId)
                    && PlanIslandExpedition(state, unit, rules, supply) is {} expedition)
                {
                    Result = new(state.Revision, unitId, state.AiRandomState, finalRandom, [new(expedition, 1)]);
                    return true;
                }
                if (state.RegionalSupply && state.Jurisdictions!=null && state.Theater==null &&
                    (kinds.Contains(AiCandidateKind.TacticalMove) || kinds.Contains(AiCandidateKind.StrategicAdvance)) &&
                    RegionalFood.Carries(state,unit))
                {
                    using var conditions=rules.Movement.Extensions?.Scripts?.BeginScenarioConditionBatch();
                    var city=PlanCityOccupation(state,unit,rules,out bool immediate);
                    if (city!=null && supply.Value?.CanBoard(city.Action)!=false)
                    {
                        if (immediate)
                        {
                            Result=new(state.Revision,unitId,state.AiRandomState,finalRandom,new[]{city});
                            return true;
                        }
                        result.Add(city);
                    }
                }
            }
            if (tactical != null)
            {
                using var conditions = rules.Movement.Extensions?.Scripts?.BeginScenarioConditionBatch();
                if (tactical.MoveNext())
                {
                    if (tactical.Current is { } candidate) result.Add(new(candidate.Action, candidate.Score));
                    RuleMetrics.Count("ai.tacticalSlices");
                    return false;
                }
                tactical.Dispose(); tactical = null;
            }
            if (index < kinds.Length)
            {
                var kind = kinds[index++];
                switch (kind)
                {
                    case AiCandidateKind.Hold:
                        var facts = Facts(state, unit, rules);
                        var cell = state.Cells[unit.Cell];
                        long hold = AiPlanning.HoldScore(new(AiTactics.Location(Site(state, unit.Cell, rules), facts, rules.Tactics),
                            AiTactics.Strength(facts, rules.Tactics), ThreatStrength(state, unit, rules), cell.Environment,
                            facts.Category == rules.HoldInfantryCategory, cell.InstallationKind != null, facts.Category == rules.Tactics.NavalCategory,
                            facts.Health, facts.MaximumHealth), rules.Hold);
                        result.Add(new(new AiHoldCommand(state.Revision, unitId), hold));
                        break;
                    case AiCandidateKind.TacticalMove:
                        if (PlanningScope.CanTrust(rules.Movement))
                        {
                            using var conditions = rules.Movement.Extensions?.Scripts?.BeginScenarioConditionBatch();
                            foreach (var candidate in TacticalMoveSequence(state, unitId, rules, supply.Value))
                                if (candidate != null) result.Add(new(candidate.Action, candidate.Score));
                            break;
                        }
                        tactical = TacticalMoveSequence(state, unitId, rules, supply.Value).GetEnumerator();
                        return false;
                    case AiCandidateKind.StrategicAdvance:
                        var strategic = StrategicCandidates(state, unitId, rules,supply.Value);
                        finalRandom = strategic.FinalRandomState;
                        foreach (var candidate in strategic.Candidates)
                            if (supply.Value?.CanBoard(candidate.Action)!=false) result.Add(new(candidate.Action, candidate.Score));
                        break;
                    case AiCandidateKind.Strike:
                        foreach (var candidate in StrikeCandidates(state, unitId, rules))
                        {
                            int target = state.Units.First(u => u.Id == candidate.Action.TargetId).Cell;
                            result.Add(new(candidate.Action,checked(candidate.Score + (supply.Value?.RecoveryAttack(target) ?? 0))));
                        }
                        break;
                }
            }
            if (index < kinds.Length) return false;
            if (eligible && result.Count == 0) result.Add(new(new AiHoldCommand(state.Revision, unitId), 0));
            if (regionalInitiative && eligible && kinds.Contains(AiCandidateKind.StrategicAdvance))
            {
                ApplyLandGeneralInitiative(state, unit, rules, result, supply);
                AiNavalInitiative.AddSortie(state, unit, rules, result);
            }
            Result = new(state.Revision, unitId, state.AiRandomState, finalRandom, result.ToArray());
            return true;
        }
    }

    public static AiUnitPlan? PlanNextUnit(WorldState state, WorldAiRules rules)
    {
        using var planning = PlanningScope.Begin(rules);
        var faction = WorldActions.Ready(state, state.Revision);
        rules.Validate();
        if (WorldDiplomacy.Dormant(state, faction.Id, rules.NeutralCamps)) return null;
        foreach (var unit in state.Units.Where(u => u.Owner == faction.Id).OrderBy(u => u.Cell).ThenBy(u => u.Id, StringComparer.Ordinal))
        {
            // Empty request sets cannot consume random draws or produce a candidate.
            if (rules.Behaviors.TryGetValue(unit.Behavior, out var behavior)
                && !AiPlanning.Requests(behavior, new(unit.RemainingMovement, unit.Morale.Effective, unit.Combatant.ConstructionTurns, unit.Acted)).Eligible) continue;
            var plan = PlanUnit(state, unit.Id, rules);
            if (plan.Candidates.Count > 0) return plan;
        }
        return null;
    }

    public static WorldChange ExecuteUnit(WorldState state, AiUnitPlan plan, WorldAiRules rules, WorldBattleRules battleRules, int? selected = null)
    {
        var faction = WorldActions.Ready(state, plan.ExpectedRevision);
        rules.Validate();
        if (state.AiRandomState != plan.InitialRandomState) throw new RuleViolation("ai.unit_stale_random", "AI random state changed after planning");
        int index = selected ?? AiPlanning.Best(plan.Candidates);
        if (index < 0 || index >= plan.Candidates.Count) throw new RuleViolation("ai.unit_selection", "No such unit candidate");
        var command = plan.Candidates[index].Action;
        if (command.ExpectedRevision != plan.ExpectedRevision || command.UnitId != plan.UnitId)
            throw new RuleViolation("ai.unit_selection", "Unit command does not match its plan");
        WorldChange change;
        var executionState = PlanningScope.WithAiRandomState(state, plan.FinalRandomState);
        switch (command)
        {
            case AiIslandDeparture departure: change = ExecuteIslandDeparture(executionState, departure, rules); break;
            case AiStrikeCommand strike: change = ExecuteStrike(executionState, strike, battleRules); break;
            case AiMoveCommand move: change = ExecuteMove(executionState, move, rules, battleRules); break;
            case AiStrategicCommand strategic:
                change = ExecuteStrategic(state, new(plan.ExpectedRevision, plan.UnitId, plan.InitialRandomState, plan.FinalRandomState,
                    new[] { new AiCandidate<AiStrategicCommand>(strategic, plan.Candidates[index].Score) }), 0, rules);
                break;
            case AiHoldCommand:
                var unit = state.Units.SingleOrDefault(u => u.Id == command.UnitId);
                if (unit == null || unit.Owner != faction.Id) throw new RuleViolation("ai.unit", "Unknown active faction unit");
                var next = (state with
                {
                    Revision = checked(state.Revision + 1),
                    Units = state.Units.Select(u => u.Id == unit.Id
                    ? u with { RemainingMovement = 0, Acted = true } : u).ToArray()
                }).Copy();
                change = new(next, new[] { new WorldNotice("ai.unit_held", unit.Id, unit.Cell) });
                break;
            default: throw new RuleViolation("ai.command", "Unsupported unit AI command");
        }
        var committed = command is AiStrikeCommand or AiMoveCommand ? change.State
            : change.State with { AiRandomState = plan.FinalRandomState };
        var vessel=committed.Units.FirstOrDefault(u=>u.Id==command.UnitId);
        var route=command.ReliefRoute;
        if (route!=null && command.ReliefRecipient==null)
        {
            var notices=change.Notices.ToList();
            if (route.RaidPort is int enemyPort && command is AiMoveCommand or AiStrikeCommand)
            {
                notices.Add(new("fleet.raid_order",command.UnitId,enemyPort));
                if (state.Cells[enemyPort].Owner!=faction.Id && committed.Cells[enemyPort].Owner==faction.Id)
                    notices.Add(new("fleet.raid_port",command.UnitId,enemyPort));
            }
            if (vessel!=null && (route.ReturnPort==vessel.Cell || route.RaidPort==vessel.Cell) &&
                SupplyNetwork.For(committed,vessel.Owner).OpenPort(vessel.Cell))
            {
                if (route.ReturnPort==vessel.Cell && command is AiMoveCommand)
                    notices.Add(new("fleet.returned",vessel.Id,vessel.Cell));
                route=null;
            }
            change=change with {Notices=notices};
        }
        if (vessel!=null && (vessel.ReliefRecipient!=command.ReliefRecipient || vessel.ReliefPort!=command.ReliefPort ||
            vessel.ReliefRoute!=route))
            committed=committed with { Units=FrozenWorldUnits.Replace(committed.Units,vessel.Id,
                vessel with { ReliefRecipient=command.ReliefRecipient, ReliefPort=command.ReliefPort, ReliefRoute=route }) };
        committed.Validate();
        return change with { State = committed };
    }
}
