using System;
using System.Linq;
using System.Text.Json;
using CoopHell;

static partial class Program
{
    static int JourneyReplay(JsonElement item)
    {
        var stream=item.Read<double[]>("stream");
        int cursor=0,round=0,frames=0;
        uint seed=item.Read<uint>("seed");
        string mode=item.Read<string>("mode");
        bool endless=mode=="endless";
        var session=endless?new Expedition(Rules,seed,()=>stream[cursor++]):new Expedition(Rules,seed);
        double dt=1.0/item.Read<int>("hz");
        foreach(var stage in item.GetProperty("rounds").EnumerateArray())
        {
            string key="journey "+seed+" "+mode+" round "+round;
            if(round++>0)Check(session.Advance(),key+" next");
            Check(session.Gate==stage.Read<int>("stage")&&session.RoomSeed==stage.Read<uint>("roomSeed"),key+" seed/room");
            Check(session.Branch?.Board.id==stage.Read<string>("branch"),key+" branch");
            var checkpoints=stage.Read<double[][]>("checkpoints");
            var awards=stage.GetProperty("awards");
            int sampled=0,claimed=0;
            var input=stage.Read<double[][]>("input");
            for(int i=0;i<input.Length;i++)
            {
                var p=input[i];
                Check(session.Phase==JourneyPhase.Play,key+" early end "+i);
                session.Tick(dt,Controls(p,0),Controls(p,1));
                if(sampled<checkpoints.Length&&checkpoints[sampled][0]==i)
                {
                    CheckFrame(new[]{(double)i,session.Complete,session.TimeLeft},checkpoints[sampled++],key+" frame "+i);
                }
                if(session.Phase==JourneyPhase.Reward)
                {
                    var reward=awards[claimed++];
                    Check(reward.Read<int>("at")==i+1,key+" award time");
                    var ids=reward.Read<string[]>("choice");
                    int count=session.Body.Parts[0].Count+session.Body.Parts[1].Count;
                    Check(!session.Claim("invalid",ids[1])&&count==session.Body.Parts[0].Count+session.Body.Parts[1].Count,key+" atomic award");
                    Check(session.Claim(ids[0],ids[1])&&!session.Claim(ids[0],ids[1]),key+" claim once");
                }
            }
            frames+=input.Length;
            Check(claimed==awards.GetArrayLength()&&sampled==checkpoints.Length,key+" samples");
            Check(session.Result==(stage.Read<bool>("won")?Outcome.Won:Outcome.Lost),key+" result");
            Check(session.Body.Mutations.SequenceEqual(stage.Read<string[]>("mutations")),key+" mutations");
            var parts=stage.Read<string[][]>("parts");
            for(int i=0;i<2;i++)Check(session.Body.Parts[i].SequenceEqual(parts[i]),key+" parts "+i);
            if(endless)
            {
                var m=session.Endless;
                Check(new[]{m.Lives,m.Wins,m.Score,m.BestWins,m.BestScore}.SequenceEqual(stage.Read<int[]>("life")),key+" scores");
            }
        }
        Check(cursor==stream.Length&&session.Phase==(endless?JourneyPhase.Over:session.Body.Restored?JourneyPhase.Restored:JourneyPhase.Normal),mode+" ending");
        Check(!session.Advance(),mode+" terminal");
        return frames;
    }
}
