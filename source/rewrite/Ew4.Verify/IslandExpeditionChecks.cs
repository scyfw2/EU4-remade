using Ew4.Core;
using Ew4.Persistence;

internal static class IslandExpeditionChecks
{
    internal static int Run()
    {
        int checks=0;
        void Check(bool value,string message)
        {
            if (!value) throw new InvalidOperationException("Island expedition: "+message);
            checks++;
        }
        var basis=WorldChecks.Example();
        const int capital=14,objective=21;
        var infantry=basis.Units[1].Combatant with {Profile=basis.Units[1].Combatant.Profile with {Grade="0"}};
        var general=basis.Units[1] with {Id="general",Cell=capital,CommanderId="leader",Combatant=infantry,RemainingMovement=6,
            Rations=10,Support=new() {FoodConsumption=2}};
        var guard=general with {Id="guard",Cell=13,CommanderId=null};
        var ship=guard with {Id="escort",Cell=27,Rations=100,Combatant=guard.Combatant with {
            AtSea=true,Profile=guard.Combatant.Profile with {Id="frigate",Category="naval"}}};
        var cells=Enumerable.Range(0,36).Select(i=>new CellState {
            Terrain=new() {Sea=i%12 is >=3 and <9},Owner=i%12<=2 || i==15 ? general.Owner : i%12>=9 ? "loser" : null,
            BuildingKind=i is capital or objective ? "city" : i==15 ? "port" : null,
            StoredFood=i==capital ? 500 : 0,BuildingLevel=i is capital or objective or 15 ? 1 : 0}).ToArray();
        var world=basis with {Width=12,Height=3,Round=3,Cells=cells,RegionalSupply=true,FoodRelayRules=true,PersistedSupplyStores=true,
            Commanders=[new() {Id="leader",Owner=general.Owner}],Units=[general,guard,ship],
            Factions=basis.Factions.Select(f=>f.Id==general.Owner ? f with {Human=false,Capital=new(capital),FoodMirror=500,
                Resources=new(100,30,500)} : f).ToArray()};
        world=world with {Jurisdictions=TerritorialJurisdictions.Create(world)};
        var rules=new WorldAiRules {InitiativeFactions=[general.Owner],ExperienceLevels=new Dictionary<string,int>{{"0",0}},
            Tactics=new() {Grades=new Dictionary<string,float>{{"0",1}},Buildings=new Dictionary<string,AiBuildingValue>{
                {"city",new(100,0)},{"port",new(80,0)}}},
            Strategy=new() {Transport=new() {Purchase=new() {Cost=new(25,5,0)}}}};
        bool Departs(WorldState w,string actor) => WorldAi.PlanUnit(w,actor,rules).Candidates.Any(c=>c.Action is AiIslandDeparture);
        byte[] before=WorldSave.Encode(world);
        var plan=WorldAi.PlanUnit(world,guard.Id,rules);
        Check(plan.Candidates.Single().Action is AiIslandDeparture {General:"general",Guard:"guard"},
            "the guard can initiate a covered handover before the general's normal turn");
        Check(Departs(world,general.Id) && WorldSave.Encode(world).SequenceEqual(before),"either movement order plans without spending funds");
        var moved=WorldAi.ExecuteUnit(world,plan,rules,new());
        var atSea=moved.State.Units.Single(u=>u.Id==general.Id);
        Check(atSea.Transport && atSea.IslandMission is {Objective:objective,Escort:"escort"} && cells[atSea.Cell].Terrain.Sea
            && moved.State.Units.Single(u=>u.Id==guard.Id).Cell==capital && moved.Movements.Count==2,
            "a real transport boards while its actual relief moves into the original capital");
        Check(moved.State.Factions.Single(f=>f.Id==general.Owner).Resources.Money==75 &&
            moved.Notices.Count(n=>n.Kind=="unit.transport_purchased")==1,"buy existing transport at its configured cost once");
        Check(WorldSave.Decode(WorldSave.Encode(moved.State),"fixture.1").Units.Single(u=>u.Id==general.Id).IslandMission==atSea.IslandMission,
            "the voyage target and escort survive save and reload");
        Check(!Departs(world with {Units=[general,ship]},general.Id),"no departure with no ground replacement");
        Check(!Departs(world with {Units=[general,guard,ship with {Rations=0}]},general.Id),"no departure with no provisioned escort");
        var starving=world with {Units=[general with {Rations=0},guard,ship],
            Cells=cells.Select(c=>c with {StoredFood=0}).ToArray(),Factions=world.Factions.Select(f=>f with {
                FoodMirror=0,Resources=f.Resources with {Food=0}}).ToArray()};
        Check(!Departs(starving,general.Id),"an unfunded voyage does not sail");
        Check(!Departs(world with {Units=[general,guard,ship,basis.Units[0] with {Cell=12,Combatant=infantry}]},guard.Id),
            "a threatened capital stays defended");
        var map=new HexMap(world.Width,world.Height);
        var crowded=world with {Units=[general,guard,ship with {Cell=15}],Cells=cells.Select((c,i)=>
            map.Distance(i,capital)==1 && c.Terrain.Sea && i!=15 ? c with {Owner=general.Owner,Terrain=c.Terrain with {Sea=false}} : c).ToArray()};
        var stage=WorldAi.PlanUnit(crowded,general.Id,rules);
        var staged=WorldAi.ExecuteUnit(crowded,stage,rules,new()).State;
        var waiting=staged.Units.Single(u=>u.Id==general.Id);
        Check(waiting.IslandMission?.Embark is {} water && !crowded.Cells[waiting.Cell].Terrain.Sea && crowded.Cells[water].Terrain.Sea
            && staged.Units.Single(u=>u.Id==guard.Id).Cell==capital,"occupied harbour triggers a real land-side staging move");
        var tomorrow=staged with {Round=4,Units=staged.Units.Select(u=>u with {Acted=false,MovedThisTurn=false,RemainingMovement=6}).ToArray()};
        var boarded=WorldAi.ExecuteUnit(tomorrow,WorldAi.PlanUnit(tomorrow,general.Id,rules),rules,new()).State;
        Check(boarded.Units.Single(u=>u.Id==general.Id).Cell==waiting.IslandMission!.Embark,"staged unit boards its planned sea tile");
        var defender=new RecruitmentOffer {Id="reserve",Cost=new(35,0,0),Template=infantry};
        var production=new WorldProductionRules {Offers=new Dictionary<string,RecruitmentOffer>{{defender.Id,defender}}};
        var budgeted=world with {Factions=world.Factions.Select(f=>f.Id==general.Owner ?
            f with {Recruitment=new Dictionary<string,RecruitmentGrant>{{defender.Id,new()}}} : f).ToArray()};
        var investment=new AiProductionPlan(0,2,3,"upgrade",new AiUpgradeCommand(0,capital));
        Check(WorldAi.PlanFundedIslandDeparture(budgeted,rules,production,new(),investment) is {InitialRandomState:3},
            "viable transport can be funded ahead of discretionary spending, retaining sampled RNG state");
        var shortFunds=budgeted with {Factions=budgeted.Factions.Select(f=>f.Id==general.Owner ?
            f with {Resources=f.Resources with {Money=40}} : f).ToArray()};
        Check(WorldAi.PlanFundedIslandDeparture(shortFunds,rules,production,new(),investment)==null &&
            WorldAi.PlanFundedIslandDeparture(budgeted,rules,production,new(),investment with {
                Command=new AiRecruitCommand(0,0,defender.Id,"garrison")})==null,
            "defensive reserve and recruits for vacant garrisons retain priority");
        var front=world with {Cells=cells.Select((c,i)=>i==objective ? c with {Owner=general.Owner}:c).ToArray(),
            Units=[general,guard,ship,basis.Units[0] with {Cell=22,Combatant=infantry}]};
        Check(WorldAi.PlanUnit(front,general.Id,rules).Candidates.Single().Action is AiIslandDeparture {
            Mission:{Reinforce:true,Objective:objective}} && !Departs(front with {Units=world.Units},general.Id),
            "only an exposed friendly landing site can stage a reinforcement voyage");
        var trench=world with {Cells=cells.Select((c,i)=>i==2?c with {InstallationKind="trench"}:c).ToArray(),
            Units=[general with {Cell=2,QuietCommandTurns=2,Transport=true},guard with {Cell=capital},ship]};
        Check(WorldAi.PlanUnit(trench,general.Id,rules).Candidates.Single().Action is AiIslandDeparture {Guard:null} sortie &&
            WorldAi.ExecuteUnit(trench,WorldAi.PlanUnit(trench,general.Id,rules),rules,new()).State.Units.Single(u=>u.Id==guard.Id).Cell==capital,
            "a settled isolated fieldwork can release an escorted general without moving the capital's guard");
        return checks;
    }
}
