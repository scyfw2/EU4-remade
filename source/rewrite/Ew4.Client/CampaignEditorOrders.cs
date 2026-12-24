using System.Text.Json;
using Ew4.Core;
using Ew4.Legacy;

namespace Ew4.Client;

public sealed partial class ClientGame
{
    private static LegacyScenarioStart ChangeCampaignOrders(LegacyScenarioStart start, JsonElement edit)
    {
        var world=start.Session.World;
        static RuleViolation Invalid(string message)=>new("editor.ai_order",message);
        if(!edit.TryGetProperty("units",out var list) || list.ValueKind!=JsonValueKind.Array || list.GetArrayLength()==0)
            throw Invalid("请先点选或框选部队");
        var known=world.Units.Select(u=>u.Id).ToHashSet(StringComparer.Ordinal);
        var selected=new HashSet<string>(StringComparer.Ordinal);
        foreach(var id in list.EnumerateArray())
        {
            if(id.ValueKind!=JsonValueKind.String || id.GetString() is not string unit || !known.Contains(unit))
                throw Invalid("所选部队已不存在，请重新选择");
            selected.Add(unit);
        }

        int ReadInt(string key,int fallback)
        {
            if(!edit.TryGetProperty(key,out var value)) return fallback;
            if(value.ValueKind!=JsonValueKind.Number || !value.TryGetInt32(out int n)) throw Invalid("请输入整数");
            return n;
        }
        string ReadText(string key,string fallback) => !edit.TryGetProperty(key,out var value) ? fallback
            : value.ValueKind==JsonValueKind.String ? value.GetString()! : throw Invalid("请指定有效的行为");
        var orders=world.CampaignOrders?.ToDictionary(p=>p.Key,p=>p.Value,StringComparer.Ordinal)
            ?? new Dictionary<string,CampaignAiOrder>(StringComparer.Ordinal);
        bool reset=edit.TryGetProperty("reset",out var flag) && flag.ValueKind==JsonValueKind.True;
        if(reset)
            foreach(string id in selected) orders.Remove(id);
        else
        {
            var mode=ReadText("mode","free");
            var task=ReadText("task","auto");
            var order=new CampaignAiOrder(mode,mode=="free"?0:ReadInt("release",0),mode=="free"?0:ReadInt("alert",0),
                task,task=="auto"?null:ReadInt("target",-1),task=="advance"?ReadInt("strength",2):2,
                task=="defend"?ReadInt("radius",3):3);
            order.Validate(world);
            foreach(string id in selected) orders[id]=order;
        }
        return start with { Session=start.Session with { World=world with { CampaignOrders=orders.Count==0?null:orders } } };
    }

    private static WorldAiRules CampaignOrderRules(WorldState world, WorldAiRules ai)
    {
        if(world.CampaignOrders is not {Count:>0} orders) return ai;
        var defense=ai.DefendOrders.ToDictionary(p=>p.Key,p=>p.Value,StringComparer.Ordinal);
        var landing=ai.LandingOrders.ToDictionary(p=>p.Key,p=>p.Value,StringComparer.Ordinal);
        foreach(var (id,order) in orders)
        {
            landing.Remove(id);
            if(order.Task=="defend") defense[id]=new(order.Target!.Value,order.Radius);
            else defense.Remove(id);
        }
        return ai with { DefendOrders=defense,LandingOrders=landing };
    }

    // Suppress the template only for play. The saved opening retains the
    // original behaviour and expiry so resetting an override is lossless.
    private static WorldState StartCampaignOrders(WorldState world)
    {
        if(world.CampaignOrders is not {Count:>0} orders) return world;
        var units=world.Units.Select(u=>orders.ContainsKey(u.Id)
            ? u with {Behavior="default",RestoreBehavior="default",BehaviorExpiry=null}
            : u).ToArray();
        return CampaignAiOrders.Observe(world with {Units=units});
    }
}
