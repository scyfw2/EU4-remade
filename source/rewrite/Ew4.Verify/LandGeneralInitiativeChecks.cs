using Ew4.Core;
using Ew4.Persistence;

internal static class LandGeneralInitiativeChecks
{
    internal static int Run()
    {
        int checks = 0;
        void Check(bool success,string message)
        {
            if (!success) throw new InvalidOperationException("Land initiative: "+message);
            checks++;
        }
        var basis = WorldChecks.Example();
        var gun = basis.Units[1] with { Cell=1, CommanderId="officer", QuietCommandTurns=2, RemainingMovement=6,
            Rations=10, Support=new() {FoodConsumption=2}, Combatant=basis.Units[1].Combatant with {
                Profile=basis.Units[1].Combatant.Profile with {Grade="0", MaximumRange=2} } };
        var enemy = basis.Units[0] with {Cell=6, Combatant=basis.Units[0].Combatant with {
            Profile=basis.Units[0].Combatant.Profile with {Grade="0"} } };
        var sites = Enumerable.Range(0,9).Select(i=>new CellState { Owner=i<6?gun.Owner:enemy.Owner,
            BuildingKind=i==1?"industry":i==8?"city":null, BuildingLevel=i==1 || i==8?1:0 }).ToArray();
        var world = basis with { Width=9, Height=1, Cells=sites, Factions=basis.Factions.Select(f=>f with {Human=false}).ToArray(),
            Commanders=[new(){Id="officer",Owner=gun.Owner}],
            Units=[gun,enemy] };
        world=world with { RegionalSupply=true, Jurisdictions=TerritorialJurisdictions.FromAssignments(world,
            [1,1,1,1,1,1,8,8,8]) };
        var ai = new WorldAiRules { InitiativeFactions=[gun.Owner], Tactics=LegacyAiTactics.Rules() with {
            Buildings=new Dictionary<string,AiBuildingValue> {["industry"]=new(400,0), ["city"]=new(60,0)} },
            ExperienceLevels=new Dictionary<string,int> {["0"]=0} };
        WorldAiCommand Best(WorldState w, WorldAiRules? overrides=null)
        {
            var plan = WorldAi.PlanUnit(w,gun.Id,overrides ?? ai);
            return plan.Candidates[AiPlanning.Best(plan.Candidates)].Action;
        }
        Check(Best(world) is AiMoveCommand {Destination:>1}, "rested gun leaves a safe factory for a reachable firing position");
        Check(Best(world,ai with {InitiativeFactions=[]}) is AiHoldCommand,
            "unconfigured factions retain their ordinary hold decision");
        Check(Best(world with {Units=[gun with {QuietCommandTurns=1},enemy]}) is AiHoldCommand,
            "one idle turn is insufficient");
        Check(Best(world with {Units=[gun with {HungryTurns=1},enemy]}) is AiHoldCommand,
            "hungry general keeps the ordinary supply decision");
        Check(Best(world with {Units=[gun,enemy with {Cell=4}]}) is AiHoldCommand,
            "the factory retains its only garrison facing a nearby land threat");
        var divided = world with {Cells=sites.Select((c,i)=>i==3?c with {Owner=null, Terrain=c.Terrain with {Barrier=TerrainBarrier.Mountain}}:c).ToArray()};
        divided = divided with {Jurisdictions=TerritorialJurisdictions.FromAssignments(divided,[1,1,1,-1,1,1,8,8,8])};
        Check(Best(divided) is AiHoldCommand,
            "an enemy beyond impassable ground cannot call the garrison forward");
        Check(Best(world,ai with {DefendOrders=new Dictionary<string,AiDefendOrder>{{gun.Id,new(1,0)}}}) is AiHoldCommand,
            "explicit defense order survives the quiet period");
        var restored=WorldSave.Decode(WorldSave.Encode(world),world.ContentRevision);
        Check(restored.Units.Single(u=>u.Id==gun.Id).QuietCommandTurns==2 && Best(restored)==Best(world),
            "save and reload preserves the quiet period and the chosen move");
        var turns = new WorldTurnRules {Buildings=[new("industry",1,new(0,0,0)),new("city",1,new(0,0,0))]};
        int AfterTurn(UnitState general, bool optedIn = true, bool human = false)
        {
            var position = world with {Units=[general,enemy],
                Factions=world.Factions.Select(f=>f.Id==general.Owner?f with {Human=human}:f).ToArray()};
            var result = optedIn ? WorldTurns.EndTurn(position,position.Revision,turns,ai)
                : WorldTurns.EndTurn(position,position.Revision,turns);
            return result.State.Units.Single(u=>u.Id==general.Id).QuietCommandTurns;
        }
        Check(AfterTurn(gun with {QuietCommandTurns=1})==2 && AfterTurn(gun)==2,
            "ordinary end-turn settlement counts quiet turns once and caps the counter");
        Check(AfterTurn(gun with {MovedThisTurn=true})==0 && AfterTurn(gun with {AttackedThisTurn=true})==0,
            "movement or a proactive strike clears the quiet period");
        Check(AfterTurn(gun, optedIn:false)==0 && AfterTurn(gun, human:true)==0,
            "unconfigured rules and human factions do not persist initiative counters");
        return checks;
    }
}
