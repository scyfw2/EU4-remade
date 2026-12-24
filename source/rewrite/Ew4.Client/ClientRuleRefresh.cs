using System.Text.Json;
using Ew4.Core;

namespace Ew4.Client;

public sealed partial class ClientGame
{
    // The second regional academy intake originally shipped with a zero training limit.
    private Ew4.Legacy.LegacyCommanderDefinition? RegionalAcademyDefinition(string id)
    {
        const string prefix = "ew4.commander.";
        if (!id.StartsWith(prefix, StringComparison.Ordinal) || !int.TryParse(id.AsSpan(prefix.Length), out int number)
            || number is < 30037 or > 30046) return null;
        var entry = content.Catalogs.Runtime.Commanders.GetValueOrDefault(number);
        return entry?.Definition.DisplayName.StartsWith("Regional", StringComparison.Ordinal) == true ? entry : null;
    }

    private PlayerAccount RefreshAccountDefinitions(PlayerAccount account)
    {
        account.Validate();
        var definitions = content.Catalogs.Accounts.Rules().Definitions;
        Dictionary<string,int> BaseStars(Commander commander)
        {
            var stars = commander.Stars.ToDictionary(p => p.Key, p => p.Value, StringComparer.Ordinal);
            if (RegionalAcademyDefinition(commander.Id) != null)
                stars["commerce"] = content.Catalogs.Accounts.CommanderCommerce[int.Parse(commander.Id.AsSpan("ew4.commander.".Length))];
            return stars;
        }
        var roster = account.Roster.Select(owned =>
        {
            if (owned.DefinitionId == "ew4.commander.82" && content.Catalogs.Runtime.Commanders.GetValueOrDefault(82) is { } instructor
                && instructor.Definition.DisplayName == "Clausewitz" && owned.Training < instructor.Training)
                owned = owned with { Training = instructor.Training };
            if (RegionalAcademyDefinition(owned.DefinitionId) is { } entry && owned.Training < entry.Training)
                owned = owned with { Training = entry.Training };
            if (account.CommanderBases == null || !account.CommanderBases.TryGetValue(owned.DefinitionId, out var old)
                || !definitions.TryGetValue(owned.DefinitionId, out var current)) return owned;
            var abilities = owned.Learning.Abilities.ToDictionary(p => p.Key, p => p.Value, StringComparer.Ordinal);
            if (abilities.TryGetValue("movement", out int movement)) abilities["movement"] = checked(movement + current.Movement - old.Movement);
            foreach (var (key, value) in BaseStars(current))
            {
                // The original regional snapshots recorded troop stars only. Their launch
                // commerce was three for the two port administrators and zero for the rest.
                int? previous = old.Stars.TryGetValue(key, out int recorded) ? recorded : key == "commerce"
                    ? (current.DisplayName is "RegionalHendrikDoeff" or "RegionalMiguelArriaga" ? 3 : 0) : null;
                abilities[key] = previous.HasValue && abilities.TryGetValue(key, out int learned)
                    ? checked(learned + value - previous.Value) : value;
            }
            var next = owned with { Learning = owned.Learning with { Abilities = abilities } };
            next.Validate(); return next;
        }).ToArray();
        return account with { Roster = roster, CommanderBases = roster.Select(p => p.DefinitionId).Distinct(StringComparer.Ordinal)
            .Where(definitions.ContainsKey).ToDictionary(id => id,
                id => new CommanderAbilityBase(definitions[id].Movement, BaseStars(definitions[id])), StringComparer.Ordinal) };
    }
    // Only the old, unmodified Clausewitz loadout needs a migration. Leave equipment,
    // earned bonuses and existing experience levels alone, including on repeat loads.
    private static GameSession RefreshClausewitz(GameSession state, Ew4.Legacy.LegacyScenarioRules rules)
    {
        string[] prior = [Ew4Combat.Skill(20), Ew4Combat.Skill(23), Ew4Combat.Skill(28)];
        string[] updated = [Ew4Combat.Skill(21), prior[1], Ew4Combat.Skill(NativeSkillComposition.TrainingTeaching)];
        bool Matches(Commander c) => c.DisplayName == "Clausewitz" && c.Skills.SequenceEqual(updated)
            && !c.LegacySkillOverrides.Intersect(updated).Any();
        bool IsInstructor(string id) => rules.Roster.Account.Definitions.TryGetValue(id, out var definition) && Matches(definition);
        var teachers = state.Account.Roster.Where(c => IsInstructor(c.DefinitionId)).Select(c => c.Id)
            .Concat(state.World.Commanders.Where(c => c.DefinitionId != null && IsInstructor(c.DefinitionId)).Select(c => c.Id))
            .Concat(rules.Commanders.Definitions.Values.Where(Matches).Select(c => c.Id))
            .ToHashSet(StringComparer.Ordinal);
        if (teachers.Count == 0) return state;
        var units = state.World.Units.Select(unit =>
        {
            var fighter = unit.Combatant;
            if (unit.CommanderId == null || !teachers.Contains(unit.CommanderId)
                || !fighter.Skills.SequenceEqual(prior) || fighter.Profile.LegacySkillOverrides.Intersect(updated).Any()) return unit;
            var slots = fighter.SkillSlots.Select(slot => slot.InstanceId switch {
                "legacy.0" when slot.Id == prior[0] => slot with { Id = updated[0] },
                "legacy.2" when slot.Id == prior[2] => slot with { Id = updated[2] },
                _ => slot
            }).ToArray();
            return unit with { Combatant = fighter with { Skills = updated, SkillSlots = slots } };
        }).ToArray();
        var commanders = state.World.Commanders.Select(c => teachers.Contains(c.Id)
            ? c with { MaximumTrainingLevel = Math.Max(3, c.MaximumTrainingLevel) } : c).ToArray();
        return state with { World = state.World with { Units = units, Commanders = commanders } };
    }

    // Older battles store a deployed commander's innate skills on the unit itself.
    private static GameSession RefreshInnateSkill(GameSession state, Ew4.Legacy.LegacyScenarioRules rules,
        string definitionId, int skillNumber, bool extraNavalStar = false)
    {
        string skill = Ew4Combat.Skill(skillNumber);
        if (!rules.Roster.Account.Definitions.TryGetValue(definitionId, out var definition)
            || !definition.Skills.Contains(skill) || definition.LegacySkillOverrides.Contains(skill)) return state;

        var commanders = state.Account.Roster.Where(c => c.DefinitionId == definitionId).Select(c => c.Id)
            .Concat(state.World.Commanders.Where(c => c.DefinitionId == definitionId).Select(c => c.Id))
            .Concat(rules.Commanders.Definitions.Values.Where(c => c.DisplayName == definition.DisplayName
                && c.Skills.Contains(skill) && !c.LegacySkillOverrides.Contains(skill)).Select(c => c.Id))
            .ToHashSet(StringComparer.Ordinal);
        var nativeSlot = (definition.SkillSlots.Count == 0
            ? definition.Skills.Select((id, i) => new SkillSlot(id, "legacy." + i))
            : definition.SkillSlots).FirstOrDefault(slot => slot.Id == skill);
        if (nativeSlot == null) return state;

        var units = state.World.Units.ToArray();
        bool changed = false;
        for (int i = 0; i < units.Length; i++)
        {
            var unit = units[i];
            var combatant = unit.Combatant;
            if (unit.CommanderId == null || !commanders.Contains(unit.CommanderId)
                || combatant.Profile.LegacySkillOverrides.Contains(skill) || combatant.Skills.Contains(skill)) continue;
            var slots = combatant.SkillSlots;
            if (slots.Count > 0 && !slots.Any(s => s.Id == skill && s.InstanceId == nativeSlot.InstanceId))
                slots = slots.Append(nativeSlot).ToArray();
            int stars = combatant.Stars;
            if (extraNavalStar && definition.Stars.TryGetValue("naval", out int navalStars) && navalStars == 3)
            {
                // Use the same category weighting as Attach, retaining any learned stars on the unit.
                var previous = definition.Stars.ToDictionary(p => p.Key, p => p.Value, StringComparer.Ordinal);
                previous["naval"]--;
                var profile = combatant.Profile;
                int For(Commander c) => profile.TypeRules?.CommanderStars(c)
                    ?? c.Stars.GetValueOrDefault(profile.CommanderAbility ?? profile.Category);
                stars = checked(stars + For(definition) - For(definition with { Stars = previous }));
            }
            units[i] = unit with { Combatant = combatant with {
                Skills = combatant.Skills.Append(skill).ToArray(), SkillSlots = slots, Stars = stars } };
            changed = true;
        }
        return changed ? state with { World = state.World with { Units = units } } : state;
    }

    private IReadOnlyDictionary<string, UnitProfile> RuleProfiles(WorldState world) => world.Units
        .Select(u => u.Combatant.Profile.Id).Distinct(StringComparer.Ordinal)
        .Where(content.Catalogs.Runtime.Profiles.ContainsKey)
        .ToDictionary(id => id, id => content.Catalogs.Runtime.Profiles[id].Profile, StringComparer.Ordinal);

    // A saved raw template is the reference for deltas. Resolved unit values may
    // also include technology, veterancy, commander effects and scenario bonuses.
    // Never guess this reference for old saves that did not record it.
    private GameSession RefreshSavedProfiles(GameSession state, IReadOnlyDictionary<string, UnitProfile>? previous)
    {
        if (previous == null) return state;
        bool changed = false;
        bool Equal<T>(T a, T b) => JsonSerializer.Serialize(a, Json) == JsonSerializer.Serialize(b, Json);
        UnitProfile Refresh(UnitProfile profile)
        {
            if (!previous.TryGetValue(profile.Id, out var old)
                || !content.Catalogs.Runtime.Profiles.TryGetValue(profile.Id, out var current)) return profile;
            var next = current.Profile;
            if (Equal(old, next)) return profile;
            if (old.Category != next.Category || profile.Category != old.Category)
                throw new RuleViolation("save.unit_category", "兵种物理类别改变，不能直接更新旧战局：" + profile.Id);
            changed = true;
            T Merge<T>(T saved, T before, T after) => Equal(saved, before) ? after : saved;
            var result = profile with {
                MaxHealth = checked(profile.MaxHealth + next.MaxHealth - old.MaxHealth),
                Movement = checked(profile.Movement + next.Movement - old.Movement),
                MinimumAttack = checked(profile.MinimumAttack + next.MinimumAttack - old.MinimumAttack),
                MaximumAttack = checked(profile.MaximumAttack + next.MaximumAttack - old.MaximumAttack),
                MinimumRange = checked(profile.MinimumRange + next.MinimumRange - old.MinimumRange),
                MaximumRange = checked(profile.MaximumRange + next.MaximumRange - old.MaximumRange),
                CommanderAbility = Merge(profile.CommanderAbility, old.CommanderAbility, next.CommanderAbility),
                TypeRules = Merge(profile.TypeRules, old.TypeRules, next.TypeRules),
                DamageMultipliers = Merge(profile.DamageMultipliers, old.DamageMultipliers, next.DamageMultipliers),
                AttackBands = Merge(profile.AttackBands, old.AttackBands, next.AttackBands),
                Traits = Merge(profile.Traits, old.Traits, next.Traits),
                SkillSlots = Merge(profile.SkillSlots, old.SkillSlots, next.SkillSlots),
                LegacySkillOverrides = Merge(profile.LegacySkillOverrides, old.LegacySkillOverrides, next.LegacySkillOverrides),
                KillExperience = checked(profile.KillExperience + next.KillExperience - old.KillExperience),
                IgnitionNumerator = Merge(profile.IgnitionNumerator, old.IgnitionNumerator, next.IgnitionNumerator),
                IgnitionDenominator = Merge(profile.IgnitionDenominator, old.IgnitionDenominator, next.IgnitionDenominator)
            };
            result.Validate(); return result;
        }
        Combatant Rebase(Combatant unit)
        {
            var profile = Refresh(unit.Profile);
            if (ReferenceEquals(profile, unit.Profile)) return unit;
            var next = content.Extensions.Bus.RefreshAttributes(unit with { Profile = profile });
            return next with { Health = unit.Health == 0 ? 0 : Math.Max(1, Math.Min(next.MaximumHealth,
                checked(next.MaximumHealth - (unit.MaximumHealth - unit.Health)))) };
        }
        var units = state.World.Units.Select(unit =>
        {
            var combatant = Rebase(unit.Combatant);
            var basis = unit.CommanderBase;
            if (basis != null)
            {
                var rebased = Rebase(basis.Combatant);
                if (!ReferenceEquals(rebased, basis.Combatant)) basis = basis with { Combatant = rebased };
            }
            if (ReferenceEquals(combatant, unit.Combatant) && ReferenceEquals(basis, unit.CommanderBase)) return unit;
            int oldBudget = unit.ExtensionMovementLimit ?? unit.Combatant.Profile.Movement;
            int newBudget = content.Extensions.Bus.MovementBudget(combatant);
            return unit with { Combatant = combatant, CommanderBase = basis,
                RemainingMovement = CommanderAttachment.RebaseMovement(unit.RemainingMovement, oldBudget, newBudget, false),
                ExtensionMovementLimit = unit.ExtensionMovementLimit == null ? null : newBudget };
        }).ToArray();
        if (!changed) return state;
        var result = state with { World = state.World with { Units = units } };
        result.Validate(); return result;
    }
}
