using Ew4.Core;
using Ew4.Persistence;

internal static class AiReliefRecruitmentChecks
{
    internal static int Run()
    {
        int checks = 0;
        void Check(bool value, string rule)
        {
            if (!value) throw new InvalidOperationException("Relief ship recruitment: " + rule);
            checks++;
        }
        var basis = WorldChecks.Example();
        var infantry=basis.Units[1].Combatant with { Profile=basis.Units[1].Combatant.Profile with { Grade="0" } };
        var army = basis.Units[1] with { Id="transport", Cell=16, Transport=true, Rations=6, VoyageDays=15,
            Combatant=infantry with { AtSea=true }, Support=new() { FoodConsumption=2 } };
        var ship = new RecruitmentOffer { Id="frigate", BuildingKinds=["port"], Cost=new(60,24,0),
            Template=army.Combatant with { Profile=army.Combatant.Profile with { Id="frigate", Category="naval" } },
            Support=new() { FoodConsumption=2 } };
        var line = new RecruitmentOffer { Id="line", BuildingKinds=["city"], Cost=new(40,15,0),
            Template=infantry, Support=new() { FoodConsumption=2 } };
        var rules = new WorldProductionRules { Offers=new Dictionary<string,RecruitmentOffer> { [ship.Id]=ship,[line.Id]=line },
            Groups=[new("ships",[ship.Id],true),new("infantry",[line.Id])], Tasks=[new("naval",1),new("recruit",1)] };
        var ai = new WorldAiRules { ExperienceLevels=new Dictionary<string,int> { ["0"]=0 },
            Tactics=new() { Grades=new Dictionary<string,float> { ["0"]=1 },
                Buildings=new Dictionary<string,AiBuildingValue> { ["city"]=new(100,0), ["port"]=new(80,0) } } };
        var turns = new WorldTurnRules { Buildings=[new("port",1,new(0,0,0)),new("city",1,new(0,0,0))] };
        WorldState Scenario(long money=180, long stock=180, bool threatened=false)
        {
            var cells = Enumerable.Range(0,21).Select(i => new CellState { Owner="winner",
                Terrain=new() { Sea=i>=3 }, BuildingKind=i==0 ? "city" : i is 3 or 5 ? "port" : null,
                BuildingLevel=i is 0 or 3 or 5 ? 1 : 0, StoredFood=i is 3 or 5 || i==0 && threatened ? stock : 0 }).ToArray();
            long total=cells.Sum(c=>c.StoredFood);
            var world=basis with { Width=cells.Length, Height=1, Cells=cells, Round=3, RegionalSupply=true,
                PersistedSupplyStores=true, FoodRelayRules=true, Units=threatened ? [army,basis.Units[0] with { Cell=1, Combatant=infantry }] : [army],
                Factions=basis.Factions.Select(f=>f.Id!=army.Owner ? f : f with { Capital=new(0), SupplyCapital=0,
                    Resources=new(money,100,total), FoodMirror=total,
                    Recruitment=new Dictionary<string,RecruitmentGrant> { [ship.Id]=new(), [line.Id]=new() } }).ToArray() };
            return world with { Jurisdictions=TerritorialJurisdictions.Create(world) };
        }
        AiProductionPlan Plan(WorldState w) => WorldAi.PlanProduction(w,ai,rules,turns);
        AiRecruitCommand? Relief(WorldState w) => Plan(w).Command is AiRecruitCommand { ReliefRecipient:not null } relief ? relief : null;
        var funded=Scenario();
        var schedule=Plan(funded);
        Check(schedule.Command is AiRecruitCommand { OfferId:"frigate", ReliefRecipient:"transport" },
            "a real naval offer at a reachable, supplied port takes precedence over ordinary random production");
        var order=(AiRecruitCommand)schedule.Command!;
        var next=WorldAi.ExecuteProduction(funded,schedule,rules,ai).State;
        var commissioned=next.Units.Single(u=>u.Id==order.NewUnitId);
        Check(commissioned.Cell==order.Cell && commissioned.ReliefPort==order.Cell && commissioned.ReliefRecipient==army.Id
            && commissioned.Rations==0 && commissioned.Acted && commissioned.RemainingMovement==0
            && next.Factions.Single(f=>f.Id==army.Owner).Resources.Money==120,
            "commission debits the ship price, records its mission, and leaves the new ship in port awaiting real cargo");
        var reloaded=WorldSave.Decode(WorldSave.Encode(next),next.ContentRevision);
        Check(Relief(next)==null && Relief(reloaded)==null && reloaded.Units.Single(u=>u.Id==order.NewUnitId).ReliefRecipient==army.Id,
            "no second port commissions another relief ship for an existing order, including after reload");
        var congested=funded with { Units=[army,army with { Id="port-garrison", Cell=order.Cell, Rations=30 }] };
        Check(Relief(congested) is {} alternate && alternate.Cell!=order.Cell,
            "alternate port can commission the ship when the preferred port is occupied");
        var guarded=Scenario(money:80,threatened:true);
        Check(Plan(guarded).Command is AiRecruitCommand { Cell:0, OfferId:"line", ReliefRecipient:null },
            "a threatened ungarrisoned city gets the infantry when the faction cannot afford both it and the ship");
        Check(Plan(guarded with { Round=4 }).Command==null && Plan(guarded with { Round=5 }).Command is AiRecruitCommand { OfferId:"line" },
            "saving the guard budget respects the ordinary threatened-city recruitment window on both sides of a skipped round");
        var lastSlot=Scenario(threatened:true);
        lastSlot=lastSlot with { Limits=lastSlot.Limits with { UnitsPerFaction=2 } };
        Check(Plan(lastSlot).Command is AiRecruitCommand { Cell:0, OfferId:"line", ReliefRecipient:null },
            "the final free deployment slot also goes to the threatened city's garrison");
        Check(Plan(Scenario(money:45,threatened:true)).Command is AiRecruitCommand { Cell:0, OfferId:"line", ReliefRecipient:null },
            "when only infantry is affordable, the available money goes directly to the city's defense");
        Check(Relief(Scenario(money:180,threatened:true))!=null,"adequate funds for both allow the rescue while preserving defense money");
        WorldState CoastalCity(long stock)
        {
            var coast=Scenario(stock:0,threatened:true);
            coast=coast with { Cells=coast.Cells.Select((c,i)=>c with { BuildingKind=i==2 ? "city" : i==3 ? "port" : null,
                    BuildingLevel=i is 2 or 3 ? 1 : 0, StoredFood=i==3 ? stock : 0 }).ToArray(),
                Factions=coast.Factions.Select(f=>f.Id==army.Owner ? f with { Capital=new(2), SupplyCapital=2,
                    FoodMirror=stock, Resources=f.Resources with { Food=stock } } : f).ToArray() };
            return coast with { Jurisdictions=TerritorialJurisdictions.Create(coast) };
        }
        var harbor=CoastalCity(180);
        var prototype=WorldActions.PrepareRecruit(harbor,harbor.Factions[1],3,ship.Id,ship,null);
        var orderAtHarbor=AiPortRelief.For(harbor,army.Owner,ai,turns).BuildRequests([(3,prototype)]).Single();
        Check(Plan(CoastalCity(orderAtHarbor.DepartStock+10)).Command is AiRecruitCommand { Cell:2, OfferId:"line" }
            && Relief(CoastalCity(orderAtHarbor.DepartStock+12))!=null,
            "when defense and relief share one grain pool, the fitting-out meal matters even if cash and cargo appear sufficient");
        Check(Relief(Scenario(money:20))==null,"commission cannot spend funds the faction does not own");
        var fed=Scenario(stock:2);
        var tiny=fed with { Units=[army, army with { Id="field-army", Cell=2, Transport=false, VoyageDays=0,
            Rations=0, Combatant=line.Template!, Support=new() {FoodConsumption=8} }] };
        Check(Relief(tiny)==null,"port stores needed by land units' daily meals cannot fund construction of a relief ship");
        var map=new TheaterMap(3205,funded.Width,1,[new("home","Home",5),new("sector","Sector",3)],new(),
            [new("rival","Rival","","",0,0,[],[]),new("winner","Winner","","",0,0,[],[])]);
        TheaterCampaign Theater(int formationSector,int wallet) =>
            new TheaterCampaign(map,["loser","winner"],1,true,new() { [army.Id]=new(formationSector,1,"") },2,funded.Round)
            { Decisions=new() { [army.Owner]=new(funded.Round,[],"",[],Budgets:[[0,200,100],[1,wallet,100]]) } };
        AiRecruitCommand? Delegated(WorldState w) => WorldAi.PlanProduction(w,ai,rules,turns,delegated:true).Command as AiRecruitCommand;
        Check(Delegated(funded with { Theater=Theater(1,180) }) is { Cell:3, ReliefRecipient:"transport" },
            "a delegated expedition can only commission a relief ship at a port outside the player's home sector");
        Check(Delegated(funded with { Theater=Theater(0,180) })?.ReliefRecipient==null,
            "a player-controlled expedition does not spend a delegated sector's shipbuilding budget");
        Check(Delegated(Scenario(threatened:true) with { Theater=Theater(1,80) }) is { Cell:0, OfferId:"line" },
            "city defense takes precedence when its sector budget is tight even if the national treasury covers both purchases");
        return checks;
    }
}
