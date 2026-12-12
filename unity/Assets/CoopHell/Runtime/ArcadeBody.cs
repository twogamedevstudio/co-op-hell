using UnityEngine;

namespace CoopHell
{
    public sealed partial class ArcadePlaytest
    {
        // No physics or gameplay state lives here. The transforms in rules.json
        // already use the reflected mesh coordinate system used by the importer.
        readonly Vector3[] tips=new Vector3[2];
        int outfit;

        static void SocketPose(Transform pivot,Socket point)
        {
            var m=point.m;
            var right=new Vector3(m[0],m[4],m[8]);
            var up=new Vector3(m[1],m[5],m[9]);
            var forward=new Vector3(m[2],m[6],m[10]);
            pivot.localPosition=new Vector3(m[3],m[7],m[11]);
            pivot.localRotation=Quaternion.LookRotation(forward,up);
            pivot.localScale=new Vector3(right.magnitude,up.magnitude,forward.magnitude);
        }

        int BodyMask()
        {
            int mask=0;
            for(int i=0;i<2;i++)for(int j=0;j<rules.parts.Length;j++)
                if(journey.Body.Has(i,rules.parts[j].id))mask|=1<<(i*rules.parts.Length+j);
            return mask;
        }

        Transform Avatar(int seat,string form,float size,bool riding,out MoonActor actor,bool finale=false)
        {
            var body=journey?.Body;
            bool torso=body!=null&&body.Has(seat,"torso");
            bool boots=body!=null&&(body.Has(seat,"leftLeg")||body.Has(seat,"rightLeg"));
            var pose=rules.GetPose(form,torso,boots,riding);
            var face=Spawn("hero_"+form);
            actor=face.GetComponent<MoonActor>();
            actor.phase=seat*1.65f;
            tips[seat]=new Vector3(pose.tip[0],pose.tip[1],pose.tip[2]);
            if(body==null||body.Parts[seat].Count==0)
            {
                face.localScale=Vector3.one*size;
                return face;
            }
            var root=new GameObject(form+" costume").transform;
            root.SetParent(stage,false);
            root.localScale=Vector3.one*size*(finale?1:torso?.84f:boots?.91f:1);
            face.SetParent(root,false);
            SocketPose(face,pose.Get("head"));
            string prefix=seat==0?"swordsman_":"mage_";
            foreach(string id in body.Parts[seat])
            {
                // Rest transform is kept on the pivot. Animated rotations are
                // relative to it, so new art can be swapped in without rekeying.
                var pivot=new GameObject(id+" socket").transform;
                pivot.SetParent(root,false);
                SocketPose(pivot,pose.Get(id));
                var item=Spawn(prefix+id);
                item.SetParent(pivot,false);
                switch(id)
                {
                    case "leftArm":actor.armLeft=item;break;
                    case "rightArm":actor.armRight=item;break;
                    case "leftLeg":actor.legLeft=item;break;
                    case "rightLeg":actor.legRight=item;break;
                    case "torso":
                        if(seat==0)actor.scarf=item.Find("swordsman_scarf");
                        break;
                }
                if(finale&&id==(seat==0?"leftArm":"rightArm"))
                {
                    actor.restingArm=item;
                    actor.palm=Spawn(prefix+"salute");
                    actor.palm.SetParent(pivot,false);
                    actor.palm.gameObject.SetActive(false);
                }
            }
            return root;
        }

        static void MoveBody(MoonActor actor,InputFrame input,bool riding)
        {
            actor.walk=riding?0:Mathf.Clamp01((float)(System.Math.Abs(input.X)+System.Math.Abs(input.Y)));
            actor.gesture=Mathf.MoveTowards(actor.gesture,input.Held?1:0,Time.deltaTime*9);
        }

        // Align both performers to the same point in stage space even if only
        // one of them has a torso. The effect originates at the contact itself.
        Vector3 TouchPoint(int seat,MoonActor actor,Transform root,bool clap)
        {
            if(!clap)return stage.InverseTransformPoint(root.TransformPoint(tips[seat]));
            actor.PosePalm();
            var point=actor.palm.TransformPoint(new Vector3(seat==0?.262f:-.262f,.152f,-.135f));
            return stage.InverseTransformPoint(point);
        }
    }
}
