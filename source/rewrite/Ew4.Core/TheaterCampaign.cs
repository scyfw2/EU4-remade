using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public sealed record TheaterSector(string Key, string Name, int Center);
public sealed record TheaterGoal(string Name, int Tile, bool Defend);
public sealed record TheaterCorps(string Name, int Sector, string Kind, int[] Tiles, string Target = "");
public sealed record TheaterNation(string Tag, string Name, string Briefing, string Mission, int Focus,
    int Home, TheaterGoal[] Objectives, TheaterCorps[] Corps);
public sealed record TheaterMap(int Map, int Width, int Height, TheaterSector[] Sectors,
    Dictionary<int, string> Names, TheaterNation[] Nations);
public sealed record TheaterFormation(int Sector, int Serial, string Corps, int Commander = -1);
public sealed record TheaterDecision(int Round, int[] Front, string Doctrine, int[][] Orders,
    int[][]? UnitOrders = null, int[][]? Budgets = null);
public sealed record TheaterHonor(string Title, int Country, int Round, int Commander);
public sealed record TheaterEvent(int Round, int A, int B, string Reason, int Money, int Industry, int Food);
public sealed record TheaterCampaign(TheaterMap Map, string[] Factions, int PlayerSeat, bool Global,
    Dictionary<string, TheaterFormation> Formations, int NextSerial, int LastObjectiveRound,
    int HoldRounds = 0, bool LaurelAwarded = false)
{
    public bool AwardSettled { get; init; }
    public bool Continuing { get; init; }
    public int[][] Spending { get; init; } = Array.Empty<int[]>();
    public int[][] PendingFacts { get; init; } = Array.Empty<int[]>();
    public int[][] Merits { get; init; } = Array.Empty<int[]>();
    public TheaterHonor[] Honors { get; init; } = Array.Empty<TheaterHonor>();
    public byte[] Memory { get; init; } = Array.Empty<byte>();
    public Dictionary<string, TheaterDecision> Decisions { get; init; } = new(StringComparer.Ordinal);
    public TheaterEvent[] Events { get; init; } = Array.Empty<TheaterEvent>();
    public int[][] Relations { get; init; } = Array.Empty<int[]>();
    public static TheaterCampaign Open(TheaterMap map, WorldState world, string player, bool global,
        IReadOnlyDictionary<int, int> commanders)
    {
        if (map.Map != 3205 || map.Width != world.Width || map.Height != world.Height ||
            map.Sectors.Length != 19 || map.Nations.Length != world.Factions.Count)
            throw new RuleViolation("theater.map", "战区定义与当前棋盘不一致");
        var factions = map.Nations.Select(n => world.Factions.Single(f => f.Id.EndsWith("." + n.Tag, StringComparison.Ordinal)).Id).ToArray();
        var seat = Array.IndexOf(factions, player);
        if (seat < 0) throw new RuleViolation("theater.country", "缺少本国的战区开局");
        var units = world.Units.ToDictionary(u => u.Cell);
        var formations = new Dictionary<string, TheaterFormation>(StringComparer.Ordinal);
        int serial = 1;
        for (int i = 0; i < factions.Length; i++)
            foreach (var corps in map.Nations[i].Corps)
                foreach (var cell in corps.Tiles)
                {
                    if (!units.TryGetValue(cell, out var u) || u.Owner != factions[i] ||
                        (uint)corps.Sector >= map.Sectors.Length || !formations.TryAdd(u.Id, new(corps.Sector, serial++, corps.Name, commanders[cell])))
                        throw new RuleViolation("theater.formation", "开局编组与部队部署不一致");
                }
        if (formations.Count != units.Count) throw new RuleViolation("theater.formation", "存在未编入战区的开局部队");
        return new(map, factions, seat, global, formations, serial, world.Round);
    }

    public HashSet<string> Passage(WorldState world,string mover)
    {
        int seat=Array.IndexOf(Factions,mover);
        var allowed=new HashSet<string>(StringComparer.Ordinal){mover};
        foreach(var p in Relations.Where(p=>p[0]==seat || p[1]==seat))
        {
            var other=Factions[p[0]==seat?p[1]:p[0]];
            var relation=WorldDiplomacy.Relation(world,mover,other,[]);
            if(relation!="neutral" || p[2]==2) allowed.Add(other);
        }
        return allowed;
    }

    public bool CanSpend(string faction,int tile,Resources cost)
    {
        if (!Decisions.TryGetValue(faction,out var decision) || decision.Budgets == null) return true;
        int sector=SectorAt(tile);
        var wallet=decision.Budgets.FirstOrDefault(a=>a[0]==sector);
        return cost.Money <= (wallet?[1]??0) && cost.Industry <= (wallet?[2]??0);
    }

    public static WorldState Buy(WorldState world,string faction,int tile,Resources cost)
    {
        if(world.Theater is not {} t || cost.Money==0 && cost.Industry==0 ||
            !t.Decisions.TryGetValue(faction,out var decision) || decision.Budgets==null) return world;
        if(!t.CanSpend(faction,tile,cost)) throw new RuleViolation("theater.funds","该战区的金钱或工业预算不足");
        int seat=Array.IndexOf(t.Factions,faction), sector=t.SectorAt(tile);
        int money=checked((int)cost.Money),industry=checked((int)cost.Industry);
        var wallets=decision.Budgets.Select(b=>b[0]==sector ? new[]{sector,b[1]-money,b[2]-industry} : b).ToArray();
        var decisions=new Dictionary<string,TheaterDecision>(t.Decisions,StringComparer.Ordinal){[faction]=decision with {Budgets=wallets}};
        return world with {Theater=t with {Decisions=decisions,Spending=t.Spending.Append(new[]{seat,sector,money,industry}).ToArray()}};
    }

    public bool Delegated(UnitState unit) => unit.Owner == Factions[PlayerSeat] &&
        Formations.TryGetValue(unit.Id, out var formation) && formation.Sector != Map.Nations[PlayerSeat].Home;

    public int[]? Order(WorldState world, UnitState unit)
    {
        if (!Decisions.TryGetValue(unit.Owner, out var plan) || plan.Round != world.Round ||
            !Formations.TryGetValue(unit.Id, out var formation)) return null;
        var order = plan.UnitOrders?.FirstOrDefault(o => o[0] == formation.Serial);
        if(order!=null && (uint)order[2]<world.Cells.Count) return order;
        return plan.Front.Length>=2 && (uint)plan.Front[1]<world.Cells.Count
            ? new[]{formation.Serial,plan.Front[0],plan.Front[1]} : null;
    }

    public static WorldChange Record(WorldState before, WorldChange change)
    {
        if (before.Theater is not {} t || change.State.Theater == null) return change;
        var after = change.State;
        var facts = new List<int[]>();
        int Seat(string id) => Array.IndexOf(t.Factions,id);
        int Distance(int a,int b) => new HexMap(before.Width,before.Height).Distance(a,b);
        bool Hostile(string a,string b) => WorldDiplomacy.Relation(before,a,b,[]) == "hostile";
        bool Capital(int cell) => before.Factions.Any(f=>f.Capital?.Cell==cell);
        bool Objective(int cell) => t.Map.Nations[t.PlayerSeat].Objectives.Any(g=>g.Tile==cell);
        void Add(UnitState u,int kind,int tile,int points,string opponent,int other=0)
        {
            if (!t.Formations.TryGetValue(u.Id,out var form)) return;
            facts.Add(new[]{before.Round,Seat(u.Owner),u.CommanderId==null?-1:form.Commander,form.Serial,kind,tile,Seat(opponent),points,other});
        }
        foreach(var n in change.Notices.Where(n=>n.Kind=="theater.kill"))
        {
            var killer=before.Units.FirstOrDefault(u=>u.Id==n.Subject);
            var victim=before.Units.FirstOrDefault(u=>u.Id==n.Target);
            if(killer==null || victim==null || !Hostile(killer.Owner,victim.Owner)) continue;
            var grade=int.Parse(victim.Combatant.Profile.Id.Split('.').Last());
            if(victim.CommanderId!=null || grade>=2 || victim.Combatant.MaximumHealth>=140)
                Add(killer,4,victim.Cell,victim.CommanderId!=null?16:10,victim.Owner,t.Formations[victim.Id].Serial);
            int? city=Enumerable.Range(0,before.Cells.Count).Where(i=>before.Cells[i].Owner==killer.Owner &&
                before.Cells[i].BuildingKind=="city" && (Capital(i)||Objective(i)||before.Cells[i].BuildingLevel>=2) &&
                Distance(i,victim.Cell)<=2).OrderBy(i=>Distance(i,victim.Cell)).Select(i=>(int?)i).FirstOrDefault();
            if(city.HasValue) Add(killer,1,city.Value,15,victim.Owner);
        }
        foreach(var movement in change.Movements)
        {
            var u=after.Units.FirstOrDefault(u=>u.Id==movement.Unit);
            if(u==null || movement.Path.Count<2) continue;
            int cell=u.Cell; var place=before.Cells[cell];
            if(place.Owner is string former && Hostile(u.Owner,former) && after.Cells[cell].Owner==u.Owner &&
               place.BuildingKind!=null && (Capital(cell)||Objective(cell)||place.BuildingKind=="city"&&place.BuildingLevel>=2))
                Add(u,0,cell,Capital(cell)?22:Objective(cell)?18:12,former);
            if ((u.CommanderId==null && int.Parse(u.Veterancy)<2) || (long)u.Combatant.Health*100>40L*u.Combatant.MaximumHealth ||
                after.Cells[cell].Owner is not {} owner || WorldDiplomacy.Relation(after,u.Owner,owner,[])!="allied" ||
                (after.Cells[cell].BuildingKind==null && after.Cells[cell].InstallationKind==null)) continue;
            var enemies=before.Units.Where(e=>Hostile(u.Owner,e.Owner)).ToArray();
            IEnumerable<UnitState> Threats(int tile)=>enemies.Where(e=>{
                int distance=Distance(e.Cell,tile);
                return distance>=e.Combatant.Profile.MinimumRange && distance<=e.Combatant.MaximumRange;
            });
            var from=Threats(movement.Path[0]).ToArray();
            if(from.Length>=2 && Threats(cell).Count()<from.Length) Add(u,3,cell,10,from[0].Owner);
        }
        return facts.Count==0 ? change : change with {State=after with {Theater=after.Theater with
            {PendingFacts=after.Theater.PendingFacts.Concat(facts).ToArray()}}};
    }

    public int SectorAt(int cell)
    {
        int distance(int a, int b)
        {
            int ra = a / Map.Width, rb = b / Map.Width;
            int dq = a % Map.Width - ra / 2 - (b % Map.Width - rb / 2), dr = ra - rb;
            return (Math.Abs(dq) + Math.Abs(dr) + Math.Abs(dq + dr)) / 2;
        }
        int closest = 0;
        for (int i = 1; i < Map.Sectors.Length; i++)
            if (distance(cell, Map.Sectors[i].Center) < distance(cell, Map.Sectors[closest].Center)) closest = i;
        return closest;
    }

    public static WorldState Reconcile(WorldState world)
    {
        var old = world.Theater;
        if (old == null) return world;
        var next = old;
        if (world.Units.Count != old.Formations.Count || world.Units.Any(u => !old.Formations.ContainsKey(u.Id)))
        {
            int serial = old.NextSerial;
            var formations = new Dictionary<string, TheaterFormation>(StringComparer.Ordinal);
            foreach (var unit in world.Units)
                formations.Add(unit.Id, old.Formations.GetValueOrDefault(unit.Id) ?? new(old.SectorAt(unit.Cell), serial++, ""));
            next = next with { Formations = formations, NextSerial = serial };
        }
        if (!next.Global && !next.LaurelAwarded)
        {
            bool held = next.Map.Nations[next.PlayerSeat].Objectives.All(goal =>
                world.Cells[goal.Tile].Owner is string owner && !world.Factions.First(f => f.Id == owner).Defeated &&
                WorldDiplomacy.Relation(world, next.Factions[next.PlayerSeat], owner, []) == "allied");
            int count = held ? next.HoldRounds : 0;
            if (world.Round > next.LastObjectiveRound && held) count++;
            if (count != next.HoldRounds || world.Round > next.LastObjectiveRound)
                next = next with { HoldRounds = count, LastObjectiveRound = world.Round, LaurelAwarded = count >= 2 };
        }
        return ReferenceEquals(old, next) ? world : world with { Theater = next };
    }

    public BattleOutcome Outcome(WorldState world)
    {
        if (world.Round > (Global ? 999 : 180) || world.Factions.First(f => f.Id == Factions[PlayerSeat]).Defeated) return BattleOutcome.Defeat;
        if (!Global && LaurelAwarded && !Continuing) return BattleOutcome.Victory;
        if ((Global || Continuing) && world.Cells.All(cell => cell.Owner == null || cell.Owner == Factions[PlayerSeat])) return BattleOutcome.Victory;
        return BattleOutcome.Continue;
    }
}
