using Ew4.Core;
using Ew4.Persistence;

internal static class TeachingChecks
{
    private static void Check(bool condition, string message)
    {
        if (!condition) throw new InvalidOperationException("Teaching: " + message);
    }

    private static UnitState Teacher(UnitState unit, string id, int cell, int skill) => unit with {
        Id = id, Cell = cell, CommanderId = id + ".general",
        Combatant = unit.Combatant with { Skills = [Ew4Combat.Skill(skill)] }
    };

    private static WorldState Place(WorldState world, params UnitState[] units) => world with {
        Units = units, Commanders = units.Where(u => u.CommanderId != null)
            .Select(u => new CommanderRuntime { Id = u.CommanderId!, Owner = u.Owner }).ToArray()
    };

    public static void Run()
    {
        DistrictForts();
        BattleExperience();
        TrainingTeaching();
        Recruitment();
        DomesticMovement();
        FlagBearer();
        TrainingInheritance();
    }

    private static void TrainingInheritance()
    {
        const int id = NativeSkillComposition.TrainingTeaching;
        string skill = Ew4Combat.Skill(id);
        var defaults = LegacySkillParameters.Default;
        var track = new ProgressionRules { Levels = [new("0", null)] };
        var study = new CommanderLearningState(new(0, 0), new(0, 0), new Dictionary<string, int> { ["movement"] = 2, ["infantry"] = 1 });
        var rules = new AccountCommanderRules {
            Definitions = new Dictionary<string, Commander> {
                ["teacher"] = new() { Id = "teacher", Skills = [skill] },
                ["pupil"] = new() { Id = "pupil", Skills = [Ew4Combat.Skill(3)] }
            },
            Inheritance = new() {
                Rank = track, Title = track, RankPercent = [0], TitlePercent = [0],
                Abilities = [new(skill, "training", defaults.Gain(id), defaults.Maximum(id))]
            }
        };
        foreach (var (before, expected) in new[] { (0, 1), (3, 4), (4, 5), (5, 5), (6, 6) })
        {
            var account = new PlayerAccount { Id = "test", ContentRevision = "test",
                Roster = [new("donor", "teacher", study, 3, []), new("receiver", "pupil", study, before, [])] };
            var inherited = AccountCommanders.Inherit(account, account.Revision, "donor", "receiver", [], rules);
            var receiver = inherited.Roster.Single();
            Check(receiver.Training == expected && account.Roster[1].Training == before, "training transfer and cap " + before);
            Check(receiver.Learning.Abilities.Count == 2 && receiver.Learning.Abilities["movement"] == 2
                && receiver.Learning.Abilities["infantry"] == 1, "training remains distinct from other learned abilities");
            var deployment = new RosterDeploymentRules { Account = rules, RankHealth = new Dictionary<int, int> { [0] = 0 },
                Assignment = new() { TitleHealing = new Dictionary<int, int> { [0] = 0 } } }.Resolve(receiver, "winner");
            Check(deployment.Runtime.MaximumTrainingLevel == expected && deployment.Definition.Skills.Single() == Ew4Combat.Skill(3),
                "deployment uses inherited training and the receiver's own skills");
        }
    }

    private static void BattleExperience()
    {
        var world = WorldChecks.Example();
        string[] types = ["infantry", "cavalry", "artillery", "naval", "fort"];
        var rules = new WorldBattleRules { UnitProgression = new() { Levels = [new("0",43), new("1",null)] },
            LegacyUnitExperienceCostScaling = false, CheckFactionSurvival = false, RecalculateLocalMorale = false };
        foreach (var (kind, index) in types.Select((kind,index) => (kind,index)))
        {
            var teacher = Teacher(world.Units[1], "general", 5, 33 + index);
            UnitState AsType(UnitState u, string category) => u with { Combatant = u.Combatant with { Profile = u.Combatant.Profile with { Category = category } } };
            var defender = world.Units[0] with { Cell = 4 };
            var matching = Place(world, AsType(teacher,kind), defender);
            var hit = new ResolvedBattle(teacher.Id, defender.Id, 0, 40, false, 1);
            var trained = WorldBattle.CommitResolved(matching,hit,rules);
            Check(trained.Notices.Single(n => n.Kind == "battle.experience" && n.Subject == teacher.Id).Value == 44
                && trained.State.Units[0].Veterancy == "1", kind + " instructor promotion");
            Check(trained.Notices.Single(n => n.Kind == "battle.rank_experience" && n.Subject == teacher.Id).Value == 80, "commander track");
            var wrong = Place(world, AsType(teacher,types[(index+1)%5]), defender);
            Check(WorldBattle.CommitResolved(wrong,hit,rules).State.Units[0].Experience == 40, "mismatched specialty");
            var counter = WorldBattle.CommitResolved(matching with { ActiveFaction = defender.Owner },
                new(defender.Id,teacher.Id,29,1,true,1),rules);
            Check(counter.State.Units[0].Experience == 31, "counterattack experience rounds down");
        }
    }

    private static void TrainingTeaching()
    {
        var world = WorldChecks.Example();
        var target = world.Units[0] with { Cell = 4 };
        var instructor = new Commander { Id = "teacher", Skills = [Ew4Combat.Skill(NativeSkillComposition.TrainingTeaching)],
            Items = [new("weapon", Ew4Commander.Effect(11), 6), new("coat", Ew4Commander.Effect(10), 4)] };
        var assignment = new WorldCommanderRules { Definitions = new Dictionary<string, Commander> { [instructor.Id] = instructor } };
        var recruit = world.Units[1] with { Cell = 5, Combatant = world.Units[1].Combatant with { Health = 3 } };
        var ready = world with { Units = [recruit, target],
            Commanders = [new CommanderRuntime { Id = instructor.Id, Owner = recruit.Owner, MaximumTrainingLevel = 3 }] };
        var start = WorldCommanders.Assign(ready, ready.Revision, recruit.Id, instructor.Id, assignment).State;
        var student = start.Units[0];
        var rules = new WorldBattleRules {
            UnitProgression = new() { Levels = [new("0",10), new("1",10,10), new("2",10,20), new("3",null,30)] },
            LegacyUnitExperienceCostScaling = false, CheckFactionSurvival = false, RecalculateLocalMorale = false };
        WorldState Hit(WorldState w, int damage) => WorldBattle.CommitResolved(w,
            new(student.Id, target.Id, 0, damage, false, 1), rules).State;
        static (int Hp, int Attack, int Defense) Stats(UnitState u) =>
            (u.Combatant.Health, u.Combatant.AttackBonus, u.Combatant.DefenseBonus);
        Check(Stats(Hit(start,9).Units[0]) == (3,6,4), "no bonus until promotion");
        var levelOne = Hit(start,10);
        Check(Stats(levelOne.Units[0]) == (18,7,5), "one promotion on top of equipment");
        var ordinary = student with { Combatant = student.Combatant with { Skills = [], SkillSlots = [] } };
        Check(Stats(Hit(start with { Units = [ordinary,target] },10).Units[0]) == (13,6,4), "unmodified ordinary promotion");
        var full = student with { Combatant = student.Combatant with { Health = 99 } };
        Check(Stats(Hit(start with { Units = [full,target] },10).Units[0]) == (100,7,5), "cap health without losing bonuses");
        var counter = WorldBattle.CommitResolved(start with { ActiveFaction = target.Owner },
            new(target.Id,student.Id,10,1,true,1), rules).State;
        Check(Stats(counter.Units[0]) == (17,7,5), "surviving counterattacker promotes after damage");
        var promoted = Hit(start,30);
        var veteran = promoted.Units[0];
        Check(veteran.Veterancy == "3" && Stats(veteran) == (93,9,7), "multiple levels in one award");
        Check(Stats(Hit(promoted,10).Units[0]) == Stats(veteran), "no further award at cap");
        var resolved = CombatContext.Resolve(promoted with { RegionalSupply = true }, veteran, "infantry",
            new() { VeterancyArmor = new Dictionary<string,int> { ["3"] = 6 } });
        Check(resolved is { AttackBonus: 10, DefenseBonus: 7, Armor: 6 }, "stacks with grade attack and armor");

        var loaded = WorldSave.Decode(WorldSave.Encode(promoted),promoted.ContentRevision);
        var refreshed = WorldCommanders.AssignForOwner(loaded, student.Id, instructor.Id, student.Owner, assignment, refreshEquipment:true).State;
        Check(Stats(refreshed.Units[0]) == Stats(veteran), "reload and equipment refresh preserve earned bonuses once");
        var detached = WorldCommanders.Detach(refreshed,refreshed.Revision,student.Id,assignment).State;
        Check(Stats(detached.Units[0]) == (93,3,3), "detaching removes only equipment");
        var reattached = WorldCommanders.Assign(detached,detached.Revision,student.Id,instructor.Id,assignment).State;
        Check(Stats(reattached.Units[0]) == Stats(veteran), "assignment cannot award old levels again");

        var training = new TrainingRules { Stages = [new("0",0), new("1",null,10)] };
        var pending = start with { Units = [student with { Experience = 7 }, target] };
        var trained = WorldImprovements.Train(pending,pending.Revision,student.Id,training).State.Units[0];
        Check(Stats(trained) == (18,7,5) && trained.Experience == 7 && trained.Acted, "paid training preserves XP");
        var item = new Equipment("star", Ew4Commander.Effect(17), 1, Consumable:true);
        var items = new ItemTradingRules { Definitions = new Dictionary<string, ItemTradeDefinition> { [item.Id] = new(item,0,false) } };
        var session = new GameSession { ContentRevision = pending.ContentRevision, PlayerFaction = student.Owner, World = pending,
            Account = new() { Id = "local", ContentRevision = pending.ContentRevision, Inventory = new Dictionary<string,long> { [item.Id] = 1 } } };
        var used = ConsumableItems.Use(session, session.Revision, student.Id, item.Id, items, training).State;
        Check(Stats(used.World.Units[0]) == (18,7,5) && used.World.Units[0].Experience == 0
            && !used.Account.Inventory.ContainsKey(item.Id), "consumable levels once, spends item and resets XP");
    }

    private static void DistrictForts()
    {
        var basis = WorldChecks.Example();
        var teacher = Teacher(basis.Units[1], "teacher", 0, 37);
        var fort = teacher with { Id = "fort", CommanderId = null, Cell = 4,
            Combatant = teacher.Combatant with { Skills = [], DefenseBonus = 3,
                Profile = teacher.Combatant.Profile with { Category = "fort", MinimumAttack = 4, MaximumAttack = 6 } } };
        var cells = basis.Cells.Select((c,i) => c with { Owner = teacher.Owner, BuildingKind = i is 0 or 8 ? "city" : null }).ToArray();
        var scene = Place(basis, teacher, fort) with { RegionalSupply = true, Cells = cells,
            Jurisdictions = new() { CellCenters = [0,0,0,0,0,8,8,8,8] } };
        Combatant Resolve(WorldState w, UnitState u) => CombatContext.Resolve(w, u, "infantry", new());
        var ready = Resolve(scene, fort);
        Check(Ew4Combat.AttackBounds(ready) == (5,6) && ready.DefenseBonus == 4, "district fort teaching");
        var two = scene with { Units = [teacher, Teacher(teacher, "second", 2, 37), fort] };
        Check(Resolve(two, fort).DefenseBonus == 4, "two instructors do not stack");
        Check(Resolve(scene with { Units = [teacher with { Cell = 8 }, fort] }, fort).DefenseBonus == 3, "teacher leaves district");
        Check(Resolve(scene, fort with { Owner = basis.Units[0].Owner }).DefenseBonus == 3, "enemy fort");
        var building = fort with { Combatant = fort.Combatant with { ConstructionTurns = 1 } };
        Check(Resolve(scene, building).DefenseBonus == 3, "unfinished fort");
        var equal = fort with { Combatant = fort.Combatant with { Profile = fort.Combatant.Profile with { MaximumAttack = 4 } } };
        Check(Ew4Combat.AttackBounds(Resolve(scene, equal)) == (4,4), "fixed attack ceiling");
        Check(!CombatContext.ReceivesFortTeaching(scene, teacher), "mobile units excluded");
    }

    private static void Recruitment()
    {
        var world = WorldChecks.Example();
        var first = Teacher(world.Units[1], "a", 3, 38);
        var second = Teacher(world.Units[1], "b", 1, 38);
        var offer = new RecruitmentOffer { Id = "gun", Template = first.Combatant with { Skills=[] }, Cost = new(90,40,2), Building = BuildingRequirement.Any };
        var grants = new Dictionary<string,RecruitmentGrant> { ["gun"] = new() };
        var w = Place(world, first, second) with { Cells = world.Cells.Select(c => c with { Owner = first.Owner }).ToArray(),
            Factions = world.Factions.Select(f => f with { Resources = new(81,36,2), Recruitment = grants }).ToArray() };
        var quote = new Resources(81,36,2);
        Check(WorldActions.RecruitmentCost(w,4,offer) == quote && WorldActions.RecruitmentCost(w,4,offer) == quote, "repeat quote");
        Check(WorldActions.RecruitmentCost(w,8,offer) == offer.Cost, "outside radius");
        var fort = offer with { Template = offer.Template with { Profile = offer.Template.Profile with { Category = "fort" } } };
        Check(WorldActions.RecruitmentCost(w,4,fort) == offer.Cost, "fort excluded");
        Check(WorldActions.RecruitmentCost(w,4,offer with { Cost = new(301,15,0) }) == new Resources(291,13,0), "cap and rounding");
        try { WorldActions.Recruit(w,w.Revision,4,"expensive",offer with { Cost = new(200,40,2) }); throw new Exception("should reject"); }
        catch (RuleViolation error) when (error.Code == "recruit.resources") { }
        var production = new WorldProductionRules { Offers = new Dictionary<string,RecruitmentOffer> { [offer.Id] = offer },
            Groups = [new("infantry",[offer.Id])], Tasks = [new("recruit",1)],
            Recruit = new() { Pressure = [new(0,0)], LowValueSkipChance = 0 } };
        var ai = new WorldAiRules { ExperienceLevels = new Dictionary<string,int> { ["0"] = 0 },
            Tactics = new() { Grades = new Dictionary<string,float> { ["0"] = 1 },
                Buildings = new Dictionary<string,AiBuildingValue> { ["city"] = new(1000,10) } } };
        var aiWorld = w with {
            Cells = w.Cells.Select((c,i) => i == 4 ? c with { BuildingKind="city", BuildingLevel=1 } : c).ToArray(),
            Units = w.Units.Select(u => u with { Combatant = u.Combatant with { Profile = u.Combatant.Profile with { Grade = "0" } } }).ToArray(),
            Factions = w.Factions.Select(f => f with { Resources = new(81,36,1000) }).ToArray()
        };
        var plan = WorldAi.PlanProduction(aiWorld,ai,production,new() { Buildings = [new("city",1,new(0,0,100))] });
        Check(plan.Command is AiRecruitCommand { Cell: 4 }, "AI can afford only the guided price");
        var executed = WorldAi.ExecuteProduction(aiWorld,plan,production,ai);
        Check(executed.State.Factions.Single(f => f.Id == first.Owner).Resources == new Resources(0,0,998), "AI spends the quote");
        var bought = WorldActions.Recruit(w,w.Revision,4,"gun1",offer).State;
        var faction = bought.Factions.Single(f => f.Id == first.Owner);
        Check(faction.Resources == new Resources(0,0,0) && faction.TurnUses.ContainsKey("commerce-teaching/a.general")
            && !faction.TurnUses.ContainsKey("commerce-teaching/b.general"), "one teacher charged after payment");
        bought = WorldSave.Decode(WorldSave.Encode(bought),bought.ContentRevision);
        Check(WorldActions.RecruitmentCost(bought,0,offer) == quote, "second teacher still available after load");
        var funds = bought with { Factions = bought.Factions.Select(f => f with { Resources = new(1000,1000,50) }).ToArray() };
        var twice = WorldActions.Recruit(funds,funds.Revision,0,"gun2",offer).State;
        Check(WorldActions.RecruitmentCost(twice,4,offer) == offer.Cost, "both allowances spent");
        var renewed = WorldTurns.EndTurn(twice with { ActiveFaction = world.Units[0].Owner },twice.Revision,new()).State;
        Check(WorldActions.RecruitmentCost(renewed,4,offer) == quote, "renew at next own turn");
    }

    private static void DomesticMovement()
    {
        var basis = WorldChecks.Example();
        var unit = Teacher(basis.Units[1],"march",0,39);
        unit = unit with { RemainingMovement = 8, Combatant = unit.Combatant with { Profile = unit.Combatant.Profile with { Movement = 8 } } };
        var w = Place(basis,unit) with { Width = 4, Height = 1,
            Cells = Enumerable.Range(0,4).Select(i => new CellState { Owner = unit.Owner }).ToArray() };
        Check(WorldActions.Reachable(w,unit.Id)[3].Path.SequenceEqual([0,1,2,3]), "nine points on domestic land");
        var moved = WorldActions.Move(w,w.Revision,unit.Id,3).State.Units.Single();
        Check(!moved.Acted && moved.RemainingMovement == 0, "move keeps the attack");
        foreach (int cell in new[] { 0,1,2,3 })
            Check(!WorldActions.Reachable(w with { Cells = w.Cells.Select((c,i) => i == cell ? c with { Owner = "loser" } : c).ToArray() },unit.Id)
                .ContainsKey(3), "foreign cell anywhere cancels allowance");
        var twoPaths = w with { Width = 4, Height = 2, Cells = Enumerable.Range(0,8).Select(i => new CellState { Owner = i==1 ? "loser" : unit.Owner }).ToArray() };
        Check(WorldActions.Reachable(twoPaths,unit.Id)[6].Path.All(i => twoPaths.Cells[i].Owner == unit.Owner), "domestic detour");
        var river = w with { Cells = w.Cells.Select((c,i) => i==1 ? c with { Terrain = c.Terrain with { RiverEdges = 8 } } :
            i==2 ? c with { Terrain = c.Terrain with { LandCostCap = 1 } } : c).ToArray() };
        Check(WorldActions.Reachable(river,unit.Id).ContainsKey(2), "river uses original eight, reserve pays next step");
        var ordinary = unit with { Combatant = unit.Combatant with { Skills = [] } };
        Check(!WorldActions.Reachable(Place(w,ordinary),unit.Id).ContainsKey(3), "untrained march");
        var port = w with { Units = [unit with { Transport = true, Combatant = unit.Combatant with { AtSea = true } }],
            Cells = w.Cells.Select(c => c with { Terrain = c.Terrain with { Sea = true } }).ToArray() };
        Check(!WorldActions.Reachable(port,unit.Id).ContainsKey(3), "no sea allowance");
    }

    private static void FlagBearer()
    {
        var world = WorldChecks.Example();
        var officer = Teacher(world.Units[1], "flag1", 4, 0);
        static UnitState Timed(UnitState u, int value) => u with {
            Morale = new(value, 3, value), Combatant = u.Combatant with { Morale = value } };
        static void Expect(UnitState u, int baseline, int duration, int effective, string name) =>
            Check(u.Morale == new MoraleState(baseline, duration, effective) && u.Combatant.Morale == effective, name);
        WorldState Start(params UnitState[] units)
        {
            var before = Place(world, units) with { ActiveFaction = "loser", Round = 2 };
            return WorldTurns.EndTurn(before, before.Revision, new()).State;
        }

        foreach (var (value, expected) in new[] { (-3,-2), (-2,-1), (-1,0), (0,0), (1,1) })
        {
            var after = Start(Timed(officer, value));
            var unit = after.Units[0];
            Expect(unit, value, 2, expected, "flag offsets only negative final morale " + value);
            for (int i = 0; i < 3; i++) unit = CommandOrders.RefreshOrderMorale(after, unit);
            Expect(unit, value, 2, expected, "flag cannot accumulate on refresh");
        }

        var legacy = Place(world, Timed(officer, -3));
        var migrated = CommandOrders.RefreshFlagBearers(legacy);
        Expect(migrated.Units[0], -3, 3, -2, "legacy opening immediately benefits");
        Check(ReferenceEquals(migrated, CommandOrders.RefreshFlagBearers(migrated)), "no second correction when loading again");

        var flag = new Commander { Id = "flag", Skills = [Ew4Combat.Skill(0)] };
        var rules = new WorldCommanderRules { Definitions = new Dictionary<string, Commander> { [flag.Id] = flag } };
        var troop = Timed(world.Units[1], -2);
        var beforeAssignment = world with { Units = [troop, world.Units[0]],
            Commanders = [new CommanderRuntime { Id = flag.Id, Owner = troop.Owner }] };
        var assigned = WorldCommanders.Assign(beforeAssignment, beforeAssignment.Revision, troop.Id, flag.Id, rules).State;
        Expect(assigned.Units[0], -2, 3, -1, "assigning the bearer corrects morale");
        var refreshed = WorldCommanders.AssignForOwner(assigned, troop.Id, flag.Id, troop.Owner, rules, refreshEquipment: true).State;
        Expect(refreshed.Units[0], -2, 3, -1, "equipment refresh cannot add a second point");
        Expect(WorldCommanders.Detach(refreshed, refreshed.Revision, troop.Id, rules).State.Units[0],
            -2, 3, -2, "removing the bearer restores the unmodified penalty");

        var another = Teacher(world.Units[1], "flag2", 5, 0);
        var neighbor = world.Units[1] with { Id = "neighbor", Cell = 3 };
        var next = Start(Timed(officer, -3), Timed(another, -3), Timed(neighbor, -2));
        Expect(next.Units[0], -3, 2, -2, "neighboring flags never stack");
        Expect(next.Units[1], -3, 2, -2, "each flag helps only its own unit");
        Expect(next.Units[2], -2, 2, -2, "no shortened morale or bonus on adjacent troops");
        var loaded = WorldSave.Decode(WorldSave.Encode(next), next.ContentRevision);
        var retained = CommandOrders.RefreshOrderMorale(loaded, loaded.Units[0]);
        Expect(retained, -3, 2, -2, "save and reload do not rally again");
        var later = Start(retained).Units[0];
        Expect(later, -3, 1, -2, "duration decays naturally without a new point each turn");
        Expect(Start(later).Units[0], 0, 0, 0, "natural expiry has no leftover flag bonus");
        Expect(Start(Timed(officer with { CommanderId = null }, -3)).Units[0], -3, 2, -3, "no commander, no flag");
        var leader = officer with { Combatant = officer.Combatant with { Skills = [Ew4Combat.Skill(0), Ew4Combat.Skill(3)] } };
        Expect(Start(Timed(leader, -3)).Units[0], -3, 2, 0, "leadership cannot be boosted through neutral");

        var shortage = world with { Factions = world.Factions.Select(f =>
            f.Id == officer.Owner ? f with { Shortage = 3 } : f).ToArray() };
        Expect(CommandOrders.RefreshOrderMorale(shortage, officer), 0, 0, -1, "global food shortage");
        var hungry = officer with { HungryTurns = 3, HungerPenalty = 3 };
        Expect(CommandOrders.RefreshOrderMorale(world, hungry), 0, 0, -2, "regional hunger");
        var surrounded = officer with { LocalPenalty = 2 };
        Expect(CommandOrders.RefreshOrderMorale(world, surrounded), 0, 0, -1, "encirclement");
        var ordered = surrounded with { HungerPenalty = 1, OrderMorale = [new("shock", "source", -1, null, 1)] };
        Expect(CommandOrders.RefreshOrderMorale(world, ordered), 0, 0, -2, "apply once after all penalties and the morale floor");
        var shock = officer with { OrderMorale = [new("shock", "source", 0, -2, 1)] };
        Expect(CommandOrders.RefreshOrderMorale(world, shock), 0, 0, -1, "order sets negative morale before flag");

        var eventWorld = Place(world, officer) with { Events = [new() { Id = "shock", Rules = [new() {
            Trigger = TriggerKind.Round, Round = world.Round, Effect = EventEffectKind.SetMorale,
            FactionId = officer.Owner, Value = -3 }] }] };
        Expect(WorldEvents.Process(eventWorld, TriggerKind.Round).State.Units[0], -3, 3, -2, "immediate scenario morale");
    }
}
