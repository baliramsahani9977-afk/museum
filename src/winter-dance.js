import { yawForDirection } from './movement.js';

export const DANCE_PHRASE_BEATS = 64;
const TAU = Math.PI * 2;
const clamp01 = value => Math.max(0, Math.min(1, value));
const smooth = value => { const t=clamp01(value); return t*t*(3-2*t); };
const mix = (a,b,t) => a+(b-a)*t;

export function audioTimeToDanceBeat(currentTime,startTime,bpm){
  return Math.max(0,(currentTime-startTime)*bpm/60);
}

function facingPair(visitorX,visitorZ,guideX,guideZ,details={}){
  const visitorYaw=yawForDirection(guideX-visitorX,guideZ-visitorZ);
  const guideYaw=yawForDirection(visitorX-guideX,visitorZ-guideZ);
  const {rightHand=1.05,sway=0,step=0,lean=0,head=0,freeHand=0}=details;
  return {
    visitor:{x:visitorX,z:visitorZ,yaw:visitorYaw,lean:lean+sway*.035,head:head+sway*.045,rightHand,rightHandRoll:sway*.055,freeHand:freeHand+sway*.14,step:step+sway*.11,headSway:sway},
    guide:{x:guideX,z:guideZ,yaw:guideYaw,lean:-lean-sway*.035,head:-head-sway*.035,rightHand,rightHandRoll:-sway*.055,freeHand:-freeHand-sway*.12,step:-step-sway*.11,headSway:-sway},
  };
}

// Authored couple choreography in musical beats. Both poses share one phrase,
// partner spacing and facing are calculated together, and no random values are
// used. The couple's right hands stay joined after the offer/accept sequence.
export function samplePairedDance(inputBeat,{loop=false}={}){
  let beat=Math.max(0,inputBeat);
  if(loop&&beat>=52)beat=16+((beat-16)%24);
  else if(beat>DANCE_PHRASE_BEATS)beat=DANCE_PHRASE_BEATS;
  if(beat<4){
    const offer=smooth(beat/2),accept=smooth((beat-2)/2);
    const pose=facingPair(-.92,0,.92,0,{rightHand:0,sway:Math.sin(beat*Math.PI/2)*.12,lean:-.015});
    pose.guide.rightHand=offer*1.12;pose.visitor.rightHand=accept*1.12;
    pose.guide.freeHand=-offer*.12;pose.visitor.head=.04+accept*.05;
    return pose;
  }
  if(beat<8){
    const settle=smooth((beat-4)/4),gap=mix(.92,.78,settle);
    const pose=facingPair(-gap,0,gap,0,{rightHand:1.12,sway:Math.sin((beat-4)*Math.PI/2)*.1,lean:.025,freeHand:.1});
    pose.visitor.rightHand=mix(.84,1.1,settle);pose.guide.rightHand=mix(1.12,1.1,settle);
    return pose;
  }
  if(beat<16){
    const phase=(beat-8)/8*TAU,sway=Math.sin(phase),depth=Math.cos(phase)*.045;
    return facingPair(-.78+sway*.14,depth,.78-sway*.14,-depth,{rightHand:1.1,sway,step:Math.sin(phase+Math.PI/2)*.2,freeHand:.18});
  }
  if(beat<32){
    const turn=(beat-16)/16,angle=Math.PI+turn*TAU,r=.78,sway=Math.sin(turn*TAU);
    return facingPair(r*Math.cos(angle),r*Math.sin(angle),-r*Math.cos(angle),-r*Math.sin(angle),{rightHand:1.08+sway*.035,sway,step:Math.sin(turn*TAU*2)*.16,freeHand:.15,lean:.012});
  }
  if(beat<40){
    const phase=(beat-32)/8*TAU,sway=Math.sin(phase),depth=Math.cos(phase)*.05;
    return facingPair(-.78+sway*.12,depth,.78-sway*.12,-depth,{rightHand:1.1,sway,step:Math.sin(phase+Math.PI/2)*.17,freeHand:.24,head:.015});
  }
  if(beat<52){
    const turn=(beat-40)/12,angle=Math.PI+TAU+turn*Math.PI*1.5,r=.78,sway=Math.sin(turn*Math.PI*1.5);
    return facingPair(r*Math.cos(angle),r*Math.sin(angle),-r*Math.cos(angle),-r*Math.sin(angle),{rightHand:1.08+sway*.035,sway,step:Math.sin(turn*Math.PI*3)*.15,freeHand:.15,lean:.012});
  }
  if(beat<60){
    const phase=(beat-52)/8*TAU,sway=Math.sin(phase);
    const orbitAngle=Math.PI+TAU+Math.PI*1.5+(beat-52)/8*Math.PI*.5,r=.78;
    const x=r*Math.cos(orbitAngle),z=r*Math.sin(orbitAngle);
    return facingPair(x,z,-x,-z,{rightHand:1.08,sway,step:Math.sin(phase+Math.PI/2)*.12,freeHand:.18,head:.02});
  }

  const finish=smooth((beat-60)/4),sway=(1-finish)*Math.sin((beat-60)*Math.PI/2);
  const pose=facingPair(-.78,0,.78,0,{rightHand:mix(1.08,1.2,finish),sway,step:(1-finish)*sway*.12,freeHand:mix(.18,.32,finish),lean:mix(.015,-.065,finish),head:mix(.02,.08,finish)});
  pose.guide.freeHand=mix(.18,-.16,finish);pose.visitor.freeHand=mix(.18,.12,finish);
  return pose;
}

export function blendDancePose(from,to,amount){
  const t=smooth(amount),result={};
  for(const role of ['visitor','guide']){
    const a=from[role],b=to[role],pose={};
    for(const key of ['x','z','lean','head','rightHand','rightHandRoll','freeHand','step','headSway'])pose[key]=mix(a[key],b[key],t);
    const yawDelta=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));pose.yaw=a.yaw+yawDelta*t;
    result[role]=pose;
  }
  return result;
}
