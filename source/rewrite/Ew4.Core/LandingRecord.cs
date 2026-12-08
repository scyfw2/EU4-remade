using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

// Only the landed unit owns this record. Its identified companions may consult it
// while afloat; undoing that landing also removes its effect on the rest of the wave.
public sealed record LandingRecord
{
    public int Round { get; init; }
    public int FirstRound { get; }
    public int Beach { get; }
    public IReadOnlyList<string> Followers { get; }
    public IReadOnlyList<string> RecentDefenders { get; }

    public LandingRecord(int round,int firstRound,int beach,IReadOnlyList<string> followers,IReadOnlyList<string> recentDefenders)
    {
        Round=round; FirstRound=firstRound; Beach=beach;
        Followers=Array.AsReadOnly(followers.ToArray());
        RecentDefenders=Array.AsReadOnly(recentDefenders.ToArray());
    }
    internal const int SupportRounds = 3;
    internal const int ShoreRadius = 2;

    internal void Validate(int round, IReadOnlyList<CellState> cells)
    {
        if (FirstRound < 1 || Round < FirstRound || Round > round || Beach < 0 || Beach >= cells.Count)
            throw new RuleViolation("world.landing", "Invalid landing record");
    }

    internal bool Covers(int round, HexMap map, int cell) =>
        round >= FirstRound && round - FirstRound < SupportRounds && map.Distance(Beach,cell) <= ShoreRadius;

    internal static IEnumerable<LandingRecord> ForFollower(WorldState world, UnitState unit) =>
        world.Units.Where(u => u.Owner == unit.Owner && u.Landing != null && !world.Cells[u.Cell].Terrain.Sea)
            .Select(u => u.Landing!).Where(m => m.Followers.Contains(unit.Id) && (unit.Landing == null || m.FirstRound > unit.Landing.Round))
            .OrderBy(m => m.FirstRound).ThenBy(m => m.Beach);

    internal static LandingRecord Arrive(WorldState world, UnitState unit, int water, int beach)
    {
        var map = new HexMap(world.Width,world.Height);
        // A following wave member inherits the original dates and roster. Its own
        // reluctance to embark again starts on the turn it actually lands.
        var original = ForFollower(world,unit).FirstOrDefault(m => map.Distance(m.Beach,beach)<=ShoreRadius);
        if (original != null) return original with { Round=world.Round };

        var sea = new HashSet<int>{water};
        var queue = new Queue<(int Cell,int Steps)>();
        queue.Enqueue((water,1));
        var enemies = WorldUnitLayers.Surface(world).Where(u =>
            WorldDiplomacy.Hostile(world,unit.Owner,u.Owner,world.DiplomacyNeutralCamps)).ToArray();
        var occupied = enemies.Select(u => u.Cell).ToHashSet();
        while (queue.TryDequeue(out var step))
        {
            if (step.Steps == 3) continue;
            for (int d=0; d<6; d++)
            {
                int next=map.Neighbor(step.Cell,d);
                if (next<0 || !world.Cells[next].Terrain.Sea || !world.Cells[next].Terrain.CanTraverse()
                    || !world.Cells[step.Cell].Terrain.AllowsSeaEntry(d) || occupied.Contains(next) || !sea.Add(next)) continue;
                queue.Enqueue((next,step.Steps+1));
            }
        }
        var followers = world.Units.Where(u => u.Owner==unit.Owner && u.Id!=unit.Id && u.Transport
            && RegionalFood.Carries(world,u) && sea.Contains(u.Cell)).Select(u => u.Id)
            .OrderBy(id => id,StringComparer.Ordinal).ToArray();
        var defenders = enemies.Where(u => map.Distance(u.Cell,beach)<=ShoreRadius
            && AiSupplyRoute.RetreatWeight(u,world.Round,true)<1).Select(u => u.Id)
            .OrderBy(id => id,StringComparer.Ordinal).ToArray();
        return new(world.Round,world.Round,beach,followers,defenders);
    }
}
