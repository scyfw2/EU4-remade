using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public static partial class TransitDiplomacy
{
    // The opening supply review and a later confirmed landing share one purchase.
    private const long TreasuryReserve = 60;
    private const string AiPurchaseUse = "ai.transit_purchase";

    private static bool CanBuy(FactionState faction, int cost) => !faction.Human && !faction.Defeated
        && !faction.TurnUses.ContainsKey(AiPurchaseUse) && faction.Resources.Money >= cost + TreasuryReserve;

    private static (WorldState World, FactionState Buyer) WithAccess(WorldState world, FactionState buyer, string host, int cell)
    {
        var projected = buyer with { Transit = buyer.Transit.Append(new(host,cell,Term)).ToArray() };
        return (world with { Factions = world.Factions.Select(f => f.Id == buyer.Id ? projected : f).ToArray() }, projected);
    }

    internal static WorldChange? AiPurchase(WorldState world, WorldTurnRules turns)
    {
        if (!world.RegionalSupply || world.Jurisdictions == null || world.Phase != TurnPhase.Active) return null;
        var buyer = world.Factions.First(f => f.Id == world.ActiveFaction);
        if (!CanBuy(buyer,Cost(0))
            || WorldDiplomacy.Dormant(world,buyer.Id,turns.NeutralCamps)) return null;
        var allies = world.Factions.Where(f => f.Id != buyer.Id && !f.Defeated && WorldDiplomacy.Allied(world,buyer.Id,f.Id)).ToArray();
        if (allies.Length == 0) return null;

        int factor = WorldArmyCapacity.IsOverLimit(world,buyer.Id) ? 2 : 1;
        var vulnerable = world.Units.Where(u => u.Owner == buyer.Id && RegionalFood.Carries(world,u)
                && (!world.Cells[u.Cell].Terrain.Sea || world.Cells[u.Cell].BuildingKind == "port"))
            .Select(u => (Unit: u, Need: checked(RegionalFood.BaseNeed(u)*factor)))
            .Where(p => p.Need > 0 && p.Unit.Rations <= 3m*p.Need)
            .Select(p => (p.Unit.Id, Weight: 4 - (int)(p.Unit.Rations/p.Need))).ToArray();
        if (vulnerable.Length == 0) return null;

        int Risk(WorldState next, FactionState faction)
        {
            // Reserve other units' meals first according to the existing supply rules.
            // A newly opened route is useful only if the buyer can fund the full ration.
            var unpaid = new Dictionary<string,long>(StringComparer.Ordinal);
            _ = new AiFoodBudget(next,faction,turns,unpaidMeals:unpaid);
            return vulnerable.Where(p => unpaid.ContainsKey(p.Id)).Sum(p => p.Weight);
        }

        int baseline = Risk(world,buyer);
        if (baseline == 0) return null;
        TransitOffer? best = null;
        FactionState? bestHost = null;
        decimal bestValue = 0;
        foreach (var host in allies)
        foreach (var offer in ContractOffers(world,buyer,host))
        {
            if (!offer.Affordable || offer.Turns > 0 || buyer.Resources.Money - offer.Cost < TreasuryReserve) continue;
            var (option,projected) = WithAccess(world,buyer,host.Id,offer.Cell);
            decimal value = (decimal)(baseline - Risk(option,projected)) / offer.Cost;
            if (value <= bestValue) continue;
            bestValue = value;
            best = offer;
            bestHost = host;
        }
        return best == null ? null : Purchase(world,buyer,bestHost!,best);
    }

    internal static WorldChange? AiLandingLease(WorldState world, FactionState buyer, UnitState unit,
        IReadOnlyList<int> path, HexMap map)
    {
        if (!world.RegionalSupply || world.Jurisdictions == null || !CanBuy(buyer,Cost(0))
            || !unit.Transport || !RegionalFood.Carries(world,unit) || !world.Cells[unit.Cell].Terrain.Sea
            || path.Count == 0 || world.Cells[path[^1]].Terrain.Sea) return null;
        long need = RegionalFood.Daily(world,unit);
        if (need <= 0 || unit.Rations - RegionalFood.Capacity(unit,need,false) < 3m*need) return null;

        // Only the already accepted voyage may buy a port. Follow its actual landfall,
        // which can be a different hex from the final inland destination.
        int beach = path.First(i => !world.Cells[i].Terrain.Sea);
        if (path.SkipWhile(i => i != beach).Any(i => world.Cells[i].Terrain.Sea)) return null;
        var ports = map.Within(beach,6,true).Where(i => world.Cells[i].BuildingKind == "port"
            && world.Cells[i].Owner is {} host && host != buyer.Id && WorldDiplomacy.Allied(world,buyer.Id,host))
            .OrderBy(i => map.Distance(beach,i)).ThenBy(i => i).ToArray();
        if (ports.Length == 0 || RegionalFood.LandingPreview(world,unit,path) is not { Lost: > 0 } baseline) return null;
        var ledger = new RegionalFood.Ledger(world,buyer);
        int destination = path[^1];
        if (ledger.Net.Routes(destination).Select(r => r.Group).Distinct().Sum(ledger.Total) >= need) return null;

        foreach (int port in ports)
        {
            var host = world.Factions.First(f => f.Id == world.Cells[port].Owner);
            var offer = ContractOffers(world,buyer,host).FirstOrDefault(o => o.Cell == port);
            if (offer is not { Affordable:true, Turns:0 }) continue;
            var (option,_) = WithAccess(world,buyer,host.Id,port);
            var net = SupplyNetwork.For(option,buyer.Id);
            if (RegionalFood.LandingPreview(option,unit,path) is { } load && load.Port == port
                && load.Deposited >= baseline.Lost && net.Routes(destination).Any(r => r.Group == net.RegionOfStore(port)))
                return Purchase(world,buyer,host,offer);
        }
        return null;
    }
}
