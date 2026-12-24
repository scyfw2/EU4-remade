using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.CompilerServices;

namespace Ew4.Core;

// One dispatch board per immutable decision snapshot. Only accepted orders put a
// recipient on a real ship. A saved order is revalidated before reserving a ship again.
internal sealed class AiPortRelief
{
    internal sealed record Assignment(int Port,string Recipient,int Rendezvous,long DepartStock,string ShipId)
    {
        internal NavalReliefRoute? Route {get;init;}
        internal long PortStockAfterOrder {get;init;}
    }
    private sealed record Request(UnitState Unit,long Cargo,bool Naval,bool Confused,decimal Days);
    private sealed record Option(Assignment Order,int Group,long Debit,int Arrival,long Sailing,long Spare,bool Continuing);
    private static readonly ConditionalWeakTable<WorldState,ConcurrentDictionary<(string,WorldAiRules,WorldTurnRules?,bool),AiPortRelief>> cache=new();
    internal static AiPortRelief For(WorldState world,string owner,WorldAiRules rules,WorldTurnRules? turns=null,bool delegated=false) =>
        cache.GetValue(world,_=>new()).GetOrAdd((owner,rules,turns,delegated),key=>new(world,owner,rules,turns,delegated));

    private readonly WorldState world;
    private readonly string owner;
    private readonly WorldAiRules rules;
    private readonly HexMap map;
    private readonly Dictionary<string,Assignment> assigned=new(StringComparer.Ordinal);
    private readonly HashSet<string> committed=new(StringComparer.Ordinal);
    private readonly Dictionary<string,long> fortStock=new(StringComparer.Ordinal);
    private readonly Dictionary<string,long> fortDebits=new(StringComparer.Ordinal);
    private readonly HashSet<string> claimed=new(StringComparer.Ordinal);
    private readonly Dictionary<int,long> spent=new();
    private readonly ConcurrentDictionary<(string Patient,int Speed),Func<int,NavalSupplyRoutes.Destination?>> approaches=new();
    private readonly ConcurrentDictionary<(string Ship,int Cell,int Speed),NavalSupplyRoutes.Destination?> homeward=new();
    private readonly Request[] requests=[];
    private readonly AiFoodBudget? budget;
    private readonly NavalPortForecast? returnPorts;
    private readonly NavalSupplyRoutes? routes;
    private readonly Dictionary<string,long> urgentLoad=new(StringComparer.Ordinal);

    internal Assignment? ForShip(string id) => assigned.GetValueOrDefault(id);
    internal bool HasCommittedRescue(string recipient) => committed.Contains(recipient);
    internal bool IsClaimed(string id) => claimed.Contains(id);
    internal bool HasUnassignedRequests => requests.Any(r=>!claimed.Contains(r.Unit.Id));

    private AiPortRelief(WorldState world,string owner,WorldAiRules rules,WorldTurnRules? turns,bool delegated)
    {
        this.world=world;
        this.owner=owner;
        this.rules=rules;
        map=new(world.Width,world.Height);
        if (!world.RegionalSupply || world.Jurisdictions==null) return;
        var own=world.Units.Where(u=>u.Owner==owner).ToArray();
        bool Controlled(UnitState u) => !delegated || world.Theater?.Delegated(u)==true;
        var potential=own.Where(u=>Controlled(u) && world.Cells[u.Cell].Terrain.Sea && !WorldUnitLayers.Air(world,u) &&
            (u.Combatant.Profile.Category=="naval" ? RegionalFood.HungerConfused(u) :
            RegionalFood.Carries(world,u) && u.Rations<10m*RegionalFood.BaseNeed(u))).ToArray();
        if (potential.Length==0) return;
        int factor=WorldArmyCapacity.IsOverLimit(world,owner) ? 2 : 1;
        var needs=new List<Request>();
        foreach (var u in potential)
        {
            long daily=checked(RegionalFood.BaseNeed(u)*factor);
            if (daily==0) continue;
            bool naval=u.Combatant.Profile.Category=="naval", confused=RegionalFood.HungerConfused(u);
            decimal days=(decimal)u.Rations/daily;
            if (!naval && !confused && days>=5) continue;
            long cargo=naval ? RegionalFood.NavalDistressCargo(u,daily) : RegionalFood.Capacity(u,daily,sea:false);
            if (cargo>0) needs.Add(new(u,cargo,naval,confused,days));
        }
        if (needs.Count==0) return;
        var unpaid=new Dictionary<string,long>();
        budget=new(world,world.Factions.First(f=>f.Id==owner),turns,unpaidMeals:unpaid);
        routes=NavalSupplyRoutes.For(world,owner);
        returnPorts=NavalPortForecast.For(world,owner,turns);
        // Reserve actual locally payable emergency ship meals before promising a cargo.
        // Keep each loading vessel's credit so that its own reservation is never billed twice.
        var low=own.Where(u=>u.Combatant.Profile.Category=="naval" &&
            u.Rations<3m*RegionalFood.BaseNeed(u)*factor).ToArray();
        var visiting=low.SelectMany(u=>u.ReliefRoute?.Forts??Array.Empty<NavalFortCall>())
            .Select(c=>c.FortId).ToHashSet(StringComparer.Ordinal);
        var paid=low.Concat(own.Where(u=>visiting.Contains(u.Id) && RegionalFood.FortCapacity(u)>0)).ToArray();
        var forecast=new RegionalFood.FieldRelays(world,owner,budget.Ledger,paid,turns);
        forecast.FeedShips(Enumerable.Range(0,low.Length),null);
        forecast.ReceiveFromForts();
        for (int i=0;i<low.Length;i++) urgentLoad[paid[i].Id]=paid[i].Rations;
        requests=needs.Where(r=>r.Naval ? paid.All(u=>u.Id!=r.Unit.Id || u.HungryTurns>0) : unpaid.ContainsKey(r.Unit.Id))
            .OrderByDescending(r=>r.Confused).ThenBy(r=>r.Days).ThenBy(r=>r.Unit.Id,StringComparer.Ordinal).ToArray();
        if (requests.Length==0) return;

        var forts=own.Where(u=>RegionalFood.FortCapacity(u)>0 && u.Combatant.ConstructionTurns==0 && u.Rations>0)
            .OrderBy(u=>u.Id,StringComparer.Ordinal).ToArray();
        foreach (var fort in forts) fortStock[fort.Id]=fort.Rations;
        foreach (var r in requests.Where(r=>!r.Naval))
        {
            foreach (var fort in forts)
                if (fortStock[fort.Id]>=r.Cargo && routes.Reaches(fort.Cell,r.Unit.Cell))
                { fortStock[fort.Id]-=r.Cargo; claimed.Add(r.Unit.Id); break; }
        }
        foreach (var returning in own.Where(u=>u.ReliefRecipient==null && u.ReliefRoute!=null))
            foreach (var call in returning.ReliefRoute!.Forts)
                fortStock[call.FortId]=Math.Max(0,fortStock.GetValueOrDefault(call.FortId)-call.Rations);
        var fleet=own.Where(u=>Controlled(u) && u.Combatant.Profile.Category=="naval" && world.Cells[u.Cell].Terrain.Sea &&
            !WorldUnitLayers.Air(world,u) && u.Morale.Effective!=-3 && (u.ReliefRoute==null || u.ReliefRecipient!=null)).OrderBy(u=>u.Id,StringComparer.Ordinal).ToArray();
        var options=requests.Where(r=>!claimed.Contains(r.Unit.Id)).SelectMany(r=>fleet.SelectMany(u=>Options(u,r,null))).ToArray();
        Allocate(options,spent,fortDebits,claimed,orders:assigned,construction:false);
        AssignEmergencyMeals(fleet,unpaid,forts);
    }

    private void AssignEmergencyMeals(UnitState[] fleet,IReadOnlyDictionary<string,long> unpaid,UnitState[] forts)
    {
        var options=new List<Option>();
        var ranges=new Dictionary<string,IReadOnlyDictionary<int,ReachableCell>>(StringComparer.Ordinal);
        foreach (var request in requests.Where(r=>!r.Naval && r.Unit.HungryTurns>0 && !claimed.Contains(r.Unit.Id)))
        {
            long meal=unpaid.GetValueOrDefault(request.Unit.Id)-request.Unit.Rations;
            if (meal<=0) continue;
            foreach (var fort in forts)
            {
                long free=fortStock[fort.Id]-fortDebits.GetValueOrDefault(fort.Id);
                if (free<=0 || !routes!.Reaches(fort.Cell,request.Unit.Cell)) continue;
                long available=Math.Min(meal,free);
                meal-=available;
                fortStock[fort.Id]-=available;
                if (meal==0) break;
            }
            if (meal==0) { claimed.Add(request.Unit.Id); continue; }
            foreach (var donor in fleet.Where(u=>!assigned.ContainsKey(u.Id) && u.Rations>0 &&
                (!u.Acted || u.ReliefRecipient==request.Unit.Id && routes!.Reaches(u.Cell,request.Unit.Cell)) &&
                u.SupplyLoadingRound!=world.Round && u.Combatant.ConstructionTurns==0 &&
                map.Distance(u.Cell,request.Unit.Cell)<=u.RemainingMovement+4))
            {
                foreach (var option in Options(donor,request with {Cargo=meal},null))
                {
                    var station=option.Order.Rendezvous;
                    if (option.Debit!=0 || option.Arrival>1 || (station!=donor.Cell && world.Cells[donor.Cell].BuildingKind=="port") ||
                        donor.Rations<RegionalFood.ShipCapacity(donor) &&
                        routes!.NearbyPorts(station).Any(p=>budget!.FleetLoadingStock(p)>0)) continue;
                    if (station!=donor.Cell)
                    {
                        if (!ranges.TryGetValue(donor.Id,out var range))
                            ranges[donor.Id]=range=WorldActions.MovementRange(world,donor,rules.Movement);
                        if (!range.ContainsKey(station)) continue;
                    }
                    // Settlement may use all the spare cargo towards this transport's pack.
                    options.Add(option with {Spare=0});
                }
            }
        }
        if (options.Count>0) Allocate(options.ToArray(),spent,fortDebits,claimed,assigned,construction:false);
    }

    // Production supplies affordable, legal offers in its normal preference order.
    // Repricing a proposal never mutates the shared snapshot or the actual district stores.
    internal IReadOnlyList<Assignment> BuildRequests(IReadOnlyList<(int Port,UnitState Ship)> offers)
    {
        if (!HasUnassignedRequests || offers.Count==0) return [];
        var options=requests.Where(r=>!claimed.Contains(r.Unit.Id)).SelectMany(r=>offers.SelectMany(offer=>
            Options(offer.Ship,r,offer.Port))).ToArray();
        var builds=new Dictionary<string,Assignment>();
        Allocate(options,new(spent),new(fortDebits),new(claimed,StringComparer.Ordinal),builds,construction:true);
        return builds.Values.ToArray();
    }

    private void Allocate(Option[] options,Dictionary<int,long> reserved,Dictionary<string,long> draws,HashSet<string> served,
        Dictionary<string,Assignment> orders,bool construction)
    {
        var byTarget=options.ToLookup(o=>o.Order.Recipient);
        var occupied=new HashSet<int>();
        bool Free(Option o) => (construction ? !occupied.Contains(o.Order.Port) : !orders.ContainsKey(o.Order.ShipId))
            && o.Debit<=budget!.Ledger.Total(o.Group)-reserved.GetValueOrDefault(o.Group)
            && (o.Order.Route==null || o.Order.Route.Forts.All(c=>c.Rations<=fortStock.GetValueOrDefault(c.FortId)-draws.GetValueOrDefault(c.FortId)));
        void Select(Option o)
        {
            reserved[o.Group]=checked(reserved.GetValueOrDefault(o.Group)+o.Debit);
            var a=o.Order with {PortStockAfterOrder=budget!.Ledger.Total(o.Group)-reserved[o.Group]};
            orders.Add(construction ? a.Recipient : a.ShipId,a);
            bool accepted=!construction && world.Units.Any(u=>u.Id==a.ShipId && u.ReliefRecipient==a.Recipient);
            if (accepted) committed.Add(a.Recipient);
            if (a.Route!=null) foreach (var call in a.Route.Forts) draws[call.FortId]=checked(draws.GetValueOrDefault(call.FortId)+call.Rations);
            occupied.Add(a.Port);
            served.Add(a.Recipient);
            // Other embarked armies at this same station can draw spare cargo in ordinary
            // settlement. A confused warship requires its own explicitly addressed delivery.
            long spare=o.Spare;
            foreach (var other in requests.Where(q=>!q.Naval && !served.Contains(q.Unit.Id) && q.Cargo<=spare))
                if (routes!.Reaches(a.Rendezvous,other.Unit.Cell))
                { spare-=other.Cargo; served.Add(other.Unit.Id); if (accepted) committed.Add(other.Unit.Id); }
        }
        int AvailableSources(Request request)
        {
            var options = byTarget[request.Unit.Id].Where(Free);
            return construction ? options.Select(o => o.Order.Port).Distinct().Count()
                : options.Select(o => o.Order.ShipId).Distinct().Count();
        }
        foreach (bool continuing in construction ? new[]{false} : new[]{true,false})
        {
            // First keep viable voyages. For each urgency tier assign isolated patients
            // before patients accessible from several ports or ships.
            var pending=requests.Where(r=>!served.Contains(r.Unit.Id))
                .OrderByDescending(r=>r.Confused).ThenBy(AvailableSources)
                .ThenBy(r=>r.Days).ThenBy(r=>r.Unit.Id,StringComparer.Ordinal).ToArray();
            foreach (var r in pending)
            {
                if (served.Contains(r.Unit.Id)) continue;
                var best=byTarget[r.Unit.Id].Where(o=>o.Continuing==continuing && Free(o))
                    .OrderBy(o=>o.Order.Route?.RaidPort!=null).ThenBy(o=>o.Arrival).ThenBy(o=>o.Debit).ThenBy(o=>o.Sailing).ThenBy(o=>o.Order.Port)
                    .FirstOrDefault();
                if (best!=null) Select(best);
            }
        }
    }

    private IEnumerable<Option> Options(UnitState ship,Request patient,int? buildPort)
    {
        if (ship.Id==patient.Unit.Id || ship.Combatant.ConstructionTurns>0 && !buildPort.HasValue &&
            ship.ReliefRecipient!=patient.Unit.Id) yield break;
        long daily=checked(RegionalFood.BaseNeed(ship)*budget!.ConsumptionFactor);
        long capacity=RegionalFood.ShipCapacity(ship);
        if (capacity<patient.Cargo || capacity==0) yield break;
        int speed=Math.Max(ship.ExtensionMovementLimit??ship.Combatant.Profile.Movement,
            rules.Movement.Extensions?.MovementBudget(ship.Combatant)??0);
        // The five-turn warning plus three hunger stages defines the nearby search horizon.
        // A ship already on a viable voyage gets to finish even if its patient has moved.
        bool continuing=!buildPort.HasValue && ship.ReliefRecipient==patient.Unit.Id;
        const int horizon=8;
        if (!continuing && map.Distance(ship.Cell,patient.Unit.Cell)>4L+(long)horizon*speed) yield break;
        int station;
        int outward;
        long sailing;
        bool Reaches(int cell) => patient.Naval ? routes!.ReachesAtSea(cell,patient.Unit.Cell) : routes!.Reaches(cell,patient.Unit.Cell);
        if (Reaches(ship.Cell))
        {
            station=ship.Cell; outward=0; sailing=0;
        }
        else
        {
            var approach=approaches.GetOrAdd((patient.Unit.Id,speed),key=>routes!.Approach(
                map.Within(patient.Unit.Cell,4,true).Where(c=>world.Cells[c].Terrain.Sea &&
                    WorldUnitLayers.HasSpace(world,ship.Combatant.Profile,owner,c) && Reaches(c)),
                speed,rules.Movement.Search));
            if (approach(ship.Cell) is not {} voyage) yield break;
            station=voyage.Port; outward=voyage.Turns; sailing=voyage.Cost(ship.Cell);
        }
        if (!continuing && outward>horizon) yield break;
        var atStation=ship with {Cell=station};
        bool Funded(int p)=>returnPorts!.CanReplenish(ship,p);
        bool OnArrival(int port,int totalDays) => returnPorts!.CanReplenishAt(ship,port,Math.Max(0,totalDays-1));
        int outboundDays=Math.Max(1,outward);
        var back=homeward.GetOrAdd((ship.Id,station,speed),_=>routes!.NearestRefuge(atStation,Funded,rules.Movement.Search,speed,
            (p,days)=>OnArrival(p,checked(outboundDays+days))));
        var estimates=new List<NavalVoyage.Plan>();
        long onBoard=buildPort.HasValue ? 0 : ship.Rations;
        if (back is {} home)
        {
            long reserve=checked((2L+home.Turns)*daily);
            long required=checked(Math.Max(1,outward)*daily+reserve+patient.Cargo);
            if (required<=capacity) estimates.Add(new(required,outward,new(home.Port,null,[]),checked(outboundDays+home.Turns)));
        }
        var direct=estimates.FirstOrDefault();
        if (direct==null || onBoard<direct.Required)
        {
            var nearby=buildPort.HasValue ? [buildPort.Value] : routes!.NearbyPorts(ship.Cell).ToArray();
            long maxStock=nearby.Length==0 ? onBoard : (long)Math.Min(capacity,(decimal)onBoard+nearby.Max(budget.FleetLoadingStock));
            var stocks=NavalVoyage.FortStocks(world,ship).ToDictionary(k=>k.Key,
                k=>Math.Min(k.Value,fortStock.GetValueOrDefault(k.Key.Id)));
            if (stocks.Any(k=>k.Value>0))
            {
                void TryForts(long fuel)
                {
                    var plan=NavalVoyage.Find(world,ship,station,patient.Cargo,rules.Movement.Search,speed,daily,Funded,
                        fuel,stocks,false,continuing ? int.MaxValue : horizon,OnArrival);
                    if (plan is {Route.Forts.Count:>0}) estimates.Add(plan);
                }
                TryForts(onBoard);
                if (maxStock>onBoard && (direct==null || direct.Required>maxStock)) TryForts(maxStock);
            }
            bool canSailSafely=estimates.Any(plan=>plan.Required<=onBoard);
            if (!canSailSafely && (maxStock>=patient.Cargo+3m*daily || stocks.Any(k=>k.Value>0)))
            {
                // Keep the three-day attack allowance even for an empty hostile berth.
                // It becomes an actual food source only after capture and normal settlement.
                var raid=NavalVoyage.Find(world,ship,station,patient.Cargo,rules.Movement.Search,speed,daily,Funded,
                    onBoard,stocks,true,continuing ? int.MaxValue : horizon);
                if (raid==null && maxStock>onBoard)
                    raid=NavalVoyage.Find(world,ship,station,patient.Cargo,rules.Movement.Search,speed,daily,Funded,
                        maxStock,stocks,true,continuing ? int.MaxValue : horizon);
                if (raid!=null) estimates.Add(raid);
            }
        }
        foreach (var plan in estimates)
        {
            long required=plan.Required;
            bool ready=!buildPort.HasValue && ship.Rations>=required;
            int prior=ship.ReliefPort??-1;
            int dispatchPort=continuing && (uint)prior<(uint)map.Count && budget.Network.OpenPort(prior) ? prior :
                plan.Route.ReturnPort??routes!.NearestRefuge(ship,Funded,rules.Movement.Search,speed,OnArrival)?.Port??-1;
            var ports=buildPort.HasValue ? new[]{buildPort.Value} : ready ? new[]{dispatchPort} : routes!.NearbyPorts(ship.Cell);
            foreach (int port in ports)
            {
                if ((port<0 || port>=map.Count || !budget.Network.OpenPort(port)) && !(ready && port==-1)) continue;
                long take=0;
                int wait=ship.Combatant.ConstructionTurns;
                if (!ready)
                {
                    long stock=buildPort.HasValue ? 0 : urgentLoad.GetValueOrDefault(ship.Id,ship.Rations);
                    long increment=(capacity+(ship.Cell==port ? 1 : 4))/(ship.Cell==port ? 2 : 5);
                    if (increment<=0) continue;
                    int loading=checked((int)Math.Max(1,(required-stock+increment-1)/increment));
                    wait=checked(wait+loading);
                    long meals=urgentLoad.ContainsKey(ship.Id) && !buildPort.HasValue ? loading-1L : loading;
                    take=checked(Math.Max(0,required-stock)+meals*daily);
                    if (take>budget.FleetLoadingStock(port)) continue;
                }
                bool unavailable=ship.Acted && !buildPort.HasValue && (plan.Arrival>0 || patient.Naval && !continuing);
                int delay=checked(wait+(unavailable ? 1 : 0));
                if (delay>0 && plan.Route.ReturnPort is int homePort && !OnArrival(homePort,checked(delay+plan.DockingDays))) continue;
                int arrival=checked(delay+plan.Arrival);
                if (arrival>horizon && !continuing) continue;
                var order=new Assignment(port,patient.Unit.Id,station,required,ship.Id){Route=plan.Route};
                long spare=ready && plan.Route.Forts.Count==0 ? Math.Max(0,ship.Rations-required) : 0;
                yield return new(order,port>=0 ? budget.Ledger.Group(port) : budget.Network.Home,take,arrival,sailing,spare,continuing);
            }
        }
    }
}
