using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public static partial class WorldAi
{
    private static AiProductionPlan? PlanReliefRecruitment(WorldState world, FactionState faction, int[] owned,
        WorldAiRules ai, WorldProductionRules production, AiPortRelief dispatch, AiFoodBudget food,
        Func<int, RecruitmentOffer, bool> legal, Func<int, RecruitmentOffer, bool> affordable,
        Func<int, bool> exposed, int? freeSlots)
    {
        Resources Price(int cell, RecruitmentOffer offer) =>
            WorldActions.RecruitmentCost(world, cell, offer, ai.Movement.Extensions);
        AiProductionPlan Plan(string task, AiRecruitCommand? command) =>
            new(world.Revision, world.AiRandomState, world.AiRandomState, task, command);
        AiRecruitCommand Recruit(int cell, string offer, AiPortRelief.Assignment? mission = null) =>
            new(world.Revision, cell, offer, RecruitIdentity(world), ReliefRecipient: mission?.Recipient, ReliefRoute: mission?.Route);

        var ships = production.Groups.Where(g => g.Naval).SelectMany(g => g.HighestFirst)
            .Select(id => production.Offers[id]).Where(o => o.Template!.Profile.Category == "naval"
                && !WorldUnitLayers.Air(world, o.Template.Profile) && faction.Recruitment.ContainsKey(o.Id))
            .OrderBy(o => (decimal)o.Cost.Money + o.Cost.Industry + o.Cost.Food)
            .ThenBy(o => o.Id, StringComparer.Ordinal).ToArray();
        if (ships.Length == 0) return null;
        var candidates = new List<(int Port, UnitState Ship)>();
        var unaffordable = new List<(int Port, UnitState Ship)>();
        foreach (int port in owned.Where(i => world.Cells[i].BuildingKind == "port" && food.Network.OpenPort(i)))
        foreach (var offer in ships)
        {
            if (!legal(port, offer)) continue;
            var ship = WorldActions.PrepareRecruit(world, faction, port, offer.Id, offer, ai.Movement.Extensions);
            (affordable(port, offer) ? candidates : unaffordable).Add((port, ship));
        }
        long LocalPrice(int port, UnitState ship) => food.Ledger.Group(port) == food.Network.Home
            ? Price(port, production.Offers[ship.Id]).Food : 0;
        var request = dispatch.BuildRequests(candidates, LocalPrice).FirstOrDefault();
        if (request == null && unaffordable.Count == 0) return null;

        // When a ship competes with infantry for scarce funds or the last army slot, protect
        // threatened, ungarrisoned cities first. Count each actual legal recruitment site once.
        var guards = new List<(int Cell, RecruitmentOffer Offer, Resources Price)>();
        if (production.Tasks.Any(t => t.Id == "recruit" && t.Weight > 0))
        {
            var infantry = production.Groups.Where(g => !g.Naval).SelectMany(g => g.HighestFirst)
                .Select(id => production.Offers[id]).Where(o => o.Template!.Profile.Category == "infantry"
                    && !WorldUnitLayers.Air(world, o.Template.Profile)).ToArray();
            foreach (int city in owned.Where(i => world.Cells[i].BuildingKind == "city" && exposed(i))
                .OrderByDescending(i => faction.Capital?.Cell == i))
            {
                var guard = infantry.Where(o => legal(city, o)).Select(o => (Offer: o, Price: Price(city, o)))
                    .OrderByDescending(g => affordable(city, g.Offer))
                    .ThenBy(g => (decimal)g.Price.Money + g.Price.Industry + g.Price.Food)
                    .ThenBy(g => g.Offer.Id, StringComparer.Ordinal).FirstOrDefault();
                if (guard.Offer != null) guards.Add((city, guard.Offer, guard.Price));
            }
        }
        if (guards.Count > 0)
        {
            if (request == null && dispatch.BuildRequests(unaffordable, LocalPrice).Count == 0) return null;
            bool scarce = request == null || freeSlots <= guards.Count;
            if (request != null)
            {
                var price = Price(request.Port, production.Offers[request.ShipId]);
                var funds = faction.Resources;
                scarce |= funds.Money - price.Money < guards.Sum(g => (decimal)g.Price.Money)
                    || funds.Industry - price.Industry < guards.Sum(g => (decimal)g.Price.Industry)
                    || funds.Food - price.Food < guards.Sum(g => (decimal)g.Price.Food);
                if (world.Theater is {} theater && theater.Decisions.TryGetValue(faction.Id, out var decision)
                    && decision.Budgets is {} budgets)
                {
                    int sector = theater.SectorAt(request.Port);
                    var wallet = budgets.FirstOrDefault(b => b[0] == sector);
                    var localGuards = guards.Where(g => theater.SectorAt(g.Cell) == sector).ToArray();
                    scarce |= (decimal)(wallet?[1] ?? 0) - price.Money < localGuards.Sum(g => (decimal)g.Price.Money)
                        || (decimal)(wallet?[2] ?? 0) - price.Industry < localGuards.Sum(g => (decimal)g.Price.Industry);
                }
                int portGroup = food.Ledger.Group(request.Port);
                decimal remaining = request.PortStockAfterOrder;
                foreach (var guard in guards)
                {
                    if (portGroup == food.Network.Home) remaining -= guard.Price.Food;
                    if (food.Ledger.Group(food.Network.StoreAt(guard.Cell)) == portGroup)
                    {
                        var unit = new UnitState { Combatant = guard.Offer.Template!, Support = guard.Offer.Support,
                            Veterancy = faction.Recruitment[guard.Offer.Id].Veterancy };
                        remaining -= RegionalFood.Capacity(unit, RegionalFood.BaseNeed(unit) * food.ConsumptionFactor, false);
                    }
                }
                scarce |= remaining < 0;
            }
            if (scarce)
            {
                foreach (var guard in guards)
                    if (CityRecruitmentWindow(world, guard.Cell) && affordable(guard.Cell, guard.Offer))
                        return Plan("recruit", Recruit(guard.Cell, guard.Offer.Id));
                return Plan("recruit", null);
            }
        }
        return request == null ? null : Plan("naval", Recruit(request.Port, request.ShipId, request));
    }
}
