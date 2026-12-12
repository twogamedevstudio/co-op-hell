using System;
using UnityEngine;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem;
#endif

namespace CoopHell
{
    // Optional keyboard adapter for the scene-independent Expedition. The same
    // controller can be driven by local multiplayer, touch, or deterministic replays.
    public sealed partial class ArcadePlaytest
    {
        Expedition journey;
        object displayed;
        string skinA,skinB;
        int modeId,drill;
        ReadyGate gate;
        const string SeenIntro="hell.story.introSeen";
        readonly int[] cursors=new int[2];
        readonly bool[] locked=new bool[2];
        readonly int[] directions=new int[2];
        const string HighWins="hell.endless.bestWins",HighScore="hell.endless.best";
        readonly string[] classicTitles={"폭주 광차","펄펄 대장간","지하 감옥"};
        int JourneyKey(ref InputFrame a,ref InputFrame b)
        {
#if ENABLE_INPUT_SYSTEM
            var k=Keyboard.current;
            if(k==null)return 0;
            a.Freeze=k.qKey.wasPressedThisFrame||k.leftShiftKey.wasPressedThisFrame;
            b.Freeze=k.slashKey.wasPressedThisFrame||k.rightShiftKey.wasPressedThisFrame;
            if(k.f1Key.wasPressedThisFrame)return 1;
            if(k.f2Key.wasPressedThisFrame)return 2;
            if(k.f3Key.wasPressedThisFrame)return 3;
            if(k.f4Key.wasPressedThisFrame)return 4;
            if(k.f5Key.wasPressedThisFrame)return 5;
            if(k.f6Key.wasPressedThisFrame)return 6;
#else
            a.Freeze=Input.GetKeyDown(KeyCode.Q)||Input.GetKeyDown(KeyCode.LeftShift);
            b.Freeze=Input.GetKeyDown(KeyCode.Slash)||Input.GetKeyDown(KeyCode.RightShift);
            for(int i=0;i<6;i++)if(Input.GetKeyDown((KeyCode)((int)KeyCode.F1+i)))return i+1;
#endif
            return 0;
        }
        void DropJourney()
        {
            if(journey!=null)journey.Sound-=PlayEffect;
            journey=null;displayed=null;gate=null;rehearsal=null;
        }
        void StartJourney(int mode,int layout=0)
        {
            DropJourney();modeId=mode;drill=layout;
            if(mode==6)
            {
                var dice=new Seeded(BitConverter.ToUInt32(Guid.NewGuid().ToByteArray(),0));
                journey=new Expedition(rules,seed,dice.Next,PlayerPrefs.GetInt(HighWins),PlayerPrefs.GetInt(HighScore));
            }
            else if(mode==5)journey=new Expedition(rules,BitConverter.ToUInt32(Guid.NewGuid().ToByteArray(),0));
            else
            {
                var boards=MatchExample.PracticeBoards(rules,mode==4?layout:0);
                journey=new Expedition(rules,seed,mode-1,boards);
            }
            journey.Sound+=PlayEffect;
            if(mode==5)StartReel(PlayerPrefs.GetInt(SeenIntro)==1?ReelKind.Encore:ReelKind.Intro);
            else BeginGate();
        }
        void BeginGate()
        {
            displayed=null;gate=new ReadyGate(rules);gate.Sound+=PlayEffect;
            PaintJourney(default,default);
        }
        void PaintJourney(InputFrame a,InputFrame b)
        {
            var match=journey.ActiveBranch;
            object room=(object)match??(object)journey.ActiveCart??journey.ActiveClassic;
            string left=journey.Form(0),right=journey.Form(1);
            int pieces=BodyMask();
            if(room!=displayed||skinA!=left||skinB!=right||outfit!=pieces)
            {
                displayed=room;skinA=left;skinB=right;outfit=pieces;
                if(match!=null)Open(Array.IndexOf(Ids,match.Board.id),0,match);
                else PrepareClassic(left,right);
            }
            if(match!=null)Draw(a,b);
            else DrawClassic(a,b);
            bool riding=journey.ActiveCart!=null||match?.Board.id=="sledGale";
            MoveBody(first,a,riding);MoveBody(second,b,riding);
            if(journey.Boss!=null)PaintSpell(journey.Boss);
        }
        void StartChoice()
        {
            for(int i=0;i<2;i++)
            {
                locked[i]=journey.Body.Full(i);
                cursors[i]=locked[i]?-1:Array.FindIndex(rules.parts,p=>!journey.Body.Has(i,p.id));
                directions[i]=0;
            }
        }
        void Choose(int i,InputFrame p)
        {
            if(locked[i])return;
            int n=rules.parts.Length,delta=Math.Sign(p.X);
            if(delta!=0&&directions[i]!=delta)
            {
                do{cursors[i]=(cursors[i]+n+delta)%n;}while(journey.Body.Has(i,rules.parts[cursors[i]].id));
                PlayEffect("dialTick");
            }
            directions[i]=delta;
            if(p.Pressed){locked[i]=true;PlayEffect("confirm");}
        }
        string Selection(int i){return cursors[i]<0?null:rules.parts[cursors[i]].id;}
        void JourneyInput(InputFrame a,InputFrame b,bool retry,bool cycle,bool escape)
        {
            if(suspended)return;
            if(retry&&(modeId<=4||journey.Phase==JourneyPhase.Over)){StartJourney(modeId,drill);return;}
            if(modeId==4&&cycle){StartJourney(4,(drill+1)%(rules.cycles.Length+1));return;}
            if(escape){journey.Release();paused=!paused;HoldAudio(paused);return;}
            if(paused)return;
            if(rehearsal!=null){PlayRehearsal();return;}
            if(gate!=null)
            {
                if(gate.Tick(Math.Min(.25,Time.deltaTime),a,b,reducedMotion))gate=null;
                return;
            }
            switch(journey.Phase)
            {
                case JourneyPhase.Reward:
                    Choose(0,a);Choose(1,b);
                    if(locked[0]&&locked[1]&&journey.Claim(Selection(0),Selection(1)))
                    {
                        PlayEffect("cartUpgrade");PaintJourney(default,default);
                    }
                    return;
                case JourneyPhase.Continue:
                case JourneyPhase.Retry:
                    if((a.Pressed||b.Pressed)&&journey.Advance())BeginGate();
                    return;
                case JourneyPhase.Normal:case JourneyPhase.Restored:case JourneyPhase.Over:case JourneyPhase.PracticeEnd:return;
            }
            double dt=Math.Min(Time.deltaTime,.15);
            int steps=Math.Max(1,(int)Math.Ceiling(dt*60));
            for(int j=0;j<steps;j++)
            {
                var boss=journey.Boss;
                int seat=boss?.FixSeat??-1;
                double age=boss?.FixAge??0;
                var phase=journey.Tick(dt/steps,a,b);
                a.Pressed=b.Pressed=a.Freeze=b.Freeze=false;
                SpellCue(boss,seat,age);
                if(phase!=JourneyPhase.Play)break;
            }
            PaintJourney(a,b);
            switch(journey.Phase)
            {
                case JourneyPhase.Reward:StartChoice();break;
                case JourneyPhase.Over:
                    var loop=journey.Endless;
                    if(!loop.Assisted)
                    {
                        PlayerPrefs.SetInt(HighScore,Math.Max(loop.BestScore,PlayerPrefs.GetInt(HighScore)));
                        PlayerPrefs.SetInt(HighWins,Math.Max(loop.BestWins,PlayerPrefs.GetInt(HighWins)));
                        PlayerPrefs.Save();
                    }
                    break;
                case JourneyPhase.Restored:StartReel(ReelKind.Restored);break;
                case JourneyPhase.Normal:StartReel(ReelKind.Normal);break;
            }
        }
        string PlaceName()
        {
            var boss=journey.Boss;
            int slot=boss?.Stage??journey.Gate;
            string room=journey.ActiveBranch?.Board.title??classicTitles[slot];
            return (boss!=null?"마녀의 결계   ·   ":"")+room;
        }
        string JourneyStatus()
        {
            var boss=journey.Boss;
            if(gate!=null)return gate.Unlocked?"열렸다!":"SPACE  +  ENTER    함께 꾹";
            if(boss==null)return status;
            switch(boss.Phase)
            {
                case BattlePhase.Countdown:return Math.Ceiling(3*boss.Countdown/1.2-1e-8).ToString();
                case BattlePhase.Closing:return "봉인 성공!";
                case BattlePhase.Omen:return "마녀    "+(boss.Rewrite==null?rules.chatter.forced[0]:rules.chatter.rewrite[0]);
                case BattlePhase.Refit:return boss.PartnerTarget==null?
                    (boss.FixSeat+1)+"P    →    "+NameForForm(boss.FixTarget):
                    "1P    →    "+NameForForm(boss.FixSeat==0?boss.FixTarget:boss.PartnerTarget)+"     2P    →    "+
                    NameForForm(boss.FixSeat==1?boss.FixTarget:boss.PartnerTarget);
                case BattlePhase.Rewrite:return "마녀    "+rules.chatter.rewrite[1]+"    "+boss.Rewrite.title;
                case BattlePhase.Turn:return "마녀    "+(boss.Returning?rules.chatter.resuming:
                    boss.Parked>=0?rules.chatter.forced:rules.chatter.turn)[1];
                case BattlePhase.Finishing:return boss.Restored?"마녀    "+rules.chatter.restore[1]:"마지막 합동 공격!";
            }
            if(boss.Holding)
            {
                string f=boss.FixTarget;
                return "마녀    "+rules.chatter.curse[1]+"     "+(boss.FixSeat+1)+"P   "+
                    (f=="sword"?"검":f=="wand"?"지팡이":rules.GetMutation(f).name);
            }
            return status;
        }
        string NameForForm(string id)
        {
            return id=="sword"?"검":id=="wand"?"지팡이":rules.GetMutation(id).name;
        }
        void PartChoice(int i)
        {
            int cursor=cursors[i];
            string key=i==0?"A D    SPACE":"← →    ENTER";
            string title=cursor<0?"완성!":rules.parts[cursor].name;
            Label(225+i*100,(i+1)+"P    "+(locked[i]?title+"    확인":"<   "+title+"   >     "+key),i==0?Gold:Mint,23);
            if(cursor>=0)Label(268+i*100,rules.parts[cursor].summary,Color.white,17);
        }
        void JourneyHud()
        {
            var loop=journey.Endless;var boss=journey.Boss;
            string top=loop!=null?loop.Number+"R   목숨 "+loop.Lives+"    "+loop.Wins+"승    최고 "+Math.Max(loop.BestWins,loop.Wins)+"승":
                journey.Story!=null?(journey.Gate+1)+" / 4":modeId==4?"마녀전 연습   "+(drill==0?"기본":rules.cycles[drill-1].label):"한 판";
            Color dusk=new Color(.085f,.06f,.17f,.88f);
            Box(new Rect(0,0,1280,111),dusk);
            Label(4,top+"        "+PlaceName()+"        "+journey.Complete+" / "+journey.Needed+
                "        "+Math.Ceiling(journey.TimeLeft)+"초",Color.white,20);
            Label(51,JourneyStatus(),Gold,26);
            Box(new Rect(0,590,1280,130),dusk);
            if(game!=null)
            {
                Label(588,"1P    "+current.keys[0],Gold,19);
                Label(625,"2P    "+current.keys[1],Mint,19);
            }
            else
            {
                ClassicMarkers();
                Label(592,"1P     WASD   +   SPACE                            2P     방향키   +   ENTER",Color.white,21);
                Label(629,classHint,Gold,19);
            }
            if(boss!=null&&boss.Parked>=0)Label(536,"광차 정지    "+boss.Sectors[0].Complete+" / "+boss.Needed,Lavender,19);
            else if(boss?.Rewrite!=null)Label(536,boss.Rewrite.title,Lavender,19);
            string practice=modeId==4?"    X 결계 바꾸기"+(witchDuets?"    V 시연":""):"";
            Label(666,rehearsal!=null?"두 사람 시연    ESC 멈춤    V 직접 하기    X 결계 바꾸기":
                "ESC 멈춤    Q / Shift 시간 정지    TAB 도감"+(modeId<=4?"    R 다시 하기":"")+practice,Color.white,15);
            if(!paused&&gate!=null)
            {
                Box(new Rect(260,111,760,14),dusk);
                float left=(float)gate.Fill[0]*368,right=(float)gate.Fill[1]*368;
                if(left>0)Box(new Rect(634-left,114,left,8),Gold);
                if(right>0)Box(new Rect(646,114,right,8),Mint);
            }
            if(!paused&&journey.Phase==JourneyPhase.Play)return;
            Box(new Rect(176,145,928,345),new Color(.085f,.06f,.16f,.97f));
            if(paused){Label(284,"잠시 멈춤      ESC 계속",Gold,27);return;}
            switch(journey.Phase)
            {
                case JourneyPhase.Reward:
                    Label(165,"돌려받을 부위",Color.white,23);PartChoice(0);PartChoice(1);break;
                case JourneyPhase.Over:
                    Label(235,loop.Wins+"승     최고 "+loop.BestWins+"승",Gold,38);
                    Label(331,"R  다시 도전      TAB 도감",Color.white,21);break;
                case JourneyPhase.PracticeEnd:
                    Label(247,journey.Result==Outcome.Won?"성공!":"한 번 더!",Gold,38);
                    Label(330,"R 다시 도전      F5 스토리      F6 무한",Color.white,19);break;
                case JourneyPhase.Retry:
                    Label(237,"결계가 닫혔어요",Rose,29);
                    Label(330,"SPACE 또는 ENTER    마녀전 다시 도전",Color.white,20);break;
                case JourneyPhase.Continue:
                    var change=journey.Changed;
                    string title=journey.Result==Outcome.Won?"관문 돌파!":"다음 기회에!";
                    if(change!=null)title=(change.seat+1)+"P   "+change.name;
                    Label(221,title,Gold,35);
                    if(change!=null)Label(288,"마녀    "+rules.chatter.Tease(change.id),Lavender,23);
                    Label(375,"SPACE 또는 ENTER    다음 관문",Color.white,21);break;
            }
        }
    }
}
