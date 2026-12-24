using System.Globalization;
using Ew4.Core;
using Ew4.Legacy;

namespace Ew4.Client;

public sealed record CampaignDialogueLine(string Trigger, int Commander, string Text, bool Left = true,
    int? Round = null, int? Cell = null, string? UnitId = null, string? Source = null);

// Only edit the scenario's isolated snapshot. Identifiers in the global catalogue, source BTLs
// and commander definitions never change, even when two lines used the same original portrait.
public static class CampaignDialogues
{
    private const string Prefix = "campaign.editor.dialogue.";

    private static RuleViolation Error(string message) => new("editor.dialogue", message);

    public static LegacyScenarioStart Prepare(ClientContent content, LegacyScenarioStart start)
    {
        var world = start.Session.World;
        if (world.CampaignDialogues != null) return Restore(start);
        var lines = Read(content, start);
        // A legacy start stops part way through the first faction's handoff at each speech.
        // Complete this transition once, so the designer can edit freely. The resulting world
        // keeps the exact original effects (including morale and fire) and their fired flags.
        while (world.PendingDialogue is { } id && start.Rules.Dialogues.ContainsKey(id))
        {
            world = world.Phase is TurnPhase.Active or TurnPhase.Finished
                ? WorldEvents.Acknowledge(world, id)
                : WorldTurns.Resume(world, world.Revision, start.Rules.Turns, id).State;
        }
        if (world.PendingDialogue != null)
            throw Error("此关含独立剧情或选项事件，无法用普通战役对白替换");
        return Apply(content, start with { Session = start.Session with { World = world }, Notices = [] }, lines);
    }

    private static bool ValidRule(WorldState world, ScenarioEventRule rule) => rule.Trigger switch
    {
        TriggerKind.Victory => true,
        TriggerKind.Round => rule.Round > 0,
        TriggerKind.CellCaptured => rule.TriggerCell is int cell && (uint)cell < (uint)world.Cells.Count
            && world.Cells[cell].Terrain.Active,
        TriggerKind.UnitDestroyed => world.Units.Any(u => u.Id == rule.UnitId),
        _ => false
    };

    public static CampaignDialogueLine[] Read(ClientContent content, LegacyScenarioStart start)
    {
        var world = start.Session.World;
        var result = new List<CampaignDialogueLine>();
        foreach (var e in world.Events)
        {
            if (e.DialogueId is not { } key || e.Rules.FirstOrDefault(r => ValidRule(world, r)) is not { } rule) continue;
            CampaignDialogueText line;
            if (world.CampaignDialogues?.TryGetValue(key, out var authored) == true) line = authored;
            else if (start.Rules.Dialogues.TryGetValue(key, out var original))
                line = new(ConquestEditorEdits.CampaignSpeaker(content, original.Commander), original.Text, original.Left, e.Id);
            else continue;
            string trigger = rule.Trigger switch
            {
                TriggerKind.Victory => "victory",
                TriggerKind.UnitDestroyed => "destroy",
                TriggerKind.CellCaptured => "capture",
                _ => rule.Round == 1 ? "opening" : "round"
            };
            result.Add(new(trigger, line.Commander, line.Text, line.Left,
                rule.Trigger == TriggerKind.Round ? rule.Round : null, rule.TriggerCell, rule.UnitId, line.Source));
        }
        return result.ToArray();
    }

    // Store speech-only events separately from the imported effects. Removing or moving a
    // dialogue must never delete the original fire, morale, or other non-dialogue script.
    public static LegacyScenarioStart Apply(ClientContent content, LegacyScenarioStart start,
        IReadOnlyList<CampaignDialogueLine> lines)
    {
        if (lines == null || lines.Count > 256) throw Error("一关最多可设置 256 句对话");
        var world = start.Session.World;
        if (world.PendingDialogue != null) throw Error("请先结束当前对话");
        var native = world.Events.Where(e => !e.Id.StartsWith(Prefix, StringComparison.Ordinal))
            .Select(e => e with { DialogueId = null }).ToDictionary(e => e.Id, StringComparer.Ordinal);
        var events = native.Values.ToList();
        var catalogue = new Dictionary<string, CampaignDialogueText>(StringComparer.Ordinal);
        for (int i = 0; i < lines.Count; i++)
        {
            var line = lines[i];
            if (line == null || string.IsNullOrWhiteSpace(line.Text) || line.Text.Length > 1000
                || line.Text.Any(c => char.IsControl(c) && c is not ('\n' or '\r' or '\t')))
                throw Error($"第 {i + 1} 句对话需要 1 至 1000 个字符");
            if (!content.Catalogs.Runtime.Commanders.ContainsKey(line.Commander))
                throw Error($"第 {i + 1} 句没有有效的发言将领");
            var rule = line.Trigger switch
            {
                "victory" => new ScenarioEventRule { Trigger = TriggerKind.Victory },
                "opening" => new ScenarioEventRule { Trigger = TriggerKind.Round, Round = 1 },
                "round" when line.Round is >= 1 and <= 9999 => new ScenarioEventRule { Trigger = TriggerKind.Round, Round = line.Round.Value },
                "capture" => new ScenarioEventRule { Trigger = TriggerKind.CellCaptured, TriggerCell = line.Cell },
                "destroy" => new ScenarioEventRule { Trigger = TriggerKind.UnitDestroyed, UnitId = line.UnitId },
                _ => throw Error($"第 {i + 1} 句的触发条件或回合数无效")
            };
            if (!ValidRule(world, rule)) throw Error($"第 {i + 1} 句的目标已移除或超出战役范围");
            ScenarioEventRule[] conditions = [rule];
            string? source = null;
            // One original event may be bound to multiple units or sites. Keep those
            // alternatives for text/portrait edits until the user replaces its trigger.
            if (line.Source != null && native.TryGetValue(line.Source, out var linked))
            {
                var original = linked.Rules.Where(r => ValidRule(world, r)).ToArray();
                if (original.FirstOrDefault() is { } first && SameTarget(first, rule))
                {
                    source = linked.Id;
                    conditions = original.Select(r => new ScenarioEventRule
                    {
                        Trigger = r.Trigger, Round = r.Round, TriggerCell = r.TriggerCell, UnitId = r.UnitId,
                        RequireDifferentCamps = r.RequireDifferentCamps
                    }).ToArray();
                }
            }
            string id = Prefix + i.ToString(CultureInfo.InvariantCulture);
            events.Add(new ScenarioEvent { Id = id, DialogueId = id, Rules = conditions });
            catalogue.Add(id, new(line.Commander, line.Text.Trim(), line.Left, source));
        }
        var edited = world with
        {
            Events = events.ToArray(),
            TriggeredEvents = world.TriggeredEvents.Where(native.ContainsKey).ToArray(),
            CampaignDialogues = catalogue
        };
        edited.Validate();
        return Restore(start with { Session = start.Session with { World = edited } });
    }

    private static bool SameTarget(ScenarioEventRule a, ScenarioEventRule b) => a.Trigger == b.Trigger && a.Trigger switch
    {
        TriggerKind.Round => a.Round == b.Round,
        TriggerKind.CellCaptured => a.TriggerCell == b.TriggerCell,
        _ => a.UnitId == b.UnitId
    };

    // Called only while editing a deployment. During a live game destroyed units are
    // supposed to disappear; their queued lines must survive subsequent autosaves.
    public static LegacyScenarioStart Prune(LegacyScenarioStart start)
    {
        var world = start.Session.World;
        if (world.CampaignDialogues is not { Count: > 0 } lines) return start;
        var events = new List<ScenarioEvent>();
        var kept = new Dictionary<string, CampaignDialogueText>(StringComparer.Ordinal);
        foreach (var e in world.Events)
        {
            if (e.DialogueId is not { } id || !lines.TryGetValue(id, out var line))
            {
                events.Add(e);
                continue;
            }
            var rules = e.Rules.Where(r => ValidRule(world, r)).ToArray();
            if (rules.Length == 0) continue;
            events.Add(e with { Rules = rules });
            kept.Add(id, line);
        }
        var pruned = world with { Events = events.ToArray(), CampaignDialogues = kept };
        return Restore(start with { Session = start.Session with { World = pruned } });
    }

    public static LegacyScenarioStart Begin(ClientContent content, LegacyScenarioStart start)
    {
        start = Prune(start);
        var world = start.Session.World;
        if (world.CampaignDialogues == null) return start;
        if (world.CampaignDialogues.Values.Any(x => !content.Catalogs.Runtime.Commanders.ContainsKey(x.Commander)))
            throw Error("找不到发言将领，请检查战役对话");
        // Editing uses an active, already-initialized first turn. Queue all introductory
        // lines in list order without advancing the turn or crediting resources again.
        var opening = world.Events.Where(e => e.DialogueId != null && world.CampaignDialogues.ContainsKey(e.DialogueId)
            && !world.TriggeredEvents.Contains(e.Id)
            && e.Rules.Any(r => r.Trigger == TriggerKind.Round && r.Round == world.Round)).ToArray();
        if (opening.Length != 0)
        {
            world = world with
            {
                TriggeredEvents = world.TriggeredEvents.Concat(opening.Select(e => e.Id)).ToArray(),
                PendingDialogue = opening[0].DialogueId,
                QueuedDialogues = opening.Skip(1).Select(e => e.DialogueId!).ToArray()
            };
            world.Validate();
        }
        return Restore(start with { Session = start.Session with { World = world } });
    }

    public static LegacyScenarioStart Restore(LegacyScenarioStart start)
    {
        if (start.Session.World.CampaignDialogues is not { } lines) return start;
        var dialogues = lines.ToDictionary(p => p.Key,
            p => new LegacyDialogue(p.Key, p.Value.Commander, p.Value.Left, -1, p.Value.Text), StringComparer.Ordinal);
        return start with { Rules = start.Rules with { Dialogues = dialogues } };
    }
}

public static partial class ConquestEditorEdits
{
    internal static int CampaignSpeaker(ClientContent content, int id) =>
        Officers(content).Canonical.TryGetValue(id, out var officer) ? officer.Id : id;
}
