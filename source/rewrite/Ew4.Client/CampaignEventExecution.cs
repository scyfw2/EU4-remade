using Ew4.Core;

namespace Ew4.Client;

public sealed partial class ClientGame
{
    // Called after a real action has settled, never from AI projections. All
    // conditions see the same before/after pair, even when two orders conflict.
    private static WorldChange ApplyCommandEvents(WorldState? before, WorldChange change,
        IReadOnlyList<WorldMovement> movements)
    {
        var w = change.State;
        if (w.CampaignAiEvents is not { Count: > 0 } events
            || change.Notices.Any(n => n.Kind == "unit.move_undone")) return change;
        var matched = new List<int>();
        var map = new HexMap(w.Width, w.Height);
        var owners = w.Factions.ToDictionary(f => f.Id, f => f.Camp, StringComparer.Ordinal);
        var alive = w.Units.ToDictionary(u => u.Id, StringComparer.Ordinal);
        bool SameCamp(string? owner, string reference) => owner != null && owners[owner] == owners[reference];
        bool Marked(WorldState world, CampaignAiEvent ev)
        {
            bool Counts(string? owner) => ev.Camp ? SameCamp(owner, ev.Owner!) : owner == ev.Owner;
            int left = 0;
            foreach (var u in world.Units)
                if (u.Objective && Counts(u.Owner) && ++left > ev.Count) return false;
            foreach (var c in world.Cells)
                if (c.Objective && Counts(c.Owner) && ++left > ev.Count) return false;
            return true;
        }
        bool Entered(CampaignAiEvent ev)
        {
            bool Inside(int cell) => map.Distance(cell, ev.Cell!.Value) <= ev.Radius;
            bool Enemy(WorldState world, UnitState u) =>
                WorldDiplomacy.Hostile(world, ev.Owner!, u.Owner, world.DiplomacyNeutralCamps);
            bool Occupied(WorldState world) => world.Units.Any(u => Inside(u.Cell) && Enemy(world, u));
            if (before != null && Occupied(before)) return false;
            if (Occupied(w)) return true;
            // A unit can march through a small zone without ending inside it.
            foreach (var movement in movements)
                if (movement.Path.Any(Inside) && (alive.GetValueOrDefault(movement.Unit)
                        ?? before?.Units.FirstOrDefault(u => u.Id == movement.Unit)) is { } actor && Enemy(w, actor))
                    return true;
            return false;
        }
        bool Match(CampaignAiEvent ev)
        {
            switch (ev.Trigger)
            {
                case "opening": return before == null;
                case "victory": return w.Outcome == BattleOutcome.Victory && before?.Outcome != BattleOutcome.Victory;
                case "round": return w.Outcome == BattleOutcome.Continue && w.Round == ev.Round && before?.Round != w.Round;
                case "remaining": return (before == null || !Marked(before, ev)) && Marked(w, ev);
                case "enter": return Entered(ev);
                case "destroy":
                    return before != null && (change.Notices.Any(n => n.Kind == "unit.destroyed" && n.Subject == ev.UnitId)
                        || w.DestroyedScenarioUnits.Contains(ev.UnitId!) && !before.DestroyedScenarioUnits.Contains(ev.UnitId!));
                case "objective" when ev.UnitId != null:
                    return before != null && !alive.ContainsKey(ev.UnitId)
                        && before.Units.Any(u => u.Id == ev.UnitId && u.Objective);
                default:
                    if (before == null || ev.Cell is not int cell) return false;
                    string? old = before.Cells[cell].Owner, now = w.Cells[cell].Owner;
                    if (old == now) return false;
                    if (ev.Trigger == "capture") return now != null;
                    bool wasOurs = SameCamp(old, ev.Owner!), ours = SameCamp(now, ev.Owner!);
                    return ev.Trigger == "recapture" ? !wasOurs && ours : wasOurs && !ours;
            }
        }
        for (int i = 0; i < events.Count; i++)
        {
            var ev = events[i];
            if (!ev.Repeat && w.CampaignEventProgress?.ContainsKey(CommandEventId(i)) == true) continue;
            if (Match(ev)) matched.Add(i);
        }
        if (matched.Count == 0) return change;
        var orders = w.CampaignOrders?.ToDictionary(p => p.Key, p => p.Value, StringComparer.Ordinal) ?? new();
        var progress = w.CampaignEventProgress?.ToDictionary(p => p.Key, p => p.Value, StringComparer.Ordinal) ?? new();
        var changed = new HashSet<string>(StringComparer.Ordinal);
        var morale = new Dictionary<string,List<int>>(StringComparer.Ordinal);
        var notices = change.Notices.ToList();
        var fired = w.TriggeredEvents.ToList();
        string? pending = w.PendingDialogue;
        var queued = w.QueuedDialogues.ToList();
        foreach (int i in matched)
        {
            var ev = events[i];
            string id = CommandEventId(i);
            foreach (var group in ev.Groups)
            {
                if (group.IsMorale)
                {
                    if (!morale.TryGetValue(group.Owner!,out var deltas))
                        morale[group.Owner!] = deltas = new();
                    deltas.Add(group.Action == "moraleUp" ? 1 : -1);
                    continue;
                }
                foreach (string unit in group.Units)
                {
                    if (!alive.ContainsKey(unit)) continue;
                    changed.Add(unit);
                    var prior = orders.GetValueOrDefault(unit) ?? new CampaignAiOrder("free", 0, 0, "auto", null, 2, 3);
                    orders[unit] = group.Action switch
                    {
                        "release" => prior with { Mode = "free", Release = 0, Alert = 0, Alerted = false },
                        "guard" or "wait" => prior with { Mode = group.Action, Release = 0, Alert = 0, Alerted = false },
                        "advance" => new("free", 0, 0, "advance", group.Target, group.Strength, 3),
                        "defend" => new("free", 0, 0, "defend", group.Target, 2, group.Radius),
                        _ => new("free", 0, 0, "auto", null, 2, 3)
                    };
                }
            }
            if (!fired.Contains(id)) fired.Add(id);
            progress[id] = new(checked((progress.GetValueOrDefault(id)?.Occurrences ?? 0) + 1), w.Round);
            notices.Add(new("event.triggered", id));
            if (ev.Speech != null)
            {
                if (pending == null) pending = id;
                else queued.Add(id);
                notices.Add(new("dialogue", id));
            }
        }
        // Removing native expiry does not grant a second move, attack, or turn.
        UnitState Apply(UnitState u)
        {
            if (changed.Contains(u.Id))
                u = u with { Behavior = "default", RestoreBehavior = "default", BehaviorExpiry = null };
            if (!morale.TryGetValue(u.Owner,out var deltas)) return u;
            // Preserve event order at the morale limits. Reapply existing local,
            // supply and skill modifiers to the new timed baseline exactly once.
            bool leader = u.Combatant.Has(Ew4Combat.Skill(3));
            var state = u.Morale;
            foreach (int delta in deltas) state = state.Add(delta,leader);
            return CommandOrders.RefreshOrderMorale(w,u with { Morale = state });
        }
        var result = w with {
            Units = changed.Count == 0 && morale.Count == 0 ? w.Units : w.Units.Select(Apply).ToArray(),
            CampaignOrders = orders.Count == 0 ? null : orders,
            CampaignEventProgress = progress, TriggeredEvents = fired.ToArray(),
            PendingDialogue = pending, QueuedDialogues = queued.ToArray()
        };
        return change with { State = result, Notices = notices.ToArray() };
    }
}
