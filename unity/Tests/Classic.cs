using System;
using System.Collections.Generic;
using System.Text.Json;
using CoopHell;

static partial class Program
{
    static double[] RoomState(ClassicRoom r)
    {
        var result=new List<double>{r.Elapsed,r.TimeLeft,r.Complete,
            r.Players[0].X,r.Players[0].Y,r.Players[1].X,r.Players[1].Y,r.Freeze?.Remaining??0};
        if(r is ForgeRoom f)
        {
            result.AddRange(new[]{f.Flash,N(f.Turning),f.Angle,f.Spin,f.Direction,
                f.Handle(0).X,f.Handle(0).Y,f.Handle(1).X,f.Handle(1).Y,
                f.Station(0).X,f.Station(0).Y,f.Station(1).X,f.Station(1).Y,
                f.Progress[0],f.Progress[1],f.Cinders.Count,f.Overheat});
        }
        else if(r is PrisonRoom p)
        {
            result.AddRange(new[]{p.KeysFound,p.Pairs,p.Armed[0],p.Armed[1],p.RetryAt,p.Hot});
            foreach(var path in p.Trails)result.AddRange(new[]{path.Next,N(path.Active),N(path.Done)});
            result.AddRange(new[]{(int)p.Phase,p.WardenAge,p.Guesses});
            if(p.Phase!=PrisonRoom.WardenStep.Waiting)foreach(var g in p.Ghosts)
                result.AddRange(new[]{g.Slot,g.Position.X,g.Position.Y,N(g.Lit)});
        }
        return result.ToArray();
    }
    static Body BodyFor(JsonElement item)
    {
        var body=new Body(Rules);
        var mutations=item.Read<string[]>("mutations");
        var parts=item.Read<string[][]>("parts");
        for(int i=0;i<2;i++)
        {
            body.Mutations[i]=mutations[i];
            foreach(var id in parts[i])body.Grant(i,id);
        }
        return body;
    }
    static void CheckFrame(double[] actual,double[] expected,string context)
    {
        Check(actual.Length==expected.Length,context+" fields "+actual.Length+"/"+expected.Length);
        for(int i=0;i<actual.Length;i++)
            if(!double.IsFinite(actual[i])||Math.Abs(actual[i]-expected[i])>1e-6)
                throw new Exception(context+" field "+i+" JS="+expected[i]+" C#="+actual[i]);
    }
    static InputFrame Controls(double[] p,int i)
    {
        i*=5;
        return new InputFrame(p[i],p[i+1],p[i+2]>0,p[i+3]>0,p[i+4]>0);
    }
    static void ClassicReplay(JsonElement item)
    {
        var pair=item.Read<string[]>("pair");
        var body=BodyFor(item);
        int needed=item.Read<int>("needed");
        double duration=item.Read<double>("duration"),dt=1.0/item.Read<int>("hz");
        uint seed=item.Read<uint>("seed");
        ClassicRoom game=item.Read<int>("stage")==1?
            new ForgeRoom(Rules,seed,body,pair[0],pair[1],false,needed,duration):
            new PrisonRoom(Rules,seed,body,pair[0],pair[1],false,needed,duration);
        var input=item.Read<double[][]>("input");
        var expected=item.Read<double[][]>("frames");
        var events=item.Read<string[]>("events");
        var sounds=new List<string>();game.Sound+=sounds.Add;
        string key=item.Read<string>("id")+" "+item.Read<string>("mode")+" "+string.Join("/",pair);
        for(int k=0;k<input.Length;k++)
        {
            var p=input[k];
            sounds.Clear();game.Tick(dt,Controls(p,0),Controls(p,1));
            string context=key+" frame "+k;
            CheckFrame(RoomState(game),expected[k],context);
            Check(events[k]==string.Join(",",sounds),context+" sounds JS="+events[k]+" C#="+string.Join(",",sounds));
            Count++;
        }
        Check(game.Result==(item.Read<string>("outcome")=="win"?Outcome.Won:Outcome.Lost),key+" result");
    }
}
