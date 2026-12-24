using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public static partial class RegionalFood
{
    public static object? DistrictView(WorldState w, string owner, int cell)
    {
        if (!w.RegionalSupply) return null;
        var net = SupplyNetwork.For(w, owner);
        bool guest = net.GuestSite(cell);
        if (w.Cells[cell].Owner != owner && !guest) return null;
        var ledger = new Ledger(w, w.Factions.Single(f => f.Id == owner));
        int store = net.StoreAt(cell), group = ledger.Group(store);
        bool depot = w.Cells[cell].BuildingKind is "city" or "industry" or "stable" or "port";
        var flow = depot && !guest ? DistrictTotals(w, owner, cell) : default;
        return new
        {
            depot, guest, mainland = net.Capital >= 0 && group == net.Home,
            local = ledger.Stock(store), available = ledger.Total(group),
            produced = flow.Produced, spent = flow.Spent, levy = flow.Levy, net = flow.Net, relief = flow.Relief
        };
    }

    // The client draws from the last element of Path (sender) toward the
    // first (recipient). A working chain is represented by its last leg only.
    private sealed record DisplayRoute(int Source, int[] Path, int[] Depots, bool Coastal, string Kind,
        long Amount, int? Blocker = null);

    // Run the selected vessel through the same emergency and bulk-loading
    // passes as settlement. Only withdrawals for this vessel create lines.
    private static long PreviewLoading(WorldState w, UnitState ship, Ledger funds, WorldTurnRules? turns,
        List<DisplayRoute> deliveries)
    {
        var sea = NavalSupplyRoutes.For(w, ship.Owner);
        var ports = sea.NearbyPorts(ship.Cell).GroupBy(funds.Group).ToDictionary(g => g.Key, g => g.First());
        if (ports.Count == 0) return 0;
        var units = w.Units.ToArray();
        int slot = Array.FindIndex(units, u => u.Id == ship.Id);
        if (slot < 0) return 0;
        var ledger = new Ledger(funds);
        int factor = WorldArmyCapacity.IsOverLimit(w, ship.Owner) ? 2 : 1;
        var army = Enumerable.Range(0, units.Length).Where(i => units[i].Owner == ship.Owner)
            .OrderBy(i => units[i].Id, StringComparer.Ordinal);
        var troops = PayGroundMeals(w, ledger, units, army, factor);
        var before = ports.Keys.ToDictionary(g => g, ledger.Total);
        long national = ledger.National;
        var relays = new FieldRelays(w, ship.Owner, ledger, units, turns);
        relays.FeedShips(new[] { slot }, () =>
        {
            var packs = ports.Keys.ToDictionary(g => g, ledger.Total);
            RefillPacks(w, ledger, units, troops, factor);
            foreach (int group in ports.Keys) before[group] -= packs[group] - ledger.Total(group);
        });
        long relief = national - ledger.National;
        foreach (var (group, port) in ports)
        {
            long emergency = group == ledger.Net.Home ? relief : 0;
            long amount = before[group] - ledger.Total(group) + emergency;
            if (amount <= 0) continue;
            deliveries.Add(new(port, sea.LoadingPath(port, ship.Cell), new[] { port }, false,
                emergency > 0 ? "reserve" : "port", amount));
        }
        return relief;
    }

    public static object View(WorldState w, UnitState u) => View(w, u, null);

    public static object View(WorldState w, UnitState u, WorldTurnRules? turns)
    {
        bool sea = w.Cells[u.Cell].Terrain.Sea, carried = Carries(w, u);
        var ledger = new Ledger(w, w.Factions.Single(f => f.Id == u.Owner));
        var network = ledger.Net;
        var routes = !carried ? Array.Empty<SupplyNetwork.Route>() : network.Routes(u.Cell)
            .GroupBy(r => r.Group).Select(g => g.First()).ToArray();
        long need = Daily(w, u), capacity = Capacity(u, need, sea);
        bool ship = Warship(u);
        long relayMax = ship ? ShipCapacity(u) : FortCapacity(u);
        string? relayKind = ship ? "ship" : relayMax > 0 ? "fort" : null;
        int? returnTurns = null;
        long? returnReserve = null;
        long transferable = u.Combatant.ConstructionTurns > 0 ? 0 : u.Rations;
        var relays = new FieldRelays(w, u.Owner, ledger, w.Units.ToArray(), turns, mealsPaid: false);
        long relayAvailable = carried ? relays.AvailableAt(u.Cell, u.Id) : 0;
        if (ship)
        {
            returnTurns = relays.ReturnTurns(u);
            returnReserve = relays.ReturnReserve(u);
            transferable = relays.Available(u, returnReserve);
        }

        string Name(int cell) => w.Cells[cell].Name ?? (w.Cells[cell].BuildingKind switch
        {
            "port" => "港口", "industry" => "工厂", "stable" => "马厩", _ => "城市"
        });
        long available = routes.Sum(r => ledger.Total(r.Group));
        var domestic = network.Capital >= 0 ? routes.FirstOrDefault(r => r.Group == network.Home) : null;
        var deliveries = new List<DisplayRoute>();
        // Predict the current meal from this snapshot. A shared pool may be
        // reached via several depots; only debit it once, via the nearest one.
        long due = carried ? need : 0;
        foreach (var r in routes)
        {
            if (due == 0) break;
            long amount = Math.Min(due, ledger.Total(r.Group));
            if (amount <= 0) continue;
            deliveries.Add(new(r.Source, r.Path, new[] { r.Source }, r.Coastal, "depot", amount));
            due -= amount;
        }
        long relief = domestic == null ? 0 : Math.Max(0,Math.Min(due, ledger.National));
        if (relief > 0 && domestic != null)
        {
            int idx = deliveries.FindIndex(r => r.Source == domestic.Source);
            if (idx >= 0) deliveries[idx] = deliveries[idx] with { Kind = "reserve", Amount = deliveries[idx].Amount + relief };
            else deliveries.Add(new(domestic.Source, domestic.Path, new[] { domestic.Source }, domestic.Coastal, "reserve", relief));
            due -= relief;
        }

        if (ship && sea && u.Rations < relayMax)
            relief = PreviewLoading(w, u, ledger, turns, deliveries);

        // Transfer runs on a disposable unit array, preserving the same donor
        // order and naval return reserves as settlement, without mutating play.
        if (carried && need > 0 && due >= u.Rations && relayAvailable > 0 && u.LastSupplyRound != w.Round)
        {
            var debits = new Dictionary<string,long>(StringComparer.Ordinal);
            long taken = relays.Transfer(u.Cell, Capacity(u, need, sea:false), shipsOnly:false, debits:debits,
                recipient:u.Id, mealDue:due - u.Rations);
            due -= Math.Min(due, taken);
            var delivery = NavalSupplyRoutes.For(w, u.Owner);
            foreach (var donor in w.Units)
            {
                if (!debits.TryGetValue(donor.Id, out long amount)) continue;
                int[] path = delivery.RelayPath(donor.Cell, u.Cell);
                Array.Reverse(path);
                deliveries.Add(new(donor.Cell, path, new[] { donor.Cell }, false, Warship(donor) ? "ship" : "fort", amount));
            }
        }

        var cut = due > 0 ? network.InterruptedDelivery(u.Cell, routes,
            group => ledger.Total(group) > 0 || network.Capital >= 0 && group == network.Home && ledger.National > 0) : null;
        if (cut != null)
            deliveries.Add(new(cut.Depots[0], cut.Path, cut.Depots, cut.Coastal, "blocked", 0, cut.Blocker));
        if (deliveries.Count == 0 && due > 0 && routes.Length > 0)
        {
            var nearest = routes[0];
            deliveries.Add(new(nearest.Source, nearest.Path, new[] { nearest.Source }, nearest.Coastal, "depot", 0));
        }
        string status = deliveries.Count == 0 && (!carried || need == 0) ? "none" : due == 0 ? (relief > 0 ? "reserve" : "normal")
            : cut != null ? "blocked" : deliveries.Count == 0 ? "range" : "short";
        var primary = deliveries.FirstOrDefault();
        string? raidPortName = u.ReliefRoute?.RaidPort is int raid && (uint)raid < (uint)w.Cells.Count
            ? Name(raid) : null;
        var fortCall = u.ReliefRoute?.Forts.FirstOrDefault();
        long standard = u.Support.FoodConsumption;
        return new
        {
            carried, sea, relayKind, relayStock = u.Rations, relayMax, returnTurns, returnReserve,
            raidPort = u.ReliefRoute?.RaidPort, raidPortName, fortLoad = fortCall?.Rations, transferable, relayAvailable,
            loading = ship && u.SupplyLoadingRound == w.Round,
            navalReserveDays = ship && standard > 0 ? (decimal)u.Rations / standard : (decimal?)null,
            navalReserveMax = standard > 0 ? relayMax / standard : 0, docked = sea && network.OpenPort(u.Cell),
            need, rations = u.Rations, capacity = relayKind != null ? relayMax : capacity, hunger = u.HungryTurns,
            path = primary?.Path ?? Array.Empty<int>(), source = primary?.Source ?? -1,
            sourceName = primary == null ? null : Name(primary.Source), status, relief,
            routes = deliveries.Select(d => new
            {
                path = d.Path, depots = d.Depots, source = d.Source, distance = d.Path.Length - 1,
                names = d.Depots.Select(i => d.Kind == "ship" ? "军舰" : d.Kind == "fort" ? "要塞" : Name(i)).ToArray(),
                amount = d.Amount, coastal = d.Coastal, kind = d.Kind, blocker = d.Blocker,
                status = d.Blocker != null ? "blocked" : d.Kind == "reserve" ? "reserve" : due > 0 ? "short" : "normal"
            }).ToArray(),
            blocker = cut?.Blocker, available, mainland = domestic != null
        };
    }
}

internal sealed partial class NavalSupplyRoutes
{
    // NearbyPorts has already verified this sea-only path. Its nine-step
    // search is distinct from four-step relays and port-to-shore deliveries.
    internal int[] LoadingPath(int port, int vessel)
    {
        var visited = waters.GetOrAdd(port, i => Delivery(i, true));
        var path = new int[visited[vessel].Steps + 1];
        for (int i = 0, cell = vessel; i < path.Length; i++, cell = visited[cell].Parent)
            path[i] = cell;
        return path;
    }
}
