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
