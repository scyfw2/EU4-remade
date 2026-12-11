using Ew4.Core;

internal static class PortReliefChecks
{
    internal static int Run()
    {
        int count=0;
        void Check(bool passed,string description)
        {
            if (!passed) throw new InvalidOperationException("Port relief: "+description);
            count++;
        }
        var basis=WorldChecks.Example();
        var unit=basis.Units[1] with {Support=new(){FoodConsumption=1},RemainingMovement=2};
        UnitState Patient(string id,int cell,long food=4) => unit with {Id=id,Cell=cell,Transport=true,Rations=food};
        UnitState Ship(string id,int cell,long food=80) => unit with {Id=id,Cell=cell,Rations=food,
            Combatant=unit.Combatant with {Profile=unit.Combatant.Profile with {Category="naval",Movement=2,Grade="0"}}};
        WorldState Sea((int Cell,long Food)[] ports,params UnitState[] units)
        {
            var sites=ports.ToDictionary(p=>p.Cell,p=>p.Food);
            var cells=Enumerable.Range(0,31).Select(i=>new CellState {Terrain=new(){Sea=true},
                Owner=sites.ContainsKey(i)?unit.Owner:null,BuildingKind=sites.ContainsKey(i)?"port":null,
                BuildingLevel=sites.ContainsKey(i)?1:0,StoredFood=sites.GetValueOrDefault(i)}).ToArray();
            // The west coast has one actual land district. Its two adjacent naval berths
            // therefore share a store group, while a port at the eastern end stays isolated.
            var coast=Enumerable.Range(0,31).Select(i=>new CellState {Terrain=new(){Active=i<2},
                Owner=i<2?unit.Owner:null,BuildingKind=i==0?"city":null,BuildingLevel=i==0?1:0});
            var w=basis with {Width=cells.Length,Height=2,Round=2,RegionalSupply=true,PersistedSupplyStores=true,
                Units=units,Cells=cells.Concat(coast).ToArray(),Factions=basis.Factions.Select(f=>f with {Survival=new(true,true,[]),
                    FoodMirror=f.Resources.Food,ReserveFood=0}).ToArray()};
            var districts=Enumerable.Range(0,w.Cells.Count).Select(i=>i is 31 or 32 ? 31 : -1).ToArray();
            return w with {Jurisdictions=TerritorialJurisdictions.FromAssignments(w,districts)};
        }
        var ai=new WorldAiRules();
        AiPortRelief Plan(WorldState w) => AiPortRelief.For(w,unit.Owner,ai);
        var west=Ship("west",0);
        var east=Ship("east",30);
        var first=Patient("first",9);
        var second=Patient("second",21);
        var w=Sea([(0,200),(30,200)],first,second,west,east);
        var board=Plan(w);
        Check(board.ForShip(west.Id)?.Recipient==first.Id && board.ForShip(east.Id)?.Recipient==second.Id &&
            !board.HasUnassignedRequests,"two ports dispatch their nearest hulls to distinct transports");
        var sailed=west with {Cell=3,ReliefPort=0,ReliefRecipient=first.Id};
        var competitor=east with {Cell=7};
        var continuing=Plan(w with {Round=3,Units=[first,competitor,sailed]});
        Check(continuing.ForShip(west.Id)?.Recipient==first.Id && continuing.ForShip(east.Id)==null,
            "a still-viable voyage retains its job when a closer ship appears next turn");
        Check(!Plan(w with {Units=[first with {Rations=5},west]}).IsClaimed(first.Id),
            "a transport carrying exactly five normal meals does not call for help");
        var centered=Plan(w with {Units=[first with {Cell=0,Rations=0},west]});
        Check(!centered.IsClaimed(first.Id) && !centered.HasUnassignedRequests,"a funded port directly feeds a transport");
        var blocked=w with {Units=[first,west,basis.Units[0] with {Cell=4}]};
        Check(Plan(blocked).ForShip(west.Id)==null,"a sea blockade prevents dispatch despite geometric proximity");
        var cluster=Plan(w with {Units=[west,first with {Cell=11,Rations=1},second with {Cell=9}]});
        Check(cluster.IsClaimed(first.Id) && cluster.IsClaimed(second.Id) && !cluster.HasUnassignedRequests,
            "carried surplus at a common rendezvous covers a second transport without requiring another hull");

        var prototype=Ship("frigate",0,0);
        IReadOnlyList<AiPortRelief.Assignment> Build(WorldState state,params int[] ports) =>
            Plan(state).BuildRequests(ports.Select(p=>(p,prototype with {Cell=p})).ToArray());
        Check(Build(Sea([(0,100),(30,0)],first,second),0,30).Select(a=>a.Port).SequenceEqual([0]),
            "an isolated port cannot spend another port's stock");
        var close=second with {Cell=11};
        var rich=Sea([(0,100),(1,0)],first,close);
        Check(Build(rich,0,1).Count==2,"neighboring ports can commission two vessels for distinct cargoes");
        var thin=Sea([(0,18),(1,0)],first,close);
        Check(Build(thin,0,1).Count==1 && Build(thin with {Units=[first]},1).Count==1,
            "either connected port can spend a shared stock, but the same food cannot launch two ships");
        var hungryGarrison=Patient("garrison",0,0) with {Support=new(){FoodConsumption=18}};
        Check(Build(thin with {Units=[first,hungryGarrison]},0,1).Count==0,
            "the local garrison's meal is reserved ahead of relief construction");
        Check(Build(Sea([(0,200)],first,Ship("almostReady",0,0) with {ReliefRecipient=first.Id,ReliefPort=0,
            Combatant=west.Combatant with {ConstructionTurns=1}}),0).Count==0,
            "a committed hull still fitting out covers its request without a duplicate order");
        var actual=Plan(w with {Units=[west with {ReliefRecipient=first.Id,ReliefPort=0},first]});
        Check(actual.HasCommittedRescue(first.Id) && !board.HasCommittedRescue(first.Id),
            "only an already accepted ship assignment suspends the starvation clock");

        // Exact thresholds for an expedition whose only safe port is behind it.
        var raidWorld=Sea([(0,0),(20,0)],west with {Cell=5},Patient("raid-patient",19));
        raidWorld=raidWorld with {Cells=raidWorld.Cells.Select((c,i)=>i==20 ? c with {Owner=basis.Units[0].Owner} : c).ToArray()};
        var vessel=raidWorld.Units[0];
        var sailing=NavalSupplyRoutes.For(raidWorld,unit.Owner);
        var rules=ai.Movement.Search;
        var direct=NavalVoyage.Find(raidWorld,vessel,15,5,rules,2,1,_=>false,80,new Dictionary<UnitState,long>(),false)!;
        var raid=NavalVoyage.Find(raidWorld,vessel,15,5,rules,2,1,_=>false,80,new Dictionary<UnitState,long>(),true)!;
        Check(direct.Route.ReturnPort==0 && raid.Route.RaidPort==20 && raid.Required<direct.Required &&
            raid.Required==5+sailing.SailingTo(vessel,15,rules,2)!.Value.Turns+
            sailing.SailingTo(vessel with {Cell=15},20,rules,2)!.Value.Turns+3,
            "capture voyage costs the outbound leg, cargo, sailing to hostile port and three ship meals");
        AiPortRelief.Assignment? AtStock(long stock) => Plan(raidWorld with {Units=[vessel with {Rations=stock},raidWorld.Units[1]]}).ForShip(vessel.Id);
        Check(AtStock(direct.Required)?.Route?.ReturnPort==0 && AtStock(raid.Required)?.Route?.RaidPort==20 &&
            AtStock(raid.Required-1)==null,"return first, then exactly funded raid; no departure below both budgets");

        UnitState Fort(string name,int column,long food) => unit with {Id=name,Cell=31+column,Rations=food,
            Combatant=unit.Combatant with {Profile=unit.Combatant.Profile with {Id="test.large_fortress.1",Category="fort"}}};
        var mid=Fort("mid",12,12);
        var near=Fort("near",23,7);
        var inbound=west with {Cell=30,Rations=4};
        var coast=Sea([(0,0)],inbound,near,mid);
        coast=coast with {Cells=coast.Cells.Select((c,i)=>i==near.Cell || i==mid.Cell ? c with {Owner=unit.Owner,Terrain=new()} : c).ToArray()};
        var cache=NavalSupplyRoutes.For(coast,unit.Owner);
        var via=cache.FortReturn(inbound,rules,2,1,_=>false);
        Check(via is {ReturnPort:0,Forts.Count:2} && via.Forts.All(c=>!c.BeforeDelivery && c.Rations>0) &&
            via.Forts.Select(c=>c.FortId).SequenceEqual([near.Id,mid.Id]),"a two-fort return uses each actual store once");
        var rival=west with {Cell=1,Id="returning-peer",ReliefRoute=via};
        var busy=coast with {Units=[inbound,near,mid,rival]};
        Check(NavalSupplyRoutes.For(busy,unit.Owner).FortReturn(inbound,rules,2,1,_=>false)==null,
            "a second ship cannot promise the fort rations already reserved by the first");
        var sourceCalls=via!.Forts.ToArray();
        var frozen=new NavalReliefRoute(0,null,sourceCalls);
        sourceCalls[0]=sourceCalls[0] with {Rations=0};
        var copy=System.Text.Json.JsonSerializer.Deserialize<NavalReliefRoute>(System.Text.Json.JsonSerializer.Serialize(frozen))!;
        Check(copy.Forts.SequenceEqual(via.Forts) && copy.Valid(coast.Cells.Count) && frozen.Forts[0].Rations>0 &&
            (frozen with {Forts=sourceCalls}).Forts[0].Rations==0,"saved and copied fort reservations are isolated from mutable input");
        Check(!new NavalReliefRoute(-1,null,[]).Valid(coast.Cells.Count) &&
            !new NavalReliefRoute(0,20,[]).Valid(coast.Cells.Count) &&
            !new NavalReliefRoute(0,null,[via.Forts[0],via.Forts[0]]).Valid(coast.Cells.Count) &&
            !new NavalReliefRoute(0,null,sourceCalls).Valid(coast.Cells.Count),"invalid destinations, repeated forts or nonpositive cargo reject");
        var refuge=Sea([(0,500),(27,0)],inbound);
        var nearHome=NavalSupplyRoutes.For(refuge,unit.Owner).NearestRefuge(inbound,p=>p==0,rules,2);
        Check(nearHome?.Port==27,"a distant funded harbour never hides a nearer reachable home port");
        var arriving=west with {Cell=29,Rations=0};
        var full=Fort("arrival",26,40);
        var approach=Sea([(0,0)],arriving,full);
        approach=approach with {Cells=approach.Cells.Select((c,i)=>i==full.Cell ? c with {Terrain=new()} : c).ToArray()};
        var meal=NavalSupplyRoutes.For(approach,unit.Owner).FortReturn(arriving,rules,2,1,_=>false);
        Check(meal?.Forts.First().Rations>=16,"a fort within immediate contact can pay the empty ship's arrival meal");
        return count;
    }
}
