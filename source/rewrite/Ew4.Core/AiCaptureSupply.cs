using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

internal sealed partial class AiSupplyRoute
{
    internal readonly record struct CaptureForecast(long Priority, decimal Relief)
    {
        internal long StepFood(long adjustment) => adjustment < 0
            ? (long)(adjustment * (1 - Relief)) : adjustment;
    }

    private readonly Dictionary<int,CaptureForecast> captures = new();
    private Dictionary<int,(int Time,int SeaDays)>? approaches;

    // Fixed-point turn time. Sailing and landing cannot share a turn. The search ends
    // at an enemy garrison; its tile can be considered for capture but not walked through.
    private Dictionary<int,(int Time,int SeaDays)> CaptureApproaches()
    {
        var result = new Dictionary<int,(int Time,int SeaDays)> { [unit.Cell] = (0,0) };
        var (cells,actor) = movementContext.Value;
        if (actor.FullBudget <= 0) return result;
        var sailor = Movement.AtOrigin(actor,cells[unit.Cell] with { Sea=true });
        var queue = new SortedSet<(int Time,int Cell)> { (0,unit.Cell) };
        int horizon = (need==0 ? 20 : (int)Math.Min(20m, Math.Max(2m,(decimal)unit.Rations/need))) * Day;
        while (queue.Count > 0)
        {
            var (time,cell) = queue.Min; queue.Remove((time,cell));
            if (time >= horizon || cell != unit.Cell && cells[cell].OccupantCamp is string camp && camp != actor.Camp) continue;
            for (int d=0; d<6; d++)
            {
                int n = map.Neighbor(cell,d);
                if (n < 0 || cells[n].Sea && !cells[cell].Sea) continue;
                var mover = cells[cell].Sea ? sailor : actor;
                var to = cells[n];
                if (!to.Sea && to.OccupantCamp != null) to = to with { OccupantCamp=null };
                int? cost = Movement.EntryCost(cells[cell],to,(d+3)%6,mover,movement.Search);
                if (!Movement.CanEnter(cost,mover.FullBudget,true,movement.Search)) continue;
                int seaDays = result[cell].SeaDays;
                int next;
                if (cells[cell].Sea && !to.Sea)
                {
                    seaDays=(time+Day-1)/Day;
                    next=(seaDays+1)*Day;
                }
                else
                {
                    int step=(int)Math.Clamp((long)cost!.Value*Day/mover.FullBudget,1,Day);
                    next=time+step;
                    if (time%Day+step>Day) next+=Day-time%Day;
                }
                if (next>horizon) continue;
                if (result.TryGetValue(n,out var previous))
                {
                    if (next>=previous.Time) continue;
                    queue.Remove((previous.Time,n));
                }
                result[n]=(next,seaDays); queue.Add((next,n));
            }
        }
        return result;
    }

    // These are planning weights only. Neither combat strength nor the odds of actually
    // holding a captured farm are discounted for recently recruited defenders.
    internal static decimal RetreatWeight(UnitState enemy, int round, bool landing) =>
        landing && enemy.RecruitedRound is int born && round >= born && round-born < 5 ? .5m : 1m;

    private decimal LandingRetreatWeight(UnitState defender,LandingRecord? wave)
    {
        int round=wave!=null && defender.RecruitedRound<=wave.FirstRound && wave.RecentDefenders.Contains(defender.Id)
            ? wave.FirstRound : world.Round;
        return RetreatWeight(defender,round,embarked);
    }

    private decimal NearbyHarvest(int center, int target, decimal reserve)
    {
        // A farm must be physically occupied. Count at most one future harvest from one
        // farm that can be approached from the depot without crossing an occupied screen.
        var q = new Queue<(int Cell,int Steps)>();
        var seen = new HashSet<int> {center};
        var (cells,actor) = movementContext.Value;
        q.Enqueue((center,0));
        long best = 0;
        while (q.TryDequeue(out var next))
        {
            var tile=world.Cells[next.Cell];
            if (tile.BuildingKind=="farmland" && (target==center || next.Cell==target) &&
                reserve >= (target==center ? next.Steps+1 : 1) &&
                tile.Owner is string farmer && WorldDiplomacy.Hostile(world,unit.Owner,farmer,world.DiplomacyNeutralCamps) &&
                world.Jurisdictions!.CellCenters[next.Cell]==center &&
                !WorldUnitLayers.Surface(world).Any(u=>u.Owner!=unit.Owner && u.Combatant.Profile.Category=="fort" &&
                    world.Jurisdictions.CellCenters[u.Cell]==center && map.Distance(u.Cell,next.Cell)<=1))
            {
                long yield=turns?.Income(tile,next.Cell).Food ?? tile.IncomeOverride?.Food ?? 0;
                if (budget.ConsumptionFactor>1) yield/=2;
                best=Math.Max(best,yield);
            }
            if (next.Steps==2 || next.Cell!=center && occupied.Contains(next.Cell)) continue;
            for (int d=0;d<6;d++)
            {
                int n=map.Neighbor(next.Cell,d);
                if (n<0 || cells[n].Sea || seen.Contains(n)) continue;
                var to=cells[n].OccupantCamp==null ? cells[n] : cells[n] with { OccupantCamp=null };
                int? cost=Movement.EntryCost(cells[next.Cell],to,(d+3)%6,actor,movement.Search);
                if (!Movement.CanEnter(cost,actor.FullBudget,true,movement.Search)) continue;
                seen.Add(n);
                q.Enqueue((n,next.Steps+1));
            }
        }
        return best;
    }

    internal CaptureForecast Capture(int cell, bool landingStep=false)
    {
        var site=world.Cells[cell];
        bool economic=TerritorialJurisdictions.IsCenter(site) || site.BuildingKind=="farmland";
        if (site.Terrain.Sea) return default;
        var wave = supportingLandings.FirstOrDefault(m => m.Covers(world.Round,map,cell));
        bool hostile = site.Owner is string owner && WorldDiplomacy.Hostile(world,unit.Owner,owner,world.DiplomacyNeutralCamps);
        if (!hostile && (wave==null || site.Owner!=unit.Owner) ||
            !economic && wave==null && !(embarked && (landingStep || occupied.Contains(cell)))) return default;
        if (captures.TryGetValue(cell,out var saved)) return saved;
        captures[cell]=default;
        int center=world.Jurisdictions!.CellCenters[cell];
        bool depotAccessible=center>=0 && (cell==center || world.Cells[center].Owner==unit.Owner);
        approaches ??= CaptureApproaches();
        if (!approaches.TryGetValue(cell,out var approach)) return default;
        int days=(approach.Time+Day-1)/Day;
        decimal remaining=3;
        if (need>0)
        {
            decimal carried=(decimal)unit.Rations/need-approach.SeaDays;
            remaining=Math.Min(carried,(decimal)RegionalFood.Capacity(unit,need,false)/need) - (days-approach.SeaDays);
            if (remaining<0) return default;
            remaining=Math.Max(remaining,Math.Min(2m,(decimal)budget.Available(cell)/need));
        }

        decimal friendly=unit.Combatant.Health, demand=need, defenders=0, retreat=0;
        foreach (var other in WorldUnitLayers.Surface(world))
        {
            if (other.Id==unit.Id) continue;
            int range=map.Distance(other.Cell,cell);
            if (other.Owner==unit.Owner && RegionalFood.Carries(world,other) &&
                (range<=2 || map.Distance(other.Cell,unit.Cell)<=2 && world.Cells[other.Cell].Terrain.Sea==embarked))
            {
                friendly+=other.Combatant.Health;
                demand+=(decimal)RegionalFood.BaseNeed(other)*budget.ConsumptionFactor;
            }
            else if (range<=2 && WorldDiplomacy.Hostile(world,unit.Owner,other.Owner,world.DiplomacyNeutralCamps))
            {
                decimal strength=(decimal)other.Combatant.Health/(1+range);
                defenders+=strength;
                retreat+=strength*LandingRetreatWeight(other,wave);
            }
        }
        decimal reserve=remaining-(defenders>0 ? 1 : 0);
        long pressure=(long)(65m*retreat/friendly);
        decimal chance=friendly/(friendly+defenders);
        long support = wave!=null && reserve>=1 && chance>=.5m ? (long)(60*chance) : 0;
        if (reserve<0 || !economic || !hostile) return captures[cell]=new(support-(embarked ? pressure : 0),0);
        decimal harvest=need>0 && reserve>=1 && depotAccessible ? NearbyHarvest(center,cell,reserve) : 0;
        decimal captured=cell==center ? site.StoredFood : 0;
        decimal foodDays=need==0 ? 0 : Math.Min(2,(captured+harvest)*chance/demand);
        bool major=site.BuildingKind=="city" && site.BuildingLevel>=3;
        if (foodDays==0 && !(site.BuildingKind=="city" && reserve>=2))
            return captures[cell]=new(support-(embarked ? pressure : 0),0);
        decimal relief=reserve>=2 ? 1 : Math.Clamp((reserve+foodDays)/2,0,1)*chance;
        // A harvest or capture several turns later is a weaker reason to divert now.
        decimal benefit=foodDays*55 + (major && reserve>=2 ? 45m*site.BuildingLevel*chance : 0);
        long priority=(long)(benefit*3/Math.Max(3,days))+support-pressure;
        return captures[cell]=new(priority,relief);
    }

    internal long LandingAdjustment(int cell,long food)
    {
        if (!embarked || world.Cells[cell].Terrain.Sea) return food-ReembarkPenalty(cell);
        var forecast=Capture(cell,landingStep:true);
        return forecast.Priority+forecast.StepFood(food);
    }
}
