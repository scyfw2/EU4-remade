using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.CompilerServices;

namespace Ew4.Core;

// A return port has to feed this vessel. Snapshot both meals and the queue of existing ships;
// berthing does not move the real unit, spend the food, or change anyone's loading priority.
internal sealed class NavalPortForecast
{
    private static readonly ConditionalWeakTable<WorldState,ConcurrentDictionary<(string,WorldTurnRules?),NavalPortForecast>> cache = new();
    private readonly ConcurrentDictionary<(string Ship,int Port,long Arrival,int Windows),bool> results = new();
    private readonly WorldState world;
    private readonly FactionState faction;
    private readonly WorldTurnRules? turns;
    private readonly bool over,mealsPaid;
    private readonly RegionalFood.Ledger? liveLedger;
    private readonly IReadOnlyList<UnitState>? liveUnits;
    private readonly Lazy<(RegionalFood.Ledger Bank, UnitState[] Units)> opening;

    private NavalPortForecast(WorldState world,string owner,WorldTurnRules? turns,RegionalFood.Ledger? ledger = null,
        IReadOnlyList<UnitState>? units = null,bool mealsPaid = false)
    {
        this.world = world;
        faction = world.Factions.First(f => f.Id == owner);
        this.turns = turns;
        over = WorldArmyCapacity.IsOverLimit(world,owner);
        liveLedger = ledger;
        liveUnits = units;
        this.mealsPaid = mealsPaid;
        opening = new(Prepare);
    }

    internal static NavalPortForecast For(WorldState world,string owner,WorldTurnRules? turns = null) =>
        cache.GetValue(world,_ => new()).GetOrAdd((owner,turns),k => new(world,k.Item1,k.Item2));

    internal static NavalPortForecast ForSettlement(WorldState world,string owner,RegionalFood.Ledger ledger,
        IReadOnlyList<UnitState> units,WorldTurnRules? turns = null,bool mealsPaid = true) =>
        new(world,owner,turns,ledger,units,mealsPaid);

    internal bool CanReplenish(UnitState ship,int port) => CanReplenish(ship,port,long.MaxValue);

    internal bool CanReplenishAt(UnitState ship,int port,int daysBeforeFirstMeal) =>
        CanReplenish(ship,port,long.MaxValue,daysBeforeFirstMeal);

    internal bool CanReplenish(UnitState ship,int port,long arrivalStock,int daysBeforeFirstMeal = 0)
    {
        if (ship.Owner!=faction.Id || (uint)port>=(uint)world.Cells.Count || !SupplyNetwork.For(world,faction.Id).OpenPort(port))
            return false;
        int windows = 2;
        if (world.Cells[port].Owner!=faction.Id)
        {
            // Grants/host ownership were checked by OpenPort. Only settlements still
            // covered by this buyer's specific port permit can load its private cargo.
            int term = faction.Transit.Where(t => t.Port==port && t.Host==world.Cells[port].Owner)
                .Select(t => t.Turns).DefaultIfEmpty(0).Max();
            if (term<=daysBeforeFirstMeal) return false;
            windows = Math.Min(2,term-daysBeforeFirstMeal);
        }
        long daily = checked(RegionalFood.BaseNeed(ship)*(over ? 2L : 1L));
        if (daily==0 || RegionalFood.ShipCapacity(ship)<2m*daily) return false;
        long arrival = Math.Clamp(arrivalStock,0,checked(2*daily));
        // An in-flight settlement can have spent food or changed a waiting vessel's stores
        // since the last inquiry. Only an immutable world snapshot can reuse results.
        return liveLedger != null ? Check(ship,port,arrival,daily,windows) :
            results.GetOrAdd((ship.Id,port,arrival,windows),_ => Check(ship,port,arrival,daily,windows));
    }

    private (RegionalFood.Ledger Bank,UnitState[] Units) Prepare()
    {
        var bank = liveLedger==null ? new RegionalFood.Ledger(world,faction) : new RegionalFood.Ledger(liveLedger);
        IEnumerable<UnitState> all = world.Units;
        if (liveUnits != null)
        {
            if (liveUnits.Count == world.Units.Count) all=liveUnits;
            else
            {
                var overrides = liveUnits.ToDictionary(u => u.Id,StringComparer.Ordinal);
                all = all.Select(u => overrides.GetValueOrDefault(u.Id,u));
            }
        }
        var units = all.Where(u => u.Owner==faction.Id).OrderBy(u => u.Id,StringComparer.Ordinal).ToArray();
        if (!mealsPaid) BeginDay(bank,units);
        return (bank,units);
    }

    private void BeginDay(RegionalFood.Ledger bank,UnitState[] units)
    {
        int factor = over ? 2 : 1;
        if (turns != null) RegionalFood.CreditTurnIncome(world,faction,turns,bank,over);
        long aircraft = units.Where(u => WorldUnitLayers.Air(world,u)).Sum(u => checked(RegionalFood.BaseNeed(u)*factor));
        bank.Take(bank.Net.Home,aircraft);
        RegionalFood.PayGroundMeals(world,bank,units,Enumerable.Range(0,units.Length),factor);
    }

    private bool Check(UnitState ship,int port,long arrival,long daily,int windows)
    {
        var start = liveLedger==null ? opening.Value : Prepare();
        int group = start.Bank.Group(port);
        decimal free = (decimal)start.Bank.Total(group) + RegionalFood.EmergencyStock(start.Bank,group);
        long firstMealAndReserve = checked(3*daily-arrival);
        if (turns==null && free<firstMealAndReserve) return false;

        // Emergency loading is before any packs or ordinary loading. If every other
        // vessel could eat and retain two meals, the order cannot affect this answer.
        decimal ahead = start.Units.Where(u => u.Id!=ship.Id && u.Combatant.Profile.Category=="naval")
            .Sum(u => Math.Max(0,3m*RegionalFood.BaseNeed(u)*(over ? 2 : 1)-u.Rations));
        if (free>=firstMealAndReserve+ahead) return true;

        var bank = new RegionalFood.Ledger(start.Bank);
        var units = (UnitState[])start.Units.Clone();
        int slot = Array.FindIndex(units,u => u.Id==ship.Id);
        if (slot<0) { slot=units.Length; Array.Resize(ref units,slot+1); }
        units[slot] = ship with { Cell=port, Rations=arrival, ReliefRecipient=null, ReliefPort=null, ReliefRoute=null };
        var army = Enumerable.Range(0,units.Length).ToArray();
        int factor = over ? 2 : 1;
        var relays = new RegionalFood.FieldRelays(world,faction.Id,bank,units);
        for (int day=0;day<windows;day++)
        {
            if (day>0) BeginDay(bank,units);
            relays.FeedShips(army,() => RegionalFood.RefillPacks(world,bank,units,army,factor),slot,port);
            if (units[slot].HungryTurns==0 && units[slot].Rations>=2*daily) return true;
            if (turns==null && bank.Total(group)==0 && RegionalFood.EmergencyStock(bank,group)==0) break;
        }
        return false;
    }
}
