function bindSwordsmanSkin(skin) {
  const {byName:b,turn,beat}=skin;
  return bindHeroSkin(skin,{
    tilt:-.17,
    gestures:{
      salute(p,lift){
        const snap=beat(p,.1,.32,.69,.93);
        turn(b.Chest,-.08*lift,-.12*lift);
        turn(b.Head,.16*beat(p,.36,.49,.51,.66),.23*snap);
        turn(b.LeftUpperArm,0,-.38*lift,1.03*lift);
        turn(b.LeftLowerArm,0,-.63*snap,1.64*snap);
        turn(b.LeftHand,0,0,.38*snap);
        turn(b.RightUpperArm,.49*lift);
        b.Lids.scale[1]*=1-.29*snap;
      },
      brace(p,lift){
        const block=beat(p,.15,.32,.62,.9);
        turn(b.Chest,.12*lift,.23*lift);
        turn(b.Head,.05*lift,-.26*lift,.14*block);
        turn(b.LeftUpperArm,-.72*lift,-.53*lift,.32*lift);
        turn(b.LeftLowerArm,0,-.43*block,.54*block);
        turn(b.LeftFingers,0,0,-1.11*block);
        turn(b.RightUpperArm,.32*lift,.35*block,-.23*lift);
        turn(b.RightHand,-.33*block,0,.17*block);
        turn(b.RightUpperLeg,0,0,-.22*lift);
        b.Lids.scale[1]*=1-.46*block;
      }
    },
    carry(lift,release){
      turn(b.RightHand,.25*lift,-.52*lift,.75*release);
      turn(b.RightHand,-.89*release);
      turn(b.RightUpperArm,0,.16*lift,-.24*release);
    },
    accent(power,wind,release,follow){
      turn(b.Chest,.045*wind-.055*follow,-.13*wind+.10*release-.045*follow);
      turn(b.Cape,.12*follow,0,.14*follow);
      turn(b.Head,.12*wind-.06*release,-.15*wind+.12*release);
      turn(b.LeftUpperArm,.27*release,0,.32*power);
      turn(b.LeftFingers,0,0,-.94*power);
      turn(b.RightHand,0,.16*wind,-.18*release);
      b.Lids.scale[1]*=1-.38*wind;
    },
    follow(trail,step,ripple){
      turn(b.Mantle,.16*trail);
      turn(b.Cape,.26*trail,0,.14*step-.12*trail);
      turn(b.Hem,.19*ripple,0,.21*step);
      turn(b.Curl,.16*step,0,.29*ripple);
      turn(b.LeftHair,0,0,.13*trail+.08*step);
      turn(b.RightHair,0,0,-.13*trail+.08*step);
    },
    action:'Rally',raised:'leftArm',clapScale:1.41681611,
    torso:[0,.492,.044],torsoScale:1/.9,gem:[0,.58,.15],
    shoulder:[.144,.59,.044],armScale:1.15,grip:[.327,.572,.046],wrist:[.282,.586,.044],
    hip:[.062,.375,.052],legScale:.38/.375,ankle:[.072,.071,.039],
    neck:[0,.646,.044],headLift:.176,headScale:1,face:[0,.735,.159]
  });
}
