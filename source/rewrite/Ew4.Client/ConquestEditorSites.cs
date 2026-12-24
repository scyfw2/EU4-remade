using System.Globalization;
using System.Text.Json;
using Ew4.Core;
using Ew4.Legacy;

namespace Ew4.Client;

public static partial class ConquestEditorEdits
{
    // A template cell carries native art, labels, facility flags and capital income.
    // Keep its origin separate from the current hex so moves survive serialization.
    private const string OriginPrefix = "editor.site.";
    internal static string OriginKey(int i) => OriginPrefix + i.ToString(CultureInfo.InvariantCulture);
    private static int SiteOrigin(WorldState w, int i) => w.ExtensionState.TryGetValue(OriginKey(i), out long value) ? (int)value : i;
    // Each editor chooses its eligible sites. Resolve ties identically in the
    // country preview and when a territory or building edit moves the capital.
    internal static int? PreferredSite(IReadOnlyList<CellState> cells, IEnumerable<int> candidates) =>
        candidates.OrderByDescending(i => cells[i].BuildingKind == "city")
            .ThenByDescending(i => cells[i].BuildingLevel).ThenBy(i => i)
            .Select(i => (int?)i).FirstOrDefault();

    public static bool PortNeedsCoastFit(WorldState world, int cell) => SiteOrigin(world, cell) != cell;
    public static Dictionary<int, LegacySite> DisplaySites(WorldState world, LegacyBattle battle)
    {
        var original = battle.EffectiveSites.ToDictionary(s => s.Cell);
        if (!world.ExtensionState.Keys.Any(k => k.StartsWith(OriginPrefix, StringComparison.Ordinal))) return original;
        var sites = new Dictionary<int, LegacySite>(original);
        foreach (var pair in world.ExtensionState)
        {
            if (!pair.Key.StartsWith(OriginPrefix, StringComparison.Ordinal)) continue;
            int cell = int.Parse(pair.Key.AsSpan(OriginPrefix.Length), CultureInfo.InvariantCulture);
            if (pair.Value >= 0 && original.TryGetValue((int)pair.Value, out var template)) sites[cell] = template with { Cell = cell };
            else sites.Remove(cell);
        }
        return sites;
    }
    private static LegacyScenarioStart RestoreSites(ClientContent content, LegacyScenarioStart game)
    {
        var w = game.Session.World;
        if (!w.ExtensionState.Keys.Any(k => k.StartsWith(OriginPrefix, StringComparison.Ordinal))) return game;
        var battle = content.Battle(w.ScenarioId);
        var originals = content.Catalogs.Buildings.TurnRules(battle).SiteIncomeOverrides;
        var destinations = DisplaySites(w, battle).Keys.ToDictionary(i => SiteOrigin(w, i));
        var overrides = destinations.Where(p => originals.ContainsKey(p.Key))
            .ToDictionary(p => p.Value, p => originals[p.Key]);
        var rules = game.Rules;
        var turns = rules.Turns with { SiteIncomeOverrides = overrides };
        int? Retarget(int i) => destinations.TryGetValue(i, out int moved) ? moved :
            w.ExtensionState.ContainsKey(OriginKey(i)) ? null : i;
        var landingOrders = content.EditorLandingOrders(w.ScenarioId)
            .Where(p => Retarget(p.Value) != null).ToDictionary(p => p.Key, p => Retarget(p.Value)!.Value);
        var defenseOrders = content.Extensions.AiOrders.GetValueOrDefault(w.ScenarioId)?
            .Where(p => Retarget(p.Value.Center) != null).ToDictionary(p => p.Key, p => p.Value with { Center = Retarget(p.Value.Center)!.Value });
        var movement = rules.Movement;
        var combat = rules.Battle;
        if (w.ScenarioVictory is { } v)
        {
            turns = turns with { Victory = turns.Victory with { Custom = v } };
            movement = movement with { Victory = movement.Victory with { Custom = v } };
            combat = combat with { Victory = combat.Victory with { Custom = v } };
        }
        movement = movement with { SupplyTurns = turns };
        return game with
        {
            Rules = rules with
            {
                Turns = turns,
                Movement = movement,
                Battle = combat,
                Ai = rules.Ai with
                {
                    Movement = movement,
                    LandingOrders = landingOrders,
                    DefendOrders = defenseOrders ?? rules.Ai.DefendOrders
                }
            }
        };
    }
    private static LegacyScenarioStart EditSite(ClientContent content, LegacyScenarioStart game, IReadOnlyList<string?> owners,
        JsonElement edit, string op, int cell)
    {
        var session = game.Session;
        var before = session.World;
        int dest = op == "moveBuilding" ? Position(before, edit, "to") : cell;
        var source = before.Cells[cell];
        var target = before.Cells[dest];
        if (op != "setBuilding" && source.BuildingKind == null) throw Error("所选地块没有建筑");
        if (op == "moveBuilding" && dest == cell) return game;
        if (dest != cell && target.BuildingKind != null) throw Error("目标地块已有建筑");
        string? kind = op == "removeBuilding" ? null : op == "moveBuilding" ? source.BuildingKind : Text(edit, "kind");
        string? owner = Text(edit, "owner") ?? source.Owner ?? owners[cell];
        if (owner == null || !before.Factions.Any(f => f.Id == owner)) throw Error("请选择建筑所属势力");
        if (source.Owner != null && source.Owner != owner || target.Owner != null && target.Owner != owner)
            throw Error("建筑只能设置在所属势力的领土上");
        int level = 0; string? name = null;
        if (kind != null)
        {
            var definition = content.Catalogs.Buildings.Definitions.Values.FirstOrDefault(b => b.Kind == kind);
            level = op == "moveBuilding" ? source.BuildingLevel : Number(edit, "level") ?? (source.BuildingKind == kind ? source.BuildingLevel : 1);
            if (definition == null || level < 1 || level > definition.Levels.Count) throw Error("无效的建筑类型或等级");
            var map = new HexMap(before.Width, before.Height);
            if (target.Terrain.Sea != (kind == "port") || kind == "port" && !Enumerable.Range(0, 6).Select(d => map.Neighbor(dest, d))
                    .Any(i => i >= 0 && before.Cells[i].Terrain.CanTraverse() && !before.Cells[i].Terrain.Sea))
                throw Error("港口必须临岸且位于海格，其余建筑须在陆地");
            if (kind == "port" && (target.BuildingKind != "port" || target.Owner != owner)
                && before.Units.Any(u => u.Cell == dest && u.Owner != owner))
                throw Error("目标海格有其他势力的部队，请先移走驻军再放置港口");
            name = op == "moveBuilding" ? source.Name : edit.TryGetProperty("name", out _) ? Text(edit, "name")?.Trim() : source.Name;
            if (string.IsNullOrWhiteSpace(name)) name = null;
            if (name?.Length > 80 || name?.Any(char.IsControl) == true) throw Error("建筑名限 80 个字符");
        }
        else if (op == "setBuilding") throw Error("请选择建筑类型");
        bool move = dest != cell, keep = kind != null && source.BuildingKind == kind;
        var cells = before.Cells.ToArray();
        var origins = before.ExtensionState.ToDictionary();
        if (move || kind == null) cells[cell] = source with
        {
            BuildingKind = null,
            BuildingLevel = 0,
            Name = null,
            BesiegedOwner = null,
            StoredFood = 0,
            IncomeOverride = null,
            IncomeAdjustment = null,
            BuildingConstructionTurns = 0,
            BuildingRecruitsThisTurn = 0,
            BuildingUpgradesThisTurn = 0,
            Objective = move ? false : source.Objective,
            BlocksTerritoryExpansion = move && source.Objective ? false : source.BlocksTerritoryExpansion
        };
        if (kind != null) cells[dest] = target with
        {
            Owner = owner,
            BuildingKind = kind,
            BuildingLevel = level,
            Name = name,
            StoredFood = source.StoredFood,
            BuildingConstructionTurns = 0,
            BuildingRecruitsThisTurn = 0,
            BuildingUpgradesThisTurn = 0,
            BesiegedOwner = null,
            IncomeOverride = keep ? source.IncomeOverride : null,
            IncomeAdjustment = keep ? source.IncomeAdjustment : null,
            Objective = source.Objective || target.Objective,
            BlocksTerritoryExpansion = source.Objective || target.BlocksTerritoryExpansion
        };
        if (move) origins[OriginKey(cell)] = -1;
        if (move || !keep) origins[OriginKey(dest)] = keep ? SiteOrigin(before, cell) : -1;
        var world = before with { Cells = cells, ExtensionState = origins };
        int? preferred = PreferredSite(cells, Enumerable.Range(0, cells.Length)
            .Where(i => cells[i].Owner == owner && DemandDiplomacy.Counts(cells[i])));
        int ResolveCapital() => preferred ?? throw Error("这是该国最后的首都据点，请先新建据点或直接移动首都");
        var factions = world.Factions.Select(f =>
        {
            var capital = f.Capital;
            if (capital?.Cell == cell && (move || !DemandDiplomacy.Counts(cells[cell])))
            {
                int next = move ? dest : f.Id == owner ? ResolveCapital() :
                    Enumerable.Range(0, cells.Length).FirstOrDefault(i => cells[i].Owner == f.Id && DemandDiplomacy.Counts(cells[i]), -1);
                if (next < 0) throw Error("请先为首都所属势力建立另一处据点");
                capital = capital with { Cell = next };
            }
            var supply = f.SupplyCapital == cell ? (move ? dest : DemandDiplomacy.Counts(cells[cell]) ? cell : capital?.Cell) : f.SupplyCapital;
            var cargo = f.PortCargo.ToDictionary(); var transit = f.Transit;
            long reserve = f.ReserveFood;
            if (source.BuildingKind == "port" && (move || kind != "port"))
            {
                if (cargo.Remove(cell, out long stock))
                {
                    if (move) cargo[dest] = checked(cargo.GetValueOrDefault(dest) + stock);
                    else reserve = checked(reserve + stock);
                }
                transit = f.Transit.Where(a => a.Port != cell || move).Select(a => a.Port == cell ? a with { Port = dest } : a).ToArray();
            }
            if (kind == null && f.Id == owner && source.StoredFood > 0)
            {
                if (preferred == null) reserve = checked(reserve + source.StoredFood);
                else
                {
                    int i = capital?.Cell is int c && cells[c].Owner == owner ? c : preferred.Value;
                    cells[i] = cells[i] with { StoredFood = checked(cells[i].StoredFood + source.StoredFood) };
                }
            }
            return f with { Capital = capital, SupplyCapital = supply, PortCargo = cargo, Transit = transit, ReserveFood = reserve };
        }).ToArray();
        world = world with { Factions = factions };
        foreach (var f in factions)
        {
            var old = DemandDiplomacy.CoreCells(before, f.Id); var adjusted = old.ToHashSet();
            if (move || !DemandDiplomacy.Counts(cells[cell])) adjusted.Remove(cell);
            if (DemandDiplomacy.Counts(cells[dest]) && (move ? old.Contains(cell) : !DemandDiplomacy.Counts(source) && f.Id == owner))
                adjusted.Add(dest);
            if (!adjusted.SetEquals(old)) world = DemandDiplomacy.SetHomeland(world, f.Id, adjusted.Order().ToArray());
        }
        if (move && (world.ScenarioVictory ?? game.Rules.Turns.Victory.Custom) is { } victory)
        {
            VictoryCondition Moved(VictoryCondition c) => c with { Cells = c.Cells.Select(i => i == cell ? dest : i).ToArray(), Conditions = c.Conditions.Select(Moved).ToArray() };
            world = world with
            {
                ScenarioVictory = victory with
                {
                    Win = Moved(victory.Win),
                    Lose = victory.Lose == null ? null : Moved(victory.Lose),
                    MajorVictory = victory.MajorVictory == null ? null : Moved(victory.MajorVictory)
                }
            };
        }
        if (move) world = world with
        {
            Events = world.Events.Select(e => e with
            {
                Rules = e.Rules.Select(r => r.Trigger == TriggerKind.CellCaptured &&
                r.TriggerCell == cell ? r with { TriggerCell = dest } : r).ToArray()
            }).ToArray(),
            CommanderOffers = world.CommanderOffers.Select(o => o.Cell == cell ? o with { Cell = dest } : o).ToArray()
        };
        else if (!keep) world = world with { CommanderOffers = world.CommanderOffers.Where(o => o.Cell != cell).ToArray() };
        bool affectsDistrict = TerritorialJurisdictions.IsCenter(source) || TerritorialJurisdictions.IsCenter(cells[dest]);
        if (world.Jurisdictions != null && affectsDistrict && (move || !keep || source.BuildingLevel != level))
            world = world with { Jurisdictions = TerritorialJurisdictions.Create(world) };
        world = world with { Units = world.Units.Select(u => u.Cell == cell || u.Cell == dest ? OnCell(world, u, u.Cell) : u).ToArray() };
        // Tavern and market services travel with their city and disappear on demolition.
        session = session with
        {
            World = world,
            Markets = session.Markets.Where(m => m.Cell != cell || keep).Select(m => m.Cell == cell && move ? m with { Cell = dest } : m).ToArray(),
            TavernCandidates = session.TavernCandidates.Where(c => c.Cell != cell || keep).Select(c => c.Cell == cell && move ? c with { Cell = dest } : c).ToArray()
        };
        return RestoreSites(content, game with { Session = session });
    }
}

public sealed partial class ClientContent
{
    internal IReadOnlyDictionary<string, int> EditorLandingOrders(string scenario) =>
        landingOrders.GetValueOrDefault(scenario) ?? new Dictionary<string, int>();
}

