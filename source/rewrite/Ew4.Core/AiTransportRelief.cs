using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

internal sealed partial class AiSupplyRoute
{
    private readonly Dictionary<int,bool> departures=new();
    private readonly Dictionary<int,bool> beachMeals=new();
    private readonly Dictionary<int,long> fortRelief=new();
    private IReadOnlyDictionary<int,ReachableCell>? launchRange;
    // A transport with more than a land pack aboard can follow its existing expedition.
    private bool UseFieldRelief => embarked && need > 0 && unit.Rations <= RegionalFood.Capacity(unit,need,false);

    internal bool CanFeed(int cell)
    {
        long direct = budget.Available(cell);
        return direct >= need || UseFieldRelief && relayFood.Value.GetValueOrDefault(cell) >= need-direct;
    }

    // Reserve competing demand on a private ledger. Use the same port loading and transfer
    // rules as settlement, and build the four-step coverage once for all candidate positions.
    private Dictionary<int,long> ForecastRelays()
    {
        var result = new Dictionary<int,long>();
        var units = world.Units.ToArray();
        var army = Enumerable.Range(0,units.Length).Where(i => units[i].Owner == unit.Owner && units[i].Id != unit.Id)
            .OrderBy(i=>units[i].Id,StringComparer.Ordinal).ToArray();
        var donors = army.Where(i=>units[i].Rations > 0 &&
            (RegionalFood.ShipCapacity(units[i]) > 0 || RegionalFood.FortCapacity(units[i]) > 0)).ToArray();
        if (donors.Length == 0) return result;
        var unpaid = new Dictionary<string,long>();
        var meals = new AiFoodBudget(world,world.Factions.Single(f=>f.Id==unit.Owner),turns,unit,unpaid);
        var carriers = army.Where(i=>RegionalFood.Carries(world,units[i]) && RegionalFood.BaseNeed(units[i])>0)
            .OrderBy(i=>(decimal)units[i].Rations/RegionalFood.BaseNeed(units[i])).ToArray();
        foreach (int i in carriers)
        {
            var other = units[i];
            units[i] = other with { Rations=Math.Max(0,other.Rations-unpaid.GetValueOrDefault(other.Id)) };
        }
        var field = new RegionalFood.FieldRelays(world,unit.Owner,meals.Ledger,units,turns);
        field.FeedShips(army,() => RegionalFood.RefillPacks(world,meals.Ledger,units,army,meals.ConsumptionFactor));
        decimal ourDays = (decimal)unit.Rations/RegionalFood.BaseNeed(unit);
        foreach (int i in carriers)
        {
            var old = world.Units[i];
            decimal theirDays = (decimal)old.Rations/RegionalFood.BaseNeed(old);
            if (theirDays>ourDays || theirDays==ourDays && string.CompareOrdinal(old.Id,unit.Id)>0) break;
            if (units[i].Rations==0)
                field.Transfer(old.Cell,RegionalFood.Capacity(old,RegionalFood.BaseNeed(old)*meals.ConsumptionFactor,false),false,recipient:old.Id);
        }
        var routes = NavalSupplyRoutes.For(world,unit.Owner);
        var reachable=WorldActions.MovementRange(world,unit with {Transport=true},movement);
        foreach (int i in donors)
        {
            bool afloat=RegionalFood.ShipCapacity(units[i])>0;
            // A ship outside our movement range can sail away before we meet it. A fort
            // can be routed to over several turns; rendezvous with ships this turn only.
            long cargo=field.SpareFor(units[i],unit.Id);
            if (cargo<=0) continue;
            foreach (int cell in routes.RelayCoverage(units[i].Cell))
                if (!afloat || (cell==unit.Cell || reachable.ContainsKey(cell)) &&
                    (!world.Cells[cell].Terrain.Sea || unit.Rations<=2*need))
                {
                    result[cell]=checked(result.GetValueOrDefault(cell)+cargo);
                    if (!afloat) fortRelief[cell]=checked(fortRelief.GetValueOrDefault(cell)+cargo);
                }
        }
        return result;
    }

    internal bool CanBoard(WorldAiCommand order)
    {
        int cell=order switch { AiMoveCommand m=>m.Destination, AiStrategicCommand s=>s.Destination, _=>unit.Cell };
        if (embarked || need==0 || !world.Cells[cell].Terrain.Sea || unit.Rations>2*need) return true;
        launchRange??=WorldActions.MovementRange(world,unit with {Transport=true},movement);
        return launchRange.TryGetValue(cell,out var leg) && CanBoard(leg);
    }

    internal bool CanBoard(ReachableCell leg)
    {
        if (embarked || need==0 || !world.Cells[leg.Cell].Terrain.Sea || unit.Rations>2*need) return true;
        if (departures.TryGetValue(leg.Cell,out bool permitted)) return permitted;
        long cargo=RegionalFood.VoyageRations(world,unit with {Transport=true},leg.Path,turns);
        bool funded=cargo>2*need || budget.Available(leg.Cell)+relayFood.Value.GetValueOrDefault(leg.Cell)>=need;
        if (!funded)
        {
            // Boarding consumes this turn. An unpaid meal increases the existing hunger
            // streak, while a paid meal resets it before the first sailing turn.
            long futureTurns=cargo>=need ? cargo/need+2 : 2-unit.HungryTurns;
            funded=futureTurns>0 && ReachFoodAfterBoarding(leg.Cell,(int)futureTurns);
        }
        return departures[leg.Cell]=funded;
    }

    private bool ReachFoodAfterBoarding(int start,int turnsLeft)
    {
        var mover=unit with {Transport=true};
        var (cells,actor)=WorldActions.MovementContext(world,mover,movement);
        // Only static, funded ports and landing sites are multi-turn destinations.
        // A ship can provide a meal on the departure tile; it need not stay for later turns.
        var visited=new HashSet<int>{start};
        var frontier=new Queue<(int Cell,int Turns)>();
        frontier.Enqueue((start,turnsLeft));
        while (frontier.TryDequeue(out var entry))
        {
            var sailor=Movement.AtOrigin(actor with {Remaining=actor.FullBudget},cells[entry.Cell]);
            foreach (var reached in Movement.Reachable(map,cells,entry.Cell,sailor,movement.Search).Values)
            {
                int cell=reached.Cell;
                if (cell==entry.Cell || occupied.Contains(cell) || world.Cells[cell].Environment!=0) continue;
                if (budget.Available(cell)+fortRelief.GetValueOrDefault(cell)>=need && cell!=unit.Cell) return true;
                if (!cells[cell].Sea)
                {
                    if (cell!=unit.Cell && CanEatOnLanding(cell,entry.Cell)) return true;
                    continue;
                }
                if (entry.Turns>1 && visited.Add(cell)) frontier.Enqueue((cell,entry.Turns-1));
            }
        }
        return false;
    }

    private bool CanEatOnLanding(int cell,int water)
    {
        if (beachMeals.TryGetValue(cell,out bool available)) return available;
        var site=world.Cells[cell];
        available=false;
        if (TerritorialJurisdictions.IsCenter(site) && site.Owner!=unit.Owner && !occupied.Contains(cell))
        {
            // Project the actual capture. A defended, empty or inaccessible foreign town
            // cannot promise a meal merely because its hex is on the other shore.
            var aboard=unit with {Cell=water,Transport=true,RemainingMovement=unit.ExtensionMovementLimit??unit.Combatant.Profile.Movement};
            var approach=world with {Units=world.Units.Select(other=>other.Id==unit.Id?aboard:other).ToArray()};
            var range=WorldActions.MovementRange(approach,aboard,movement);
            if (range.ContainsKey(cell))
            {
                var captured=WorldActions.ProjectMove(approach,unit.Id,cell,movement,range).State;
                if (captured.Cells[cell].Owner==unit.Owner)
                    available=new AiFoodBudget(captured,captured.Factions.Single(f=>f.Id==unit.Owner),turns,unit).Available(cell)>=need;
            }
        }
        return beachMeals[cell]=available;
    }

    internal WorldAiCommand? SeekFood(int? objective)
    {
        if (!UseFieldRelief || !unit.Transport || unit.RemainingMovement<=0 || unit.Morale.Effective==-3) return null;
        long from=Distance(unit.Cell,true);
        decimal days=(decimal)unit.Rations/need;
        if (days>2 && days>=(decimal)from/Day+1) return null;
        var range=WorldActions.MovementRange(world,unit,movement);
        var choices=range.Keys.Append(unit.Cell).Distinct()
            .Where(i=>!occupied.Contains(i)&&world.Cells[i].Environment==0).ToArray();
        // A hostile supply centre may become our best refuge on entering it. Confirm ownership
        // and actual supplies in the projected world before diverting an expedition towards it.
        foreach (int cell in choices.Where(i=>!world.Cells[i].Terrain.Sea && world.Cells[i].Owner!=unit.Owner &&
                    TerritorialJurisdictions.IsCenter(world.Cells[i]))
                .OrderByDescending(i=>i==objective).ThenBy(i=>i))
        {
            var landed=WorldActions.ProjectMove(world,unit.Id,cell,movement,range).State;
            if (landed.Cells[cell].Owner!=unit.Owner) continue;
            var faction=landed.Factions.Single(f=>f.Id==unit.Owner);
            if (new AiFoodBudget(landed,faction,turns,unit).Available(cell)>=need)
                return new AiMoveCommand(world.Revision,unit.Id,cell);
        }
        // Morale reaches confusion after three missed meals. An unreachable relief
        // point cannot justify abandoning the ordinary advance towards shelter/land.
        long playableTurns=unit.Rations/need + 3 - unit.HungryTurns;
        if (from==long.MaxValue || (from+Day-1)/Day>playableTurns) return null;
        var next=choices.Select(i=>(Cell:i,Distance:Distance(i,true)))
            .Where(p=>p.Distance==0 || p.Distance<from)
            .OrderBy(p=>p.Distance)
            .ThenBy(p=>world.Cells[p.Cell].Terrain.Sea)
            .ThenByDescending(p=>budget.Available(p.Cell)>=need)
            .ThenBy(p=>objective is int goal ? map.Distance(p.Cell,goal) : 0)
            .ThenBy(p=>map.Distance(unit.Cell,p.Cell)).ThenBy(p=>p.Cell).DefaultIfEmpty((Cell:-1,Distance:0L)).First();
        if (next.Cell<0) return null;
        return next.Cell==unit.Cell ? new AiHoldCommand(world.Revision,unit.Id)
            : new AiMoveCommand(world.Revision,unit.Id,next.Cell);
    }
}
