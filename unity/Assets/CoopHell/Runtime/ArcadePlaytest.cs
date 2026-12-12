using System;
using UnityEngine;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem;
#endif

namespace CoopHell
{
    // Small native input/view adapter. Replace it without changing the clock, rules or replay format.
    public sealed partial class ArcadePlaytest : MonoBehaviour
    {
        public TextAsset rulesFile,duets;
        MatchExample[] examples;
        MatchExample demonstration;
        double demoLag;
        int demoTick;
        public GameObject[] prefabs;
        public Material material;
        public Camera gameCamera;
        public Font typeface, reaction;
        public uint seed=2722222222;
        public bool reducedMotion;
        static readonly string[] Ids={"magnetCrane","ghostDrum","duckParade","cakeFlight",
            "lanternLabyrinth","steamSluice","shieldVolley","sledGale","barrelBlast","ghostTether","cast"};
        static readonly Color Gold=new Color(1,.78f,.35f),Mint=new Color(.38f,1,.85f);
        Rules rules;
        Match game;
        int index,variant;
        Roles current;
        bool paused;
        const int Gallery=10;
        Transform stage,one,two,goal,objectInPlay,gauge,indicator;
        readonly Transform[] audience=new Transform[3];
        MoonActor first,second;
        string status="";
        GUIStyle text;
        void Start()
        {
            props=new MaterialPropertyBlock();
            PrepareAudio();
            rules=JsonUtility.FromJson<Rules>(rulesFile.text);rules.Validate();Open(0);
        }
        Transform Spawn(string id,float size=1)
        {
            GameObject source=Array.Find(prefabs,p=>p&&p.name==id);
            if(!source)throw new InvalidOperationException("Rebuild assets. Missing prefab "+id);
            var item=Instantiate(source,stage,false);
            item.transform.localScale=Vector3.one*size;
            var actor=item.GetComponent<MoonActor>();
            if(actor)actor.reducedMotion=reducedMotion;
            return item.transform;
        }
        Transform Shape(PrimitiveType type,Vector3 size,Color color)
        {
            var item=GameObject.CreatePrimitive(type);
            item.transform.SetParent(stage,false);item.transform.localScale=size;
            Destroy(item.GetComponent<Collider>());
            var r=item.GetComponent<Renderer>();r.sharedMaterial=material;
            Tint(item.transform,color);return item.transform;
        }
        MaterialPropertyBlock props;
        void Tint(Transform item,Color color)
        {
            var view=item.GetComponent<Renderer>();
            props.Clear();props.SetColor("_Tint",color);view.SetPropertyBlock(props);
        }
        Vector3 BoardPoint(double x,double y,float h=.035f)
        {
            var c=rules.coordinates;
            return new Vector3((float)((x-c.originX)/c.pixelsPerUnit),h,(float)((c.originY-y)/c.pixelsPerUnit));
        }
        void Open(int selected,int pair=0,Match live=null)
        {
            if(live==null)DropJourney();
            ClearStage();Music(selected==Gallery?castleMusic:battleMusic);
            index=selected;stage=new GameObject(Ids[index]).transform;stage.SetParent(transform,false);
            status="";
            bool gallery=index==Gallery;paused=false;
            gameCamera.transform.position=gallery?new Vector3(-.24f,1.75f,-8.4f):new Vector3(0,14.15f,-16.4f);
            gameCamera.transform.LookAt(gallery?new Vector3(-.24f,1.51f,0):new Vector3(0,.48f,.05f));
            gameCamera.fieldOfView=gallery?35.5f:28.6f;
            if(gallery)
            {
                game=null;Spawn("room_moon-chapel");
                one=Spawn("cast_swordsman",2.88f);
                two=Spawn("cast_mage",2.88f);
                first=one.GetComponent<MoonActor>();second=two.GetComponent<MoonActor>();
                goal=Spawn("cast_witch",3.04f);salute=0;
                GalleryPose(0);return;
            }
            var roles=rules.GetBoard(Ids[index]).roles;
            variant=pair%roles.Length;current=roles[variant];
            game=live??new Match(rules,Ids[index],seed,left:current.left,right:current.right);
            if(live==null)game.Sound+=PlayEffect;
            else current=Array.Find(roles,r=>r.left==game.Form(0)&&r.right==game.Form(1))??current;
            var ground=Shape(PrimitiveType.Cube,new Vector3(14.4f,.18f,6.7f),new Color(.16f,.19f,.32f));
            ground.localPosition=new Vector3(0,-.10f,0);
            Spawn("backdrop_"+game.Board.id);
            one=Avatar(0,game.Form(0),1.97f,index==7,out first);
            two=Avatar(1,game.Form(1),1.97f,index==7,out second);
            if(index<4)goal=Spawn("plate");
            else PrepareBoard();
            if(index==0)objectInPlay=Spawn("chick",1.21f);
            if(index==1)
            {
                goal.gameObject.SetActive(false);
                objectInPlay=Spawn("prop_mallet");
                gauge=Shape(PrimitiveType.Cube,Vector3.one,Gold);
                indicator=Spawn("prop_hoop",.93f);
                indicator.localPosition=BoardPoint(618,320,.72f);indicator.localRotation=Quaternion.Euler(65,0,0);
                for(int i=0;i<3;i++)audience[i]=Spawn("prop_ghost",.81f);
            }
            if(index==2)
            {
                objectInPlay=Spawn("duck",1.23f);
                gauge=Shape(PrimitiveType.Cube,new Vector3(4.28f,.06f,1.65f),Mint);
            }
            if(index==3)objectInPlay=Spawn("prop_pancake");
            Draw(new InputFrame(),new InputFrame());
        }
        static InputFrame Frame(int x,int y,bool held,bool pressed)
        {
            double length=Math.Max(1,Math.Sqrt(x*x+y*y));
            return new InputFrame(x/length,y/length,held,pressed);
        }
        void ToggleExample()
        {
            var take=demonstration==null?FindExample():null;
            Open(index,variant);
            if(take==null)return;
            game.Sound-=PlayEffect;
            game=take.Start(rules);game.Sound+=PlayEffect;
            demoLag=0;demoTick=0;demonstration=take;
            Draw(default,default);
        }
        MatchExample FindExample()
        {
            if(examples==null)examples=MatchExample.Parse(rules,duets.bytes);
            return Array.Find(examples,t=>t.Id==Ids[index]&&t.Left==current.left&&t.Right==current.right);
        }
        void PlayExample()
        {
            var take=demonstration;
            demoLag+=Math.Min(.25,Time.deltaTime);
            InputFrame a=default,b=default;
            bool changed=false;
            while(demoLag>=take.Step&&demoTick<take.Count)
            {
                a=take.Read(demoTick,0);b=take.Read(demoTick,1);
                game.Tick(take.Step,a,b);
                demoLag-=take.Step;demoTick++;changed=true;
            }
            if(changed)Draw(a,b);
        }
        void OnApplicationFocus(bool focused)
        {
            suspended=!focused;
            if(!focused&&reel==null)
            {
                if(journey!=null){journey.Release();paused=true;}
                else if(game!=null&&game.Result==Outcome.Playing){if(demonstration==null)game.ReleaseInputs();paused=true;}
            }
            HoldAudio(suspended||paused);
        }
        void Update()
        {
            int target=-1;
            bool retry=false,cycle=false,freeze=false,preview=false;
            InputFrame a=default(InputFrame),b=default(InputFrame);
#if ENABLE_INPUT_SYSTEM
            var k=Keyboard.current;
            if(k!=null)
            {
                if(k.digit1Key.wasPressedThisFrame)target=0;
                if(k.digit2Key.wasPressedThisFrame)target=1;
                if(k.digit3Key.wasPressedThisFrame)target=2;
                if(k.digit4Key.wasPressedThisFrame)target=3;
                if(k.digit5Key.wasPressedThisFrame)target=4;
                if(k.digit6Key.wasPressedThisFrame)target=5;
                if(k.digit7Key.wasPressedThisFrame)target=6;
                if(k.digit8Key.wasPressedThisFrame)target=7;
                if(k.digit9Key.wasPressedThisFrame)target=8;
                if(k.digit0Key.wasPressedThisFrame)target=9;
                if(k.tabKey.wasPressedThisFrame)target=Gallery;
                preview=k.vKey.wasPressedThisFrame;
                retry=k.rKey.wasPressedThisFrame;cycle=k.xKey.wasPressedThisFrame;freeze=k.escapeKey.wasPressedThisFrame;
                a=Frame((k.dKey.isPressed?1:0)-(k.aKey.isPressed?1:0),(k.sKey.isPressed?1:0)-(k.wKey.isPressed?1:0),
                        k.spaceKey.isPressed,k.spaceKey.wasPressedThisFrame);
                b=Frame((k.rightArrowKey.isPressed?1:0)-(k.leftArrowKey.isPressed?1:0),(k.downArrowKey.isPressed?1:0)-(k.upArrowKey.isPressed?1:0),
                        k.enterKey.isPressed||k.numpadEnterKey.isPressed,k.enterKey.wasPressedThisFrame||k.numpadEnterKey.wasPressedThisFrame);
            }
#else
            for(int i=0;i<10;i++)if(Input.GetKeyDown((KeyCode)((int)KeyCode.Alpha0+(i+1)%10)))target=i;
            if(Input.GetKeyDown(KeyCode.Tab))target=Gallery;
            preview=Input.GetKeyDown(KeyCode.V);
            retry=Input.GetKeyDown(KeyCode.R);cycle=Input.GetKeyDown(KeyCode.X);freeze=Input.GetKeyDown(KeyCode.Escape);
            a=Frame((Input.GetKey(KeyCode.D)?1:0)-(Input.GetKey(KeyCode.A)?1:0),(Input.GetKey(KeyCode.S)?1:0)-(Input.GetKey(KeyCode.W)?1:0),
                    Input.GetKey(KeyCode.Space),Input.GetKeyDown(KeyCode.Space));
            b=Frame((Input.GetKey(KeyCode.RightArrow)?1:0)-(Input.GetKey(KeyCode.LeftArrow)?1:0),
                    (Input.GetKey(KeyCode.DownArrow)?1:0)-(Input.GetKey(KeyCode.UpArrow)?1:0),
                    Input.GetKey(KeyCode.Return)||Input.GetKey(KeyCode.KeypadEnter),Input.GetKeyDown(KeyCode.Return)||Input.GetKeyDown(KeyCode.KeypadEnter));
#endif
            if(target>=0){Open(target);return;}
            int mode=JourneyKey(ref a,ref b);
            if(mode>0){StartJourney(mode);return;}
            if(CinemaKeys(a.Pressed||b.Pressed,freeze))return;
            if(journey!=null)
            {
                if(preview&&modeId==4&&witchDuets)ToggleRehearsal();
                else JourneyInput(a,b,retry,cycle,freeze);
                return;
            }
            if(game==null){GalleryPose(a.Held&&b.Held?1:0);return;}
            if(preview&&duets){ToggleExample();return;}
            if(retry||(cycle&&game.Board.roles.Length>1)){Open(index,variant+(cycle?1:0));return;}
            if(game.Result!=Outcome.Playing)return;
            if(freeze){if(demonstration==null)game.ReleaseInputs();paused=!paused;HoldAudio(paused);return;}
            if(paused||suspended)return;
            if(demonstration!=null){PlayExample();return;}
            double dt=Math.Min(Time.deltaTime,.15);
            int steps=Math.Max(1,(int)Math.Ceiling(dt*60));
            for(int i=0;i<steps;i++)
            {
                game.Tick(dt/steps,a,b);
                a.Pressed=b.Pressed=false;
            }
            Draw(a,b);
        }
        void Draw(InputFrame a,InputFrame b)
        {
            float time=reducedMotion?0:(float)game.Elapsed;
            float jump=game.Flash>0&&!reducedMotion?.44f*Mathf.Abs(Mathf.Sin((float)game.Flash*4.5f)):0;
            one.localPosition=BoardPoint(game.First.X,game.First.Y,.04f+jump);
            two.localPosition=BoardPoint(game.Second.X,game.Second.Y,.04f+jump);
            one.localRotation=Quaternion.Euler(10,(float)-a.X*13,reducedMotion?0:Mathf.Sin(time*6)*5);
            two.localRotation=Quaternion.Euler(10,(float)-b.X*13,reducedMotion?0:Mathf.Cos(time*5)*5);
            first.mood=game.Flash>0?2:a.Held?1:0;
            second.mood=game.Flash>0?2:b.Held?1:0;
            switch(index)
            {
                default: DrawBoard(time,a,b);break;
                case 0:
                    var c=game.Crane;
                    goal.localPosition=BoardPoint(c.Goal,372);
                    goal.localScale=Vector3.one*(c.Nest?1.12f:1);
                    objectInPlay.localPosition=BoardPoint(c.X,c.Y,c.Carry?.5f:.18f);
                    status=c.Accept?"SPACE 떼기":c.Carry?"별로 이동 · 2P는 별 아래에서 ENTER":"1P 병아리 위로 · 2P 별 아래로";
                    break;
                case 1:
                    var d=game.Drum;
                    objectInPlay.localPosition=BoardPoint(d.Mallet,315,.72f);
                    gauge.localScale=new Vector3(Mathf.Max(.02f,3*(float)d.Power),.1f,.38f);
                    gauge.localPosition=new Vector3(-1.65f,.1f,-1.5f);
                    Tint(gauge,d.Power>=rules.tuning.ghostDrum.windup?Gold:Color.red);
                    Tint(indicator,game.StrikeNow?Mint:Color.gray);
                    for(int i=0;i<3;i++)audience[i].localPosition=new Vector3((i-1)*2.8f,i<game.Complete?1.34f:.56f,1.85f);
                    status=game.StrikeNow?"지금 ENTER!":d.Flying?"초록 원을 기다려요":d.Power>=rules.tuning.ghostDrum.windup?"SPACE 떼기":"SPACE 꾹";
                    break;
                case 2:
                    var u=game.Duck;
                    goal.localPosition=BoardPoint(u.Goal,332);
                    objectInPlay.localPosition=BoardPoint(u.Goal,332,.2f+jump);
                    gauge.gameObject.SetActive(u.Open);
                    gauge.localPosition=BoardPoint(game.Second.X,395,0);
                    Tint(gauge,u.Dry?Mint:Gold);
                    status=!u.Dry?"우산 아래로!":Math.Abs(u.Goal-game.First.X)<=rules.tuning.duckParade.reach?"오리 앞에서 SPACE":"나란히 오리 쪽으로!";
                    break;
                case 3:
                    var p=game.Cake;
                    goal.localPosition=BoardPoint(p.Goal,364);
                    objectInPlay.localPosition=BoardPoint(p.X,p.Y,.27f+1.89f*Mathf.Sin((float)p.Air*Mathf.PI));
                    objectInPlay.localRotation=Quaternion.Euler(0,0,reducedMotion?0:360*Mathf.Min(1,(float)p.Air/.55f));
                    Tint(objectInPlay,p.Bake>=rules.tuning.cakeFlight.ready?Color.white:new Color(.95f,.7f,.68f));
                    status=p.Flying?Math.Abs(p.X-p.Goal)<rules.tuning.cakeFlight.radius?"접시에서 멈춰요!":"ENTER 꾹 · 접시까지 이동":
                        p.Bake>=rules.tuning.cakeFlight.ready?"지금 SPACE!":"금빛을 기다려요";
                    break;
            }
            if(game.Flash>0)status="호흡 척척!";
            if(game.Result!=Outcome.Playing)status=game.Result==Outcome.Won?"성공!  R 다시 하기":"시간 종료  R 다시 하기";
        }
        void Label(float y,string line,Color c,int size)
        {
            text.fontSize=size;text.normal.textColor=c;
            GUI.Label(new Rect(20,y,1240,48),line,text);
        }
        void OnGUI()
        {
            if(rules==null)return;
            if(text==null)text=new GUIStyle(GUI.skin.label){font=typeface,alignment=TextAnchor.MiddleCenter};
            Matrix4x4 saved=GUI.matrix;
            GUI.matrix=Matrix4x4.Scale(new Vector3(Screen.width/1280f,Screen.height/720f,1));
            if(reel!=null){DrawReel();GUI.matrix=saved;return;}
            if(journey!=null){JourneyHud();GUI.matrix=saved;return;}
            Label(0,"1 병아리   2 큰북   3 우산   4 팬케이크   5 랜턴   6 수문   7 방패   8 썰매   9 볼링   0 유령     TAB 도감",Color.white,17);
            Label(24,"F1 광차    F2 대장간    F3 감옥    F4 마녀    F5 스토리    F6 무한",Lavender,16);
            if(game!=null)
            {
                bool pop=game.Flash>0||game.Result!=Outcome.Playing;
                if(pop&&reaction!=null)text.font=reaction;
                Label(60,paused?"잠시 멈춤  ·  ESC 계속":status,Gold,pop?31:25);
                text.font=typeface;
                Label(96,game.Board.title+"      "+game.Complete+" / "+game.Needed+"      "+Math.Ceiling(game.TimeLeft)+"초",Color.white,20);
                Label(575,"1P    "+current.keys[0],Gold,21);Label(616,"2P    "+current.keys[1],Mint,21);
                Label(662,(demonstration!=null?(game.Result==Outcome.Playing?"시연 중    V 직접 하기    ":"시연 완료    V 직접 하기    "):"V 시연    ")+"R 다시 하기    ESC 일시 정지"+(game.Board.roles.Length>1?"    X 조합 전환":""),Color.white,16);
            }
            else
            {
                Label(609,"SPACE + ENTER  하이파이브",Gold,23);
                Label(657,"I 인트로     C 재도전     O 일반 엔딩     P 진 엔딩",Color.white,18);
            }
            GUI.matrix=saved;
        }
    }
}
