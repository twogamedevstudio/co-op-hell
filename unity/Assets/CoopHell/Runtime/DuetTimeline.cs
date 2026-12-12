using System;
using System.Collections.Generic;

namespace CoopHell
{
    // The web prototype sends one unsigned 16-bit word per seat and per 60 Hz tick.
    // InputFrame holds the simulated controls. The rest only affect menus and story.
    public readonly struct DuetInput
    {
        public readonly ushort Bits;
        public readonly InputFrame Frame;
        public readonly bool Left, Right, Up, Down, Next, Skip;
        public readonly int Part;
        public DuetInput(ushort bits, bool host)
        {
            Bits=bits;
            double x=(bits&2)/2-(bits&1), y=(bits&8)/8-(bits&4)/4;
            if(x!=0 && y!=0){ x*=.7071067811865476; y*=.7071067811865476; }
            Frame=new InputFrame(x,y,(bits&16)!=0,(bits&512)!=0,(bits&1024)!=0);
            Left=(bits&32)!=0; Right=(bits&64)!=0; Up=(bits&128)!=0; Down=(bits&256)!=0;
            Part=(bits>>11)&7;
            Skip=host && (bits&16384)!=0;
            Next=(bits&32768)!=0;
        }
        public static ushort Pack(InputFrame f,bool left=false,bool right=false,bool up=false,bool down=false)
        {
            return (ushort)((f.X<0?1:f.X>0?2:0)|(f.Y<0?4:f.Y>0?8:0)|(f.Held?16:0)|
                (left?32:0)|(right?64:0)|(up?128:0)|(down?256:0)|(f.Pressed?512:0)|(f.Freeze?1024:0));
        }
    }

    // JSON wire order ["f", epoch, start, ack, inputs[], check, hash].
    // Transport and invitation signalling are deliberately outside the timeline.
    [Serializable]
    public struct DuetPacket
    {
        public uint Epoch, Hash;
        public int Start, Ack, Check;
        public ushort[] Inputs;
    }

    // Run on the application thread. Deliver a reliable ordered stream to Receive.
    // Use unscaled wall time for Advance. Only apply advances rules and countdowns.
    public sealed class DuetTimeline
    {
        public const int Hz=60;
        public const double Step=1.0/Hz;
        const int History=512, Edges=0xffe0;
        readonly bool host,relay;
        readonly int batch;
        readonly uint epoch;
        readonly Func<DuetPacket,bool> send;
        readonly Action<DuetInput,DuetInput,bool> apply;
        readonly Func<string> digest;
        readonly Action<string> fault;
        readonly ushort[] local=new ushort[History],remote=new ushort[History];
        readonly Dictionary<int,uint> hashes=new Dictionary<int,uint>(), claims=new Dictionary<int,uint>();
        int own,other,played,sent,received,queued,latency,lastCheck,verified;
        double carry,budget,idle,pace=1;
        public int Played => played;
        public int Own => own;
        public int Ack => other;
        public int Received => received;
        public int Verified => verified;
        public uint Checksum => hashes.TryGetValue(lastCheck,out uint value)?value:0;
        public bool Running { get; private set; }
        public bool Failed { get; private set; }

        public DuetTimeline(bool host,uint epoch,bool relay,Func<DuetPacket,bool> send,
            Action<DuetInput,DuetInput,bool> apply,Func<string> digest,Action<string> fault)
        {
            this.host=host; this.epoch=epoch; this.relay=relay; batch=relay?6:1;
            this.send=send??throw new ArgumentNullException(nameof(send));
            this.apply=apply??throw new ArgumentNullException(nameof(apply));
            this.digest=digest??throw new ArgumentNullException(nameof(digest));
            this.fault=fault??throw new ArgumentNullException(nameof(fault));
        }
        static uint Hash(string s)
        {
            uint n=2166136261;
            foreach(char ch in s) n=unchecked((n^ch)*16777619);
            return n;
        }
        void Fail(string reason)
        {
            if(Failed)return;
            Failed=true; Running=false; fault(reason);
        }
        public void Ping(int ms) { if(ms>=0 && ms<=10000)latency=ms; }
        public void SelectPart(int part)
        {
            if(Running && part>=1 && part<=5)queued=(queued&~0x3800)|(part<<11);
        }
        public void Skip() { if(Running && host)queued|=16384; }
        public void Next() { if(Running)queued|=32768; }
        void Compare(int tick)
        {
            if(!hashes.TryGetValue(tick,out uint ours)||!claims.TryGetValue(tick,out uint theirs))return;
            if(ours!=theirs){ Fail("desync"); return; }
            verified=Math.Max(verified,tick); claims.Remove(tick);
        }
        public void Receive(DuetPacket packet)
        {
            if(Failed||packet.Epoch!=epoch)return;
            var data=packet.Inputs;
            int from=packet.Start,at=packet.Check;
            if(data==null||data.Length>96||from<0||from>other||packet.Ack<0||packet.Ack>own||
               (long)from+data.Length>played+128L||at<0||at>played+128L||at%Hz!=0)
            { Fail("invalid"); return; }
            foreach(int word in data)
                if(((word>>11)&7)>5||(host&&(word&16384)!=0)){ Fail("invalid"); return; }
            received=Math.Max(received,packet.Ack);
            for(int i=0;i<data.Length;i++){
                int tick=from+i;
                if(tick<other){
                    if(tick>other-History&&remote[tick%History]!=data[i]){ Fail("desync"); return; }
                }else{ remote[tick%History]=data[i]; other++; }
            }
            if(at>verified&&at>=played-History){ claims[at]=packet.Hash; Compare(at); }
        }
        void Flush()
        {
            if(Failed||own==sent)return;
            if(own-sent>96||own-received>=History-1){ Fail("behind"); return; }
            var data=new ushort[own-sent];
            for(int i=sent;i<own;i++)data[i-sent]=local[i%History];
            var packet=new DuetPacket{Epoch=epoch,Start=sent,Ack=other,Inputs=data,Check=lastCheck,Hash=Checksum};
            if(send(packet))sent=own;
        }
        public void Advance(double elapsed,ushort buttons)
        {
            if(!Running||Failed)return;
            double wall=Math.Min(1.0/12,Math.Max(0,elapsed));
            int lead=relay?14:Math.Max(7,Math.Min(14,(int)Math.Ceiling(latency*.03)+5));
            double target=Math.Min(1,Math.Max(.55,relay?400d/(400+latency*.65):425d/(325+latency)));
            pace+=Math.Max(-wall*.7,Math.Min(wall*.55,target-pace));
            double dt=wall*pace;
            queued|=buttons&Edges;
            carry+=dt*Hz;
            int count=(int)Math.Floor(carry+1e-7);
            carry=Math.Max(0,carry-count);
            if(count>0&&other-own>2)count+=Math.Min(3,other-own-1);
            count=Math.Min(count,Math.Min(other+lead-own,played+(relay?16:14)-own));
            for(int i=0;i<count;i++){
                local[own++%History]=(ushort)((buttons&~Edges)|queued);
                queued=0;
            }
            idle+=wall;
            if(own>sent&&(own-sent>=batch||idle>.16)){ Flush(); idle=0; }
            budget+=dt*Hz;
            int due=(int)Math.Floor(budget+1e-7),available=Math.Min(own,other)-played;
            budget=Math.Max(0,budget-due);
            Simulate(Math.Min(available,due+(available>due+batch+2?2:0)));
        }
        void Simulate(int steps)
        {
            bool live=Running;
            for(int i=0;i<steps&&!Failed&&(!live||Running);i++){
                int at=played%History;
                apply(new DuetInput(host?local[at]:remote[at],true),
                      new DuetInput(host?remote[at]:local[at],false),i==steps-1);
                played++;
                if(played%Hz!=0)continue;
                lastCheck=played;
                hashes[played]=Hash(digest());
                hashes.Remove(played-9*Hz); claims.Remove(played-9*Hz);
                Compare(played);
            }
        }
        public void Stop()
        {
            Running=false; queued=0; carry=budget=idle=0;
        }
        public int Seal()
        {
            if(Running)Flush();
            Stop();
            return played;
        }
        public void Align(int tick)
        {
            if(Running||tick<played||tick>Math.Min(own,other)){ Fail("behind"); return; }
            Simulate(tick-played);
        }
        // Run before either peer sends on a replacement channel. Keep the
        // local tail for the other seat, re-request its tail from Played.
        public int Recover()
        {
            Stop();
            other=played;
            return played;
        }
        public void Resend(int ack)
        {
            if(ack<0||ack>own||own-ack>96){ Fail("behind"); return; }
            sent=received=ack; Flush();
        }
        public void Resume(int tick)
        {
            if(Failed)return;
            if(tick!=played){ Fail("desync"); return; }
            sent=received=other=own=played;
            pace=1; Running=true;
        }
    }
}
