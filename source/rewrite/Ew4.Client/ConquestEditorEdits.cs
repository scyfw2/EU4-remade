using System.Globalization;
using System.Runtime.CompilerServices;
using System.Text.Json;
using Ew4.Core;
using Ew4.Legacy;

namespace Ew4.Client;

// Editing operates on an isolated game snapshot. Account-owned generals are never consulted.
public static partial class ConquestEditorEdits
{
    private sealed record AcademyOfficer(int Id, string Key, string Name, string Country, bool Recruitable);
    private sealed class Academy
    {
        internal Dictionary<int, AcademyOfficer> Canonical { get; } = new();
        internal Academy(ClientContent content)
        {
            var definitions = content.Catalogs.Runtime.SourceTrees.GetProperty("def_commander.xml").GetProperty("children");
            var officers = definitions.EnumerateArray().Select(row =>
            {
                var a = row.GetProperty("attributes");
                var key = a.GetProperty("name").GetString()!;
                return new AcademyOfficer(int.Parse(a.GetProperty("id").GetString()!, CultureInfo.InvariantCulture), key,
                    content.Label(key), a.GetProperty("country").GetString()!, a.TryGetProperty("drawlots", out var value) && value.GetString() != "0");
            });
            foreach (var group in officers.GroupBy(c => c.Key, StringComparer.Ordinal))
            {
                var canonical = group.OrderByDescending(c => c.Recruitable).ThenBy(c => c.Id).First();
                foreach (var alias in group) Canonical.Add(alias.Id, canonical);
            }
        }
    }
    private static readonly ConditionalWeakTable<ClientContent, Academy> academies = new();
    private static Academy Officers(ClientContent content) => academies.GetValue(content, c => new(c));

    private static RuleViolation Error(string message) => new("editor.invalid_edit", message);
    private static string? Text(JsonElement edit, string key) =>
        !edit.TryGetProperty(key, out var v) || v.ValueKind == JsonValueKind.Null ? null
        : v.ValueKind == JsonValueKind.String ? v.GetString() : throw Error("无效的文本字段 " + key);
    private static int? Number(JsonElement edit, string key) =>
        !edit.TryGetProperty(key, out var v) || v.ValueKind == JsonValueKind.Null ? null
        : v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out int i) ? i : throw Error("无效的数字字段 " + key);
    private static int Position(WorldState world, JsonElement edit, string key)
    {
        int i = Number(edit, key) ?? -1;
        if (i < 0 || i >= world.Cells.Count || !world.Cells[i].Terrain.CanTraverse()) throw Error("请选择地图上的可通行地块");
        return i;
    }
    private static IReadOnlyDictionary<string, string> Profiles(ClientContent content, WorldState world, string faction)
    {
        var factions = content.Battle(world.ScenarioId).Factions;
        var variants = content.Catalogs.Runtime.Variants;
        for (int i = 0; i < factions.Count; i++)
        {
            var f = factions[i];
            if (LegacyScenarioInitialization.FactionId(world.ScenarioId, i, f) != faction) continue;
            var variant = content.Country(f.CountryId)?.UnitVariant ?? f.Variant;
            return variants.GetValueOrDefault(variant) ?? variants["others"];
        }
        throw Error("未知的开局势力");
    }
    private static readonly string[] buildingNames = ["城市", "工厂", "马厩", "港口", "农场"];
    private static readonly string[] troopNames = ["民兵", "线列步兵", "轻步兵", "掷弹兵", "禁卫军", "机枪兵", "轻骑兵", "重骑兵", "近卫骑兵", "装甲车", "轻炮", "重炮", "攻城炮", "火箭炮", "私掠船", "护卫舰", "战舰", "铁甲舰", "小型要塞", "要塞", "大型要塞", "海岸炮"];
    public static object Options(ClientContent content, LegacyScenarioStart active)
    {
        var world = active.Session.World;
        var catalog = content.Catalogs.Runtime;
        var officers = Officers(content).Canonical.Values.DistinctBy(o => o.Id).OrderBy(o => o.Id);
        return new
        {
            units = world.Factions.ToDictionary(f => f.Id, f => Profiles(content, world, f.Id).Select(p =>
            {
                var split = p.Key.Split('.');
                var profile = catalog.Profiles[p.Value].Profile;
                var index = LegacyRuntimeCatalog.UnitIndex(split[0]);
                return new { profile = p.Value, kind = split[0], grade = 1 + int.Parse(split[1], CultureInfo.InvariantCulture),
                    category = profile.Category, air = WorldUnitLayers.Air(world, profile), name = troopNames[index] };
            }).ToArray()),
            commanders = officers.Select(o => new { id = o.Id, name = o.Name, country = o.Country, portrait = catalog.Commanders[o.Id].Definition.DisplayName, rank = catalog.Commanders[o.Id].Rank, title = catalog.Commanders[o.Id].Title }).ToArray(),
            ranks = content.Catalogs.Combat.RankProgression.Levels.Select((_, i) => new { level = i, name = $"军衔 {i} 级", icon = i == 0 ? null : $"rank_{i}.png" }).ToArray(),
            titles = content.Catalogs.Combat.TitleProgression.Levels.Select((_, i) => new { level = i, name = i == 0 ? "无爵位" : $"爵位 {i} 级", icon = i == 0 ? null : $"class_{i}.png" }).ToArray(),
            buildings = content.Catalogs.Buildings.Definitions.Values.Select(b => new { kind = b.Kind, maxLevel = b.Levels.Count, name = buildingNames[b.LegacyId] }).ToArray()
        };
    }
    private static WorldState SetNationalFood(WorldState world, JsonElement edit)
    {
        var owner = Text(edit, "owner");
        if (!world.Factions.Any(f => f.Id == owner)) throw Error("请选择开局势力");
        if (Number(edit, "food") is not int food || food < 0) throw Error("国家粮必须是非负整数");
        // Change only this treasury. Do not replenish units or clear district depots as a side effect.
        return world with { Factions = world.Factions.Select(f => f.Id != owner ? f : f with
        {
            OpeningFoodBudget = food, Resources = f.Resources with { Food = food }
        }).ToArray() };
    }
    public static LegacyScenarioStart Apply(ClientContent content, LegacyScenarioStart active, IReadOnlyList<string?> initialOwners,
        JsonElement edit, bool deployment = false, bool canEditNationalFood = false)
    {
        if (edit.ValueKind != JsonValueKind.Object) throw Error("需要编辑操作");
        var before = active.Session.World;
        if (initialOwners.Count != before.Cells.Count) throw Error("开局领土与地图范围不符");
        var op = Text(edit, "op");
        bool treasury = op == "setNationalFood";
        if (treasury && (!canEditNationalFood || before.Round != 1)) throw Error("只能在征服开局设置国家粮");
        int cell = treasury ? -1 : Position(before, edit, "cell");
        var next = op switch
        {
            "setNationalFood" => active with { Session = active.Session with { World = SetNationalFood(before, edit) } },
            "setBuilding" or "moveBuilding" or "removeBuilding" => EditSite(content, active, initialOwners, edit, op, cell),
            "setUnit" or "removeUnit" or "moveUnit" or "setCommander" => EditUnit(content, active, initialOwners, edit, op, cell, deployment),
            _ => throw Error("未知的编辑操作")
        };
        var world = treasury ? next.Session.World
            : deployment && before.RegionalSupply ? RegionalFood.AllocateOpeningFood(next.Session.World)
            : RegionalFood.ReconcileChanges(before, next.Session.World);
        if (!treasury && world.Round == 1 && world.Demands is { Ready: true, Legacy: false } demands && demands.Progress.Count == 0)
            world = DemandDiplomacy.Initialize(world with { Demands = demands with { Ready = false, Buildings = [], Leaders = null, InitialCommanders = null } });
        return CompleteEdit(active.Session, next, world);
    }

    // Campaign edits may wrap a conquest edit. Both revisions advance once from
    // the original session, regardless of how many adjustments were composed.
    internal static LegacyScenarioStart CompleteEdit(GameSession before, LegacyScenarioStart edited, WorldState world)
    {
        var session = edited.Session with
        {
            Revision = checked(before.Revision + 1),
            World = world with { Revision = checked(before.World.Revision + 1) }
        };
        session.Validate();
        return edited with { Session = session };
    }
}

