using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

// A private forecast for one decision. Reserving meals never writes stocks or packs to the game.
internal sealed class AiFoodBudget
{
    internal readonly RegionalFood.Ledger Ledger;
    internal SupplyNetwork Network => Ledger.Net;
    internal readonly int ConsumptionFactor;
    private readonly Dictionary<int,long> available = new();
    private readonly Dictionary<int,long>? opening, beforeMeals;
    internal AiFoodBudget(WorldState world, FactionState faction, WorldTurnRules? turns, UnitState? moving = null,
        IDictionary<string,long>? unpaidMeals = null, bool reserveFleetRelief = false)
    {
        Ledger = new(world,faction);
        bool over = WorldArmyCapacity.IsOverLimit(world,faction.Id);
        ConsumptionFactor = over ? 2 : 1;
        // Recruitment only reads group totals, before income and before meals.
        Dictionary<int,long> Totals() => Ledger.FundedGroups.ToDictionary(group => group, Ledger.Total);
        if (moving == null && unpaidMeals == null) opening = Totals();
        if (turns != null) RegionalFood.CreditTurnIncome(world,faction,turns,Ledger,over);
        if (opening != null) beforeMeals = turns == null ? opening : Totals();
        var army = world.Units.Where(u => u.Owner == faction.Id && u.Id != moving?.Id)
            .OrderBy(u => u.Id,StringComparer.Ordinal).ToArray();
        foreach (var aircraft in army.Where(u => WorldUnitLayers.Air(world,u)))
            Ledger.Take(Network.Home,checked(RegionalFood.BaseNeed(aircraft)*ConsumptionFactor));
        foreach (var (i,baseNeed) in RegionalFood.GroundMealQueue(world,army,Enumerable.Range(0,army.Length)))
        {
            var unit = army[i];
            long unpaid = RegionalFood.GroundBill(Ledger,unit.Cell,checked(baseNeed*ConsumptionFactor));
            if (unpaid > 0 && unpaidMeals != null) unpaidMeals[unit.Id] = unpaid;
        }
        if (reserveFleetRelief) RegionalFood.ReserveFleetRelief(world,faction.Id,Ledger,ConsumptionFactor);
    }

    // A mission needs real cargo. National emergency payments never provision a voyage.
    internal long FleetLoadingStock(int port) => Ledger.Total(Ledger.Group(port));

    internal decimal MealStock(int group) => (decimal)Ledger.Total(group) + RegionalFood.EmergencyStock(Ledger,group);

    internal long Available(int cell)
    {
        if (!available.TryGetValue(cell,out long food))
            available[cell] = food = (long)Math.Min(long.MaxValue,
                Network.Routes(cell).Select(r => r.Group).Distinct().Sum(MealStock));
        return food;
    }

    internal bool AttemptRecruit(int cell,long draw,AiRecruitRules rules)
    {
        int group = Ledger.Group(Network.StoreAt(cell));
        long stock = opening!.GetValueOrDefault(group);
        long gross = beforeMeals!.GetValueOrDefault(group);
        return AiProduction.AttemptRecruit(stock,Math.Max(0,gross-stock),gross-Ledger.Total(group),draw,rules);
    }

    internal bool CanRecruit(WorldState world, FactionState faction, RecruitmentOffer offer, int cell, long foodPrice, bool exempt)
    {
        long need = exempt ? 0 : checked(offer.Support.FoodConsumption * ConsumptionFactor);
        // Recruitment prices are paid once from the national account. The initial
        // packs and the two-meal sustainability check still use actual local stores.
        if (foodPrice > faction.Resources.Food || foodPrice > Ledger.National) return false;
        if (need == 0) return true;
        if (WorldUnitLayers.Air(world,offer.Template!.Profile))
            return faction.Shortage == 0 && Ledger.Total(Network.Home) >= 2m*need;
        int group = Ledger.Group(Network.StoreAt(cell));
        long free = Ledger.Total(group);
        // A newly commissioned ship loads on subsequent port turns. The immediate budget
        // only needs the initial meals, as for a staggered land recruitment.
        if (offer.Template.Profile.Category == "naval") return Network.OpenPort(cell) && free>=2m*need;

        // Land recruitment draws its initial pack immediately from the recruiting store's own group.
        long immediate = opening!.GetValueOrDefault(group);
        var recruit=new UnitState {Combatant=offer.Template,Support=offer.Support,Veterancy=faction.Recruitment.GetValueOrDefault(offer.Id)?.Veterancy??"0"};
        long capacity=RegionalFood.Capacity(recruit,need,world.Cells[cell].Terrain.Sea);
        long pack = Math.Min(immediate,capacity);
        return free >= Math.Max(2m*need,pack);
    }
}

internal sealed partial class AiSupplyRoute
{
    private const int Day = 1024;
    private readonly WorldState world;
    private readonly UnitState unit;
    private readonly WorldMoveRules movement;
    private readonly AiFoodBudget budget;
    private readonly long need;
    private readonly Dictionary<bool,long[]> travel = new();
    private readonly HexMap map;
    private readonly bool embarked;
    private readonly WorldTurnRules? turns;
    private readonly int? homeCapital;
    private readonly HashSet<int> occupied;
    private readonly LandingRecord[] supportingLandings;
    private readonly Dictionary<int,long> boardingPenalties = new();
    private readonly Lazy<int?> blocker;
    private readonly HashSet<int> urgent = new();
    private readonly Lazy<IReadOnlyDictionary<int,long>> seaCosts;
    private readonly Lazy<(MovementCell[] Cells, MovementActor Actor)> movementContext;
    private readonly Dictionary<int,long> goals = new();
    private readonly Lazy<Dictionary<int,long>> relayFood;
    private AiSupplyRoute(WorldState world, UnitState unit, WorldAiRules rules, WorldTurnRules? turns)
    {
        this.world = world; this.unit = unit; this.turns = turns; movement = rules.Movement;
        map = new(world.Width,world.Height);
        var faction = world.Factions.First(f => f.Id == unit.Owner);
        homeCapital = faction.Capital?.Cell;
        budget = new(world,faction,turns,unit);
        need = checked(RegionalFood.BaseNeed(unit)*budget.ConsumptionFactor);
        embarked = world.Cells[unit.Cell].Terrain.Sea;
        relayFood = new(ForecastRelays);
        supportingLandings = embarked ? LandingRecord.ForFollower(world,unit)
            .Where(m => world.Round-m.FirstRound < LandingRecord.SupportRounds).ToArray() : [];
        occupied = WorldUnitLayers.Surface(world).Where(u => u.Id != unit.Id).Select(u => u.Cell).ToHashSet();
        movementContext = new(() => WorldActions.MovementContext(world,unit,movement));
        seaCosts = new(() => {
            var context = movementContext.Value;
            var sailor = Movement.AtOrigin(context.Actor,context.Cells[unit.Cell]) with {Category="naval",Transport=false};
            return Movement.DistancesFrom(map,context.Cells,unit.Cell,sailor,movement.Search);
        });
        blocker = new(() => budget.Network.Obstruction(unit.Cell,group => budget.MealStock(group) >= need));
        foreach (var f in world.Factions)
            if (f.Capital is {} cap && WorldDiplomacy.Hostile(world,unit.Owner,f.Id,rules.NeutralCamps)) urgent.Add(cap.Cell);
        if (faction.Capital is {} home && world.Units.Any(u => map.Distance(u.Cell,home.Cell) <= 2
            && WorldDiplomacy.Hostile(world,unit.Owner,u.Owner,rules.NeutralCamps))) urgent.Add(home.Cell);
    }

    internal static AiSupplyRoute? For(WorldState w, UnitState u, WorldAiRules ai, WorldTurnRules? turns = null) =>
        w.RegionalSupply && w.Jurisdictions != null && RegionalFood.Carries(w,u) && (RegionalFood.BaseNeed(u)>0 || u.Landing!=null || w.Cells[u.Cell].Terrain.Sea)
            ? new(w,u,ai,turns) : null;

    // Reverse travel time to any funded endpoint. Each edge uses the real terrain, river and
    // occupancy rules. Sea turns have their own budget; embarkation and landing cost a turn.
    private long[] Travel(bool transport)
    {
        if (travel.TryGetValue(transport,out var result)) return result;
        var (cells,actor) = WorldActions.MovementContext(world,unit with { Transport=transport },movement);
        var seaActor = actor with { FullBudget=Math.Min(actor.FullBudget,actor.SkilledTransport ? 3 : 2) };
        result = Enumerable.Repeat(long.MaxValue,map.Count).ToArray();
        var firstTurnPoints = new int[map.Count];
        var queue = new SortedSet<(long Cost,int Cell)>();
        foreach (var cell in budget.Network.Coverage().Concat(UseFieldRelief ? relayFood.Value.Keys : Enumerable.Empty<int>()).Distinct())
        {
            if (occupied.Contains(cell) || cells[cell].Sea && !transport || !CanFeed(cell)) continue;
            queue.Add((0,cell)); result[cell] = 0;
        }
        while (queue.Count > 0)
        {
            var next = queue.Min; queue.Remove(next);
            for (int d=0; d<6; d++)
            {
                int prev = map.Neighbor(next.Cell,d);
                if (prev < 0 || cells[prev].Sea && !transport) continue;
                var mover = cells[prev].Sea ? seaActor : actor;
                int? cost = Movement.EntryCost(cells[prev],cells[next.Cell],d,mover,movement.Search);
                if (!Movement.CanEnter(cost,mover.FullBudget,true,movement.Search)) continue;
                int points = Math.Min(mover.FullBudget,cost!.Value);
                long turns = (next.Cost+Day-1)/Day;
                if (turns > 0 && cells[prev].Sea == cells[next.Cell].Sea
                    && points <= mover.FullBudget-firstTurnPoints[next.Cell])
                    points += firstTurnPoints[next.Cell];
                else turns++;
                long fraction = Math.Max(1,((long)points*Day+mover.FullBudget-1)/mover.FullBudget);
                long value = (turns-1)*Day + fraction;
                if (value >= result[prev]) continue;
                if (result[prev] != long.MaxValue) queue.Remove((result[prev],prev));
                firstTurnPoints[prev] = points;
                result[prev] = value; queue.Add((value,prev));
            }
        }
        return travel[transport] = result;
    }

    private long Distance(int cell,bool transport) => CanFeed(cell) ? 0 : Travel(transport)[cell];

    private long Risk(int cell,long pack,bool transport)
    {
        long d = Distance(cell,transport);
        if (d == 0) return 0;
        if (d == long.MaxValue) return 1600;
        decimal days = (decimal)pack/need;
        if (!world.Cells[cell].Terrain.Sea) days = Math.Min(days,RegionalFood.Capacity(unit,need,false)/need);
        // An open-water expedition needs a meal in reserve for its first turn ashore.
        if (world.Cells[cell].Terrain.Sea) days -= 1;
        decimal margin = days - (decimal)d/Day;
        return margin >= 2 ? 0 : (long)Math.Min(1500m,(2-margin)*(margin < 0 ? 220 : 105));
    }

    internal long Adjustment(int cell, bool purchase = false, long? carried = null, WorldState? projected = null)
    {
        if (need==0) return 0;
        bool transport = unit.Transport || purchase;
        long before = Risk(unit.Cell,unit.Rations,transport);
        long pack = carried ?? unit.Rations;
        long after = Risk(cell,pack,transport);
        if (after > 0 && projected != null && !world.Cells[cell].Terrain.Sea &&
            (world.Cells[cell].Owner != projected.Cells[cell].Owner && TerritorialJurisdictions.IsCenter(projected.Cells[cell])
             || embarked && unit.Rations > pack && budget.Network.LandingPort(cell) >= 0))
        {
            // Capturing a stocked town or unloading surplus into a leased port may feed this landing immediately.
            var landed = projected.Units.FirstOrDefault(u => u.Id == unit.Id);
            if (landed != null && new AiFoodBudget(projected,projected.Factions.First(f=>f.Id==unit.Owner),turns,landed)
                .Available(cell) >= need) after = 0;
        }
        long delta = before-after;
        if (before == 1500 && after == 1500)
        {
            // Even a column far beyond its rations must keep making progress toward relief.
            long progress = Distance(unit.Cell,transport)-Distance(cell,transport);
            delta = Math.Clamp(progress*180/Day,-350L,350L);
        }
        if (embarked && cell != unit.Cell && !world.Cells[cell].Terrain.Sea && CanFeed(cell))
            delta += 35;
        if (unit.Cell == homeCapital && urgent.Contains(unit.Cell) && cell != unit.Cell) delta = Math.Min(0,delta);
        if (world.Cells[cell].Objective || urgent.Contains(cell)) delta = Math.Max(0,delta);
        return delta;
    }

    internal long ReembarkPenalty(int cell)
    {
        if (embarked || !world.Cells[cell].Terrain.Sea || unit.Landing is not {} last) return 0;
        int age=world.Round-last.Round;
        if (age>3) return 0;
        if (boardingPenalties.TryGetValue(cell,out long penalty)) return penalty;
        penalty=60*(4-Math.Max(1,age));
        if (need>0 && unit.Rations<=need && Distance(unit.Cell,false)>(decimal)unit.Rations/need*Day)
        {
            bool Feeds(int port) => budget.Network.OpenPort(port) && budget.Available(port)>=need;
            if (Feeds(cell)) penalty=0;
            else if (unit.Rations>=need)
            {
                var (cells,actor)=movementContext.Value;
                var sailor=Movement.AtOrigin(actor with {Transport=true},cells[cell]);
                sailor=sailor with {Category="naval",Transport=false,Remaining=sailor.FullBudget};
                if (Movement.Reachable(map,cells,cell,sailor,movement.Search).Keys
                    .Any(i => !occupied.Contains(i) && Feeds(i))) penalty=0;
            }
        }
        return boardingPenalties[cell]=penalty;
    }

    internal long RecoveryAttack(int target)
    {
        if (need==0 || embarked || budget.Available(unit.Cell) >= need || Risk(unit.Cell,unit.Rations,unit.Transport) == 0) return 0;
        return blocker.Value == target ? 520 : 0;
    }

    internal long VoyageGoal(int cell)
    {
        if (need==0 || !embarked || world.Cells[cell].Terrain.Sea) return 0;
        if (goals.TryGetValue(cell,out long score)) return score;
        int speed = Math.Max(1,Math.Min(unit.ExtensionMovementLimit ?? unit.Combatant.Profile.Movement,
            unit.Combatant.TrainedSkill(26) ? 3 : 2));
        long water = long.MaxValue;
        for (int d=0; d<6; d++)
        {
            int neighbor = map.Neighbor(cell,d);
            if (neighbor >= 0 && seaCosts.Value.TryGetValue(neighbor,out long cost))
                water = Math.Min(water,cost);
        }
        // Inland objectives are still ranked by the ordinary strategic pathfinder.
        if (water == long.MaxValue) return goals[cell] = 0;
        long sailTurns = (water+speed-1)/speed;
        bool supplied = CanFeed(cell);
        decimal ashore = Math.Min((decimal)unit.Rations/need-sailTurns,RegionalFood.Capacity(unit,need,false)/need);
        long inland = supplied ? 0 : Distance(cell,false);
        long meals = inland == long.MaxValue ? 1 : 1+(inland+Day-1)/Day;
        decimal margin = ashore-(supplied ? 0 : meals);
        return goals[cell] = (supplied ? 30 : 0) - (margin < 0 ? (long)Math.Min(350m,-margin*65) : 0);
    }
}
