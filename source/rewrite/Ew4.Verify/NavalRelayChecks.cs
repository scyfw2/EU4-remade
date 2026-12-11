using Ew4.Core;

internal static class NavalRelayChecks
{
    internal static int Run()
    {
        int count = 0;
        void Check(bool success,string rule)
        {
            if (!success) throw new InvalidOperationException("Naval relay: "+rule);
            count++;
        }
        var basis = WorldChecks.Example();
        var army = basis.Units[1] with { Cell=9,Transport=true,Support=new() { FoodConsumption=2 },Rations=0,VoyageDays=15 };
        var ship = army with { Id="ship",Cell=8,Transport=false,VoyageDays=0,Rations=160,
            Combatant=army.Combatant with {Profile=army.Combatant.Profile with { Id="test.frigate",Category="naval" }} };
        var fort = army with { Id="fort",Cell=11,Transport=false,Support=new(),
            Combatant=army.Combatant with {Profile=army.Combatant.Profile with { Id="test.large_fortress.1",Category="fort" }} };
        var turn = new WorldTurnRules { Buildings=[new("port",1,new(0,0,0)),new("city",1,new(0,0,0))] };
        WorldState World(long portStock,params UnitState[] troops)
        {
            var cells = Enumerable.Range(0,18).Select(i=>new CellState { Owner="winner",
                Terrain=new() { Sea=i<10 }, BuildingKind=i==0?"port":null,BuildingLevel=i==0?1:0,
                StoredFood=i==0?portStock:0 }).ToArray();
            var w = basis with { Width=cells.Length,Height=1,Cells=cells,Round=2,Factions=basis.Factions.Select(f=>
                f.Id == "winner" ? f with { SupplyCapital=0,FoodMirror=portStock,Resources=new(0,0,portStock) } : f).ToArray(),
                RegionalSupply=true,FoodRelayRules=true,PersistedSupplyStores=true,Units=troops };
            return w with { Jurisdictions=TerritorialJurisdictions.Create(w) };
        }
        WorldState Tick(WorldState w) => RegionalFood.Settle(w,w.Factions.Single(f=>f.Id=="winner"),turn);
        UnitState Find(WorldState w,string id) => w.Units.Single(u=>u.Id==id);

        var atSea = Tick(World(300,ship,army));
        Check(Find(atSea,ship.Id).Rations==148 && Find(atSea,army.Id).Rations==8 &&
            Find(atSea,army.Id).HungryTurns==0 && atSea.Cells[0].StoredFood==300,
            "underway ship eats two and transfers the ten-point land pack; two of those pay today's meal");
        var stranded = ship with { Id="distress",Cell=9,Rations=0,HungryTurns=3,HungerPenalty=3,Morale=new(0,0,-3) };
        var assigned = ship with { ReliefRecipient=stranded.Id,ReliefPort=0,Rations=120 };
        var rescue = Tick(World(300,assigned,stranded));
        Check(Find(rescue,stranded.Id) is { Rations:4,HungryTurns:0,HungerPenalty:0,LastSupplyRound:2 } &&
            Find(rescue,ship.Id) is { Rations:112,ReliefRecipient:null } && rescue.Cells[0].StoredFood==300,
            "an assigned escort spends six actual rations for the stranded ship's meal and two return meals");
        var once = Tick(rescue with { Round=3 });
        Check(Find(once,stranded.Id).Rations==2 && Find(once,ship.Id).Rations==110,
            "the next meal comes out of the rescued ship's own two-day reserve");
        var unrelated = stranded with { Morale=new(-3,3,-3) };
        var excluded = Tick(World(300,assigned,unrelated));
        Check(Find(excluded,stranded.Id).Rations==0 && Find(excluded,ship.Id).Rations==118,
            "combat confusion that persists without hunger cannot claim emergency ship cargo");
        var unassigned = Tick(World(300,ship,stranded));
        Check(Find(unassigned,stranded.Id).Rations==0 && Find(unassigned,ship.Id).Rations==158,
            "routine ship-to-ship refuelling remains unavailable");
        var shortDonor = Tick(World(300,assigned with { Rations=6 },stranded));
        Check(Find(shortDonor,stranded.Id).Rations==0 && Find(shortDonor,ship.Id).Rations==4,
            "a rescue cannot spend the escort's protected return rations");
        var dockside = Tick(World(300,assigned with { Cell=6 },stranded));
        Check(Find(dockside,stranded.Id).Rations==4 && Find(dockside,ship.Id).Rations==112 &&
            Find(dockside,ship.Id).SupplyLoadingRound!=2,"an already provisioned escort can deliver at the edge of a port's footprint");
        var shoreFed = Tick(World(300,assigned,stranded with { Cell=5 }));
        Check(Find(shoreFed,stranded.Id).HungryTurns==0 && Find(shoreFed,ship.Id).Rations==118 &&
            shoreFed.Cells[0].StoredFood<300,"a ship already fed by a port makes no offshore emergency claim");
        var barrier = basis.Units[0] with { Cell=8 };
        var cut = Tick(World(300,assigned with { Cell=7 },stranded,barrier));
        Check(Find(cut,stranded.Id).Rations==0,"a hostile unit blocks an otherwise nearby relief ship");
        var isthmus = World(300,assigned with { Cell=7 },stranded);
        isthmus = isthmus with { Cells=isthmus.Cells.Select((c,i)=>i==8 ? c with { Terrain=new() { Sea=false } } : c).ToArray() };
        var acrossLand = Tick(isthmus);
        Check(Find(acrossLand,stranded.Id).Rations==0,"naval distress cargo cannot cross an intervening strip of land");
        var emptyPort = Tick(World(0,ship,army));
        Check(Find(emptyPort,ship.Id).Rations==148 && Find(emptyPort,army.Id).Rations==8,
            "an accessible empty port remains a possible destination for the protected return rations");
        var homeless = World(0,ship,army);
        homeless = Tick(homeless with { Cells=homeless.Cells.Select((c,i)=>i==0?c with { Owner="loser" }:c).ToArray() });
        Check(Find(homeless,ship.Id).Rations==158 && Find(homeless,army.Id).HungryTurns==1,
            "no permitted accessible return port keeps remaining stock aboard");
        var escort = ship with { Id="escort",Cell=7 };
        var pair = World(300,escort,ship,army);
        var sailing = NavalSupplyRoutes.For(pair,"winner");
        long reserve(UnitState vessel) => 2L*(sailing.ReturnTurns(vessel,_=>true)!.Value+2);
        long firstReturn = reserve(escort), secondReturn = reserve(ship);
        pair = Tick(pair with { Units=[escort with {Rations=firstReturn+7},ship with {Rations=secondReturn+7},army] });
        Check(Find(pair,escort.Id).Rations==firstReturn && Find(pair,ship.Id).Rations==secondReturn
            && Find(pair,army.Id).Rations==8,"two escorts pool ten points; each keeps its own actual return journey plus two days");
        var overlap = Tick(World(300,ship,army with { Rations=4 }));
        Check(Find(overlap,ship.Id).Rations==158 && Find(overlap,army.Id).Rations==2,
            "an expedition with provisions still in its pack draws no cargo");
        var block = basis.Units[0] with {Cell=9};
        var beyond = Tick(World(300,ship,army with { Cell=10,Transport=false },block));
        Check(Find(beyond,army.Id).Rations==0 && Find(beyond,ship.Id).Rations==158,
            "hostile occupation blocks an otherwise two-step shore relay");

        var beach = World(300,ship,army with { Rations=3 });
        var forecast = RegionalFood.LandingPreview(beach,beach.Units[1],[9,10]);
        var ashore = RegionalFood.Voyage(beach,beach with { Units=[ship,beach.Units[1] with { Cell=10 }] },beach.Units[1],[9,10]);
        Check(forecast is { Supplied:7,Carried:10 } && beach.Units[0].Rations==160 && Find(ashore,ship.Id).Rations==153
            && Find(ashore,army.Id).Rations==10 && Find(ashore,army.Id).LastSupplyRound==2,
            "landing preview is pure and the actual landing tops off the land pack exactly once");
        var stay = RegionalFood.Voyage(ashore,ashore,Find(ashore,army.Id),[10,11]);
        Check(Find(stay,ship.Id).Rations==153,"subsequent movement inland cannot receive landing cargo again");

        foreach (var (dock,duration) in new[] {(0,2),(2,5)})
        {
            var unloaded = World(300,ship with { Cell=dock,Rations=0 },army with { Cell=3 });
            for (int t=0;t<duration;t++)
            {
                unloaded = Tick(unloaded with { Round=2+t });
                Check(Find(unloaded,ship.Id).Rations==160*(t+1)/duration &&
                    Find(unloaded,ship.Id).SupplyLoadingRound==unloaded.Round && Find(unloaded,army.Id).Rations==0,
                    "net "+duration+"-turn refit, no dispatch during loading, turn "+(t+1));
            }
            Check(unloaded.Cells[0].StoredFood==300-160-2*duration,"only actual port stock funds refit and current meals");
        }

        var half = Tick(World(300,ship with {Cell=2,Rations=80}));
        Check(Find(half,ship.Id).Rations==112 && half.Cells[0].StoredFood==266,
            "a half-full ship in harbour waters can immediately refill at the five-turn rate");
        var scarce = Tick(World(4,ship with {Cell=0,Rations=0}));
        Check(Find(scarce,ship.Id).Rations==2 && scarce.Cells[0].StoredFood==0 && Find(scarce,ship.Id).HungryTurns==0,
            "four physical food pays the ship's current meal and leaves only two points of stock");
        WorldState Harbour(long stock,params UnitState[] occupants)
        {
            var w = World(stock,occupants);
            w = w with { Cells = w.Cells.Select((c,i) => c with { Terrain = c.Terrain with { Sea=i<2 } }).ToArray() };
            return w with { Jurisdictions=TerritorialJurisdictions.Create(w) };
        }
        var ashoreTroop = army with { Cell=2,Transport=false,Rations=1 };
        var inPort = ship with { Cell=0,Rations=0 };
        foreach (var (stock,fieldPack,cargo,hungry) in new[] { (2,1,0,1),(4,1,0,0),(7,1,3,0),(8,1,4,0),
            (9,2,4,0),(10,3,4,0),(11,3,5,0) })
        {
            var w = Harbour(stock,ashoreTroop,inPort);
            var budget = new AiFoodBudget(w,w.Factions.Single(f=>f.Id=="winner"),turn);
            Check(budget.FleetLoadingStock(0)==stock-2,"port forecast deducts the land meal, never the land pack");
            var settled = Tick(w);
            Check(Find(settled,army.Id).Rations==fieldPack && Find(settled,ship.Id).Rations==cargo &&
                Find(settled,ship.Id).HungryTurns==hungry && settled.Cells[0].StoredFood==0,
                $"shared store {stock}: land meal, ship meal, two sailing days, land pack, then ship cargo");
        }
        var peer = inPort with { Id="peer",Cell=1 };
        var both = Tick(Harbour(6,ashoreTroop,inPort,peer));
        Check(Find(both,inPort.Id).HungryTurns==0 && Find(both,peer.Id).HungryTurns==0 &&
            Find(both,inPort.Id).Rations==0 && Find(both,peer.Id).Rations==0,
            "one ship cannot take reserve food before another can eat");
        both = Tick(Harbour(10,ashoreTroop,inPort,peer));
        Check(Find(both,inPort.Id).Rations==2 && Find(both,peer.Id).Rations==2 &&
            Find(both,army.Id).Rations==1,"both ships receive one day before either receives its second day");
        var offer = new RecruitmentOffer { Id="frigate",Template=inPort.Combatant,Support=inPort.Support };
        foreach (int stock in new[] { 10,12 })
        {
            var w=Harbour(stock,ashoreTroop,inPort);
            var f=w.Factions.Single(f=>f.Id=="winner");
            var budget=new AiFoodBudget(w,f,turn,reserveFleetRelief:true);
            Check(budget.CanRecruit(w,f,offer,0,0,false)==(stock==12) && w.Cells[0].StoredFood==stock,
                "recruitment protects next turn's emergency loading without spending the real port store");
        }
        var justFull = Tick(World(300,ship with {Cell=2,SupplyLoadingRound=1},army with { Cell=3 }));
        Check(Find(justFull,ship.Id).Rations==148 && Find(justFull,ship.Id).SupplyLoadingRound==0 &&
            Find(justFull,army.Id).Rations==8,"a ship already full at turn start resumes relaying without perpetual loading");
        var fortSource = Tick(World(300,ship,fort));
        Check(Find(fortSource,fort.Id).Rations==100 && Find(fortSource,ship.Id).Rations==58,
            "fort receives at most one hundred cargo from its supply ship after its own meal");
        var withFort = World(300,ship,fort with {Rations=9},army with {Cell=13,Transport=false});
        var fortRelay = Tick(withFort);
        Check(Find(fortRelay,army.Id).Rations==7 && Find(fortRelay,fort.Id).Rations==100 && Find(fortRelay,ship.Id).Rations==58,
            "fort issues existing stock before filling, new ship-to-fort deliveries wait until the next turn");
        var works = fort with {Rations=9,Combatant=fort.Combatant with { ConstructionTurns=1 }};
        var building = Tick(World(300,ship,works,army with {Cell=13,Transport=false}));
        Check(Find(building,fort.Id).Rations==9 && Find(building,army.Id).Rations==0 && Find(building,ship.Id).Rations==158,
            "an unfinished fort neither accepts stores nor relays existing stocks");
        var isolatedPort = World(0,ship with {Cell=0,Rations=0});
        var island = isolatedPort.Cells.ToArray();
        island[15]=island[15] with { BuildingKind="city",BuildingLevel=1,StoredFood=300 };
        isolatedPort=isolatedPort with { Cells=island };
        isolatedPort=Tick(isolatedPort with { Jurisdictions=TerritorialJurisdictions.Create(isolatedPort) });
        Check(Find(isolatedPort,ship.Id).Rations==0 && isolatedPort.Cells[15].StoredFood==300,
            "a port cannot refill a ship from a disconnected district's physical stores");
        var landStore = World(300,fort with {Rations=172},army with {Cell=13,Transport=false});
        var depotCells=landStore.Cells.ToArray();
        depotCells[12]=depotCells[12] with { BuildingKind="city",BuildingLevel=1,StoredFood=30 };
        landStore=landStore with { Cells=depotCells };
        landStore=Tick(landStore with { Jurisdictions=TerritorialJurisdictions.Create(landStore) });
        Check(Find(landStore,army.Id).Rations==2 && Find(landStore,fort.Id).Rations==198 && landStore.Cells[12].StoredFood==0,
            "local current rations and ordinary field packs take precedence over fort storage");
        return count;
    }
}
