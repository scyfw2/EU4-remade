using Ew4.Client;
using Ew4.Core;
using Ew4.Mods;

internal static class FleetRoutingChecks
{
    internal static object Run(string gameData)
    {
        int checks=0;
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
        Check(routes.NearbyPorts(6).SequenceEqual([11,0]) && routes.NearbyPorts(7).SequenceEqual([11]),
            "six sea cells including port aura edge");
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
        var ai=new WorldAiRules{ExperienceLevels=new Dictionary<string,int>{{"0",0}},Tactics=new(){Grades=new Dictionary<string,float>{{"0",1}}}};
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
