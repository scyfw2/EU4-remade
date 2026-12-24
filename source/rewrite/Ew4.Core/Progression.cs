using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public sealed record ProgressionLevel(string Id, long? ExperienceToNext, int HealingOnEntry = 0);
public sealed record ProgressionState(int Level, long Experience);
public sealed record ProgressionRules
{
    public IReadOnlyList<ProgressionLevel> Levels { get; init; } = Array.Empty<ProgressionLevel>();
    public bool SingleAdvancePerAward { get; init; }
    public bool DiscardExperienceOnReachingCap { get; init; } = true;
    public bool AccumulateAtCap { get; init; }
}
public sealed record ProgressionResult(ProgressionState State, int LevelsGained, long Healing);

public static class Progression
{
    public static ProgressionResult Award(ProgressionState state, long amount, ProgressionRules rules)
    {
        if (rules.Levels.Count == 0 || rules.Levels.Any(l => string.IsNullOrWhiteSpace(l.Id) || l.HealingOnEntry < 0)
            || rules.Levels.Select(l => l.Id).Distinct(StringComparer.Ordinal).Count() != rules.Levels.Count
            || rules.Levels.Take(rules.Levels.Count - 1).Any(l => !l.ExperienceToNext.HasValue || l.ExperienceToNext <= 0)
            || rules.Levels[rules.Levels.Count - 1].ExperienceToNext != null)
            throw new RuleViolation("progression.configuration", "Invalid progression stages");
        if (state.Level < 0 || state.Level >= rules.Levels.Count || state.Experience < 0 || amount < 0)
            throw new RuleViolation("progression.state", "Invalid experience or current stage");
        if (state.Level == rules.Levels.Count - 1 && !rules.AccumulateAtCap)
            return new ProgressionResult(state, 0, 0);
        int level = state.Level;
        long xp = checked(state.Experience + amount), healing = 0;
        while (rules.Levels[level].ExperienceToNext is long cost && xp >= cost)
        {
            xp -= cost;
            level++;
            healing = checked(healing + rules.Levels[level].HealingOnEntry);
            if (level == rules.Levels.Count - 1 && rules.DiscardExperienceOnReachingCap) xp = 0;
            if (rules.SingleAdvancePerAward) break;
        }
        return new ProgressionResult(new ProgressionState(level, xp), level - state.Level, healing);
    }
}

// Only levels actually gained under the instructor count. A unit's starting
// veterancy and the commander's rank and title have independent progress tracks.
internal static class UnitPromotion
{
    private static bool Taught(UnitState unit)
    {
        if (unit.CommanderId == null) return false;
        var fighter = unit.Combatant;
        const int skill = NativeSkillComposition.TrainingTeaching;
        return fighter.TrainedSkill(skill) || fighter.SkillSlots.Any(slot => fighter.Skills.Contains(slot.Id)
            && slot.NativeEffects?.Any(e => e.Type == Ew4Combat.Skill(skill)) == true);
    }

    private static long ExtraHealing(int healing) => healing / 2;

    internal static (long Healing, int Bonus) Preview(UnitState unit, TrainingStage stage) =>
        Taught(unit) ? (stage.HealingOnEntry + ExtraHealing(stage.HealingOnEntry), 1) : (stage.HealingOnEntry, 0);

    internal static UnitState Train(UnitState unit, TrainingStage stage, long experience)
    {
        var (healing, bonus) = Preview(unit, stage);
        return Apply(unit, stage.Id, experience, healing, bonus);
    }

    internal static UnitState Award(UnitState unit, ProgressionRules track, ProgressionResult result)
    {
        if (result.LevelsGained == 0) return unit with { Experience = result.State.Experience };
        int bonus = Taught(unit) ? result.LevelsGained : 0;
        long healing = result.Healing;
        // Round each stage separately, even when a custom track permits several in one award.
        for (int i = 0; i < bonus; i++)
            healing = checked(healing + ExtraHealing(track.Levels[result.State.Level - i].HealingOnEntry));
        return Apply(unit, track.Levels[result.State.Level].Id, result.State.Experience, healing, bonus);
    }

    private static UnitState Apply(UnitState unit, string level, long experience, long healing, int bonus)
    {
        Combatant Improve(Combatant c, int health) => c with {
            Health = health, AttackBonus = checked(c.AttackBonus + bonus), DefenseBonus = checked(c.DefenseBonus + bonus)
        };
        // Equipment refresh and detachment rebuild from this base. Persist the
        // earned points there too, without copying any commander or item effects.
        var basis = unit.CommanderBase;
        if (bonus != 0 && basis != null) basis = basis with { Combatant = Improve(basis.Combatant, basis.Combatant.Health) };
        var fighter = unit.Combatant;
        int health = (int)Math.Min(fighter.MaximumHealth, (long)fighter.Health + healing);
        return unit with { Veterancy = level, Experience = experience, CommanderBase = basis,
            Combatant = Improve(fighter, health) };
    }
}

public static class Ew4Experience
{
    public static long CommanderGain(long amount, bool nobility, IReadOnlyCollection<string> skills,
        int? equipmentPercent = null, bool training = false, LegacySkillParameters? skillParameters = null, Combatant? source = null)
    {
        if (amount < 0 || equipmentPercent < 0) throw new RuleViolation("experience.gain", "Invalid XP gain modifier");
        if (training) return amount;
        if (equipmentPercent.HasValue) return checked(amount * equipmentPercent.Value) / 100;
        var parameters = skillParameters ?? LegacySkillParameters.Default;
        bool Has(int id) => source?.Has(Ew4Combat.Skill(id)) ?? skills.Contains(Ew4Combat.Skill(id));
        float Multiplier(int id) => source == null ? parameters.Multiplier(id)
            : (float)NativeSkillComposition.Value(source, id, "multiplier", parameters.Multiplier(id));
        float factor = nobility ? (Has(19) ? Multiplier(19) : 1f)
            : Has(21) ? Multiplier(21) : Has(20) ? Multiplier(20) : 1f;
        return factor == 1f ? amount : checked((long)((float)amount * factor));
    }
}
