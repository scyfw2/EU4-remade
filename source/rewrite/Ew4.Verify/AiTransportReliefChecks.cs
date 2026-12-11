using Ew4.Core;
using Ew4.Persistence;

internal static class AiTransportReliefChecks
{
    internal static int Run()
    {
        int count=0;
        void Check(bool ok,string label)
        {
            if (!ok) throw new InvalidOperationException("Transport relief: "+label);
            count++;
        }
        var basis=WorldChecks.Example();
        var soldier=basis.Units[1];
        var convoy=soldier with {Cell=10,RemainingMovement=6,Transport=true,VoyageDays=15,
            Combatant=soldier.Combatant with {Profile=soldier.Combatant.Profile with {Grade="0"}},
            Rations=0,Support=new(){FoodConsumption=2}};
        var ship=convoy with {Id="frigate",Cell=4,Transport=false,VoyageDays=0,Rations=160,
            Combatant=convoy.Combatant with {Profile=convoy.Combatant.Profile with {Id="blue.frigate",Category="naval"}}};
        var cells=Enumerable.Range(0,22).Select(i=>new CellState {Owner=i<20?convoy.Owner:"loser",
            Terrain=new(){Sea=i<20},BuildingKind=i==0?"port":i==20?"city":null,BuildingLevel=i is 0 or 20?1:0}).ToArray();
        var supplyCoast=cells.Select((c,i)=>i==0?c with {StoredFood=80}:c).ToArray();
        var w=basis with {Width=cells.Length,Height=1,Cells=supplyCoast,Units=[ship,convoy],Round=3,
            Factions=basis.Factions.Select(f=>f with {SupplyCapital=f.Id==convoy.Owner?0:20}).ToArray(),
            FoodRelayRules=true,PersistedSupplyStores=true,RegionalSupply=true};
        w=w with {Jurisdictions=TerritorialJurisdictions.Create(w)};
        var rules=new WorldAiRules {ExperienceLevels=new Dictionary<string,int>{{"0",0}},
            Tactics=new(){Grades=new Dictionary<string,float>{{"0",1}},
                Buildings=new Dictionary<string,AiBuildingValue>{{"city",new(100,0)},{"port",new(80,0)}}},
            LandingOrders=new Dictionary<string,int>{{convoy.Id,20}}};
        var turns=new WorldTurnRules {Buildings=[new("port",1,new(0,0,0)),new("city",1,new(0,0,0))]};
        WorldAiCommand? Relief(WorldState s) =>
            AiSupplyRoute.For(s,s.Units.Single(u=>u.Id==convoy.Id),rules,turns)!.SeekFood(20);
        var before=WorldSave.Encode(w);
        Check(Relief(w) is AiMoveCommand {Destination:8},"empty transport sails within four passable steps of an escort");
        var proposal=WorldAi.PlanUnit(w,convoy.Id,rules);
        Check(proposal.Candidates[AiPlanning.Best(proposal.Candidates)].Action is AiMoveCommand {Destination:8},
            "emergency feeding competes ahead of the nominal eastbound landing order");
        Check(WorldSave.Encode(w).SequenceEqual(before),"forecast spends no food and leaves RNG unchanged");
        var moved=WorldActions.Move(w,w.Revision,convoy.Id,8,rules.Movement).State;
        var fed=RegionalFood.Settle(moved,moved.Factions.Single(f=>f.Id==convoy.Owner),turns);
        Check(fed.Units.Single(u=>u.Id==convoy.Id) is {Rations:8,HungryTurns:0} &&
            fed.Units.Single(u=>u.Id==ship.Id).Rations==148,"chosen endpoint receives an actual land-sized package from the escort");
        var half=w with {Cells=cells.Select((c,i)=>i==0?c with {StoredFood=400}:c).ToArray(),
            Units=[ship with {Rations=40},convoy with {Rations=4}]};
        var enRoute=half with {Units=[half.Units[0],half.Units[1] with {Cell=8}]};
        Check(Relief(half) is AiMoveCommand {Destination:8} && Relief(enRoute) is AiMoveCommand {Destination:6},
            "a loading escort is excluded; the transport continues sailing toward the funded dock");
        var shut=w with {Cells=cells.Select((c,i)=>i==7 ? c with { Terrain=c.Terrain with {Active=false} } : c).ToArray()};
        Check(Relief(shut)==null,"a shore or ship across an impassable gap is no refuge");
        var shortCargo=w with {Units=[ship with {Rations=3},convoy]};
        Check(Relief(shortCargo)==null,"a hull with only return rations cannot advertise a meal");
        var comfortable=w with {Units=[ship,convoy with {Rations=30}]};
        Check(Relief(comfortable)==null,"a fully supplied expedition continues its assigned mission");
        var fort=ship with {Cell=17,Rations=40,Combatant=ship.Combatant with {
            Profile=ship.Combatant.Profile with {Id="test.fortress.1",Category="fort"}}};
        var shore=w with {Cells=cells.Select((c,i)=>i>=17?c with {Terrain=c.Terrain with {Sea=false}}:c).ToArray(),
            Units=[fort,convoy with {Cell=12}]};
        Check(Relief(shore) is AiMoveCommand {Destination:14},
            "an operational coastal fortress can provision an embarked unit");
        Check(Relief(shore with {Units=[fort with {Rations=0},shore.Units[1]]})==null,
            "an empty fortress is excluded");
        var waiting=w with {Units=[ship,convoy with {Cell=8}]};
        Check(Relief(waiting) is AiHoldCommand,"a hungry transport stays inside the only working relay until fed");
        int eta=NavalSupplyRoutes.For(w,ship.Owner).ReturnTurns(ship,_=>true)!.Value;
        var lastCrate=ship with {Rations=2*(1+eta+2)+10};
        var peer=convoy with {Id="already.waiting",Cell=6};
        Check(Relief(w with {Units=[lastCrate,peer,convoy]})==null,
            "an earlier starving recipient consumes the last transferable crate before our turn");
        var prize=w with {Units=[convoy with {Cell=19}],Cells=cells.Select((c,i)=>i==20?c with {StoredFood=80}:c).ToArray()};
        Check(Relief(prize) is AiMoveCommand {Destination:20},
            "the convoy lands immediately when capturing a coastal centre opens a real meal");
        Check(Relief(half with {Units=[half.Units[0],convoy]})==null,
            "the loading ship and a port five turns away cannot divert a transport three missed meals from confusion");
        var invasion=w with {Units=[ship,convoy with {Cell=16,Rations=8}]};
        var approach=WorldAi.PlanUnit(invasion,convoy.Id,rules);
        Check(approach.Candidates[AiPlanning.Best(approach.Candidates)].Action is AiMoveCommand {Destination:>16},
            "a transport keeps a viable landing order while its escort and port lie astern");
        var coast=cells.Select((c,i)=>i==9?c with {Terrain=c.Terrain with {Sea=false}}:c).ToArray();
        var starved=convoy with {Cell=9,HungryTurns=1,HungerPenalty=1};
        var dry=w with {Cells=coast,Units=[starved]};
        bool Boards(WorldState s,bool needsPurchase=false)
        {
            var actor=s.Units.Single(u=>u.Id==convoy.Id);
            var route=AiSupplyRoute.For(s,actor,rules,turns)!;
            return needsPurchase ? route.CanBoard(new AiStrategicCommand(s.Revision,actor.Id,10,20,true)) :
                route.CanBoard(new AiMoveCommand(s.Revision,actor.Id,10));
        }
        Check(!Boards(dry) && !Boards(dry with {Units=[starved with {Transport=false}]},true),
            "an empty departure is rejected with a purchased transport and when planning to buy one");
        var noSail=WorldAi.PlanUnit(dry,starved.Id,rules);
        Check(noSail.Candidates.All(c=>c.Action is not AiMoveCommand m || !dry.Cells[m.Destination].Terrain.Sea) &&
            noSail.Candidates.All(c=>c.Action is not AiStrategicCommand s || !dry.Cells[s.Destination].Terrain.Sea),
            "a hungry unit cannot embark into empty water via its old fixed objective or its normal candidates");
        Check(Boards(dry with {Units=[starved,ship with {Cell=12}],Cells=coast.Select((c,i)=>i==17
            ?c with {BuildingKind="port",BuildingLevel=1,StoredFood=80}:c).ToArray()}),"the convoy may embark into a real ship relay");
        var dockside=dry with {Cells=coast.Select((c,i)=>i==10?c with {BuildingKind="port",BuildingLevel=1,StoredFood=50}:c).ToArray()};
        Check(Boards(dockside),"full physical loading at a funded port permits departure");
        var strait=dry with {Cells=coast.Select((c,i)=>i==11?c with {Terrain=c.Terrain with {Sea=false},Owner="loser",
            BuildingKind="city",BuildingLevel=1,StoredFood=50}:c).ToArray()};
        Check(Boards(strait),"a starving column can cross a short strait to take a stocked, undefended city");
        Check(!Boards(strait with {Units=[starved,basis.Units[0] with {Cell=11}]}),
            "an occupied landing site cannot authorize an otherwise unsupplied departure");
        return count;
    }
}
