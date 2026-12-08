using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

// The only mutation capability is SetOwner; sealing revokes it before a proof escapes.
internal sealed class OwnershipBuffer
{
    private readonly IReadOnlyList<CellState> source;
    private CellState[]? cells;
    private readonly Dictionary<int, CellState> originals = new();
    private bool sealedBuffer;
    private readonly Func<int,bool>? protectedSite;
    internal OwnershipBuffer(IReadOnlyList<CellState> source,Func<int,bool>? protectedSite=null)
    {
        this.source = source; this.protectedSite=protectedSite;
        // Only engine-owned immutable input can defer the copy. A caller wrapper
        // still snapshots immediately, before the caller could replace its entries.
        if (source is not FrozenWorldCells || !PlanningScope.FrozenSnapshots) CopyCells();
    }
    private void CopyCells()
    {
        cells = source is FrozenWorldCells frozen ? frozen.CopyEntries() : source.ToArray();
        RuleMetrics.Count("ownership.arraysCreated");
        RuleMetrics.Count("ownership.copiedCells", source.Count);
    }
    internal CellState this[int index] => cells == null ? source[index] : cells[index];
    internal IEnumerable<int> Touched => originals.Keys;
    internal void SetOwner(int index, string? owner)
    {
        if (sealedBuffer) throw new InvalidOperationException("Ownership buffer is sealed");
        var current = this[index];
        if (current.Owner == owner || protectedSite?.Invoke(index)==true) return;
        if (cells == null) CopyCells();
        originals.TryAdd(index, current);
        var original = originals[index];
        // District rules can revoke a provisional claim on this same move.
        cells![index] = original.Owner == owner ? original : original with { Owner = owner, BesiegedOwner = null };
    }
    internal IReadOnlyList<CellState> Seal()
    {
        if (sealedBuffer) throw new InvalidOperationException("Ownership buffer is sealed");
        sealedBuffer = true;
        if (cells == null) { RuleMetrics.Count("ownership.sharedUnchanged"); return source; }
        return PlanningScope.FrozenSnapshots ? FrozenWorldCells.TakeOwnership(cells, source, Touched) : Array.AsReadOnly(cells);
    }
}

internal sealed class MovementOwnership
{
    internal WorldState Source { get; }
    internal IReadOnlyList<CellState> Cells { get; }
    internal IReadOnlyList<int> Changed { get; }
    private MovementOwnership(WorldState source, OwnershipBuffer buffer)
    {
        Source = source;
        Changed = Array.AsReadOnly(buffer.Touched.Where(i => source.Cells[i].Owner != buffer[i].Owner).OrderBy(i => i).ToArray());
        Cells = buffer.Seal();
    }
    internal static MovementOwnership Move(WorldState source, HexMap map, IReadOnlyCollection<int> occupied,
        IReadOnlyList<int> path, string owner, TerritoryMoveRules rules, bool capture = true, bool captureLanding = false)
    {
        var faction=source.Factions.First(f=>f.Id==owner);
        Func<int,bool>? guest = source.RegionalSupply && faction.Transit.Count>0 ? SupplyNetwork.For(source,owner).GuestSite : null;
        var protectedOwners=source.Theater==null ? null : source.Factions.Where(f=>f.Id!=owner &&
            WorldDiplomacy.Relation(source,owner,f.Id,[])!="hostile").Select(f=>f.Id).ToHashSet(StringComparer.Ordinal);
        var buffer = new OwnershipBuffer(source.Cells, protectedOwners==null ? guest : i =>
            guest?.Invoke(i)==true || source.Cells[i].Owner is {} sovereign && protectedOwners.Contains(sovereign));
        if (!capture)
        {
            // An airborne composite deploys its ground component only at the
            // landing hex; flying over a district does not occupy its path.
            if (captureLanding && rules.ClaimEndpoint)
            {
                buffer.SetOwner(path[^1], owner);
                JurisdictionClaims.MoveOwners(source, buffer, new[] { path[0], path[^1] }, owner);
            }
            return new(source, buffer);
        }
        TerritoryClaims.MoveOwners(map, source.Cells, occupied, path, owner, rules, buffer);
        JurisdictionClaims.MoveOwners(source, buffer, path, owner);
        return new(source, buffer);
    }
}
