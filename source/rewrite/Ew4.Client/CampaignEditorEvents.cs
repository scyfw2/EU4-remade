using System.Text.Json;
using Ew4.Core;
using Ew4.Legacy;

namespace Ew4.Client;

public sealed partial class ClientGame
{
    private static RuleViolation BadEvent(string message) => new("editor.ai_event", message);

    private LegacyScenarioStart ChangeCampaignEvents(LegacyScenarioStart start, JsonElement edit)
    {
        if (!edit.TryGetProperty("events", out var value) || value.ValueKind != JsonValueKind.Array || value.GetArrayLength() > 256)
            throw BadEvent("每关最多设置 256 个策略事件");
        CampaignAiEvent[] authored;
        try { authored = value.Deserialize<CampaignAiEvent[]>(Json)!; }
        catch (JsonException) { throw BadEvent("指令或条件格式无效，请检查数字和所选目标"); }
        var world = CheckCampaignEvents(start.Session.World, authored, true);
        return start with { Session = start.Session with { World = world } };
    }

    // Re-bind initial ownership during editing, never after battle starts. A crop
    // can remove a trigger, part of a force, or one destination in a larger plan.
    private WorldState CheckCampaignEvents(WorldState w, IReadOnlyList<CampaignAiEvent> input, bool strict)
    {
        bool Active(int? i) => i is int c && (uint)c < (uint)w.Cells.Count && w.Cells[c].Terrain.Active;
        var units = w.Units.ToDictionary(u => u.Id, StringComparer.Ordinal);
        var result = new List<CampaignAiEvent>();
        foreach (var item in input)
        {
            if (item == null) throw BadEvent("缺少策略事件内容");
            var ev = item;
            bool valid = true;
            if (ev.Trigger is "lost" or "recapture" or "capture" or "enter" || ev.Trigger == "objective" && ev.UnitId == null)
            {
                valid = Active(ev.Cell);
                if (valid && ev.Trigger is "lost" or "recapture" or "objective")
                {
                    var cell = w.Cells[ev.Cell!.Value];
                    valid = cell.Owner != null && (ev.Trigger != "objective" || cell.Objective);
                    ev = ev with { Owner = cell.Owner };
                }
            }
            else if (ev.Trigger is "destroy" or "objective")
            {
                valid = ev.UnitId != null && units.TryGetValue(ev.UnitId, out var victim)
                    && (ev.Trigger != "objective" || victim.Objective);
            }
            if (!valid)
            {
                if (strict) throw BadEvent("目标不在战役中，请重新选择部队、地格或有归属的红圈");
                continue;
            }
            if (strict)
            {
                ev.Validate(w);
                if (ev.Speech is { } line)
                {
                    if (!content.Catalogs.Runtime.Commanders.ContainsKey(line.Commander)) throw BadEvent("请为事件选择发言将领");
                    ev = ev with { Speech = line with { Text = line.Text.Trim() } };
                }
            }
            var groups = new List<CampaignOrderGroup>();
            foreach (var g in ev.Groups)
            {
                if (g.IsMorale)
                {
                    if (w.Factions.Any(f => f.Id == g.Owner)) groups.Add(g);
                    continue;
                }
                if (g.Target != null && !Active(g.Target))
                {
                    if (strict) throw BadEvent("指令目标已超出战役范围");
                    continue;
                }
                var ids = g.Units.Where(units.ContainsKey).ToArray();
                if (strict && ids.Length != g.Units.Count) throw BadEvent("所选部队已不存在，请重新框选");
                if (ids.Length == 0) continue;
                var sameCountry = ids.Where(id => units[id].Owner == units[ids[0]].Owner).ToArray();
                if (strict && sameCountry.Length != ids.Length) throw BadEvent("每组指令只能指定同一势力的部队");
                groups.Add(g with { Units = sameCountry });
            }
            if (groups.Count > 0 || ev.Speech != null) result.Add(ev with { Groups = groups.ToArray() });
        }
        return w with { CampaignAiEvents = result.Count == 0 ? null : result.ToArray(), CampaignEventProgress = null };
    }

    private static string CommandEventId(int i) => "campaign.editor.orders." + i.ToString(System.Globalization.CultureInfo.InvariantCulture);

    private static LegacyScenarioStart BeginCommandEvents(ClientContent content, LegacyScenarioStart start)
    {
        var w = start.Session.World;
        if (w.CampaignAiEvents is not { Count: > 0 } entries) return start;
        var events = w.Events.ToList();
        var dialogues = w.CampaignDialogues?.ToDictionary(p => p.Key,p => p.Value,StringComparer.Ordinal) ?? new();
        for (int i = 0; i < entries.Count; i++)
        {
            string id = CommandEventId(i);
            var speech = entries[i].Speech;
            if (speech != null)
            {
                if (!content.Catalogs.Runtime.Commanders.ContainsKey(speech.Commander)) throw BadEvent("找不到事件发言将领");
                dialogues.Add(id, new(speech.Commander, speech.Text, speech.Left, null));
            }
            // No automatic Rules here. The committed change below owns the
            // transition, including any simultaneous or repeating orders.
            events.Add(new ScenarioEvent { Id = id, DialogueId = speech == null ? null : id });
        }
        w = w with { Events = events.ToArray(), CampaignDialogues = dialogues, CampaignEventProgress = null };
        var initial = ApplyCommandEvents(null, new WorldChange(w, start.Notices), Array.Empty<WorldMovement>());
        initial.State.Validate();
        return CampaignRules(start with { Session = start.Session with { World = initial.State }, Notices = initial.Notices });
    }
}
