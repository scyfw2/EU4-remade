using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

// Authored triggers belong to a campaign snapshot. Runtime progress is separate
// so saving or replaying an opening never turns a one-off event into a spent one.
public sealed record CampaignOrderGroup(IReadOnlyList<string> Units, string Action,
    int? Target = null, int Strength = 2, int Radius = 3, string? Owner = null)
{
    // Morale targets the live roster, including recruits who were not in the editor.
    internal bool IsMorale => Action is "moraleUp" or "moraleDown";
}
public sealed record CampaignEventSpeech(int Commander, string Text, bool Left = true);
public sealed record CampaignEventProgress(int Occurrences, int LastRound);
public sealed record CampaignAiEvent(string Trigger, IReadOnlyList<CampaignOrderGroup> Groups,
    int? Round = null, int? Cell = null, string? UnitId = null, string? Owner = null,
    bool Camp = false, int Count = 0, int Radius = 2, bool Repeat = false, CampaignEventSpeech? Speech = null)
{
    public CampaignAiEvent Snapshot() => this with {
        Groups = Groups.Select(g => g with { Units = g.Units.ToArray() }).ToArray()
    };

    // Live references to defeated units must survive validation and save/load.
    // Editor-only checks for deployed units and active terrain live in the client.
    public void Validate(WorldState world)
    {
        static RuleViolation Error(string message) => new("campaign.ai_event",message);
        bool CellIndex(int? i) => i is int c && (uint)c < (uint)world.Cells.Count;
        bool OwnerExists() => Owner != null && world.Factions.Any(f => f.Id == Owner);
        bool hasUnit = !string.IsNullOrWhiteSpace(UnitId);
        bool valid = Trigger switch
        {
            "opening" or "victory" => !Repeat,
            "round" => Round is >= 1 and <= 999 && !Repeat,
            "capture" => CellIndex(Cell),
            "lost" or "recapture" => CellIndex(Cell) && OwnerExists(),
            "destroy" => hasUnit && !Repeat,
            "objective" => hasUnit ? Cell == null && !Repeat : CellIndex(Cell) && OwnerExists(),
            "remaining" => OwnerExists() && Count is >= 0 and <= 999,
            "enter" => OwnerExists() && CellIndex(Cell) && Radius is >= 0 and <= 6,
            _ => false
        };
        if (!valid) throw Error("请检查触发条件、目标和重复设置");
        if (Speech is { } line && (string.IsNullOrWhiteSpace(line.Text) || line.Text.Length > 1000
            || line.Text.Any(c => char.IsControl(c) && c is not ('\n' or '\r' or '\t'))))
            throw Error("事件对话需要 1 至 1000 个字符");
        if (Groups == null || Groups.Count == 0 && Speech == null) throw Error("请添加部队指令、士气变化或事件对话");
        var picked = new HashSet<string>(StringComparer.Ordinal);
        var moraleOwners = new HashSet<string>(StringComparer.Ordinal);
        foreach (var group in Groups)
        {
            if (group?.IsMorale == true)
            {
                if (group.Units is not { Count: 0 } || group.Target != null ||
                    string.IsNullOrWhiteSpace(group.Owner) || !world.Factions.Any(f => f.Id == group.Owner))
                    throw Error("全军士气变化需指定一个参战势力，无需选择部队或地格");
                if (!moraleOwners.Add(group.Owner)) throw Error("同一事件内，每个势力只能设置一次士气变化");
                continue;
            }
            if (group?.Units == null || group.Units.Count == 0
                || group.Units.Any(id => string.IsNullOrWhiteSpace(id) || !picked.Add(id)))
                throw Error("请为每组选择部队，同一事件内不能重复选择");
            if (!(group.Action switch
            {
                "advance" => CellIndex(group.Target) && group.Strength is >= 1 and <= 3,
                "defend" => CellIndex(group.Target) && group.Radius is >= 0 and <= 6,
                "release" or "free" or "guard" or "wait" => group.Target == null,
                _ => false
            })) throw Error("请检查指令类型、目标、方向强度和防守半径");
        }
    }
}
