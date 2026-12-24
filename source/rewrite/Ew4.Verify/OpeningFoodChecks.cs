using Ew4.Core;
using Ew4.Client;
using Ew4.Persistence;

internal static class OpeningFoodChecks
{
    internal static int Run()
    {
        int checks = 0;
        void Check(bool yes, string message)
        {
            if (!yes) throw new InvalidOperationException("Opening food: " + message);
            checks++;
        }
        var basis = WorldChecks.Example();
        var army = basis.Units[1] with { Cell=3, Support=new() { FoodConsumption=2 }, Veterancy="2" };
        var ship = army with { Id="ship", Cell=7, Combatant=army.Combatant with {
            Profile=army.Combatant.Profile with { Category="naval", Id="ew4.unit.test.frigate.0" } } };
        UnitState Fort(string kind, int cell) => army with { Id=kind, Cell=cell, Combatant=army.Combatant with {
            Profile=army.Combatant.Profile with { Category="fort", Id="ew4.unit.test."+kind+".0" } } };
        var units = new[]{ army, ship, army with { Id="transport", Cell=6, Transport=true },
            Fort("small_fortress",0), Fort("fortress",1), Fort("large_fortress",2), Fort("coastal_fort",4) };
        var sites=Enumerable.Range(0,8).Select(i=>new CellState { Owner=army.Owner, Terrain=new() { Sea=i>=6 },
            BuildingKind=i==6?"port":i is 0 or 5?"city":null, BuildingLevel=i==6?3:i is 0 or 5?1:0 }).ToArray();
        var w=basis with { Width=8, Height=1, Cells=sites, Units=units, Factions=basis.Factions.Select(f=>f with {
            Capital=f.Id==army.Owner?new(0):null, Resources=new(0,0,f.Id==army.Owner?10:19) }).ToArray() };
        w=w with { Jurisdictions=TerritorialJurisdictions.FromAssignments(w,[0,0,0,0,5,5,-1,-1]) };
        var issued=RegionalFood.Initialize(w);
        UnitState Find(WorldState world,string id) => world.Units.Single(u=>u.Id==id);
        Check(Find(issued,army.Id).Rations==12 && Find(issued,"transport").Rations==34
            && Find(issued,"ship").Rations==160, "full land, embarked and ship rations issued despite an insufficient budget");
        Check(issued.Units.All(u=>u.HungerPenalty==0) && issued.Cells.All(c=>c.StoredFood==0)
            && issued.Factions.Single(f=>f.Id==army.Owner).Resources.Food==10,"free initial packs leave the separate treasury intact");
        var exile=issued.Factions.Single(f=>f.Id!=army.Owner);
        Check(exile.ReserveFood==0 && exile.Resources.Food==19,"a faction without a district keeps its undistributed budget");
        Check(units.Skip(3).Select(RegionalFood.FortCapacity).SequenceEqual(new long[]{60,100,200,0})
            && issued.Units.Skip(3).All(u=>u.Rations==RegionalFood.FortCapacity(u)), "the three classes of forts start full and the coastal battery has no warehouse");
        var logistics=ship with { CommanderId="officer", Combatant=ship.Combatant with { Skills=[Ew4Combat.Skill(22)] } };
        Check(RegionalFood.ShipCapacity(logistics)==200 && RegionalFood.ShipCapacity(ship)==160,"one logistics commander grants twenty extra days");
        var surplus=RegionalFood.Initialize(w with { Factions=w.Factions.Select(f=>f with { Resources=new(0,0,231) }).ToArray() });
        Check(surplus.Cells.All(c=>c.StoredFood==0) && surplus.Factions.All(f=>f.Resources.Food==231)
            && surplus.Units.Sum(u=>u.Rations)==566, "initial rations do not consume national funds");
        var newlyBuilt=surplus with { Units=surplus.Units.Append(ship with { Id="new.ship",Cell=6,Rations=0 }).ToArray() };
        var commissioned=RegionalFood.EquipRecruit(newlyBuilt,"new.ship");
        Check(Find(commissioned,"new.ship").Rations==0 && commissioned.Cells.Sum(c=>c.StoredFood)==0 && commissioned.Factions.All(f=>f.Resources.Food==231),
            "a ship commissioned mid-game waits for port loading without granting free food or charging the docks twice");
        var editorLayout=RegionalFood.AllocateOpeningFood(surplus with { Units=surplus.Units.Where(u=>u.Id!="ship").ToArray() });
        Check(editorLayout.Cells.Sum(c=>c.StoredFood)==0 && editorLayout.Units.Sum(u=>u.Rations)==406 && editorLayout.Factions.All(f=>f.Resources.Food==231),
            "changing an opening deployment reapportions the original budget exactly once");
        var depleted=surplus with { Units=surplus.Units.Select(u=>u.Id=="ship"?u with { Rations=13,SupplyLoadingRound=1 }:u).ToArray() };
        var snapshot=RegionalFood.Initialize(WorldSave.Decode(WorldSave.Encode(depleted),depleted.ContentRevision),surplus);
        Check(Find(snapshot,"ship").Rations==13 && Find(snapshot,"ship").SupplyLoadingRound==1
            && snapshot.Cells[0].StoredFood==0,"reopening a simulated snapshot preserves depleted and reloading ships");
        var old=depleted with { PersistedSupplyStores=false,RegionalSupply=false,FoodRelayRules=false,
            Cells=sites, Units=[army with { Rations=1 },ship with { NavalReserveDays=2.5m }] };
        var restored=RegionalFood.Initialize(old,surplus);
        Check(Find(restored,army.Id).Rations==1 && Find(restored,"ship").Rations==5,"old non-regional saves migrate without issuing new army packs");
        var thirds=RegionalFood.Initialize(old with {Units=[ship with {Support=new() {FoodConsumption=3},NavalReserveDays=1m/3}]},surplus);
        Check(Find(thirds,"ship").Rations==1,"legacy fractional endurance preserves a whole food point after decimal rounding");
        var beforeLanding = depleted with { Units=[army with { Cell=6, Transport=true, VoyageDays=15, Rations=2 },
            ship with {Rations=90}], ActiveFaction=army.Owner };
        var afterLanding = beforeLanding with { Units=[beforeLanding.Units[0] with { Cell=4, VoyageDays=0, Rations=12,
            LastSupplyRound=beforeLanding.Round },beforeLanding.Units[1] with {Rations=80}] };
        var history = new MovementHistory();
        history.Record(beforeLanding,afterLanding,army.Id,[6,4]);
        var reloaded = new MovementHistory();
        reloaded.Load(history.Save(),afterLanding);
        var undo = reloaded.Undo(afterLanding,army.Id).Change.State;
        Check(Find(undo,army.Id).Rations==2 && Find(undo,army.Id).VoyageDays==15 && Find(undo,army.Id).LastSupplyRound==0
            && Find(undo,"ship").Rations==90, "undo restores both holds and the shore party's eligibility after loading saved movement history");
        return checks;
    }
}
