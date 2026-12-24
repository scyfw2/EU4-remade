using System.Buffers.Binary;
using System.Text;
using Ew4.Core;
using Ew4.Legacy;

namespace Ew4.Client;

public sealed partial class ClientContent
{
    // Virtual templates use the normal campaign loader, including its technology, turn
    // rules and save format. They have no entry in the shipped campaign progression.
    internal const string BlankPrefix = "editor-board-";
    internal static readonly (string Map, string Name)[] CampaignBoards = [
        ("europe", "欧洲"), ("america", "美洲"), ("eastasia", "亚洲大地图"),
        ("atlaseaeast", "东亚"), ("atlaseasouth", "南洋")
    ];
    private readonly System.Collections.Concurrent.ConcurrentDictionary<string, LegacyBattle> editorBoards = new();
    private LegacyBattle BlankBoard(string id)
    {
        string map = id[BlankPrefix.Length..];
        int key = MapNames.Single(m => m.Value == map).Key;
        var region = Maps[key];
        var records = new Dictionary<string,byte[]>(StringComparer.Ordinal);
        LegacySite[] bridges = [];
        // Preserve actual technologies, colours and unit variants, including regional powers.
        var templates = new[] { "conquest1", "conquest2", "conquest3", "conquest4", "conquest5", "conquest6" }
            .Concat(new[] { "conquestfareast", "conquestnanyang" }.Select(prefix => Scenarios
                .Where(s => s.Id.StartsWith(prefix, StringComparison.Ordinal))
                .OrderByDescending(s => int.TryParse(s.Id.AsSpan(prefix.Length), out int n) ? n : 0)
                .Select(s => s.Id).FirstOrDefault()));
        foreach (var template in templates)
        {
            if (template == null || !Scenarios.Any(s => s.Id == template)) continue;
            var source = Battle(template);
            // Bridges are scenario sites, not terrain. Keep a single layout rather
            // than overlaying the mutually different crossings of several eras.
            if (source.MapId == key)
            {
                var crossings = source.EffectiveSites.Where(s => s.BridgeEdges != 0
                    && s.Cell >= 0 && s.Cell < region.Cells.Count && s.Cell <= short.MaxValue).ToArray();
                if (crossings.Length > bridges.Length) bridges = crossings;
            }
            byte[] raw = source.SectionBytes("factions");
            for (int i = 0; i < source.Factions.Count; i++)
            {
                var f = source.Factions[i];
                string country = Countries.Canonical(f.CountryId);
                if (records.ContainsKey(country) || Encoding.UTF8.GetByteCount(f.CountryId) >= 16) continue;
                var row = raw.AsSpan(i * 180, 180).ToArray();
                row.AsSpan(24,16).Clear();
                Encoding.UTF8.GetBytes(f.CountryId, row.AsSpan(24,16));
                records.Add(country, row);
            }
        }
        if (records.Count < 2) throw new RuleViolation("editor.countries", "缺少可用的国家模板");
        var preferred = map switch
        {
            "america" => new[]{"usa","gbr"}, "europe" => new[]{"pru","fra"},
            _ => new[]{"qin","jap","gbr"}
        };
        var tags = preferred.Where(records.ContainsKey).Concat(records.Keys.Order(StringComparer.Ordinal)).Distinct().ToArray();
        using var output = new MemoryStream();
        using var writer = new BinaryWriter(output);
        int[] header = [2,key,0,0,region.Width,region.Height,tags.Length,bridges.Length,0,0,0,1,30,15,0,0,0,0];
        foreach (int value in header) writer.Write(value);
        for (int i=0;i<tags.Length;i++)
        {
            var row=records[tags[i]];
            row.AsSpan(0,12).Clear();
            BinaryPrimitives.WriteInt32LittleEndian(row.AsSpan(12), i==0 ? 0 : 1);
            BinaryPrimitives.WriteInt32LittleEndian(row.AsSpan(16), i==0 ? 1 : 2);
            BinaryPrimitives.WriteInt32LittleEndian(row.AsSpan(20), 2);
            BinaryPrimitives.WriteSingleLittleEndian(row.AsSpan(56),1f);
            BinaryPrimitives.WriteSingleLittleEndian(row.AsSpan(60),0f);
            writer.Write(row);
        }
        writer.Write(Enumerable.Repeat((byte)255, region.Width*region.Height).ToArray());
        foreach (var bridge in bridges)
        {
            // LegacySite is 16 bytes. Reset the town, facilities and objective
            // fields even when the source bridge shared a hex with a city.
            writer.Write((short)bridge.Cell);
            writer.Write((short)-1);
            writer.Write(new byte[] { 255, 0, 0, 0, 255, 255, 0, 255,
                bridge.BridgeStyle0, bridge.BridgeStyle1, bridge.BridgeStyle2, 0 });
        }
        return LegacyBattle.Read(output.ToArray());
    }
}
