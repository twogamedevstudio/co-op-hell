using System;
using System.Collections.Generic;
using System.Text.Json;
using CoopHell;

static partial class Program
{
    static double[] CartFrame(CartRoom g)
    {
        double flags=0,position=0,lane=0,start=0,seq=0;
        foreach(var h in g.Hazards)
        {
            int j=h.Id+1;
            position+=h.At*j;lane+=h.Lane*j;start+=h.Windup*j;seq+=h.Index*j;
            flags+=j*((int)h.State+6*N(h.Armed)+12*N(h.Pending));
        }
        return new double[]{g.Elapsed,g.TimeLeft,g.Complete,g.Distance,g.Speed,g.Health,g.Lane,g.TargetLane,g.StopLane,
            g.Brake,g.Jump,g.Boost,g.Reset,g.Flash,g.GuardCooldown,N(g.GuardReady),g.Ram,N(g.Jumped),g.Freeze?.Remaining??0,
            (int)g.Phase,g.PhaseTime,g.Actors[0].X,g.Actors[0].Z,g.Actors[0].Board,g.Actors[1].X,g.Actors[1].Z,g.Actors[1].Board,
            flags,position,lane,start,seq};
    }
    static void CartReplay(JsonElement item)
    {
        var pair=item.Read<string[]>("pair");
        var game=new CartRoom(Rules,item.Read<uint>("seed"),BodyFor(item),pair[0],pair[1],needed:item.Read<int>("needed"),
            duration:item.Read<double>("duration"),endless:item.Read<bool>("endless"));
        double dt=1.0/item.Read<int>("hz");
        var input=item.Read<double[][]>("input");
        var expected=item.Read<double[][]>("frames");
        var events=item.Read<string[]>("events");
        var signals=item.Read<string[]>("signals");
        var sounds=new List<string>();game.Sound+=sounds.Add;
        var emitted=new List<string>();game.Signal+=(s,i)=>emitted.Add(s);
        string key="cart "+item.Read<string>("mode")+" "+string.Join("/",pair);
        for(int k=0;k<input.Length;k++)
        {
            var p=input[k];
            sounds.Clear();emitted.Clear();game.Tick(dt,Controls(p,0),Controls(p,1));
            string context=key+" frame "+k;
            CheckFrame(CartFrame(game),expected[k],context);
            Check(signals[k]==string.Join(",",emitted),context+" events JS="+signals[k]+" C#="+string.Join(",",emitted));
            Check(events[k]==string.Join(",",sounds),context+" sounds JS="+events[k]+" C#="+string.Join(",",sounds));
            Count++;
        }
        Check(game.Result==(item.Read<string>("outcome")=="win"?Outcome.Won:Outcome.Lost),key+" result");
    }
}
