using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.Linq;

namespace Ew4.Core;

public sealed record NavalFortCall(string FortId,int Cell,long Rations,bool BeforeDelivery);
public sealed record NavalReliefRoute(int? ReturnPort,int? RaidPort,IReadOnlyList<NavalFortCall> Forts)
{
    private readonly IReadOnlyList<NavalFortCall> calls=Freeze(Forts);
    public IReadOnlyList<NavalFortCall> Forts {get=>calls;init=>calls=Freeze(value);}
    private static ReadOnlyCollection<NavalFortCall> Freeze(IReadOnlyList<NavalFortCall> source) =>
        Array.AsReadOnly(source?.ToArray()??throw new RuleViolation("world.naval_route","Missing fort itinerary"));

    internal bool Valid(int cells) => (ReturnPort.HasValue!=RaidPort.HasValue) &&
        (uint)(ReturnPort??RaidPort??-1)<(uint)cells && Forts.All(c=>c!=null && !string.IsNullOrWhiteSpace(c.FortId) &&
            (uint)c.Cell<(uint)cells && c.Rations>0) && Forts.Select(c=>c.FortId).Distinct(StringComparer.Ordinal).Count()==Forts.Count;
}

// A fort contributes only stock that is physically there. Sailing costs are whole owner turns;
// a visit already in range still settles once before the ship can use the replenishment.
internal static class NavalVoyage
{
    private static readonly MovementRules standard=new();
    internal sealed record Plan(long Required,int Arrival,NavalReliefRoute Route,int DockingDays);
    private sealed record Leg(long Burn,UnitState? Fort,int Cell,long Offered,bool Before);
    private sealed record State(int Cell,bool Delivered,int Days,int Arrival,long Fuel,Leg[] Legs);

    internal static Dictionary<UnitState,long> FortStocks(WorldState w,UnitState ship,IReadOnlyList<UnitState>? current=null)
    {
        var units=current??w.Units;
        var claimed=units.Where(u=>u.Owner==ship.Owner && u.Id!=ship.Id && u.ReliefRoute!=null)
            .SelectMany(u=>u.ReliefRoute!.Forts).ToLookup(c=>c.FortId,c=>c.Rations);
        return units.Where(u=>u.Owner==ship.Owner && u.Combatant.ConstructionTurns==0 && u.Rations>0 && RegionalFood.FortCapacity(u)>0)
            .ToDictionary(u=>u,u=>Math.Max(0,u.Rations-claimed[u.Id].Sum()));
    }

    internal static long ProtectedReserve(WorldState w,UnitState ship,Func<int,bool> funded,MovementRules? rules=null,int? speed=null,
        IReadOnlyList<UnitState>? currentUnits=null,long? dailyNeed=null,Func<int,int,bool>? eligibleAtArrival=null)
    {
        var routes=NavalSupplyRoutes.For(w,ship.Owner);
        long capacity=RegionalFood.ShipCapacity(ship);
        long daily=dailyNeed??RegionalFood.Daily(w,ship);
        if (daily==0) return 0;
        rules??=standard;
        int moves=Math.Max(0,speed??ship.ExtensionMovementLimit??ship.Combatant.Profile.Movement);
        var home=routes.NearestRefuge(ship,funded,rules,moves,eligibleAtArrival);
        long safe=home is {} h ? Math.Min(capacity,checked((h.Turns+2L)*daily)) : capacity;
        if (ship.ReliefRoute is not {} route || route.Forts.Count==0 && route.RaidPort==null) return safe;
        return BookedReserve(w,ship,route,rules,moves,daily,funded,currentUnits,eligibleAtArrival) ?? safe;
    }

    internal static long? BookedReserve(WorldState w,UnitState ship,NavalReliefRoute route,MovementRules rules,
        int moves,long daily,Func<int,bool> funded,IReadOnlyList<UnitState>? currentUnits=null,Func<int,int,bool>? eligibleAtArrival=null)
    {
        var routes=NavalSupplyRoutes.For(w,ship.Owner);
        long capacity=RegionalFood.ShipCapacity(ship);
        // A delivery can use only its return itinerary. Outbound fort cargo that has
        // not arrived in the hold cannot fund a transfer to a different passing unit.
        var calls=route.Forts.Where(c=>!c.BeforeDelivery).ToArray();
        var vessel=ship;
        var visits=new List<(int Turns,long Credit)>();
        var stocks=calls.Length>0 ? FortStocks(w,ship,currentUnits) : null;
        foreach (var call in calls)
        {
            var fort=stocks?.Keys.FirstOrDefault(u=>u.Id==call.FortId);
            if (fort==null || stocks![fort]<=0 || (uint)call.Cell>=(uint)w.Cells.Count || !routes.Reaches(fort.Cell,call.Cell) ||
                routes.SailingTo(vessel,call.Cell,rules,moves) is not {} leg) return null;
            visits.Add((Math.Max(1,leg.Turns),Math.Min(call.Rations,stocks![fort])));
            vessel=vessel with {Cell=call.Cell};
        }
        int daysViaForts=visits.Sum(v=>v.Turns);
        long required;
        if (route.RaidPort is {} port)
        {
            if (routes.RaidApproach(vessel,port,rules,moves) is not {} raid) return null;
            required=checked((raid.Turns+(raid.Port==port ? 3L : 4L))*daily);
        }
        else if (routes.NearestRefuge(vessel,funded,rules,moves,
            eligibleAtArrival==null ? null : (p,days)=>eligibleAtArrival(p,checked(daysViaForts+days))) is {} back)
            required=checked((back.Turns+2L)*daily);
        else return null;
        for (int i=visits.Count-1;i>=0;i--)
        {
            if (required>capacity) return null;
            var (turns,credit)=visits[i];
            required=Math.Max(checked((turns-1L)*daily),checked(turns*daily+required-credit));
        }
        return required<=capacity ? required : null;
    }

    internal static Plan? Find(WorldState w,UnitState ship,int? station,long cargo,MovementRules rules,int speed,long daily,
        Func<int,bool> funded,long startingStock,IReadOnlyDictionary<UnitState,long> stocks,bool raid,int horizon=int.MaxValue,Func<int,int,bool>? eligibleAtArrival=null)
    {
        long capacity=RegionalFood.ShipCapacity(ship);
        var routes=NavalSupplyRoutes.For(w,ship.Owner);
        var map=new HexMap(w.Width,w.Height);
        int sequence=0;
        var queue=new SortedSet<(int Days,int Sequence,State Value)>();
        var labels=new Dictionary<(int Cell,bool Delivered),List<(int Days,long Fuel,HashSet<string> Visited)>>();
        Plan? best=null;
        int bestDays=int.MaxValue;
        queue.Add((0,sequence++,new(ship.Cell,!station.HasValue,0,0,Math.Min(capacity,startingStock),[])));
        while (queue.Count>0)
        {
            var first=queue.Min;
            queue.Remove(first);
            var state=first.Value;
            if (state.Days>=bestDays) continue;
            var vessel=ship with {Cell=state.Cell};
            if (state.Delivered)
            {
                int? port,enemy=null;
                int travel;
                if (raid && routes.NearestRaid(vessel,rules,speed) is {} attack)
                {
                    port=null; enemy=attack.Port;
                    travel=checked(attack.Route.Turns+(attack.Route.Port==attack.Port ? 0 : 1));
                }
                else if (!raid && routes.NearestRefuge(vessel,funded,rules,speed,
                    eligibleAtArrival==null ? null : (p,days)=>eligibleAtArrival(p,checked(state.Days+days))) is {} home)
                { port=home.Port; travel=home.Turns; }
                else { port=null; travel=-1; }
                if (travel>=0)
                {
                    long exit=checked((travel+(raid ? 3L : 2L))*daily);
                    if (exit<=state.Fuel && state.Days+travel<bestDays)
                    {
                        best=Price(state,exit,port,enemy,checked(state.Days+travel));
                        bestDays=state.Days+travel;
                        if (state.Legs.All(l=>l.Fort==null)) return best;
                        continue;
                    }
                }
            }
            else if (routes.SailingTo(vessel,station!.Value,rules,speed) is {} outward)
            {
                int arrival=checked(state.Days+outward.Turns);
                long burn=checked(Math.Max(1,outward.Turns)*daily+cargo);
                if (arrival<=horizon && burn<=state.Fuel)
                    Enqueue(new(station.Value,true,Math.Max(state.Days+1,arrival),arrival,state.Fuel-burn,
                        [..state.Legs,new(burn,null,station.Value,0,true)]));
            }

            foreach (var (fort,stock) in stocks)
            {
                if (stock<=0 || state.Legs.Any(l=>l.Fort?.Id==fort.Id)) continue;
                // Any legal waypoint lies within four hexes of its fort.
                long lower=Math.Max(0,map.Distance(vessel.Cell,fort.Cell)-4);
                if (speed<=0 && lower>0 || speed>0 && daily>0 && lower>(state.Fuel/daily+1m)*speed) continue;
                if (routes.FortApproach(vessel,fort,rules,speed) is not {} leg) continue;
                int days=Math.Max(1,leg.Turns);
                if (!state.Delivered && (long)state.Days+days>horizon) continue;
                long burn=checked(days*daily);
                if (burn-daily>state.Fuel || burn-state.Fuel>stock) continue;
                long draw=Math.Min(stock,capacity-(state.Fuel-burn));
                if (draw<=0) continue;
                Enqueue(new(leg.Port,state.Delivered,checked(state.Days+days),state.Arrival,state.Fuel-burn+draw,
                    [..state.Legs,new(burn,fort,leg.Port,stock,!state.Delivered)]));
            }
        }
        return best;

        void Enqueue(State next)
        {
            var key=(next.Cell,next.Delivered);
            if (!labels.TryGetValue(key,out var at)) labels[key]=at=new();
            var used=next.Legs.Where(l=>l.Fort!=null).Select(l=>l.Fort!.Id).ToHashSet(StringComparer.Ordinal);
            if (at.Any(other=>other.Days<=next.Days && other.Fuel>=next.Fuel && other.Visited.IsSubsetOf(used))) return;
            at.RemoveAll(other=>other.Days>=next.Days && other.Fuel<=next.Fuel && used.IsSubsetOf(other.Visited));
            at.Add((next.Days,next.Fuel,used));
            queue.Add((next.Days,sequence++,next));
        }

        Plan Price(State state,long exit,int? port,int? enemy,int dockingDays)
        {
            var legs=state.Legs;
            var after=new long[legs.Length];
            long required=exit;
            for (int i=legs.Length-1;i>=0;i--)
            {
                after[i]=required;
                long minimum=legs[i].Fort==null ? legs[i].Burn : Math.Max(0,legs[i].Burn-daily);
                required=Math.Max(minimum,checked(legs[i].Burn+required-legs[i].Offered));
            }
            // Reserve exactly the withdrawals required with the stock aboard at departure.
            long fuel=Math.Max(required,Math.Min(ship.Rations,startingStock));
            var calls=new List<NavalFortCall>();
            for (int i=0;i<legs.Length;i++)
            {
                var step=legs[i];
                fuel-=step.Burn;
                if (step.Fort==null) continue;
                long draw=Math.Max(0,after[i]-fuel);
                if (draw<=0) continue;
                calls.Add(new(step.Fort.Id,step.Cell,draw,step.Before));
                fuel=checked(fuel+draw);
            }
            return new(required,state.Arrival,new(port,enemy,calls),dockingDays);
        }
    }
}
