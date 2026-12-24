using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

// A designer's order is independent of the imported behaviour. Resetting an
// edited order can therefore restore the template before starting a battle.
public sealed record CampaignAiOrder(string Mode, int Release, int Alert, string Task,
    int? Target, int Strength, int Radius, bool Alerted = false)
{
    public void Validate(WorldState state)
    {
        if (Mode is not ("free" or "guard" or "wait") || Release is < 0 or > 999 || Alert is < 0 or > 6
            || Task is not ("auto" or "advance" or "defend") || Strength is < 1 or > 3 || Radius is < 0 or > 6)
            throw new RuleViolation("campaign.order", "AI 行为参数超出可用范围");
        if (Task == "auto" ? Target != null :
            Target is not int cell || (uint)cell >= (uint)state.Cells.Count || !state.Cells[cell].Terrain.Active)
            throw new RuleViolation("campaign.order_target", "请在战役范围内选择目标格");
    }
    internal bool Locked(int round) => Mode != "free" && !Alerted && (Release == 0 || round < Release);
}

public static class CampaignAiOrders
{
    public static CampaignAiOrder? Get(WorldState state, string unitId) =>
        state.CampaignOrders != null && state.CampaignOrders.TryGetValue(unitId,out var order) ? order : null;

    public static bool IsLocked(WorldState state, UnitState unit) => Get(state,unit.Id)?.Locked(state.Round) == true;

    // Record contact on the committed path as well as at turn boundaries. A
    // passing enemy can leave the zone before the sentry gets its first turn.
    public static WorldState Observe(WorldState state, string? movingId = null, IReadOnlyList<int>? path = null)
    {
        var orders = state.CampaignOrders;
        if (orders == null || !orders.Values.Any(o => o.Alert > 0 && o.Locked(state.Round))) return state;
        var map = new HexMap(state.Width,state.Height);
        var actor = movingId == null ? null : state.Units.FirstOrDefault(u => u.Id == movingId);
        Dictionary<string,CampaignAiOrder>? changed = null;
        foreach (var unit in state.Units)
        {
            if (!orders.TryGetValue(unit.Id,out var order) || order.Alert == 0 || !order.Locked(state.Round)) continue;
            bool Enemy(UnitState other) => other.Owner != unit.Owner &&
                WorldDiplomacy.Hostile(state,unit.Owner,other.Owner,state.DiplomacyNeutralCamps);
            bool Close(int cell) => map.Distance(unit.Cell,cell) <= order.Alert;
            bool contact = actor != null && actor.Id != unit.Id
                ? Enemy(actor) && (Close(actor.Cell) || path?.Any(Close) == true)
                : state.Units.Any(other => Close(other.Cell) && Enemy(other));
            if (!contact) continue;
            changed ??= orders.ToDictionary(p => p.Key,p => p.Value,StringComparer.Ordinal);
            changed[unit.Id] = order with { Alerted = true };
        }
        return changed == null ? state : state with { CampaignOrders = changed };
    }
}
