using Ew4.Core;
using Ew4.Persistence;

internal static class AiRegionalFoodChecks
{
    internal static int Run()
    {
        int count = 0;
        void Check(bool value,string message)
        {
            if (!value) throw new InvalidOperationException("Regional AI: "+message);
            count++;
        }
        var basis=WorldChecks.Example();
        var actor=basis.Units[1] with { Cell=10,RemainingMovement=6,Support=new() { FoodConsumption=2 },
            Combatant=basis.Units[1].Combatant with { Profile=basis.Units[1].Combatant.Profile with { Category="cavalry",Grade="0" } } };
        var foe=basis.Units[0] with { Cell=19,Combatant=actor.Combatant };
        var ai=new WorldAiRules { ExperienceLevels=new Dictionary<string,int> { ["0"]=0 },
            Tactics=new() { Grades=new Dictionary<string,float> { ["0"]=1 },
                Buildings=new Dictionary<string,AiBuildingValue> { ["city"]=new(100,0),["port"]=new(80,0) } } };
        var cells=Enumerable.Range(0,20).Select(i=>new CellState { Owner=i>10?foe.Owner:actor.Owner,
            BuildingKind=i is 0 or 18?"city":null,BuildingLevel=i is 0 or 18?1:0 }).ToArray();
        var w=basis with { Width=20,Height=1,Round=2,Units=[actor,foe],Cells=cells,
            Factions=basis.Factions.Select(f=>f with { Capital=f.Id==actor.Owner?new(0):null,
                Survival=new(true,true,[]), Resources=new(100,100,f.Id==actor.Owner?30:0),
                Recruitment=new Dictionary<string,RecruitmentGrant> { ["line"]=new() } }).ToArray() };
        w=RegionalFood.Initialize(w with {Jurisdictions=TerritorialJurisdictions.FromAssignments(w,
            Enumerable.Range(0,20).Select(i=>i<15?0:18).ToArray())});
        int Destination(WorldAiCommand action) => action switch { AiMoveCommand m => m.Destination,
            AiStrategicCommand s => s.Destination, _ => actor.Cell };
        WorldAiCommand Choose(WorldState state)
        {
            var plan=WorldAi.PlanUnit(state,actor.Id,ai);
            return plan.Candidates[AiPlanning.Best(plan.Candidates)].Action;
        }
        WorldState Pack(WorldState world,long amount) => world with { Units=world.Units.Select(u=>u.Id==actor.Id?u with {Rations=amount}:u).ToArray() };
        var full=Pack(w,10);
        Check(Destination(Choose(full))>10,"stocked cavalry continues an offensive beyond the delivery perimeter");
        var poor=Pack(w,0);
        var saved=WorldSave.Encode(poor);
        var retreat=Choose(poor);
        Check(Destination(retreat)<=9,"empty pack overrides forward capture and returns to supply");
        Check(WorldSave.Encode(poor).SequenceEqual(saved) && Choose(WorldSave.Decode(saved,w.ContentRevision))==retreat,
            "planning neither spends food nor changes RNG and reloading produces the same order");
        var cut=poor with {Units=[poor.Units[0] with {Cell=9},foe with {Cell=7}]};
        Check(Choose(cut) is AiMoveCommand {TargetId:"unit.1",Destination:8},"side step and attack the unit blocking the depot");
        var adjacent=cut with {Units=[cut.Units[0] with {Cell=8,RemainingMovement=0},cut.Units[1]]};
        Check(Choose(adjacent) is AiStrikeCommand {TargetId:"unit.1"},"stationary unit can attack the supply blocker");
        var offer=new RecruitmentOffer { Id="line",Template=actor.Combatant,Support=actor.Support,BuildingKinds=["city"] };
        WorldState Stock(WorldState world,long stock) => world with {
            Cells=world.Cells.Select((c,i)=>i==0?c with {StoredFood=stock}:c).ToArray(),
            Factions=world.Factions.Select(f=>f.Id==actor.Owner?f with {Resources=f.Resources with {Food=stock},FoodMirror=stock}:f).ToArray() };
        var fed=Stock(poor with {Units=[actor with {Cell=1}, actor with {Cell=2,Id="other"}]},4);
        var faction=fed.Factions.First(f=>f.Id==actor.Owner);
        var budget=new AiFoodBudget(fed,faction,null,actor);
        Check(budget.Available(1)==2 && budget.Available(2)==2,"other army's meal is reserved once across overlapping routes");
        var production=new WorldProductionRules { Offers=new Dictionary<string,RecruitmentOffer>{{offer.Id,offer}},
            Groups=[new("army",[offer.Id])],Tasks=[new("recruit",1)],
            Recruit=new() {Economy=[new(long.MinValue,1,1)],TierAdmissionChance=[100],Pressure=[new(0,0)],LowValueSkipChance=0} };
        var turns=new WorldTurnRules {Buildings=[new("city",1,new(0,0,0)),new("port",1,new(0,0,0))]};
        Check(WorldAi.PlanProduction(fed,ai,production,turns).Command==null,"garrison reserves prevent spending the final two meals on recruits");
        Check(WorldAi.PlanProduction(Stock(fed,24),ai,production,turns).Command is AiRecruitCommand {Cell:0},
            "funded recruiting site resumes normal recruitment");
        var frontier=Stock(fed,24) with {Units=[actor with {Cell=1},foe with {Cell=2}]};
        int RecruitmentWindows(WorldState city) => Enumerable.Range(1,4).Count(round =>
            WorldAi.PlanProduction(city with {Round=round},ai,production,turns).Command is AiRecruitCommand {Cell:0});
        Check(RecruitmentWindows(frontier)==3,"a threatened city can raise its garrison in three of four rounds");
        Check(RecruitmentWindows(frontier with {Units=[actor with {Cell=1},foe with {Cell=3}]})==4,
            "a city beyond immediate enemy reach retains all four recruitment windows");
        var offshore=Stock(fed,0) with {Cells=Stock(fed,0).Cells.Select((c,i)=>i==18?c with {Owner=actor.Owner,StoredFood=24}:c).ToArray()};
        Check(WorldAi.PlanProduction(offshore,ai,production,turns).Command is AiRecruitCommand {Cell:18},
            "isolated funded district recruits even with an empty mainland");
        var ship=offer with {Template=actor.Combatant with {Profile=actor.Combatant.Profile with {Category="naval"}}};
        Check(!new AiFoodBudget(offshore,offshore.Factions[1],turns).CanRecruit(offshore,offshore.Factions[1],ship,18,0,false),
            "remote stocks cannot finance an additional warship");
        var seas=Stock(w,30) with {Cells=Stock(w,30).Cells.Select((c,i)=>c with {Terrain=c.Terrain with {Sea=i==2}}).ToArray(),
            Units=[actor with {Cell=2,Transport=true,Rations=0},foe]};
        Check(Destination(Choose(seas))==1,"hungry transport chooses the beach with an actual meal");
        var dock=seas with {Cells=seas.Cells.Select((c,i)=>i==1?c with {BuildingKind="port",BuildingLevel=1,Terrain=c.Terrain with {Sea=true}}:c).ToArray()};
        var dockOnly=dock with {Cells=dock.Cells.Select((c,i)=>i==3?c with {Terrain=c.Terrain with {Active=false}}:c).ToArray()};
        Check(Destination(Choose(dockOnly))==1 && new AiFoodBudget(dockOnly,dockOnly.Factions[1],null,actor).Available(2)==0,
            "hungry transport docks on the port tile and receives nothing in adjacent open water");
        int landing=Destination(Choose(dock));
        var beachBudget=new AiFoodBudget(dock,dock.Factions[1],null,actor);
        Check(!dock.Cells[landing].Terrain.Sea && landing>=3 && beachBudget.Available(landing)>0 && beachBudget.Available(2)==0,
            "transport lands on a beach supplied by the port across open water");
        var dry=Stock(dock,0);
        Check(new AiFoodBudget(dry,dry.Factions[1],null).Available(1)==0,"unfunded port is no refuge");
        Check(AiSupplyRoute.For(seas,seas.Units[0] with {Combatant=ship.Template!},ai)==null,"warship bypasses carried-ration movement logic");
        var commanderTarget=poor with {Cells=poor.Cells.Select((c,i)=>i==12?c with {Objective=true}:c).ToArray()};
        Check(AiSupplyRoute.For(commanderTarget,commanderTarget.Units[0],ai)!.Adjustment(12)>=0,"immediate scenario objective keeps emergency capture value");
        var muddy=full with {Cells=full.Cells.Select((c,i)=>i>=10?c with {Terrain=c.Terrain with {TerrainCost=5}}:c).ToArray()};
        var plainPath=AiSupplyRoute.For(full,full.Units[0],ai)!;
        var muddyPath=AiSupplyRoute.For(muddy,muddy.Units[0],ai)!;
        Check(plainPath.Adjustment(14)==0 && muddyPath.Adjustment(14)<0,
            "five days in the pack cover a plain cavalry raid but separate costly entries consume more turns");
        var distant=muddy with {Units=[muddy.Units[0] with {Cell=17,Rations=0},foe]};
        Check(AiSupplyRoute.For(distant,distant.Units[0],ai)!.Adjustment(16)>0,
            "a starving army still retreats when neither the source nor the next step can reach food before exhaustion");
        var prospective=Stock(fed,0);
        var harvest=turns with {Buildings=[new("city",1,new(0,0,6))]};
        Check(new AiFoodBudget(prospective,prospective.Factions[1],harvest,actor).Available(1)==4
            && prospective.Cells[0].StoredFood==0,"forecast includes next harvest and reserves the other soldier's meal without writing stock");
        var leased=dry with {Cells=dry.Cells.Select((c,i)=>i==1?c with {Owner=foe.Owner,StoredFood=70}:c).ToArray(),
            Factions=dry.Factions.Select(f=>f.Id==actor.Owner?f with {Transit=[new(foe.Owner,1,4)],PortCargo=new Dictionary<int,long>{{1,4}}}:f with {Camp=dry.Factions[1].Camp}).ToArray()};
        Check(new AiFoodBudget(leased,leased.Factions[1],null,actor).Available(1)==4
            && new AiFoodBudget(leased,leased.Factions[1],null,actor).Available(2)==0,
            "leased dock counts only private cargo and does not provision the adjoining sea");
        var closed=leased with {Factions=leased.Factions.Select(f=>f.Id==actor.Owner?f with {Transit=[]}:f).ToArray()};
        Check(new AiFoodBudget(closed,closed.Factions[1],null,actor).Available(1)==0,
            "expiring the lease removes the funded stop from the next decision");
        var voyage=AiSupplyRoute.For(seas,seas.Units[0],ai)!;
        Check(voyage.VoyageGoal(1)>voyage.VoyageGoal(3),"expedition ranks two landings by the first meal available ashore");
        CaptureChecks(w,actor,foe,ai,Check);
        OccupationChecks(w,actor,foe,ai,Check);
        return count+AiTransportReliefChecks.Run()+AiReliefRecruitmentChecks.Run();
    }

    private static void OccupationChecks(WorldState basis,UnitState soldier,UnitState foe,WorldAiRules ai,Action<bool,string> check)
    {
        ai=ai with {Tactics=ai.Tactics with {Buildings=new Dictionary<string,AiBuildingValue>(ai.Tactics.Buildings) {["farmland"]=new(20,0)}}};
        var infantry=soldier.Combatant with {Profile=soldier.Combatant.Profile with {Category="infantry"}};
        var gun=soldier with {Id="attacker",Cell=19,Combatant=infantry};
        var march=soldier with {Id="occupier",Cell=17,Combatant=infantry,Rations=0,Transport=true};
        var guard=foe with {Cell=18,Combatant=infantry with {Health=1}};
        var reserve=foe with {Id="reserves",Cell=7,Combatant=infantry};
        var cells=basis.Cells.Select((c,i)=>i==18?c with {StoredFood=14}
            :i==15?c with {BuildingKind="farmland",BuildingLevel=1}:c).ToArray();
        var fight=basis with {Cells=cells,Units=[march,gun,guard,reserve]};
        var battle=new WorldBattleRules {ResolveIgnition=false,RecalculateLocalMorale=false};
        var clear=WorldBattle.Attack(fight,fight.Revision,gun.Id,guard.Id,battle).State;
        check(clear.Units.All(u=>u.Id!=guard.Id) && clear.Units.Single(u=>u.Id==gun.Id).RemainingMovement==0 &&
            clear.Cells[18].Owner==foe.Owner,"removing a garrison does not grant an infantry attacker an extra move or city ownership");
        var ready=WorldAi.PlanNextUnit(clear,ai)!;
        check(ready.UnitId==march.Id && ready.Candidates[AiPlanning.Best(ready.Candidates)].Action is AiMoveCommand {Destination:18},
            "another mobile soldier takes the newly emptied low-level city before retreating, even with an empty pack");
        var captured=WorldAi.ExecuteUnit(clear,ready,ai,battle).State;
        var food=new RegionalFood.Ledger(captured,captured.Factions.Single(f=>f.Id==march.Owner));
        check(captured.Cells[18].Owner==march.Owner && captured.Units.Single(u=>u.Id==march.Id).Cell==18 &&
            captured.Cells[16].Owner==march.Owner && captured.Cells[15].Owner==foe.Owner &&
            food.Net.Routes(18).Any(r=>food.Total(r.Group)>=14),
            "the occupying army receives the actual district and stock while the enemy farm still requires separate occupation");
        WorldState LostCapitalAt(WorldState scenario,int city) => scenario with {
            Factions=scenario.Factions.Select(f=>f.Id==march.Owner ? f with {Capital=new(city)} : f).ToArray() };
        var choice=LostCapitalAt(clear with {Cells=clear.Cells.Select((c,i)=>i==16 ?
            c with {BuildingKind="city",BuildingLevel=1,Owner=foe.Owner} : c).ToArray()},16);
        var reclaim=WorldAi.PlanUnit(choice,march.Id,ai);
        check(reclaim.Candidates[AiPlanning.Best(reclaim.Candidates)].Action is AiMoveCommand {Destination:16},
            "prefer reclaiming our reachable capital over taking another enemy city");
        long GuardScore(WorldState world) => WorldAi.StrikeCandidates(world,gun.Id,ai).Single(c=>c.Action.TargetId==guard.Id).Score;
        check(GuardScore(LostCapitalAt(fight,18))>GuardScore(fight),"prioritize the garrison holding our capital");
        var defend=ai with {DefendOrders=new Dictionary<string,AiDefendOrder>{{march.Id,new(17,0)}}};
        var stay=WorldAi.PlanUnit(clear,march.Id,defend);
        check(stay.Candidates.All(c=>c.Action is not AiMoveCommand {Destination:18}),"guard orders restrict occupation routes");
        var inland=clear with {Units=clear.Units.Select(u=>u.Id==march.Id?u with {Cell=14,RemainingMovement=3}:u).ToArray()};
        var approach=WorldAi.PlanUnit(inland,march.Id,ai);
        check(approach.Candidates[AiPlanning.Best(approach.Candidates)].Action is AiMoveCommand {Destination:15},
            "a short approach to an empty city competes with ordinary supply retreat");
        var allied=clear with {Factions=clear.Factions.Select(f=>f with {Camp="one"}).ToArray()};
        check(WorldAi.PlanUnit(allied,march.Id,ai).Candidates.All(c=>c.Action is not AiMoveCommand {Destination:18}),
            "an empty allied city is not an occupation objective");
        var exhausted=clear with {Units=clear.Units.Select(u=>u.Id==march.Id?u with {RemainingMovement=0,Acted=true}:u).ToArray()};
        check(WorldAi.PlanNextUnit(exhausted,ai)==null,"a spent army must wait until it can move again");
    }

    private static void CaptureChecks(WorldState basis, UnitState actor, UnitState foe, WorldAiRules ai,
        Action<bool,string> check)
    {
        var rules=new WorldTurnRules { Buildings=[new("city",1,new(0,0,0)),new("city",3,new(0,0,0)),new("port",1,new(0,0,0)),new("farmland",1,new(0,0,0))] };
        var rows=Enumerable.Range(0,12).Select(i=>new CellState {
            Owner=i<=1?actor.Owner:foe.Owner, BuildingKind=i==0 || i==6?"city":i==7?"farmland":null,
            BuildingLevel=i==6?3:i is 0 or 7?1:0, Terrain=new() {Sea=i is >=1 and <=5}
        }).ToArray();
        var transport=actor with {Cell=2,Transport=true,Rations=24,Support=new() {FoodConsumption=2}};
        var world=basis with {Round=8,Width=12,Height=1,Cells=rows,Units=[transport]};
        world=world with {Jurisdictions=TerritorialJurisdictions.FromAssignments(world,
            rows.Select((c,i)=>c.Terrain.Sea?-1:i==0?0:6).ToArray())};
        AiSupplyRoute.CaptureForecast Forecast(WorldState s) => AiSupplyRoute.For(s,s.Units[0],ai,rules)!.Capture(6);
        WorldState WithFarm(WorldState s,long food) => s with {Cells=s.Cells.Select((c,i)=>i==7?c with {IncomeOverride=new(0,0,food)}:c).ToArray()};
        var major=Forecast(world);
        check(major.Priority>0 && major.StepFood(-53)==0,"well-provisioned transport can pursue a major city away from home supply");
        var minor=world with {Cells=rows.Select((c,i)=>i==6?c with {BuildingLevel=1}:c).ToArray()};
        check(major.Priority>Forecast(minor).Priority,"equal routes and defenders favor the higher level city");
        var harvest=WithFarm(minor,2);
        var crop=Forecast(harvest);
        check(crop.Priority>Forecast(minor).Priority && harvest.Cells[6].StoredFood==0,"reachable capturable farm is valued but never deposits forecast food");
        var partner=transport with {Cell=3,Id="other.transport"};
        check(Forecast(harvest with {Units=[transport,partner]}).Priority < crop.Priority,"two nearby units share one harvest");
        check(Forecast(harvest with {Units=[transport with {Rations=2}]}).Priority==0,"ration ending before landing does not fund an advance");
        var blocked=harvest with {Cells=harvest.Cells.Select((c,i)=>i==4?c with {Terrain=c.Terrain with {BlockedSeaEdges=63}}:c).ToArray()};
        check(Forecast(blocked)==default,"impassable approach cannot promise grain");
        AiCandidate<AiStrategicCommand>? Expedition(WorldState s,bool foothold=false)
        {
            var u=s.Units[0];
            var range=WorldActions.MovementRange(s,u,ai.Movement);
            return AiSupplyRoute.For(s,u,ai,rules)!.ExpeditionLanding(6,range,ai.NeutralCamps,foothold);
        }
        check(Expedition(world) is {Action.Destination:4} && Expedition(minor) is {Action.Destination:4},
            "a provisioned expedition advances toward its assigned coast even if the destination is a minor city");
        check(Expedition(blocked)==null && Expedition(world with {Units=[transport with {Rations=2}]})==null,
            "sealed sea lanes and insufficient onboard rations release the landing order");
        var fleetRules=ai with {LandingOrders=new Dictionary<string,int>{{transport.Id,6}}};
        var coast=world with {
            Factions=world.Factions.Select(f=>f with {SupplyCapital=f.Id==actor.Owner?0:6}).ToArray(),
            Cells=rows.Select((c,i)=>i==5?c with {BuildingKind="port",BuildingLevel=1}:c).ToArray()};
        WorldAiCommand FleetOrder(WorldState situation)
        {
            var plan=WorldAi.PlanUnit(situation,transport.Id,fleetRules);
            return plan.Candidates[AiPlanning.Best(plan.Candidates)].Action;
        }
        var escort=transport with {Transport=false,Combatant=transport.Combatant with {
            Profile=transport.Combatant.Profile with {Category="naval"} }};
        check(FleetOrder(coast) is AiMoveCommand {Destination:4},
            "assigned transport advances to its beach ahead of unrelated strategic targets");
        check(FleetOrder(coast with {Units=[escort with {Cell=4}]}) is AiMoveCommand {Destination:5},
            "an escort enters the empty enemy port rather than returning to its home coast");
        check(FleetOrder(coast with {Units=[transport with {Cell=5}]}) is AiMoveCommand {Destination:6},
            "a transport at the port takes the coastal city it can reach now");
        var secured=coast with {Cells=coast.Cells.Select((c,i)=>i is 5 or 6?c with {Owner=actor.Owner}:c).ToArray(),
            Units=[transport with {Cell=6}]};
        check(FleetOrder(secured) is AiHoldCommand,"the only garrison stays in the captured coastal city");
        check(FleetOrder(secured with {Units=[escort with {Cell=4}]}) is AiMoveCommand {Destination:5}
            && FleetOrder(secured with {Units=[escort with {Cell=5}]}) is AiHoldCommand,
            "the escort returns to the secured port and stays on station until a relief ship arrives");
        var relief=escort with {Id="other.escort",Cell=5};
        var twoShips=secured with {
            Units=[escort with {Cell=4},relief,foe with {Cell=0}],
            Cells=secured.Cells.Select((c,i)=>i==0?c with {Owner=foe.Owner}:c).ToArray()
        };
        var together=fleetRules with {LandingOrders=new Dictionary<string,int>{{escort.Id,6},{relief.Id,6}}};
        var freeEscort=WorldAi.PlanUnit(twoShips,escort.Id,together);
        check(freeEscort.Candidates[AiPlanning.Best(freeEscort.Candidates)].Action is AiMoveCommand {Destination:<4},
            "the other ship of the same expedition covers the captured port while the free escort advances to the next coastal objective");
        var portGuard=foe with {Cell=5,Combatant=foe.Combatant with {Profile=foe.Combatant.Profile with {Category="naval"}}};
        var assault=FleetOrder(coast with {Units=[escort with {Cell=4},portGuard]});
        check(assault is AiStrikeCommand or AiMoveCommand {TargetId:not null},
            "an occupied enemy port receives a legal attack before it can be captured");
        var lastMeals=world with {Units=[transport with {Rations=4}]};
        check(Expedition(lastMeals)==null && Expedition(lastMeals,true)!=null
            && Expedition(world with {Units=[transport with {Rations=0}]},true)==null,
            "an established beachhead waives the reserve for marching ashore, but not the food needed for the voyage");
        var onShore=transport with {Cell=6};
        var prior=LandingRecord.Arrive(world,transport,5,6);
        check(Expedition(world with {Units=[onShore]})==null && Expedition(world with {Units=[transport with {Landing=prior}]})==null,
            "orders end after the first landing and do not send later voyages back to the original beach");
        var secondVoyage=world with {Units=[transport with {Landing=prior}]};
        var outbound=secondVoyage.Units[0];
        check(AiSupplyRoute.For(secondVoyage,outbound,ai,rules)!.ExpeditionLanding(6,
            WorldActions.MovementRange(secondVoyage,outbound,ai.Movement),ai.NeutralCamps,followUp:true)?.Action.Destination==4,
            "a provisioned transport that has already landed can sail a new expedition leg");
        var heavy=foe with {Cell=7,Combatant=foe.Combatant with {Health=3000,Profile=foe.Combatant.Profile with {MaxHealth=3000}}};
        check(Expedition(world with {Units=[transport,heavy]})==null,"overwhelming shore defenses release the expedition");
        var screened=world with {Units=[transport,foe with {Cell=6}]};
        check(Expedition(screened)==null,"an occupied landing with no alternative beach is unavailable");
        var old=foe with {Cell=6,RecruitedRound=3};
        var young=old with {RecruitedRound=8};
        var fresh=Forecast(world with {Units=[transport,young]});
        var veteran=Forecast(world with {Units=[transport,old]});
        check(fresh.Priority>veteran.Priority && Forecast(world with {Round=9,Units=[transport,young]})==fresh &&
            Forecast(world with {Round=12,Units=[transport,young]})==fresh &&
            Forecast(world with {Round=13,Units=[transport,young]})==veteran,"a defender counts fully after five complete rounds");
        check(Forecast(world with {Units=[transport,old with {RecruitedRound=null}]})==veteran &&
            AiSupplyRoute.RetreatWeight(young,8,true)==.5m && AiSupplyRoute.RetreatWeight(old,8,true)==1m &&
            AiSupplyRoute.RetreatWeight(young,8,false)==1m,"initial and older defenders count fully; new recruits are discounted only for landing assessment");
        var beach=world with {Cells=rows.Select((c,i)=>i==6?c with {BuildingKind=null,BuildingLevel=0}:c).ToArray()};
        long Beach(params UnitState[] defenders)
        {
            var s=beach with {Units=new[]{transport}.Concat(defenders).ToArray()};
            return AiSupplyRoute.For(s,transport,ai,rules)!.LandingAdjustment(6,-100);
        }
        long oldPressure=Beach()-Beach(old), recentPressure=Beach()-Beach(young);
        var extra=young with {Id="second.defender",Cell=7};
        check(oldPressure>0 && Math.Abs(oldPressure-2*recentPressure)<=1 &&
            Math.Abs((Beach()-Beach(old,extra))-(oldPressure+Beach()-Beach(extra)))<=1 &&
            Beach()==-100,"only individual defenders' retreat pressure is halved, including on an ordinary beach; unrelated supply risk remains intact");
        var fort=foe with {Cell=8,Combatant=foe.Combatant with {Profile=foe.Combatant.Profile with {Category="fort"}}};
        check(Forecast(harvest with {Units=[transport,fort]}).Priority <= Forecast(minor).Priority,
            "a defending fort that prevents taking the farm cannot promise a harvest");
        var lead=transport with {Id="landing.lead",Cell=5};
        var tail=transport with {Cell=4};
        var outside=transport with {Id="other.fleet",Cell=1};
        var defender=young with {Cell=7};
        var arrival=world with {Round=12,Units=[lead,tail,outside,defender]};
        var landing=LandingRecord.Arrive(arrival,lead,5,6);
        check(landing.Followers.SequenceEqual(new[]{tail.Id}) && landing.RecentDefenders.SequenceEqual(new[]{defender.Id}),
            "record only approach companions and recent defenders present on this beach");
        var pioneer=lead with {Cell=8,Landing=landing};
        var follow=arrival with {Units=[tail,pioneer,defender]};
        var protectedWeight=Forecast(follow);
        check(Forecast(follow with {Round=13})==protectedWeight && Forecast(follow with {Round=14})==protectedWeight &&
            Forecast(follow with {Round=15}).Priority<protectedWeight.Priority,
            "day-five defender ages without splitting the three-round landing wave");
        var otherDefender=defender with {Id="reinforcement"};
        check(Forecast(follow with {Round=13,Units=[tail,pioneer,otherDefender]}).Priority<protectedWeight.Priority &&
            Forecast(follow with {Round=13,Units=[tail,pioneer,defender,otherDefender with {Cell=6,RecruitedRound=13}]}).Priority<protectedWeight.Priority,
            "unseen reinforcements use their current strength independently of the original garrison");
        var unrelated=tail with {Id="outside.wave"};
        check(Forecast(follow with {Round=13,Units=[unrelated,pioneer,defender]}).Priority < protectedWeight.Priority,
            "another expedition approaching this shore cannot borrow the original snapshot");
        var secondary=LandingRecord.Arrive(follow with {Round=14},tail,5,6);
        check(secondary.Round==14 && secondary.FirstRound==12 && !secondary.Covers(15,new HexMap(12,1),6),
            "second landing gets its own boarding date without extending the follow-up window");
        var supplies=world with {Units=[pioneer with {Cell=6,Rations=10}]};
        long Boarding(WorldState s,int destination=5) => AiSupplyRoute.For(s,s.Units[0],ai,rules)!.ReembarkPenalty(destination);
        check(Boarding(supplies with {Round=13})==180 && Boarding(supplies with {Round=14})==120 &&
            Boarding(supplies with {Round=15})==60 && Boarding(supplies with {Round=16})==0 &&
            Boarding(supplies with {Round=13},7)==0,"penalty decays over three playable rounds and only applies to water");
        var hungry=supplies with {Round=13,Units=[pioneer with {Cell=6,Rations=2}]};
        WorldState PortAt(WorldState s,int port,long stock) => s with {
            Cells=s.Cells.Select((c,i)=>i==port?c with {BuildingKind="port",BuildingLevel=1,Owner=tail.Owner,StoredFood=stock}:c).ToArray() };
        check(Boarding(hungry)==180 && Boarding(PortAt(hungry,3,0))==180,"empty sea and an empty port cannot justify emergency reboarding");
        var nearbyPort=PortAt(hungry,3,25);
        check(Boarding(nearbyPort)==180,"a funded coast keeps feeding the soldier ashore");
        int fromPort=Enumerable.Range(0,6).Single(d=>new HexMap(12,1).Neighbor(4,d)==3);
        var haven=nearbyPort with {Cells=nearbyPort.Cells.Select((c,i)=>i==4
            ?c with {Terrain=c.Terrain with {BlockedSeaEdges=(byte)(1<<fromPort)}}:c).ToArray()};
        check(Boarding(haven)==0,"one meal and a sea route to a funded port allow evacuation");
        var closedSea=haven with {Cells=haven.Cells.Select((c,i)=>i==4?c with {Terrain=c.Terrain with {BlockedSeaEdges=63}}:c).ToArray()};
        check(Boarding(closedSea)==180,"a closed sea route cannot justify evacuation");
        var landed=actor with {Cell=5,Rations=10};
        var road=world with {Cells=rows.Select((c,i)=>i==5?c with {Terrain=new()}:c).ToArray(),Units=[landed,young]};
        check(Forecast(road)==Forecast(road with {Units=[landed,old]}),"after landing a defender of either age has the same planning effect");
    }
}
