using Ew4.Core;

namespace Ew4.Client;

public sealed partial class ClientGame
{
    private sealed record ResourceSource(int Cell,string? Name,string Kind,int Level,long Value,
        long Stored=0,long Local=0,long Delivered=0,long Relief=0,bool Connected=true);

    private object ResourceSources()
    {
        var current = Require();
        var w = current.Session.World;
        var f = w.Factions.Single(p => p.Id == current.Session.PlayerFaction);
        var rules = current.Rules.Turns;
        var net = w.RegionalSupply ? SupplyNetwork.For(w,f.Id) : null;
        var commanders = WorldUnitLayers.Surface(w).Where(u => u.CommanderId != null)
            .GroupBy(u => u.Cell).ToDictionary(g => g.Key,g => g.First());
        var money = new List<ResourceSource>();
        var industry = new List<ResourceSource>();
        var grain = new List<ResourceSource>();
        bool over = WorldArmyCapacity.IsOverLimit(w,f.Id);
        long grossMoney = 0, grossIndustry = 0, grossFood = 0;
        long Adjust(long amount) => over ? amount/2 : amount;
        void Site(int cell, string? name, string kind, int level, Resources income, bool bonus)
        {
            // Apply the country multiplier and over-limit rounding to running
            // totals, so displayed shares add up to FactionIncome exactly.
            long Value(ref long gross,long add,bool scale)
            {
                long Amount(long n) => scale ? EconomyProduction.Scale(new Resources(n,0,0),f.IncomeMultiplier).Money : n;
                long old = Amount(gross);
                gross = checked(gross+add);
                return Adjust(bonus ? checked(old+add) : Amount(gross))-Adjust(old);
            }
            long m = Value(ref grossMoney,income.Money,true), i = Value(ref grossIndustry,income.Industry,true);
            if (m > 0) money.Add(new(cell,name,kind,level,m));
            if (i > 0) industry.Add(new(cell,name,kind,level,i));
            if (net == null)
            {
                long food = Value(ref grossFood,income.Food,false);
                if (food > 0) grain.Add(new(cell,name,kind,level,food,Local:food));
                return;
            }
            var flow = RegionalFood.DistrictTotals(w,f.Id,cell);
            long local = cell < 0 ? f.ReserveFood : w.Cells[cell].Owner == f.Id ? w.Cells[cell].StoredFood : 0;
            if (flow != default || local > 0 || cell >= 0 && kind is "city" or "stable" or "industry" or "port")
                grain.Add(new(cell,name,kind,level,flow.Levy,local,flow.Produced,flow.Spent,flow.Relief,
                    net.Capital >= 0 && (cell < 0 || w.Cells[cell].Owner == f.Id && net.RegionOfStore(cell) == net.Home)));
        }
        for (int cell = 0; cell < w.Cells.Count; cell++)
        {
            var site = w.Cells[cell];
            if (site.Owner != f.Id)
            {
                if (net == null || RegionalFood.DistrictTotals(w,f.Id,cell) == default) continue;
                Site(cell,site.Name,site.BuildingKind ?? "其他",site.BuildingLevel,new(0,0,0),false);
                continue;
            }
            var income = net?.Income(cell,rules) ?? CommandOrders.Income(w,cell,rules.Income(site,cell),
                WorldTurns.SiteIncome(site,cell,rules,commanders.GetValueOrDefault(cell)),rules.Extensions);
            Site(cell,site.Name,site.BuildingKind ?? "其他",site.BuildingLevel,income,false);
        }
        Site(-1,"势力基础","基础",0,f.IncomeBonus,true);
        object Summary(List<ResourceSource> rows,long stock,long? spent = null) =>
            new { stock, income = rows.Sum(r => r.Value), spent, rows };
        return new { w.Round, w.RegionalSupply, current.Session.Revision, resources = new {
            money = Summary(money,f.Resources.Money),
            industry = Summary(industry,f.Resources.Industry),
            food = Summary(grain,f.Resources.Food,net == null ? WorldTurns.FactionUpkeep(w,f.Id) : grain.Sum(r => r.Relief))
        } };
    }
}
