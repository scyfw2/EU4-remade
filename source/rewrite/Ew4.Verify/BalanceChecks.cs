using Ew4.Core;

internal static class BalanceChecks
{
    private static void Check(bool value, string label)
    {
        if (!value) throw new InvalidOperationException("Balance: " + label);
    }

    private static Combatant Fighter(string kind, string category, int rolls = 1) => new()
    {
        Health = 100, Profile = new() { Id = $"ew4.unit.fra.{kind}.0", Category = category, MaxHealth = 100,
            Movement = 8, MinimumAttack = 4, MaximumAttack = 6, MaximumRange = 2,
            AttackBands = [new(0, rolls)], DamageMultipliers = new Dictionary<string, float>
                { ["artillery"] = 1, ["infantry"] = 1, ["fort"] = 1 } }
    };

    public static object Run()
    {
        var light = Fighter("light_infantry", "infantry");
        var target = light with { Profile = light.Profile with { MinimumRange = 3, MaximumRange = 3 } };
        var hist = new int[3];
        for (ulong seed = 0; seed < 16384; seed++)
        {
            int value = Ew4Combat.Calculate(light, target, 1, new(seed)).DefenderDamage;
            hist[value - 4]++;
        }
        Check(Math.Abs(hist[0] - 4096) < 100 && Math.Abs(hist[1] - 8192) < 100 && Math.Abs(hist[2] - 4096) < 100,
            "4..6 central and extreme frequencies");
        var seven = light with { Profile = light.Profile with { MinimumAttack = 7, MaximumAttack = 7 } };
        var farGun = Fighter("heavy_artillery", "artillery", 4);
        var forced = new CombatRules { LegacySkills = LegacySkillParameters.FromOverrides(
            new Dictionary<string, Dictionary<string, double>> { [Ew4Combat.Skill(31)] = new() { ["percent"] = 100 } }) };
        int bestOfTriggers = 0, extraDamage = 0;
        for (ulong seed = 0; seed < 256; seed++)
        {
            foreach (var (kind, category, distance, bonus) in new[] {
                ("light_artillery", "artillery", 1, true), ("heavy_artillery", "artillery", 1, true),
                ("heavy_artillery", "artillery", 2, false), ("siege_artillery", "artillery", 1, false),
                ("rocket", "artillery", 1, false), ("coastal_fort", "fort", 1, false),
                ("line_infantry", "infantry", 1, false) })
            {
                var rng = new Ew4Random(seed);
                int Single() => 4 + rng.Next(2) + rng.Next(2);
                int sum = 0;
                for (int die = 0; die < 4; die++)
                {
                    int value = Single();
                    if (bonus && rng.Next(4) == 0)
                    {
                        int second = Single();
                        if (kind == "light_artillery") { bestOfTriggers++; extraDamage += Math.Max(0, second - value); }
                        value = Math.Max(value, second);
                    }
                    sum += value;
                }
                var result = Ew4Combat.Calculate(Fighter(kind, category, 4), target, distance, new(seed));
                Check(result.DefenderDamage == sum && result.RandomState == rng.State, kind + " per-die at " + distance);
            }
            var counter = Ew4Combat.Calculate(seven, farGun, 1, new(seed));
            var ranged = Ew4Combat.Calculate(farGun, target, 2, new(seed));
            Check(counter.Counterattack && counter.AttackerDamage == ranged.DefenderDamage
                && counter.RandomState == ranged.RandomState, "counter uses ordinary roll");
            var fixedGun = farGun with { Profile = farGun.Profile with { MinimumAttack = 6 } };
            var fixedResult = Ew4Combat.Calculate(fixedGun, target, 1, new(seed));
            Check(fixedResult.DefenderDamage == 24 && fixedResult.RandomState == seed, "fixed range consumes no RNG");
            var proc = Ew4Combat.Calculate(farGun with { Skills = [Ew4Combat.Skill(31)] }, target, 1, new(seed), forced);
            var procRng = new Ew4Random(seed); procRng.Next(100);
            Check(proc.OffensiveProc && proc.DefenderDamage == 28 && proc.RandomState == procRng.State, "forced max skips dice");
        }
        var itemSlot = new SkillSlot("item.proc", "item.proc") {
            NativeEffects = [new() { Type = Ew4Combat.Skill(31), Parameters = new Dictionary<string,double> { ["percent"] = 100 } }] };
        Check(Ew4Combat.Calculate(farGun with { SkillSlots = [itemSlot] }, target, 1, new(1)).DefenderDamage == 24,
            "equipment native effect keeps its original maximum");
        var both = new CombatRules { LegacySkills = LegacySkillParameters.FromOverrides(
            new Dictionary<string, Dictionary<string, double>> { [Ew4Combat.Skill(31)] = new() { ["percent"] = 100 },
                [Ew4Combat.Skill(32)] = new() { ["percent"] = 100 } }) };
        Check(Ew4Combat.Calculate(farGun with { Skills = [Ew4Combat.Skill(31)] }, target with { Skills = [Ew4Combat.Skill(32)] },
            1, new(1), both).DefenderDamage == 1, "defensive tactics overrides the increased maximum");
        Check(extraDamage > 0 && bestOfTriggers is > 190 and < 320, "adjacent artillery gains from independent second rolls");
        var lower = light with { Skills = [Ew4Combat.Skill(13)] };
        var bounds = Ew4Combat.AttackBounds(lower);
        Check(bounds.Minimum > 4 && bounds.Maximum >= bounds.Minimum, "lower-bound skill");
        var odd = light with { Profile = light.Profile with { MaximumAttack = 7 } };
        var values = Enumerable.Range(0, 512).Select(seed => Ew4Combat.Calculate(odd, target, 1, new((ulong)seed)).DefenderDamage).ToHashSet();
        Check(values.SetEquals([4, 5, 6, 7]), "odd spans reach both bounds");
        MovementChecks(light);
        BalanceSkillChecks.Run();
        TeachingChecks.Run();
        int regionalSupplyChecks = RegionalSupplyChecks.Run();
        int aiSupplyChecks = AiRegionalFoodChecks.Run();
        return new { regionalSupplyChecks, aiSupplyChecks, rolls = hist.Sum(), damage4 = hist[0], damage5 = hist[1], damage6 = hist[2],
            adjacentTrials = 1024, adjacentRerolls = bestOfTriggers, extraDamage, errors = 0 };
    }

    private static void MovementChecks(Combatant light)
    {
        var basis = WorldChecks.Example();
        var mover = basis.Units[1] with { Cell = 0, RemainingMovement = 8, Combatant = light };
        CellState Cell(string type) => new() { DefenseTerrain = type, Terrain = new() { TerrainCost = type == "forest" ? 5 : 3 } };
        WorldState Lane(params string[] terrain) => basis with { Width = terrain.Length, Height = 1,
            Cells = terrain.Select(Cell).ToArray(), Units = [mover] };
        var rules = new WorldMoveRules { SpendAllMovement = false };
        IReadOnlyDictionary<int, ReachableCell> Range(WorldState world) => WorldActions.Reachable(world, mover.Id, rules);
        foreach (var terrain in new[] { new[] { "land", "land", "forest" }, new[] { "hill", "land", "land" },
            new[] { "forest", "hill", "forest" }, new[] { "land", "hill", "land" } })
        {
            var lane = Lane(new[] { "land" }.Concat(terrain).ToArray());
            Check(Range(lane)[3].Remaining == 0 && Range(lane)[3].Path.SequenceEqual([0,1,2,3]), "three steps, one discount");
            var walked = WorldActions.Move(lane, lane.Revision, mover.Id, 3, rules).State.Units.Single();
            Check(walked.Cell == 3 && walked.RemainingMovement == 0, "commit uses previewed path");
            using (PlanningScope.Begin(new WorldAiRules { Movement = rules }))
                Check(Range(lane)[3].Remaining == 0, "AI planning map");
        }
        var flat = Lane("forest", "land", "land", "land");
        Check(!Range(flat).ContainsKey(3), "origin terrain grants no discount");
        var covered = Lane("land", "forest", "hill", "forest");
        var line = mover with { Combatant = Fighter("line_infantry", "infantry") };
        Check(!Range(covered with { Units = [line] }).ContainsKey(3), "ordinary infantry pays three per step");
        var shortBudget = covered with { Units = [mover with { RemainingMovement = 2 }] };
        var strict = rules with { Search = new() { AllowFirstStepOverdraw = false } };
        Check(WorldActions.MovableUnits(shortBudget, mover.Owner, strict).Contains(mover.Id), "first step legality at two points");
        var river = Cell("forest") with { Terrain = new() { RiverEdges = 8 } };
        WorldState OneStep(CellState cell) => Lane("land", "land") with { Cells = [Cell("land"), cell] };
        Check(Range(OneStep(river))[1].Remaining == 0, "unbridged river uses full budget");
        Check(Range(OneStep(river with { Terrain = river.Terrain with { BridgeEdges = 8 } }))[1].Remaining == 6, "bridge into forest");
        var sea = Cell("sea") with { Terrain = new() { Sea = true } };
        Check(!Range(OneStep(sea)).ContainsKey(1), "sea needs transport");
        Check(Range(OneStep(sea) with { Units = [mover with { Transport = true }] })[1].Remaining == 0, "embarking uses full budget");
        Check(!Range(OneStep(Cell("forest") with { Terrain = new() { Barrier = TerrainBarrier.Mountain } })).ContainsKey(1), "barrier");
        Check(Range(OneStep(Cell("mountain") with { Terrain = new() { MinimumEntryCost = 6 } }))[1].Remaining == 2, "mountain pass");
        Check(Range(OneStep(Cell("plant")))[1].Remaining == 5, "light vegetation");
    }
}
