using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public sealed partial class SupplyNetwork
{
    // Only inspected on an unsupplied selection. Re-run the same depot and
    // coastal searches without enemy occupation, never without terrain limits.
    private readonly Lazy<Distribution> unobstructed;
    internal sealed record Interruption(int[] Path, int[] Depots, int Blocker, bool Coastal);

    internal Interruption? InterruptedDelivery(int cell, IReadOnlyList<Route> live, Func<int,bool> funded)
    {
        if (blocked.Count == 0 || world.Cells[cell].Terrain.Sea && !OpenPort(cell)) return null;
        var clear = unobstructed.Value;
        if (clear.Routes[cell] is not { } ends) return null;
        var net = distribution.Value;
        var accessible = live.Select(r => r.Group).ToHashSet();
        var usable = Routes(cell).GroupBy(r => r.Source).ToDictionary(g => g.Key, g => g.First());
        // Work backwards from the recipient. Prefer a functioning last mile
        // over a blocked shortcut to the same depot. Stop upon reaching the
        // first newly accessible funded component, not its most distant store.
        var best = new Dictionary<int,(int Steps, int Next, int[] Path, bool Coastal)>();
        var queue = new SortedSet<(int Steps,int Depot)>();
        void Visit(int depot, int steps, int next, int[] path, bool coastal)
        {
            if (best.TryGetValue(depot, out var prior) && prior.Steps <= steps) return;
            best[depot] = (steps, next, path, coastal);
            queue.Add((steps, depot));
        }
        foreach (var end in ends)
        {
            if (world.Cells[cell].Terrain.Sea && end.Source != cell) continue;
            var r = usable.TryGetValue(end.Source, out var active) ? active : end;
            Visit(r.Source, r.Path.Length - 1, -1, r.Path, r.Coastal);
        }
        Interruption? fallback = null;
        while (queue.Count > 0)
        {
            var item = queue.Min;
            queue.Remove(item);
            int current = item.Depot;
            if (best[current].Steps != item.Steps) continue;
            int group = net.Groups[current];
            if (!accessible.Contains(group) && (funded(group) || live.Count == 0 && fallback == null))
            {
                var path = new List<int>();
                var depots = new List<int>();
                bool coastal = false;
                for (int depot = current; depot >= 0; depot = best[depot].Next)
                {
                    var leg = best[depot];
                    depots.Add(depot);
                    // Relay legs here go source to destination. Final paths
                    // are stored in the opposite direction in Distribution.
                    if (leg.Next < 0)
                    {
                        coastal = leg.Coastal;
                        path.AddRange(leg.Path.Reverse().Skip(path.Count == 0 ? 0 : 1));
                    }
                    else path.AddRange(leg.Path.Skip(path.Count == 0 ? 0 : 1));
                }
                int cut = path.FindIndex(blocked.Contains);
                if (cut >= 0)
                {
                    int blocker = path[cut];
                    path.Reverse();
                    var result = new Interruption(path.ToArray(), depots.ToArray(), blocker, coastal);
                    if (funded(group)) return result;
                    fallback = result;
                }
            }
            net.Links.TryGetValue(current, out var realLinks);
            foreach (var edge in clear.Links[current])
            {
                int upstream = edge.Key;
                // A detour through functioning depots is still connected.
                bool active = realLinks != null && realLinks.ContainsKey(upstream);
                if (!active && net.Groups[upstream] == group) continue;
                int[] leg = active ? realLinks![upstream] : edge.Value;
                Visit(upstream, item.Steps + leg.Length - 1, current, leg, false);
            }
        }
        return fallback;
    }
}
