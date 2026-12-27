using Ew4.Core;
using Ew4.Persistence;

internal static class BalanceSkillChecks
{
    private static void Check(bool value, string label)
    {
        if (!value) throw new InvalidOperationException("Balance skills: " + label);
    }

    public static void Run()
    {
        var basis = WorldChecks.Example();
        var a = basis.Units[1] with { Cell = 5 };
        var d = basis.Units[0] with { Cell = 4 };
        Combatant Skills(Combatant u, params int[] ids) => u with { Skills = ids.Select(Ew4Combat.Skill).ToArray() };
        WorldState Battlefield(UnitState source, UnitState target, CellState site) => basis with {
            Units = [source, target], Cells = basis.Cells.Select((c,i) => i == target.Cell ? site : c).ToArray() };
        var battle = new WorldBattleRules { CheckFactionSurvival = false, RecalculateLocalMorale = false };
        WorldChange Hit(WorldState w, ulong seed, int damage = 3, WorldBattleRules? rules = null) =>
            WorldBattle.CommitResolved(w, new(a.Id, d.Id, 0, damage, false, seed), rules ?? battle);

        var river = new MovementCell { RiverEdges = 8 };
        var flat = new MovementCell();
        var lane = new HexMap(4, 1);
        var riverWorld = basis with { Width = 4, Height = 1, Units = [a with { Cell = 0, RemainingMovement = 7,
            Combatant = Skills(a.Combatant, 1) with { Profile = a.Combatant.Profile with { Movement = 7 } } }],
            Cells = new[] { flat, river, flat, river }.Select(t => new CellState { Terrain = t }).ToArray() };
        var moveRules = new WorldMoveRules { SpendAllMovement = false };
        var range = WorldActions.Reachable(riverWorld, a.Id, moveRules);
        Check(range[1].Remaining == 3 && range[2].Remaining == 0 && !range.ContainsKey(3), "odd-budget river then flat");
        var doubleRiver = riverWorld with { Cells = new[] { flat, river, river, flat }.Select(t => new CellState { Terrain = t }).ToArray() };
        Check(!WorldActions.Reachable(doubleRiver, a.Id, moveRules).ContainsKey(2), "only first river gets the allowance");
        var bridge = river with { BridgeEdges = 8 };
        var bridgeFirst = riverWorld with { Cells = new[] { flat, bridge, river, flat }.Select(t => new CellState { Terrain = t }).ToArray() };
        Check(WorldActions.Reachable(bridgeFirst, a.Id, moveRules)[2].Remaining == 0, "bridge preserves river allowance");
        var horse = Ew4Commander.Attach(a.Combatant, new Commander { Items = [new("horse", Ew4Commander.Effect(0), 1)] });
        var horseWorld = riverWorld with { Units = [a with { Cell = 0, RemainingMovement = 6, Combatant = horse }] };
        Check(horse.Geography && WorldActions.Reachable(horseWorld, a.Id, moveRules)[1].Remaining == 0, "horse keeps its old river cost");
        var seaWorld = riverWorld with { Cells = Enumerable.Repeat(new CellState { Terrain = new() { Sea = true } }, lane.Count).ToArray() };
        bool ReachesThirdSea(Combatant u) => WorldActions.Reachable(seaWorld with { Units = [a with { Cell = 0, RemainingMovement = 6,
            Transport = true, Combatant = u with { AtSea = true } }] }, a.Id, moveRules).ContainsKey(3);
        Check(ReachesThirdSea(Skills(a.Combatant,26)) && !ReachesThirdSea(a.Combatant), "transport cap");

        foreach (var (kind, skill, percent, category) in new[] { ("trench",27,20,"infantry"), ("fence",28,25,"cavalry"), ("bunker",25,30,"artillery") })
        {
            var cell = basis.Cells[d.Cell] with { InstallationKind = kind };
            var context = new CombatContextRules { InstallationDefense = new Dictionary<string,IReadOnlyDictionary<string,int>> {
                [kind] = new Dictionary<string,int> { [category] = percent } } };
            foreach (bool attack in new[] { false,true }) foreach (bool defend in new[] { false,true })
            {
                var src = attack ? a with { Combatant = Skills(a.Combatant,skill) } : a;
                var dst = defend ? d with { Combatant = Skills(d.Combatant,skill) } : d;
                var resolved = CombatContext.Resolve(Battlefield(src,dst,cell), dst, category, context, opponent:src.Combatant);
                double expected = percent / 100d * (1 + (defend ? .3 : 0) - (attack ? .3 : 0));
                Check(Math.Abs(resolved.Evasion-expected) < 1e-6, kind + " defense adjustment");
            }
            var expert = a with { Combatant = Skills(a.Combatant,skill) };
            var close = Battlefield(expert,d,cell);
            var far = Battlefield(expert with { Cell = 2 },d with { Cell = 6 },cell);
            for (ulong seed = 0; seed < 80; seed++)
            {
                var expected = new Ew4Random(seed).Next(100) < 20;
                Check((Hit(close,seed).State.Cells[d.Cell].InstallationKind == null) == expected, kind + " one 20% demolition roll");
                Check(Hit(far,seed).State.Cells[6].InstallationKind == kind, "ranged demolition");
                Check((Hit(close,seed,100).State.Cells[d.Cell].InstallationKind == null) == (new Ew4Random(seed).Next(100) < 35), "lethal demolition");
            }
        }

        var city = basis.Cells[d.Cell] with { BuildingKind = "city", BuildingLevel = 1 };
        var cavalry = a with { Combatant = Skills(a.Combatant,29) with { Profile = a.Combatant.Profile with { Category = "cavalry" } } };
        var siege = Battlefield(cavalry,d,city);
        var firefighter = d with { Combatant = Skills(d.Combatant,2) with { FireImmune = true } };
        var artillery = a with { Combatant = a.Combatant with { Profile = a.Combatant.Profile with { IgnitionNumerator = 1 } } };
        var truck = Ew4Commander.Attach(d.Combatant, new Commander { Items = [new("engine", Ew4Commander.Effect(16), 1)] });
        var fireRules = battle with { BuildingFireWeights = [35] };
        for (ulong seed = 0; seed < 300; seed++)
        {
            var rng = new Ew4Random(seed);
            var result = Hit(siege,seed).State;
            Check(result.Cells[4].BesiegedOwner == d.Owner && result.Units.Single(u => u.Id == d.Id).Morale.Baseline
                == (rng.Next(100) < 25 ? -1 : 0) && result.RandomState == rng.State, "siege and cavalry share one roll");
            rng = new(seed);
            bool inspired = rng.Next(100) < 35 && rng.Next(100) < 25;
            var safe = Hit(Battlefield(artillery,firefighter,city), seed, rules: fireRules).State;
            Check(safe.Cells[4].Environment == 0 && safe.Units.Single(u => u.Id == d.Id).Morale.Baseline == (inspired ? 1 : 0)
                && safe.RandomState == rng.State, "fire must actually be prevented");
            var equipment = Hit(Battlefield(artillery,d with { Combatant = truck },city), seed, rules: fireRules).State;
            Check(equipment.RandomState == seed && equipment.Cells[4].Environment == 0 && equipment.Units[1].Morale.Baseline == 0, "fire engine keeps old immunity");
            var endInput = new SiteEndInput { Environment = 1, Units = [new() { Id = d.Id, Health = 70, MaximumHealth = 100, Firefighter = true }] };
            var end = TurnSettlement.EndSite(endInput,new(seed));
            Check(end.Environment == 0 && end.Units[0].Health == 70 && end.Units[0].FireMorale == (new Ew4Random(seed).Next(100)<25), "extinguish before damage");
            Check(!TurnSettlement.EndSite(endInput with { Environment = 2 },new(seed)).Units[0].FireMorale, "partial firefighting");
        }
        var siegeTurn = Hit(siege,0,40).State;
        var turns = new WorldTurnRules { Buildings = [new("city",1,new(0,0,0), Healing:9)], VeterancyHealing = new Dictionary<string,int> { ["0"] = 2 } };
        var rested = WorldTurns.EndTurn(siegeTurn with { ActiveFaction = d.Owner }, siegeTurn.Revision, turns).State;
        Check(rested.Units.Single(u => u.Id == d.Id).Combatant.Health == 66 && rested.Cells[4].BesiegedOwner == null, "only city healing halved once");
        var notResting = siegeTurn with { ActiveFaction = d.Owner, Units = siegeTurn.Units.Select(u => u with { Acted = true }).ToArray() };
        Check(WorldTurns.EndTurn(notResting, notResting.Revision, turns).State.Cells[4].BesiegedOwner == d.Owner, "unspent siege persists");

        Check(WorldTurns.RecoveringUnits(siegeTurn, turns).SetEquals([d.Id])
            && WorldTurns.RecoveringUnits(notResting, turns).Count == 0, "preview respects resting and excludes full health");
        var wounded = notResting.Units.Single(u => u.Id == d.Id);
        var medic = a with { Owner = d.Owner, CommanderId = "medic", Support = new() { AdjacentHealing = 3 } };
        bool Recovers(UnitState patient, UnitState companion) =>
            WorldTurns.RecoveringUnits(notResting with { Units = [patient, companion] }, turns).Contains(patient.Id);
        Check(Recovers(wounded, medic) && !Recovers(wounded, medic with { Cell = 0 })
            && !Recovers(wounded, medic with { Owner = a.Owner }), "adjacent allied recovery follows healer");
        Check(Recovers(wounded with { ForceRecovery = true }, a) && Recovers(wounded with {
            CommanderId = "titled", Support = new() { TitleHealing = 1 } }, a), "forced rest and title recovery after action");
        Check(!Recovers(wounded with { Acted = false, Combatant = wounded.Combatant with { ConstructionTurns = 1 } }, a),
            "construction blocks normal rest");

        var resting = wounded with { Acted = false };
        Check(!WorldTurns.RecoveringUnits(siegeTurn, new() { Buildings = [new("city",1,new(0,0,0), Healing:1)] }).Contains(d.Id),
            "siege can round a one-point heal down to zero");
        var fieldHospital = resting with { Cell = 6, CommanderId = "doctor", Support = new() { FieldHealing = 3 } };
        bool FieldRecovery(UnitState patient) => WorldTurns.RecoveringUnits(basis with { Units = [patient] }, new()).Contains(patient.Id);
        Check(FieldRecovery(fieldHospital) && !FieldRecovery(fieldHospital with { Acted = true })
            && !FieldRecovery(resting with { Cell = 6 }), "field hospital requires rest and a positive healing source");

        var engineer = a with { CommanderId = "engineer", Combatant = Skills(a.Combatant,30,22), Support = new() { FoodConsumption = 20 } };
        var camp = basis with { Units = [engineer, d], Commanders = [new() { Id = "engineer", Owner = a.Owner }],
            Factions = basis.Factions.Select(f => f with { Resources = new(160,64,0), Recruitment = new Dictionary<string,RecruitmentGrant> { ["fort"] = new() } }).ToArray() };
        var offer = new RecruitmentOffer { Id = "fort", Cost = new(200,80,0), Building = BuildingRequirement.Forbidden,
            ConstructionTurns = 1, Support = new() { FoodConsumption = 10 }, Template = a.Combatant with { Profile = a.Combatant.Profile with { Category = "fort", MaxHealth = 220 } } };
        Check(WorldActions.RecruitmentCost(camp,8,offer) == new Resources(160,64,0) && WorldActions.RecruitmentCost(camp,6,offer) == offer.Cost, "site quote");
        var built = WorldActions.Recruit(camp,camp.Revision,8,"fort",offer).State;
        Check(built.Units.Last().SupervisedFort && built.Factions.Single(f => f.Id == a.Owner).Resources.Money == 0, "discounted payment and supervised state");
        built = WorldSave.Decode(WorldSave.Encode(built),built.ContentRevision);
        built = built with { ActiveFaction = d.Owner, Round = 2, Factions = built.Factions.Select(f => f with { Resources = new(0,0,0) }).ToArray(),
            Units = built.Units.Select(u => u.Id == "fort" ? u with { Combatant = u.Combatant with { Health = 100 } } : u).ToArray() };
        var start = WorldTurns.EndTurn(built,built.Revision,new()).State;
        var fort = start.Units.Single(u => u.Id == "fort");
        Check(fort.SuppliedAtTurnStart && fort.Morale.Effective == 0 && fort.Combatant.ConstructionTurns == 0
            && WorldTurns.FactionUpkeep(start,a.Owner) == 10, "supply snapshot, completion and personal upkeep");
        var outside = start with { Units = start.Units.Select(u => u.Id == engineer.Id ? u with { Cell = 6 } : u).ToArray() };
        Check(WorldDeaths.RefreshMorale(outside,[]).Units.Single(u => u.Id == "fort").Morale.Effective == 0, "morale exemption follows recipient");
        Check(WorldTurns.RecoveringUnits(start, new()).Contains("fort")
            && !WorldTurns.RecoveringUnits(outside, new()).Contains("fort"), "recovery preview follows supply and supervision");
        var outsideEnd = WorldTurns.EndTurn(outside,outside.Revision,new()).State;
        Check(outsideEnd.Units.Single(u => u.Id == "fort").Combatant.Health == 100, "end position controls recovery");
        var insideEnd = WorldTurns.EndTurn(start,start.Revision,new()).State;
        Check(insideEnd.Units.Single(u => u.Id == "fort").Combatant.Health == 106, "supervised fort recovers through shortage");
        var expired = WorldTurns.EndTurn(outsideEnd,outsideEnd.Revision,new()).State.Units.Single(u => u.Id == "fort");
        Check(!expired.SuppliedAtTurnStart && expired.Morale.Effective < 0, "next start renews coverage");
    }
}
