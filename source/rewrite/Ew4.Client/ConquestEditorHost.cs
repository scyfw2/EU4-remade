using System.Diagnostics;
using System.Text.Json;
using Ew4.Core;
using Ew4.Legacy;
using Ew4.Persistence;

namespace Ew4.Client;

public sealed partial class ClientGame
{
    private sealed record SavedMap(string Id, string Name, string BaseScenario, string[] Countries,
        SessionContentBinding Binding, DateTimeOffset Created, Guid? Generation = null, bool Deployment = false);
    private sealed record EditorCommand(string? Token = null, string? Scenario = null, long Revision = -1,
        int Rounds = 0, string? Name = null, bool Overwrite = false, string? RequestId = null, string? MapId = null,
        bool RoundCheckpoints = false, bool Campaign = false);
    private sealed record EditorSaveResult(long Revision, string Name, bool Overwrite, SavedMap Map);
    private sealed class EditorWork(ClientGame host, WorldState original, SavedMap? map)
    {
        public readonly ClientGame Host = host;
        public bool Campaign;
        // Older custom maps may not carry the Deployment flag even when they are round-one drafts.
        public bool CanEditNationalFood => !Campaign && FirstRound == 1 && BeforeSimulation == null;
        public readonly string?[] Owners = original.Cells.Select(c => c.Owner).ToArray();
        public readonly int FirstRound = host.Require().Session.World.Round;
        public readonly bool InitialDeployment = map == null || map.Deployment;
        public LegacyScenarioStart? BeforeSimulation;
        public int? TargetRound;
        public bool RoundCheckpoints;
        public int DisplayedRound;
        public SavedMap? BoundMap = map;
        public EditorSaveResult? LastSave;
        public readonly Dictionary<Guid, EditorSaveResult> SaveRequests = [];
        public DateTimeOffset LastUsed = DateTimeOffset.UtcNow;
    }
    private readonly Dictionary<string, EditorWork> editorWork = new(StringComparer.Ordinal);
    private string? customScenario, customName;
    private string MapFolder(string id) => Path.Combine(saveDirectory, IsCampaign(id) ? "custom-campaigns" : "custom-conquests");
    private const string CustomPrefix = "custom-conquest-";
    private bool EditableScenario(string id)
    {
        if (!content.Scenarios.Any(s => s.Id == id && s.Mode == 2)) return false;
        if (id is "conquest1" or "conquest2" or "conquest3" or "conquest4" or "conquest5" or "conquest6") return true;
        foreach (var prefix in new[] { "conquestfareast", "conquestnanyang" })
        {
            if (!id.StartsWith(prefix, StringComparison.Ordinal) || !int.TryParse(id.AsSpan(prefix.Length), out var version)) continue;
            return !content.Scenarios.Any(s => s.Mode == 2 &&
                s.Id.StartsWith(prefix, StringComparison.Ordinal) && int.TryParse(s.Id.AsSpan(prefix.Length), out var other) && other > version);
        }
        return false;
    }
    private static bool ValidMapId(string? id)
    {
        string prefix = IsCampaign(id) ? CampaignPrefix : CustomPrefix;
        return id?.StartsWith(prefix,StringComparison.Ordinal) == true && Guid.TryParseExact(id.AsSpan(prefix.Length),"N",out _);
    }
    private static RuleViolation ChangedMap() => new("editor.map_changed", "这张地图已被其他编辑会话更新，请重新打开，或另存为新地图");
    private string OpeningPath(SavedMap map)
    {
        string dir = Path.Combine(MapFolder(map.Id), map.Id);
        if (map.Generation is Guid generation)
        {
            string staged = Path.Combine(dir, $"opening-{generation:N}.json");
            if (File.Exists(staged)) return staged;
        }
        return Path.Combine(dir, "opening.json");
    }
    private SavedMap? FindCustomMap(string? id)
    {
        if (id == null || !IsCampaign(id) && !id.StartsWith(CustomPrefix, StringComparison.Ordinal)) return null;
        if (!ValidMapId(id)) throw new RuleViolation("editor.map", "无效的自定义地图");
        string path = Path.Combine(MapFolder(id), id, "map.json");
        if (!File.Exists(path) || new FileInfo(path).Length > 65536) throw new RuleViolation("editor.map", "找不到自定义地图");
        var meta = JsonSerializer.Deserialize<SavedMap>(File.ReadAllBytes(path), Json);
        if (meta?.Id != id || meta.Countries is not { Length: > 0 } || meta.Binding == null
            || string.IsNullOrWhiteSpace(meta.Name) || meta.Name.Length > 80 || meta.Name.Any(char.IsControl)
            || !File.Exists(OpeningPath(meta))
            || !content.Scenarios.Any(s => s.Id == meta.BaseScenario && s.Mode == (IsCampaign(id) ? 1 : 2)))
            throw new RuleViolation("editor.map", "自定义地图的基础剧本不可用");
        return meta;
    }
    private IReadOnlyList<SavedMap> CustomMaps(bool campaign = false)
    {
        string prefix = campaign ? CampaignPrefix : CustomPrefix;
        var library = MapFolder(prefix);
        if (!Directory.Exists(library)) return [];
        var result = new List<SavedMap>();
        foreach (var dir in Directory.EnumerateDirectories(library, prefix + "*"))
        {
            var name = Path.GetFileName(dir);
            if (!ValidMapId(name)) continue;
            try { if (FindCustomMap(name) is { } map) result.Add(map); }
            catch (Exception ex) when (ex is IOException or RuleViolation or JsonException) { continue; }
        }
        return result.OrderBy(m => m.Created).ThenBy(m => m.Id, StringComparer.Ordinal).ToArray();
    }
    private static object MapCard(SavedMap map) => new { map.Id, map.Name, map.BaseScenario };
    private object EditorLocalPlayers(ClientCommand command)
    {
        var map = FindCustomMap(command.Scenario);
        return LocalPlayers(map == null ? command : command with { Scenario = map.BaseScenario }, map?.Countries);
    }
    private GameSession ReadCustomOpening(SavedMap map, WorldState? original = null)
    {
        string path = OpeningPath(map);
        GameSession source;
        try { source = SessionSave.Read(path, map.Binding); }
        catch (FileNotFoundException) when (Path.GetFileName(path) != "opening.json")
        {
            // A concurrent writer completed the final rename after the versioned path was selected.
            source = SessionSave.Read(Path.Combine(MapFolder(map.Id), map.Id, "opening.json"), map.Binding);
        }
        if (FindCustomMap(map.Id)?.Generation != map.Generation) throw ChangedMap();
        var old = source.World;
        if (old.ScenarioId != map.BaseScenario || original != null && (old.Width != original.Width || old.Height != original.Height))
            throw new RuleViolation("editor.layout", "自定义地图与底图不兼容");
        // Round-one map templates have an authored budget, even if the previous version
        // already distributed it. Preserve a later-round simulation saved as a scenario.
        if (old.RegionalSupply && old.Round == 1)
            old = RegionalFood.AllocateOpeningFood(old);
        else if (original != null || old.RegionalSupply)
            old = RegionalFood.Initialize(old,original);
        return source with { World = CommandOrders.RefreshFlagBearers(old) };
    }
    private object CustomCountryChoices(SavedMap map)
    {
        var world = ReadCustomOpening(map).World;
        var factions = world.Factions.ToDictionary(f => f.Id, StringComparer.Ordinal);
        var countries = RequestBattle(map.BaseScenario).Factions.Select((f, i) => new
        {
            source = f,
            id = content.Countries.Canonical(f.CountryId),
            faction = factions[LegacyScenarioInitialization.FactionId(map.BaseScenario, i, f)]
        });
        return countries.Where(c => c.source.Camp != 4 && !c.faction.Defeated && map.Countries.Contains(c.id)).Select(c =>
        {
            var f = c.faction;
            var definition = content.Country(c.id);
            var capitalCell = f.Capital?.Cell;
            if (capitalCell == null || world.Cells[capitalCell.Value].Owner != f.Id)
                capitalCell = ConquestEditorEdits.PreferredSite(world.Cells, Enumerable.Range(0, world.Cells.Count)
                    .Where(i => world.Cells[i].Owner == f.Id && world.Cells[i].BuildingKind != null))
                    ?? world.Units.FirstOrDefault(u => u.Owner == f.Id)?.Cell;
            const string prefix = "ew4.camp.";
            int camp = f.Camp.StartsWith(prefix, StringComparison.Ordinal) && int.TryParse(f.Camp.AsSpan(prefix.Length), out var value)
                ? value : c.source.Camp;
            return new
            {
                c.id, name = f.Name, camp, capitalCell,
                strategicCells = StrategicCells(world, f.Id, capitalCell),
                flag = f.Appearance?.Flag ?? (f.Appearance?.FlagImage == null ? definition?.Flag ?? c.source.Variant : null),
                flagImage = f.Appearance?.FlagImage ?? (f.Appearance?.Flag == null ? definition?.FlagImage : null)
            };
        }).ToArray();
    }
    private static List<int> StrategicCells(WorldState world, string faction, int? capitalCell)
    {
        var selected = new List<int>(2);
        if (capitalCell is not int capital) return selected;
        var hexes = new HexMap(world.Width, world.Height);
        var forts = world.Units.Where(u => u.Owner == faction && u.Combatant.Profile.Category == "fort"
            && u.Combatant.ConstructionTurns == 0 && !WorldUnitLayers.Air(world, u)).ToLookup(u => u.Cell);
        var candidates = world.Cells.Select((site, cell) => (site, cell)).Where(p =>
            p.site.Owner == faction && !p.site.Terrain.Sea && (p.site.BuildingKind == "city" || forts.Contains(p.cell))
            && hexes.Distance(capital, p.cell) >= 7)
            .OrderByDescending(p => p.site.Objective || forts[p.cell].Any(u => u.Objective))
            .ThenByDescending(p => Math.Max(p.site.BuildingKind == "city" ? p.site.BuildingLevel : 0, forts.Contains(p.cell) ? 2 : 0))
            .ThenByDescending(p => hexes.Distance(capital, p.cell));
        foreach (var p in candidates)
        {
            if (selected.Any(i => hexes.Distance(i, p.cell) < 7)) continue;
            selected.Add(p.cell);
            if (selected.Count == 2) break;
        }
        return selected;
    }
    private LegacyScenarioStart StartCustomMap(SavedMap map, LegacyScenarioStart fresh)
    {
        var opening = fresh.Session.World;
        var source = ReadCustomOpening(map, opening);
        var old = source.World;
        var setup = old.Factions.ToDictionary(f => f.Id, StringComparer.Ordinal);
        var seats = opening.Factions.Select(f =>
        {
            var prior = setup[f.Id];
            if (f.Human && prior.Defeated) throw new RuleViolation("editor.country", "无法选择已经退出地图的国家");
            return prior with { Human = f.Human, PlayerAi = null, IncomeMultiplier = f.IncomeMultiplier, AiEvasionBonus = f.AiEvasionBonus };
        }).ToArray();
        var local = opening.LocalMultiplayer;
        var world = old with
        {
            ContentRevision = opening.ContentRevision,
            Revision = 0,
            ScenarioPlayerFaction = fresh.Session.PlayerFaction,
            LocalMultiplayer = local,
            Factions = seats,
            ActiveFaction = fresh.Session.PlayerFaction,
            Outcome = BattleOutcome.Continue,
            Phase = TurnPhase.Active,
            Units = old.ActiveFaction == fresh.Session.PlayerFaction ? old.Units : old.Units.Select(u => u.Owner != fresh.Session.PlayerFaction ? u :
                u with
                {
                    Acted = false,
                    MovedThisTurn = false,
                    AttackedThisTurn = false,
                    RemainingMovement = u.Combatant.ConstructionTurns > 0 ? 0 :
                    u.ExtensionMovementLimit ?? u.Combatant.Profile.Movement
                }).ToArray()
        };
        if (local != null)
            world = world with
            {
                LocalMultiplayer = local with
                {
                    InitialObjectiveOwner = LocalMultiplayerGame.InitialObjectiveOwner(world, fresh.Rules.Turns.Victory.UnitObjectiveOwnership),
                    HadObjectives = world.Cells.Any(c => c.Objective) || world.Units.Any(u => u.Objective)
                }
            };
        var session = fresh.Session with
        {
            World = world,
            Markets = source.Markets,
            TavernCandidates = source.TavernCandidates,
            Revision = 0,
            BattleResult = null,
            CollectedMedals = 0
        };
        session.Validate();
        return ConquestEditorEdits.RestoreRules(content, fresh with { Session = session, Notices = [] });
    }
    private object EditorRequest(string path, string body)
    {
        if (path == "/api/editor-campaigns") return CampaignCards();
        if (path == "/api/editor-maps") return CustomMaps().Select(MapCard).ToArray();
        var command = JsonSerializer.Deserialize<EditorCommand>(body, Json) ?? throw new RuleViolation("editor.request", "缺少编辑命令");
        if (path == "/api/editor-open")
        {
            string scenario = command.Scenario ?? "";
            var custom = FindCustomMap(scenario);
            if (custom != null && IsCampaign(custom.Id) != command.Campaign)
                throw new RuleViolation("editor.mode","请从对应的编辑器打开");
            if (custom == null && !(command.Campaign ? CanEditBattle(scenario) : EditableScenario(scenario)))
                throw new RuleViolation("editor.template", "请选择征服底图或已保存的自定义地图");
            string baseScenario = custom?.BaseScenario ?? scenario;
            foreach (var key in editorWork.Where(p => DateTimeOffset.UtcNow - p.Value.LastUsed > TimeSpan.FromDays(1)).Select(p => p.Key).ToArray()) editorWork.Remove(key);
            if (editorWork.Count >= 12) throw new RuleViolation("editor.sessions", "打开的编辑会话过多，请先关闭其他编辑页");
            string token = Guid.NewGuid().ToString("N");
            var host = new ClientGame(content, Path.Combine(saveDirectory, "editor-preview", token), clock, modName, saveIdentity);
            host.country = command.Campaign ? null : content.Countries.Canonical(content.Battle(baseScenario).Factions.First(f => f.Camp != 4).CountryId);
            var start = content.Start(baseScenario, host.country);
            if (command.Campaign) host.game = OpenCampaign(start,custom);
            else if (custom == null) host.game = ConquestEditorEdits.Prepare(content, start);
            else
            {
                var saved = ReadCustomOpening(custom, start.Session.World);
                host.game = ConquestEditorEdits.RestoreRules(content, start with { Session = saved, Notices = [] });
                host.customScenario = custom.Id;
                host.customName = custom.Name;
            }
            host.localAccount = host.game.Session.Account;
            var draft = new EditorWork(host, command.Campaign ? host.game.Session.World : start.Session.World, custom) { Campaign = command.Campaign };
            editorWork.Add(token, draft);
            try { return EditorView(token, draft, includeOptions: true); }
            catch { editorWork.Remove(token); throw; }
        }
        if (command.Token == null || !editorWork.TryGetValue(command.Token, out var edit))
            throw new RuleViolation("editor.session", "编辑会话已关闭，请重新进入");
        edit.LastUsed = DateTimeOffset.UtcNow;
        if (path == "/api/editor-close") { editorWork.Remove(command.Token); return new { closed = true }; }
        if (path == "/api/editor-state") return EditorView(command.Token, edit, includeOptions: true);
        if (path == "/api/editor-save")
        {
            if (edit.Campaign && edit.BeforeSimulation != null)
                throw new RuleViolation("editor.busy","请先还原战役开局，再保存部署");
            return SaveEditorMap(edit, command);
        }
        var hostGame = edit.Host;
        var current = hostGame.Require();
        if (current.Session.Revision != command.Revision) throw new RuleViolation("editor.stale", "编辑状态已改变，请刷新");
        if (path == "/api/editor-reset")
        {
            edit.TargetRound = null;
            if (edit.BeforeSimulation is { } saved)
            {
                long revision = checked(current.Session.Revision + 1);
                hostGame.game = saved with { Session = saved.Session with { Revision = revision, World = saved.Session.World with { Revision = revision } } };
                edit.BeforeSimulation = null;
            }
            return EditorView(command.Token, edit);
        }
        if (path == "/api/editor-simulate") return EditorSimulate(command.Token, edit, command.Rounds, command.RoundCheckpoints);
        if (edit.Campaign && path == "/api/editor-edit" && edit.BeforeSimulation != null)
            throw new RuleViolation("editor.busy","请先还原战役开局，再编辑部署");
        if (edit.TargetRound != null) throw new RuleViolation("editor.busy", "请先完成模拟或还原初始状态");
        if (path != "/api/editor-edit") throw new RuleViolation("editor.route", "未知编辑器命令");
        using var doc = JsonDocument.Parse(body);
        var updated = edit.Campaign
            ? EditCampaign(current, edit.Owners, doc.RootElement)
            : ConquestEditorEdits.Apply(content, current, edit.Owners, doc.RootElement,
                edit.InitialDeployment && edit.BeforeSimulation == null, canEditNationalFood: edit.CanEditNationalFood);
        hostGame.game = updated;
        if (edit.Campaign)
            for (int i = 0; i < edit.Owners.Length; i++) edit.Owners[i] = updated.Session.World.Cells[i].Owner;
        return EditorView(command.Token, edit);
    }
    private object EditorView(string token, EditorWork edit, bool includeOptions = false, bool roundCheckpoint = false)
    {
        var h = edit.Host;
        var current = h.Require(); var s = current.Session;
        return new
        {
            token,
            savedMap = edit.BoundMap is { } bound ? MapCard(bound) : null,
            done = edit.TargetRound == null,
            roundCheckpoint,
            revision = s.Revision,
            round = s.World.Round,
            simulatedRounds = s.World.Round - edit.FirstRound,
            canReset = edit.BeforeSimulation != null,
            targetRound = edit.TargetRound,
            view = h.View(deferMoveNavigation: true),
            options = includeOptions ? ConquestEditorEdits.Options(content, current) : null,
            initialOwners = includeOptions || edit.Campaign ? edit.Owners : null,
            campaign = edit.Campaign ? CampaignForm(current) : null,
            openingFood = edit.CanEditNationalFood
                ? s.World.Factions.ToDictionary(f => f.Id, f => f.OpeningFoodBudget ?? f.Resources.Food) : null,
            commandersByUnit = ConquestEditorEdits.CommanderAssignments(content, current)
        };
    }
    private object SaveEditorMap(EditorWork edit, EditorCommand command)
    {
        var name = command.Name?.Trim();
        if (string.IsNullOrEmpty(name) || name.Length > 80 || name.Any(char.IsControl))
            throw new RuleViolation("editor.name", "请输入1至80个字符的地图名称");
        var current = edit.Host.Require();
        Guid? request = null;
        if (command.RequestId != null)
        {
            if (!Guid.TryParse(command.RequestId, out var id)) throw new RuleViolation("editor.request_id", "无效的保存请求标识");
            request = id;
            if (edit.SaveRequests.TryGetValue(id, out var receipt))
            {
                if (receipt.Revision != command.Revision || receipt.Name != name || receipt.Overwrite != command.Overwrite
                    || command.Overwrite && command.MapId != null && command.MapId != receipt.Map.Id)
                    throw new RuleViolation("editor.request_id", "此保存请求已用于其他修改");
                return MapCard(receipt.Map);
            }
        }
        if (current.Session.Revision != command.Revision) throw new RuleViolation("editor.stale", "编辑状态已改变，请刷新");
        if (edit.TargetRound != null) throw new RuleViolation("editor.busy", "请先完成模拟或还原初始状态");
        var previous = command.Overwrite ? edit.BoundMap ?? throw new RuleViolation("editor.template", "内置底图请另存为新地图") : null;
        if (previous != null && command.MapId != null && command.MapId != previous.Id) throw ChangedMap();
        if (request == null && edit.LastSave is { } last && last.Revision == command.Revision
            && last.Name == name && last.Overwrite == command.Overwrite)
        {
            if (previous != null && FindCustomMap(previous.Id)?.Generation != previous.Generation) throw ChangedMap();
            return MapCard(last.Map);
        }
        var w = current.Session.World;
        var countries = edit.Host.FactionCountries(w);
        var eligible = RequestBattle(w.ScenarioId).Factions.Where(f => f.Camp != 4).Select(f => content.Countries.Canonical(f.CountryId)).ToHashSet();
        string[] playable = edit.Campaign ? [countries[current.Session.PlayerFaction]] : w.Factions.Where(f => !f.Defeated && eligible.Contains(countries[f.Id])).Select(f => countries[f.Id]).ToArray();
        if (playable.Length == 0) throw new RuleViolation("editor.country", "局势中没有能开局的国家");
        string mapId = previous?.Id ?? (edit.Campaign ? CampaignPrefix : CustomPrefix) + Guid.NewGuid().ToString("N");
        var meta = new SavedMap(mapId, name, w.ScenarioId, playable, new(current.Session.ContentRevision, w.ContentRevision,
            current.Session.Account.ContentRevision), previous?.Created ?? DateTimeOffset.UtcNow,
            previous == null ? null : Guid.NewGuid(), edit.InitialDeployment && edit.BeforeSimulation == null);
        if (previous == null) CreateEditorMap(meta, current.Session);
        else ReplaceEditorMap(previous, meta, current.Session);
        var result = new EditorSaveResult(command.Revision, name, command.Overwrite, meta);
        edit.BoundMap = meta;
        edit.Host.customScenario = meta.Id;
        edit.Host.customName = name;
        edit.LastSave = result;
        if (request is Guid key) edit.SaveRequests.Add(key, result);
        return MapCard(meta);
    }
    private void CreateEditorMap(SavedMap meta, GameSession session)
    {
        string library = MapFolder(meta.Id);
        Directory.CreateDirectory(library);
        string stage = Path.Combine(library, "pending-" + meta.Id);
        Directory.CreateDirectory(stage);
        try
        {
            SessionSave.WriteAtomic(Path.Combine(stage, "opening.json"), session);
            File.WriteAllBytes(Path.Combine(stage, "map.json"), JsonSerializer.SerializeToUtf8Bytes(meta, Json));
            Directory.Move(stage, Path.Combine(library, meta.Id));
        }
        finally { if (Directory.Exists(stage)) Directory.Delete(stage, true); }
    }
    private void ReplaceEditorMap(SavedMap previous, SavedMap next, GameSession session)
    {
        string dir = Path.Combine(MapFolder(previous.Id), previous.Id);
        using var writer = new FileStream(Path.Combine(dir, "write.lock"), FileMode.OpenOrCreate, FileAccess.ReadWrite,
            FileShare.None, 1, FileOptions.DeleteOnClose);
        if (FindCustomMap(previous.Id)?.Generation != previous.Generation) throw ChangedMap();
        string staged = Path.Combine(dir, $"opening-{next.Generation:N}.json");
        string pending = Path.Combine(dir, $"map-{next.Generation:N}.tmp");
        bool committed = false;
        try
        {
            SessionSave.WriteAtomic(staged, session);
            using (var file = new FileStream(pending, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                JsonSerializer.Serialize(file, next, Json);
                file.Flush(flushToDisk: true);
            }
            // Publishing metadata commits both the new name and its already durable opening.
            File.Move(pending, Path.Combine(dir, "map.json"), overwrite: true);
            committed = true;
        }
        finally
        {
            if (!committed)
            {
                File.Delete(pending);
                File.Delete(staged);
            }
        }
        // Normally exports and older readers see the same canonical map.json/opening.json pair.
        // If interrupted here, the metadata continues to select the complete versioned opening.
        try
        {
            File.Move(staged, Path.Combine(dir, "opening.json"), overwrite: true);
            if (previous.Generation is Guid prior) File.Delete(Path.Combine(dir, $"opening-{prior:N}.json"));
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
    }
    private object EditorSimulate(string token, EditorWork edit, int rounds, bool roundCheckpoints)
    {
        var h = edit.Host; var start = h.Require(); var w = start.Session.World;
        if (rounds < 0 || rounds == 0 && edit.TargetRound == null || rounds > 0 && edit.TargetRound != null)
            throw new RuleViolation("editor.rounds", "请输入正整数回合数，进行中的模拟可继续或还原");
        if (rounds > 0)
        {
            int target = edit.Campaign
                ? (int)Math.Min((long)w.Round + rounds, (long)Setting(w,CampaignLimit,30) + 1)
                : checked(w.Round + rounds);
            if (edit.Campaign && edit.BeforeSimulation != null && w.Phase == TurnPhase.Finished)
                throw new RuleViolation("editor.finished", "战役已结束，请还原开局后重新模拟");
            if (edit.BeforeSimulation == null)
            {
                // Keep the chosen player as Human for campaign victory and loss rules.
                // EditorAiStep still runs normal AI for every faction, including that player.
                var simulation = edit.Campaign ? h.StartCampaignSimulation(start) : start with
                {
                    Session = start.Session with
                    {
                        World = w with
                        {
                            Factions = w.Factions.Select(f => f with { Human = false, PlayerAi = null }).ToArray()
                        }
                    }
                };
                edit.BeforeSimulation = start with { Session = start.Session.Copy() };
                h.game = simulation;
            }
            edit.TargetRound = target;
            edit.RoundCheckpoints = roundCheckpoints;
            edit.DisplayedRound = w.Round;
        }
        else if (roundCheckpoints) edit.RoundCheckpoints = true;
        var time = Stopwatch.StartNew();
        using var observer = new WorldExecutionContext(observeAllCountries: !edit.Campaign);
        // Drain events before reporting a round boundary or victory, even when
        // a chain of lines spans more than one time slice.
        bool Pending(WorldState world) => edit.Campaign &&
            (world.PendingDialogue != null || world.Phase is not (TurnPhase.Active or TurnPhase.Finished));
        int displayedRound = edit.Campaign ? edit.DisplayedRound : w.Round;
        try
        {
            // Keep the full target on the server. A client can draw this exact boundary,
            // reconnect, and continue without an AI action from the next round leaking in.
            while (h.Require().Session.World is { } next && (Pending(next) ||
                next.Round < edit.TargetRound && next.Phase != TurnPhase.Finished
                && (!edit.RoundCheckpoints || next.Round == displayedRound)))
            {
                h.EditorAiStep();
                if (time.ElapsedMilliseconds >= 300) break;
            }
        }
        catch { edit.TargetRound = null; throw; }
        var end = h.Require().Session;
        if (!Pending(end.World) && (end.World.Round >= edit.TargetRound || end.World.Phase == TurnPhase.Finished))
        {
            edit.TargetRound = null;
            if (edit.Campaign && end.World.Phase == TurnPhase.Finished)
                h.game = h.Require() with { Session = h.SettleBattle(end, custom: true) };
            return EditorView(token, edit);
        }
        if (!Pending(end.World) && edit.RoundCheckpoints && end.World.Round != displayedRound)
        {
            edit.DisplayedRound = end.World.Round;
            return EditorView(token, edit, roundCheckpoint: true);
        }
        var active = end.World.Factions.Single(f => f.Id == end.World.ActiveFaction);
        return new { done = false, revision = end.Revision, round = end.World.Round, simulatedRounds = end.World.Round - edit.FirstRound,
            targetRound = edit.TargetRound, activeFaction = active.Id, activeFactionName = active.Name };
    }
    private void EditorAiStep()
    {
        var start = Require(); var s = start.Session; var w = s.World; var rules = start.Rules;
        using var isolated = PlanningScope.BeginIsolatedExecution(w, content.Extensions.Bus, rules.Ai,
            rules.Production[w.ActiveFaction], rules.Turns, rules.Battle);
        using var conditions = content.Extensions.Bus.Scripts?.BeginScenarioConditionBatch();
        using var step = PlanningScope.BeginContentStep(content.Extensions.Bus, rules.Ai, rules.Production[w.ActiveFaction], rules.Turns, rules.Battle);
        WorldChange change;
        if (w.PendingOrderAction != null)
            change = CommandOrders.Respond(w, w.Revision, false, content.Extensions.Bus, rules.Movement, rules.Battle);
        else if (StoryPlayback.Current(w) is { } story)
        {
            var item = StoryPlayback.Step(w.Story!, story);
            var choice = item.Choices.FirstOrDefault(c => c.Condition == null || ScenarioRules.Match(w, c.Condition, content.Extensions.Bus.Scripts));
            change = StoryPlayback.Advance(w, story.Id, item.Id, choice?.Id, false, content.Extensions.Bus.Scripts);
        }
        else if (ScenarioRules.Pending(w) is { } ev)
        {
            var choice = ev.Popup!.Choices.First(c => c.Condition == null || ScenarioRules.Match(w, c.Condition, content.Extensions.Bus.Scripts));
            change = ScenarioRules.Choose(w, w.Revision, ev.Id, choice.Id, content.Extensions.Bus.Scripts);
        }
        else if (w.Phase is not (TurnPhase.Active or TurnPhase.Finished))
            change = WorldTurns.Resume(w, w.Revision, rules.Turns, w.PendingDialogue);
        else if (w.PendingDialogue != null)
            change = new(WorldEvents.Acknowledge(w, w.PendingDialogue), []);
        else
            change = WorldAi.ExecuteNextStep(w, rules.Ai, rules.Production[w.ActiveFaction], rules.Turns, rules.Battle);
        change = PrepareChange(change);
        var after = SessionActions.CommitWorld(s, s.Revision, change).State;
        if (after.World.CampaignAiEvents != null && change.Notices.Any(n => n.Kind == "event.triggered"))
            start = start with { Rules = start.Rules with { Ai = CampaignOrderRules(after.World,start.Rules.Ai) } };
        game = start with { Session = after, Notices = change.Notices };
    }
}
