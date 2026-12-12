using UnityEngine;

namespace CoopHell
{
    // A rigid-piece rig. Nodes are separate so animations can be replaced by a Timeline or Animator.
    public sealed class MoonActor : MonoBehaviour
    {
        public Transform head, eyes, hat, hairLeft, hairRight, scarf, armLeft, armRight, legLeft, legRight;
        public GameObject smile, laugh;
        public Transform palm, restingArm, held;
        public bool saluting;
        public Renderer expression;
        public int baseCell;
        [Range(0,3)] public int mood;
        [Range(0,1)] public float walk, gesture;
        public bool reducedMotion;
        public float phase;
        MaterialPropertyBlock block;
        int cell = -1;
        public void PosePalm()
        {
            if(held)held.gameObject.SetActive(!saluting);
            if(!palm||!restingArm)return;
            palm.gameObject.SetActive(saluting);
            restingArm.gameObject.SetActive(!saluting);
            if(!saluting)return;
            float side=Mathf.Sign(palm.localPosition.x!=0?palm.localPosition.x:palm.parent.localPosition.x);
            palm.localRotation=Quaternion.Euler(21*(1-gesture),side*(10+14*gesture),-side*52*(1-gesture));
        }
        void LateUpdate()
        {
            float t=reducedMotion?0:Time.time+phase;
            float sway=Mathf.Sin(t*3.13f);
            float bounce=reducedMotion?0:Mathf.Sin(t*9)*walk;
            float act=gesture*(reducedMotion?.25f:1);
            if(head)head.localRotation=Quaternion.Euler(-5+act*7,-sway*4,sway*2);
            if(eyes)
            {
                float open=reducedMotion?1:Mathf.Clamp01(Mathf.Abs(t%3.57f-2.7f)/.09f);
                eyes.localScale=new Vector3(1,Mathf.Max(.07f,open),1);
            }
            if(hat)hat.localRotation=Quaternion.Euler(2+2*sway,0,sway*2-3*act);
            if(hairLeft)hairLeft.localRotation=Quaternion.Euler(3*Mathf.Cos(t*2.3f),0,2*sway+act*3);
            if(hairRight)hairRight.localRotation=Quaternion.Euler(-3*Mathf.Sin(t*2.3f),0,-2*sway-act*3);
            if(scarf)scarf.localRotation=Quaternion.Euler(0,5*Mathf.Cos(3*t),4*Mathf.Sin(5*t)+8*walk);
            if(armLeft)armLeft.localRotation=Quaternion.Euler(35*bounce+act*54,0,act*24);
            if(armRight)armRight.localRotation=Quaternion.Euler(-35*bounce+act*51,0,-act*24);
            if(legLeft)legLeft.localRotation=Quaternion.Euler(-33*bounce,0,0);
            if(legRight)legRight.localRotation=Quaternion.Euler(33*bounce,0,0);
            PosePalm();
            if(smile)smile.SetActive(mood==0);
            if(laugh)laugh.SetActive(mood!=0);
            if(expression&&cell!=baseCell+mood)
            {
                cell=baseCell+mood;
                if(block==null)block=new MaterialPropertyBlock();
                expression.GetPropertyBlock(block);block.SetFloat("_Cell",cell);
                expression.SetPropertyBlock(block);
            }
        }
    }
}
