using System;
using System.Collections.Generic;
using UnityEngine;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem;
#endif

namespace CoopHell
{
    // Presentation adapter for the same Storyboard read by the web director.
    // Keep the playable rules and the reel clock independent of AudioSource / Input.
    public sealed partial class ArcadePlaytest
    {
        public Texture2D[] illustrations;
        public AudioClip[] effects;
        public AudioClip castleMusic,battleMusic;
        readonly Dictionary<string,AudioClip> bank=new Dictionary<string,AudioClip>();
        AudioSource bed,tones,dialogue;
        StoryReel reel;
        string lastSet;
        int lastShot;
        bool suspended;
        Transform sparkle;

        AudioSource Channel(float volume)
        {
            var channel=gameObject.AddComponent<AudioSource>();
            channel.volume=volume;channel.spatialBlend=0;channel.playOnAwake=false;
            return channel;
        }
        void PrepareAudio()
        {
            foreach(var effect in effects)if(effect)bank[effect.name]=effect;
            bed=Channel(.15f);tones=Channel(.64f);dialogue=Channel(.77f);bed.loop=true;
        }
        void PlayEffect(string key)
        {
            if(bank.TryGetValue(key,out AudioClip clip))tones.PlayOneShot(clip);
        }
        void Music(AudioClip music)
        {
            if(bed.clip==music&&bed.isPlaying)return;
            bed.Stop();bed.clip=music;if(music)bed.Play();
        }
        void HoldAudio(bool hold)
        {
            if(!bed)return;
            if(hold){bed.Pause();tones.Pause();dialogue.Pause();}
            else{bed.UnPause();tones.UnPause();dialogue.UnPause();}
        }
        void ClearStage()
        {
            if(stage){stage.gameObject.SetActive(false);Destroy(stage.gameObject);}
            if(game!=null)game.Sound-=PlayEffect;
            if(reel!=null)reel.Signal-=PlayEffect;
            game=null;reel=null;demonstration=null;
            dialogue.Stop();tones.Stop();paused=false;
            sparkle=null;lastSet=null;lastShot=-1;
            ClearSpellVisuals();
        }
        void StartReel(ReelKind kind)
        {
            ClearStage();
            reel=new StoryReel(rules.storyboard,kind,reducedMotion);
            reel.Signal+=PlayEffect;Music(castleMusic);SetShot();
        }
        void SetShot()
        {
            Shot shot=reel.Current;
            lastShot=reel.Index;dialogue.Stop();
            if(bank.TryGetValue("line_"+(reel.Kind==ReelKind.Encore?"encore":shot.id),out var line))
            {
                dialogue.clip=line;dialogue.Play();
            }
            if(lastSet==shot.set)return;
            lastSet=shot.set;
            if(stage){stage.gameObject.SetActive(false);Destroy(stage.gameObject);}
            if(shot.set!="five"&&shot.set!="clink"&&shot.set!="reveal")return;
            bool flesh=shot.set=="five";
            stage=new GameObject("Reel "+shot.set).transform;
            stage.SetParent(transform,false);
            Spawn("room_moon-chapel");
            if(flesh)
            {
                one=Spawn("cast_swordsman",2.66f);two=Spawn("cast_mage",2.66f);
                first=one.GetComponent<MoonActor>();second=two.GetComponent<MoonActor>();
            }
            else
            {
                float size=shot.set=="clink"&&journey!=null?1.98f:2.42f;
                one=Avatar(0,"sword",size,false,out first,true);
                two=Avatar(1,"wand",size,false,out second,true);
            }
            sparkle=Spawn("prop_hoop");Tint(sparkle,Gold);
            sparkle.localRotation=Quaternion.Euler(90,0,0);
            sparkle.gameObject.SetActive(false);
            gameCamera.transform.position=new Vector3(0,1.88f,-8.42f);
            gameCamera.transform.LookAt(new Vector3(0,1.13f,.03f));
            gameCamera.fieldOfView=32;
            PoseShot();
        }
        void PoseShot()
        {
            var shot=reel.Current;
            if(shot.set!="five"&&shot.set!="clink"&&shot.set!="reveal")return;
            float t=reducedMotion?0:(float)reel.SetTime*.001f;
            float age=shot.hit<=0?-10:((float)reel.Elapsed-shot.hit)*.001f;
            float u=1-Mathf.SmoothStep(0,1,Mathf.Clamp01(Mathf.Abs(age)/(age<0?.33f:.58f)));
            bool flesh=shot.set=="five";
            float bob=reducedMotion?0:.037f*Mathf.Sin(4*t);
            float hop=reducedMotion?0:u*(flesh?.48f:.32f);
            bool clap=flesh||(shot.set=="clink"&&first.palm&&second.palm);
            float x=1.78f;
            bool accent=reel.Mouth!=null;
            first.saluting=second.saluting=clap;
            first.gesture=second.gesture=u;
            first.mood=u>.7f?2:accent&&shot.role=="sword"?1:0;
            second.mood=u>.7f?2:accent&&shot.role=="wand"?1:0;
            float floor=flesh?.08f:.22f;
            one.localPosition=new Vector3(-x,floor+hop+bob,-u*.36f);
            two.localPosition=new Vector3(x,floor+hop-bob,-u*.36f);
            one.localRotation=Quaternion.Euler(0,-10,clap?2:-14*u+36*bob);
            two.localRotation=Quaternion.Euler(0,10,clap?-2:17*u-36*bob);
            Vector3 target=Vector3.zero;
            if(shot.set!="reveal")
            {
                Vector3 p=TouchPoint(0,first,one,clap),q=TouchPoint(1,second,two,clap);
                target=new Vector3(0,Mathf.Max(clap?1.58f:2.19f,Mathf.Max(p.y,q.y)),-.72f);
                one.localPosition+=(target-p)*u;
                two.localPosition+=(target-q)*u;
            }
            bool ring=age>=0&&age<.41f&&!reducedMotion;
            sparkle.gameObject.SetActive(ring);
            if(ring)
            {
                sparkle.localPosition=target+Vector3.back*.19f;
                sparkle.localScale=Vector3.one*(.16f+age*2.35f);
                Tint(sparkle,Color.Lerp(Color.white,Gold,age*2.43f));
            }
        }
        bool CinemaKeys(bool next,bool escape)
        {
            int command=-1;
            bool toggle=false;
#if ENABLE_INPUT_SYSTEM
            var keys=Keyboard.current;
            if(keys!=null)
            {
                if(keys.iKey.wasPressedThisFrame)command=0;
                if(keys.cKey.wasPressedThisFrame)command=1;
                if(keys.oKey.wasPressedThisFrame)command=2;
                if(keys.pKey.wasPressedThisFrame)command=3;
                toggle=keys.fKey.wasPressedThisFrame;
            }
#else
            if(Input.GetKeyDown(KeyCode.I))command=0;
            if(Input.GetKeyDown(KeyCode.C))command=1;
            if(Input.GetKeyDown(KeyCode.O))command=2;
            if(Input.GetKeyDown(KeyCode.P))command=3;
            toggle=Input.GetKeyDown(KeyCode.F);
#endif
            if(command>=0){DropJourney();StartReel((ReelKind)command);return true;}
            if(reel==null)return false;
            if(suspended)return true;
            if(toggle)reel.Auto=!reel.Auto;
            if(escape)reel.Skip();
            else if(next)reel.Press();
            else reel.Tick(Time.unscaledDeltaTime*1000);
            if(reel.Ended)
            {
                if(journey!=null&&(reel.Kind==ReelKind.Intro||reel.Kind==ReelKind.Encore))
                {
                    if(reel.Kind==ReelKind.Intro){PlayerPrefs.SetInt(SeenIntro,1);PlayerPrefs.Save();}
                    BeginGate();
                }
                else Open(Gallery);
                return true;
            }
            if(lastShot!=reel.Index)SetShot();
            PoseShot();
            return true;
        }
        Texture2D Art(string name){return Array.Find(illustrations,item=>item&&item.name==name);}
        void Picture(Rect area,Texture2D picture,Color color)
        {
            if(!picture)return;
            Color old=GUI.color;GUI.color=color;
            GUI.DrawTexture(area,picture,ScaleMode.ScaleAndCrop);
            GUI.color=old;
        }
        void Box(Rect area,Color tint){Picture(area,Texture2D.whiteTexture,tint);}
        void DrawReel()
        {
            Shot shot=reel.Current;
            Rect screen=new Rect(0,0,1280,720);
            var night=new Color(.085f,.053f,.135f,.94f);
            Color voice=shot.role=="sword"?Gold:shot.role=="wand"?Mint:shot.role=="witch"?Lavender:Color.white;
            if(reel.IsCard)
            {
                Picture(screen,Art(reel.Kind==ReelKind.Restored?"true-ending-victory":"outro-witch-flee"),new Color(.48f,.39f,.56f));
                text.font=reaction;Label(282,shot.title,Gold,43);text.font=typeface;
                Label(360,shot.subtitle??"일반 엔딩",Color.white,24);
                Label(590,"SPACE   도감으로",Mint,20);return;
            }
            if(shot.set!="five"&&shot.set!="clink"&&shot.set!="reveal")
            {
                Picture(screen,Art(reel.Artwork),Color.white);
                if(shot.id=="cast"&&!reducedMotion)
                {
                    float flash=1-Mathf.Clamp01(Mathf.Abs((float)reel.Elapsed-rules.storyboard.spellTiming.impact)/160);
                    Box(screen,new Color(.86f,.58f,1,.72f*flash));
                }
            }
            Box(new Rect(0,0,1280,53),night);
            Label(2,shot.scene+"     "+(reel.Index+1)+" / "+reel.Count+"        F 자동 "+(reel.Auto?"켬":"끔")+"      ESC 건너뛰기",Color.white,18);
            Box(new Rect(96,535,1088,150),night);
            Box(new Rect(96,535,1088*(float)reel.Progress,4),voice);
            Label(548,shot.who,voice,22);
            Label(596,reel.Spoken,Color.white,31);
            if(reel.Fading)Box(screen,new Color(.065f,.039f,.12f,(float)reel.Fade));
        }
    }
}
