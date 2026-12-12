using System;
using System.Collections.Generic;
using UnityEngine;

namespace CoopHell
{
    public sealed partial class ArcadePlaytest
    {
        string classHint;
        readonly List<Transform> beams=new List<Transform>();
        readonly List<Transform> rings=new List<Transform>();
        readonly Transform[] ghosts=new Transform[7],wheels=new Transform[4],railTies=new Transform[24];
        readonly Dictionary<int,Transform> railProps=new Dictionary<int,Transform>();
        readonly Color steel=new Color(.25f,.30f,.48f);
        int beamCount,ringCount;
        Transform wagon;
        void PrepareClassic(string left,string right)
        {
            ClearStage();Music(battleMusic);
            stage=new GameObject(PlaceName()).transform;stage.SetParent(transform,false);
            beams.Clear();rings.Clear();railProps.Clear();
            var cart=journey.ActiveCart;
            bool forge=journey.ActiveClassic is ForgeRoom;
            gameCamera.transform.position=cart!=null?new Vector3(0,7.6f,-11):new Vector3(0,15.3f,-15.4f);
            gameCamera.transform.LookAt(cart!=null?new Vector3(0,1.22f,2.8f):new Vector3(0,.42f,0));
            gameCamera.fieldOfView=cart!=null?40:29;
            one=Avatar(0,left,cart!=null?1.42f:1.62f,cart!=null,out first);
            two=Avatar(1,right,cart!=null?1.42f:1.62f,cart!=null,out second);
            if(cart!=null)
            {
                wagon=Spawn("runaway_cart_body");
                for(int i=0;i<4;i++)wheels[i]=Spawn("runaway_wheel");
                for(int i=0;i<railTies.Length;i++)railTies[i]=Spawn("runaway_rail");
                var abyss=Shape(PrimitiveType.Cube,new Vector3(47,.1f,98),new Color(.08f,.06f,.15f));
                abyss.localPosition=new Vector3(0,-2.2f,33);return;
            }
            Spawn(forge?"room_forge":"room_crypt");
            var ground=Shape(PrimitiveType.Cube,new Vector3(14.4f,.16f,7.25f),new Color(.16f,.15f,.26f));
            ground.localPosition=new Vector3(0,-.055f,0);
            if(forge)goal=Spawn("anvil",1.82f);
            else for(int i=0;i<ghosts.Length;i++)ghosts[i]=Spawn("prop_ghost",1.25f);
        }
        void Beam(Vector3 start,Vector3 end,float width,Color tint)
        {
            var v=end-start;if(v.sqrMagnitude<.00001f)return;
            if(beams.Count==beamCount)beams.Add(Shape(PrimitiveType.Cube,Vector3.one,tint));
            var item=beams[beamCount++];item.gameObject.SetActive(true);
            item.localPosition=(start+end)*.5f;
            item.localScale=new Vector3(width,.04f,v.magnitude);
            item.localRotation=Quaternion.LookRotation(v);Tint(item,tint);
        }
        void Ring(Vector3 position,float radius,Color tint)
        {
            if(rings.Count==ringCount)rings.Add(Spawn("prop_hoop"));
            var item=rings[ringCount++];item.gameObject.SetActive(true);
            item.localPosition=position;item.localScale=Vector3.one*(radius/.8f);Tint(item,tint);
        }
        void DrawClassic(InputFrame a,InputFrame b)
        {
            beamCount=ringCount=0;
            var cart=journey.ActiveCart;
            float t=reducedMotion?0:(float)(cart?.Elapsed??journey.ActiveClassic.Elapsed);
            if(cart!=null)DrawRail(cart);
            else if(journey.ActiveClassic is ForgeRoom forge)DrawSmith(forge);
            else DrawVault((PrisonRoom)journey.ActiveClassic);
            for(int i=beamCount;i<beams.Count;i++)beams[i].gameObject.SetActive(false);
            for(int i=ringCount;i<rings.Count;i++)rings[i].gameObject.SetActive(false);
            one.localRotation=Quaternion.Euler(11,(float)-a.X*13,Mathf.Sin(t*5)*4);
            two.localRotation=Quaternion.Euler(11,(float)-b.X*13,Mathf.Sin(t*6)*4);
            first.mood=a.Held?1:0;second.mood=b.Held?1:0;
        }
        static float Track(double lane){return (float)(lane-1)*2.75f;}
        void DrawRail(CartRoom c)
        {
            float x=Track(c.Lane),jump=(float)c.Jump;
            wagon.localPosition=new Vector3(x,.19f+jump*1.4f,0);
            for(int i=0;i<4;i++)
            {
                wheels[i].localPosition=wagon.localPosition+new Vector3(i%2==0?-1.07f:1.07f,.33f,i<2?-.98f:.98f);
                wheels[i].localRotation=Quaternion.Euler(reducedMotion?0:(float)c.Distance*125,0,0);
            }
            for(int i=0;i<2;i++)
            {
                var a=c.Actors[i];float u=(float)a.Board;
                (i==0?one:two).localPosition=wagon.localPosition+new Vector3((float)a.X,u*1.02f,-(float)a.Z);
            }
            for(int i=0;i<railTies.Length;i++)
            {
                int lane=i%3;
                float z=(i/3-1)*3.3f-(float)(c.Distance*.59%3.3);
                bool gap=false;
                foreach(var h in c.Hazards)
                    if(h.Type==Obstacle.Pit&&h.Covers(lane)&&Math.Abs(h.Ahead*.59-z)<1.21){gap=true;break;}
                var tie=railTies[i];tie.gameObject.SetActive(!gap);
                tie.localPosition=new Vector3(Track(lane),0,z);
            }
            foreach(var item in railProps.Values)item.gameObject.SetActive(false);
            RailHazard front=null;
            foreach(var h in c.Hazards)
            {
                if(h.Resolved||h.State==RailState.Hidden||h.Ahead>35||h.Ahead<-.9)continue;
                float z=(float)h.Ahead*.59f;
                if(h.Type==Obstacle.Pit)
                {
                    for(int lane=0;lane<3;lane++)if(h.Covers(lane))Beam(new Vector3(Track(lane)-1,.26f,z-1.12f),
                        new Vector3(Track(lane)+1,.26f,z-1.12f),.16f,Rose);
                    continue;
                }
                if(h.Type==Obstacle.Rock&&h.Covers(c.TargetLane)&&(front==null||h.Ahead<front.Ahead))front=h;
                int key=h.Id*10+(int)h.Type;
                if(!railProps.TryGetValue(key,out var model))
                {
                    string id=h.Type==Obstacle.Rock?"runaway_boulder":h.Type==Obstacle.Skeleton?"runaway_skeleton":
                        h.Type==Obstacle.Ward?"runaway_ward":h.Type==Obstacle.Monster?"runaway_monster":"prop_crystal";
                    railProps[key]=model=Spawn(id,h.Type==Obstacle.Bolt?.84f:1);
                }
                model.gameObject.SetActive(true);
                float y=h.Type==Obstacle.Bolt?1.1f:.19f;
                model.localPosition=new Vector3(Track(h.Lane),y,z);
                if(h.Creature||h.Type==Obstacle.Bolt)
                    Ring(new Vector3(Track(h.Lane),.25f,z),.89f,h.Owner==0?Gold:Mint);
            }
            var hit1=c.Target(0);var hit2=c.Target(1);
            if(c.Phase==RailPhase.Boarding)status="SPACE + ENTER 꾹   ·   함께 타기";
            else if(c.JumpWindow())status="SPACE + ENTER   함께 점프!";
            else if(c.JumpWindow(true))status="점프 준비!";
            else if(hit1!=null||hit2!=null)
            {
                status=(hit1!=null?"1P   SPACE    ":"")+(hit2!=null?"2P   ENTER":"");
                if(hit1!=null)Beam(one.localPosition,new Vector3(Track(hit1.Lane),1,(float)hit1.Ahead*.59f),.085f,Gold);
                if(hit2!=null)Beam(two.localPosition,new Vector3(Track(hit2.Lane),1,(float)hit2.Ahead*.59f),.085f,Mint);
            }
            else if(c.Phase==RailPhase.Braking)
            {
                Ring(new Vector3(Track(c.StopLane),.26f,3.2f),1.13f,Mint);
                status=c.TargetLane==c.StopLane?"S + ↓   함께 감속!":c.TargetLane<c.StopLane?"D + →   같은 방향":"A + ←   같은 방향";
            }
            else if(front!=null)status=c.TargetLane==0?"D + →   바위 피하기":"A + ←   바위 피하기";
            else status=c.Trial&&!c.Jumped?"틈에서 함께 점프!":"같은 방향으로!";
            classHint="체력 "+c.Health+" / "+c.MaxHealth+"      "+Math.Floor(c.Distance)+" / "+c.Length+
                " m        W + ↑   가속      S + ↓   감속";
        }
        static Vector3 Smith(FloorPoint p,float y=.12f){return new Vector3((float)p.X*1.25f,y,-(float)p.Y);}
        static Color SeatColor(int i){return i==0?Gold:Mint;}
        string ActionHint(int i)
        {
            var use=FormTools.Use(journey.Form(i));
            return (i==0?"SPACE":"ENTER")+(use==Gesture.Hold?" 꾹":use==Gesture.Charge?" 모았다 떼기":" 톡");
        }
        void DrawSmith(ForgeRoom f)
        {
            goal.localRotation=Quaternion.Euler(0,90+(float)f.Angle*Mathf.Rad2Deg,0);
            Ring(new Vector3(0,.12f,0),1.62f,f.Overheat>0?Rose:steel);
            for(int i=0;i<2;i++)
            {
                var at=Smith(f.Players[i]);var target=Smith(f.Target(i));
                (i==0?one:two).localPosition=at;
                var tint=SeatColor(i);Ring(target,(float)f.Reach(i),tint);
                if(!f.Near(i))Beam(at,target,.08f,tint);
                if(!f.Turning)
                {
                    float x=i==0?-5.7f:2.2f;
                    var start=new Vector3(x,.12f,3.05f);
                    Beam(start,start+Vector3.right*3.5f,.21f,steel);
                    start.y+=.04f;Beam(start,start+Vector3.right*(float)(3.5*f.Progress[i]),.21f,tint);
                }
            }
            foreach(var p in f.Cinders)Ring(Smith(p),.41f,Rose);
            if(f.Turning)
            {
                var p=Smith(FloorPoint.Polar(f.Angle,1.39),1.93f);
                var end=Smith(FloorPoint.Polar(f.Goal,1.39),1.93f);
                Beam(new Vector3(0,1.93f,0),p,.1f,Color.white);Ring(end,.27f,Gold);
                status=!f.Near(0)||!f.Near(1)?"내 색 손잡이로!":f.Brake?"둘 다 손 떼기!":
                    f.Direction>0?"D + →    함께 돌리기":"A + ←    함께 돌리기";
                classHint="두 손잡이에서 같은 방향   ·   금빛 고리에서 멈춤";
            }
            else
            {
                status=f.Overheat>0?"양동이로 모루 식히기":f.Near(0)&&f.Near(1)?"함께 두드려요!":"내 색 원으로!";
                classHint="1P   "+ActionHint(0)+"        2P   "+ActionHint(1);
            }
            if(f.Flash>0)status="호흡 척척!";
        }
        Vector3 Vault(FloorPoint p,float h=.12f){return BoardPoint(p.X,p.Y,h);}
        void DrawVault(PrisonRoom p)
        {
            one.localPosition=Vault(p.Players[0]);two.localPosition=Vault(p.Players[1]);
            foreach(var g in ghosts)g.gameObject.SetActive(false);
            classHint="1P   "+ActionHint(0)+"        2P   "+ActionHint(1);
            switch(p.Task)
            {
                case PrisonRoom.Objective.Runes:
                    Runes(p);return;
                case PrisonRoom.Objective.Bridge:
                    bool start=false;
                    for(int i=0;i<2;i++)
                    {
                        var t=p.Trails[i];var points=t.Points;
                        for(int j=1;j<points.Length;j++)
                        {
                            var color=t.Done||j<t.Next?steel:SeatColor(i);
                            Beam(Vault(points[j-1]),Vault(points[j]),.39f,color);
                        }
                        if(!t.Done)Ring(Vault(points[t.Next],.17f),.42f,SeatColor(i));
                        if(!t.Done&&!t.Active)start=true;
                    }
                    status=start?"시작 고리에서 행동 키!":"내 색 길을 따라 위쪽으로";
                    if(!start)classHint="모퉁이마다 다음 고리 쪽으로";
                    return;
                case PrisonRoom.Objective.Warden:
                    for(int j=0;j<p.Ghosts.Length;j++)
                    {
                        var g=p.Ghosts[j];var tr=ghosts[j];
                        tr.gameObject.SetActive(true);tr.localPosition=Vault(g.Position,.94f);
                        Tint(tr,g.Lit?Gold:g.SnaredUntil>p.Elapsed?Mint:Lavender);
                        if(g.Lit)Ring(Vault(g.Position),.68f,Gold);
                    }
                    status=p.Phase==PrisonRoom.WardenStep.Reveal?"2P   유령 하나를 비춰요":
                        p.Phase==PrisonRoom.WardenStep.Catch?"1P   금빛 간수를 붙잡아요":
                        p.Phase==PrisonRoom.WardenStep.Guess?"2P   간수를 찾아요!":"간수가 어디로 가는지 봐요";
                    return;
                default:status="열쇠 획득!";return;
            }
        }
        void Runes(PrisonRoom p)
        {
            for(int row=0;row<p.Rows.Length;row++)
            {
                Beam(Vault(p.Rune(0,row)),Vault(p.Rune(1,row)),.065f,steel);
                for(int i=0;i<2;i++)
                {
                    Color c=p.Matched[i][row]?steel:i==1&&row==p.Hot?Rose:SeatColor(i);
                    Ring(Vault(p.Rune(i,row)),p.Armed[i]==row?.43f:.29f,c);
                }
            }
            for(int j=0;j<p.Rungs.Length;j++)
            {
                int k=p.Rungs[j];float x=p.Columns[j];
                Beam(BoardPoint(x,p.Rows[k],.12f),BoardPoint(x,p.Rows[k+1],.12f),.08f,steel);
            }
            int lead=p.Armed[1]>=0?1:p.Armed[0]>=0?0:p.Pairs%2;
            var near=p.Select(lead);int selected=p.Armed[lead]>=0?p.Armed[lead]:
                near.Kind==PrisonRoom.TargetType.Rune?near.Index:-1;
            if(selected>=0)
            {
                int row=lead==0?selected:p.OtherEnd(1,selected);
                var from=Vault(p.Rune(0,row),.16f);var c=SeatColor(lead);
                for(int j=0;j<p.Rungs.Length;j++)
                {
                    if(row!=p.Rungs[j]&&row!=p.Rungs[j]+1)continue;
                    var mid=BoardPoint(p.Columns[j],p.Rows[row],.16f);
                    row=2*p.Rungs[j]+1-row;
                    var next=BoardPoint(p.Columns[j],p.Rows[row],.16f);
                    Beam(from,mid,.115f,c);Beam(mid,next,.115f,c);from=next;
                }
                Beam(from,Vault(p.Rune(1,row),.16f),.115f,c);
                Ring(Vault(p.Rune(1-lead,p.OtherEnd(lead,selected)),.17f),.43f,Color.white);
            }
            status=p.Elapsed<p.RetryAt?"다른 줄이에요":(lead+1)+"P부터  ·  같은 선 양쪽에서 행동 키     "+p.Pairs+" / "+p.Goal;
        }
        void Floating(Vector3 at,string value,Color color)
        {
            var v=gameCamera.WorldToViewportPoint(stage.TransformPoint(at));
            if(v.z<=0||v.y<.18f||v.y>.83f)return;
            var r=new Rect(v.x*1280-34,(1-v.y)*720-13,68,26);
            Box(r,new Color(.07f,.05f,.13f,.93f));
            text.fontSize=16;text.normal.textColor=color;
            GUI.Label(r,value,text);
        }
        void ClassicMarkers()
        {
            for(int i=0;i<2;i++)
            {
                var at=(i==0?one:two).localPosition;
                Floating(at+Vector3.up*1.79f,i==0?"1P":"2P",SeatColor(i));
            }
            if(journey.ActiveClassic is PrisonRoom p&&p.Task==PrisonRoom.Objective.Runes)
            {
                for(int i=0;i<2;i++)for(int j=0;j<p.Rows.Length;j++)
                {
                    if(p.Matched[i][j])continue;
                    int label=i==0?j:p.OtherEnd(i,j);
                    Floating(Vault(p.Rune(i,j))+Vector3.right*(i==0?-.93f:.93f),(label+1).ToString(),SeatColor(i));
                }
            }
        }
    }
}
