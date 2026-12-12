using UnityEngine;

namespace CoopHell
{
    public sealed partial class ArcadePlaytest
    {
        // The same C# Expedition drives live practice and recorded inputs. No
        // outcome, animation frame, timer or Unity object is stored in a take.
        public TextAsset witchDuets;
        MatchExample[] practices;
        MatchExample rehearsal;
        int practiceFrame;
        double practiceLag;

        void ToggleRehearsal()
        {
            if(rehearsal!=null){StartJourney(4,drill);return;}
            if(practices==null)practices=MatchExample.ParseWitch(rules,witchDuets.bytes);
            DropJourney();
            rehearsal=practices[drill];
            journey=rehearsal.StartWitch(rules,drill);
            journey.Sound+=PlayEffect;
            practiceLag=0;practiceFrame=0;
            PaintJourney(default,default);
        }
        void PlayRehearsal()
        {
            if(practiceFrame>=rehearsal.Count)return;
            practiceLag+=System.Math.Min(.25,Time.deltaTime);
            int start=practiceFrame;
            while(practiceLag>=rehearsal.Step&&practiceFrame<rehearsal.Count)
            {
                var boss=journey.Boss;
                int seat=boss.FixSeat;
                double age=boss.FixAge;
                rehearsal.StepWitch(rules,journey,practiceFrame++);
                SpellCue(boss,seat,age);
                practiceLag-=rehearsal.Step;
            }
            if(start==practiceFrame)return;
            PaintJourney(rehearsal.Read(practiceFrame-1,0),rehearsal.Read(practiceFrame-1,1));
        }
        void SpellCue(BossRoom boss,int seat,double age)
        {
            if(boss==null||boss.FixSeat<0)return;
            if(boss.FixSeat!=seat)PlayEffect("witchCurse");
            else if(age<rules.fixTiming.impact&&boss.FixAge>=rules.fixTiming.impact)PlayEffect("spell");
        }

        // Presentation is a function of the battle phase. Pause, frame-step and
        // a slow machine cannot accumulate an extra turn or move a hit target.
        Transform spellFrame,witch,halo;
        MoonActor caster;
        readonly Transform[] shards=new Transform[12],omens=new Transform[2],crowns=new Transform[2];
        readonly string[] pending=new string[2];
        Mesh seal;
        // A beveled medallion with a broken gold edge. One mesh is shared by
        // the caster and both item highlights. Keep it outside collision layers.
        static Mesh MakeMedallion()
        {
            const int n=72;
            var vertices=new System.Collections.Generic.List<Vector3>();
            var colors=new System.Collections.Generic.List<Color>();
            var triangles=new System.Collections.Generic.List<int>();
            Vector3 V(float i,float r,float z)
            {
                float theta=i*Mathf.PI*2/n;
                return new Vector3(Mathf.Cos(theta)*r,Mathf.Sin(theta)*r,z);
            }
            void Band(int i,float inner,float outer,Color c,float z=0)
            {
                int at=vertices.Count;
                vertices.Add(V(i,outer,z));vertices.Add(V(i,inner,z));
                vertices.Add(V(i+1,inner,z));vertices.Add(V(i+1,outer,z));
                for(int k=0;k<4;k++)colors.Add(c);
                triangles.Add(at);triangles.Add(at+1);triangles.Add(at+2);
                triangles.Add(at+2);triangles.Add(at+3);triangles.Add(at);
            }
            for(int i=0;i<n;i++)
            {
                // The plume and hat stay readable even against a bright floor.
                Color plum=new Color(.134f,.077f,.221f,1);
                Band(i,0,.895f,plum);
                Band(i,.895f,.927f,new Color(.45f,.32f,.58f,1));
                Band(i,.927f,.982f,plum);
                Band(i,.982f,1,Color.white);
                if(i%6<4)Band(i,1.03f,1.043f,Color.white);
                if(i%6==0)
                {
                    int at=vertices.Count;
                    vertices.Add(V(i,1.075f,0));vertices.Add(V(i-.34f,1.126f,0));
                    vertices.Add(V(i,1.237f,0));vertices.Add(V(i+.34f,1.126f,0));
                    for(int k=0;k<4;k++)colors.Add(Color.white);
                    triangles.Add(at);triangles.Add(at+1);triangles.Add(at+2);
                    triangles.Add(at+2);triangles.Add(at+3);triangles.Add(at);
                }
            }
            var mesh=new Mesh{name="Reverse seal"};
            mesh.SetVertices(vertices);mesh.SetColors(colors);mesh.SetTriangles(triangles,0);
            mesh.RecalculateNormals();mesh.RecalculateBounds();
            return mesh;
        }
        Transform Medallion()
        {
            if(!seal)seal=MakeMedallion();
            var go=new GameObject("Engraved seal");
            go.transform.SetParent(spellFrame,false);
            go.AddComponent<MeshFilter>().sharedMesh=seal;
            go.AddComponent<MeshRenderer>().sharedMaterial=material;
            return go.transform;
        }
        void ClearSpellVisuals()
        {
            if(spellFrame){spellFrame.gameObject.SetActive(false);Destroy(spellFrame.gameObject);}
            spellFrame=null;
            if(seal)Destroy(seal);seal=null;
            for(int i=0;i<2;i++){pending[i]=null;omens[i]=null;}
        }
        Transform Ornament(string id)
        {
            var item=Spawn(id);
            item.SetParent(spellFrame,false);
            return item;
        }
        void Summon()
        {
            spellFrame=new GameObject("Witch • Reverse").transform;
            spellFrame.SetParent(transform,false);
            witch=Ornament("cast_witch");caster=witch.GetComponent<MoonActor>();
            halo=Medallion();
            for(int i=0;i<shards.Length;i++)shards[i]=Ornament("prop_crystal");
            for(int i=0;i<2;i++)
            {
                crowns[i]=Medallion();
                Tint(crowns[i],i==0?Gold:Mint);
            }
        }
        void Emblem(int i,string id,float amount,float clock)
        {
            bool visible=!string.IsNullOrEmpty(id)&&amount>.001f;
            if(visible&&pending[i]!=id)
            {
                if(omens[i]){omens[i].gameObject.SetActive(false);Destroy(omens[i].gameObject);}
                omens[i]=Ornament("hero_"+id);pending[i]=id;
            }
            crowns[i].gameObject.SetActive(visible);
            if(omens[i])omens[i].gameObject.SetActive(visible);
            if(!visible)return;
            float side=i==0?-1:1;
            var center=new Vector3(side*.406f,.019f+.014f*Mathf.Sin(clock*4+i*2),0);
            crowns[i].localPosition=center;
            crowns[i].localScale=Vector3.one*(.122f*amount);
            crowns[i].localRotation=Quaternion.Euler(0,0,side*clock*19);
            var item=omens[i];
            item.localPosition=center+new Vector3(0,-.085f*amount,-.104f);
            item.localScale=Vector3.one*(.18f*amount);
            item.localRotation=Quaternion.Euler(-4,side*(12+14*Mathf.Sin(clock*2)),side*6);
        }
        void PaintSpell(BossRoom boss)
        {
            bool omen=boss.Warning,turn=boss.Phase==BattlePhase.Turn;
            bool cast=boss.Phase==BattlePhase.Rewrite||boss.Phase==BattlePhase.Refit;
            var fx=rules.fixTiming;
            float age=(float)boss.FixAge;
            float warning=omen?1-(float)(boss.WarningTime/(boss.Rewrite==null?rules.intrusion.turn:rules.intrusion.curse)):0;
            float spin=turn?Mathf.SmoothStep(0,1,(float)boss.Progress):0;
            float bind=cast?Mathf.SmoothStep(0,1,age/(float)fx.bind):0;
            float after=cast?Mathf.SmoothStep(0,1,(age-(float)fx.bind)/(float)(fx.duration-fx.bind)):0;
            float arrive=boss.Phase==BattlePhase.Countdown?Mathf.SmoothStep(0,1,((float)boss.Countdown-.72f)/.48f):0;
            if(!reducedMotion)
            {
                float sign=(boss.Stage+1)%3==boss.Destination?1:-1;
                float twist=turn?-sign*110*spin:cast?12*(bind-after):0;
                float size=1-.45f*spin-.22f*(bind-after)-.24f*arrive;
                var pivot=journey.ActiveCart!=null?new Vector3(0,0,2.8f):Vector3.zero;
                var rotation=Quaternion.Euler(0,twist,0);
                stage.localScale=Vector3.one*size;
                stage.localRotation=rotation;
                stage.localPosition=pivot-rotation*pivot*size;
            }
            else
            {
                stage.localScale=Vector3.one;stage.localRotation=Quaternion.identity;stage.localPosition=Vector3.zero;
            }
            if(!omen&&!turn&&!cast)
            {
                if(spellFrame)spellFrame.gameObject.SetActive(false);
                return;
            }
            if(!spellFrame)Summon();
            spellFrame.gameObject.SetActive(true);
            float clock=reducedMotion?0:(float)boss.Elapsed;
            float weight=reducedMotion?1:omen?Mathf.SmoothStep(0,1,warning*4):turn?
                (boss.Parked>=0&&!boss.Returning?1:Mathf.SmoothStep(0,1,spin*4))*Mathf.SmoothStep(1,0,(spin-.6f)/.4f):
                (boss.Rewrite!=null?1:Mathf.SmoothStep(0,1,age/.26f))*(1-after);
            float pulse=reducedMotion?0:Mathf.Sin(clock*4);
            const float depth=5.4f;
            float span=depth*2*Mathf.Tan(gameCamera.fieldOfView*Mathf.Deg2Rad*.5f);
            spellFrame.position=gameCamera.ViewportToWorldPoint(new Vector3(.5f,.49f,depth));
            spellFrame.rotation=gameCamera.transform.rotation;
            spellFrame.localScale=Vector3.one*(Mathf.Max(weight,.001f)*span*Mathf.Min(1,gameCamera.aspect/1.33f));
            float star=.42f+.015f*pulse;
            witch.localPosition=new Vector3(0,-.197f+.014f*pulse,-.03f);
            witch.localRotation=Quaternion.Euler(0,Mathf.Sin(clock*2)*11,pulse*4);
            witch.localScale=Vector3.one*star;
            caster.mood=cast||turn?2:0;
            caster.gesture=reducedMotion?.65f:Mathf.Clamp01(.2f+warning+bind+Mathf.Sin(spin*Mathf.PI));
            halo.localPosition=Vector3.forward*.14f;
            halo.localRotation=Quaternion.Euler(0,0,-clock*17);halo.localScale=Vector3.one*(.240f+.005f*pulse);
            Tint(halo,boss.Rewrite!=null?Color.Lerp(Rose,Lavender,.64f):Lavender);
            for(int i=0;i<shards.Length;i++)
            {
                float a=2*Mathf.PI*(i+.5f)/shards.Length-clock*.2967f;
                var gem=shards[i];
                float radius=.269f+.011f*Mathf.Cos(a*4+clock);
                gem.localPosition=new Vector3(Mathf.Cos(a)*radius,Mathf.Sin(a)*radius,.06f);
                gem.localScale=Vector3.one*(i%3==0?.047f:.026f);
                gem.localRotation=Quaternion.Euler(0,clock*83,a*Mathf.Rad2Deg-90);
                Tint(gem,i%3==0?Gold:Lavender);
            }
            for(int i=0;i<2;i++)
            {
                var next=boss.Rewrite;
                string id=next!=null?(i==0?next.left[0]:next.right[0]):
                    i==boss.FixSeat?boss.FixTarget:boss.PartnerTarget;
                Emblem(i,id,reducedMotion?1:omen?Mathf.SmoothStep(0,1,warning*2):1,clock);
            }
        }
    }
}
