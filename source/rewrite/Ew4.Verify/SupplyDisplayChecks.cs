using System.Text.Json;
using Ew4.Core;

internal static class SupplyDisplayChecks
{
    internal static int Run()
    {
        int checks = 0;
        void Check(bool ok, string text)
        {
            if (!ok) throw new InvalidOperationException("Supply display: " + text);
            checks++;
        }
        const string owner = "winner";
        var fixture = WorldChecks.Example();
        WorldState Scene(int width, int target, (int Cell,long Stock)[] depots, long national = 0, int water = 0)
        {
            var cells = Enumerable.Range(0, width).Select(i =>
            {
                bool depot = depots.Any(d => d.Cell == i), port = water > 0 && i == 1;
                return new CellState
                {
                    Owner = owner, Name = depot ? "Depot " + i : port ? "Harbour" : null,
                    BuildingKind = depot ? "city" : port ? "port" : null, BuildingLevel = depot || port ? 1 : 0,
                    StoredFood = depots.FirstOrDefault(d => d.Cell == i).Stock,
                    Terrain = new() { Sea = water > 0 && i >= 1 && i <= water + 1 }
                };
            }).ToArray();
            var army = fixture.Units[1] with { Cell = target, Support = new() { FoodConsumption = 3 }, Rations = 6 };
            var board = fixture with
            {
                Width = width, Height = 1, Round = 2, Cells = cells, Units = [army],
                RegionalSupply = true, FoodRelayRules = true, PersistedSupplyStores = true,
                Factions = fixture.Factions.Select(f => f.Id == owner
                    ? f with { Capital = new(0), Resources = new(0, 0, national) } : f).ToArray()
            };
            int[] districts = cells.Select((c,i) => c.Terrain.Sea ? -1 :
                depots.OrderBy(d => Math.Abs(d.Cell - i)).First().Cell).ToArray();
            return board with { Jurisdictions = TerritorialJurisdictions.FromAssignments(board, districts) };
        }
        WorldState Block(WorldState w, int index) =>
            w with { Units = [w.Units[0], fixture.Units[0] with { Cell = index }] };
        static JsonElement Inspect(WorldState w) => JsonSerializer.SerializeToElement(RegionalFood.View(w, w.Units[0]));
        static string? Status(JsonElement dto) => dto.GetProperty("status").GetString();
        static JsonElement Line(JsonElement dto) => dto.GetProperty("routes").EnumerateArray().Single();
        static int[] Cells(JsonElement line, string key = "path") =>
            line.GetProperty(key).EnumerateArray().Select(i => i.GetInt32()).ToArray();

        var road = Scene(21, 20, [(0, 40), (9, 0), (18, 0)]);
        var normal = Inspect(road);
        Check(Status(normal) == "normal" && Cells(Line(normal)).SequenceEqual([20,19,18])
            && Cells(Line(normal), "depots").SequenceEqual([18]), "a working chain shows only its last leg");
        var cut = Inspect(Block(road, 4));
        Check(Status(cut) == "blocked" && cut.GetProperty("blocker").GetInt32() == 4
            && Cells(Line(cut)).SequenceEqual(Enumerable.Range(0, 21).Reverse())
            && Cells(Line(cut), "depots").SequenceEqual([0,9,18]), "first inter-city break traces only to the funding component");
        var second = Inspect(Block(road, 15));
        Check(Status(second) == "blocked" && Cells(Line(second)).SequenceEqual(Enumerable.Range(9,12).Reverse())
            && Cells(Line(second), "depots").SequenceEqual([9,18]), "a later break starts at the last connected city");
        var last = Inspect(Block(road, 19));
        Check(Status(last) == "blocked" && Cells(Line(last)).SequenceEqual([20,19,18])
            && Line(last).GetProperty("blocker").GetInt32() == 19, "last-mile cut does not expose the entire chain");
        var same = Inspect(Scene(1, 0, [(0, 3)]));
        Check(Line(same).GetProperty("distance").GetInt32() == 0 && Cells(Line(same)).SequenceEqual([0]), "same-cell meal");
        var combined = Inspect(Scene(11, 5, [(0, 1), (10, 2)]));
        Check(Status(combined) == "normal" && combined.GetProperty("routes").EnumerateArray()
            .Select(p => p.GetProperty("amount").GetInt32()).SequenceEqual([1,2]), "two distinct pools share the bill");
        var bypass = Inspect(Block(Scene(11, 5, [(0, 1), (10, 3)]), 3));
        Check(Status(bypass) == "normal" && Line(bypass).GetProperty("source").GetInt32() == 10
            && bypass.GetProperty("blocker").ValueKind == JsonValueKind.Null, "sufficient alternate route suppresses false alarm");
        var shortfall = Inspect(Scene(2, 1, [(0, 2)]));
        Check(Status(shortfall) == "short" && Status(Line(shortfall)) == "short", "working line with insufficient food");
        var rescue = Inspect(Scene(2, 1, [(0, 2)], national:10));
        Check(Status(rescue) == "reserve" && Status(Line(rescue)) == "reserve" && rescue.GetProperty("relief").GetInt64() == 1
            && rescue.GetProperty("available").GetInt64() == 2, "treasury covers only the meal deficit");
        var abroad = Inspect(Scene(12, 11, [(0, 0), (10, 2)], national:10));
        Check(Status(abroad) == "short" && abroad.GetProperty("relief").GetInt64() == 0, "no national relief outside capital network");
        var coast = Scene(14, 12, [(0, 3)], water:9);
        var shore = Inspect(coast);
        Check(Status(shore) == "normal" && Line(shore).GetProperty("coastal").GetBoolean()
            && Cells(Line(shore)).SequenceEqual(Enumerable.Range(1,12).Reverse()), "nine sea and two shore steps");
        var blockade = Inspect(Block(coast, 7));
        Check(Status(blockade) == "blocked" && Line(blockade).GetProperty("coastal").GetBoolean()
            && Line(blockade).GetProperty("blocker").GetInt32() == 7, "sea blockade appears on coastal route");
        Check(Status(Inspect(Scene(14, 12, [(0, 3)], water:10))) == "range", "ten sea steps are out of range");
        Check(Status(Inspect(Scene(14, 13, [(0, 3)], water:9))) == "range", "three shore steps are out of range");
        Check(Status(Inspect(Scene(14, 8, [(0, 3)], water:9))) == "range", "no shipboard feeding along a port-to-shore route");

        WorldState Vessel(int cell, long load = 0, long stock = 200, long national = 0)
        {
            var water = Scene(14, cell, [(0, stock)], national, water:10);
            var army = water.Units[0];
            return water with { Units = [army with { Rations = load, Combatant = army.Combatant with
                { Profile = army.Combatant.Profile with { Category = "naval", Movement = 2, Grade = "0" } } }] };
        }
        var offshore = Vessel(10);
        var loading = Inspect(offshore);
        Check(Status(loading) == "normal" && Cells(Line(loading)).SequenceEqual(Enumerable.Range(1,10).Reverse())
            && Line(loading).GetProperty("amount").GetInt64() == 51 && offshore.Cells[0].StoredFood == 200
            && offshore.Units[0].Rations == 0, "ship preview uses actual five-turn loading and does not spend food");
        Check(Line(Inspect(Vessel(1))).GetProperty("amount").GetInt64() == 123, "docked ship loads in two turns");
        var emergency = Inspect(Vessel(8, stock:0, national:100));
        Check(Status(emergency) == "reserve" && Line(emergency).GetProperty("amount").GetInt64() == 9,
            "emergency-only port covers meal and two days");
        Check(new[] { Vessel(8, load:9, stock:0, national:100), Vessel(11), Vessel(10, load:240), Block(offshore,5) }
            .All(s => Inspect(s).GetProperty("routes").GetArrayLength() == 0),
            "no fictitious loads from relief-only bulk storage, tenth sea cell, full ship or blockade");
        var shoreParty = offshore.Units[0] with { Id = "dock-army", Cell = 0, Rations = 3,
            Combatant = fixture.Units[1].Combatant };
        var scarce = Vessel(8, stock:14);
        var shared = Inspect(scarce with { Units = [scarce.Units[0], shoreParty] });
        Check(Line(shared).GetProperty("amount").GetInt64() == 9,
            "ship loading preview separates army meals and backpack refills from loading");

        var district = Scene(2, 1, [(0, 0)]);
        var ledger = new RegionalFood.Ledger(district, district.Factions.Single(f => f.Id == owner));
        ledger.BeginSettlement();
        ledger.Harvest(0, 28);
        ledger.Take(ledger.Group(0), 3);
        district = ledger.Apply(ledger.CloseSettlement(district, null));
        var data = JsonSerializer.SerializeToElement(RegionalFood.DistrictView(district, owner, 0));
        Check(data.GetProperty("mainland").GetBoolean() && data.GetProperty("local").GetInt64() == 20
            && data.GetProperty("produced").GetInt64() == 28 && data.GetProperty("spent").GetInt64() == 3
            && data.GetProperty("levy").GetInt64() == 5 && data.GetProperty("net").GetInt64() == 20,
            "district selection reports actual production, spending, levy, net balance and capital link");
        return checks;
    }
}
