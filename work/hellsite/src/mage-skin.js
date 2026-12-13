function bindMageSkin(skin) {
  const {byName:b,turn,beat}=skin;
  return bindHeroSkin(skin,{
    tilt:.21,
    gestures:{
      wave(p,lift){
        const flutter=beat(p,.18,.32,.72,.88)*Math.sin(6*Math.PI*p);
        turn(b.Chest,0,-.14*lift,.08*lift);
        turn(b.Head,0,.21*lift,-.28*lift+.07*flutter);
        turn(b.LeftUpperArm,0,-.37*lift,1.22*lift);
        turn(b.LeftLowerArm,0,0,.87*lift+.29*flutter);
        turn(b.LeftHand,.34*lift,0,.34*lift+.44*flutter);
        turn(b.LeftFingers,0,0,.15*flutter);
        turn(b.RightUpperArm,.44*lift);
      },
      conjure(p,lift){
        const sweep=lift*Math.sin((p-.47)*Math.PI*2);
        turn(b.Chest,0,-.23*sweep);
        turn(b.Head,.18*lift-.24*sweep,.27*lift,.16*sweep);
        turn(b.LeftUpperArm,0,-.62*lift,.69*lift+.48*sweep);
        turn(b.LeftLowerArm,0,-.48*lift,.36*lift);
        turn(b.LeftHand,-.91*lift,0,.39*sweep);
        turn(b.RightUpperArm,.28*lift,.29*lift,-.29*lift);
        turn(b.RightHand,-.15*lift,.21*sweep,.21*lift-.18*sweep);
        b.Lids.scale[1]*=1-.73*beat(p,.08,.27,.38,.54);
      }
    },
    carry(lift,release){
      turn(b.RightHand,.36*lift,-.36*lift,.78*release);
      turn(b.RightHand,-.54*release);
      turn(b.RightUpperArm,0,.22*lift,-.15*lift);
    },
    accent(power,wind,release,recoil){
      turn(b.Chest,.09*wind-.07*release+.055*recoil,.085*wind-.075*release);
      turn(b.LeftSleeve,-.13*recoil);
      turn(b.RightSleeve,-.13*recoil);
      turn(b.Head,.17*wind,-.19*power,-.09*release);
      turn(b.LeftLowerArm,0,-.26*power,.45*release);
      turn(b.LeftHand,-.71*power,0,.28*release);
      turn(b.RightHand,0,0,.23*wind-.24*release);
      b.Lids.scale[1]*=1-.67*wind;
    },
    follow(trail,step,ripple){
      turn(b.Skirt,.07*trail,0,.08*step);
      turn(b.LeftBraid,.09*step,0,.22*trail+.14*step);
      turn(b.RightBraid,-.09*step,0,-.22*trail+.14*step);
      turn(b.LeftTassel,0,0,.28*ripple+.17*step);
      turn(b.RightTassel,0,0,-.28*ripple+.17*step);
      turn(b.LeftSleeve,0,.19*trail,.26*ripple);
      turn(b.RightSleeve,0,-.19*trail,-.26*ripple);
    },
    action:'Spell',raised:'rightArm',clapScale:1.34904165,
    torso:[0,.519,0],torsoScale:.97/.9,gem:[.007,.596,.143],
    shoulder:[.152,.618,0],armScale:1.115,grip:[.375,.622,0],wrist:[.32,.624,0],
    hip:[.058,.38,.025],legScale:1,ankle:[.062,.078,.021],
    neck:[0,.691,.016],headLift:.179,headScale:1,face:[0,.766,.15]
  });
}
