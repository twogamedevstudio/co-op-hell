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
            using(var stream=new MemoryStream(bytes,false))
            using(var input=new BinaryReader(stream))
            {
                if(Encoding.ASCII.GetString(input.ReadBytes(4))!="CHR1")throw new InvalidDataException("Expected CHR1");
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
