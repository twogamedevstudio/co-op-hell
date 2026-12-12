using System;
using System.Collections.Generic;
using System.IO;
using System.Text;

namespace CoopHell
{
    // CHR1 records controller inputs only. Both the Editor check and the live
    // demonstration feed these samples to the unmodified C# Match.
    public sealed class MatchExample
    {
        public readonly string Id,Left,Right;
        public readonly uint Seed;
        public readonly double Step;
        readonly InputFrame[] seats;
        public int Count {get{return seats.Length/2;}}

        MatchExample(BinaryReader input,double dt)
        {
            Step=dt;
            Id=Name(input);Left=Name(input);Right=Name(input);Seed=input.ReadUInt32();
            int frames=input.ReadInt32();
            if(frames<1||frames>18000)throw new InvalidDataException("Invalid playback length");
            seats=new InputFrame[frames*2];
            for(int i=0;i<seats.Length;i++)
            {
                double x=input.ReadDouble(),y=input.ReadDouble();
                int flags=input.ReadByte();
                if(!(Math.Abs(x)<=1&&Math.Abs(y)<=1)||flags>7)throw new InvalidDataException("Bad controller sample");
                seats[i]=new InputFrame(x,y,(flags&1)!=0,(flags&2)!=0,(flags&4)!=0);
            }
        }
        static string Name(BinaryReader input)
        {
            int n=input.ReadByte();
            if(n<1||n>64)throw new InvalidDataException("Invalid identifier");
            return Encoding.ASCII.GetString(input.ReadBytes(n));
        }
        public InputFrame Read(int frame,int seat){return seats[frame*2+seat];}
        public Match Start(Rules rules){return new Match(rules,Id,Seed,left:Left,right:Right);}
        public void Verify(Rules rules)
        {
            var scene=Start(rules);
            for(int frame=0;frame<Count;frame++)
            {
                var result=scene.Tick(Step,Read(frame,0),Read(frame,1));
                if(result!=(frame==Count-1?Outcome.Won:Outcome.Playing))
                    throw new InvalidDataException("Diverged at "+Id+" "+Left+"/"+Right+" frame "+frame);
            }
        }
        public static MatchExample[] Parse(Rules rules,byte[] bytes)
        {
            var missing=new HashSet<string>();
            foreach(var board in rules.boards)foreach(var r in board.roles)
                missing.Add(board.id+"/"+r.left+"/"+r.right);
            return Decode(bytes,"CHR1",missing);
        }

        // Layout zero is the classic rehearsal. One through five use the
        // exported boards in the same order as the F4 practice selector.
        public static string[] PracticeBoards(Rules rules,int layout)
        {
            if(layout<0||layout>rules.cycles.Length)throw new ArgumentOutOfRangeException(nameof(layout));
            var boards=new string[3];
            if(layout!=0)foreach(var b in rules.boards)if(b.cycle==layout-1)boards[b.stage]=b.id;
            return boards;
        }
        public static MatchExample[] ParseWitch(Rules rules,byte[] bytes)
        {
            var missing=new HashSet<string>();
            for(int k=0;k<=rules.cycles.Length;k++)missing.Add("witch"+k+"/sword/wand");
            var clips=Decode(bytes,"CHB1",missing);
            var byLayout=new MatchExample[clips.Length];
            for(int k=0;k<clips.Length;k++)byLayout[k]=Array.Find(clips,c=>c.Id=="witch"+k);
            return byLayout;
        }
        public Expedition StartWitch(Rules rules,int layout)
        {
            if(Id!="witch"+layout)throw new InvalidDataException("Practice layout does not match recording");
            return new Expedition(rules,Seed,3,PracticeBoards(rules,layout));
        }
        public void StepWitch(Rules rules,Expedition scene,int frame)
        {
            if(!scene.Practice||scene.Boss==null||scene.RoomSeed!=Seed)
                throw new InvalidOperationException("Witch recording requires its own practice session");
            if(scene.Phase==JourneyPhase.Reward)
            {
                string First(int i){return Array.Find(rules.parts,x=>!scene.Body.Has(i,x.id))?.id;}
                if(!scene.Claim(First(0),First(1)))throw new InvalidDataException("Seal claim failed");
            }
            scene.Tick(Step,Read(frame,0),Read(frame,1),true);
        }
        public void VerifyWitch(Rules rules,int layout)
        {
            var scene=StartWitch(rules,layout);
            for(int frame=0;frame<Count;frame++)
            {
                StepWitch(rules,scene,frame);
                if(scene.Result!=(frame==Count-1?Outcome.Won:Outcome.Playing))
                    throw new InvalidDataException("Diverged at "+Id+" frame "+frame);
            }
            if(!scene.Assisted||scene.Boss.Total!=6||scene.Boss.Rotations!=1||scene.Boss.Rewrites!=1)
                throw new InvalidDataException("Incomplete spell sequence: "+Id);
        }
        static MatchExample[] Decode(byte[] bytes,string magic,HashSet<string> missing)
        {
            using(var stream=new MemoryStream(bytes,false))
            using(var input=new BinaryReader(stream))
            {
                if(Encoding.ASCII.GetString(input.ReadBytes(4))!=magic)throw new InvalidDataException("Expected "+magic);
                int hz=input.ReadInt32(),n=input.ReadInt32();
                if(hz<=0||hz>240||n!=missing.Count)throw new InvalidDataException("Incorrect recording count or speed");
                var takes=new MatchExample[n];
                for(int i=0;i<n;i++)
                {
                    var clip=takes[i]=new MatchExample(input,1.0/hz);
                    if(!missing.Remove(clip.Id+"/"+clip.Left+"/"+clip.Right))
                        throw new InvalidDataException("Unexpected or duplicate recording for "+clip.Id);
                }
                if(stream.Position!=stream.Length)throw new InvalidDataException("Trailing data after recordings");
                return takes;
            }
        }
    }
}
