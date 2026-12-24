using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public static partial class RegionalFood
{
    // Saved with the world, including undo and editor simulation snapshots.
    // Only the latest settlement per faction is kept.
    private const string AccountKey = "balance.food.separate.v1";
    private static string Prefix(string owner) => AccountKey + "/" + owner.Length + "/" + owner + "/";

    private static WorldState WithEmptyAccounts(WorldState w)
    {
        var counters = w.ExtensionState.Where(p => !p.Key.StartsWith(AccountKey,StringComparison.Ordinal))
            .ToDictionary(p => p.Key,p => p.Value,StringComparer.Ordinal);
        counters[AccountKey] = 1;
        return w with { ExtensionState = counters };
    }

    private static WorldState SplitLegacyStocks(WorldState w)
    {
        if (w.ExtensionState.ContainsKey(AccountKey)) return w;
        var transferred = new Dictionary<string,long>(StringComparer.Ordinal);
        var cells = w.Cells.Select(c => {
            if (c.Owner is not string owner || c.StoredFood < 5) return c;
            long amount = c.StoredFood / 5;
            transferred[owner] = checked(transferred.GetValueOrDefault(owner) + amount);
            return c with { StoredFood = c.StoredFood - amount };
        }).ToArray();
        // The old HUD mirrored stocks, not an additional treasury. Leave private
        // port cargo, backpacks, ships and forts untouched; round down at each depot.
        var factions = w.Factions.Select(f => f with {
            FoodMirror = 0, ReserveFood = f.ReserveFood - f.ReserveFood/5,
            Resources = f.Resources with { Food = checked(transferred.GetValueOrDefault(f.Id) + f.ReserveFood/5) }
        }).ToArray();
        return WithEmptyAccounts(w with { Cells = cells, Factions = factions });
    }

    public static (long Produced,long Spent,long Levy,long Net,long Relief) DistrictTotals(WorldState w,string owner,int cell)
    {
        var key = Prefix(owner);
        if (w.ExtensionState.GetValueOrDefault(key+"round") != w.Round) return default;
        long Value(string field) => w.ExtensionState.GetValueOrDefault(key+field+cell);
        long produced = Value("p"), spent = Value("s"), levy = Value("t");
        return (produced,spent,levy,produced-spent-levy,Value("r"));
    }

    public sealed record GrainFlow(long Produced,long Spent,long Levy,long Relief,long Stored);

    public static GrainFlow NationalTotals(WorldState w,FactionState f)
    {
        var prefix=Prefix(f.Id);
        long Get(string field) => w.ExtensionState.GetValueOrDefault(prefix+"round")==w.Round
            ? w.ExtensionState.GetValueOrDefault(prefix+field) : 0;
        var stocked = w.Cells is FrozenWorldCells frozen ? frozen.StockedCells : Enumerable.Range(0, w.Cells.Count);
        long stored = checked(f.ReserveFood + stocked.Where(i=>w.Cells[i].Owner==f.Id).Sum(i=>w.Cells[i].StoredFood));
        return new(Get("produced"),Get("spent"),Get("levy"),Get("relief"),stored);
    }

    internal sealed partial class Ledger
    {
        internal long National { get; private set; }
        private Dictionary<int,long>? opening;
        private Dictionary<int,long>? produced;
        private long relief;

        internal void BeginSettlement()
        {
            opening = stock.Keys.ToDictionary(i => i,DistrictStock);
            produced = new();
        }

        internal void Harvest(int store,long amount)
        {
            Credit(store,amount);
            if (produced != null && amount > 0)
                produced[store] = checked(produced.GetValueOrDefault(store)+amount);
        }

        internal long TakeEmergency(IEnumerable<int> groups,long wanted)
        {
            if (wanted <= 0 || National <= 0 || Net.Capital < 0 || !groups.Contains(Net.Home)) return 0;
            long paid = Math.Min(National,wanted);
            National -= paid;
            relief = checked(relief+paid);
            return paid;
        }

        internal WorldState CloseSettlement(WorldState w,long? cap)
        {
            if (opening == null || produced == null) throw new InvalidOperationException("Settlement was not started");
            string prefix = Prefix(faction.Id);
            var counters = w.ExtensionState.Where(p => !p.Key.StartsWith(prefix,StringComparison.Ordinal))
                .ToDictionary(p => p.Key,p => p.Value,StringComparer.Ordinal);
            counters[prefix+"round"] = w.Round;
            void Put(string field,int cell,long value)
            {
                if (value != 0) counters[prefix+field+cell] = value;
            }
            Put("r",Net.Capital,relief);
            counters[prefix+"relief"] = relief;
            long harvest = 0, usage = 0, collected = 0;
            foreach (int store in stock.Keys.ToArray())
            {
                if (store >= 0 && Net.GuestSite(store)) continue;
                long start = opening.GetValueOrDefault(store), crop = produced.GetValueOrDefault(store);
                long remaining = DistrictStock(store);
                long spent = Math.Max(0,checked(start+crop)-remaining);
                long fresh = Math.Max(0,crop-spent);
                // Keep sub-unit fractions, never charge old stocks or disconnected harvests.
                long fraction = w.ExtensionState.GetValueOrDefault(prefix+"f"+store);
                if (fresh > 0 && Net.Capital >= 0 && Group(store) == Net.Home)
                {
                    long fifths = fresh%5 + fraction;
                    long levy = fresh/5 + fifths/5;
                    fraction = fifths%5;
                    if (cap.HasValue) levy = Math.Min(levy,Math.Max(0,cap.Value-National));
                    stock[store] -= levy;
                    National = checked(National+levy);
                    collected = checked(collected+levy);
                    Put("t",store,levy);
                }
                harvest = checked(harvest+crop);
                usage = checked(usage+spent);
                Put("p",store,crop);
                Put("s",store,spent);
                Put("f",store,fraction);
            }
            counters[prefix+"produced"]=harvest;
            counters[prefix+"spent"]=usage;
            counters[prefix+"levy"]=collected;
            return w with { ExtensionState = counters };
        }
    }
}
