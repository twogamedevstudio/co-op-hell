using System;
using UnityEngine;
using Point=CoopHell.Match.Point;

namespace CoopHell
{
    // Small view layer for the original festival boards. All hit tests belong to Match.
    public sealed partial class ArcadePlaytest
    {
        static readonly Color Rose=new Color(1,.28f,.35f),Ice=new Color(.35f,.72f,1),Lavender=new Color(.67f,.56f,.91f);
        readonly Transform[] marks=new Transform[4],actors=new Transform[4],strokes=new Transform[4];
        float salute;

        void GalleryPose(float request)
        {
            // The scarf and staff project beyond the base poses in a narrow Game view.
            float ratio=Mathf.Max(1,(16f/9f)/Mathf.Max(.4f,gameCamera.aspect));
            gameCamera.fieldOfView=2*Mathf.Rad2Deg*Mathf.Atan(Mathf.Tan(17.75f*Mathf.Deg2Rad)*ratio);
            bool raised=salute>=1;
            salute=reducedMotion?request:Mathf.MoveTowards(salute,request,Time.deltaTime*2.35f);
            float u=Mathf.SmoothStep(0,1,salute);
            float h=reducedMotion?0:Mathf.Sin(u*2.3f)*.38f;
            first.saluting=second.saluting=u>0;
            first.gesture=second.gesture=u;
            first.mood=second.mood=u>.77f?2:0;
            float x=Mathf.Lerp(2.45f,1.22f,u);
            one.localPosition=new Vector3(-x,.07f+h,-u*.61f);
            two.localPosition=new Vector3(x,.07f+h,-u*.61f);
            goal.localPosition=new Vector3(-3.55f*u,.07f,1.35f+u);
            if(u>0&&first.palm&&second.palm)
            {
                var p=TouchPoint(0,first,one,true);var q=TouchPoint(1,second,two,true);
                Vector3 meet=new Vector3(0,Mathf.Max(p.y,q.y),.5f*(p.z+q.z));
                one.localPosition+=(meet-p)*u;
                two.localPosition+=(meet-q)*u;
                if(!raised&&salute>=1)PlayEffect("five");
            }
        }
        Vector3 At(Point p,float y=.09f){return BoardPoint(p.X,p.Y,y);}
        void Stroke(int slot,Vector3 from,Vector3 to,float width,Color color)
        {
            var tr=strokes[slot];Vector3 v=to-from;
            tr.gameObject.SetActive(v.sqrMagnitude>.0001f);
            if(!tr.gameObject.activeSelf)return;
            tr.localPosition=(from+to)*.5f;
            tr.localScale=new Vector3(width,width,v.magnitude);
            tr.localRotation=Quaternion.LookRotation(v);Tint(tr,color);
        }
        void Mark(int slot,Vector3 position,float size,Color color)
        {
            var m=marks[slot];m.gameObject.SetActive(true);
            m.localPosition=position;m.localScale=Vector3.one*size;Tint(m,color);
        }
        void PrepareBoard()
        {
            for(int i=0;i<4;i++)
            {
                marks[i]=Spawn("prop_hoop");
                strokes[i]=Shape(PrimitiveType.Cube,Vector3.one,Gold);
                switch(index)
                {
                    case 4: if(i<2)actors[i]=Spawn("prop_ghost");break;
                    case 5: if(i<3)actors[i]=Spawn("prop_crystal",1.18f);break;
                    case 6: actors[i]=i<2?Spawn("prop_eye"):Shape(PrimitiveType.Sphere,Vector3.one*.42f,Rose);break;
                    case 7:
                        actors[i]=i==0?Spawn("prop_sled"):i==3?Spawn("prop_imp"):Spawn("prop_crystal",1.92f);
                        if(i>0&&i<3)Tint(actors[i],Ice);break;
                    case 8:
                        actors[i]=Shape(PrimitiveType.Cube,new Vector3(i==3?2.7f:2.32f,i==3?.59f:1.85f,.42f),Lavender);break;
                    case 9: actors[i]=Spawn(i==3?"prop_imp":"prop_ghost");break;
                }
            }
            if(index==7)one.localScale=two.localScale=Vector3.one*1.45f;
        }
        void DrawBoard(float time,InputFrame a,InputFrame b)
        {
            for(int i=0;i<4;i++){marks[i].gameObject.SetActive(false);strokes[i].gameObject.SetActive(false);}
            float pulse=1+.09f*Mathf.Sin(time*6.28f);
            var p=new Point(game.First.X,game.First.Y);
            var q=new Point(game.Second.X,game.Second.Y);
            switch(index)
            {
                case 4: DrawLantern(p,q,pulse);break;
                case 5: DrawWater(p,q,pulse);break;
                case 6: DrawVolley(p,pulse);break;
                case 7: DrawSled(pulse);break;
                case 8: DrawBarrel(p,pulse);break;
                case 9: DrawTether(p,q,pulse);break;
            }
        }
        void DrawLantern(Point p,Point q,float pulse)
        {
            var l=game.Lantern;
            if(l.On)
            {
                double angle=Math.Atan2(l.Direction.Y,l.Direction.X);
                for(int i=-1;i<=1;i++)
                {
                    Point ray=new Point(Math.Cos(angle+.5*i),Math.Sin(angle+.5*i));
                    Stroke(1+i,At(q),At(q+ray*300),i==0?.14f:.055f,Gold);
                }
            }
            bool lit=false,ready=false;
            for(int i=0;i<2;i++)
            {
                var c=i<l.Cores.Count?l.Cores[i]:null;
                actors[i].gameObject.SetActive(c!=null&&!c.Cut);
                if(c==null||c.Cut)continue;
                actors[i].localPosition=At(c.At,.83f*pulse);
                Tint(actors[i],c.Lit?Color.white:Lavender*.68f);
                Mark(i,At(c.At),c.Lit?1.78f:.84f,c.Lit?Gold:Lavender);
                lit|=c.Lit;ready|=c.Lit&&Point.Distance(p,c.At)<=72;
            }
            status=ready?"지금 SPACE!":lit?"1P  빛 속 유령에게!":"2P  유령 곁에서 ENTER 꾹";
        }
        void DrawWater(Point p,Point q,float pulse)
        {
            var s=game.Sluice;bool cold=false,close=false;
            for(int i=0;i<3;i++)
            {
                var bolt=i<s.Bolts.Count?s.Bolts[i]:null;
                actors[i].gameObject.SetActive(bolt!=null&&!bolt.Cut);
                if(bolt==null||bolt.Cut)continue;
                bool blue=bolt.Cold(game.Elapsed);
                var t=new Point(bolt.X,182);
                actors[i].localPosition=At(t,.81f*pulse);Tint(actors[i],blue?Ice:Rose);
                Stroke(i,At(t),BoardPoint(bolt.X,463),.07f,blue?Ice:Rose);
                Mark(i,BoardPoint(bolt.X,415),1.5f,Math.Abs(q.X-bolt.X)<=60?Mint:Gold);
                cold|=blue;close|=blue&&Point.Distance(p,t)<=72;
            }
            if(s.Charge>0)Stroke(3,At(q,.47f),At(q+new Point(0,-185*s.Charge),.65f),.2f,Mint);
            status=close?"지금 SPACE!":cold?"1P  파란 빗장 앞으로!":"2P  빗장 바로 아래로";
        }
        void DrawVolley(Point p,float pulse)
        {
            var v=game.Volley;
            for(int i=0;i<2;i++)
            {
                var eye=i<v.Turrets.Count?v.Turrets[i]:null;
                bool up=eye!=null&&!eye.DownAt.HasValue;
                actors[i].gameObject.SetActive(up);actors[i+2].gameObject.SetActive(up);
                if(!up)continue;
                actors[i].localPosition=At(eye.At);
                actors[i].localRotation=Quaternion.Euler(0,90*eye.Wall,0);
                var eyeAt=At(eye.At,1.37f)-Vector3.right*(eye.Wall*.73f);
                actors[i+2].localPosition=eyeAt;
                bool firing=eye.Phase==Match.EyePhase.Fire;
                Tint(actors[i+2],i!=v.Active?Color.gray:firing?Gold:Rose);
                if(i==v.Active&&eye.Phase!=Match.EyePhase.Closed)
                    Stroke(i,eyeAt,At(p,.83f),firing?.16f:.032f,firing?Gold:Rose);
            }
            Mark(0,At(v.Shelter),1.26f*pulse,v.Hidden?Mint:Gold);
            if(v.Covering)Mark(1,At(p,.11f),1.52f,Ice);
            status=v.Turn?(v.Eye.Wall>0?"1P  D 로 돌기":"1P  A 로 돌기"):!v.Covering?"1P  SPACE 꾹":
                   !v.Hidden?"2P  원 안으로":v.Eye.Phase==Match.EyePhase.Fire?"ENTER 연타!":"금빛을 기다려요";
        }
        void DrawSled(float pulse)
        {
            var s=game.Sled;
            actors[0].localPosition=At(s.At,.01f);
            actors[0].localRotation=Quaternion.Euler(0,(float)s.Heading*Mathf.Rad2Deg-90,0);
            Point dir=new Point(Math.Cos(s.Heading),Math.Sin(s.Heading));
            one.localPosition=At(s.At+dir*24,.23f);two.localPosition=At(s.At-dir*24,.23f);
            for(int i=0;i<2;i++)
            {
                actors[i+1].gameObject.SetActive(i<s.Pillars.Count);
                if(i<s.Pillars.Count)actors[i+1].localPosition=At(s.Pillars[i],.98f);
                if(i<s.Rings.Count&&i>=s.Next)Mark(i,At(s.Rings[i]),i==s.Next?pulse:1,i==s.Next?Gold:Lavender);
            }
            actors[3].gameObject.SetActive(s.HazardY.HasValue);
            if(s.HazardY.HasValue)actors[3].localPosition=BoardPoint(480,s.HazardY.Value,.81f);
            Stroke(0,At(s.At,.19f),At(s.At+dir*125,.19f),.12f,s.Braking?Rose:Gold);
            Stroke(1,At(s.At),At(s.Target),.055f,Mint);
            status=s.Braking?"브레이크!":"1P  민트색 길로  ·  2P  밀어 줘!";
        }
        void DrawBarrel(Point p,float pulse)
        {
            var b=game.Barrel;
            for(int i=0;i<3;i++)
            {
                actors[i].gameObject.SetActive(!b.Broken[i]);
                actors[i].localPosition=BoardPoint(250+230*i,172,.9f);
                Tint(actors[i],i==b.Target?Gold:Lavender*.6f);
            }
            actors[3].gameObject.SetActive(b.Guard!=null);
            if(b.Guard!=null){actors[3].localPosition=BoardPoint(b.Guard.X,265,.31f);Tint(actors[3],Rose);}
            if(b.Lit)Mark(0,At(p),1.3f*pulse,Gold);
            if(b.Charge>0)Stroke(0,At(p,.2f),At(p+b.Aim*(120+b.Charge*240),.2f),.105f,b.Lit?Gold:Rose);
            status=!b.Lit?"2P  통 가까이에서 ENTER":b.Charge>.65?"금빛 문으로 SPACE 떼기":"1P  SPACE 꾹";
        }
        void DrawTether(Point p,Point q,float pulse)
        {
            var r=game.Rope;
            Stroke(0,At(p,.58f),At(q,.58f),r.Taut?.115f:.036f,r.Taut?Gold:Lavender);
            int caught=0;bool danger=false;
            for(int i=0;i<4;i++)
            {
                var ghost=i<r.Ghosts.Count?r.Ghosts[i]:null;
                actors[i].gameObject.SetActive(ghost!=null&&!ghost.DeadAt.HasValue);
                if(ghost==null||ghost.DeadAt.HasValue)continue;
                actors[i].localPosition=At(ghost.At,.84f*pulse);
                if(!ghost.Snared)continue;
                Mark(i,At(ghost.At),1,ghost.Cursed?Rose:Mint);
                if(ghost.Cursed)danger=true;else caught++;
            }
            if(r.Taut)Stroke(1,At(p,.28f),At(p+(q-p)*r.Grip,.28f),.045f,r.Grip<.25?Rose:Mint);
            status=danger?"빨간 유령!  SPACE 떼기":caught>=r.Need?"지금 ENTER!":
                   game.Elapsed<r.RecoverUntil?"줄 회복 중":"줄에 유령 "+r.Need+"마리 걸기";
        }
    }
}
