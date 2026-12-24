using Ew4.Client;
using Ew4.Core;
using Ew4.Mods;

internal static class FleetRoutingChecks
{
    internal static object Run(string gameData)
    {
        int checks=PortReliefChecks.Run()+NavalInitiativeChecks.Run();
        void Check(bool value,string message)
        {
            if (!value) throw new InvalidOperationException("Naval routes: "+message);
            checks++;
        }
        var basis=WorldChecks.Example();
        var ship=basis.Units[1] with {Cell=9,Rations=5,RemainingMovement=2,Support=new(){FoodConsumption=1},
            Combatant=basis.Units[1].Combatant with {Profile=basis.Units[1].Combatant.Profile with {Category="naval",Movement=2,Grade="0"}}};
        var foe=basis.Units[0] with {Cell=5,Combatant=ship.Combatant};
        var cells=Enumerable.Range(0,12).Select(i=>new CellState {Terrain=new(){Sea=true},
            BuildingKind=i is 0 or 11 ? "port" : null,BuildingLevel=i is 0 or 11 ? 1 : 0,
            Owner=i is 0 or 11 ? ship.Owner : null,StoredFood=i==0 ? 500 : 0}).ToArray();
        var world=basis with {Width=12,Height=1,Round=2,RegionalSupply=true,PersistedSupplyStores=true,
            Cells=cells,Units=[ship],Factions=basis.Factions.Select(f=>f with {Survival=new(true,true,[])}).ToArray()};
        world=world with {Jurisdictions=TerritorialJurisdictions.FromAssignments(world,Enumerable.Repeat(-1,12).ToArray())};
        NavalSupplyRoutes Routes(WorldState w) => NavalSupplyRoutes.For(w,ship.Owner);
        var routes=Routes(world);
        Check(routes.NearbyPorts(9).SequenceEqual([11,0]) && routes.NearbyPorts(10).SequenceEqual([11]),
            "nine sea cells including port aura edge");
        Check(routes.ReachesAtSea(0,4) && !routes.ReachesAtSea(0,5),"ship relays still reach four sea cells");
        Check(routes.NearestPort(ship,p=>p==0) is {Port:0,Turns:5} && routes.NearestPort(ship,_=>false) is {Port:11,Turns:1},
            "travel days by movement budget and unfunded fallback");
        var block=world with {Units=[ship,foe]};
        Check(Routes(block).NearbyPorts(6).SequenceEqual([11]) && Routes(block).NearestPort(ship,p=>p==0) is {Port:11},
            "enemy fleet interrupts port reach and forces fallback");
        var leased=world with {Cells=cells.Select((c,i)=>i==11 ? c with {Owner=foe.Owner} : c).ToArray(),
            Factions=world.Factions.Select(f=>f with {Camp="allied",Transit=f.Id==ship.Owner ? [new(foe.Owner,11,10)] : []}).ToArray()};
        Check(Routes(leased).NearbyPorts(10).SequenceEqual([11]) && !Routes(leased with
            { Factions=leased.Factions.Select(f=>f with {Transit=f.Id==ship.Owner ? [new(foe.Owner,-1,10)] : []}).ToArray() }).NearbyPorts(10).Any(),
            "only an individual port contract opens allied waters to fleet loading");
        var sealedSea=world with {Cells=cells.Select((c,i)=>i==6 ? c with {Terrain=c.Terrain with {BlockedSeaEdges=63}} : c).ToArray(),
            Units=[ship,foe with {Cell=10}]};
        Check(Routes(sealedSea).ReturnTurns(ship,_=>true)==null,"blocked sea edges and hostile blockade sever both returns");
        var coast=world with {Cells=cells.Select((c,i)=>i>=3 ? c with {Terrain=new(){Sea=false}} : c).ToArray()};
        Check(Routes(coast).RelayPath(0,4).SequenceEqual([0,1,2,3,4]) && !Routes(coast).Reaches(0,5),
            "depot delivery crosses a coast and stops at four");
        Check(!Routes(coast with {Units=[foe with {Cell=3}]}).Reaches(0,4),"blocked landing closes the cross-shore route");
        var strait=coast with {Cells=coast.Cells.Select((c,i)=>i==0 ? c with {Terrain=new(){Sea=false}} : c).ToArray()};
        Check(Routes(strait).Reaches(0,4),"a shore fort can relay across a narrow navigable strait");
        var ai=new WorldAiRules{ExperienceLevels=new Dictionary<string,int>{{"0",0}},Tactics=new(){Grades=new Dictionary<string,float>{{"0",1}},Buildings=new Dictionary<string,AiBuildingValue>{{"port",new(1,1)}}}};
        Check(WorldAi.PlanUnit(world,ship.Id,ai).Candidates.Single().Action is AiMoveCommand {Destination:7},
            "low ship approaches funded port through real movement command");
        var full=ship with {Id="full",Cell=0,Rations=80,RemainingMovement=3,ExtensionMovementLimit=3};
        var officer=ship with {Id="officer",Cell=2,CommanderId="captain",Rations=2};
        var neighbor=ship with {Id="experienced",Cell=1,Rations=2,Experience=100};
        var queue=world with {Units=[full,officer,neighbor],Commanders=[new(){Id="captain",Owner=ship.Owner,Title=new(3,0)}]};
        Check(AiFleetSupply.Plan(queue,full,ai) is AiMoveCommand {Destination:>0},"full ship clears reserved berth");
        var open=queue with {Units=[officer,neighbor]};
        Check(AiFleetSupply.Plan(open,officer,ai) is AiMoveCommand {Destination:0}
            && AiFleetSupply.Plan(open,neighbor,ai) is AiHoldCommand,"commander receives center before equally urgent veteran");
        var lowTitle=neighbor with {CommanderId="second"};
        var titled=open with {Commanders=[..open.Commanders,new(){Id="second",Owner=ship.Owner,Title=new(1,0)}],Units=[officer,lowTitle]};
        Check(AiFleetSupply.Plan(titled,lowTitle,ai) is AiHoldCommand && AiFleetSupply.Plan(titled,officer,ai) is AiMoveCommand {Destination:0},
            "higher title breaks officer contention ahead of experience");
        var ordinary=officer with {CommanderId=null,Experience=0};
        Check(AiFleetSupply.Plan(open with {Units=[ordinary,neighbor]},neighbor,ai) is AiMoveCommand {Destination:0},
            "veteran takes berth before novice");
        var advanced=ordinary with {Combatant=ordinary.Combatant with {Profile=ordinary.Combatant.Profile with {Grade="2"}}};
        var junior=neighbor with {Experience=0};
        Check(AiFleetSupply.Plan(open with {Units=[advanced,junior]},advanced,ai) is AiMoveCommand {Destination:0},
            "advanced type breaks a tie in experience");
        var portBudget=world with {Cells=cells.Select((c,i)=>i==0 ? c with {StoredFood=2} : c).ToArray()};
        var navyOffer=new RecruitmentOffer {Id="test",Template=ship.Combatant,Support=ship.Support};
        Check(new AiFoodBudget(portBudget,portBudget.Factions[1],null).CanRecruit(portBudget,portBudget.Factions[1],navyOffer,0,0,false),
            "newly built ship can start loading without an 80-day lump sum");
        var released=ship with {Cell=2,Rations=80,SupplyLoadingRound=world.Round};
        Check(AiFleetSupply.Plan(world with {Units=[released]},released,ai)==null,"full ship resumes ordinary mission");

        var turns=new WorldTurnRules {Buildings=[new("port",1,new(0,0,0))]};
        WorldState Feed(WorldState state) => RegionalFood.Settle(state,state.Factions[1],turns);
        var dryShip=ship with {Rations=0};
        Check(Feed(world with {Units=[dryShip]}).Units[0].Rations==16 &&
            Feed(world with {Units=[dryShip with {Cell=0}]}).Units[0].Rations==40,
            "nine-cell loading is still one fifth of capacity, berthing is one half");
        var emergency=world with {Units=[dryShip], Cells=cells.Select(c=>c with {StoredFood=0}).ToArray(),
            Factions=world.Factions.Select(f=>f.Id==ship.Owner ? f with {SupplyCapital=0,Resources=f.Resources with {Food=20}} : f).ToArray()};
        var rescued=Feed(emergency);
        Check(rescued.Units[0] is {Rations:2,HungryTurns:0} && rescued.Factions[1].Resources.Food==17,
            "an empty ship can draw only its meal and two days of reserve from the nation");
        var stocked=Feed(emergency with {Units=[dryShip with {Cell=0,Rations=3}]});
        Check(stocked.Units[0].Rations==2 && stocked.Factions[1].Resources.Food==20,
            "a supplied warship cannot use national relief for ordinary dockside cargo");
        var forecastBudget=new AiFoodBudget(emergency,emergency.Factions[1],turns,reserveFleetRelief:true);
        Check(forecastBudget.Ledger.National==17 && forecastBudget.FleetLoadingStock(0)==0 &&
            emergency.Factions[1].Resources.Food==20,
            "the AI reserves actual emergency meals once without inventing cargo or charging the real account");
        var forecast=NavalPortForecast.For(emergency,ship.Owner,turns);
        Check(forecast.CanReplenish(dryShip,0,0) && !forecast.CanReplenish(dryShip,11,0),
            "AI distinguishes a dry home port with emergency relief from an isolated port");
        var isolated=Feed(emergency with {Units=[dryShip with {Cell=10}]});
        var noCapital=Feed(emergency with {Factions=emergency.Factions.Select(f=>f with {SupplyCapital=null}).ToArray()});
        Check(isolated.Units[0].HungryTurns==1 && isolated.Factions[1].Resources.Food==20 &&
            noCapital.Units[0].HungryTurns==1 && noCapital.Factions[1].Resources.Food==20,
            "emergency relief requires a reachable port connected to a controlled capital");
        var two=Feed(emergency with {Units=[dryShip,dryShip with {Id="second",Cell=8}],
            Factions=emergency.Factions.Select(f=>f with {Resources=f.Resources with {Food=3}}).ToArray()});
        Check(two.Units.All(u=>u.HungryTurns==0) && two.Units.Sum(u=>u.Rations)==1 && two.Factions[1].Resources.Food==0,
            "one national reserve pays both meals before attempting to store another day");
        var mixed=Feed(emergency with {Units=[dryShip with {Cell=2,Support=new(){FoodConsumption=2}}],
            Cells=emergency.Cells.Select((c,i)=>i==11 ? c with {StoredFood=5} : c).ToArray()});
        Check(mixed.Units[0].Rations==4 && mixed.Cells[11].StoredFood==0 && mixed.Factions[1].Resources.Food==19,
            "local stock at another reachable port is consumed before even one unit of emergency relief");
        var separate=emergency with {Units=[dryShip with {Cell=0}],
            Cells=emergency.Cells.Select((c,i)=>i==9 ? cells[0] : c).ToArray()};
        separate=separate with {Jurisdictions=TerritorialJurisdictions.FromAssignments(separate,Enumerable.Repeat(-1,separate.Width).ToArray())};
        var remote=Feed(separate);
        Check(remote.Units[0].Rations==16 && remote.Factions[1].Resources.Food==20 && remote.Cells[9].StoredFood==483,
            "an emergency-only berth cannot accelerate another port's offshore loads");
        var receiving=ship with {Cell=9,Support=new(){FoodConsumption=2},Rations=3,SupplyLoadingRound=world.Round-1};
        var local=world with {Units=[receiving],Cells=cells.Select((c,i)=>i==11 ? c with {IncomeOverride=new(0,0,3)} : c).ToArray()};
        var stay=AiFleetSupply.Plan(local,receiving,ai,turns);
        Check(stay is AiMoveCommand {Destination:11},"stay in a currently productive loading area even if its warehouse reads zero before income");
        var localMove=WorldActions.Move(local,local.Revision,receiving.Id,11,ai.Movement).State;
        var replenished=RegionalFood.Settle(localMove,localMove.Factions.Single(f=>f.Id==receiving.Owner),turns);
        Check(replenished.Units.Single().Rations==4 && replenished.Units.Single().HungryTurns==0,
            "the chosen local port really feeds and increases the ship's reserve");
        var shortPort=world with {Units=[receiving],Cells=cells.Select((c,i)=>i==11 ? c with {StoredFood=1} : c).ToArray()};
        Check(AiFleetSupply.Plan(shortPort,receiving,ai,turns) is AiMoveCommand {Destination:7},
            "a crumb at the nearby port does not outrank an attainable complete meal");
        var shortSailing=Routes(shortPort);
        var enough=shortSailing.ChooseLoadingPort(receiving,2,ai.Movement.Search,2,p=>p==0?500:1);
        Check(enough is {Port:0,ContactTurns:0,Turns:5},"return order considers first contact with nine-cell supply range");

        var distress=world with {Units=[]};
        var victim=basis.Units[1] with {Id="transport",Cell=11,Transport=true,VoyageDays=15,Rations=0,
            HungryTurns=3,HungerPenalty=3,Morale=new(0,0,-3),Combatant=basis.Units[1].Combatant with {Morale=-3},
            Support=new(){FoodConsumption=2}};
        var escort=ship with {Id="escort",Cell=5,Rations=80,RemainingMovement=2};
        // No food in the harbour next to the victim, and no land network at sea.
        distress=distress with {Cells=cells.Select((c,i)=>i==11?c with {BuildingKind=null,BuildingLevel=0}:c).ToArray(),
            Units=[escort,victim]};
        var aid=WorldAi.PlanUnit(distress,escort.Id,ai).Candidates.Single().Action;
        Check(aid is AiMoveCommand {Destination:7},"a supplied escort closes to four water cells of a confused transport");
        var aided=WorldActions.Move(distress,distress.Revision,escort.Id,7,ai.Movement).State;
        Check(AiFleetSupply.Plan(aided,aided.Units.Single(u=>u.Id==escort.Id),ai,turns) is AiHoldCommand,
            "the unit already covering the stranded expedition stays to deliver");
        aided=RegionalFood.Settle(aided,aided.Factions.Single(f=>f.Id==escort.Owner),turns);
        var fed=aided.Units.Single(u=>u.Id==victim.Id);
        Check(fed.HungryTurns==0 && fed.Rations==8 && aided.Units.Single(u=>u.Id==escort.Id).Rations==69,
            "actual settlement lifts hunger and debits escort meal plus land pack");
        var spare=escort with {Id="spare",Cell=5};
        var assigned=distress with {Units=[escort with {Cell=7},victim,spare]};
        Check(AiFleetSupply.Plan(assigned,spare,ai,turns)==null,"a second ship keeps its mission once another donor covers the distress");
        var low=escort with {Rations=1};
        Check(AiFleetSupply.Plan(distress with {Units=[low,victim]},low,ai,turns) is AiMoveCommand {Destination:<5},
            "rescue cannot override an escort's own return");
        var healthy=victim with {HungryTurns=0,HungerPenalty=0,Rations=12};
        Check(AiFleetSupply.Plan(distress with {Units=[escort,healthy]},escort,ai,turns)==null,
            "normally provisioned transports do not pull healthy escorts off mission");

        var tender=escort with {Cell=0,Rations=0};
        var crossing=distress with {Units=[tender,healthy with {Rations=8,Morale=new(),Combatant=healthy.Combatant with {Morale=0}}]};
        var battle=new WorldBattleRules {ResolveIgnition=false,RecalculateLocalMorale=false};
        bool leftPartlyLoaded=false,received=false;
        for (int t=0;t<9 && !received;t++)
        {
            var before=crossing.Units.Single(u=>u.Id==tender.Id);
            var plan=WorldAi.PlanUnit(crossing,before.Id,ai);
            crossing=WorldAi.ExecuteUnit(crossing,plan,ai,battle).State;
            var after=crossing.Units.Single(u=>u.Id==tender.Id);
            Check(after.ReliefRecipient==victim.Id && after.ReliefPort==0,
                "real AI hold and sailing commands preserve the assigned transport and dispatch port");
            if (t==0) Check(after.Cell==0,"empty rescue ship loads at its assigned port");
            if (before.Cell==0 && after.Cell>0) leftPartlyLoaded=before.Rations<RegionalFood.ShipCapacity(before);
            crossing=RegionalFood.Settle(crossing,crossing.Factions.Single(f=>f.Id==tender.Owner),turns);
            received=crossing.Units.Single(u=>u.Id==victim.Id).LastSupplyRound==crossing.Round;
            crossing=crossing with {Round=crossing.Round+1,Units=crossing.Units.Select(u=>u with
                {Acted=false,RemainingMovement=u.Combatant.Profile.Movement}).ToArray()};
        }
        Check(leftPartlyLoaded && received,"partially loaded tender leaves, sails over several turns and delivers an actual pack");

        var strandedShip=escort with { Id="stranded-ship",Cell=victim.Cell,Rations=0,RemainingMovement=0,
            Morale=victim.Morale,Combatant=escort.Combatant with {Morale=-3},HungryTurns=3,HungerPenalty=3 };
        var offshore=distress with { Units=[escort,strandedShip] };
        offshore=WorldAi.ExecuteUnit(offshore,WorldAi.PlanUnit(offshore,escort.Id,ai),ai,battle).State;
        Check(offshore.Units.Single(u=>u.Id==escort.Id) is { Cell:7,ReliefRecipient:"stranded-ship" },
            "real ship command navigates to a starving warship with an addressed cargo");
        offshore=RegionalFood.Settle(offshore,offshore.Factions.Single(f=>f.Id==escort.Owner),turns);
        Check(offshore.Units.Single(u=>u.Id==strandedShip.Id) is { Rations:2,HungryTurns:0 } &&
            offshore.Units.Single(u=>u.Id==escort.Id) is { Rations:76,ReliefRecipient:null },
            "the assigned cargo and both ships' meals reconcile in ordinary settlement");

        // Both escorts are outside the nine-cell port radius. Each can spare a meal but not a full pack.
        var scarce=distress with {Width=15,Cells=[..distress.Cells,..distress.Cells.Skip(1).Take(3)],
            Units=[escort with {Cell=10,Rations=10},spare with {Cell=11,Rations=11},victim with {Cell=14}]};
        scarce=scarce with {Jurisdictions=TerritorialJurisdictions.FromAssignments(scarce,Enumerable.Repeat(-1,scarce.Width).ToArray())};
        var partial=AiPortRelief.For(scarce,tender.Owner,ai,turns);
        var lifesaver=scarce.Units.Single(u=>partial.ForShip(u.Id)!=null);
        Check(partial.IsClaimed(victim.Id),"only one partially provisioned ship reserves an otherwise unpaid meal");
        scarce=WorldAi.ExecuteUnit(scarce,WorldAi.PlanUnit(scarce,lifesaver.Id,ai),ai,battle).State;
        var afterHold=AiPortRelief.For(scarce,tender.Owner,ai,turns);
        Check(afterHold.ForShip(lifesaver.Id)?.Recipient==victim.Id && !afterHold.HasUnassignedRequests,
            "a tender that has acted keeps the one-meal reservation for the rest of the turn");
        scarce=RegionalFood.Settle(scarce,scarce.Factions.Single(f=>f.Id==tender.Owner),turns);
        Check(scarce.Units.Single(u=>u.Id==victim.Id).HungryTurns==0,
            "the partial cargo covers the actual meal while leaving the tender able to return");

        var ocean=Enumerable.Range(0,20).Select(i=>new CellState { Terrain=new(){Sea=true},Owner=i==0 ? ship.Owner :
            i==15 ? foe.Owner : null,BuildingKind=i is 0 or 15 ? "port" : null,BuildingLevel=i is 0 or 15 ? 1 : 0,
            StoredFood=i==0 ? 500 : 0 }).ToArray();
        var raider=ship with {Cell=14,Rations=1,Combatant=ship.Combatant with
            {Profile=ship.Combatant.Profile with {DamageMultipliers=new Dictionary<string,float>{{"naval",1}}}}};
        var islandSea=world with {Width=ocean.Length,Cells=ocean,Units=[raider],
            Factions=world.Factions.Select(f=>f.Id==foe.Owner ? f with {PortCargo=new Dictionary<int,long> {{15,100}}}:f).ToArray()};
        islandSea=islandSea with {Jurisdictions=TerritorialJurisdictions.FromAssignments(islandSea,Enumerable.Repeat(-1,ocean.Length).ToArray())};
        var raid=WorldAi.PlanUnit(islandSea,raider.Id,ai);
        Check(raid.Candidates.Single().Action is AiMoveCommand {Destination:15,ReliefRoute.RaidPort:15},
            "a ship that cannot return chooses a reachable vacant hostile port");
        var taken=WorldAi.ExecuteUnit(islandSea,raid,ai,battle).State;
        Check(taken.Cells[15].Owner==raider.Owner && taken.Units.Single(u=>u.Id==raider.Id).ReliefRoute==null,
            "normal movement captures the port and completes the assault order");
        var defenderSupplies=new RegionalFood.Ledger(islandSea,islandSea.Factions.Single(f=>f.Id==foe.Owner));
        Check(defenderSupplies.Stock(15)==100 &&
            !NavalPortForecast.For(taken,raider.Owner,turns).CanReplenish(taken.Units.Single(),15),
            "capturing the harbour does not make the previous owner's private cargo available to the raider");
        var dryDock=islandSea with {Cells=ocean.Select((c,i)=>i==14 ? c with {Owner=raider.Owner,BuildingKind="port",BuildingLevel=1} : c).ToArray()};
        Check(WorldAi.PlanUnit(dryDock,raider.Id,ai).Candidates.Single().Action is AiMoveCommand {Destination:15,ReliefRoute.RaidPort:15},
            "a ship on its last meal in a dry home berth can still seize a neighboring port");
        var fort=raider with {Id="planned-fort",Cell=11,Rations=20,
            Combatant=raider.Combatant with { Profile=raider.Combatant.Profile with {Id="test.fortress.1",Category="fort"} }};
        var viaFort=raider with { ReliefRoute=new(null,15,[new(fort.Id,14,5,false)]) };
        var passing=islandSea with {Units=[viaFort,fort],Cells=ocean.Select((c,i)=>i==11 ? c with {Terrain=new()} : c).ToArray()};
        var waypoint=WorldAi.PlanUnit(passing,viaFort.Id,ai);
        Check(waypoint.Candidates.Single().Action is AiHoldCommand {ReliefRoute.RaidPort:15},
            $"the tender stops at its reserved fort before continuing its post-delivery assault (got {waypoint.Candidates.Single().Action})");
        var dryStop=passing with {Units=[viaFort,fort with {Rations=0}]};
        Check(WorldAi.PlanUnit(dryStop,viaFort.Id,ai).Candidates.Single().Action is AiMoveCommand {Destination:15},
            "an exhausted fort cannot indefinitely hold a ship on its way to an enemy harbour");
        passing=WorldAi.ExecuteUnit(passing,waypoint,ai,battle).State;
        passing=RegionalFood.Settle(passing,passing.Factions.Single(f=>f.Id==raider.Owner),turns);
        Check(passing.Units.Single(u=>u.Id==viaFort.Id) is {Rations:5,ReliefRoute.Forts.Count:0},
            "the stop receives real fort cargo and retires the completed waypoint");
        var sentry=foe with {Cell=15,Combatant=raider.Combatant};
        var guarded=islandSea with {Units=[raider,sentry]};
        var fire=WorldAi.PlanUnit(guarded,raider.Id,ai);
        Check(fire.Candidates.Single().Action is AiStrikeCommand {ReliefRoute.RaidPort:15} hit && hit.TargetId==sentry.Id,
            "a ship attacks the garrison of its chosen port");
        var engaged=WorldAi.ExecuteUnit(guarded,fire,ai,battle);
        Check(engaged.Notices.Any(n=>n.Kind=="battle.damage") && engaged.State.Cells[15].Owner==sentry.Owner,
            "real combat may leave the hostile port in enemy hands");

        var exposed=raider with {Rations=8,Cell=11};
        var expedition=islandSea with {Units=[exposed],Cells=ocean.Select((c,i)=>i==15?c with {Owner=null,BuildingKind=null,BuildingLevel=0}:c).ToArray()};
        var outbound=new AiUnitPlan(expedition.Revision,exposed.Id,0,0,[new(new AiMoveCommand(expedition.Revision,exposed.Id,13),10)]);
        Check(AiFleetSupply.CheckOrdinaryOrders(expedition,exposed,ai,outbound).Candidates.Single().Action is AiHoldCommand,
            "a routine order cannot take a ship beyond its protected homeward endurance");

        const string scenario="conquestfareast14";
        string PathFor(string path) => path.StartsWith("frontend/",StringComparison.Ordinal)
            ? Path.Combine(Path.GetDirectoryName(gameData)!,"wwwroot",path[9..]) : Path.Combine(gameData,path);
        var files=new[]{"original","client","legacy","rewrite"}.SelectMany(folder=>Directory.EnumerateFiles(
            Path.Combine(gameData,folder),"*",SearchOption.AllDirectories).Select(f=>Path.GetRelativePath(gameData,f).Replace('\\','/')))
            .Concat(["frontend/conquest-pages.json","frontend/city-names.json"]);
        var baseline=new ModBase(p=>File.ReadAllBytes(PathFor(p)),files,openRead:p=>File.OpenRead(PathFor(p)));
        var temporary=Directory.CreateTempSubdirectory("ew4-naval-test-");
        Ew4.Legacy.LegacyScenarioStart start;
        try
        {
            var prepared=StartupAssets.Prepare(baseline,temporary.FullName).Content;
            var battles=prepared.Files.Where(p=>p.StartsWith("original/",StringComparison.Ordinal) && p.EndsWith(".btl",StringComparison.Ordinal))
                .Select(p=>p[9..]);
            var content=new ClientContent(p=>prepared.Read(p.StartsWith("data/",StringComparison.Ordinal) ? "legacy/"+p[5..] : p),battles);
            start=content.Start(scenario,content.Battle(scenario).Factions.First().CountryId,null,null,null,20261210,24);
        }
        finally {temporary.Delete(true);}
        var live=start.Session.World;
        var map=new HexMap(live.Width,live.Height);
        foreach (var vessel in live.Units.Where(u=>u.Combatant.Profile.Category=="naval" && u.Support.FoodConsumption>0))
        {
            var network=NavalSupplyRoutes.For(live,vessel.Owner);
            var nearest=network.NearestPort(vessel,_=>true);
            if (nearest is not {Turns:>1} || map.Distance(vessel.Cell,nearest.Value.Port)<=2) continue;
            var empty=vessel with {Rations=0,RemainingMovement=vessel.ExtensionMovementLimit??vessel.Combatant.Profile.Movement};
            var exercise=live with {ActiveFaction=vessel.Owner,Units=live.Units.Select(u=>u.Id==empty.Id?empty:u).ToArray()};
            var action=AiFleetSupply.Plan(exercise,empty,start.Rules.Ai);
            if (action is not AiMoveCommand move) continue;
            var ledger=new RegionalFood.Ledger(exercise,exercise.Factions.Single(f=>f.Id==empty.Owner));
            var nearestAfter=NavalSupplyRoutes.For(exercise,empty.Owner).NearestPort(empty,p=>ledger.Total(ledger.Group(p))>0);
            if (nearestAfter is not {} destination || destination.Cost(move.Destination)>=destination.Cost(empty.Cell)) continue;
            var sailed=WorldActions.Move(exercise,exercise.Revision,empty.Id,move.Destination,start.Rules.Movement);
            Check(sailed.State.Units.Single(u=>u.Id==empty.Id).Cell==move.Destination,"East Asia return order executes");
            return new {checks,scenario,vessel=vessel.Id,origin=empty.Cell,next=move.Destination,port=destination.Port,
                eta=destination.Turns,errors=0};
        }
        throw new InvalidOperationException("Could not exercise an offshore ship returning in East Asia");
    }
}
