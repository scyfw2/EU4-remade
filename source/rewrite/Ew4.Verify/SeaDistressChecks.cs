using Ew4.Core;
using Ew4.Persistence;

internal static class SeaDistressChecks
{
    internal static int Run()
    {
        int checks=0;
        void Check(bool yes,string message)
        {
            if (!yes) throw new InvalidOperationException("Stranded fleet: "+message);
            checks++;
        }
        var ai=new WorldAiRules();
        var turns=new WorldTurnRules { Buildings=[new("port",1,new(0,0,0)),new("city",1,new(0,0,0))] };
        var basis=WorldChecks.Example();
        var owner=basis.ActiveFaction;
        var cells=Enumerable.Range(0,18).Select(i=>new CellState { Terrain=new() {Sea=i<16},
            Owner=i is 0 or 11 or 16 ? owner : null,
            BuildingKind=i==0 ? "port" : i==16 ? "city" : null, BuildingLevel=i is 0 or 16 ? 1 : 0 }).ToArray();
        var c=basis.Units[1].Combatant with { Morale=-3 };
        var patient=basis.Units[1] with { Id="patient",Cell=11,Transport=true,VoyageDays=15,
            Combatant=c,Support=new() {FoodConsumption=1},Morale=new(0,0,-3),HungryTurns=3,HungerPenalty=3 };
        var w=basis with { Width=18,Height=1,Cells=cells,Round=2,Units=[patient],RegionalSupply=true,
            FoodRelayRules=true,PersistedSupplyStores=true,Factions=basis.Factions.Select(f=>f with {Human=false}).ToArray() };
        w=w with {Jurisdictions=TerritorialJurisdictions.Create(w)};
        WorldState Close(WorldState input) => SeaDistress.EndFaction(input,turns,ai,[]);
        var history=w;
        for(int count=1; count<=9; count++)
        {
            history=Close(history with {Round=w.Round+count-1});
            Check(history.Units.Single().UnrelievedSeaTurns==count,"one count per unassisted owner turn");
            Check(Close(history).Units.Single().UnrelievedSeaTurns==count,"checking the same owner turn is idempotent");
            if (count==5) history=WorldSave.Decode(WorldSave.Encode(history),"fixture.1");
        }
        history=history with {Round=history.Round+1};
        var atRisk=history.Units.Single();
        var last=WorldTurns.EndTurn(history,history.Revision,turns,ai);
        Check(!last.State.Units.Any(u=>u.Id==patient.Id) && last.State.RetiredScenarioUnits.Contains(patient.Id) &&
            last.Notices.Count(n=>n.Kind=="unit.disbanded_unrelieved")==1 && last.State.Cells[11].Owner==null,
            "ordinary end of turn retires the isolated unit on turn ten and clears unoccupied water");
        Check(last.State.Factions.Single(f=>f.Id==owner).Resources == history.Factions.Single(f=>f.Id==owner).Resources,
            "unreachable stores do not produce a home-front refund");
        var human=Close(history with { Factions=history.Factions.Select(f=>f.Id==owner ? f with {Human=true} : f).ToArray() });
        Check(human.Units.Single().UnrelievedSeaTurns==0,"a human faction keeps its unit even with an old counter");
        var healthy=Close(history with {Units=[atRisk with {Morale=new(),HungryTurns=0,HungerPenalty=0}]});
        Check(healthy.Units.Single().UnrelievedSeaTurns==0,"recovery resets the streak");
        var combatOnly=Close(history with {Units=[atRisk with {Morale=new(-3,3,-3)}]});
        Check(combatOnly.Units.Single().UnrelievedSeaTurns==0,"unrelated combat confusion cannot retire a unit");
        var land=Close(history with {Units=[atRisk with {Cell=16,Transport=false}]});
        Check(land.Units.Single().UnrelievedSeaTurns==0,"unit that has reached land is safe from sea attrition");
        var naval=atRisk with {Transport=false,VoyageDays=0,Combatant=c with {Profile=c.Profile with {Category="naval"}}};
        var afloat=Close(history with {Units=[naval]});
        Check(afloat.Units.Count==0,"a starving warship is subject to the same ten-turn deadline");
        var officer=atRisk with {CommanderId="admiral",CommanderBase=new(c,atRisk.Support)};
        var commanded=Close(history with {Units=[officer],Commanders=[new() {Id="admiral",Owner=owner}]});
        Check(commanded.Units.Count==0 && !commanded.Commanders.Single().Withdrawn,"officer remains available after retirement");
        var dock=atRisk with {Cell=0};
        var funded=history.Cells.Select((site,i)=>i==0 ? site with {StoredFood=20} : site).ToArray();
        var direct=Close(history with {Units=[dock],Cells=funded});
        Check(direct.Units.Single().UnrelievedSeaTurns==0 && direct.Cells[0].StoredFood==20,
            "a payable meal in port averts retirement without spending the live port store in a forecast");
        var tender=naval with {Id="tender",Cell=2,Morale=new(),Combatant=naval.Combatant with {Morale=0},
            HungryTurns=0,HungerPenalty=0,RemainingMovement=4,Rations=80,UnrelievedSeaTurns=0,LastUnrelievedSeaRound=0};
        var available=history with {Units=[atRisk,tender],Cells=funded};
        Check(!Close(available).Units.Any(u=>u.Id==atRisk.Id),"a possible but unaccepted sortie cannot reset the deadline");
        var underway=available with {Units=[atRisk,tender with {ReliefRecipient=atRisk.Id,ReliefPort=0}]};
        var stayed=Close(underway);
        Check(stayed.Units.First(u=>u.Id==atRisk.Id).UnrelievedSeaTurns==0,"executable assigned rescue on turn ten saves the unit");
        var lost=Close(stayed with {Round=stayed.Round+1,Units=stayed.Units.Where(u=>u.Id!=tender.Id).ToArray()});
        Check(lost.Units.Single().UnrelievedSeaTurns==1,"loss of the escort starts a new unassisted streak");
        return checks;
    }
}
