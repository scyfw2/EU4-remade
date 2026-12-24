using System.Globalization;
using System.Text.Json;
using Ew4.Core;
using Ew4.Legacy;

namespace Ew4.Client;

public static partial class ConquestEditorEdits
{
    private const string OfficerPrefix = "editor.officer.";
    private static LegacyScenarioStart WithWorld(LegacyScenarioStart game, WorldState world) =>
        game with { Session = game.Session with { World = world } };

    private static void CheckTerritory(WorldState w, IReadOnlyList<string?> owners, int i, string owner, bool withdrawing = false)
    {
        if (!w.Factions.Any(f => f.Id == owner && !f.Defeated)) throw Error("请选择存续的开局势力");
        if (!w.Cells[i].Terrain.Sea && owners[i] != owner)
            throw Error("陆地部队须部署在本势力的开局领土");
        if (!withdrawing && w.Cells[i] is { BuildingKind: "port", Owner: { } portOwner } && portOwner != owner)
            throw Error("港口只能部署港口所属势力的部队");
    }
    private static void CheckPlacement(WorldState w, UnitProfile profile, string owner, int cell, string? except)
    {
        bool sea = w.Cells[cell].Terrain.Sea;
        if (!WorldUnitLayers.ValidTerrain(w, profile, cell) || profile.Category == "naval" && !sea || profile.Category == "fort" && sea)
            throw Error("兵种与海陆地形不符");
        if (!WorldUnitLayers.HasSpace(w, profile, owner, cell, except)) throw Error("该格的单位位置已占用");
    }
    private static UnitState OnCell(WorldState w, UnitState unit, int cell)
    {
        bool sea = w.Cells[cell].Terrain.Sea && !WorldUnitLayers.Air(w, unit);
        string? building = WorldUnitLayers.GroundAt(w, unit.Combatant.Profile, cell) ? w.Cells[cell].BuildingKind : null;
        Combatant Surface(Combatant c) => c with { AtSea = sea, BuildingKind = building };
        bool embarked = sea && unit.Combatant.Profile.Category != "naval";
        return unit with
        {
            Cell = cell,
            Transport = embarked,
            VoyageDays = embarked ? Math.Max(unit.VoyageDays, RegionalFood.VoyageCapacityDays(w,unit,cell)) : 0,
            CommanderBase = unit.CommanderBase is { } b ? b with { Combatant = Surface(b.Combatant) } : null,
            Combatant = Surface(unit.Combatant)
        };
    }
    private static LegacyScenarioStart EditUnit(ClientContent content, LegacyScenarioStart game, IReadOnlyList<string?> owners,
        JsonElement edit, string op, int cell, bool deployment)
    {
        var w = game.Session.World;
        var at = w.Units.Where(u => u.Cell == cell).ToArray();
        string? unitId = Text(edit, "unitId");
        var old = unitId != null ? at.FirstOrDefault(u => u.Id == unitId) : op == "setUnit" ? null : at.Length == 1 ? at[0] : null;
        if (old == null && (op != "setUnit" || unitId != null)) throw Error("请选择该格中的一支部队");
        var site = w.Cells[cell];
        var owner = Text(edit, "owner") ?? old?.Owner ?? (site.BuildingKind == "port" ? site.Owner : owners[cell])
            ?? throw Error("请选择单位所属势力");
        if (old != null && old.Owner != owner) throw Error("不能改变部队的国籍");
        CheckTerritory(w, owners, cell, owner, withdrawing: op is "moveUnit" or "removeUnit");
        if (op == "removeUnit")
        {
            return WithWorld(game, w with { Units = w.Units.Where(u => u.Id != old!.Id).ToArray() });
        }
        if (op == "setCommander")
        {
            int? officer = Number(edit, "commander");
            if (!edit.TryGetProperty("commander", out _) && old!.CommanderId != null)
                officer = OfficerId(content, game, old);
            if (officer == null)
            {
                if (old!.CommanderId == null) return game;
                return WithWorld(game, WorldCommanders.DetachForOwner(w, old.Id, owner, game.Rules.Commanders).State);
            }
            return Assign(content, game, old!, officer.Value, Number(edit, "rank"), Number(edit, "title"));
        }
        if (op == "moveUnit")
        {
            int dest = Position(w, edit, "to");
            CheckTerritory(w, owners, dest, owner);
            CheckPlacement(w, old!.Combatant.Profile, owner, dest, old.Id);
            var moved = OnCell(w, old, dest);
            return WithWorld(game, w with { Units = w.Units.Select(u => u.Id == old.Id ? moved : u).ToArray() });
        }
        string profileId = Text(edit, "profile") ?? throw Error("请选择兵种和编制");
        if (!Profiles(content, w, owner).Values.Contains(profileId, StringComparer.Ordinal)) throw Error("该国没有此兵种编制");
        if (old?.Combatant.Profile.Id == profileId) return game;
        var template = content.Catalogs.Runtime.Profiles[profileId];
        var profile = template.Profile;
        CheckPlacement(w, profile, owner, cell, old?.Id);
        int health = old == null ? profile.MaxHealth : CommanderAttachment.ResizeHealth(old.Combatant.Health,
            old.Combatant.MaximumHealth, profile.MaxHealth, profile.MaxHealth);
        var combatant = new Combatant { Profile = profile, Health = health, Morale = old?.Morale.Effective ?? 0,
            BuildingKind = w.Cells[cell].BuildingKind, AtSea = w.Cells[cell].Terrain.Sea };
        var bus = game.Rules.Battle.Combat.Extensions;
        if (bus != null) combatant = bus.RefreshAttributes(combatant);
        int budget = bus?.MovementBudget(combatant) ?? combatant.Profile.Movement;
        var replacement = OnCell(w, new UnitState
        {
            Id = old?.Id ?? w.ScenarioId + ".editor.unit." + Guid.NewGuid().ToString("N"),
            Owner = owner,
            Cell = cell,
            Combatant = combatant,
            RemainingMovement = old == null || old.RemainingMovement == (old.ExtensionMovementLimit ?? old.Combatant.Profile.Movement)
                ? budget : CommanderAttachment.RebaseMovement(old.RemainingMovement, old.ExtensionMovementLimit ?? old.Combatant.Profile.Movement, budget),
            ExtensionMovementLimit = bus == null ? null : budget,
            Support = new UnitSupport { FoodConsumption = template.FoodConsumption },
            Objective = old?.Objective ?? false,
            Behavior = old?.Behavior ?? "default",
            RestoreBehavior = old?.RestoreBehavior ?? "default",
            BehaviorExpiry = old?.BehaviorExpiry,
            Veterancy = old?.Veterancy ?? "0",
            Experience = old?.Experience ?? 0,
            Landing = old?.Landing, Morale = old?.Morale ?? new(),
            Acted = old?.Acted ?? false, MovedThisTurn = old?.MovedThisTurn ?? false,
            AttackedThisTurn = old?.AttackedThisTurn ?? false, Burning = old?.Burning ?? 0,
            VoyageDays = old?.VoyageDays ?? 0, HungryTurns = old?.HungryTurns ?? 0, HungerPenalty = old?.HungerPenalty,
            SuppliedAtTurnStart = old?.SuppliedAtTurnStart ?? false,
            Rations = old?.Rations ?? 0, LastSupplyRound = old?.LastSupplyRound ?? 0,
            SupplyLoadingRound = old?.SupplyLoadingRound ?? 0
        }, cell);
        w = w with { Units = old == null ? w.Units.Append(replacement).ToArray() : w.Units.Select(u => u.Id == old.Id ? replacement : u).ToArray() };
        if (old == null && !deployment) w = RegionalFood.EquipRecruit(w,replacement.Id);
        var next = WithWorld(game, w);
        if (old?.CommanderId is { } original && OfficerId(content, game, old) is int assigned)
        {
            var runtime = game.Session.World.Commanders.Single(c => c.Id == original);
            next = Assign(content, next, replacement, assigned, runtime.Rank.Level, runtime.Title.Level, original);
        }
        return next;
    }

    private static int? OfficerId(ClientContent content, LegacyScenarioStart game, UnitState u)
    {
        if (u.CommanderId == null) return null;
        var commander = game.Session.World.Commanders.FirstOrDefault(c => c.Id == u.CommanderId);
        if (commander?.DefinitionId is string id && int.TryParse(id.Split('.').Last(), out int legacy)
            && Officers(content).Canonical.TryGetValue(legacy, out var known)) return known.Id;
        if (!game.Rules.Commanders.Definitions.TryGetValue(u.CommanderId, out var definition)) return null;
        return Officers(content).Canonical.Values.FirstOrDefault(o => o.Key == definition.DisplayName)?.Id;
    }
    public static object CommanderAssignments(ClientContent content, LegacyScenarioStart active)
    {
        var generals = active.Session.World.Commanders.ToDictionary(c => c.Id);
        return active.Session.World.Units.Where(u => u.CommanderId != null).ToDictionary(u => u.Id, u =>
        {
            var c = generals[u.CommanderId!]; return new { id = OfficerId(content, active, u), rank = c.Rank.Level, title = c.Title.Level };
        });
    }
    private static LegacyScenarioStart Assign(ClientContent content, LegacyScenarioStart game, UnitState u, int officerId, int? rank, int? title,
        string? reuse = null, bool opening = false)
    {
        if (!Officers(content).Canonical.TryGetValue(officerId, out var officer)) throw Error("未知学院将领");
        var w = game.Session.World;
        int? previousId = OfficerId(content, game, u);
        if (!opening && previousId != officer.Id && w.Units.Any(other => other.Id != u.Id && OfficerId(content, game, other) == officer.Id))
            throw Error("此将领已指挥其他部队");
        var c = content.Catalogs.Runtime.Commanders[officer.Id];
        string instance = reuse ?? (previousId == officer.Id ? u.CommanderId : null)
            ?? w.Commanders.FirstOrDefault(candidate => candidate.Owner == u.Owner && !candidate.Withdrawn &&
                w.ExtensionState.GetValueOrDefault(OfficerPrefix + candidate.Id, -1) == officer.Id &&
                w.Units.All(unit => unit.CommanderId != candidate.Id))?.Id
            ?? "editor.commander." + Guid.NewGuid().ToString("N");
        var previous = w.Commanders.FirstOrDefault(x => x.Id == instance);
        int r = rank ?? previous?.Rank.Level ?? c.Rank, t = title ?? previous?.Title.Level ?? c.Title;
        if (!content.Catalogs.Combat.RankHealth.TryGetValue(r.ToString(CultureInfo.InvariantCulture), out int bonus) ||
           !content.Catalogs.Combat.TitleHealing.ContainsKey(t.ToString(CultureInfo.InvariantCulture))) throw Error("无效的军衔或爵位");
        var runtime = (previous ?? new CommanderRuntime { Id = instance, Owner = u.Owner }) with
        {
            DefinitionId = c.Definition.Id,
            DisplayName = c.Definition.DisplayName,
            Withdrawn = false,
            Rank = new(r, previous?.Rank.Level == r ? previous.Rank.Experience : 0),
            Title = new(t, previous?.Title.Level == t ? previous.Title.Experience : 0),
            RankHealthBonus = bonus,
            MaximumTrainingLevel = c.Training,
            RankExperiencePercent = c.RankExperiencePercent,
            TitleExperiencePercent = c.TitleExperiencePercent
        };
        var metadata = w.ExtensionState.ToDictionary();
        metadata[OfficerPrefix + instance] = officer.Id;
        w = w with { ExtensionState = metadata, Commanders = previous == null ? w.Commanders.Append(runtime).ToArray() : w.Commanders.Select(x => x.Id == instance ? runtime : x).ToArray() };
        var next = WithOfficerRules(content, WithWorld(game, w), [(runtime, c, officer.Id)]);
        var rules = next.Rules.Commanders with { AllowReplacement = true };
        return WithWorld(next, WorldCommanders.AssignForOwner(w, u.Id, instance, u.Owner, rules, u.CommanderId == instance).State);
    }
    private static LegacyScenarioStart WithOfficerRules(ClientContent content, LegacyScenarioStart game,
        IEnumerable<(CommanderRuntime Runtime, LegacyCommanderDefinition Source, int Id)> changes)
    {
        var defs = game.Rules.Commanders.Definitions.ToDictionary();
        var commerce = game.Rules.Trading.CommanderCommerce.ToDictionary();
        foreach (var (runtime, source, id) in changes)
        {
            defs[runtime.Id] = source.Definition with { Id = runtime.Id };
            commerce[runtime.Id] = content.Catalogs.Accounts.CommanderCommerce[id];
        }
        var commanders = game.Rules.Commanders with { Definitions = defs };
        return game with
        {
            Rules = game.Rules with
            {
                Commanders = commanders,
                Trading = game.Rules.Trading with { CommanderCommerce = commerce },
                Production = game.Rules.Production.ToDictionary(p => p.Key, p => p.Value.Commanders == null ? p.Value : p.Value with { Commanders = commanders })
            }
        };
    }
    public static LegacyScenarioStart Prepare(ClientContent content, LegacyScenarioStart active)
    {
        var initial = active.Session.World;
        foreach (var u in initial.Units.Where(u => u.CommanderId != null))
        {
            if (OfficerId(content, active, u) is not int id) continue;
            var c = initial.Commanders.Single(c => c.Id == u.CommanderId);
            active = Assign(content, active, u, id, c.Rank.Level, c.Title.Level, c.Id, true);
        }
        return WithWorld(active, active.Session.World with { Revision = initial.Revision });
    }
    public static LegacyScenarioStart RestoreRules(ClientContent content, LegacyScenarioStart game)
    {
        var rows = new List<(CommanderRuntime, LegacyCommanderDefinition, int)>();
        var w = game.Session.World;
        foreach (var c in w.Commanders)
            if (w.ExtensionState.TryGetValue(OfficerPrefix + c.Id, out long id) && id >= 0 && id <= int.MaxValue
                && content.Catalogs.Runtime.Commanders.TryGetValue((int)id, out var src))
                rows.Add((c, src, (int)id));
        return RestoreSites(content, WithOfficerRules(content, game, rows));
    }
}

