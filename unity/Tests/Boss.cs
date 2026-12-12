using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using CoopHell;

static partial class Program
{
    static double[] BattleFrame(BossRoom g,string[] forms)
    {
        var fields=new List<double>{(int)g.Phase,g.Elapsed,g.TimeLeft,g.Stage,g.Rotation,g.VisitTime,g.VisitLimit,
            g.Total,g.Freeze.Remaining,g.Freeze.Charges[0],g.Freeze.Charges[1],g.Freeze.Owner,
            Array.IndexOf(forms,g.Forms[0]),Array.IndexOf(forms,g.Forms[1]),g.FixSeat,g.SpellTime,g.FixAge,
            N(g.Holding),g.EndTime,N(g.Restored),g.Phase==BattlePhase.Closing||g.Phase==BattlePhase.Turn?g.Progress:0};
        foreach(var s in g.Sectors)fields.AddRange(new[]{s.Mode,s.Complete,s.Visits,N(s.Sealed),s.Elapsed});
        fields.AddRange(new double[]{g.Parked,g.Rotations,g.Rewrites,g.Played});
        foreach(var s in g.Sectors)fields.Add(Array.FindIndex(Rules.boards,b=>b.id==s.Branch?.Board.id));
        return fields.ToArray();
    }
    static void BossReplay(JsonElement item)
    {
        var pair=item.Read<string[]>("pair");var body=BodyFor(item);
        var forms=item.Read<string[]>("allForms");
        var game=new BossRoom(Rules,item.Read<uint>("seed"),body,item.Read<string[]>("branches"),
            pair[0],pair[1],item.Read<bool>("endless"),item.Read<double>("duration"));
        var sounds=new List<string>();game.Sound+=sounds.Add;
        double dt=1.0/item.Read<int>("hz");
        var input=item.Read<double[][]>("input");
        var expected=item.Read<double[][]>("frames");
        var events=item.Read<string[]>("events");
        string run="witch "+item.GetProperty("seed")+" "+item.Read<string>("mode")+" "+string.Join("/",pair);
        Check(!game.Resume(),run+" unexpected early reward");
        for(int k=0;k<input.Length;k++)
        {
            var p=input[k];sounds.Clear();
            if(game.Phase==BattlePhase.Reward)
            {
                int time=0;
                for(int i=0;i<2;i++)
                {
                    var part=Rules.parts.FirstOrDefault(part=>!body.Has(i,part.id));
                    if(part!=null)body.Grant(i,part.id);
                    else time+=5;
                }
                Check(game.Resume(time)&&!game.Resume(time),run+" reward idempotence");
            }
            game.Tick(dt,Controls(p,0),Controls(p,1));
            string context=run+" frame "+k+" room "+game.Stage+" "+game.Phase;
            CheckFrame(BattleFrame(game,forms),expected[k],context);
            Check(events[k]==string.Join(",",sounds),context+" sounds JS="+events[k]+" C#="+string.Join(",",sounds));
            Count++;
        }
        Check(game.Result==(item.Read<string>("outcome")=="win"?Outcome.Won:Outcome.Lost),run+" result");
        Check(game.Tick(.25,default,default)==game.Result&&game.Phase!=BattlePhase.Reward,run+" terminal");
    }
}
