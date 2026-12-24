using System.Text.Json;
using Ew4.Core;
using Ew4.Legacy;

namespace Ew4.Client;

public sealed partial class ClientGame
{
    private const string CampaignPrefix = "custom-campaign-";
    private const string CampaignLimit = "editor.campaign.limit", CampaignFive = "editor.campaign.five";
    private const string FriendlyTargets = "editor.campaign.defend", HostileTargets = "editor.campaign.capture";
    private static bool IsCampaign(string? id) => id?.StartsWith(CampaignPrefix,StringComparison.Ordinal)==true;
    private bool CanEditBattle(string id) => content.Scenarios.Any(s=>s.Id==id && s.Mode==1);
    private ScenarioPresentation? CampaignPresentation(string scenario) =>
        content.Presentations.Values.FirstOrDefault(p => p.Id == scenario || p.Alternate == scenario);
    private object CampaignCards()
    {
        var result = new List<object>();
        foreach(var m in CustomMaps(true).Reverse())
            result.Add(new { scenario=m.Id, m.Name, chapter="我的战役",custom=true,blank=false,
                map=content.MapNames[RequestBattle(m.BaseScenario).MapId] });
        foreach(var board in ClientContent.CampaignBoards)
            if(CanEditBattle(ClientContent.BlankPrefix+board.Map))
                result.Add(new {scenario=ClientContent.BlankPrefix+board.Map,name=board.Name,chapter="空白大地图",blank=true,custom=false,map=board.Map});
        foreach(var s in content.Scenarios.Where(s=>s.Mode==1 && !s.Id.StartsWith(ClientContent.BlankPrefix,StringComparison.Ordinal)))
        {
            var p=CampaignPresentation(s.Id);
            string chapter=content.Chapters.FirstOrDefault(c=>c.Id==p?.Chapter)?.Name ?? "其他战役";
            result.Add(new {scenario=s.Id,name=s.Name+(p?.Alternate==s.Id?"（分支）":""),chapter,blank=false,custom=false,
                map=content.MapNames[RequestBattle(s.Id).MapId]});
        }
        return result;
    }
    private static int Setting(WorldState w,string key,int fallback)=>
        w.ExtensionState.TryGetValue(key,out long v) ? checked((int)v) : fallback;
    private CampaignBriefing? TemplateBriefing(string scenario)
    {
        var p=CampaignPresentation(scenario);
        if(p==null) return null;
        var screen=content.Extensions.StageIntroPresentations.GetValueOrDefault(scenario) ?? content.Extensions.StageIntroPresentations.GetValueOrDefault("*");
        string text=content.Label(screen?.Description ?? p.Description);
        var portrait=screen?.Commander ?? p.Commander;
        int? id=content.Catalogs.Runtime.Commanders.Where(pair=>pair.Value.Definition.DisplayName==portrait)
            .Select(pair=>(int?)ConquestEditorEdits.CampaignSpeaker(content,pair.Key)).FirstOrDefault();
        return new(id,text.Length<=1000 ? text : "");
    }

    private static WorldState WithTiming(WorldState w,int five,int limit)
    {
        if(five<1 || five>limit || limit>999)
            throw new RuleViolation("editor.round","五星回合不能大于最晚获胜回合，范围为 1 至 999 回合");
        return w with {ExtensionState=new Dictionary<string,long>(w.ExtensionState){[CampaignLimit]=limit,[CampaignFive]=five}};
    }

    private object CampaignForm(LegacyScenarioStart current)
    {
        var w=current.Session.World;var (x,y,width,height)=CampaignEditorEdits.Bounds(w);
        return new {
            player=current.Session.PlayerFaction,
            five=Setting(w,CampaignFive,current.Rules.HighestRatingRound),
            limit=Setting(w,CampaignLimit,current.Rules.Turns.Victory.RoundLimit??30),
            briefing=w.CampaignBriefing,
            dialogues=CampaignDialogues.Read(content,current),
            aiEvents=w.CampaignAiEvents ?? Array.Empty<CampaignAiEvent>(),
            orders=w.CampaignOrders?.Select(p=>new { unitId=p.Key,p.Value.Mode,p.Value.Release,p.Value.Alert,
                p.Value.Task,p.Value.Target,p.Value.Strength,p.Value.Radius }).ToArray() ?? [],
            nativeOrders=w.Units.Where(u=>u.Behavior=="3").Select(u=>new {unitId=u.Id,mode="guard",
                release=u.RestoreBehavior=="3"?0:u.BehaviorExpiry??0}).ToArray(),
            factions=w.Factions.Select(f=>new {f.Id,camp=int.TryParse(f.Camp.Split('.').Last(),out int c)?c:4,
                f.Resources.Money,f.Resources.Industry,food=f.OpeningFoodBudget??f.Resources.Food}),
            bounds=new {x,y,width,height},extent=new {x=0,y=0,width=w.Width,height=w.Height}
        };
    }

    private LegacyScenarioStart OpenCampaign(LegacyScenarioStart source,SavedMap? custom)
    {
        if(custom!=null)
        {
            var saved=ReadCustomOpening(custom);
            return CampaignRules(ConquestEditorEdits.RestoreRules(content,source with { Session=saved, Notices=[] }));
        }
        if(source.Session.World.ScenarioId.StartsWith(ClientContent.BlankPrefix,StringComparison.Ordinal))
            source=CampaignEditorEdits.Blank(content,source);
        else
            source=ConquestEditorEdits.Prepare(content,source);
        source=CampaignDialogues.Prepare(content,source);
        var w=source.Session.World;
        int limit=Math.Clamp(source.Rules.Turns.Victory.RoundLimit??30,1,999);
        w=WithTiming(w,Math.Clamp(source.Rules.HighestRatingRound,1,limit),limit);
        return source with {Session=source.Session with {World=w with {CampaignBriefing=TemplateBriefing(w.ScenarioId)}}};
    }

    private LegacyScenarioStart EditCampaign(LegacyScenarioStart start,string?[] owners,JsonElement edit)
    {
        var s=start.Session;var w=s.World;
        var op=edit.GetProperty("op").GetString();
        LegacyScenarioStart changed;
        switch(op)
        {
            case "bounds":case "resources":case "objective":case "territory":
                changed=CampaignEditorEdits.Apply(content,start,edit);
                // Already validated and committed. Only authored triggers need rebinding.
                if (changed.Session.World.CampaignAiEvents is not { Count: > 0 }) return changed;
                break;
            case "timing":
                changed=start with {Session=s with {World=WithTiming(w,edit.GetProperty("five").GetInt32(),edit.GetProperty("limit").GetInt32())}};
                break;
            case "briefing":
                int? officer=edit.TryGetProperty("commander",out var portrait) && portrait.ValueKind!=JsonValueKind.Null
                    ? portrait.GetInt32() : null;
                if(officer.HasValue && !content.Catalogs.Runtime.Commanders.ContainsKey(officer.Value))
                    throw new RuleViolation("editor.briefing","请选择有效的战报头像");
                string text=edit.GetProperty("text").GetString()?.Trim() ?? "";
                changed=start with {Session=s with {World=w with {CampaignBriefing=new(officer,text)}}};
                break;
            case "aiEvents":
                changed=ChangeCampaignEvents(start,edit);
                break;
            case "aiOrders":
                changed=ChangeCampaignOrders(start,edit);
                break;
            case "dialogues":
                changed=CampaignDialogues.Apply(content,start,edit.GetProperty("dialogues").Deserialize<CampaignDialogueLine[]>(Json)
                    ?? throw new RuleViolation("editor.dialogue","缺少对话列表"));
                break;
            case "faction":
                var id=edit.GetProperty("owner").GetString();
                int camp=edit.GetProperty("camp").GetInt32();
                string? player=edit.TryGetProperty("player",out var take) && take.GetBoolean()?id:s.PlayerFaction;
                int limit=edit.TryGetProperty("limit",out var end)?end.GetInt32():Setting(w,CampaignLimit,30);
                int five=edit.TryGetProperty("five",out var gold)?gold.GetInt32():Setting(w,CampaignFive,15);
                if(camp is <1 or >4 || !w.Factions.Any(f=>f.Id==id) || (camp==4 && player==id))
                    throw new RuleViolation("editor.faction","玩家不能选择中立阵营");
                var factions=w.Factions.Select(f=>f with {
                    Camp=f.Id==id?"ew4.camp."+camp:f.Camp, Human=f.Id==player, PlayerAi=null
                }).OrderByDescending(f=>f.Human).ToArray();
                var game=WithTiming(w,five,limit) with {ScenarioPlayerFaction=player,ActiveFaction=player!,Factions=factions,
                    DiplomaticRelations=[],DiplomacyAdjustments=null};
                changed=start with {Session=SessionActions.SyncPlayer(s with {World=game})};
                break;
            default:
                changed=ConquestEditorEdits.Apply(content,start,owners,edit,true);
                if (op is not ("removeUnit" or "removeBuilding") &&
                    changed.Session.World.CampaignAiEvents is not { Count: > 0 }) return changed;
                break;
        }
        if(op=="removeBuilding")
        {
            var after=changed.Session.World;
            int i=edit.GetProperty("cell").GetInt32();
            if(after.Cells[i].Objective)
            {
                var cells=after.Cells.ToArray();
                cells[i]=cells[i] with { Objective=false, BlocksTerritoryExpansion=false };
                changed=changed with {Session=changed.Session with {World=after with {Cells=cells}}};
            }
        }
        if(op is "removeUnit" or "removeBuilding")
            changed=CampaignEditorEdits.CleanEvents(changed);
        var updated=changed.Session.World;
        if(op=="removeUnit" && updated.CampaignOrders is { } orders)
        {
            var keep=updated.Units.Select(u=>u.Id).ToHashSet();
            var remaining=orders.Where(p=>keep.Contains(p.Key)).ToDictionary(p=>p.Key,p=>p.Value);
            updated=updated with {CampaignOrders=remaining.Count>0?remaining:null};
        }
        if(op!="aiEvents" && updated.CampaignAiEvents is { Count:>0 } events)
            updated=CheckCampaignEvents(updated,events,false);
        return ConquestEditorEdits.CompleteEdit(s,changed,updated);
    }

    private static LegacyScenarioStart CampaignRules(LegacyScenarioStart current)
    {
        var w=current.Session.World;
        var camp=w.Factions.Single(f=>f.Id==current.Session.PlayerFaction).Camp;
        var r=current.Rules;
        bool attack=Setting(w,HostileTargets,0)!=0, defend=Setting(w,FriendlyTargets,0)!=0;
        var victory=new VictoryRules(Setting(w,CampaignLimit,30),attack||defend) {
            CaptureTargets=attack,DefendTargets=defend
        };
        var turns=r.Turns with { PlayerCamp=camp,Victory=victory };
        var move=r.Movement with { PlayerCamp=camp,Victory=victory,SupplyTurns=turns };
        return CampaignDialogues.Restore(current with { Rules=r with {
            HighestRatingRound=Setting(w,CampaignFive,15),Turns=turns,Movement=move,
            Battle=r.Battle with {PlayerCamp=camp,Victory=victory,CollectMedals=false},
            Ai=CampaignOrderRules(w,r.Ai with {Movement=move})
        }});
    }

    private LegacyScenarioStart PlayCampaign(SavedMap m,LegacyScenarioStart source) =>
        PrepareCampaignStart(ReadCustomOpening(m),source);

    private LegacyScenarioStart StartCampaignSimulation(LegacyScenarioStart draft)
    {
        // Apply exactly the playable opening rules, including edits not yet saved.
        // No player account, save slot or editor map is read or written here.
        var opening = draft.Session with { World = CommandOrders.RefreshFlagBearers(draft.Session.World) };
        var ready = PrepareCampaignStart(opening, content.Start(opening.World.ScenarioId, null));
        long revision = checked(draft.Session.Revision + 1);
        return ready with { Session = ready.Session with {
            Revision = revision, BattleId = Guid.NewGuid().ToString("N"),
            World = ready.Session.World with { Revision = revision }
        } };
    }

    private LegacyScenarioStart PrepareCampaignStart(GameSession edited,LegacyScenarioStart source)
    {
        var w=edited.World;
        string player=edited.PlayerFaction;
        var placed=w.Units.Select(u=>u.Owner).Concat(w.Cells.Where(c=>c.BuildingKind!=null).Select(c=>c.Owner)).ToHashSet();
        var team=w.Factions.Single(f=>f.Id==player).Camp;
        if(!placed.Contains(player)||team=="ew4.camp.4"||!w.Factions.Any(f=>placed.Contains(f.Id)&&f.Camp!=team&&f.Camp!="ew4.camp.4"))
            throw new RuleViolation("editor.no_enemies","请先为玩家和至少一个敌对国家部署部队或建筑，检查双方阵营后再试玩");
        var factions=w.Factions.Select(f=>f with {Human=f.Id==player, Defeated=!placed.Contains(f.Id),PlayerAi=null}).OrderByDescending(f=>f.Human).ToArray();
        var markers=w.Units.Where(u=>u.Objective).Select(u=>u.Owner).Concat(w.Cells.Where(c=>c.Objective).Select(c=>c.Owner)).ToHashSet();
        if(markers.Any(id=>id==null||!factions.Any(f=>f.Id==id && !f.Defeated && f.Camp!="ew4.camp.4")))
            throw new RuleViolation("editor.target","请取消中立或无主目标的红圈，或为所属国家指定参战阵营");
        var settings=new Dictionary<string,long>(w.ExtensionState) {
            [FriendlyTargets]=factions.Any(f=>f.Camp==team&&markers.Contains(f.Id))?1:0,
            [HostileTargets]=factions.Any(f=>f.Camp!=team&&markers.Contains(f.Id))?1:0
        };
        w=w with { Factions=factions, ScenarioPlayerFaction=player, ActiveFaction=player, ExtensionState=settings,
            ContentRevision=source.Session.World.ContentRevision, Phase=TurnPhase.Active,Outcome=BattleOutcome.Continue,Revision=0,
            RandomState=source.Session.World.RandomState,AiRandomState=source.Session.World.AiRandomState,ScenarioVictory=null };
        w=StartCampaignOrders(w);
        w=CapitalTreasury.Initialize(w);
        if(w.RegionalSupply) w=RegionalFood.AllocateOpeningFood(w);
        var session=edited with { ContentRevision=source.Session.ContentRevision, Account=source.Session.Account,
            World=w, BattleResult=null, Revision=0,CollectedMedals=0 };
        session.Validate();
        var ready=ConquestEditorEdits.RestoreRules(content,source with {Session=session,Notices=[]});
        return BeginCommandEvents(content, CampaignDialogues.Begin(content,CampaignRules(ready)));
    }
}
