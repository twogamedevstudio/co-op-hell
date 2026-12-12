using System;
using System.Linq;
using System.Text.Json;
using CoopHell;

static partial class Program
{
    static void NetworkTest(JsonElement item)
    {
        uint epoch=item.Read<uint>("epoch");
        bool relay=item.Read<bool>("relay");
        var frames=item.Read<uint[][]>("frames");
        var packets=item.Read<uint[][]>("packets");
        int frame=0,send=0;
        uint[] state={0,0};
        var seats=Enumerable.Range(0,2).Select(seat=>new DuetTimeline(seat==0,epoch,relay,p=>{
            var expected=packets[send++];
            Check(p.Epoch==epoch&&expected[0]==seat&&expected[1]==p.Start&&expected[2]==p.Ack&&
                expected[3]==p.Check&&expected[4]==p.Hash&&
                expected.Skip(5).SequenceEqual(p.Inputs.Select(w=>(uint)w)),"duet packet "+send);
            return true;
        },(a,b,draw)=>{
            var f=frames[frame++];
            Check(f[0]==seat&&f[1]==a.Bits&&f[2]==b.Bits&&f[3]==(draw?1:0),"network frame "+frame);
            foreach(var d in new[]{a,b}){
                var raw=DuetInput.Pack(d.Frame,d.Left,d.Right,d.Up,d.Down)|
                    (d.Part<<11)|(d.Skip?1<<14:0)|(d.Next?1<<15:0);
                Check(raw==d.Bits,"duet codec");
                var len=d.Frame.X*d.Frame.X+d.Frame.Y*d.Frame.Y;
                Check(len==0||Math.Abs(len-1)<1e-9,"normalized movement");
            }
            state[seat]=unchecked((state[seat]^a.Bits)*29u+b.Bits);
        },()=>"결계/"+state[seat],why=>Check(false,why))).ToArray();
        foreach(var op in item.GetProperty("ops").EnumerateArray()){
            var seat=seats[op[0].GetInt32()];
            switch(op[1].GetString()){
                case "advance": seat.Advance(op[2].GetDouble(),op[3].GetUInt16()); break;
                case "receive":
                    var m=op[2];
                    seat.Receive(new DuetPacket{Epoch=m[1].GetUInt32(),Start=m[2].GetInt32(),
                        Ack=m[3].GetInt32(),Inputs=m[4].Deserialize<ushort[]>(),Check=m[5].GetInt32(),
                        Hash=m[6].GetUInt32()}); break;
                case "ping": seat.Ping(op[2].GetInt32()); break;
                case "choice":
                    switch(op[2].GetString()){
                        case "next": seat.Next();break;
                        case "part": seat.SelectPart(op[3].GetInt32());break;
                        case "skip": seat.Skip();break;
                        default: throw new Exception("unknown duet choice");
                    }
                    break;
                case "seal": seat.Seal(); break;
                case "stop": seat.Stop(); break;
                case "recover": seat.Recover(); break;
                case "align": seat.Align(op[2].GetInt32()); break;
                case "resend": seat.Resend(op[2].GetInt32()); break;
                case "resume": seat.Resume(op[2].GetInt32()); break;
                default: throw new Exception("unknown duet operation");
            }
        }
        Check(frame==frames.Length&&send==packets.Length&&state[0]==state[1],"paired streams");
        var final=item.Read<uint[][]>("final");
        for(int i=0;i<2;i++){
            var a=seats[i];var f=final[i];
            Check(!a.Failed&&!a.Running&&a.Played==f[0]&&a.Received==f[1]&&a.Own==f[2]&&
                a.Ack==f[3]&&a.Verified==f[4]&&a.Checksum==f[5],"duet final");
        }
        Console.WriteLine($"PASS | input timeline relay={relay}: {frame/2} paired ticks and {send} packets, including pause and recovery.");
    }
}
