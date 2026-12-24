using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.CompilerServices;

namespace Ew4.Core;

public sealed record ProductionOfferGroup(string Id, IReadOnlyList<string> HighestFirst, bool Naval = false);
public sealed record WorldProductionRules
{
    public bool EmergencyDisband { get; init; }
    public IReadOnlyDictionary<string, RecruitmentOffer> Offers { get; init; } = new Dictionary<string, RecruitmentOffer>();
    public IReadOnlyList<ProductionOfferGroup> Groups { get; init; } = Array.Empty<ProductionOfferGroup>();
    public IReadOnlyDictionary<string, RecruitmentOffer> Fortresses { get; init; } = new Dictionary<string, RecruitmentOffer>();
    public IReadOnlyDictionary<string, InstallationBuildRules> Installations { get; init; } = new Dictionary<string, InstallationBuildRules>();
    public AiRecruitRules Recruit { get; init; } = new();
    public AiOfferPoolRules Pool { get; init; } = new();
    public AiUpgradeRules Upgrade { get; init; } = new();
    public bool PrioritizeBuildingInvestment { get; init; }
    public AiInstallationRules? InstallationScoring { get; init; }
    public AiFortressRules? FortressScoring { get; init; }
    public BuildingUpgradeRules? BuildingUpgrades { get; init; }
    public TransportPurchaseRules? Transport { get; init; }
    public WorldCommanderRules? Commanders { get; init; }
    public AiCommanderRules CommanderScoring { get; init; } = new();
    public IReadOnlyList<AiTaskWeight> Tasks { get; init; } = new AiTaskWeight[]
    {
        new("recruit", 64), new("naval", 8), new("fortress", 6), new("installation", 9), new("upgrade", 6), new("transport", 7)
    };
    public int PressureRadius { get; init; } = 4;
    public int InstallationRadius { get; init; } = 4;
    public int FortressEnemyRadius { get; init; } = 6;
    public int FortressSupportRadius { get; init; } = 4;
    public string FortressCategory { get; init; } = "fort";
    public IReadOnlyCollection<string> HoldBehaviors { get; init; } = new[] { "3" };

    public void Validate() => PlanningScope.Validate(this, ValidateCore);
    private void ValidateCore()
    {
        Recruit.Validate(); Pool.Validate(); Upgrade.Validate();
        InstallationScoring?.Validate(); FortressScoring?.Validate(); BuildingUpgrades?.Validate(); Transport?.Purchase.Validate();
        Commanders?.Validate(); CommanderScoring.Validate();
        var ids = new HashSet<string>(StringComparer.Ordinal);
        if (Offers.Any(p => p.Key != p.Value.Id || p.Value.Template == null)
            || Fortresses.Any(p => string.IsNullOrWhiteSpace(p.Key) || p.Value.Template == null)
            || Groups.Any(g => string.IsNullOrWhiteSpace(g.Id) || !ids.Add(g.Id)
                || g.HighestFirst.Any(id => !Offers.ContainsKey(id)))
            || Groups.SelectMany(g => g.HighestFirst).GroupBy(id => id, StringComparer.Ordinal).Any(g => g.Count() > 1)
            || Tasks.Any(t => !new[] { "recruit", "naval", "fortress", "installation", "upgrade", "transport" }.Contains(t.Id))
            || Math.Min(Math.Min(PressureRadius, InstallationRadius), Math.Min(FortressEnemyRadius, FortressSupportRadius)) < 0
            || string.IsNullOrWhiteSpace(FortressCategory) || HoldBehaviors.Any(string.IsNullOrWhiteSpace)
            || Installations.Any(p => string.IsNullOrWhiteSpace(p.Key) || string.IsNullOrWhiteSpace(p.Value.Kind)
                || p.Value.Builders.Any(string.IsNullOrWhiteSpace))
            || InstallationScoring != null && InstallationScoring.Recipes.Any(r => !Installations.ContainsKey(r.Id))
            || FortressScoring != null && FortressScoring.Recipes.Any(r => !Fortresses.ContainsKey(r.Id))
            || Transport != null && Transport.ExcludedCategories.Any(string.IsNullOrWhiteSpace))
            throw new RuleViolation("ai.production_configuration", "Invalid world production mappings or neighborhood policy");
        AiProduction.SelectTask(Tasks, _ => 0);
        foreach (var offer in Offers.Values.Concat(Fortresses.Values)) { offer.Validate(); offer.Template!.Validate(); }
        foreach (var installation in Installations.Values) installation.Purchase.Validate();
    }
}

public abstract record WorldProductionCommand(long ExpectedRevision);
public sealed record AiDisbandCommand(long ExpectedRevision, string UnitId) : WorldProductionCommand(ExpectedRevision);
public sealed record AiRecruitCommand(long ExpectedRevision, int Cell, string OfferId, string NewUnitId,
    bool Fortress = false, string? RelocateUnitId = null, int? Relocation = null,
    string? ReliefRecipient = null, NavalReliefRoute? ReliefRoute = null) : WorldProductionCommand(ExpectedRevision);
public sealed record AiInstallationCommand(long ExpectedRevision, string UnitId, string RecipeId) : WorldProductionCommand(ExpectedRevision);
public sealed record AiBuildingCommand(long ExpectedRevision, string UnitId, string Kind) : WorldProductionCommand(ExpectedRevision);
public sealed record AiUpgradeCommand(long ExpectedRevision, int Cell) : WorldProductionCommand(ExpectedRevision);
public sealed record AiTransportCommand(long ExpectedRevision, string UnitId) : WorldProductionCommand(ExpectedRevision);
public sealed record AiProductionPlan(long ExpectedRevision, ulong InitialRandomState, ulong FinalRandomState,
    string? AttemptedTask, WorldProductionCommand? Command);

public static partial class WorldAi
{
    private sealed class OfferIdentityComparer : IEqualityComparer<RecruitmentOffer>
    {
        internal static readonly OfferIdentityComparer Instance = new();
        public bool Equals(RecruitmentOffer? x, RecruitmentOffer? y) => ReferenceEquals(x, y);
        public int GetHashCode(RecruitmentOffer value) => RuntimeHelpers.GetHashCode(value);
    }
    private static bool CanPay(Resources funds, Resources cost) =>
        AiProduction.AffordableCopies(funds, cost) is not 0;

    private static string RecruitIdentity(WorldState state)
    {
        string prefix = "ai.recruit." + state.ActiveFaction + "." + state.Revision;
        var used = new HashSet<string>(state.Units.Select(u => u.Id), StringComparer.Ordinal);
        string id = prefix;
        for (long suffix = 1; used.Contains(id); suffix = checked(suffix + 1)) id = prefix + "." + suffix;
        return id;
    }

    private static bool CityRecruitmentWindow(WorldState state, int cell) => (state.Round + (long)cell) % 4 != 0;

    public static AiProductionPlan PlanProduction(WorldState state, WorldAiRules ai, WorldProductionRules production, WorldTurnRules turns, bool delegated = false)
    {
        using var work = ProductionSequence(state, ai, production, turns, delegated).GetEnumerator();
        while (work.MoveNext())
            if (work.Current is { } plan) return plan;
        throw new InvalidOperationException("Production sequence did not complete");
    }

    private static int? ChooseBuildingInvestment(WorldState state, FactionState faction, int[] owned,
        WorldProductionRules production, WorldTurnRules turns, Func<int,bool> enemyNear, Func<int,bool> enemyOnSite)
    {
        var funds = faction.Resources;
        var offers = production.Offers.Values.Where(o => faction.Recruitment.ContainsKey(o.Id)
            && (o.UnlockAny.Count == 0 || o.UnlockAny.Any(state.TriggeredScenarioEvents.Contains))).ToArray();
        var defender = offers.Where(o => o.Template?.Profile.Category == "infantry")
            .OrderBy(o => (decimal)o.Cost.Money + o.Cost.Industry).FirstOrDefault();
        // Keep enough to field infantry after investing, including a second formation when the capital is exposed.
        int reserveUnits = faction.Capital is { } capital && (state.Cells[capital.Cell].Owner != faction.Id || enemyNear(capital.Cell)) ? 2 : 1;
        decimal reserveMoney = (decimal)(defender?.Cost.Money ?? 0) * reserveUnits;
        decimal reserveIndustry = (decimal)(defender?.Cost.Industry ?? 0) * reserveUnits;
        decimal reserveFood = (decimal)(defender?.Cost.Food ?? 0) * reserveUnits;
        if (funds.Money < reserveMoney || funds.Industry < reserveIndustry || funds.Food < reserveFood) return null;

        var summary = faction.TurnSummary;
        bool shortOfFood = faction.Shortage > 0 || summary != null && (summary.Income.Food < summary.FoodConsumption
            || funds.Food < 2m * summary.FoodConsumption);
        decimal industryWeight = funds.Money > 2m * funds.Industry ? 2 : 1;
        decimal foodWeight = shortOfFood ? 2 : 0.25m;
        int? best = null;
        decimal bestReturn = 0;
        foreach (int cell in owned)
        {
            var site = state.Cells[cell];
            if (site.BuildingKind == null || site.Environment != 0 || site.BesiegedOwner != null) continue;
            var quote = WorldImprovements.QuoteBuildingUpgrade(state, faction, cell, production.BuildingUpgrades!);
            if (quote is not { } candidate) continue;
            var cost = candidate.Cost;
            if (funds.Money - cost.Money < reserveMoney || funds.Industry - cost.Industry < reserveIndustry
                || funds.Food - cost.Food < reserveFood || enemyOnSite(cell) || enemyNear(cell)) continue;
            var upgraded = site with { BuildingLevel = candidate.Step.ToLevel };
            var current = turns.Buildings.FirstOrDefault(b => b.Kind == site.BuildingKind && b.Level == site.BuildingLevel);
            var next = turns.Buildings.FirstOrDefault(b => b.Kind == site.BuildingKind && b.Level == upgraded.BuildingLevel);
            if (current == null || next == null) continue;
            var before = turns.Income(site, cell);
            var after = turns.Income(upgraded, cell);
            decimal gain = (decimal)after.Money - before.Money + industryWeight * (after.Industry - before.Industry)
                + foodWeight * (after.Food - before.Food) + next.Healing - current.Healing;
            if (next.ClaimsNeighbors && !current.ClaimsNeighbors) gain += 2;
            gain += 2 * offers.Count(o => o.AllowedBuildingLevels?.TryGetValue(site.BuildingKind, out var levels) == true
                && levels.Contains(upgraded.BuildingLevel) && !levels.Contains(site.BuildingLevel));
            decimal returnOnCost = gain / Math.Max(1m, (decimal)cost.Money + cost.Industry + cost.Food);
            if (returnOnCost <= bestReturn) continue;
            bestReturn = returnOnCost;
            best = cell;
        }
        return best;
    }

    private static IEnumerable<AiProductionPlan?> ProductionSequence(WorldState state, WorldAiRules ai,
        WorldProductionRules production, WorldTurnRules turns, bool delegated = false)
    {
        bool DelegatedSite(int cell) => !delegated || state.Theater is {} t && t.SectorAt(cell)!=t.Map.Nations[t.PlayerSeat].Home;
        bool Unit(UnitState u) => (!delegated || state.Theater?.Delegated(u)==true) && !CampaignAiOrders.IsLocked(state,u);
        using var validationDiagnostic = RuleMetrics.Measure("ai.production.validate");
        var faction = WorldActions.Ready(state, state.Revision);
        ai.Validate(); production.Validate(); turns.Validate();
        validationDiagnostic?.Dispose();
        using var constructionDiagnostic = RuleMetrics.Measure("ai.production.construction");
        if (EmergencyDisbandCandidate(state, ai, production) is { } disband && Unit(disband))
        {
            yield return new(state.Revision, state.AiRandomState, state.AiRandomState, "disband", new AiDisbandCommand(state.Revision, disband.Id));
            yield break;
        }
        if (state.Construction?.Enabled == true)
            foreach (var building in state.Construction.Buildings.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                if (state.Cells.Any(c => c.Owner == faction.Id && c.BuildingKind == building.Key)
                    || !building.Value.Recruitment.Any(r => faction.Recruitment.ContainsKey(r.Id))) continue;
                var builder = state.Units.Where(u => u.Owner == faction.Id && Unit(u) && state.Cells[u.Cell].Environment == 0)
                    .OrderBy(u => u.Cell).ThenBy(u => u.Id, StringComparer.Ordinal).FirstOrDefault(u => WorldConstruction.CanBuild(state, u.Id, building.Key, extensions: ai.Movement.Extensions));
                if (builder != null)
                {
                    yield return new(state.Revision, state.AiRandomState, state.AiRandomState, "building",
                        new AiBuildingCommand(state.Revision, builder.Id, building.Key));
                    yield break;
                }
            }
        constructionDiagnostic?.Dispose();
        yield return null;
        using var prepareDiagnostic = RuleMetrics.Measure("ai.production.prepare");
        var random = new AiRandom(state.AiRandomState);
        var map = new HexMap(state.Width, state.Height);
        var owned = Enumerable.Range(0, state.Cells.Count).Where(i => state.Cells[i].Owner == faction.Id && state.Cells[i].Terrain.Active && DelegatedSite(i)).ToArray();
        int armySize = state.Units.Count(u => u.Owner == faction.Id);
        int? armyLimit = WorldArmyCapacity.Limit(state, faction.Id);
        var queries = PlanningScope.Queries(state);
        var byCell = queries?.OrderedOccupants ?? state.Units.GroupBy(u => u.Cell).ToDictionary(g => g.Key, g => g.OrderBy(u => u.Id, StringComparer.Ordinal).ToArray());
        UnitState[] At(int cell) => byCell.TryGetValue(cell, out var units) ? units : Array.Empty<UnitState>();
        var camps = state.Factions.ToDictionary(f => f.Id, f => f.Camp, StringComparer.Ordinal);
        var enemies = queries == null ? null : state.Factions.ToDictionary(f => f.Id,
            f => WorldDiplomacy.Hostile(state, faction.Id, f.Id, ai.NeutralCamps), StringComparer.Ordinal);
        bool Enemy(UnitState unit) => enemies == null ? WorldDiplomacy.Hostile(state, faction.Id, unit.Owner, ai.NeutralCamps) : enemies[unit.Owner];
        IEnumerable<UnitState> Nearby(int cell, int radius) => queries?.Nearby(map, cell, radius)
            ?? state.Units.Where(u => map.Distance(cell, u.Cell) is var distance && distance > 0 && distance <= radius);
        var strengths = new Dictionary<string, long>(StringComparer.Ordinal);
        long Strength(UnitState unit)
        {
            if (!strengths.TryGetValue(unit.Id, out long value))
                strengths[unit.Id] = value = AiTactics.Strength(Facts(state, unit, ai), ai.Tactics);
            return value;
        }
        long Pressure(int cell, bool enemy)
        {
            long total = 0;
            foreach (var unit in Nearby(cell, production.PressureRadius))
            {
                int distance = map.Distance(cell, unit.Cell);
                if (distance > 0 && distance <= production.PressureRadius && (enemy ? Enemy(unit) : camps[unit.Owner] == faction.Camp))
                    total = checked(total + Strength(unit) / distance);
            }
            return total;
        }
        int[] Neighbors(int cell) => Enumerable.Range(0, 6).Select(d => map.Neighbor(cell, d)).Where(i => i >= 0).ToArray();
        bool Coastal(int cell) => Neighbors(cell).Any(i => state.Cells[i].Terrain.Active && state.Cells[i].Terrain.Sea);
        var income = state.RegionalSupply ? new Resources(0,0,0) : WorldTurns.FactionIncome(state, faction, turns);
        long upkeep = state.RegionalSupply ? 0 : WorldTurns.FactionUpkeep(state, faction.Id);
        var foodBudget = new Lazy<AiFoodBudget>(() => new(state,faction,turns,reserveFleetRelief:true));
        bool CanSupply(RecruitmentOffer offer)
        {
            if (state.RegionalSupply) return true; // Evaluated against the recruiting site below.
            if (faction.Shortage > 0) return false;
            // Reserve the next owner turn's upkeep after paying the offer and applying the income cap.
            decimal food = (decimal)faction.Resources.Food - offer.Cost.Food + income.Food;
            if (turns.ResourceCap.HasValue) food = Math.Min(food, turns.ResourceCap.Value);
            long expectedUpkeep = upkeep;
            long added = !state.RegionalSupply && (offer.Support.Logistics || offer.Template!.Has(Ew4Combat.Skill(22)))
                || turns.Extensions?.RefreshAttributes(offer.Template!).FoodExempt == true ? 0 : offer.Support.FoodConsumption;
            return food >= (decimal)expectedUpkeep + added;
        }
        bool EligibleAtPrice(RecruitmentOffer offer, Resources price) => !(armySize >= armyLimit) && !faction.TurnUses.ContainsKey(EmergencyDisbandUse)
            && faction.Recruitment.ContainsKey(offer.Id) && CanPay(faction.Resources, price)
            && CanSupply(offer)
            && (!offer.PerTurnLimit.HasValue || !faction.TurnUses.TryGetValue(offer.TurnGroup, out int count) || count < offer.PerTurnLimit);
        // Eligibility here reads the same source faction/offer for every site.
        // Known adapters cannot mutate its CLR containers during relocation.
        // Keep first-use evaluation order and every site's legality check.
        var eligibility = PlanningScope.CanSnapshotStep(ai, production, turns)
            ? new Dictionary<RecruitmentOffer, bool>(OfferIdentityComparer.Instance) : null;
        var constructionIndex = eligibility != null && state.Construction?.Enabled == true
            ? new RecruitmentConstructionIndex(state.Construction) : null;
        bool EligibleOffer(RecruitmentOffer offer)
        {
            if (eligibility == null) return EligibleAtPrice(offer, offer.Cost);
            if (eligibility.TryGetValue(offer, out bool eligible)) return eligible;
            eligible = EligibleAtPrice(offer, offer.Cost);
            eligibility.Add(offer, eligible); return eligible;
        }

        var commerceSites = WorldActions.AvailableCommerceTeachers(state, faction)
            .SelectMany(u => map.Within(u.Cell, 1, includeCenter: true)).ToHashSet();
        WorldState? relocation = null;
        AiFoodBudget? relocatedBudget = null;
        bool RecruitAffordable(RecruitmentOffer offer, int? cell = null, WorldState? projected = null)
        {
            if (cell.HasValue && state.RegionalSupply)
            {
                if (projected != null && !ReferenceEquals(projected,relocation))
                {
                    relocation=projected;
                    relocatedBudget=new(projected,projected.Factions.First(f => f.Id == faction.Id),turns,reserveFleetRelief:true);
                }
                var forecast = projected == null ? foodBudget.Value : relocatedBudget!;
                var recruit = new UnitState { Combatant=offer.Template!, Support=offer.Support };
                bool exempt = RegionalFood.BaseNeed(recruit) == 0 || turns.Extensions?.RefreshAttributes(offer.Template!).FoodExempt == true;
                long price = WorldActions.RecruitmentCost(projected ?? state,cell.Value,offer,ai.Movement.Extensions).Food;
                if (!forecast.CanRecruit(projected ?? state,faction,offer,cell.Value,price,exempt)) return false;
            }
            if (cell.HasValue && state.Theater is {} theater && !theater.CanSpend(faction.Id,cell.Value,
                WorldActions.RecruitmentCost(projected ?? state,cell.Value,offer,ai.Movement.Extensions))) return false;
            if (EligibleOffer(offer)) return true;
            if (commerceSites.Count == 0 || !WorldActions.RegularRecruit(offer)) return false;
            if (!cell.HasValue) return EligibleAtPrice(offer, WorldActions.CommercePrice(offer.Cost));
            if (!commerceSites.Contains(cell.Value) && projected == null) return false;
            return EligibleAtPrice(offer, WorldActions.RecruitmentCost(projected ?? state, cell.Value, offer, ai.Movement.Extensions));
        }
        if (state.RegionalSupply && state.Jurisdictions != null && !(armySize >= armyLimit)
            && !faction.TurnUses.ContainsKey(EmergencyDisbandUse)
            && production.Tasks.Any(t => t.Id == "naval" && t.Weight > 0))
        {
            var dispatch = AiPortRelief.For(state, faction.Id, ai, turns, delegated);
            if (dispatch.HasUnassignedRequests)
            {
                bool Legal(int cell, RecruitmentOffer offer) => !At(cell).Any(Enemy)
                    && WorldActions.CanRecruitValidated(state, faction, cell, offer, At(cell).Length, constructionIndex);
                var relief = PlanReliefRecruitment(state, faction, owned, ai, production, dispatch, foodBudget.Value,
                    Legal, (cell, offer) => RecruitAffordable(offer, cell),
                    cell => !At(cell).Any(u => !WorldUnitLayers.Air(state, u)) && Nearby(cell, 2).Any(Enemy),
                    armyLimit - armySize);
                if (relief != null) { yield return relief; yield break; }
            }
        }
        var supervisedSites = WorldUnitLayers.Surface(state)
            .Where(u => u.Owner == faction.Id && u.CommanderId != null && u.Combatant.TrainedSkill(30))
            .SelectMany(u => Neighbors(u.Cell)).ToHashSet();
        if (production.PrioritizeBuildingInvestment && production.BuildingUpgrades != null
            && production.Tasks.Any(t => t.Id == "upgrade" && t.Weight > 0)
            && !owned.Any(i => state.Cells[i].BuildingUpgradesThisTurn > 0))
        {
            var investment = ChooseBuildingInvestment(state, faction, owned, production, turns,
                cell => Nearby(cell, 2).Any(Enemy), cell => At(cell).Any(Enemy));
            if (investment.HasValue)
            {
                yield return new(state.Revision, state.AiRandomState, state.AiRandomState, "upgrade",
                    new AiUpgradeCommand(state.Revision, investment.Value));
                yield break;
            }
        }
        // Availability is derived from configured offers and legal world sites, never legacy byte slots.
        var installationUnits = state.Units.Where(u => u.Owner == faction.Id && Unit(u) && !u.Acted && u.Combatant.ConstructionTurns == 0
            && state.Cells[u.Cell].Environment == 0).OrderBy(u => u.Cell).ThenBy(u => u.Id, StringComparer.Ordinal).ToArray();
        Dictionary<string, string[]> BuildInstallations() => installationUnits.ToDictionary(u => u.Id, u => production.Installations
            .Where(p => WorldSupportActions.CanBuildInstallationValidated(state, faction, u, p.Value)).Select(p => p.Key).ToArray(), StringComparer.Ordinal);
        var upgradeSites = production.PrioritizeBuildingInvestment || production.BuildingUpgrades == null ? Enumerable.Empty<int>() : owned.Where(i => state.Cells[i].Environment == 0
            && WorldImprovements.CanUpgradeBuildingValidated(state, faction, i, production.BuildingUpgrades));
        var transportUnits = production.Transport == null ? Enumerable.Empty<UnitState>() : state.Units.Where(u => u.Owner == faction.Id && Unit(u)
            && !state.Cells[u.Cell].Terrain.Sea && state.Cells[u.Cell].Environment == 0 && Coastal(u.Cell)
            && WorldSupportActions.CanBuyTransportValidated(state, faction, u, production.Transport)).OrderBy(u => u.Cell).ThenBy(u => u.Id, StringComparer.Ordinal);
        // Callback-enabled paths retain their original eager evaluation order.
        var installations = queries == null ? BuildInstallations() : null;
        var upgradeCells = queries == null ? upgradeSites.ToArray() : null;
        var transports = queries == null ? transportUnits.ToArray() : null;
        bool Available(string task) => task switch
        {
            "recruit" => production.Groups.Any(g => !g.Naval && g.HighestFirst.Any(id => RecruitAffordable(production.Offers[id]))),
            "naval" => production.Groups.Any(g => g.Naval && g.HighestFirst.Any(id => RecruitAffordable(production.Offers[id]))),
            "fortress" => production.FortressScoring != null && production.Fortresses.Values.Any(o => EligibleOffer(o)
                || supervisedSites.Count > 0 && EligibleAtPrice(o, WorldActions.SupervisedFortPrice(o.Cost))),
            "installation" => production.InstallationScoring != null && (installations != null ? installations.Values.Any(v => v.Length > 0)
                : installationUnits.Any(u => production.Installations.Any(p => WorldSupportActions.CanBuildInstallationValidated(state, faction, u, p.Value)))),
            "upgrade" => upgradeCells != null ? upgradeCells.Length > 0 : upgradeSites.Any(),
            "transport" => transports != null ? transports.Length > 0 : transportUnits.Any(),
            _ => false
        };
        prepareDiagnostic?.Dispose();
        yield return null;
        using var availabilityDiagnostic = RuleMetrics.Measure("ai.production.availability");
        string? task = AiProduction.SelectTask(production.Tasks.Where(t => t.Weight > 0 && Available(t.Id)).ToArray(), random.Next);
        availabilityDiagnostic?.Dispose();
        yield return null;
        var candidateDiagnostic = RuleMetrics.Measure("ai.production.candidates");
        try
        {
            WorldProductionCommand? command = null;
            int sitesSinceYield = 0;

            if (task == "recruit" || task == "naval")
            {
                long draw = random.Next(100);
                if (state.RegionalSupply || AiProduction.AttemptRecruit(faction.Resources.Food, income.Food, upkeep, draw, production.Recruit))
                {
                    var groups = production.Groups.Where(g => g.Naval == (task == "naval")).ToArray();
                    var projections = new Dictionary<int, (WorldState State, string? UnitId, int? Destination)>();
                    var legal = new Dictionary<int, HashSet<string>>();
                    foreach (int cell in owned)
                    {
                        // Yield only private planning progress. Draws and candidate order remain unchanged.
                        if (sitesSinceYield++ % 64 == 0)
                        {
                            candidateDiagnostic?.Dispose();
                            yield return null;
                            candidateDiagnostic = RuleMetrics.Measure("ai.production.candidates");
                        }
                        if (!groups.SelectMany(g => g.HighestFirst).Any(id => RecruitAffordable(production.Offers[id])
                            && WorldActions.CanRecruitValidated(state, faction, cell, production.Offers[id], 0, constructionIndex))) continue;
                        // Stagger threatened cities so repeating a production attempt this round
                        // cannot refill a garrison that has already missed its recruiting window.
                        if (state.RegionalSupply && task == "recruit" && state.Cells[cell].BuildingKind == "city"
                            && !CityRecruitmentWindow(state, cell) && Nearby(cell, 2).Any(Enemy)) continue;
                        if (state.RegionalSupply && !foodBudget.Value.AttemptRecruit(cell,draw,production.Recruit)) continue;
                        WorldState projected = state;
                        string? relocating = null;
                        int? destination = null;
                        if (!WorldUnitLayers.Enabled(state) && At(cell).Length >= state.Limits.UnitsPerCell)
                        {
                            foreach (var unit in At(cell).Where(u => u.Owner == faction.Id && u.RemainingMovement > 0 && u.Morale.Effective != -3
                                && !production.HoldBehaviors.Contains(u.Behavior) && !CampaignAiOrders.IsLocked(state,u)
                                && CampaignAiOrders.Get(state,u.Id)?.Task != "defend"))
                            {
                                var range = WorldActions.MovementRange(state, unit, ai.Movement);
                                int? target = Neighbors(cell).Where(i => At(i).Length < state.Limits.UnitsPerCell && range.ContainsKey(i)
                                    && state.Cells[i].Owner == faction.Id && state.Cells[i].BuildingKind == null).Select(i => (int?)i).FirstOrDefault();
                                if (!target.HasValue) continue;
                                projected = WorldActions.Move(state, state.Revision, unit.Id, target.Value, ai.Movement).State;
                                relocating = unit.Id; destination = target; break;
                            }
                        }
                        var offers = groups.SelectMany(g => g.HighestFirst).Where(id => RecruitAffordable(production.Offers[id], cell, ReferenceEquals(projected, state) ? null : projected)
                            && WorldActions.CanRecruitValidated(projected, faction, cell, production.Offers[id],
                                At(cell).Length - (relocating == null ? 0 : 1), constructionIndex)).ToArray();
                        if (offers.Length == 0) continue;
                        projections[cell] = (projected, relocating, destination);
                        legal[cell] = new HashSet<string>(offers, StringComparer.Ordinal);
                    }
                    var sites = legal.Keys.OrderBy(i => i).Select(cell =>
                    {
                        var occupant = At(cell).FirstOrDefault();
                        return new AiRecruitSite(cell, true, projections[cell].UnitId != null, true, false, false, projections[cell].Destination,
                            AiTactics.Location(Site(state, cell, ai), occupant == null ? null : Facts(state, occupant, ai), ai.Tactics),
                            At(cell).Aggregate(0L, (sum, u) => checked(sum + Strength(u))), Pressure(cell, true), state.Cells[cell].Environment);
                    }).ToArray();
                    var choice = AiProduction.SelectRecruitSite(sites, production.Recruit, random.Next);
                    if (choice != null)
                    {
                        var pool = AiProduction.RecruitPool(groups.Select(g => new AiRecruitOfferGroup(g.Id, true,
                            g.HighestFirst.Select(id => new AiRecruitOfferEntry(id, legal[choice.Cell].Contains(id))).ToArray())).ToArray(), production.Pool, random.Next);
                        string? selected = AiProduction.SelectRecruitOffer(pool, production.Pool, random.Next);
                        if (selected != null) command = new AiRecruitCommand(state.Revision, choice.Cell, selected, RecruitIdentity(state), false,
                            projections[choice.Cell].UnitId, choice.Relocation);
                    }
                }
            }
            else if (task == "installation")
            {
                installations ??= BuildInstallations();
                var stock = new Dictionary<string, long>(StringComparer.Ordinal);
                foreach (var recipe in production.Installations)
                {
                    long best = 0;
                    foreach (var unit in installationUnits.Where(u => installations[u.Id].Contains(recipe.Key)))
                        best = Math.Max(best, AiProduction.AffordableCopies(faction.Resources, WorldSupportActions.Price(unit, recipe.Value.Purchase)) ?? long.MaxValue);
                    stock[recipe.Key] = best;
                }
                var sites = installationUnits.Select(unit => new AiInstallationSite(unit.Cell, installations[unit.Id].Length > 0,
                    Nearby(unit.Cell, production.InstallationRadius).Where(Enemy)
                        .GroupBy(u => u.Combatant.Profile.Category).ToDictionary(g => g.Key, g => g.Count(), StringComparer.Ordinal), installations[unit.Id])).ToArray();
                var choice = AiProduction.SelectInstallation(sites, stock, production.InstallationScoring!, random.Next);
                if (choice != null)
                {
                    var unit = installationUnits.First(u => u.Cell == choice.Cell && installations[u.Id].Contains(choice.RecipeId));
                    command = new AiInstallationCommand(state.Revision, unit.Id, choice.RecipeId);
                }
            }
            else if (task == "fortress")
            {
                bool pureNeighborhood = PlanningScope.CanSnapshotStep(ai, production, turns);
                var stock = production.Fortresses.ToDictionary(p => p.Key,
                    p => EligibleOffer(p.Value) ? AiProduction.AffordableCopies(faction.Resources, p.Value.Cost) ?? long.MaxValue : 0, StringComparer.Ordinal);
                var sites = new List<AiFortressSite>();
                var candidates = state.RegionalSupply
                    ? owned.Concat(state.Units.Where(u => u.Owner == faction.Id).SelectMany(u => Neighbors(u.Cell))).Distinct().OrderBy(i => i)
                    : owned.AsEnumerable();
                foreach (int cell in candidates)
                {
                    if (!DelegatedSite(cell)) continue;
                        // Yield only private planning progress. Draws and candidate order remain unchanged.
                        if (sitesSinceYield++ % 64 == 0)
                        {
                            candidateDiagnostic?.Dispose();
                            yield return null;
                            candidateDiagnostic = RuleMetrics.Measure("ai.production.candidates");
                        }

                    using var fortressDiagnostic = RuleMetrics.Measure("ai.production.fortress");
                    Dictionary<string, long>? localStock = null;
                    if (supervisedSites.Contains(cell) || state.RegionalSupply && SupplyNetwork.For(state,faction.Id).Architect(cell,true))
                        localStock = production.Fortresses.ToDictionary(p => p.Key, p => {
                            var price = WorldActions.RecruitmentCost(state, cell, p.Value, ai.Movement.Extensions);
                            return EligibleAtPrice(p.Value, price) ? AiProduction.AffordableCopies(faction.Resources, price) ?? long.MaxValue : 0;
                        });
                    var allowed = production.Fortresses.Where(p => (localStock?.GetValueOrDefault(p.Key) ?? stock[p.Key]) > 0
                        && state.Theater?.CanSpend(faction.Id,cell,WorldActions.RecruitmentCost(state,cell,p.Value,ai.Movement.Extensions))!=false
                        && WorldActions.CanRecruitValidated(state, faction, cell, p.Value, At(cell).Length, constructionIndex)).Select(p => p.Key).ToArray();
                    bool eligible = !state.Cells[cell].Terrain.Sea && state.Cells[cell].Environment == 0 && state.Cells[cell].BuildingKind == null
                        && state.Cells[cell].InstallationKind == null && At(cell).Length == 0
                        && !Neighbors(cell).Any(i => At(i).Any(u => u.Combatant.Profile.Category == production.FortressCategory));
                    // Admission and legal-recipe callbacks above keep their original
                    // order. The selector never scores or draws for these sites.
                    // Unknown CLR adapters retain all original neighborhood reads.
                    if (pureNeighborhood && (!eligible || allowed.Length == 0))
                    {
                        RuleMetrics.Count("ai.production.fortressSkippedNeighborhoods");
                        sites.Add(new AiFortressSite(cell, false, false, false, 0, 0, 0, Array.Empty<AiFortressNearby>(), allowed));
                        continue;
                    }
                    var nearby = map.Within(cell, production.FortressSupportRadius).Where(i => state.Cells[i].Terrain.Active && state.Cells[i].Owner != null
                        && camps[state.Cells[i].Owner!] == faction.Camp && !state.Cells[i].Terrain.Sea
                        && At(i).Length == 0)
                        .Select(i => new AiFortressNearby(true, state.Cells[i].BuildingKind == null ? null : state.Cells[i].BuildingLevel, state.Cells[i].Terrain.Sea)).ToArray();
                    sites.Add(new AiFortressSite(cell, eligible, Coastal(cell), state.Cells[cell].Terrain.Sea,
                        Nearby(cell, production.FortressEnemyRadius).Count(Enemy),
                        Nearby(cell, production.PressureRadius).Count(u => Enemy(u) && u.Combatant.Profile.Category == ai.Tactics.NavalCategory),
                        map.Within(cell, production.PressureRadius).Count(i => state.Cells[i].Terrain.Active && state.Cells[i].Terrain.Sea
                            && state.Cells[i].Owner != null && camps[state.Cells[i].Owner!] == faction.Camp), nearby, allowed, localStock));
                }
                var choice = AiProduction.SelectFortress(sites, stock, true, production.FortressScoring!, random.Next);
                if (choice != null) command = new AiRecruitCommand(state.Revision, choice.Cell, choice.RecipeId, RecruitIdentity(state), true);
            }
            else if (task == "upgrade")
            {
                upgradeCells ??= upgradeSites.ToArray();
                var choice = AiProduction.SelectUpgrade(upgradeCells.Select(cell => new AiUpgradeSite(cell, state.Cells[cell].BuildingKind,
                    state.Cells[cell].Environment, Pressure(cell, true), Pressure(cell, false), true)).ToArray(), production.Upgrade, random.Next);
                if (choice.HasValue) command = new AiUpgradeCommand(state.Revision, choice.Value);
            }
            else if (task == "transport")
            {
                transports ??= transportUnits.ToArray();
                var choice = AiProduction.SelectTransport(transports.Select(u => new AiTransportSite(u.Cell, true, false, false, true, true, 0,
                    Neighbors(u.Cell).Count(i => state.Cells[i].Terrain.Active && state.Cells[i].Terrain.Sea))).ToArray(), true);
                if (choice.HasValue) command = new AiTransportCommand(state.Revision, transports.First(u => u.Cell == choice.Value).Id);
            }
            yield return new(state.Revision, state.AiRandomState, random.State, task, command);
        }
        finally { candidateDiagnostic?.Dispose(); }
    }

    public static WorldChange ExecuteProduction(WorldState state, AiProductionPlan plan, WorldProductionRules production, WorldAiRules ai)
    {
        WorldActions.Ready(state, plan.ExpectedRevision); production.Validate(); ai.Validate();
        if (state.AiRandomState != plan.InitialRandomState) throw new RuleViolation("ai.production_stale_random", "AI random state changed after planning");
        var command = plan.Command ?? throw new RuleViolation("ai.production_empty", "Production attempt did not select a command");
        if (command.ExpectedRevision != plan.ExpectedRevision) throw new RuleViolation("ai.production_selection", "Command revision does not match its plan");
        WorldChange change;
        switch (command)
        {
            case AiDisbandCommand disband:
                if (EmergencyDisbandCandidate(state, ai, production)?.Id != disband.UnitId)
                    throw new RuleViolation("ai.disband_unavailable", "Emergency disband conditions no longer permit this unit");
                change = WorldDisband.ExecuteAi(state, state.Revision, disband.UnitId, DisbandConfiguration(state, production));
                var uses = change.State.Factions.Single(f => f.Id == state.ActiveFaction).TurnUses
                    .ToDictionary(p => p.Key, p => p.Value, StringComparer.Ordinal);
                uses[EmergencyDisbandUse] = 1;
                change = change with { State = change.State with { Factions = change.State.Factions.Select(f => f.Id == state.ActiveFaction
                    ? f with { TurnUses = uses } : f).ToArray() } };
                break;
            case AiRecruitCommand recruit:
                if (!WorldArmyCapacity.CanAdd(state, state.ActiveFaction)
                    || state.Factions.Single(f => f.Id == state.ActiveFaction).TurnUses.ContainsKey(EmergencyDisbandUse))
                    throw new RuleViolation("recruit.capacity", "AI recruitment would exceed faction army capacity");
                if (!(recruit.Fortress ? production.Fortresses : production.Offers).TryGetValue(recruit.OfferId, out var offer))
                    throw new RuleViolation("ai.production_offer", "Unknown production offer");
                if ((recruit.RelocateUnitId == null) != (recruit.Relocation == null))
                    throw new RuleViolation("ai.production_relocation", "Recruitment relocation must identify unit and destination");
                if (recruit.RelocateUnitId != null && state.Units.SingleOrDefault(u => u.Id == recruit.RelocateUnitId)?.Cell != recruit.Cell)
                    throw new RuleViolation("ai.production_relocation", "Relocation unit is not on the recruitment site");
                change = recruit.RelocateUnitId == null ? WorldActions.Recruit(state, state.Revision, recruit.Cell, recruit.NewUnitId, offer, ai.Movement.Extensions)
                    : WorldActions.RelocateAndRecruit(state, state.Revision, recruit.RelocateUnitId, recruit.Relocation!.Value, recruit.NewUnitId, offer, ai.Movement);
                if (recruit.ReliefRecipient is { } recipient)
                {
                    if (offer.Template?.Profile.Category != "naval" || !state.Cells[recruit.Cell].Terrain.Sea
                        || state.Cells[recruit.Cell].BuildingKind != "port"
                        || !state.Units.Any(u => u.Id == recipient && u.Owner == state.ActiveFaction))
                        throw new RuleViolation("ai.relief_recruit", "Invalid relief ship assignment");
                    change = change with { State = change.State with { Units = change.State.Units.Select(u => u.Id == recruit.NewUnitId
                        ? u with { ReliefRecipient = recipient, ReliefPort = recruit.Cell, ReliefRoute = recruit.ReliefRoute } : u).ToArray() } };
                }
                break;
            case AiInstallationCommand installation:
                if (!production.Installations.TryGetValue(installation.RecipeId, out var build)) throw new RuleViolation("ai.production_offer", "Unknown installation recipe");
                change = WorldSupportActions.BuildInstallation(state, state.Revision, installation.UnitId, build);
                break;
            case AiBuildingCommand building:
                change = WorldConstruction.Build(state, state.Revision, building.UnitId, building.Kind, ai.Movement.Extensions);
                break;
            case AiUpgradeCommand upgrade:
                change = WorldImprovements.UpgradeBuilding(state, state.Revision, upgrade.Cell,
                    production.BuildingUpgrades ?? throw new RuleViolation("ai.production_offer", "No building upgrades configured"));
                break;
            case AiTransportCommand transport:
                change = WorldSupportActions.BuyTransport(state, state.Revision, transport.UnitId,
                    production.Transport ?? throw new RuleViolation("ai.production_offer", "No transport purchase configured"));
                break;
            default: throw new RuleViolation("ai.production_selection", "Unsupported production command");
        }
        var next = change.State with { AiRandomState = plan.FinalRandomState };
        next.Validate();
        return change with { State = next };
    }
}
