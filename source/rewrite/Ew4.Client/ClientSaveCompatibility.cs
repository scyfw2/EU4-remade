using Ew4.Core;
using Ew4.Legacy;

namespace Ew4.Client;

public sealed partial class ClientGame
{
    private static void RequireSavedDefinition(bool available, string kind, string id)
    {
        if (!available) throw new RuleViolation("save.missing_definition", "存档所需的" + kind + "不存在：" + id);
    }

    private void ValidateReusableAccount(PlayerAccount account)
    {
        account.Validate();
        var rules = content.Catalogs.Accounts.Rules();
        foreach (var commander in account.Roster)
        {
            RequireSavedDefinition(rules.Definitions.ContainsKey(commander.DefinitionId), "将领", commander.DefinitionId);
            foreach (string item in commander.Items) RequireSavedDefinition(rules.Items.ContainsKey(item), "道具", item);
            AccountCommanders.Resolve(commander, rules);
        }
        foreach (string item in account.Inventory.Keys) RequireSavedDefinition(rules.Items.ContainsKey(item), "道具", item);
        foreach (string commander in account.CommanderOffers.Values.SelectMany(v => v))
            RequireSavedDefinition(rules.Definitions.ContainsKey(commander), "将领", commander);
    }

    private static GameSession RefreshAtlasGeography(GameSession state, WorldState survey)
    {
        var world = state.World;
        if (world.Width != survey.Width || world.Height != survey.Height)
            throw new RuleViolation("save.map_incompatible", "Regional map dimensions differ from the saved survey");
        var cells = world.Cells.ToArray();
        bool changed = false;
        for (int i = 0; i < cells.Length; i++)
        {
            var saved = cells[i];
            var mapped = survey.Cells[i];
            var terrain = saved.Terrain with {
                Sea = mapped.Terrain.Sea, TerrainCost = mapped.Terrain.TerrainCost,
                RiverEdges = mapped.Terrain.RiverEdges, BlockedSeaEdges = mapped.Terrain.BlockedSeaEdges,
                BridgeEdges = (byte)(saved.Terrain.BridgeEdges & mapped.Terrain.RiverEdges)
            };
            var revised = saved with { Terrain = terrain, Name = mapped.Name,
                DefenseTerrain = mapped.DefenseTerrain, FireTerrain = mapped.FireTerrain };
            if (revised == saved) continue;
            cells[i] = revised;
            changed = true;
        }
        return changed ? state with { World = world with { Cells = cells } } : state;
    }

    private WorldState RefreshDeployedAcademyOfficers(WorldState world, PlayerAccount before, PlayerAccount after, RosterDeploymentRules rules)
    {
        var roster = after.Roster.Where(c => RegionalAcademyDefinition(c.DefinitionId) != null).ToDictionary(c => c.Id);
        if (!world.Commanders.Any(c => roster.ContainsKey(c.Id))) return world;
        var commanders = world.Commanders.Select(c => roster.TryGetValue(c.Id, out var owned)
            ? c with { MaximumTrainingLevel = Math.Max(c.MaximumTrainingLevel, owned.Training) } : c).ToArray();
        var units = world.Units.Select(unit =>
        {
            if (unit.CommanderId == null || !roster.TryGetValue(unit.CommanderId, out var owned)) return unit;
            var fighter = unit.Combatant;
            var prior = before.Roster.Single(c => c.Id == owned.Id);
            var previous = Ew4Commander.Attach(fighter, AccountCommanders.Resolve(prior, rules.Account), rules.Assignment.LegacySkills);
            var next = Ew4Commander.Attach(fighter, AccountCommanders.Resolve(owned, rules.Account), rules.Assignment.LegacySkills);
            int starDelta = next.Stars - previous.Stars;
            int movementDelta = rules.Assignment.ImmobileCategories.Contains(fighter.Profile.Category) && !WorldUnitLayers.Air(world, unit)
                ? 0 : next.Profile.Movement - previous.Profile.Movement;
            if (movementDelta == 0 && starDelta == 0) return unit;
            var revised = fighter with { Stars = checked(fighter.Stars + starDelta),
                Profile = fighter.Profile with { Movement = checked(fighter.Profile.Movement + movementDelta) } };
            int oldBudget = unit.ExtensionMovementLimit ?? fighter.Profile.Movement;
            int budget = unit.ExtensionMovementLimit.HasValue ? content.Extensions.Bus.MovementBudget(revised) : revised.Profile.Movement;
            return unit with { Combatant = revised, ExtensionMovementLimit = unit.ExtensionMovementLimit.HasValue ? budget : null,
                RemainingMovement = CommanderAttachment.RebaseMovement(unit.RemainingMovement, oldBudget, budget) };
        }).ToArray();
        return world with { Units = units, Commanders = commanders };
    }

    private GameSession ReuseSnapshot(GameSession state, LegacyScenarioStart current)
    {
        var priorAccount = state.Account;
        var account = RefreshAccountDefinitions(priorAccount);
        state = state with { Account = account, World = RefreshDeployedAcademyOfficers(state.World, priorAccount, account, current.Rules.Roster) };
        var world = state.World;
        var initial = current.Session.World;
        ValidateProgressStructure(state, current.Session);
        if (world.ScenarioId != initial.ScenarioId || world.Width != initial.Width || world.Height != initial.Height)
            throw new RuleViolation("save.map_incompatible", "存档地图与当前剧本的尺寸或标识不一致");
        ValidateReusableAccount(state.Account);
        foreach (var faction in world.Factions)
            RequireSavedDefinition(current.Rules.Production.ContainsKey(faction.Id), "国家规则", faction.Id);
        foreach (var unit in world.Units)
        {
            RequireSavedDefinition(content.Catalogs.Runtime.Profiles.TryGetValue(unit.Combatant.Profile.Id, out var profile)
                && profile.Profile.Category == unit.Combatant.Profile.Category, "兵种", unit.Combatant.Profile.Id);
        }
        foreach (var commander in world.Commanders)
            RequireSavedDefinition(current.Rules.Commanders.Definitions.ContainsKey(commander.Id)
                || commander.DefinitionId != null && content.Catalogs.Accounts.Rules().Definitions.ContainsKey(commander.DefinitionId)
                || state.Account.Roster.Any(c => c.Id == commander.Id), "战场将领", commander.Id);
        foreach (var candidate in state.TavernCandidates)
            RequireSavedDefinition(current.Rules.Tavern.Assignment.Definitions.ContainsKey(candidate.CommanderId), "酒馆将领", candidate.CommanderId);
        foreach (var market in state.Markets)
            foreach (var offer in market.Market.Offers)
                RequireSavedDefinition(current.Rules.Trading.Items.Definitions.ContainsKey(offer.ItemId), "商店道具", offer.ItemId);
        foreach (var cell in world.Cells.Where(c => c.BuildingKind != null))
            RequireSavedDefinition(content.Catalogs.Buildings.Definitions.Values.Any(b => b.Kind == cell.BuildingKind
                && cell.BuildingLevel <= b.Levels.Count), "建筑", cell.BuildingKind!);
        // Keep resolved combat values and all progress; only the binding changes.
        var reused = state with { ContentRevision = current.Session.ContentRevision,
            Account = state.Account with { ContentRevision = current.Session.Account.ContentRevision, Revision = checked(state.Account.Revision + 1) },
            World = world with { ContentRevision = initial.ContentRevision } };
        reused.Validate();
        return reused;
    }
}
