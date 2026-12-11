using Ew4.Core;

internal static class NavalInitiativeChecks
{
    internal static int Run()
    {
        var basis = WorldChecks.Example();
        var officer = basis.Units[1] with {
            Cell = 0, CommanderId = "admiral", QuietCommandTurns = 2, RemainingMovement = 3, Rations = 80,
            Support = new() { FoodConsumption = 1 }, Combatant = basis.Units[1].Combatant with {
                Profile = basis.Units[1].Combatant.Profile with { Category = "naval", Movement = 3, MinimumRange = 1, MaximumRange = 1 }
            }
        };
        var enemy = basis.Units[0] with { Cell = 5, Combatant = officer.Combatant };
        var world = basis with {
            Width = 10, Height = 2, RegionalSupply = true, Units = [], Cells = Enumerable.Range(0, 20)
                .Select(i => new CellState { Terrain = new() { Sea = true }, BuildingKind = i == 0 ? "port" : null,
                    BuildingLevel = i == 0 ? 1 : 0, Owner = i == 0 ? officer.Owner : null }).ToArray()
        };
        world = world with { Jurisdictions = TerritorialJurisdictions.FromAssignments(world, Enumerable.Repeat(-1, 20).ToArray()) };
        List<AiCandidate<WorldAiCommand>> Sorties(UnitState ship, params UnitState[] others)
        {
            var choices = new List<AiCandidate<WorldAiCommand>> { new(new AiHoldCommand(world.Revision, ship.Id), 45) };
            AiNavalInitiative.AddSortie(world with { Units = others.Prepend(ship).ToArray() }, ship, new(), choices);
            return choices.Where(c => c.Action is not AiHoldCommand).ToList();
        }
        int checks = 0;
        void Check(bool value, string reason) { if (!value) throw new Exception("Naval sortie: " + reason); checks++; }
        Check(Sorties(officer, enemy).Any(c => c.Action is AiStrategicCommand { GoalCell: 5, Destination: > 0 }), "reachable local intercept");
        Check(Sorties(officer).Count == 0, "no patrol without a target");
        Check(Sorties(officer with { QuietCommandTurns = 1 }, enemy).Count == 0, "two quiet turns before sortie");
        Check(Sorties(officer with { Rations = 10 }, enemy).Count == 0, "do not depart with low reserves");
        Check(Sorties(officer with { ReliefRecipient = "transport" }, enemy).Count == 0, "relief takes precedence");
        Check(Sorties(officer, enemy with { Cell = 2 }).Count == 0, "hold a threatened port");
        var transport = basis.Units[1] with { Id = "transport", Cell = 14, Transport = true };
        Check(Sorties(officer, transport, enemy).Any(c => c.Action is AiStrategicCommand { GoalCell: 14 }), "screen an exposed transport");
        var escort = officer with { Id = "escort", CommanderId = null, Cell = 13 };
        Check(!Sorties(officer, transport, enemy, escort).Any(c => c.Action is AiStrategicCommand { GoalCell: 14 }), "do not duplicate an escort");
        world = world with { Cells = world.Cells.Select((c, i) => i % 10 == 3 ? c with { Terrain = new() { Sea = false } } : c).ToArray() };
        Check(Sorties(officer, enemy).Count == 0, "coastlines block sorties even when hexes are close");
        return checks;
    }
}
