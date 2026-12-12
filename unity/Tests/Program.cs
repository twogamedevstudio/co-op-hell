using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Text.Json;
using CoopHell;

static partial class Program
{
    static readonly JsonSerializerOptions Options = new JsonSerializerOptions { IncludeFields=true };
    static Rules Rules;
    static int Count;
    static void Check(bool valid,string where)
    {
        if(!valid) throw new Exception("Mismatch: "+where);
    }
    static T Read<T>(this JsonElement item, string key)
    {
        return item.GetProperty(key).Deserialize<T>(Options);
    }
    static double N(bool yes) { return yes ? 1 : 0; }
    static double[] State(Match m)
    {
        var data=new List<double>{m.Complete,m.Elapsed,m.TimeLeft,m.Flash,m.Done??-1,
            m.First.X,m.First.Y,m.Second.X,m.Second.Y};
        var a=m.Crane;var b=m.Drum;var c=m.Duck;var d=m.Cake;
        switch(m.Board.id)
        {
            case "lanternLabyrinth":
                var l=m.Lantern;
                data.AddRange(new double[]{N(l.On),l.Direction.X,l.Direction.Y,l.Cool});
                foreach(var r in l.Cores)data.AddRange(new double[]{
                    r.At.X,r.At.Y,r.Target.X,r.Target.Y,r.Speed,N(r.Lit),r.LitAt??-1,r.CutAt??-1,r.MissAt??-1});
                break;
            case "steamSluice":
                var u=m.Sluice;
                data.AddRange(new double[]{u.CoolSlash,u.CoolSplash,u.Charge});
                foreach(var r in u.Bolts)data.AddRange(new double[]{
                    r.X,r.CoolUntil,N(r.Hissed),N(r.Cut),r.CooledAt??-1,r.CutAt??-1,r.HotAt??-1});
                break;
            case "shieldVolley":
                var v=m.Volley;
                data.AddRange(new double[]{v.Active,v.Cool,v.Stun[0],v.Stun[1],v.Raise,N(v.Up),N(v.Covering),
                    N(v.Hidden),N(v.Turn),N(v.Perfect),v.RaisedAt??-1,v.TurnedAt??-1,v.Shelter.X,v.Shelter.Y});
                foreach(var t in v.Turrets)data.AddRange(new double[]{t.At.X,t.HP,(int)t.Phase,t.Since,t.Shot,t.HitAt??-1,t.DownAt??-1});
                break;
            case "sledGale":
                var sled=m.Sled;
                data.AddRange(new double[]{sled.Next,sled.Cool,sled.At.X,sled.At.Y,sled.Heading,sled.Velocity.X,sled.Velocity.Y,
                    N(sled.Braking),N(sled.Thrusting),sled.DazedUntil,sled.GustAt??-1,sled.BumpAt??-1,sled.BrakeAt??-1,sled.HazardY??-1,
                    sled.HazardY.HasValue?sled.HazardDirection:-1,sled.RouteAt});
                break;
            case "barrelBlast":
                var barrel=m.Barrel;
                data.AddRange(new double[]{barrel.Order[0],barrel.Order[1],barrel.Order[2],barrel.Target,barrel.Cool,
                    barrel.WalkVelocity.X,barrel.WalkVelocity.Y,N(barrel.Broken[0]),N(barrel.Broken[1]),N(barrel.Broken[2]),
                    barrel.Velocity.X,barrel.Velocity.Y,N(barrel.Rolling),barrel.Charge,N(barrel.Lit),barrel.LitAt??-1,barrel.LaunchedAt??-1,
                    barrel.BonkAt??-1,barrel.SnuffAt??-1,barrel.Aim.X,barrel.Aim.Y,barrel.Guard?.X??-1,barrel.Guard?.Direction??-1,barrel.Guard?.HitAt??-1});
                break;
            case "ghostTether":
                var rope=m.Rope;
                data.AddRange(new double[]{rope.Need,rope.Cool,rope.Velocity.X,rope.Velocity.Y,N(rope.Taut),rope.Grip,rope.RecoverUntil,
                    rope.TautAt??-1,rope.SlackAt??-1,rope.SnapAt??-1});
                foreach(var g in rope.Ghosts)data.AddRange(new double[]{g.At.X,g.At.Y,g.Target.X,g.Target.Y,N(g.Cursed),
                    N(g.Snared),g.Fraction,g.SnaredAt??-1,g.DeadAt??-1,g.RespawnAt??-1,g.Angle,g.Spin});
                break;
            case "magnetCrane":
                data.AddRange(new double[]{a.X,a.Y,a.Goal,N(a.Carry),N(a.InRange),N(a.Nest),N(a.Accept),a.Drop??-1,N(a.Landed),a.Tries});break;
            case "ghostDrum":
                data.AddRange(new double[]{b.Mallet,b.Travel,b.Swing,b.Power,N(b.Flying),b.Hit,N(b.Echo),N(b.OnBeat)});break;
            case "duckParade":
                data.AddRange(new double[]{c.Goal,c.Home,c.Slip,N(c.Open),N(c.Dry),c.SafeTime,c.Soaked,c.Checkpoint,c.Wind,c.Unfurl,c.Whistle});break;
            case "cakeFlight":
                data.AddRange(new double[]{d.Goal,d.X,d.Y,d.Bake,d.Air,N(d.Flying),N(d.Landed),d.Flipped,N(d.Glide),d.OpenTime,d.Lift,N(d.Reflipped)});break;
        }
        return data.ToArray();
    }
    static void Replay(JsonElement item)
    {
        var pair=item.Read<string[]>("pair");
        var id=item.Read<string>("id");
        var board=Rules.GetBoard(id);
        var body=new Body(Rules,board.cycle);
        var parts=item.Read<string[][]>("parts");
        for(int i=0;i<2;i++)
        {
            if(pair[i]!="sword"&&pair[i]!="wand")body.Mutations[i]=pair[i];
            foreach(var part in parts[i])body.Grant(i,part);
        }
        var game = new Match(Rules,id,item.Read<uint>("seed"),body,pair[0],pair[1],
            item.Read<bool>("boss"),item.Read<int>("needed"),item.Read<double>("duration"));
        double step=1.0/item.Read<int>("hz");
        var input=item.Read<double[][]>("input");
        var expected=item.Read<double[][]>("frames");
        var events=item.Read<string[]>("events");
        var sounds=new List<string>();game.Sound+=sounds.Add;
        for(int k=0;k<input.Length;k++)
        {
            var p=input[k];
            var first=new InputFrame(p[0],p[1],p[2]>0,p[3]>0,p[4]>0);
            var second=new InputFrame(p[5],p[6],p[7]>0,p[8]>0,p[9]>0);
            sounds.Clear();game.Tick(step,first,second);
            var actual=State(game);var want=expected[k];
            string context=id+" "+item.Read<string>("mode")+" frame "+k;
            Check(want.Length==actual.Length,context+" fields");
            for(int i=0;i<want.Length;i++)
            {
                if(Math.Abs(want[i]-actual[i])>1e-6||!double.IsFinite(actual[i]))
                    throw new Exception(context+" field "+i+" JS="+want[i]+" C#="+actual[i]);
            }
            Check(events[k]==string.Join(",",sounds),context+" sounds JS="+events[k]+" C#="+string.Join(",",sounds));
            Count++;
        }
        Check(game.Result==(item.Read<string>("outcome")=="win"?Outcome.Won:Outcome.Lost),id+" outcome");
    }
    static void StoryTest(JsonElement item)
    {
        var story=new Story(Rules,item.Read<uint>("seed"));
        Check(story.Body.Cycle==item.Read<int>("cycle"),"cycle");
        foreach(var gate in item.GetProperty("expected").EnumerateArray())
        {
            int i=story.Stage;
            Check(story.StageSeed==gate.Read<uint>("stageSeed"),"gate seed");
            story.FinishGate(gate.Read<bool>("success"),Rules.parts[i].id,Rules.parts[4-i].id);
            Check(story.Played[i]==gate.Read<string>("branch"),"board at gate "+i);
            Check(story.Body.Mutations.SequenceEqual(gate.Read<string[]>("mutations")),"mutation at gate "+i);
        }
        var count=story.Body.Parts[0].Count;
        story.SealReward("torso","leftArm");
        story.RetryBoss();
        Check(story.StageSeed==item.Read<uint>("bossSeed")&&story.Body.Parts[0].Count==count&&story.Sealed==0,"boss rollback");
        foreach(var seal in item.GetProperty("seals").EnumerateArray())
        {
            var picks=seal.Read<string[]>("choices");
            Check(story.SealReward(picks[0],picks[1])==seal.Read<int>("seconds"),"seal bonus");
            Check(story.Body.Parts.Sum(p=>p.Count)==seal.Read<int>("count"),"recovered pieces");
        }
        Check(story.Complete&&story.TrueEnding==item.Read<bool>("restored"),"final ending");
        bool duplicate=false;
        try{story.SealReward(null,null);}catch(InvalidOperationException){duplicate=true;}
        Check(duplicate,"duplicate seal blocked");
    }
    static int EndlessTest(JsonElement item)
    {
        var values=new Queue<double>(item.Read<double[]>("stream"));
        var loop=new Endless(Rules,values.Dequeue);
        var body=new Body(Rules);
        foreach(var round in item.GetProperty("rounds").EnumerateArray())
        {
            var next=loop.Next();
            Check(loop.Next()==null,"second draw while active");
            Check(next.stage==round.Read<int>("stage")&&next.branch==round.Read<string>("branch"),"draw "+loop.Number);
            Check(next.forms.SequenceEqual(round.Read<string[]>("forms")),"forms");
            Check(next.duration==round.Read<int>("duration")&&next.needed==round.Read<int>("needed"),"clock");
            var boss=round.Read<string[]>("bossBranches");
            Check(boss==null?next.bossBranches==null:boss.SequenceEqual(next.bossBranches),"boss memory");
            var losses=loop.Finish(round.Read<bool>("win"),body,round.Read<bool>("assisted"));
            Check(losses.SequenceEqual(round.Read<string[]>("losses")),"lost part");
            var give=round.Read<string[]>("give");
            body.Grant(0,give[0]);body.Grant(1,give[1]);
            Check(loop.Wins==round.Read<int>("cleared")&&loop.Score==round.Read<int>("score"),"score");
            Check(loop.Lives==round.Read<int>("lives")&&loop.Over==round.Read<bool>("over"),"lives");
            Check(loop.BestScore==round.Read<int>("best")&&loop.BestWins==round.Read<int>("bestWins")&&
                loop.Record==round.Read<bool>("record"),"records");
        }
        Check(values.Count==0&&loop.Over&&loop.Next()==null,"endless termination");
        return loop.Number;
    }
    static void ReelTest()
    {
        var book=Rules.storyboard;
        foreach(ReelKind kind in Enum.GetValues<ReelKind>())
        foreach(bool reduced in new[]{false,true})
        {
            var reel=new StoryReel(book,kind,reduced);
            var cues=new List<string>();
            reel.Signal+=cues.Add;
            int expected=0;
            for(int index=0;index<reel.Count;index++)
            {
                var shot=reel.Current;
                Check(reel.Index==index&&!reel.Ended,"sequence "+kind+" "+index);
                if(reel.IsCard)
                {
                    reel.Tick(100000);Check(!reel.Ended&&reel.IsCard,"card must wait");
                    reel.Press();break;
                }
                Check(shot.beats!=null&&shot.beats.Length>0,"word data");
                double before=reel.SetTime;
                reel.Paused=true;reel.Tick(500);reel.Press();
                Check(reel.SetTime==before&&reel.Index==index,"pause reel");
                reel.Paused=false;
                foreach(var word in shot.beats)
                {
                    double dt=word.at-reel.Elapsed;
                    Check(dt>=0&&word.at+word.hold<=shot.dwell&&word.pitch>0,"word time "+shot.id);
                    reel.Tick(dt);
                    Check(reel.Mouth==word&&reel.Spoken.Contains(word.word),"word "+shot.id);
                }
                Check(shot.line==reel.Spoken,"line transcription");
                reel.Tick(shot.dwell-reel.Elapsed);
                expected+=shot.signals.Length;
                Check(cues.Count==expected,"missed cue "+shot.id);
                if(reel.Fading)
                {
                    int fade=shot.fadeOut>0?shot.fadeOut:book.titleFade;
                    reel.Tick(fade*.5);Check(reel.Fade==.5,"half fade");reel.Tick(fade*.5);
                }
                if(!reel.Ended&&shot.set!=null&&shot.set==reel.Current.set)
                    Check(reel.SetTime==before+shot.dwell,"continuous camera");
            }
            Check(reel.Ended,"terminal shot");
            if(kind==ReelKind.Restored)Check(cues.SequenceEqual(new[]{"five","whisper"}),"restored applause");
            if(kind==ReelKind.Normal)Check(cues.SequenceEqual(new[]{"clink"}),"object clink");
        }
        var manual=new StoryReel(book,ReelKind.Intro){Auto=false};
        manual.Tick(60000);Check(manual.Index==0,"manual advance");
        while(manual.Current.id!="cast")manual.Press();
        manual.Press();
        Check(manual.Transformed&&manual.Artwork==book.clearedThrone,"spell reveal");
        manual.Press();Check(manual.Current.id=="witch-taunt","leave cast");
        manual.Skip();Check(manual.Ended,"skip reel");
    }
    static void GateTest()
    {
        var held=new InputFrame(0,0,true,false);
        var gate=new ReadyGate(Rules);
        var cues=new List<string>();gate.Sound+=cues.Add;
        for(int i=0;i<120;i++)Check(!gate.Tick(1.0/60,held,default),"solo gate");
        for(int i=0;i<32;i++)Check(!gate.Tick(1.0/60,default,held),"opposite gate");
        Check(gate.Fill[0]==0&&gate.Fill[1]>0,"gate drain");
        for(int i=0;i<54;i++)Check(!gate.Tick(1.0/60,held,held),"gate release delay");
        Check(gate.Unlocked&&gate.Tick(.33,default,default),"open after release");
        Check(gate.Tick(.50,held,held)&&string.Join(" ",cues)=="confirm confirm confirm pinLock","no duplicate lock");
        var low=new ReadyGate(Rules);
        for(int i=0;i<8;i++)Check(!low.Tick(.1,held,held,true),"reduced motion still needs both players");
        Check(low.Tick(.1,held,held,true),"reduced gate opens immediately");
    }
    static void Main(string[] args)
    {
        using var payload=JsonDocument.Parse(File.ReadAllBytes(args[0]));
        var root=payload.RootElement;
        Rules=root.Read<Rules>("rules");Rules.Validate();ReelTest();GateTest();
        var raw=root.GetProperty("duets").GetBytesFromBase64();
        var takes=MatchExample.Parse(Rules,raw);
        foreach(var clip in takes)clip.Verify(Rules);
        Check(takes.Length==15,"recordings cover all pairs");
        raw[0]=0;
        try{MatchExample.Parse(Rules,raw);Check(false,"reject invalid recordings");}catch(InvalidDataException){}
        Console.WriteLine("PASS | "+takes.Length+" Unity duet demonstrations, "+takes.Sum(t=>t.Count)+" ticks.");
        var bossTakes=MatchExample.ParseWitch(Rules,root.GetProperty("witchDuets").GetBytesFromBase64());
        Check(bossTakes.Length==6,"recordings cover the classic and all five witch practices");
        for(int i=0;i<bossTakes.Length;i++)bossTakes[i].VerifyWitch(Rules,i);
        Console.WriteLine("PASS | "+bossTakes.Length+" Unity witch rehearsals, "+bossTakes.Sum(t=>t.Count)+" ticks.");
        foreach(var item in root.GetProperty("network").EnumerateArray())NetworkTest(item);
        int rounds=0;
        foreach(var item in root.GetProperty("stories").EnumerateArray())StoryTest(item);
        foreach(var item in root.GetProperty("endless").EnumerateArray())rounds+=EndlessTest(item);
        foreach(var item in root.GetProperty("sessions").EnumerateArray())Replay(item);
        foreach(var item in root.GetProperty("rooms").EnumerateArray())ClassicReplay(item);
        foreach(var item in root.GetProperty("carts").EnumerateArray())CartReplay(item);
        foreach(var item in root.GetProperty("bosses").EnumerateArray())BossReplay(item);
        int frames=0;
        foreach(var item in root.GetProperty("journeys").EnumerateArray())frames+=JourneyReplay(item);
        Console.WriteLine($"PASS | {root.GetProperty("journeys").GetArrayLength()} end-to-end expeditions, {frames} input pairs, including boss retry and survival high score.");
        Console.WriteLine($"PASS | JS/C# | 8 story reels, {root.GetProperty("stories").GetArrayLength()} routes, {rounds} endless rounds, {root.GetProperty("sessions").GetArrayLength()} branch replays, {root.GetProperty("rooms").GetArrayLength()} forge/prison, {root.GetProperty("carts").GetArrayLength()} rail runs, {root.GetProperty("bosses").GetArrayLength()} witch battles, {Count} frames including sound events.");
    }
}
