using Ew4.Core;
using Ew4.Client;
using Ew4.Persistence;

internal static class RegionalSupplyChecks
{
    private static void RegionalTraining(Action<bool, string> check)
    {
        var fixture = WorldChecks.Example();
        var instructor = new ExtensionSkill { Id = "preset.instructor", Preset = new() { Type = "instructor", TrainingDiscountPercent = 10 } };
        var rules = new TrainingRules { Stages = [new("0", 100), new("1", null)],
            Extensions = new(new Dictionary<string, ExtensionSkill> { [instructor.Id] = instructor }) };
        var student = fixture.Units[1] with { Cell = 1, CommanderId = "trainer", Rations = 50, Support = new() { FoodConsumption = 10 },
            Combatant = fixture.Units[1].Combatant with { SkillSlots = [new(instructor.Id, "unit.instructor")] } };

        // Cells 0 and 1 share a network. Enemy cell 2 separates them from our enclave at 3.
        void Case(string name, long[] stock, long[]? expected)
        {
            long total = stock[0] + stock[1] + stock[3];
            var before = fixture with { Width = 4, Height = 1, RegionalSupply = true, FoodRelayRules = true, PersistedSupplyStores = true,
                Units = [student], Commanders = [new() { Id = "trainer", Owner = student.Owner, MaximumTrainingLevel = 1 }],
                Cells = stock.Select((n, i) => new CellState { Owner = i == 2 ? "loser" : student.Owner,
                    BuildingKind = "city", BuildingLevel = 1, StoredFood = n }).ToArray(),
                Factions = fixture.Factions.Select(f => f.Id == student.Owner
                    ? f with { Capital = new(1), Resources = new(100, 7, total), FoodMirror = total }
                    : f with { Capital = new(2), Resources = new(0, 0, stock[2]), FoodMirror = stock[2] }).ToArray() };
            before = before with { Jurisdictions = TerritorialJurisdictions.FromAssignments(before, [0, 1, 2, 3]) };
            check(WorldImprovements.TrainingCost(before, student.Id, rules) == new Resources(90, 0, 27), name + " discounted quote");
            var snapshot = WorldSave.Encode(before);
            WorldState after;
            try { after = WorldImprovements.Train(before, before.Revision, student.Id, rules).State; }
            catch (RuleViolation e) when (expected == null && e.Code == "training.resources")
            {
                check(snapshot.SequenceEqual(WorldSave.Encode(before)), name + " rejected without partial debit");
                return;
            }
            if (expected == null) throw new InvalidOperationException(name + " accepted insufficient food");
            bool PaidOnce(WorldState state)
            {
                var f = state.Factions.Single(f => f.Id == student.Owner);
                return f.Resources == new Resources(10, 7, total - 27) && f.FoodMirror == total
                    && state.Cells.Select(c => c.StoredFood).SequenceEqual(expected) && state.Units.Single().Rations == 50;
            }
            check(PaidOnce(after), name + " debits national resources only");
            check(PaidOnce(RegionalFood.ReconcileChanges(before, after)), name + " session commit does not charge again");
            check(snapshot.SequenceEqual(WorldSave.Encode(before)), name + " leaves the previous state intact");
        }
        Case("unconnected deposits are untouched", [23, 18, 99, 33], [23, 18, 99, 33]);
        Case("exact discounted funds", [9, 10, 99, 8], [9, 10, 99, 8]);
        Case("one food short", [7, 9, 99, 10], null);
    }

    public static int Run()
    {
        int checks = 0;
        void Check(bool yes,string detail) { if (!yes) throw new InvalidOperationException("Regional supply: "+detail); checks++; }
        RegionalTraining(Check);
        var baseWorld = WorldChecks.Example();
        var army = baseWorld.Units[1] with { Cell = 2, Support = new() { FoodConsumption = 3 }, RemainingMovement = 6 };
        var cells = Enumerable.Range(0,12).Select(i => new CellState { Owner = i is >= 3 and <= 5 ? "loser" : "winner",
            BuildingKind = i is 0 or 4 or 8 ? "city" : null, BuildingLevel = i is 0 or 4 or 8 ? 1 : 0,
            Terrain = new() { Sea = i == 11 } }).ToArray();
        var w = baseWorld with { Width=12,Height=1,Cells=cells,Units=[army],Round=2,
            Factions=baseWorld.Factions.Select(f => f with { Resources=new(1000,1000,30),
                Capital = new(f.Id=="winner" ? 0 : 4), Recruitment = new Dictionary<string,RecruitmentGrant> {
                    ["ew4.card.37"]=new(),["big"]=new(),["inf"]=new() } }).ToArray() };
        w = w with { Jurisdictions=TerritorialJurisdictions.FromAssignments(w,[0,0,0,4,4,4,8,8,8,8,8,-1]) };
        w = RegionalFood.Initialize(w);
        var opening = w;
        // Exercise depleted enclaves below with 30 food in the capital and no offshore stores.
        w = RegionalFood.Reconcile(w with { Cells=w.Cells.Select((c,i)=>i is 0 or 8
            ? c with { StoredFood=i==0?30:0 } : i==4 ? c with { StoredFood=30 } : c).ToArray() });
        var f = w.Factions.Single(x => x.Id=="winner");
        var turn = new WorldTurnRules { Buildings=[new("city",1,new(0,0,0)),new("industry",1,new(0,0,0)),new("stable",1,new(0,0,0)),new("port",1,new(0,0,0)),new("farmland",1,new(0,0,0))] };
        WorldState Tick(WorldState world) => RegionalFood.Settle(world,world.Factions.Single(x=>x.Id=="winner"),turn);
        UnitState Unit(WorldState world,string id="unit.2") => world.Units.Single(u=>u.Id==id);
        long Cash(WorldState world) => world.Factions.Single(x=>x.Id=="winner").Resources.Food;
        long Local(WorldState world) => world.Cells.Where(c=>c.Owner=="winner").Sum(c=>c.StoredFood);
        Check(Unit(opening).Rations==15 && Cash(opening)==30 && Local(opening)==0
            && ReferenceEquals(RegionalFood.Initialize(opening),opening),"independent opening treasury");
        var patient = Unit(opening) with { Combatant = army.Combatant with { Health = 40 }, HungerPenalty = 0,
            CommanderId = "titled", Support = army.Support with { TitleHealing = 2 } };
        Check(WorldTurns.RecoveringUnits(opening with { Units = [patient] }, turn).Contains(patient.Id)
            && !WorldTurns.RecoveringUnits(opening with { Units = [patient with { HungerPenalty = 1 }] }, turn).Contains(patient.Id),
            "individual shortage suppresses recovery even with national food and title healing");
        var legacyOpening=opening with { ExtensionState=new Dictionary<string,long>(),
            Units=[Unit(opening) with { Rations=4 }],
            Cells=opening.Cells.Select((c,i)=>c with { StoredFood=i==0?12:i==8?8:0 }).ToArray(),
            Factions=opening.Factions.Select(p=>p.Id=="winner" ? p with { FoodMirror=20,Resources=p.Resources with { Food=20 } } : p).ToArray() };
        WorldState Reload(WorldState saved) => RegionalFood.Initialize(WorldSave.Decode(WorldSave.Encode(saved),saved.ContentRevision),opening);
        var firstLoad=Reload(legacyOpening);
        Check(firstLoad.FoodRelayRules && Cash(firstLoad)==3 && Buyer(firstLoad).FoodMirror==0
            && firstLoad.Cells[0].StoredFood==10 && firstLoad.Cells[8].StoredFood==7 && Unit(firstLoad).Rations==4,
            "old saves transfer 20% per depot without changing packs or aggregate stocks");
        var secondLoad=Reload(firstLoad);
        Check(Cash(secondLoad)==3 && Unit(secondLoad).Rations==4 && Local(secondLoad)==17
            && secondLoad.Cells.Select(c=>c.StoredFood).SequenceEqual(firstLoad.Cells.Select(c=>c.StoredFood)),
            "reloading never repeats the migration");
        var emergency=Tick(opening);
        Check(Cash(emergency)==27 && Unit(emergency).Rations==15 && RegionalFood.DistrictTotals(emergency,"winner",0).Relief==3,
            "only the current meal uses national funds before carried stores");
        var emptyPack=Tick(opening with { Units=[Unit(opening) with { Rations=0 }] });
        Check(Cash(emptyPack)==27 && Unit(emptyPack).Rations==0 && Unit(emptyPack).HungryTurns==0,"no emergency backpack refills");
        var partialMeal=Tick(opening with { Cells=opening.Cells.Select((c,i)=>i==0?c with {StoredFood=2}:c).ToArray() });
        Check(Cash(partialMeal)==29 && Local(partialMeal)==0,"all local food is used before relief");
        var captured=Tick(opening with { Cells=opening.Cells.Select((c,i)=>i==0?c with {Owner="loser"}:c).ToArray() });
        Check(Cash(captured)==30 && Unit(captured).Rations==12,"captured capital suspends relief");
        var producing=w with { Cells=w.Cells.Select((c,i)=>i is 0 or 8?c with {IncomeOverride=new(0,0,13)}:c).ToArray() };
        var harvest=Tick(producing);
        Check(Cash(harvest)==32 && harvest.Cells[0].StoredFood==38 && harvest.Cells[8].StoredFood==13
            && RegionalFood.DistrictTotals(harvest,"winner",0)==(13,3,2,8,0),"only newly earned connected surplus pays 20 percent");
        var relayCrop=Tick(w with { Cells=w.Cells.Select((c,i)=>i==4?c with {Owner="winner"}:
            i==8?c with {IncomeOverride=new(0,0,10)}:c).ToArray() });
        Check(Cash(relayCrop)==31 && relayCrop.Cells[0].StoredFood==30 && relayCrop.Cells[8].StoredFood==6,
            "current network meals precede levies on fresh food, regardless of depot order");
        var reconnected=Tick(harvest with { Cells=harvest.Cells.Select((c,i)=>c with {Owner="winner",IncomeOverride=null}).ToArray() });
        Check(Cash(reconnected)==32 && Local(reconnected)==78,"rejoining a district does not levy its previous harvest");
        Check(SupplyNetwork.For(w,"winner").Mainland(1) && !SupplyNetwork.For(w,"winner").Mainland(7),"enclave and headquarters");
        var isolated = w with { Units=[Unit(w) with { Cell=7 }] };
        for (int i=1;i<=8;i++)
        {
            isolated=Tick(isolated);
            Check(Unit(isolated).Rations==Math.Max(0,15-i*3) && Unit(isolated).HungerPenalty==Math.Clamp(i-5,0,3)
                && Cash(isolated)==30,"hungry enclave "+i);
        }
        var joined = isolated with { Cells=isolated.Cells.Select((c,i)=>i==4?c with { Owner="winner" }:c).ToArray() };
        joined=Tick(joined);
        // Includes the captured district's physical stock.
        Check(Unit(joined).Rations==3 && Unit(joined).HungerPenalty==0 && Local(joined)==54,"reconnected homeland pays meal and adds one day");
        var localFarm=w with { Cells=w.Cells.Select((c,i)=>i==8?c with { IncomeOverride=new(0,0,8) }:c).ToArray(),
            Units=[Unit(w) with { Cell=7 }] };
        localFarm=Tick(localFarm);
        Check(Local(localFarm)==35 && localFarm.Cells[0].StoredFood==30 && localFarm.Cells[8].StoredFood==5 && Unit(localFarm).Rations==15,"enclave produces, feeds and stores locally");
        var bridge=localFarm with { Cells=localFarm.Cells.Select((c,i)=>i==4?c with { Owner="winner" }:c).ToArray() };
        bridge=RegionalFood.ReconcileChanges(localFarm,bridge);
        Check(Local(bridge)==65,"district pools join once");
        var split=bridge with { Cells=bridge.Cells.Select((c,i)=>i==4?c with { Owner="loser" }:c).ToArray() };
        split=RegionalFood.ReconcileChanges(bridge,split);
        Check(Local(split)==35 && split.Cells[8].StoredFood==5 && split.Cells[4].StoredFood==30,"losing a district removes only its stock from the total");
        var payment = split with { Factions = split.Factions.Select(p => p.Id == "winner"
            ? p with { Resources=p.Resources with { Food=3 } } : p).ToArray() };
        var paidAcross = RegionalFood.ReconcileChanges(split,payment);
        Check(Cash(paidAcross)==3 && paidAcross.Cells[0].StoredFood==30 && paidAcross.Cells[8].StoredFood==5,
            "ordinary payments leave depots intact");
        var lost=w with { Cells=w.Cells.Select((c,i)=>i==0?c with { Owner="loser" }:c).ToArray(),
            Factions=w.Factions.Select(f=>f.Id=="winner"?f with { IncomeBonus=new(0,0,12) }:f).ToArray(),
            Units=[Unit(w) with { Cell=7 }] };
        lost=Tick(RegionalFood.ReconcileChanges(w,lost));
        Check(Local(lost)==9 && lost.Cells[8].StoredFood==9,"surviving stock remains visible after the capital falls");
        var item = army with { Combatant=army.Combatant with { AttributeModifiers=new(FoodExempt:true) } };
        Check(RegionalFood.BaseNeed(item)==0,"equipment exemption");
        var officer = army with { Cell=7,CommanderId="officer",Combatant=army.Combatant with { Skills=[Ew4Combat.Skill(22)] },
            Support=army.Support with { Logistics=true } };
        var staff = RegionalFood.Initialize(baseWorld with { Width=12,Height=1,Round=2,Cells=cells,Factions=w.Factions.Select(f=>f with { OpeningFoodBudget=null, Resources=f.Resources with { Food=0 } }).ToArray(),Jurisdictions=w.Jurisdictions,Units=[officer] });
        Check(Unit(staff).Rations==21 && RegionalFood.BaseNeed(Unit(staff))==3,"trained general still consumes food");
        for(int i=1;i<=10;i++) { staff=Tick(staff); Check(Unit(staff).HungerPenalty==(i<=7?0:1),"logistics hunger "+i); }
        var recruit = new RecruitmentOffer { Id="inf",Template=army.Combatant,Support=army.Support };
        var poor = w with { Cells=w.Cells.Select((c,i)=>i==8?c with { StoredFood=5 }:c).ToArray() };
        var recruited = WorldActions.Recruit(poor,poor.Revision,8,"raised",recruit).State;
        Check(Unit(recruited,"raised").Rations==5 && recruited.Cells[8].StoredFood==0 && Cash(recruited)==30,"recruit charges enclave only");
        var reloadedRecruit=WorldSave.Decode(WorldSave.Encode(recruited),recruited.ContentRevision);
        Check(Unit(reloadedRecruit,"raised").RecruitedRound==poor.Round && Unit(reloadedRecruit).RecruitedRound==null,
            "real recruit keeps its original recruitment round on reload while an opening unit has no recruitment stamp");
        var small=new RecruitmentOffer { Id="ew4.card.37",Template=army.Combatant with { Profile=army.Combatant.Profile with { Category="fort" } },
            Building=BuildingRequirement.Forbidden };
        var large=small with { Id="big" };
        Check(WorldActions.CanRecruit(w,3,small) && !WorldActions.CanRecruit(w,6,small) && !WorldActions.CanRecruit(w,3,large)
            && !WorldActions.CanRecruit(w,7,large) && WorldActions.CanRecruit(w,1,large),"fort site rules");
        var trench=new InstallationBuildRules { Kind="trench",Purchase=new() { AllowSea=false,Cost=new(40,10,0) } };
        var foreign=w with { Units=[Unit(w) with { Cell=3 }] };
        var works=WorldSupportActions.BuildInstallation(foreign,foreign.Revision,army.Id,trench).State;
        Check(WorldSupportActions.CanBuildInstallation(foreign,army.Id,trench) && works.Cells[3].InstallationKind=="trench"
            && works.Cells[3].Owner=="loser","foreign works quote and execution");
        var ship = w with { Units=[Unit(w) with { Cell=10,Transport=true,Rations=9 }] };
        var sailing=WorldActions.Move(ship,ship.Revision,army.Id,11,new() { SpendAllMovement=false }).State;
        Check(Unit(sailing).Rations==9 && Cash(sailing)==30,"empty enclave cannot draw from capital on embarkation");
        var history=new MovementHistory(); history.Record(ship,sailing,army.Id,[10,11]);
        var undone=history.Undo(sailing,army.Id).Change.State;
        Check(Unit(undone).Rations==9 && Cash(undone)==30 && undone.Cells[0].StoredFood==30,"boarding undo conserves stores");
        sailing=Tick(sailing);
        sailing=sailing with { Units=[Unit(sailing) with { RemainingMovement=6 }] };
        Check(Unit(sailing).Rations==6 && Cash(sailing)==30,"onboard meal charged once");
        var landed=WorldActions.Move(sailing,sailing.Revision,army.Id,10,new() { SpendAllMovement=false }).State;
        Check(Unit(landed).Rations==6 && Cash(landed)==30,"landing retains actual cargo");
        var landingHistory=new MovementHistory();
        landingHistory.Record(sailing,landed,army.Id,[11,10]);
        var reloadedLanding=WorldSave.Decode(WorldSave.Encode(landed),landed.ContentRevision);
        Check(Unit(reloadedLanding).Landing is { Beach:10 } record && record.Round==sailing.Round &&
            Unit(landingHistory.Undo(reloadedLanding,army.Id).Change.State).Landing==null,
            "normal movement, reload and undo preserve the actual landing date");
        var later=sailing with { Units=[Unit(sailing) with { Rations=1 }] };
        var partial=WorldActions.Move(later,later.Revision,army.Id,10,new() { SpendAllMovement=false }).State;
        Check(Unit(partial).Rations==1 && Cash(partial)==30,"landing never draws from capital");
        var navy=Unit(w) with { Id="navy",Cell=11,Combatant=army.Combatant with { Profile=army.Combatant.Profile with { Category="naval" } },HungerPenalty=null,Rations=0 };
        var legacyFleet=w with {PersistedSupplyStores=false,Units=[navy with { NavalReserveDays=4.5m }]};
        var storedFleet=RegionalFood.Initialize(WorldSave.Decode(WorldSave.Encode(legacyFleet),legacyFleet.ContentRevision),opening);
        Check(Unit(storedFleet,"navy").Rations==13 && Unit(storedFleet,"navy").NavalReserveDays==null
            && ReferenceEquals(RegionalFood.Initialize(storedFleet,opening),storedFleet),"old fractional naval reserves migrate once without free food");
        var defaultFleet=RegionalFood.Initialize(legacyFleet with { Units=[navy] },opening);
        Check(Unit(defaultFleet,"navy").Rations==60 && Cash(defaultFleet)==Cash(legacyFleet),"implicit old naval reserve retains twenty days");
        var naval=Tick(storedFleet);
        Check(Cash(naval)==Cash(storedFleet) && Unit(naval,"navy").Rations==10,"offshore ships eat from their own hold");
        var districtStaff=officer with { Cell=2, Combatant=officer.Combatant with {
            Skills=[Ew4Combat.Skill(22),Ew4Combat.Skill(24),Ew4Combat.Skill(30)] },Support=officer.Support with { IncomeMultiplier=1.8f } };
        var district=w with { Units=[districtStaff],Cells=w.Cells.Select((c,i)=>i is 0 or 8 ? c with { IncomeOverride=new(100,100,100) }:c).ToArray() };
        var network=SupplyNetwork.For(district,"winner");
        Check(network.Income(0,turn)==new Resources(180,180,207) && network.Income(8,turn)==new Resources(100,100,100),"district production only");
        Check(network.Architect(0,false) && !network.Architect(8,false) && network.Architect(3,true),"district supervision and adjacent construction");
        var relocated=district with { Units=[districtStaff with { Cell=7 }] };
        Check(!SupplyNetwork.For(relocated,"winner").Architect(0,false) && SupplyNetwork.For(relocated,"winner").Architect(8,false),"fort healing follows general");
        var blocked=w with { Units=[Unit(w),baseWorld.Units[0] with { Cell=1 },baseWorld.Units[0] with { Id="block.east", Cell=6 }] };
        Check(!SupplyNetwork.For(blocked,"winner").Coverage().Contains(2) && SupplyNetwork.For(blocked,"winner").Obstruction(2)==1,"enemy cuts a one-hex corridor");
        var hungryArmy=Unit(w) with { Rations=0 }; var second=Unit(w) with { Id="second",Cell=1,Rations=3 };
        var scarce=w with { Units=[hungryArmy,second],Cells=w.Cells.Select((c,i)=>i==0?c with { StoredFood=9 }:c).ToArray(),
            Factions=w.Factions.Select(f=>f.Id=="winner"?f with { FoodMirror=9,Resources=f.Resources with { Food=9 } }:f).ToArray() };
        scarce=Tick(scarce);
        Check(Unit(scarce).Rations==3 && Unit(scarce,"second").Rations==3 && Local(scarce)==0,"all meals precede fair refill");
        var stored=WorldSave.Decode(WorldSave.Encode(landed),landed.ContentRevision);
        Check(stored.RegionalSupply && Unit(stored).Rations==6 && Cash(stored)==30,"save reload");
        WorldState Corridor(int length, int[] hubs,string[] kinds,int[] assignments,int field,long[] stocks)
        {
            var table=Enumerable.Range(0,length).Select(i => {
                int hub=Array.IndexOf(hubs,i);
                return new CellState { Owner="winner", BuildingKind=hub<0?null:kinds[hub], BuildingLevel=hub<0?0:1,
                    StoredFood=hub<0?0:stocks[hub], Terrain=new() { Sea=hub>=0 && kinds[hub]=="port" } };
            }).ToArray();
            const long total=0;
            var result=w with { Width=length,Height=1,Cells=table,Units=[Unit(w) with { Cell=field,Rations=0 }],
                Factions=w.Factions.Select(p=>p with { Capital=p.Id=="winner"?new(0):null,
                    FoodMirror=p.Id=="winner"?total:0,Resources=p.Resources with { Food=p.Id=="winner"?total:0 } }).ToArray() };
            return result with { Jurisdictions=TerritorialJurisdictions.FromAssignments(result,assignments) };
        }
        var line=Corridor(25,[0,9,18],["city","industry","stable"],
            Enumerable.Range(0,25).Select(i=>i<5?0:i<14?9:18).ToArray(),24,[18,0,0]);
        var relay=SupplyNetwork.For(line,"winner");
        var tail=relay.Routes(24).Single();
        var chain=relay.Trace(tail,0);
        Check(chain.Depots.SequenceEqual(new[]{0,9,18}) && chain.Path.SequenceEqual(Enumerable.Range(0,25).Reverse()),
            "two nine-step relay legs and a six-step delivery");
        var delivered=Tick(line);
        Check(Unit(delivered).Rations==3 && delivered.Cells[0].StoredFood==12 && Local(delivered)==12,"empty relays forward food in one settlement");
        var again=Tick(delivered);
        var third=Tick(again);
        Check(Unit(again).Rations==6 && Unit(third).Rations==9 && Local(third)==0,"three plentiful turns grow packs by exactly three daily rations");
        var front=RegionalFood.Reconcile(line with { Cells=line.Cells.Select((c,i)=>i==18?c with { StoredFood=6 }:c).ToArray() });
        var cut=front with { Units=[Unit(front),baseWorld.Units[0] with { Cell=13 }] };
        cut=RegionalFood.ReconcileChanges(front,cut);
        var cutNet=SupplyNetwork.For(cut,"winner");
        Check(Local(front)==24 && Local(cut)==24 && cut.Cells[18].StoredFood==6 && cutNet.Mainland(18)
            && cutNet.RegionOfStore(0)!=cutNet.RegionOfStore(18),"cutting the road isolates deliveries without hiding stocks or changing fort eligibility");
        var cutFirst=Tick(cut);
        var cutSecond=Tick(cutFirst);
        Check(Unit(cutFirst).Rations==3 && cutFirst.Cells[18].StoredFood==0 && Unit(cutSecond).Rations==0
            && cutSecond.Cells[0].StoredFood==18 && Local(cutSecond)==18,"the isolated unit exhausts local grain without drawing from the capital");
        var reopened=RegionalFood.ReconcileChanges(cut,cut with { Units=front.Units });
        Check(Local(reopened)==24 && Unit(Tick(Tick(reopened))).Rations==6,"clearing the road resumes deliveries without increasing the total");
        var separated=Corridor(16,[0,10],["city","stable"],Enumerable.Range(0,16).Select(i=>i<6?0:10).ToArray(),5,[2,4]);
        var distinct=SupplyNetwork.For(separated,"winner");
        Check(distinct.RegionOfStore(0)!=distinct.RegionOfStore(10) && distinct.Routes(5).Count()==2,"ten steps isolate stores but leave both deliveries open");
        var paid=Tick(separated);
        Check(Unit(paid).Rations==3 && paid.Cells[0].StoredFood==0 && paid.Cells[10].StoredFood==0 && Unit(paid).HungryTurns==0,"two independent stores pay one meal and one refill together");
        var partialPack=Tick(separated with { Units=[Unit(separated) with { Rations=14 }],Cells=separated.Cells.Select((c,i)=>i==0?c with {StoredFood=9}:c).ToArray() });
        Check(Unit(partialPack).Rations==15 && partialPack.Cells.Sum(c=>c.StoredFood)==9,"two suppliers stop at pack cap");
        var farmGap=Corridor(19,[0,18],["city","stable"],Enumerable.Range(0,19).Select(i=>i<10?0:18).ToArray(),18,[30,0]);
        farmGap=farmGap with { Cells=farmGap.Cells.Select((c,i)=>i==9?c with { BuildingKind="farmland",BuildingLevel=1 }:c).ToArray() };
        Check(Unit(Tick(farmGap)).HungryTurns==1,"farmland cannot bridge two nine-step legs");
        var port=Corridor(11,[0,9],["city","port"],Enumerable.Range(0,11).Select(i=>i==9?-1:0).ToArray(),10,[9,0]);
        Check(Unit(Tick(port)).Rations==3 && SupplyNetwork.For(port,"winner").StoreAt(9)==9,"coastal port relays separate land routes");
        var largeDistrict=Corridor(11,[0],["city"],new int[11],9,[30]);
        Check(SupplyNetwork.For(largeDistrict,"winner").Coverage().Contains(9) && !SupplyNetwork.For(largeDistrict,"winner").Coverage().Contains(10),"large district extends final leg to nine only");
        var starved=largeDistrict with { Units=[Unit(largeDistrict),baseWorld.Units[0] with { Cell=4 }] };
        Check(Unit(Tick(starved)).HungryTurns==1 && SupplyNetwork.For(starved,"winner").Obstruction(9)==4,"large district can still be cut");
        // In a compact district an enemy forces a seven-step trip around the other jurisdiction.
        var tiny=line with { Width=7,Height=2,Units=[Unit(line) with {Cell=6},baseWorld.Units[0] with {Cell=3}],
            Cells=Enumerable.Range(0,14).Select(i=>new CellState {Owner=i<7?"winner":"loser",
                BuildingKind=i==0||i==10?"city":null, BuildingLevel=i==0||i==10?1:0, Terrain=new() }).ToArray() };
        tiny=tiny with {Jurisdictions=TerritorialJurisdictions.FromAssignments(tiny,Enumerable.Range(0,14).Select(i=>i<7?0:10).ToArray())};
        var detour=SupplyNetwork.For(tiny,"winner");
        Check(!detour.Routes(6).Any() && detour.Routes(5).Single().Path.Any(i=>i>=7),"small district uses six-step actual road and permits foreign detour");
        var reserve=Unit(w) with { Rations=0 };
        for (int grade=0;grade<=5;grade++)
        {
            var veteran=reserve with { Veterancy=grade.ToString() };
            long days=5+(grade>=2?1:0)+(grade>=4?1:0);
            Check(RegionalFood.Capacity(veteran,3,false)==3*days && RegionalFood.Capacity(officer with {Veterancy=veteran.Veterancy},3,false)==3*(days+2)
                && RegionalFood.Capacity(veteran,3,true)==45,"stacked ration limits at grade "+grade);
            var combat=CombatContext.Resolve(w,veteran,"infantry",new());
            Check(combat.AttackBonus-veteran.Combatant.AttackBonus==(grade>=5?2:grade>=3?1:0),"attack bonus at grade "+grade);
        }
        var excess=w with { Units=[Unit(w) with { Veterancy="4",Rations=27 }] };
        var normalized=RegionalFood.ReconcileChanges(w,excess);
        Check(Unit(normalized).Rations==21 && Local(normalized)==36,"excess after commander removal returns to a reachable store");
        var multiBefore=w with { Units=[Unit(w),reserve with {Id="other",Cell=1,Rations=21,Veterancy="4"}] };
        var multiAfter=multiBefore with { Units=[Unit(w) with {Cell=3},multiBefore.Units[1] with {Rations=15}],
            Cells=multiBefore.Cells.Select((c,i)=>i==0?c with {StoredFood=c.StoredFood+6}:c).ToArray() };
        var undoHistory=new MovementHistory(); undoHistory.Record(multiBefore,multiAfter,Unit(w).Id,[2,3]);
        var restored=undoHistory.Undo(multiAfter).Change.State;
        Check(Unit(restored,"other").Rations==21 && Cash(restored)==30,"undo restores other units' returned stock without duplication");
        var upgrade=RegionalFood.ReconcileChanges(w,w with {Units=[Unit(w) with {Veterancy="4"}]});
        Check(Unit(upgrade).Rations==15 && Cash(upgrade)==30,"training does not create food");
        var stranded=starved with { Units=[Unit(starved) with { Rations=23 },starved.Units[1]],FoodRelayRules=false };
        var migrated=RegionalFood.Initialize(stranded);
        Check(Unit(migrated).Rations==15 && Cash(migrated)==0 && Local(migrated)==30 && migrated.FoodRelayRules
            && ReferenceEquals(RegionalFood.Initialize(migrated),migrated),"old save clamps isolated pack exactly once");
        Check(TurnEconomy.Morale(0,3,0,0,true,false,3)==-1 && TurnEconomy.Morale(-1,3,0,0,true,false,3)==-1
            && TurnEconomy.Morale(-2,3,0,0,true,false,3)==-2 && TurnEconomy.Morale(0,3,0,0,false,false,3)==-3,"logistics limits only hunger morale");
        var adjacent=Tick(isolated with { Units=[Unit(isolated) with {Cell=6},officer with {Id="staff",Cell=7}] });
        Check(Unit(adjacent).SuppliedAtTurnStart && Unit(adjacent).HungerPenalty<=1 && RegionalFood.Capacity(Unit(adjacent),3,false)==15,"aura protects nearby morale without adding carry capacity");
        var coast=WorldDiplomacy.Set(w,"winner","loser","neutral");
        coast=coast with { Units=[Unit(coast) with {Cell=10,Rations=6,Transport=true}],Cells=coast.Cells.Select((c,i)=>i==11
            ? c with {Owner="loser",BuildingKind="port",BuildingLevel=3,StoredFood=120} : i==8 ? c with {StoredFood=80} : c).ToArray(),
            Factions=coast.Factions.Select(f=>f with {Human=f.Id=="winner"}).ToArray() };
        WorldState Sign(WorldState world,int port) => TransitDiplomacy.Sign(world,world.Revision,"winner","loser",port).State;
        FactionState Buyer(WorldState world)=>world.Factions.Single(f=>f.Id=="winner");
        WorldState Strait(int lastWater = 7, long stock = 20, bool detour = false, bool islandCity = false)
        {
            const int width = 12;
            var tiles = Enumerable.Range(0, 2 * width).Select(i => new CellState {
                Owner = "winner", BuildingKind = i == 1 ? "port" : i == 0 || islandCity && i == 11 ? "city" : null,
                BuildingLevel = i <= 1 || islandCity && i == 11 ? 1 : 0, StoredFood = i == 0 ? stock : 0,
                Terrain = new() { Active = i < width || detour && i is 15 or 16, Sea = i >= 1 && i <= lastWater || i >= width }
            }).ToArray();
            var field = w with { Width = width, Height = 2, Cells = tiles, Units = [Unit(w) with { Cell = 9, Rations = 0 }],
                Factions = w.Factions.Select(f => f with { Capital = f.Id == "winner" ? new(0) : null,
                    Resources = f.Resources with { Food = 0 }, FoodMirror = 0 }).ToArray() };
            return field with { Jurisdictions = TerritorialJurisdictions.FromAssignments(field, tiles.Select((c,i) =>
                c.Terrain.Sea ? -1 : islandCity && i > lastWater ? 11 : 0).ToArray()) };
        }
        WorldState Block(WorldState field, int cell) => field with { Units = [Unit(field), baseWorld.Units[0] with { Cell = cell }] };
        var island = Strait();
        var seaNet = SupplyNetwork.For(island,"winner");
        var delivery = seaNet.Routes(9).Single();
        Check(delivery.Coastal && delivery.Source == 1 && delivery.Path.SequenceEqual(Enumerable.Range(1,9).Reverse())
            && seaNet.Trace(delivery,0).Path.SequenceEqual(Enumerable.Range(0,10).Reverse()),"six sea tiles followed by two land tiles trace to the actual funding city");
        Check(seaNet.Coverage().Contains(9) && !seaNet.Coverage().Contains(10) && !seaNet.Routes(7).Any()
            && !seaNet.Routes(9,includeCoastal:false).Any() && seaNet.LandingPort(8)<0,"coastal meals stop at the second land tile and never create an unloading road");
        var islandTick = Tick(island);
        Check(Unit(islandTick).Rations == 3 && islandTick.Cells[0].StoredFood == 14 && Unit(islandTick).HungryTurns == 0,
            "island without any building receives its meal and one day in the pack");
        Check(Unit(Tick(island with { Units = [Unit(island) with { Cell = 7, Transport = true, Rations = 3 }] })).Rations == 0,
            "transport on the sea leg eats from its pack");
        var boarding = Unit(island) with { Cell = 8, Transport = true, Rations = 6 };
        Check(RegionalFood.VoyageRations(island,boarding,[7]) == 6,"coastal field delivery does not load voyage cargo on an isolated beach");
        var longCrossing = Strait(lastWater:8);
        Check(SupplyNetwork.For(longCrossing,"winner").Routes(9).Any() && Unit(Tick(longCrossing)).HungryTurns == 0,"seven sea tiles are now in range");
        var rocks = island with { Cells = island.Cells.Select((c,i) => i == 5 ? c with { Terrain = c.Terrain with { Barrier = TerrainBarrier.Ocean } } : c).ToArray() };
        var edge = island with { Cells = island.Cells.Select((c,i) => i == 5 ? c with { Terrain = c.Terrain with { BlockedSeaEdges = 1 << 3 } } : c).ToArray() };
        Check(!SupplyNetwork.For(rocks,"winner").Routes(9).Any() && !SupplyNetwork.For(edge,"winner").Routes(9).Any(),
            "impassable water and the ship's blocked entry edge both close the route");
        var beachGuard = Block(island,8);
        Check(Unit(Tick(beachGuard)).HungryTurns == 1 && SupplyNetwork.For(beachGuard,"winner").Obstruction(9) == 8,"enemy on the landing beach blocks the inland delivery");
        var farDetour = Block(Strait(),4);
        var nearDetour = Block(Strait(detour:true),4);
        Check(!SupplyNetwork.For(farDetour,"winner").Routes(8).Any() && SupplyNetwork.For(farDetour,"winner").Obstruction(8) == 4,
            "enemy ship cuts the six-tile route without a detour");
        Check(SupplyNetwork.For(nearDetour,"winner").Routes(8).Single().Path.Contains(15)
            && SupplyNetwork.For(nearDetour,"winner").Obstruction(8) == null,"seven water tiles around the occupied strait still deliver");
        Check(new AiFoodBudget(island,Buyer(island),null,Unit(island)).Available(9) == 20
            && new AiFoodBudget(farDetour,Buyer(farDetour),null,Unit(farDetour)).Available(8) == 0,"AI sees funded island and closed strait like the settlement");
        var hopping = island with { Cells = island.Cells.Select((c,i) => i == 4 ? c with { Terrain = c.Terrain with { Sea = false } } : c).ToArray() };
        Check(!SupplyNetwork.For(hopping,"winner").Routes(8).Any(),"an intervening island never resets the sea leg");
        var peninsula = island with { Cells = island.Cells.Select((c,i) => i >= 12
            ? c with { Terrain = new() } : c).ToArray() };
        peninsula = Block(peninsula with { Jurisdictions = TerritorialJurisdictions.FromAssignments(peninsula,
            peninsula.Cells.Select(c=>c.Terrain.Sea?-1:0).ToArray()) },15);
        var coastalRoad = SupplyNetwork.For(peninsula,"winner");
        Check(!coastalRoad.Routes(9,includeCoastal:false).Any() && coastalRoad.Routes(9).Any(r=>r.Coastal)
            && Unit(Tick(peninsula)).Rations == 3,"sea delivery bypasses an occupied road on the same mainland");
        var mixed = Strait(stock:8,islandCity:true);
        mixed = mixed with { Cells = mixed.Cells.Select((c,i) => i == 11 ? c with { StoredFood = 2 } : c).ToArray() };
        var mixedNet = SupplyNetwork.For(mixed,"winner");
        var mixedTick = Tick(mixed);
        Check(mixedNet.Routes(9).Select(r=>r.Group).Distinct().Count() == 2 && mixedNet.RegionOfStore(1) != mixedNet.RegionOfStore(11)
            && mixedTick.Cells[11].StoredFood == 0 && mixedTick.Cells[0].StoredFood == 4 && Unit(mixedTick).Rations == 3,
            "land and sea funds combine for one meal and one refill without joining warehouses");
        var foreignPort = WorldDiplomacy.Set(Strait(stock:0),"winner","loser","neutral");
        foreignPort = foreignPort with { Cells = foreignPort.Cells.Select((c,i) => i == 1 ? c with { Owner = "loser", StoredFood = 100 } : c).ToArray(),
            Factions = foreignPort.Factions.Select(f => f.Id == "winner" ? f with { PortCargo = new Dictionary<int,long> { [1] = 9 } } : f).ToArray() };
        var treaty = Sign(foreignPort,1);
        var leasedTick = Tick(treaty);
        Check(Unit(Tick(foreignPort)).HungryTurns == 1 && Unit(Tick(Sign(foreignPort,-1))).HungryTurns == 1
            && Unit(leasedTick).Rations == 3 && Buyer(leasedTick).PortCargo[1] == 3 && leasedTick.Cells[1].StoredFood == 100,
            "only a port lease unlocks private cargo and host food stays with the host");
        long Money(WorldState world,string who)=>world.Factions.Single(f=>f.Id==who).Resources.Money;
        WorldState AiAllies(WorldState world) => WorldDiplomacy.Set(world with {
            Factions = world.Factions.Select(p => p with {Human=false}).ToArray()
        },"winner","loser","allied");
        var aiPort = AiAllies(foreignPort);
        var aiLease = TransitDiplomacy.AiPurchase(aiPort,turn);
        Check(aiLease != null && Buyer(aiLease.State).Transit.Single() == new TransitAgreement("loser",1,10)
            && Money(aiLease.State,"winner")==900 && Money(aiLease.State,"loser")==1100
            && aiLease.Notices.Single().Kind=="diplomacy.transit","AI rents just the allied port that can deliver its private stock");
        Check(TransitDiplomacy.AiPurchase(aiLease!.State,turn)==null && Buyer(aiLease.State).PortCargo[1]==9,
            "AI neither prepays duplicate terms nor uses any cargo when signing");
        var aiBridge = AiAllies(line with { Cells=line.Cells.Select((c,i)=>i==9 ? c with {Owner="loser"} : c).ToArray() });
        var aiLand = TransitDiplomacy.AiPurchase(aiBridge,turn);
        Check(aiLand!=null && Buyer(aiLand.State).Transit.Single()==new TransitAgreement("loser",-1,10)
            && Money(aiLand.State,"winner")==800 && Unit(Tick(aiLand.State)).Rations==3,"AI pays for a working allied land relay");
        Check(TransitDiplomacy.AiPurchase(AiAllies(line),turn)==null,"supplied troops need no contract");
        var ownDry = aiPort with { Factions=aiPort.Factions.Select(p=>p with {PortCargo=new Dictionary<int,long>()}).ToArray() };
        Check(TransitDiplomacy.AiPurchase(ownDry,turn)==null && ownDry.Cells[1].StoredFood==100,"AI never buys access to the host's stock");
        Check(TransitDiplomacy.AiPurchase(WorldDiplomacy.Set(aiPort,"winner","loser","neutral"),turn)==null
            && TransitDiplomacy.AiPurchase(WorldDiplomacy.Set(aiPort,"winner","loser","hostile"),turn)==null,
            "AI buys transit only from active allies");
        var poorBuyer = aiPort with { Factions=aiPort.Factions.Select(p=>p.Id=="winner" ? p with {
            Resources=p.Resources with {Money=150} } : p).ToArray() };
        Check(TransitDiplomacy.AiPurchase(poorBuyer,turn)==null && TransitDiplomacy.AiPurchase(foreignPort,turn)==null,
            "AI retains a cash reserve and never spends the human player's treasury");
        var aiAtSea=aiPort with { Units=[Unit(aiPort) with {Cell=5,Transport=true}] };
        Check(TransitDiplomacy.AiPurchase(aiAtSea,turn)==null,"a port lease cannot feed a transport on the open sea");
        var cutRelay=aiBridge with { Factions=aiBridge.Factions.Append(new FactionState { Id="third",Name="Blocker",Camp="c" }).ToArray(),
            Units=[Unit(aiBridge),baseWorld.Units[0] with {Owner="third",Cell=5}] };
        Check(TransitDiplomacy.AiPurchase(cutRelay,turn)==null,"enemy occupancy must not be ignored when pricing an allied corridor");
        var openedTurn=WorldTurns.Resume(aiBridge with { Phase=TurnPhase.StartFaction },aiBridge.Revision,turn);
        Check(Buyer(openedTurn.State).Transit.Single().Port==-1 && openedTurn.Notices.Any(n=>n.Kind=="diplomacy.transit"),
            "normal faction turn opens the supply agreement before the AI moves or recruits");
        // Approach a beach from open sea. The nearby allied port has never been leased.
        var incoming=AiAllies(coast with {
            Cells=coast.Cells.Select((c,i)=>c with {StoredFood=i==11 ? 120 : 0,Terrain=i==9 ? c.Terrain with {Sea=true} : c.Terrain}).ToArray(),
            Factions=coast.Factions.Select(p=>p with {Resources=p.Resources with {Food=0},FoodMirror=0,ReserveFood=0}).ToArray(),
            Units=[Unit(coast) with {Cell=9,VoyageDays=12,Rations=33,Transport=true}]
        });
        incoming=incoming with {Jurisdictions=TerritorialJurisdictions.FromAssignments(incoming,[0,0,0,4,4,4,8,8,8,-1,8,-1])};
        var moveRules=new WorldAiRules();
        WorldChange Land(WorldState field) => WorldAi.ExecuteMove(field,new(field.Revision,army.Id,10),moveRules,new());
        var beachLanding=Land(incoming);
        var beachState=beachLanding.State;
        Check(beachState.Revision==incoming.Revision+1 && Buyer(beachState).Transit.Single()==new TransitAgreement("loser",11,10)
            && beachLanding.Notices.Count(n=>n.Kind=="diplomacy.transit")==1 && Unit(beachState).Cell==10
            && Unit(beachState).Rations==15 && Buyer(beachState).PortCargo[11]==18 && Cash(beachState)==0
            && Money(beachState,"winner")==900 && Money(beachState,"loser")==1100 && beachState.Cells[11].StoredFood==120,
            "confirmed landing rents a fresh allied port and deposits only real surplus in one move");
        var beachMeal=Tick(beachState);
        Check(Buyer(beachMeal).PortCargo[11]==15 && Unit(beachMeal).Rations==15 && Cash(beachMeal)==0,
            "private port cargo can feed the landing unit but stays outside district totals");
        var strategic=WorldAi.ExecuteStrategic(incoming,new(incoming.Revision,army.Id,incoming.AiRandomState,incoming.AiRandomState,
            [new(new(incoming.Revision,army.Id,10,10,false),10)]),0,moveRules);
        Check(Buyer(strategic.State).PortCargo[11]==18 && Money(strategic.State,"winner")==900,"strategic move also reserves only its actual landing");
        var range=WorldActions.MovementRange(incoming,Unit(incoming),moveRules.Movement);
        var preview=WorldActions.ProjectMove(incoming,army.Id,10,moveRules.Movement,range).State;
        Check(Buyer(preview).Transit.Count==0 && Money(preview,"winner")==1000 && Buyer(incoming).Transit.Count==0
            && Buyer(WorldActions.Move(incoming,incoming.Revision,army.Id,10).State).Transit.Count==0,
            "ordinary move and speculative AI projection never sign a lease");
        var humanLanding=incoming with { Factions=incoming.Factions.Select(p=>p.Id=="winner"?p with {Human=true}:p).ToArray() };
        Check(Buyer(Land(humanLanding).State).Transit.Count==0,"player-controlled faction keeps its diplomacy manual during an automatic move");
        var alreadySigned=incoming with { Factions=incoming.Factions.Select(p=>p.Id=="winner" ? p with {TurnUses=Buyer(aiLand!.State).TurnUses}:p).ToArray() };
        var modestCargo=incoming with { Units=[Unit(incoming) with {Rations=18}] };
        Check(Buyer(Land(alreadySigned).State).Transit.Count==0 && Buyer(Land(modestCargo).State).Transit.Count==0,
            "landing respects the shared one-agreement limit and declines an uneconomical cargo");
        var existingPort=incoming with { Cells=incoming.Cells.Select((c,i)=>i==11 ? c with {Owner="winner",StoredFood=0} : c).ToArray() };
        Check(Buyer(Land(existingPort).State).Transit.Count==0 && Money(Land(existingPort).State,"winner")==1000,
            "an available unloading port needs no extra contract");
        var landOnly=Sign(coast,-1);
        Check(Money(landOnly,"winner")==800 && Money(landOnly,"loser")==1200 && Buyer(landOnly).Transit.Single().Turns==10
            && SupplyNetwork.For(landOnly,"winner").GuestSite(4) && !SupplyNetwork.For(landOnly,"winner").OpenPort(11),"land rights are one-way and exclude ports");
        var permitted=Sign(coast,11);
        Check(Money(permitted,"winner")==900 && !SupplyNetwork.For(permitted,"winner").GuestSite(4)
            && SupplyNetwork.For(permitted,"winner").OpenPort(11),"lease buys just one port");
        var boarded=WorldActions.Move(permitted,permitted.Revision,army.Id,11,new() {SpendAllMovement=false}).State;
        Check(boarded.Cells[11].Owner=="loser" && boarded.Cells[11].StoredFood==120 && Unit(boarded).VoyageDays==17
            && Unit(boarded).Rations==51 && boarded.Cells[8].StoredFood==35 && Local(boarded)==65,"leased port boards at 14+level without seizing host or drawing its food");
        var dock=Tick(boarded with {Units=[Unit(boarded) with {Rations=30,RemainingMovement=6}]});
        Check(Unit(dock).Rations==33 && dock.Cells[8].StoredFood==29 && Buyer(dock).Transit.Single().Turns==9,"docked meal plus one day refill");
        var forecast=RegionalFood.LandingPreview(dock,Unit(dock),[11,10]);
        var unloaded=WorldActions.Move(dock,dock.Revision,army.Id,10,new() {SpendAllMovement=false}).State;
        Check(forecast==new RegionalFood.LandingLoad(15,18,0,11) && Unit(unloaded).Rations==15 && Buyer(unloaded).PortCargo[11]==18
            && unloaded.Cells[11].StoredFood==120 && Local(unloaded)==59,"landing receipt leaves the buyer's district stocks separate from private and host cargo");
        var undoCargo=new MovementHistory();undoCargo.Record(dock,unloaded,army.Id,[11,10]);
        var undoLoad=undoCargo.Undo(unloaded).Change.State;
        Check(Unit(undoLoad).Rations==33 && Unit(undoLoad).VoyageDays==17 && Buyer(undoLoad).PortCargo.Count==0,"undo reverses landing cargo");
        var keep=WorldSave.Decode(WorldSave.Encode(unloaded),unloaded.ContentRevision);
        Check(Buyer(keep).PortCargo[11]==18 && Buyer(keep).Transit.Single().Turns==9,"contract and private balance survive reload");
        var renewed=Sign(keep,11);
        Check(Buyer(renewed).Transit.Single().Turns==19 && Money(renewed,"winner")==800,"renewal extends the existing term");
        var emptyField=keep with {Units=Array.Empty<UnitState>()};
        for(int tick=0;tick<9;tick++) emptyField=Tick(emptyField);
        Check(!SupplyNetwork.For(emptyField,"winner").OpenPort(11) && Buyer(emptyField).PortCargo[11]==18 && Buyer(emptyField).Transit.Count==0,"expires after buyer's tenth food settlement");
        var reacquired=Sign(emptyField,11);
        Check(SupplyNetwork.For(reacquired,"winner").OpenPort(11) && Buyer(reacquired).PortCargo[11]==18,"renewal reopens stored cargo");
        var hostile=WorldDiplomacy.Set(reacquired,"winner","loser","hostile");
        Check(Buyer(hostile).Transit.Count==0 && !SupplyNetwork.For(WorldDiplomacy.Set(hostile,"winner","loser","neutral"),"winner").OpenPort(11),"hostilities permanently end the lease");
        var noPort=coast with {Units=[Unit(coast) with {Cell=11,Rations=45,VoyageDays=15}]};
        var waste=RegionalFood.LandingPreview(noPort,Unit(noPort),[11,10]);
        Check(waste==new RegionalFood.LandingLoad(15,0,30,-1),"unleased port cannot accept surplus");
        var beach=coast with {Cells=coast.Cells.Select((c,i)=>i==11?c with {BuildingKind=null,StoredFood=0}:c).ToArray()};
        var plain=WorldActions.Move(beach,beach.Revision,army.Id,11,new() {SpendAllMovement=false}).State;
        Check(Unit(plain).Rations==45 && Unit(plain).VoyageDays==15 && plain.Cells[8].StoredFood==41,"supplied ordinary beach loads fifteen days");
        var afloat=Tick(plain);
        Check(Unit(afloat).Rations==42 && afloat.Cells[8].StoredFood==41,"nearby friendly depot cannot feed an open sea tile");
        var cutoff=permitted with {Cells=permitted.Cells.Select((c,i)=>i==8?c with {StoredFood=0}:c).ToArray()};
        var under=WorldActions.Move(cutoff,cutoff.Revision,army.Id,11,new() {SpendAllMovement=false}).State;
        Check(Unit(under).Rations==6 && under.Cells[11].StoredFood==120,"cannot load from the host's full warehouse");
        var fed=WorldActions.Move(keep with {Units=[Unit(keep) with {RemainingMovement=6}]},keep.Revision,army.Id,11,new() {SpendAllMovement=false}).State;
        Check(Unit(fed).Rations==51 && Buyer(fed).PortCargo.GetValueOrDefault(11)+fed.Cells[8].StoredFood==11 && fed.Cells[11].StoredFood==120,"re-embark consumes only buyer-owned stores");
        var limits=Corridor(11,[0,9],["city","port"],Enumerable.Range(0,11).Select(i=>i==9?-1:0).ToArray(),3,[30,0]);
        var limitNet=SupplyNetwork.For(limits,"winner");
        Check(limitNet.LandingPort(3)==9 && limitNet.LandingPort(2)<0,"unload is limited to six actual land steps even in a large district");
        var wall=limits with {Units=[Unit(limits),baseWorld.Units[0] with {Cell=6}]};
        Check(SupplyNetwork.For(wall,"winner").LandingPort(3)<0,"hostile occupation cuts the unloading road");
        var last=keep with {Units=[Unit(keep) with {Cell=11,Rations=0}],Cells=keep.Cells.Select((c,i)=>i==8?c with {StoredFood=0}:c).ToArray(),
            Factions=keep.Factions.Select(f=>f.Id=="winner"?f with {Transit=[new("loser",11,1)]}:f).ToArray()};
        var tenth=Tick(last); var eleventh=Tick(tenth);
        Check(Unit(tenth).Rations==3 && Buyer(tenth).PortCargo[11]==12 && Unit(eleventh).Rations==0
            && Buyer(eleventh).PortCargo[11]==12 && eleventh.Cells[11].StoredFood==120,"final paid meal and refill precede expiry; frozen cargo cannot be consumed");
        var failed=coast with {Factions=coast.Factions.Select(f=>f.Id=="winner"?f with {Resources=f.Resources with {Money=99}}:f).ToArray()};
        bool refused=false;
        try { Sign(failed,11); } catch(RuleViolation) { refused=true; }
        Check(refused && Buyer(failed).Transit.Count==0 && Money(failed,"loser")==1000,"no charge or permission on insufficient funds");
        var centers = Enumerable.Range(0,34).ToArray();
        var dense = Corridor(centers.Length, centers, centers.Select(_ => "city").ToArray(), centers, 0, new long[centers.Length]);
        foreach (var sample in new[]{line, cut, separated, island, port, treaty, wall, dense})
        {
            using var simulation = new WorldExecutionContext(observeAllCountries: true);
            var frozen = sample with { Cells = FrozenWorldCells.Copy(sample.Cells) };
            foreach (var faction in frozen.Factions)
            {
                var graph = SupplyNetwork.For(frozen, faction.Id);
                var groups = Enumerable.Range(0, frozen.Cells.Count).Select(graph.RegionOfStore).ToArray();
                graph.Coverage();
                Check(groups.SequenceEqual(Enumerable.Range(0, frozen.Cells.Count).Select(graph.RegionOfStore)),
                    "simulation warehouse groups match full delivery paths");
            }
        }
        var displaced = line with { Factions = line.Factions.Select(p => p with
            { Capital = p.Id == "winner" ? new(1) : null, ReserveFood = 7 }).ToArray() };
        var lostCapital = displaced with { Cells = displaced.Cells.Select((c,i) => i == 1 ? c with { Owner="loser" } : c).ToArray() };
        foreach (var sample in new[] { line, cut, separated, peninsula, mixed, landOnly, permitted, keep, displaced, lostCapital })
        {
            using var simulation = new WorldExecutionContext(observeAllCountries: true);
            var frozen = sample with { Cells = FrozenWorldCells.Copy(sample.Cells) };
            var prior = sample with { Cells = sample.Cells.Select((c,i) =>
                i == 0 ? c with { BuildingConstructionTurns=c.BuildingConstructionTurns+1 } : c).ToArray() };
            var actual = RegionalFood.ReconcileChanges(prior,frozen);
            var expected = RegionalFood.Reconcile(frozen);
            Check(actual.Cells.SequenceEqual(expected.Cells) && actual.Factions.Zip(expected.Factions,
                (a,b) => a.Resources == b.Resources && a.FoodMirror == b.FoodMirror && a.ReserveFood == b.ReserveFood
                && a.PortCargo.OrderBy(p=>p.Key).SequenceEqual(b.PortCargo.OrderBy(p=>p.Key))).All(match=>match),
                "refreshing the global stock total agrees with a full ledger");
        }
        return checks + OpeningFoodChecks.Run();
    }
}
