using System.Text.Json;
using Ew4.Core;
using Ew4.Legacy;

namespace Ew4.Client;

// Cell numbers always refer to the full base map. Cropping changes the active mask,
// never the coordinate system used by units, scripts, bridges or the renderer.
internal static class CampaignEditorEdits
{
    private static RuleViolation Error(string message) => new("editor.invalid_edit", message);

    private static JsonElement Required(JsonElement edit, string field) =>
        edit.ValueKind == JsonValueKind.Object && edit.TryGetProperty(field, out var value)
            ? value : throw Error($"缺少编辑参数 {field}");

    private static int Number(JsonElement value) =>
        value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out int n) && n >= 0
            ? n : throw Error("请输入 0 到 2147483647 之间的整数");

    private static int Index(WorldState w, JsonElement value)
    {
        int cell = Number(value);
        return cell < w.Cells.Count ? cell : throw Error("所选位置超出底图范围");
    }

    private static string? Owner(WorldState w, JsonElement edit, bool clear = false)
    {
        var field = Required(edit, "owner");
        if (clear && field.ValueKind == JsonValueKind.Null) return null;
        if (field.ValueKind != JsonValueKind.String) throw Error("请选择所属势力");
        string id = field.GetString()!.Trim();
        if (clear && id.Length == 0) return null;
        return w.Factions.Any(f => f.Id == id) ? id : throw Error("所选势力不在这场战役中");
    }

    public static (int Left, int Top, int Width, int Height) Bounds(WorldState w)
    {
        int left = w.Width, top = w.Height, right = -1, bottom = -1;
        for (int i = 0; i < w.Cells.Count; i++)
        {
            if (!w.Cells[i].Terrain.Active) continue;
            int x = i % w.Width, y = i / w.Width;
            left = Math.Min(x, left);
            top = Math.Min(y, top);
            right = Math.Max(x, right);
            bottom = Math.Max(y, bottom);
        }
        if (right < 0) throw Error("战役范围内没有可用的地块");
        return (left, top, right - left + 1, bottom - top + 1);
    }

    private static CellState Natural(LegacyScenarioStart start, int index, bool active)
    {
        var source = start.Map.Cells[index];
        var terrain = source.Terrain with
        {
            Active = active && source.Terrain.Active,
            BridgeEdges = start.Session.World.Cells[index].Terrain.BridgeEdges
        };
        return new CellState { Terrain = terrain, DefenseTerrain = source.DefenseTerrain, FireTerrain = source.FireTerrain };
    }

    // The legacy scenario also provides names, markers, port art and trade flags
    // outside CellState. Use the editor's existing tombstones so they stay erased
    // after a round trip through save/load or a subsequent expansion of the area.
    private static Dictionary<string, long> RemoveTemplates(ClientContent content, WorldState w, Func<int, bool> remove, bool blank)
    {
        var metadata = blank ? new Dictionary<string, long>() : new Dictionary<string, long>(w.ExtensionState);
        var sites = ConquestEditorEdits.DisplaySites(w, content.Battle(w.ScenarioId));
        foreach (var (i, site) in sites)
        {
            if ((uint)i >= (uint)w.Cells.Count || !remove(i)) continue;
            if (site.BridgeEdges != 0 && site.CityId < 0 && site.BuildingKind == 255
                && site.InstallationKind == -1 && site.Marker == 0) continue;
            metadata[ConquestEditorEdits.OriginKey(i)] = -1;
        }
        return metadata;
    }

    public static LegacyScenarioStart Blank(ClientContent content, LegacyScenarioStart source)
    {
        var session = source.Session;
        var before = session.World;
        var w = new WorldState
        {
            Width = before.Width, Height = before.Height,
            ScenarioId = before.ScenarioId, ContentRevision = before.ContentRevision,
            Revision = before.Revision, RandomState = before.RandomState, AiRandomState = before.AiRandomState,
            Limits = before.Limits, ArmyCapacity = before.ArmyCapacity, UnitLayers = before.UnitLayers,
            Construction = before.Construction,
            RegionalSupply = before.RegionalSupply, PersistedSupplyStores = before.PersistedSupplyStores,
            FoodRelayRules = before.FoodRelayRules, DiplomacyNeutralCamps = before.DiplomacyNeutralCamps,
            ActiveFaction = session.PlayerFaction, ScenarioPlayerFaction = session.PlayerFaction,
            Cells = Enumerable.Range(0, before.Cells.Count).Select(i => Natural(source, i, true)).ToArray(),
            ExtensionState = RemoveTemplates(content, before, _ => true, blank: true),
            Factions = before.Factions.Select(f => new FactionState
            {
                Id = f.Id, Name = f.Name, Appearance = f.Appearance, Camp = f.Camp,
                Human = f.Id == session.PlayerFaction, Recruitment = f.Recruitment, Survival = f.Survival,
                OpeningFoodBudget = 0
            }).ToArray()
        };
        if (before.Jurisdictions != null || w.RegionalSupply)
            w = w with { Jurisdictions = TerritorialJurisdictions.Create(w) };
        session = session with
        {
            World = w, BattleResult = null, CollectedMedals = 0, Markets = [], TavernCandidates = [],
            RosterDeployments = session.RosterDeployments.Select(q => q with { CommanderIds = [] }).ToArray()
        };
        session.Validate();
        return RestoreArea(content, source with { Session = session, Notices = [] }, blank: true);
    }

    public static LegacyScenarioStart Apply(ClientContent content, LegacyScenarioStart active, JsonElement edit)
    {
        var before = active.Session.World;
        var field = Required(edit, "op");
        var op = field.ValueKind == JsonValueKind.String ? field.GetString() : null;
        var session = op switch
        {
            "bounds" => Crop(content, active, edit),
            "territory" => active.Session with { World = Paint(before, edit) },
            "objective" => active.Session with { World = Objective(content, before, edit) },
            "resources" => active.Session with { World = Resources(before, edit) },
            _ => throw Error("未知的战役编辑操作")
        };
        var w = session.World;
        if (op == "bounds" || (op == "territory" && !ReferenceEquals(before, w)))
            w = RebuildTerritories(w);
        if (op != "objective" && w.RegionalSupply && !ReferenceEquals(before, w))
            w = RegionalFood.AllocateOpeningFood(w);
        var next = active with { Session = session with { World = w }, Notices = [] };
        if (op == "bounds") next = RestoreArea(content, CleanEvents(next), blank: false);
        return ConquestEditorEdits.CompleteEdit(active.Session, next, next.Session.World);
    }

    private static WorldState Resources(WorldState w, JsonElement edit)
    {
        string owner = Owner(w, edit)!;
        int money = Number(Required(edit, "money")), industry = Number(Required(edit, "industry")),
            food = Number(Required(edit, "food"));
        return w with
        {
            Factions = w.Factions.Select(f => f.Id != owner ? f : f with
            {
                Resources = new(money, industry, food), OpeningFoodBudget = food
            }).ToArray()
        };
    }

    private static WorldState Paint(WorldState w, JsonElement edit)
    {
        var owner = Owner(w, edit, clear: true);
        var area = Required(edit, "cells");
        if (area.ValueKind != JsonValueKind.Array) throw Error("请圈选领地");
        var cells = w.Cells.ToArray();
        var occupied = w.Units.Where(u => u.Owner != owner).Select(u => u.Cell).ToHashSet();
        bool eligible = false, changed = false;
        foreach (var value in area.EnumerateArray())
        {
            int i = Index(w, value);
            var cell = cells[i];
            if (!cell.Terrain.CanTraverse() || (cell.Terrain.Sea && cell.BuildingKind != "port")) continue;
            eligible = true;
            if (cell.Owner == owner) continue;
            if (occupied.Contains(i)) throw Error("选区内有其他势力的驻军，请先移走驻军或调整选区");
            if (owner == null && cell.Objective) throw Error("清除领地前请先取消该地的红圈");
            cells[i] = cell with { Owner = owner, BesiegedOwner = null, StoredFood = 0 };
            changed = true;
        }
        if (!eligible) throw Error("请在战役范围内圈选可通行的陆地或港口");
        return changed ? w with { Cells = cells } : w;
    }

    private static WorldState Objective(ClientContent content, WorldState w, JsonElement edit)
    {
        int i = Index(w, Required(edit, "cell"));
        var cell = w.Cells[i];
        if (!cell.Terrain.Active) throw Error("请在战役范围内选择目标");
        var flag = Required(edit, "value");
        if (flag.ValueKind is not (JsonValueKind.True or JsonValueKind.False)) throw Error("请设置是否标记红圈");
        bool enabled = flag.GetBoolean();
        if (edit.TryGetProperty("unit", out var unit) && unit.ValueKind != JsonValueKind.Null)
        {
            if (unit.ValueKind != JsonValueKind.String) throw Error("请选择目标部队");
            string? id = unit.GetString();
            var units = w.Units.ToArray();
            int position = Array.FindIndex(units, u => u.Id == id && u.Cell == i);
            if (position < 0) throw Error("目标部队已移走或不存在，请重新选择");
            units[position] = units[position] with { Objective = enabled };
            return w with { Units = units };
        }
        if (enabled && (cell.BuildingKind == null || cell.Owner == null))
            throw Error("请选择有归属的建筑或部队作为红圈目标");
        var cells = w.Cells.ToArray();
        bool yellow = ConquestEditorEdits.DisplaySites(w, content.Battle(w.ScenarioId)).GetValueOrDefault(i)?.Marker == 2;
        cells[i] = cell with { Objective = enabled, BlocksTerritoryExpansion = enabled || yellow };
        return w with { Cells = cells };
    }

    private static WorldState RebuildTerritories(WorldState w)
    {
        var sites = Enumerable.Range(0, w.Cells.Count)
            .Where(i => w.Cells[i].Owner != null && DemandDiplomacy.Counts(w.Cells[i]))
            .ToLookup(i => w.Cells[i].Owner);
        bool Port(int i, string host) => w.Cells[i] is { Terrain.Active: true, BuildingKind: "port" } c && c.Owner == host;
        var factions = w.Factions.Select(f =>
        {
            var owned = sites[f.Id].ToArray();
            int? best = ConquestEditorEdits.PreferredSite(w.Cells, owned);
            var capital = f.Capital;
            if (capital != null && !owned.Contains(capital.Cell))
                capital = best is int replacement ? new FactionCapital(replacement) : null;
            var agreements = f.Transit.Where(t => t.Port < 0 || Port(t.Port, t.Host)).ToArray();
            return f with
            {
                Capital = capital, HomelandBuildings = owned,
                SupplyCapital = f.SupplyCapital is int sc && owned.Contains(sc) ? sc : capital?.Cell ?? best,
                Transit = agreements,
                PortCargo = f.PortCargo.Where(p => agreements.Any(t => t.Port == p.Key))
                    .ToDictionary(p => p.Key, p => p.Value)
            };
        }).ToArray();
        w = w with { Factions = factions };
        if (w.Demands is { Legacy: false } demands)
            w = DemandDiplomacy.Initialize(w with
            {
                Demands = demands with { Ready = false, Buildings = [], Leaders = null, InitialCommanders = null, Progress = [] }
            });
        if (w.Jurisdictions != null || w.RegionalSupply)
            w = w with { Jurisdictions = TerritorialJurisdictions.Create(w) };
        return w;
    }

    private static GameSession Crop(ClientContent content, LegacyScenarioStart start, JsonElement edit)
    {
        var session = start.Session;
        var before = session.World;
        int first = Index(before, Required(edit, "first")), last = Index(before, Required(edit, "last"));
        int x1 = first % before.Width, y1 = first / before.Width, x2 = last % before.Width, y2 = last / before.Width;
        int left = Math.Min(x1, x2), top = Math.Min(y1, y2), right = Math.Max(x1, x2), bottom = Math.Max(y1, y2);
        var cells = before.Cells.ToArray();
        int buildings = 0, territories = 0, markers = 0;
        for (int i = 0; i < cells.Length; i++)
        {
            int x = i % before.Width, y = i / before.Width;
            bool inside = x >= left && x <= right && y >= top && y <= bottom && start.Map.Cells[i].Terrain.Active;
            var old = cells[i];
            if (inside && old.Terrain.Active) continue;
            if (!inside)
            {
                if (old.Owner != null) territories++;
                if (old.BuildingKind != null || old.InstallationKind != null) buildings++;
                if (old.Objective || old.BlocksTerritoryExpansion || old.Name != null || old.Environment != 0) markers++;
            }
            cells[i] = Natural(start, i, inside);
        }
        if (!cells.Any(c => c.Terrain.CanTraverse())) throw Error("范围内至少要有一格可通行的陆地或海面");
        bool Keep(int i) => (uint)i < (uint)cells.Length && cells[i].Terrain.Active;
        var units = before.Units.Where(u => Keep(u.Cell)).ToArray();
        var ids = units.Select(u => u.Id).ToHashSet();
        int removed = before.Units.Count - units.Length;
        int events = before.Events.Count(e => e.Rules.Any(r => !KeepRule(r, Keep, ids)));
        if (buildings + territories + markers + removed + events > 0
            && (!edit.TryGetProperty("confirm", out var approved) || approved.ValueKind != JsonValueKind.True))
            throw new RuleViolation("editor.bounds_confirm",
                $"新范围会移除场外的 {territories} 格领地、{buildings} 处建筑、{removed} 支部队及相关标记，影响 {events} 个事件。扩大范围只会恢复底图。确认调整吗？");

        var w = before with
        {
            Cells = cells, Units = units,
            CampaignOrders = before.CampaignOrders?.Where(p => ids.Contains(p.Key)).ToDictionary(p=>p.Key,
                p=>p.Value.Target is int target && !Keep(target)
                    ? p.Value with { Task="auto", Target=null, Radius=3, Strength=2 }
                    : p.Value),
            ExtensionState = RemoveTemplates(content, before, i => !Keep(i), blank: false),
            CommanderOffers = before.CommanderOffers.Where(o => Keep(o.Cell)).ToArray()
        };
        return session with
        {
            World = w,
            Markets = session.Markets.Where(m => m.Cell is not int i || Keep(i)).ToArray(),
            TavernCandidates = session.TavernCandidates.Where(c => Keep(c.Cell)).ToArray()
        };
    }

    private static bool KeepRule(ScenarioEventRule rule, Func<int, bool> active, HashSet<string> ids) =>
        (rule.Effect != EventEffectKind.EnvironmentSpread || active(rule.Cell)) && (rule.Trigger switch
        {
            TriggerKind.CellCaptured => rule.TriggerCell is int i && active(i),
            TriggerKind.UnitDestroyed => rule.UnitId != null && ids.Contains(rule.UnitId),
            _ => true
        });

    // Only run at design time. A destroyed unit is still a valid dialogue trigger in a live game.
    public static LegacyScenarioStart CleanEvents(LegacyScenarioStart start)
    {
        var w = start.Session.World;
        if (w.Events.Count == 0) return CampaignDialogues.Prune(start);
        bool Active(int i) => (uint)i < (uint)w.Cells.Count && w.Cells[i].Terrain.Active;
        var ids = w.Units.Select(u => u.Id).ToHashSet();
        var events = w.Events.Select(e => e with { Rules = e.Rules.Where(r => KeepRule(r, Active, ids)).ToArray() })
            .Where(e => e.Rules.Count > 0).ToArray();
        var kept = events.Select(e => e.Id).ToHashSet();
        var removed = w.Events.Where(e => !kept.Contains(e.Id) && e.DialogueId != null)
            .Select(e => e.DialogueId!).Except(events.Select(e => e.DialogueId).OfType<string>()).ToHashSet();
        var queue = w.QueuedDialogues.Prepend(w.PendingDialogue).OfType<string>().Where(id => !removed.Contains(id)).ToArray();
        w = w with
        {
            Events = events,
            TriggeredEvents = w.TriggeredEvents.Where(kept.Contains).ToArray(),
            PendingDialogue = queue.FirstOrDefault(),
            QueuedDialogues = queue.Skip(1).ToArray()
        };
        return CampaignDialogues.Prune(start with { Session = start.Session with { World = w } });
    }

    private static LegacyScenarioStart RestoreArea(ClientContent content, LegacyScenarioStart start, bool blank)
    {
        start = ConquestEditorEdits.RestoreRules(content, start);
        var w = start.Session.World;
        bool Active(int cell) => !blank && (uint)cell < (uint)w.Cells.Count && w.Cells[cell].Terrain.Active;
        var ai = start.Rules.Ai;
        ai = ai with
        {
            LandingOrders = ai.LandingOrders.Where(p => Active(p.Value)).ToDictionary(p => p.Key, p => p.Value),
            DefendOrders = ai.DefendOrders.Where(p => Active(p.Value.Center)).ToDictionary(p => p.Key, p => p.Value),
            SitePriorities = ai.SitePriorities.Where(p => Active(p.Key)).ToDictionary(p => p.Key, p => p.Value)
        };
        return start with { Rules = start.Rules with { Ai = ai } };
    }
}
