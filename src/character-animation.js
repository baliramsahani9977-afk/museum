import * as THREE from 'three';

// Build a closed walk cycle directly for the character's own Mixamo-style rig.
// This avoids transferring poses between mismatched donor skeletons.
export function createWalkCycleClip(skinnedMesh,characterRoot,duration=1.08){
  const bones=new Map(skinnedMesh.skeleton.bones.map(bone=>[bone.name,bone]));
  const times=new Float32Array([0,.25,.5,.75,1].map(t=>t*duration));
  characterRoot.updateMatrixWorld(true);
  const tracks=[],rigAxis=new THREE.Vector3(1,0,0).applyQuaternion(characterRoot.getWorldQuaternion(new THREE.Quaternion()));
  const addTrack=(name,angleAt)=>{
    const bone=bones.get(name);if(!bone)return;
    const values=new Float32Array(times.length*4),rest=bone.quaternion.clone();
    const parentQuaternion=bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    const axis=rigAxis.clone().applyQuaternion(parentQuaternion).normalize();
    for(let i=0;i<times.length;i++){
      const phase=times[i]/duration*Math.PI*2;
      new THREE.Quaternion().setFromAxisAngle(axis,angleAt(phase)).multiply(rest).normalize().toArray(values,i*4);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${name}.quaternion`,times,values));
  };
  // Keep the stride compact: this rig has a narrow dress silhouette, so a
  // large thigh swing makes the legs visibly splay instead of stepping.
  addTrack('mixamorigLeftUpLeg_056',phase=>Math.sin(phase)*.19);
  addTrack('mixamorigRightUpLeg_00',phase=>-Math.sin(phase)*.19);
  addTrack('mixamorigLeftLeg_057',phase=>Math.max(0,-Math.sin(phase))*.25);
  addTrack('mixamorigRightLeg_061',phase=>Math.max(0,Math.sin(phase))*.25);
  addTrack('mixamorigLeftFoot_058',phase=>-Math.max(0,-Math.sin(phase))*.10);
  addTrack('mixamorigRightFoot_062',phase=>-Math.max(0,Math.sin(phase))*.10);
  addTrack('mixamorigLeftArm_09',phase=>-Math.sin(phase)*.14);
  addTrack('mixamorigRightArm_033',phase=>Math.sin(phase)*.14);
  addTrack('mixamorigLeftForeArm_010',phase=>.05+Math.max(0,-Math.sin(phase))*.06);
  addTrack('mixamorigRightForeArm_034',phase=>.05+Math.max(0,Math.sin(phase))*.06);
  if(!tracks.length)throw new Error('No walk-cycle joints were found on the visitor skeleton.');
  return new THREE.AnimationClip('visitor-walk',duration,tracks);
}
