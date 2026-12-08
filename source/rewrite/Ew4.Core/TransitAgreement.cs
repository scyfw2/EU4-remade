using System;
using System.Collections.Generic;
using System.Linq;

namespace Ew4.Core;

public sealed record TransitAgreement(string Host,int Port,int Turns);
public sealed record TransitOffer(int Cell,string Name,int Cost,int Turns,long Stock,bool Affordable);

public static partial class TransitDiplomacy
{
    private const int Term = 10;
    private static int Cost(int port) => port < 0 ? 200 : 100;

    internal static bool Grants(WorldState w,FactionState buyer,TransitAgreement agreement) =>
        w.Factions.Any(f => f.Id==agreement.Host && !f.Defeated)
        && !WorldDiplomacy.Hostile(w,buyer.Id,agreement.Host,w.DiplomacyNeutralCamps)
        && (agreement.Port < 0 || w.Cells[agreement.Port].Owner==agreement.Host && w.Cells[agreement.Port].BuildingKind=="port");

    private static bool Eligible(WorldState w,FactionState buyer,FactionState host) =>
        w.RegionalSupply && !buyer.Defeated && !host.Defeated && buyer.Id!=host.Id &&
        w.Phase==TurnPhase.Active && w.ActiveFaction==buyer.Id && w.Outcome==BattleOutcome.Continue &&
        w.PendingDialogue==null && w.PendingOrderAction==null && StoryPlayback.Current(w)==null && !PlayerAi.Pending(w) &&
        !WorldDiplomacy.Hostile(w,buyer.Id,host.Id,w.DiplomacyNeutralCamps);

    public static IEnumerable<TransitOffer> Offers(WorldState w,FactionState buyer,FactionState host)
        => buyer.Human ? ContractOffers(w,buyer,host) : Enumerable.Empty<TransitOffer>();

    private static IEnumerable<TransitOffer> ContractOffers(WorldState w,FactionState buyer,FactionState host)
    {
        if (!Eligible(w,buyer,host)) yield break;
        TransitOffer Offer(int cell,string name) => new(cell,name,Cost(cell),
            buyer.Transit.FirstOrDefault(t=>t.Host==host.Id && t.Port==cell)?.Turns ?? 0,
            buyer.PortCargo.GetValueOrDefault(cell),buyer.Resources.Money>=Cost(cell) && host.Resources.Money<=long.MaxValue-Cost(cell));
        yield return Offer(-1,"陆地转运");
        for(int cell=0;cell<w.Cells.Count;cell++)
        {
            var port=w.Cells[cell];
            if(port.Owner==host.Id && port.BuildingKind=="port" && port.Terrain.Active && port.BuildingConstructionTurns==0)
                yield return Offer(cell,(port.Name ?? "港口")+"（"+(cell%w.Width+1)+","+(cell/w.Width+1)+"） · "+port.BuildingLevel+"级");
        }
    }

    public static WorldChange Sign(WorldState w,long revision,string actor,string? target,int port)
    {
        if(w.Revision!=revision) throw new RuleViolation("world.stale","外交局势已变化");
        var buyer=w.Factions.Single(f=>f.Id==actor);
        var host=w.Factions.FirstOrDefault(f=>f.Id==target);
        var offer=host==null ? null : Offers(w,buyer,host).FirstOrDefault(o=>o.Cell==port);
        if(offer==null || !offer.Affordable) throw new RuleViolation("supply.agreement","当前无法签约，请核对外交关系、港口和金币");
        return Purchase(w,buyer,host!,offer);
    }

    private static WorldChange Purchase(WorldState w,FactionState buyer,FactionState host,TransitOffer offer)
    {
        var term=new TransitAgreement(host.Id,offer.Cell,checked(offer.Turns+Term));
        var agreements=buyer.Transit.Where(t=>t.Host!=host.Id || t.Port!=offer.Cell).Append(term).ToArray();
        IReadOnlyDictionary<string,int> uses=buyer.TurnUses;
        if (!buyer.Human)
        {
            var updated=uses.ToDictionary(p=>p.Key,p=>p.Value);
            updated[AiPurchaseUse]=1;
            uses=updated;
        }
        var next=w with { Revision=checked(w.Revision+1), Factions=w.Factions.Select(f=>f.Id==buyer.Id
            ? f with { Resources=f.Resources with { Money=f.Resources.Money-offer.Cost },Transit=agreements,TurnUses=uses }
            : f.Id==host.Id ? f with { Resources=f.Resources with { Money=checked(f.Resources.Money+offer.Cost) } } : f).ToArray() };
        return new(RegionalFood.ReconcileChanges(w,next),new[] { new WorldNotice("diplomacy.transit",buyer.Id,offer.Cell) {Target=host.Id} });
    }

    internal static WorldState CancelInvalid(WorldState w)
    {
        if (!w.Factions.Any(f=>f.Transit.Any(t=>!Grants(w,f,t)))) return w;
        return w with { Factions=w.Factions.Select(f=>f.Transit.Count==0 ? f :
            f with { Transit=f.Transit.Where(t=>Grants(w,f,t)).ToArray() }).ToArray() };
    }

    internal static WorldState AfterSettlement(WorldState w,string owner)
    {
        var f=w.Factions.Single(x=>x.Id==owner);
        if(f.Transit.Count==0) return w;
        var next=w with { Factions=w.Factions.Select(x=>x.Id==owner ? x with {
            Transit=x.Transit.Where(t=>t.Turns>1).Select(t=>t with { Turns=t.Turns-1 }).ToArray() } : x).ToArray() };
        return f.Transit.Any(t=>t.Turns==1) ? RegionalFood.ReconcileChanges(w,next) : next;
    }
}
