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
        // Offshore operations must remain beyond the nine-cell replenishment perimeter.
        var army = basis.Units[1] with { Cell=12,Transport=true,Support=new() { FoodConsumption=2 },Rations=0,VoyageDays=15 };
        var ship = army with { Id="ship",Cell=11,Transport=false,VoyageDays=0,Rations=160,
            Combatant=army.Combatant with {Profile=army.Combatant.Profile with { Id="test.frigate",Category="naval" }} };
        var fort = army with { Id="fort",Cell=14,Transport=false,Support=new(),
            Combatant=army.Combatant with {Profile=army.Combatant.Profile with { Id="test.large_fortress.1",Category="fort" }} };
        var turn = new WorldTurnRules { Buildings=[new("port",1,new(0,0,0)),new("city",1,new(0,0,0))] };
        WorldState World(long portStock,params UnitState[] troops)
        {
            var cells = Enumerable.Range(0,18).Select(i=>new CellState { Owner="winner",
                Terrain=new() { Sea=i<13 }, BuildingKind=i==0?"port":null,BuildingLevel=i==0?1:0,
                StoredFood=i==0?portStock:0 }).ToArray();
            var w = basis with { Width=cells.Length,Height=1,Cells=cells,Round=2,Factions=basis.Factions.Select(f=>
                f.Id == "winner" ? f with { SupplyCapital=0,Resources=new(0,0,0) } : f).ToArray(),
                RegionalSupply=true,FoodRelayRules=true,PersistedSupplyStores=true,Units=troops };
            return w with { Jurisdictions=TerritorialJurisdictions.Create(w) };
        }
        WorldState Tick(WorldState w) => RegionalFood.Settle(w,w.Factions.Single(f=>f.Id=="winner"),turn);
        UnitState Find(WorldState w,string id) => w.Units.Single(u=>u.Id==id);

        var atSea = Tick(World(300,ship,army));
        Check(Find(atSea,ship.Id).Rations==148 && Find(atSea,army.Id).Rations==8 &&
            Find(atSea,army.Id).HungryTurns==0 && atSea.Cells[0].StoredFood==300,
            "underway ship eats two and transfers the ten-point land pack; two of those pay today's meal");
        var stranded = ship with { Id="distress",Cell=12,Rations=0,HungryTurns=3,HungerPenalty=3,Morale=new(0,0,-3) };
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
        var dockside = Tick(World(300,assigned with { Cell=9 },stranded));
        Check(Find(dockside,stranded.Id).Rations==4 && Find(dockside,ship.Id).Rations==112 &&
            Find(dockside,ship.Id).SupplyLoadingRound!=2,"an already provisioned escort can deliver at the edge of a port's footprint");
        var shoreFed = Tick(World(300,assigned,stranded with { Cell=8 }));
        Check(Find(shoreFed,stranded.Id).HungryTurns==0 && Find(shoreFed,ship.Id).Rations==118 &&
            shoreFed.Cells[0].StoredFood<300,"a ship already fed by a port makes no offshore emergency claim");
        var barrier = basis.Units[0] with { Cell=11 };
        var cut = Tick(World(300,assigned with { Cell=10 },stranded,barrier));
        Check(Find(cut,stranded.Id).Rations==0,"a hostile unit blocks an otherwise nearby relief ship");
        var isthmus = World(300,assigned with { Cell=10 },stranded);
        isthmus = isthmus with { Cells=isthmus.Cells.Select((c,i)=>i==11 ? c with { Terrain=new() { Sea=false } } : c).ToArray() };
        var acrossLand = Tick(isthmus);
        Check(Find(acrossLand,stranded.Id).Rations==0,"naval distress cargo cannot cross an intervening strip of land");
        var emptyPort = Tick(World(0,ship,army));
        Check(Find(emptyPort,ship.Id).Rations==158 && Find(emptyPort,army.Id).HungryTurns==1,
            "being able to berth at a dry port does not release the ship's reserves for another unit");
        var homeless = World(0,ship,army);
        homeless = Tick(homeless with { Cells=homeless.Cells.Select((c,i)=>i==0?c with { Owner="loser" }:c).ToArray() });
        Check(Find(homeless,ship.Id).Rations==158 && Find(homeless,army.Id).HungryTurns==1,
            "no permitted accessible return port keeps remaining stock aboard");
        var escort = ship with { Id="escort",Cell=10 };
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
        var block = basis.Units[0] with {Cell=12};
        var beyond = Tick(World(300,ship,army with { Cell=13,Transport=false },block));
        Check(Find(beyond,army.Id).Rations==0 && Find(beyond,ship.Id).Rations==158,
            "hostile occupation blocks an otherwise two-step shore relay");

        var beach = World(300,ship,army with { Rations=3 });
        var forecast = RegionalFood.LandingPreview(beach,beach.Units[1],[12,13]);
        var ashore = RegionalFood.Voyage(beach,beach with { Units=[ship,beach.Units[1] with { Cell=13 }] },beach.Units[1],[12,13]);
        Check(forecast is { Supplied:7,Carried:10 } && beach.Units[0].Rations==160 && Find(ashore,ship.Id).Rations==153
            && Find(ashore,army.Id).Rations==10 && Find(ashore,army.Id).LastSupplyRound==2,
            "landing preview is pure and the actual landing tops off the land pack exactly once");
        var stay = RegionalFood.Voyage(ashore,ashore,Find(ashore,army.Id),[13,14]);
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
        var withFort = World(300,ship,fort with {Rations=9},army with {Cell=16,Transport=false});
        var fortRelay = Tick(withFort);
        Check(Find(fortRelay,army.Id).Rations==7 && Find(fortRelay,fort.Id).Rations==100 && Find(fortRelay,ship.Id).Rations==58,
            "fort issues existing stock before filling, new ship-to-fort deliveries wait until the next turn");
        var works = fort with {Rations=9,Combatant=fort.Combatant with { ConstructionTurns=1 }};
        var building = Tick(World(300,ship,works,army with {Cell=16,Transport=false}));
        Check(Find(building,fort.Id).Rations==9 && Find(building,army.Id).Rations==0 && Find(building,ship.Id).Rations==158,
            "an unfinished fort neither accepts stores nor relays existing stocks");
        var isolatedPort = World(0,ship with {Cell=0,Rations=0});
        var island = isolatedPort.Cells.ToArray();
        island[15]=island[15] with { BuildingKind="city",BuildingLevel=1,StoredFood=300 };
        isolatedPort=isolatedPort with { Cells=island };
        isolatedPort=Tick(isolatedPort with { Jurisdictions=TerritorialJurisdictions.Create(isolatedPort) });
        Check(Find(isolatedPort,ship.Id).Rations==0 && isolatedPort.Cells[15].StoredFood==300,
            "a port cannot refill a ship from a disconnected district's physical stores");
        var landStore = World(300,fort with {Rations=172},army with {Cell=16,Transport=false});
        var depotCells=landStore.Cells.ToArray();
        depotCells[15]=depotCells[15] with { BuildingKind="city",BuildingLevel=1,StoredFood=30 };
        landStore=landStore with { Cells=depotCells };
        landStore=Tick(landStore with { Jurisdictions=TerritorialJurisdictions.Create(landStore) });
        Check(Find(landStore,army.Id).Rations==2 && Find(landStore,fort.Id).Rations==198 && landStore.Cells[15].StoredFood==0,
            "local current rations and ordinary field packs take precedence over fort storage");
        NavalReliefRoute Via(UnitState depot,int station,long stock,bool outbound=false) =>
            new(0,null,[new(depot.Id,station,stock,outbound)]);
        var stocked = fort with {Rations=50};
        var calling = ship with {Rations=10,ReliefRoute=Via(stocked,ship.Cell,30)};
        var call = Tick(World(0,calling,stocked));
        Check(Find(call,calling.Id) is {Rations:38,SupplyLoadingRound:2} &&
            Find(call,calling.Id).ReliefRoute!.Forts.Count==0 && Find(call,stocked.Id).Rations==20,
            "a tender eats two from its hold, then collects exactly thirty existing fort rations at its booked stop");
        var broke = Tick(World(0,calling with {Rations=0},stocked));
        Check(Find(broke,calling.Id) is {Rations:28,HungryTurns:0} && Find(broke,stocked.Id).Rations==20,
            "fort rations pay even the ship's unpaid meal before going in its hold");
        var offStation = Tick(World(0,calling with {Cell=10},stocked));
        Check(Find(offStation,calling.Id).Rations==8 && Find(offStation,stocked.Id).Rations==50 &&
            Find(offStation,calling.Id).ReliefRoute!.Forts.Count==1,"a fort pledge is not cargo before arriving");
        var tooEarly = Tick(World(0,calling with {ReliefRecipient=army.Id},stocked));
        Check(Find(tooEarly,calling.Id).Rations==8 && Find(tooEarly,stocked.Id).Rations==50,
            "a return-leg fort call cannot be cashed on the outward leg");
        var cutOff = Tick(World(0,calling,stocked,block with {Cell=13}));
        Check(Find(cutOff,calling.Id).Rations==8 && Find(cutOff,stocked.Id).Rations==50 &&
            Find(cutOff,calling.Id).ReliefRoute!.Forts.Count==0,"a newly blocked fort stop fails on arrival and leaves no projected credit");
        var seized = Tick(World(0,calling,stocked with {Owner=block.Owner}));
        Check(Find(seized,calling.Id).Rations==8 && Find(seized,stocked.Id).Rations==50,
            "a captured fort does not honor its earlier pledge");
        var underConstruction = Tick(World(0,calling,works with {Rations=50}));
        Check(Find(underConstruction,calling.Id).Rations==8 && Find(underConstruction,fort.Id).Rations==50,
            "a fort still under construction cannot provision a ship");
        var competition = Tick(World(0,calling,calling with {Id="second-tender",Cell=12,ReliefRoute=Via(stocked,12,30)},
            stocked with {Rations=35}));
        Check(Find(competition,calling.Id).Rations+Find(competition,"second-tender").Rations==51 &&
            Find(competition,stocked.Id).Rations==0,"two stale bookings cannot spend the same fort stock twice");
        var fieldPriority = Tick(World(0,calling,stocked with {Rations=11},army with {Cell=16,Transport=false}));
        Check(Find(fieldPriority,army.Id) is {Rations:8,HungryTurns:0} && Find(fieldPriority,calling.Id).Rations==9 &&
            Find(fieldPriority,stocked.Id).Rations==0,"the field army draws its pack ahead of a ship's fort call");
        var overflow = Tick(World(0,calling with {Rations=159},stocked));
        Check(Find(overflow,calling.Id).Rations==160 && Find(overflow,stocked.Id).Rations==47,
            "a scheduled load stops at hold capacity and leaves the unused rations in the fort");
        var dry = Tick(World(0,calling with {Rations=100},stocked with {Rations=0}));
        Check(Find(dry,calling.Id).Rations==98 && Find(dry,stocked.Id).Rations==0,
            "a failed fort call cannot fund itself by immediately unloading the same tender");
        var passing = Tick(World(300,ship with {ReliefRoute=new(0,null,[])},fort));
        Check(Find(passing,fort.Id).Rations==100 && Find(passing,ship.Id).Rations==58,
            "a returning ship can still relay true surplus to an unrelated coastal fort");
        var restricted = World(300,ship,army);
        long locked = 2L*(2+NavalSupplyRoutes.For(restricted,ship.Owner).ReturnTurns(ship,_=>false)!.Value);
        var partialCargo = Tick(restricted with {Units=[ship with {Rations=locked+5,ReliefRecipient=army.Id,
            ReliefRoute=new(0,null,[])},army]});
        Check(Find(partialCargo,ship.Id).Rations==locked && Find(partialCargo,ship.Id).ReliefRecipient==null &&
            Find(partialCargo,ship.Id).ReliefRoute?.ReturnPort==0 && Find(partialCargo,army.Id) is {Rations:1,HungryTurns:0},
            "the ship pays its current meal, parts with three rather than a full pack, and retains the live return budget");
        var raider = ship with {ReliefRecipient=army.Id,ReliefRoute=new(null,0,[])};
        var raid = World(0,raider,army);
        raid = raid with {Cells=raid.Cells.Select((c,i)=>i==0?c with {Owner=block.Owner}:c).ToArray()};
        var approach = NavalSupplyRoutes.For(raid,ship.Owner).RaidApproach(raider,0,new(),raider.Combatant.Profile.Movement)!.Value;
        long siegeStock = 2L*(approach.Turns+3);
        raider = raider with {Rations=siegeStock+5};
        raid = raid with {Units=[raider,army]};
        var sally = Tick(raid);
        Check(Find(sally,ship.Id).Rations==siegeStock && Find(sally,ship.Id).ReliefRoute?.RaidPort==0 &&
            Find(sally,army.Id).Rations==1,"actual field transfer protects the voyage to the empty enemy port plus three attack meals");
        var onLand = RegionalFood.Voyage(raid,raid with {Units=[raider,army with {Cell=13}]},army,[12,13]);
        Check(Find(onLand,ship.Id).Rations==siegeStock && Find(onLand,ship.Id).ReliefRecipient==null &&
            Find(onLand,army.Id).Rations==5,"landing unloads only cargo above the same attack reserve");
        return count;
    }
}
