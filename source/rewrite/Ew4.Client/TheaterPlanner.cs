using System.IO.Compression;
using System.Runtime.InteropServices;
using System.Text.Json;
using Ew4.Core;

namespace Ew4.Client;

internal static class TheaterPlanner
{
    private static readonly string[] UnitNames = [
        "militia","line_infantry","light_infantry","grenadier","guards","machine_gun","light_cavalry","heavy_cavalry",
        "guards_cavalry","armored_car","light_artillery","heavy_artillery","siege_artillery","rocket","privateer",
        "frigate","battleship","ironclad","small_fortress","fortress","large_fortress","coastal_fort"];
    private static readonly string[] Buildings = ["city","factory","stable","port","farmland"];
    private static readonly string[] Works = ["trench","fence","bunker"];
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private sealed record Event(int A,int B,string Reason,int Money,int Industry,int Food);
    private sealed record Result(int[] Front,string Doctrine,int[][] Orders,int[][] Relations,int[][] Transfers,Event[] Events, int[][] UnitOrders, int[][] Budgets, TheaterHonor[] Honors,int[][] Merits);

    [DllImport("ew4_theater", CallingConvention=CallingConvention.Cdecl)]
    [DefaultDllImportSearchPaths(DllImportSearchPath.AssemblyDirectory)]
    private static extern int ew4_review([MarshalAs(UnmanagedType.LPUTF8Str)] string root, int[] observation, int count,
        byte[] memory, int size, out IntPtr json, out IntPtr save, out int saveSize);

    private static string Relation(int status) => status switch { 0 => "hostile", 1 => "allied", _ => "neutral" };
    private static int Cap(long value) => (int)Math.Clamp(value,0,9999);

    private static int[] Observe(WorldState world, TheaterCampaign theater, int actor)
    {
        var input = new List<int>(4 * world.Cells.Count + world.Units.Count * 14);
        input.AddRange([1,theater.PlayerSeat,actor,world.Round,theater.Global ? 1 : 0,(int)(world.RandomState & int.MaxValue)]);
        input.Add(theater.Decisions.TryGetValue(world.ActiveFaction,out var last) && last.Round==world.Round ? 0 : 1);
        var seats = theater.Factions.Select((id,i)=>(id,i)).ToDictionary(p=>p.id,p=>p.i);
        var factions = world.Factions.ToDictionary(f=>f.Id);
        foreach (var id in theater.Factions)
        {
            var funds = factions[id].Resources;
            input.AddRange([Cap(funds.Money),Cap(funds.Industry),Cap(funds.Food)]);
        }
        var prior=theater.Relations.ToDictionary(p=>(p[0],p[1]),p=>p[2]);
        for (int a=0;a<seats.Count;a++)
            for (int b=a+1;b<seats.Count;b++)
            {
                var rel=WorldDiplomacy.Override(world,theater.Factions[a],theater.Factions[b]);
                input.Add(rel==null || prior.TryGetValue((a,b),out int old) && Relation(old)==rel ? -1
                    : rel=="hostile" ? 0 : rel=="allied" ? 1 : 3);
            }
        foreach(var c in world.Cells)
        {
            input.Add(c.Owner==null ? -1 : seats[c.Owner]);
            input.Add(Array.IndexOf(Buildings,c.BuildingKind)); input.Add(c.BuildingLevel);
            input.Add(Array.IndexOf(Works,c.InstallationKind));
        }
        input.Add(world.Units.Count);
        foreach (var u in world.Units)
        {
            var parts=u.Combatant.Profile.Id.Split('.');
            int kind=Array.IndexOf(UnitNames,parts[^2]);
            if(kind<0 || !int.TryParse(parts[^1],out int grade))
                throw new RuleViolation("theater.profile", "战区缺少兵种定义 " + u.Combatant.Profile.Id);
            var formation=theater.Formations[u.Id];
            int commander=-1;
            if(u.CommanderId!=null)
            {
                commander=formation.Commander;
                if(u.CommanderId.StartsWith("local.commander.",StringComparison.Ordinal)
                    && int.TryParse(u.CommanderId.Split('.')[2],out int owned)) commander=owned;
            }
            input.AddRange([u.Cell,seats[u.Owner],formation.Serial,kind,grade,u.Combatant.Health,u.Combatant.MaximumHealth,
                u.Morale.Effective,int.Parse(u.Veterancy),u.RemainingMovement,u.Transport?1:0,formation.Sector,commander]);
        }
        input.Add(theater.Spending.Length);
        foreach(var expense in theater.Spending) input.AddRange(expense);
        input.Add(theater.PendingFacts.Length);
        foreach(var fact in theater.PendingFacts) input.AddRange(fact);
        input.AddRange([theater.HoldRounds,theater.LaurelAwarded?1:0,theater.Continuing?1:0]);
        return input.ToArray();
    }

    private static byte[] Unpack(byte[] packed)
    {
        if(packed.Length==0) return [];
        using var input=new BrotliStream(new MemoryStream(packed),CompressionMode.Decompress);
        using var output=new MemoryStream();
        var buffer=new byte[65536];
        for(int n;(n=input.Read(buffer))>0;)
        {
            if(output.Length+n>64L*1024*1024) throw new RuleViolation("theater.save","战区记忆超出存档限制");
            output.Write(buffer,0,n);
        }
        return output.ToArray();
    }

    internal static WorldState Review(WorldState world)
    {
        if(world.Theater is not {} theater) return world;
        bool award = theater.LaurelAwarded && !theater.AwardSettled;
        if(!award && (world.Phase!=TurnPhase.Active || world.Outcome!=BattleOutcome.Continue ||
            theater.Decisions.TryGetValue(world.ActiveFaction,out var existing) && existing.Round==world.Round)) return world;
        var before=world;
        world=TheaterCampaign.Reconcile(world); theater=world.Theater!;
        int actor=Array.IndexOf(theater.Factions,world.ActiveFaction);
        var observation=Observe(world,theater,actor);
        var memory=Unpack(theater.Memory);
        string root=Path.Combine(AppContext.BaseDirectory,"data","theater-native");
        int code=ew4_review(root,observation,observation.Length,memory,memory.Length,out var ptr,out var save,out int length);
        string answer=Marshal.PtrToStringUTF8(ptr) ?? "";
        if(code!=0) throw new RuleViolation("theater.planner", "战区指挥结算失败 " + answer);
        var result=JsonSerializer.Deserialize<Result>(answer,Json) ?? throw new InvalidDataException("Missing theater decision");
        var bytes=new byte[length]; Marshal.Copy(save,bytes,0,length);
        using var packed=new MemoryStream();
        using(var compressor=new BrotliStream(packed,CompressionLevel.Fastest,true)) compressor.Write(bytes);
        var decisions=new Dictionary<string,TheaterDecision>(theater.Decisions,StringComparer.Ordinal)
            { [world.ActiveFaction]=new(world.Round,result.Front,result.Doctrine,result.Orders,result.UnitOrders,result.Budgets) };
        var relations=result.Relations.Select(p=>string.CompareOrdinal(theater.Factions[p[0]],theater.Factions[p[1]]) < 0
            ? new DiplomaticRelation(theater.Factions[p[0]],theater.Factions[p[1]],Relation(p[2]))
            : new DiplomaticRelation(theater.Factions[p[1]],theater.Factions[p[0]],Relation(p[2]))).ToArray();
        var events=theater.Events.Concat(result.Events.Select(e=>new TheaterEvent(world.Round,e.A,e.B,e.Reason,e.Money,e.Industry,e.Food))).TakeLast(96).ToArray();
        var changes=result.Transfers.ToDictionary(p=>theater.Factions[p[0]]);
        var factions=world.Factions.Select(f=>!changes.TryGetValue(f.Id,out var d) ? f : f with {Resources=new(
            checked(f.Resources.Money+d[1]),checked(f.Resources.Industry+d[2]),checked(f.Resources.Food+d[3]))}).ToArray();
        world=world with {Factions=factions,DiplomaticRelations=relations,Theater=theater with
            {Memory=packed.ToArray(),Decisions=decisions,Events=events,Relations=result.Relations,
                AwardSettled=theater.LaurelAwarded,Spending=[],PendingFacts=[],Merits=result.Merits,Honors=result.Honors}};
        return changes.Count==0 ? world : RegionalFood.ReconcileChanges(before,world);
    }
}
