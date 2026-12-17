import * as THREE from 'three';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { controlledStepXZ, rotateYawToward, stepTowardXZ, shortestYawDelta, yawForDirection } from './movement.js';
import { buildWinterBallroom, createWinterOrb, moveCharactersBetweenScenes } from './winter.js';
import { buildWishingUniverse, createWishOrb } from './wishing.js';
import { AUTUMN_MUSEUM_ORB_POSITION, buildAutumnReverie, createAutumnOrb } from './autumn.js';
import { buildCelestia, createCelestiaOrb } from './celestia.js';
import { buildObsessionGallery, createObsessionOrb } from './obsessions.js';
import { DEFAULT_CELESTIA_PROFILE, normalizeCelestiaProfile } from './celestia-profile.js';
import { createAutumnAmbience } from './autumn-audio.js';
import { captionAt, parseWebVtt } from './autumn-captions.js';
import { audioTimeToDanceBeat, blendDancePose, DANCE_PHRASE_BEATS, samplePairedDance } from './winter-dance.js';
import './style.css';

const app=document.querySelector('#app');
const errorBox=document.querySelector('#error');
const paperGate=document.querySelector('#paperGate'),paperScroll=document.querySelector('#paperScroll'),paperPages=document.querySelector('#paperPages'),paperPencil=document.querySelector('#paperPencil');
const passwordGate=document.querySelector('#passwordGate'),passwordForm=document.querySelector('#passwordForm'),passwordInput=document.querySelector('#passwordInput'),passwordError=document.querySelector('#passwordError');
async function renderSamplePaper(){
  try{
    const response=await fetch('/Physics-SQP.pdf');
    if(!response.ok)throw new Error(`Physics sample paper request failed (${response.status})`);
    const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await response.arrayBuffer()),disableWorker:true}).promise;
    paperPages.replaceChildren();
    for(let pageNumber=1;pageNumber<=pdf.numPages;pageNumber++){
      const page=await pdf.getPage(pageNumber),baseViewport=page.getViewport({scale:1}),maxWidth=Math.min(900,paperScroll.clientWidth-36),scale=maxWidth/baseViewport.width,viewport=page.getViewport({scale});
      const canvas=document.createElement('canvas');canvas.className='paper-page';canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);canvas.setAttribute('aria-label',`Physics sample paper page ${pageNumber} of ${pdf.numPages}`);paperPages.append(canvas);
      await page.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport}).promise;
    }
    paperPages.append(paperPencil);
  }catch(error){
    console.error('PDF.js could not render the sample paper, using the browser PDF viewer instead.',error);
    paperPages.replaceChildren();
    const fallback=document.createElement('iframe');fallback.className='paper-fallback';fallback.src='/Physics-SQP.pdf#view=FitH';fallback.title='Physics sample paper';paperPages.append(fallback);
    paperPages.append(paperPencil);
    paperPencil.hidden=false;
  }
}
renderSamplePaper();
paperScroll.addEventListener('scroll',()=>{
  const atBottom=paperScroll.scrollTop+paperScroll.clientHeight>=paperScroll.scrollHeight-24;
  if(atBottom)paperPencil.hidden=false;
});
paperPencil.addEventListener('click',()=>{paperPencil.hidden=true;passwordGate.hidden=false;passwordInput.focus()});
passwordForm.addEventListener('submit',event=>{
  event.preventDefault();
  if(passwordInput.value==='11e22e33e0'){
    passwordGate.hidden=true;paperGate.hidden=true;app.setAttribute('aria-hidden','false');passwordInput.value='';birthdayIntro.hidden=true;cancelAnimationFrame(birthdayFrame);beginMuseum();
  }else{
    passwordError.hidden=false;passwordInput.select();
  }
});
const scene=new THREE.Scene();
const museumScene=scene;
let activeScene=museumScene;
scene.background=new THREE.Color('#aeb5ad');
scene.fog=new THREE.FogExp2('#aeb5ad',.0062);
const camera=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.1,260);
camera.position.set(0,1.72,16);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;app.prepend(renderer.domElement);

scene.add(new THREE.HemisphereLight('#e4eadc','#66584a',2.0));
const sun=new THREE.DirectionalLight('#fff0d2',3.1);sun.position.set(-23,34,18);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-45;sun.shadow.camera.right=45;sun.shadow.camera.top=42;sun.shadow.camera.bottom=-42;sun.shadow.bias=-.00025;scene.add(sun);
const chandelierLight=new THREE.PointLight('#ffdaa0',145,30,1.6);chandelierLight.position.set(0,16,0);scene.add(chandelierLight);

const materials={stone:new THREE.MeshStandardMaterial({color:'#d1c5ac',roughness:.31,metalness:.04}),darkStone:new THREE.MeshStandardMaterial({color:'#343a37',roughness:.45}),trim:new THREE.MeshStandardMaterial({color:'#b59458',roughness:.28,metalness:.62}),wall:new THREE.MeshStandardMaterial({color:'#d2cbb9',roughness:.78}),shadow:new THREE.MeshStandardMaterial({color:'#7e7566',roughness:.75}),glass:new THREE.MeshStandardMaterial({color:'#9ab2ae',roughness:.18,metalness:.38}),wood:new THREE.MeshStandardMaterial({color:'#4e3827',roughness:.34}),marble:new THREE.MeshStandardMaterial({color:'#d5cebd',roughness:.24,metalness:.08})};
const WALK_STRIDE_METERS=1.4;
const identityQuaternion=new THREE.Quaternion();
function box(parent,name,mat,x,y,z,w,h,d,opts={}){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);o.name=name;o.position.set(x,y,z);o.castShadow=opts.cast!==false;o.receiveShadow=opts.receive!==false;parent.add(o);return o}
function cylinder(parent,name,mat,x,y,z,rt,rb,h,n=16){const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,n),mat);o.name=name;o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
// Broad polished floor, inset stone grid and a long central runner.
box(scene,'marble floor',materials.marble,0,-.22,0,74,.44,102);
for(let x=-32;x<=32;x+=8)box(scene,'floor inlay',materials.trim,x,.006,0,.055,.012,100,{cast:false});
for(let z=-46;z<=46;z+=8)box(scene,'floor inlay',materials.trim,0,.007,z,72,.012,.055,{cast:false});
box(scene,'central walkway',new THREE.MeshStandardMaterial({color:'#9c937f',roughness:.34}),0,.012,-1,8,.025,82,{cast:false});
for(let x of [-3.7,3.7])box(scene,'runner border',materials.trim,x,.03,-1,.065,.025,82,{cast:false});
// Long side walls, deep pilasters, upper gallery and monumental coffered ceiling.
box(scene,'north wall',materials.wall,0,9,-49,74,18,1.1);box(scene,'south wall',materials.wall,0,9,49,74,18,1.1);
const entrancePhotoLoader=new THREE.TextureLoader();
const entrancePhotoFrameMaterial=new THREE.MeshStandardMaterial({color:'#a78045',metalness:.72,roughness:.25});
const entrancePhotoBackingMaterial=new THREE.MeshStandardMaterial({color:'#29231e',metalness:.28,roughness:.42});
const entrancePhotosRotateUpright=new Set([1,4,6,7,8,9,10,11,13,14]);
for(const side of [-1,1]){
  box(scene,'side wall',materials.wall,side*36,8,0,1.2,16,100);
  for(let index=0;index<7;index++){
    const z=-42+index*14;
    box(scene,'pilaster',materials.stone,side*35.25,8,z,1.5,16,1.8);box(scene,'pilaster capital',materials.trim,side*35.15,15.7,z,2.1,.48,2.2);box(scene,'pilaster base',materials.trim,side*35.15,.55,z,2.05,.65,2.1);
    box(scene,'niche shadow',materials.shadow,side*34.35,7.5,z,.08,7.5,5.8);
    box(scene,'niche inset',materials.wall,side*34.29,7.5,z,.08,6.7,5.1);
    const photoIndex=side===-1?index:13-index;
    const inwardX=side===1?-1:1;
    const group=new THREE.Group();group.name=`Entrance wall frame ${side===-1?'left':'right'} ${index+1}`;group.position.set(side*34.12,7.5,z);group.rotation.y=inwardX*Math.PI/2;scene.add(group);
    const border=.13,backing=new THREE.Mesh(new THREE.BoxGeometry(4.8,6.45,.16),entrancePhotoBackingMaterial);backing.position.z=-.01;backing.castShadow=true;group.add(backing);
    const photoMaterial=new THREE.MeshStandardMaterial({color:'#fff',roughness:.66,side:THREE.DoubleSide});
    const image=new THREE.Mesh(new THREE.PlaneGeometry(4.5,6.15),photoMaterial);image.position.z=.085;group.add(image);
    const rails=[[new THREE.Mesh(new THREE.BoxGeometry(border,6.45,.13),entrancePhotoFrameMaterial),-2.4,0],[new THREE.Mesh(new THREE.BoxGeometry(border,6.45,.13),entrancePhotoFrameMaterial),2.4,0],[new THREE.Mesh(new THREE.BoxGeometry(4.8,border,.13),entrancePhotoFrameMaterial),0,3.16],[new THREE.Mesh(new THREE.BoxGeometry(4.8,border,.13),entrancePhotoFrameMaterial),0,-3.16]];
    for(const [rail,rx,ry] of rails){rail.position.set(rx,ry,.11);rail.castShadow=true;group.add(rail)}
    entrancePhotoLoader.load(`/images/entrance/entrance-${String(photoIndex+1).padStart(2,'0')}.jpg`,photo=>{
      let displayTexture=photo,source=photo.image;
      if(entrancePhotosRotateUpright.has(photoIndex+1)){
        const uprightCanvas=document.createElement('canvas');uprightCanvas.width=source.naturalHeight||source.height;uprightCanvas.height=source.naturalWidth||source.width;
        const context=uprightCanvas.getContext('2d');context.translate(0,uprightCanvas.height);context.rotate(-Math.PI/2);context.drawImage(source,0,0);
        displayTexture=new THREE.CanvasTexture(uprightCanvas);displayTexture.colorSpace=THREE.SRGBColorSpace;photo.dispose();source=uprightCanvas;
      }
      const aspect=source.width/source.height,maxWidth=4.7,maxHeight=6.25;
      const frameWidth=Math.min(maxWidth,maxHeight*aspect),frameHeight=frameWidth/aspect;
      backing.geometry.dispose();backing.geometry=new THREE.BoxGeometry(frameWidth+.28,frameHeight+.28,.16);
      image.geometry.dispose();image.geometry=new THREE.PlaneGeometry(frameWidth,frameHeight);
      for(const [rail,x,y] of rails)rail.geometry.dispose();
      rails[0][0].geometry=new THREE.BoxGeometry(border,frameHeight+border*2,.13);rails[0][0].position.x=-frameWidth/2-border/2;
      rails[1][0].geometry=new THREE.BoxGeometry(border,frameHeight+border*2,.13);rails[1][0].position.x=frameWidth/2+border/2;
      rails[2][0].geometry=new THREE.BoxGeometry(frameWidth+border*2,border,.13);rails[2][0].position.y=frameHeight/2+border/2;
      rails[3][0].geometry=new THREE.BoxGeometry(frameWidth+border*2,border,.13);rails[3][0].position.y=-frameHeight/2-border/2;
      displayTexture.colorSpace=THREE.SRGBColorSpace;displayTexture.needsUpdate=true;photoMaterial.map=displayTexture;photoMaterial.needsUpdate=true;
    });
    const wash=new THREE.PointLight('#ffe0ac',6,4,2);wash.position.set(side*32.9,9,z);scene.add(wash);
  }
}
// A large, upright portrait anchors the far/front wall behind a revealable velvet curtain.
const portraitRevealPrompt=document.querySelector('#portraitRevealPrompt'),portraitRevealButton=document.querySelector('#portraitRevealButton');
let portraitNear=false,portraitRevealed=false;
const portraitGroup=new THREE.Group();portraitGroup.name='Front wall portrait feature';portraitGroup.position.set(0,10.1,-48.28);scene.add(portraitGroup);
const portraitFrameMaterial=new THREE.MeshStandardMaterial({color:'#b99353',metalness:.74,roughness:.24});
const portraitBacking=new THREE.Mesh(new THREE.BoxGeometry(9.05,14.8,.3),new THREE.MeshStandardMaterial({color:'#29231e',metalness:.3,roughness:.4}));portraitBacking.position.z=-.12;portraitBacking.castShadow=true;portraitGroup.add(portraitBacking);
const portraitMaterial=new THREE.MeshStandardMaterial({color:'#fff',roughness:.7,side:THREE.DoubleSide});
const portraitImage=new THREE.Mesh(new THREE.PlaneGeometry(8.3,14.2),portraitMaterial);portraitImage.position.z=.05;portraitGroup.add(portraitImage);
const portraitRails=[[new THREE.Mesh(new THREE.BoxGeometry(.19,14.6,.24),portraitFrameMaterial),-4.28,0],[new THREE.Mesh(new THREE.BoxGeometry(.19,14.6,.24),portraitFrameMaterial),4.28,0],[new THREE.Mesh(new THREE.BoxGeometry(8.55,.19,.24),portraitFrameMaterial),0,7.2],[new THREE.Mesh(new THREE.BoxGeometry(8.55,.19,.24),portraitFrameMaterial),0,-7.2]];
for(const [rail,x,y] of portraitRails){rail.position.set(x,y,.13);rail.castShadow=true;portraitGroup.add(rail)}
const curtainCanvas=document.createElement('canvas');curtainCanvas.width=1024;curtainCanvas.height=1800;const curtainContext=curtainCanvas.getContext('2d');
const curtainGradient=curtainContext.createLinearGradient(0,0,curtainCanvas.width,0);curtainGradient.addColorStop(0,'#3e0712');curtainGradient.addColorStop(.18,'#9d1727');curtainGradient.addColorStop(.38,'#5b0a19');curtainGradient.addColorStop(.58,'#b42432');curtainGradient.addColorStop(.78,'#590b18');curtainGradient.addColorStop(1,'#350710');curtainContext.fillStyle=curtainGradient;curtainContext.fillRect(0,0,curtainCanvas.width,curtainCanvas.height);
for(let fold=0;fold<18;fold++){const x=fold/17*curtainCanvas.width;const foldShade=curtainContext.createLinearGradient(x-27,0,x+27,0);foldShade.addColorStop(0,'rgba(18,0,5,.35)');foldShade.addColorStop(.45,'rgba(255,141,139,.16)');foldShade.addColorStop(1,'rgba(15,0,3,.36)');curtainContext.fillStyle=foldShade;curtainContext.fillRect(x-27,0,54,curtainCanvas.height)}
const curtainTexture=new THREE.CanvasTexture(curtainCanvas);curtainTexture.colorSpace=THREE.SRGBColorSpace;
const curtain=new THREE.Mesh(new THREE.PlaneGeometry(8.3,14.2),new THREE.MeshStandardMaterial({map:curtainTexture,roughness:.92,side:THREE.DoubleSide}));curtain.name='Red velvet portrait reveal curtain';curtain.position.z=.19;portraitGroup.add(curtain);
const curtainHem=new THREE.Mesh(new THREE.BoxGeometry(8.48,.34,.3),portraitFrameMaterial);curtainHem.position.set(0,-7.2,.22);portraitGroup.add(curtainHem);
const portraitLoader=new THREE.TextureLoader();portraitLoader.load('/images/museum-feature-portrait.jpeg',texture=>{texture.colorSpace=THREE.SRGBColorSpace;const aspect=texture.image.naturalWidth/texture.image.naturalHeight,maxWidth=8.3,maxHeight=14.2,width=Math.min(maxWidth,maxHeight*aspect),height=width/aspect;portraitImage.geometry.dispose();portraitImage.geometry=new THREE.PlaneGeometry(width,height);portraitImage.position.y=7.3-height/2;portraitRails[0][0].geometry.dispose();portraitRails[0][0].geometry=new THREE.BoxGeometry(.19,height+.4,.24);portraitRails[0][0].position.y=portraitImage.position.y;portraitRails[1][0].geometry.dispose();portraitRails[1][0].geometry=new THREE.BoxGeometry(.19,height+.4,.24);portraitRails[1][0].position.y=portraitImage.position.y;portraitRails[0][0].position.x=-width/2-.19;portraitRails[1][0].position.x=width/2+.19;portraitRails[2][0].geometry.dispose();portraitRails[2][0].geometry=new THREE.BoxGeometry(width+.38,.19,.24);portraitRails[2][0].position.set(0,7.3,.13);portraitRails[3][0].geometry.dispose();portraitRails[3][0].geometry=new THREE.BoxGeometry(width+.38,.19,.24);portraitRails[3][0].position.set(0,7.3-height,.13);portraitBacking.geometry.dispose();portraitBacking.geometry=new THREE.BoxGeometry(width+.62,height+.62,.3);portraitBacking.position.y=portraitImage.position.y;portraitMaterial.map=texture;portraitMaterial.needsUpdate=true;curtain.geometry.dispose();curtain.geometry=new THREE.PlaneGeometry(width,height);curtain.position.y=portraitImage.position.y;curtainHem.position.y=portraitImage.position.y-height/2-.16;});
const portraitCaptionCanvas=document.createElement('canvas');portraitCaptionCanvas.width=1800;portraitCaptionCanvas.height=220;const captionContext=portraitCaptionCanvas.getContext('2d');captionContext.fillStyle='#2a2118';captionContext.font='600 58px Georgia, serif';captionContext.textAlign='center';captionContext.textBaseline='middle';captionContext.fillText('Zendaya but this time she is not of Spider Man this Zendaya is only mine',900,110,1740);
const portraitCaption=new THREE.Mesh(new THREE.PlaneGeometry(19,2.2),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(portraitCaptionCanvas),transparent:true,side:THREE.DoubleSide,depthWrite:false}));portraitCaption.name='Portrait dedication';portraitCaption.position.set(0,1.48,-48.35);scene.add(portraitCaption);
const portraitLight=new THREE.SpotLight('#fff0d4',210,34,.58,.75,1.5);portraitLight.position.set(0,17,-43);portraitLight.target.position.set(0,9,-48);scene.add(portraitLight,portraitLight.target);
function setPortraitCurtain(revealed){portraitRevealed=revealed;curtain.visible=!revealed;curtainHem.visible=!revealed;portraitRevealButton.textContent=revealed?'CLOSE THE RED CURTAIN':'LIFT THE RED CURTAIN';}
portraitRevealButton.addEventListener('click',()=>{if(portraitNear)setPortraitCurtain(!portraitRevealed)});
box(scene,'ceiling',materials.darkStone,0,18,0,74,1,102);
for(let z=-42;z<=42;z+=14){box(scene,'ceiling beam',materials.stone,0,17.3,z,74,.48,.58);for(let x=-28;x<=28;x+=14){box(scene,'coffer rim',materials.trim,x,17.42,z,7.2,.14,7.2);box(scene,'coffer inset',materials.darkStone,x,17.5,z,6.6,.1,6.6);}}
// Monumental entrance portal and articulated double doors; doors start open.
const portalZ=38;
box(scene,'portal surround',materials.darkStone,0,8.2,portalZ,22,16.4,1.1);
for(const x of [-10.8,10.8]){box(scene,'portal pier',materials.stone,x,8.5,portalZ-.25,2.1,17,2.0);box(scene,'portal pier trim',materials.trim,x,8.5,portalZ-1.3,.16,17,.08);box(scene,'pier plinth',materials.trim,x,1,portalZ-.4,2.7,1.3,2.4);box(scene,'pier crown',materials.trim,x,15.3,portalZ-.4,2.8,1.2,2.4)}
box(scene,'portal lintel',materials.stone,0,16.6,portalZ-.25,24,1.5,2.1);box(scene,'portal frieze',materials.trim,0,15.7,portalZ-1.33,19,.16,.08);
const doorGroup=new THREE.Group();scene.add(doorGroup);
for(const side of [-1,1]){const hinge=new THREE.Group();hinge.position.set(side*7.35,0,portalZ-.8);doorGroup.add(hinge);const leaf=box(hinge,'open entrance door',materials.wood,-side*3.65,5.7,0,7.3,11.4,.55);leaf.rotation.y=side*.04;box(hinge,'door inset',materials.trim,-side*3.65,5.7,-.3,5.7,9.8,.07);box(hinge,'door panel',materials.wood,-side*3.65,5.7,-.36,5.25,9.35,.08);cylinder(hinge,'brass door pull',materials.trim,-side*1.15,5.5,-.55,.13,.13,.62,12);}
doorGroup.position.z=-.2;
// Four rows of monumental paired columns create depth and scale.
for(const x of [-27,-13.5,13.5,27])for(const z of [-34,-14,6,26]){const radius=x===-13.5||x===13.5?.72:.6;cylinder(scene,'column shaft',materials.stone,x,7.4,z,radius,radius*1.18,14.8,20);cylinder(scene,'column base',materials.trim,x,.65,z,1.25,1.25,1.3,20);cylinder(scene,'column capital',materials.trim,x,15.25,z,1.25,.74,1.1,20);cylinder(scene,'capital abacus',materials.stone,x,15.9,z,1.42,1.42,.35,20);}
// A warm, sculptural chandelier hangs high over the center.
const chandelier=new THREE.Group();chandelier.position.set(0,13.1,1);scene.add(chandelier);cylinder(chandelier,'chandelier stem',materials.trim,0,2,0,.09,.13,4,12);cylinder(chandelier,'chandelier crown',materials.trim,0,0,0,.78,.45,.42,16);for(let i=0;i<12;i++){const a=i*Math.PI/6;const x=Math.cos(a)*3.3,z=Math.sin(a)*3.3;cylinder(chandelier,'chandelier arm',materials.trim,x,.2,z,.06,.06,6,8).rotation.z=Math.PI/2-a;cylinder(chandelier,'chandelier candle',materials.stone,x,-.75,z,.11,.1,.8,10);const flame=new THREE.Mesh(new THREE.SphereGeometry(.16,8,8),new THREE.MeshBasicMaterial({color:'#ffd68b'}));flame.position.set(x,-1.13,z);chandelier.add(flame)}
// Decorative exhibits on low plinths lend the hall a lived-in museum scale.
for(const [x,z] of [[-22,-20],[22,-20],[-22,12],[22,12]]){box(scene,'exhibit plinth',materials.darkStone,x,.75,z,2.3,1.5,2.3);box(scene,'plinth gilt edge',materials.trim,x,1.52,z,2.4,.1,2.4);const sculpture=new THREE.Mesh(new THREE.IcosahedronGeometry(.8,1),new THREE.MeshStandardMaterial({color:'#aa9361',roughness:.28,metalness:.55}));sculpture.position.set(x,2.8,z);sculpture.castShadow=true;scene.add(sculpture);}

// Two fully separate, articulated people share the hall: the visitor and her guide.
const skin=new THREE.MeshStandardMaterial({color:'#e7b99b',roughness:.72});
const femaleCloth=new THREE.MeshStandardMaterial({color:'#743f48',roughness:.68});
const femaleLight=new THREE.MeshStandardMaterial({color:'#eadbc5',roughness:.72});
const maleCloth=new THREE.MeshStandardMaterial({color:'#35463f',roughness:.66});
const hair=new THREE.MeshStandardMaterial({color:'#39251f',roughness:.83});
function personMesh(parent,geometry,mat,x,y,z,sx=1,sy=1,sz=1,name='character part'){const mesh=new THREE.Mesh(geometry,mat);mesh.name=name;mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}
function makePerson(role){
  const isVisitor=role==='visitor';
  const root=new THREE.Group();root.name=isVisitor?'TUN TUN — female museum visitor':'POKIEE POTATAO — male museum guide';scene.add(root);
  const cloth=isVisitor?femaleCloth:maleCloth;
  const upper=new THREE.Group();upper.position.y=1.08;upper.name=`${role} articulated torso`;root.add(upper);
  personMesh(upper,new THREE.SphereGeometry(1,20,16),cloth,0,.19,0,.31,.43,.2,'jacket / dress bodice');
  if(isVisitor){
    personMesh(upper,new THREE.ConeGeometry(.68,.9,24),femaleCloth,0,-.29,0,1,1,.8,'flowing visitor skirt');
    personMesh(upper,new THREE.TorusGeometry(.32,.035,8,24),materials.trim,0,-.02,-.01,1,1,.75,'gilt waist detail').rotation.x=Math.PI/2;
    personMesh(upper,new THREE.SphereGeometry(.1,12,10),femaleLight,0,.42,-.02,1.8,.55,1,'visitor collar');
  }else{
    personMesh(upper,new THREE.BoxGeometry(.19,.62,.06),femaleLight,0,.14,-.2,1,1,1,'guide shirt front');
    personMesh(upper,new THREE.ConeGeometry(.09,.43,4),materials.trim,0,.12,-.25,1,1,1,'guide gold tie');
    personMesh(upper,new THREE.BoxGeometry(.12,.28,.08),maleCloth,-.19,.16,-.19,1,1,1,'guide lapel');
    personMesh(upper,new THREE.BoxGeometry(.12,.28,.08),maleCloth,.19,.16,-.19,1,1,1,'guide lapel');
  }
  const head=new THREE.Group();head.position.set(0,.77,0);head.name=`${role} head`;upper.add(head);
  personMesh(head,new THREE.SphereGeometry(.245,20,16),skin,0,0,0,.88,1.05,.86,'face');
  if(isVisitor){
    personMesh(head,new THREE.SphereGeometry(.255,20,16),hair,0,.105,.035,.98,.72,.98,'visitor open hairstyle crown');
    personMesh(head,new THREE.SphereGeometry(.21,16,14),hair,0,-.16,.12,1.08,1.05,.78,'visitor flowing back hair');
    for(const side of [-1,1]){
      const lock=personMesh(head,new THREE.SphereGeometry(.17,16,14),hair,side*.19,-.12,.015,.72,1.55,.82,side<0?'visitor left loose hair lock':'visitor right loose hair lock');
      lock.rotation.z=side*-.12;
      personMesh(head,new THREE.SphereGeometry(.105,14,12),hair,side*.17,.015,-.105,.82,1.15,.55,'visitor face-framing hair');
    }
    const pinkHairband=new THREE.MeshStandardMaterial({color:'#ed9ab7',roughness:.38,metalness:.04});
    personMesh(head,new THREE.TorusGeometry(.235,.022,10,32),pinkHairband,0,.145,-.018,1,1,.82,'visitor pink hairband').rotation.x=Math.PI/2;
  }else{
    // A fuller swept side-part gives the guide a visible hair silhouette from
    // the front and profile, instead of the tiny cap that read as a bald head.
    const guideHair=new THREE.MeshStandardMaterial({color:'#30201b',roughness:.78});
    const hairHighlight=new THREE.MeshStandardMaterial({color:'#51352a',roughness:.75});
    personMesh(head,new THREE.SphereGeometry(.255,24,18),guideHair,0,.105,.025,.99,.82,.98,'guide full hair cap');
    personMesh(head,new THREE.SphereGeometry(.17,18,14),guideHair,-.035,.235,-.035,.95,.63,.82,'guide swept quiff');
    personMesh(head,new THREE.SphereGeometry(.105,16,12),hairHighlight,.065,.265,-.035,1.1,.34,.7,'guide swept hair ridge');
    for(const side of [-1,1])personMesh(head,new THREE.SphereGeometry(.085,14,12),guideHair,side*.19,.005,.025,.55,1.5,.85,'guide side lock');
    personMesh(head,new THREE.SphereGeometry(.09,14,12),guideHair,0,-.095,.15,1.45,.68,.65,'guide back hair');
  }
  for(const side of [-1,1]){
    personMesh(head,new THREE.SphereGeometry(.034,10,8),femaleLight,side*.092,.012,-.204,1,1,.45,'eye white');
    personMesh(head,new THREE.SphereGeometry(.017,8,8),materials.darkStone,side*.092,.008,-.22,1,1,.5,'eye');
    personMesh(head,new THREE.SphereGeometry(.04,10,8),skin,side*.224,-.025,0,.65,1,.6,'ear');
  }
  personMesh(head,new THREE.SphereGeometry(.04,10,8),skin,0,-.06,-.205,.7,.9,.8,'nose');
  const armPivots=[],forearmPivots=[],handPivots=[];
  for(const side of [-1,1]){
    const arm=new THREE.Group();arm.position.set(side*.31,.48,0);arm.name=`${role} ${side<0?'left':'right'} arm`;upper.add(arm);armPivots.push(arm);
    personMesh(arm,new THREE.CapsuleGeometry(.095,.22,5,10),cloth,0,-.205,0,1,1,1,'upper sleeve');
    const forearm=new THREE.Group();forearm.position.y=-.41;forearm.name=`${role} ${side<0?'left':'right'} elbow`;arm.add(forearm);forearmPivots.push(forearm);
    personMesh(forearm,new THREE.CapsuleGeometry(.077,.19,5,10),cloth,0,-.165,0,1,1,1,'forearm');
    const hand=new THREE.Group();hand.position.set(0,-.33,-.015);hand.name=`${role} ${side<0?'left':'right'} hand target`;forearm.add(hand);handPivots.push(hand);
    personMesh(hand,new THREE.SphereGeometry(.085,12,10),skin,0,0,0,.82,1.18,.7,'palm');
    for(let finger=0;finger<4;finger++)personMesh(hand,new THREE.CapsuleGeometry(.018,.065,3,6),skin,(finger-1.5)*.026,-.083,-.005,1,1,1,'finger');
    personMesh(hand,new THREE.CapsuleGeometry(.021,.075,3,6),skin,side*.064,-.018,.035,1,1,1,'thumb').rotation.z=side*.7;
  }
  const legPivots=[],kneePivots=[];
  for(const side of [-1,1]){
    const leg=new THREE.Group();leg.position.set(side*.16,.76,0);root.add(leg);legPivots.push(leg);
    personMesh(leg,new THREE.CapsuleGeometry(.112,.22,5,10),isVisitor?femaleLight:maleCloth,0,-.215,0,1,1,1,'thigh');
    const knee=new THREE.Group();knee.position.y=-.43;knee.name=`${role} ${side<0?'left':'right'} knee`;leg.add(knee);kneePivots.push(knee);
    personMesh(knee,new THREE.SphereGeometry(.108,12,10),isVisitor?femaleLight:maleCloth,0,0,0,1,1,1,'knee joint');
    personMesh(knee,new THREE.CapsuleGeometry(.09,.13,5,10),isVisitor?femaleLight:maleCloth,0,-.16,0,1,1,1,'shin');
    personMesh(knee,new THREE.SphereGeometry(.14,12,10),isVisitor?femaleCloth:materials.darkStone,0,-.29,-.06,1,.52,1.35,'shoe');
  }
  return {root,upper,head,armPivots,forearmPivots,handPivots,legPivots,kneePivots,isVisitor,walking:false,walkBlend:0,gaitPhase:0};
}
const visitor=makePerson('visitor');visitor.root.position.set(0,0,16);
const guide=makePerson('guide');guide.root.position.set(0,0,7.5);guide.root.rotation.y=Math.PI;
// A subtle floor contact shadow keeps both figures grounded in the same 3D space.
for(const character of [visitor,guide]){const shadow=new THREE.Mesh(new THREE.CircleGeometry(.54,24),new THREE.MeshBasicMaterial({color:'#4d463b',transparent:true,opacity:.23,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.015;shadow.scale.y=.55;character.root.add(shadow)}
const winterRoom=buildWinterBallroom(THREE);
const winterOrb=createWinterOrb(THREE,museumScene,{x:5.2,y:3.2,z:12.2});
const wishingRoom=buildWishingUniverse(THREE);
const wishOrb=createWishOrb(THREE,museumScene,{x:-5.2,y:3.2,z:12.2});
const autumnRoom=buildAutumnReverie(THREE);
const autumnOrb=createAutumnOrb(THREE,museumScene,AUTUMN_MUSEUM_ORB_POSITION);
const celestiaRoom=buildCelestia(THREE);
const celestiaOrb=createCelestiaOrb(THREE,museumScene);
const obsessionRoom=buildObsessionGallery(THREE);
const obsessionOrb=createObsessionOrb(THREE,museumScene);
const galleryAudio=new Audio('/audio/gallery-theme.mpeg');galleryAudio.loop=true;galleryAudio.volume=.62;
let inCelestia=false,celestiaHovered=false,celestiaOrbNear=false,celestiaSnapshot=null;
let inObsession=false,obsessionHovered=false,obsessionOrbNear=false,obsessionSnapshot=null,obsessionEntered=false;
let celestiaProfile=normalizeCelestiaProfile(),celestiaNoticeTimer=0,celestiaPromptTimer=0;
const celestiaIntro={phase:'idle',elapsed:0};
const celestiaCutscene={phase:'idle',elapsed:0};
const celestiaWishPrompt=document.querySelector('#celestiaWishPrompt'),celestiaWishButton=document.querySelector('#celestiaWishButton'),celestiaNotice=document.querySelector('#celestiaNotice'),celestiaTapMessage=document.querySelector('#celestiaTapMessage'),celestiaInteractionPrompt=document.querySelector('#celestiaInteractionPrompt'),celestiaWelcome=document.querySelector('#celestiaWelcome'),celestiaWelcomeCopy=document.querySelector('#celestiaWelcomeCopy'),celestiaWelcomeContinue=document.querySelector('#celestiaWelcomeContinue'),obsessionWelcome=document.querySelector('#obsessionWelcome'),obsessionWelcomeContinue=document.querySelector('#obsessionWelcomeContinue'),celestiaEvent=document.querySelector('#celestiaEvent'),celestiaEventText=document.querySelector('#celestiaEventText'),celestiaEventAction=document.querySelector('#celestiaEventAction'),celestiaIntroPrompt=document.querySelector('#celestiaIntroPrompt'),celestiaExploreButton=document.querySelector('#celestiaExploreButton'),celestiaOrbPrompt=document.querySelector('#celestiaOrbPrompt'),obsessionOrbPrompt=document.querySelector('#obsessionOrbPrompt');
let inWinter=false,winterFlow='arrival',winterIntroTimer=0,danceClock=0,danceCenter={x:0,z:7},winterHovered=false,winterOrbNear=false,winterGateNear=false,museumSnapshot=null;
let inWish=false,wishHovered=false,wishOrbNear=false,wishSnapshot=null,sceneTransitioning=false,wishIntroActive=false,wishIntroPhase='idle',wishGuideArrived=false;
let inAutumn=false,autumnHovered=false,autumnOrbNear=false,autumnSnapshot=null;
let celestiaMessageTimer=0;
let celestiaTapMessageTimer=0;
const autumnAudio=createAutumnAmbience();
let autumnScenic=true,autumnExploreStarted=false,autumnIntroElapsed=0,autumnPromptTimer=0;
const autumnJourney={phase:'complete',elapsed:0,tourT:.05,kneelWeight:0,handWeight:0,handPoint:new THREE.Vector3(),cameraTarget:new THREE.Vector3(),cameraPosition:new THREE.Vector3()};
const autumnControls=document.querySelector('#autumnControls'),autumnNaturePrompt=document.querySelector('#autumnNaturePrompt'),autumnExplorePrompt=document.querySelector('#autumnExplorePrompt'),autumnExploreButton=document.querySelector('#autumnExploreButton');
const autumnSong=document.querySelector('#autumnSong'),autumnTrack=document.querySelector('#autumnTrack'),autumnSongToggle=document.querySelector('#autumnSongToggle'),autumnSongCaption=document.querySelector('#autumnSongCaption'),autumnTrackVolume=document.querySelector('#autumnTrackVolume');
let autumnSongPlaying=false,autumnCues=[],lastCaption=null;
function setAutumnCaption(text=''){if(text===lastCaption)return;lastCaption=text;autumnSongCaption.textContent=text;autumnSongCaption.classList.remove('active');if(text){void autumnSongCaption.offsetWidth;autumnSongCaption.classList.add('active')}}
fetch('/audio/autumn-wanna-be-yours.vtt').then(response=>{if(!response.ok)throw new Error('Autumn captions could not be loaded');return response.text()}).then(text=>{autumnCues=parseWebVtt(text)}).catch(()=>{autumnCues=[]});
function beginAutumnSong(){
  autumnSong.hidden=false;autumnSong.classList.remove('paused');setAutumnCaption('');autumnTrack.currentTime=0;
  const playback=autumnTrack.play();
  if(playback?.then)playback.then(()=>{autumnSongPlaying=true;autumnSong.classList.remove('paused');autumnSongToggle.textContent='Ⅱ';autumnSongToggle.setAttribute('aria-label','Pause soundtrack')}).catch(()=>{autumnSongPlaying=false;autumnSong.classList.add('paused');autumnSongToggle.textContent='▶';autumnSongToggle.setAttribute('aria-label','Play soundtrack')});
}
function stopAutumnSong(){autumnTrack.pause();autumnSong.hidden=true;autumnSong.classList.add('paused');autumnSongPlaying=false}
function startAutumnExploration(){
  if(!inAutumn||autumnExploreStarted||autumnJourney.phase!=='complete')return;
  autumnExploreStarted=true;autumnScenic=false;autumnExplorePrompt.hidden=true;autumnNaturePrompt.hidden=true;autumnPromptTimer=0;
  if(!locked)requestLock();
}
let danceAudioLoaded=false,danceAudioSync=false,danceAudioStartTime=0,danceEndingFrom=null,danceEndTimer=0,danceFinishedPose=null;
const winterHud=document.querySelector('#winterHud'),winterPrompt=document.querySelector('#orbPrompt'),wishPrompt=document.querySelector('#wishOrbPrompt'),autumnPrompt=document.querySelector('#autumnOrbPrompt'),gatePrompt=document.querySelector('#winterGatePrompt'),winterConversation=document.querySelector('#winterConversation'),winterDialogue=document.querySelector('#winterDialogue'),winterChoices=document.querySelector('#winterChoices'),sceneTransition=document.querySelector('#sceneTransition'),wishWelcome=document.querySelector('#wishWelcome'),wishWelcomeContinue=document.querySelector('#wishWelcomeContinue'),wishFormOverlay=document.querySelector('#wishFormOverlay'),wishForm=document.querySelector('#wishForm'),wishInput=document.querySelector('#wishInput'),wishResultOverlay=document.querySelector('#wishResultOverlay'),wishEcho=document.querySelector('#wishEcho'),wishResultContinue=document.querySelector('#wishResultContinue'),musicDock=document.querySelector('#musicDock'),danceAudio=document.querySelector('#ballroomAudio'),winterSongCaption=document.querySelector('#winterSongCaption'),dancePlayPause=document.querySelector('#dancePlayPause'),danceRestart=document.querySelector('#danceRestart'),danceTrackName=document.querySelector('#danceTrackName'),musicStatus=document.querySelector('#musicStatus'),danceTempo=document.querySelector('#danceTempo'),danceVolume=document.querySelector('#danceVolume'),danceProgress=document.querySelector('#danceProgress');
// Keep the ballroom's original Snowman soundtrack.
danceAudio.src='/audio/snowman.mp3';danceAudio.load();danceAudioLoaded=true;danceTrackName.textContent='Snowman · Sia';
let winterCues=[],lastWinterCaption='';
fetch('/audio/snowman.vtt').then(response=>{if(!response.ok)throw new Error('Snowman lyric captions could not be loaded');return response.text()}).then(text=>{winterCues=parseWebVtt(text);setWinterCaption(captionAt(winterCues,danceAudio.currentTime))}).catch(()=>{winterCues=[]});
function setWinterCaption(text=''){
  if(text===lastWinterCaption)return;
  lastWinterCaption=text;winterSongCaption.textContent=text;winterSongCaption.classList.remove('active');
  if(text){void winterSongCaption.offsetWidth;winterSongCaption.classList.add('active')}
}

// Collision volumes match the architecture, leaving the central floor open to explore.
const obstacles=[];function obstacle(x,z,hx,hz){obstacles.push({x,z,hx,hz})}
for(const side of [-1,1]){obstacle(side*36,0,1,50);for(let z=-42;z<=42;z+=14)obstacle(side*35.25,z,1.35,1.35)}
for(const z of [-34,-14,6,26])for(const x of [-27,-13.5,13.5,27])obstacle(x,z,1.3,1.3);
for(const [x,z] of [[-22,-20],[22,-20],[-22,12],[22,12]])obstacle(x,z,1.5,1.5);
const player={position:new THREE.Vector3(0,0,16),yaw:0,pitch:0,speed:5.4,radius:.38};
const coarseInput=matchMedia('(pointer:coarse)').matches,touchPointers=new Map();let touchMove={forward:0,strafe:0},lastUIActivity=performance.now();
const touchMovePad=document.querySelector('#touchMovePad'),touchInteract=document.querySelector('#touchInteract');
function noteUIActivity(){lastUIActivity=performance.now();document.body.classList.remove('ui-idle')}
const keys=new Set();let locked=false,started=false,dialogueOpen=false,tourMode=false,flow='welcome',greetingTimer=0,tourWaypoint=0,guidedOrbDestination=null;
const conversation=document.querySelector('#conversation'),dialogue=document.querySelector('#dialogue'),choices=document.querySelector('#choices'),hint=document.querySelector('#conversationHint'),pause=document.querySelector('#pause'),tourNote=document.querySelector('#tourNote');
const tourPath=[[8,13],[17,13],[19,9]];
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function requestLock(){if(!coarseInput)renderer.domElement.requestPointerLock?.()}
function openConversation(text,mode='choice'){
  dialogue.textContent=text;conversation.hidden=false;dialogueOpen=true;choices.innerHTML='';
  if(mode==='choice'){
    const destinationSection=document.createElement('div');destinationSection.className='destination-choice-section';
    const destinationTitle=document.createElement('div');destinationTitle.className='destination-choice-title';destinationTitle.textContent='CHOOSE A DESTINATION TO VISIT WITH POKIEE POTATAO';destinationSection.append(destinationTitle);
    const destinationGrid=document.createElement('div');destinationGrid.className='destination-choice-grid';
    for(const [id,label] of [['winter','LET’S DO ONE MORE TREND'],['wish','11:11 · MAKE YOUR WISH'],['autumn','A MOMENT TOGETHER'],['celestia','CELESTIA · THE HEAVENLY BIRTHDAY PARADISE'],['obsession','THINGS I AM OBSESSED WITH']]){
      const destinationButton=document.createElement('button');destinationButton.type='button';destinationButton.dataset.destination=id;destinationButton.textContent=label;destinationButton.addEventListener('click',()=>beginGuidedOrbVisit(id));destinationGrid.append(destinationButton);
    }
    destinationSection.append(destinationGrid);choices.append(destinationSection);
    const responseRow=document.createElement('div');responseRow.className='tour-response-row';
    const yes=document.createElement('button');yes.id='yes';yes.innerHTML='YES, LET\'S GO <span>↗</span>';yes.addEventListener('click',acceptTour);
    const no=document.createElement('button');no.id='no';no.textContent='I\'LL EXPLORE ALONE';no.addEventListener('click',declineTour);
    responseRow.append(yes,no);choices.append(responseRow);hint.textContent='Choose a special place for POKIEE POTATAO to take TUN TUN, or explore your birthday world together.';
  }else{
    const continueButton=document.createElement('button');continueButton.textContent='CONTINUE EXPLORING';continueButton.addEventListener('click',()=>{dialogueOpen=false;conversation.hidden=true;tourMode=false;tourNote.hidden=true;requestLock()});choices.append(continueButton);hint.textContent='The guide has shown you the grand hall';
  }
  if(locked)document.exitPointerLock();
}
function beginMuseum(){started=true;flow='greeting';document.body.classList.add('started');document.querySelector('#welcome').style.display='none';requestLock()}
const birthdayIntro=document.querySelector('#birthdayIntro'),birthdayOpening=document.querySelector('#birthdayOpening'),birthdayLetter=document.querySelector('#birthdayLetter'),birthdayReadLetter=document.querySelector('#birthdayReadLetter'),birthdayContinue=document.querySelector('#birthdayContinue'),birthdayCanvas=document.querySelector('#birthdayFireworks'),birthdayContext=birthdayCanvas.getContext('2d');
const birthdaySparks=[];let birthdayFrame=0,birthdayLastBurst=0;
function resizeBirthdayCanvas(){const ratio=Math.min(devicePixelRatio||1,2);birthdayCanvas.width=Math.round(innerWidth*ratio);birthdayCanvas.height=Math.round(innerHeight*ratio);birthdayCanvas.style.width=`${innerWidth}px`;birthdayCanvas.style.height=`${innerHeight}px`;birthdayContext.setTransform(ratio,0,0,ratio,0,0)}
function addBirthdayBurst(){const x=innerWidth*(.12+Math.random()*.76),y=innerHeight*(.12+Math.random()*.55),colors=['#ffe6a6','#ff8daa','#ffc4d8','#fff5e2','#d9c2ff'];for(let i=0;i<66;i++){const angle=Math.PI*2*i/66+Math.random()*.06,speed=1.1+Math.random()*3.7;birthdaySparks.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:55+Math.random()*28,size:1+Math.random()*2.3,color:colors[Math.floor(Math.random()*colors.length)]})}}
function animateBirthdayFireworks(now){birthdayContext.clearRect(0,0,innerWidth,innerHeight);if(now-birthdayLastBurst>720){addBirthdayBurst();birthdayLastBurst=now}for(let i=birthdaySparks.length-1;i>=0;i--){const spark=birthdaySparks[i];spark.x+=spark.vx;spark.y+=spark.vy;spark.vy+=.035;spark.vx*=.992;spark.life--;if(spark.life<=0){birthdaySparks.splice(i,1);continue}birthdayContext.globalAlpha=Math.min(1,spark.life/22);birthdayContext.fillStyle=spark.color;birthdayContext.shadowColor=spark.color;birthdayContext.shadowBlur=13;birthdayContext.beginPath();birthdayContext.arc(spark.x,spark.y,spark.size,0,Math.PI*2);birthdayContext.fill()}birthdayContext.globalAlpha=1;birthdayContext.shadowBlur=0;birthdayFrame=requestAnimationFrame(animateBirthdayFireworks)}
resizeBirthdayCanvas();window.addEventListener('resize',resizeBirthdayCanvas);birthdayFrame=requestAnimationFrame(animateBirthdayFireworks);
birthdayIntro.addEventListener('click',()=>{if(birthdayOpening.hidden)return;birthdayOpening.hidden=true;birthdayLetter.hidden=false});
birthdayContinue.addEventListener('click',()=>{cancelAnimationFrame(birthdayFrame);birthdayIntro.hidden=true;document.querySelector('#welcome').hidden=false});
function acceptTour(){dialogueOpen=false;conversation.hidden=true;tourMode=true;flow='tour';tourWaypoint=0;tourNote.hidden=false;tourNote.textContent='GUIDED TOUR  ·  FOLLOW POKIEE POTATAO';requestLock()}
function declineTour(){dialogueOpen=false;conversation.hidden=true;tourMode=false;flow='independent';guide.root.rotation.y=Math.PI;requestLock()}
function beginGuidedOrbVisit(destination){
  if(!['winter','wish','autumn','celestia','obsession'].includes(destination))return;
  guidedOrbDestination=destination;dialogueOpen=false;conversation.hidden=true;tourMode=true;flow='orbTour';
  const labels={winter:'THE WINTER BALLROOM',wish:'11:11 · MAKE YOUR WISH',autumn:'A MOMENT TOGETHER',celestia:'CELESTIA · BIRTHDAY PARADISE',obsession:'THINGS I AM OBSESSED WITH'};
  tourNote.hidden=false;tourNote.textContent=`POKIEE POTATAO IS LEADING TUN TUN TO ${labels[destination]}`;requestLock();
}
function setWinterChoices(mode){
  winterChoices.replaceChildren();
  if(mode==='intro'){
    const yes=document.createElement('button');yes.textContent='YES, LET’S DANCE!';yes.addEventListener('click',beginWinterDance);
    const later=document.createElement('button');later.textContent='MAYBE LATER';later.addEventListener('click',exploreWinter);winterChoices.append(yes,later);
  }else{
    const explore=document.createElement('button');explore.textContent='EXPLORE THE BALLROOM';explore.addEventListener('click',exploreWinter);winterChoices.append(explore);
  }
}
function danceTempoBpm(){return clamp(Number(danceTempo.value)||90,55,150)}
function danceBeatForFrame(dt){
  if(danceAudioLoaded&&danceAudioSync){
    if(!danceAudio.paused&&!danceAudio.ended)danceClock=audioTimeToDanceBeat(danceAudio.currentTime,danceAudioStartTime,danceTempoBpm());
    return danceClock;
  }
  danceClock+=dt*danceTempoBpm()/60;return danceClock;
}
function refreshMusicControls(){
  musicDock.classList.toggle('paused',danceAudio.paused);
  dancePlayPause.textContent=danceAudio.paused?'PLAY':'PAUSE';
  if(danceAudioLoaded){
    dancePlayPause.disabled=false;danceRestart.disabled=false;danceProgress.disabled=!(Number.isFinite(danceAudio.duration)&&danceAudio.duration>0);
    musicStatus.textContent=danceAudio.ended?'A winter song finished':(danceAudio.paused?'Ready for a little romance':'Playing · dance follows the music');
  }else{dancePlayPause.disabled=true;danceRestart.disabled=true;danceProgress.disabled=true;musicStatus.textContent='Choose a song for your dance';}
}
function startOrPauseMusic(){
  if(!danceAudioLoaded)return;
  if(danceAudio.paused){danceAudio.play().then(refreshMusicControls).catch(()=>{danceAudioSync=false;musicStatus.textContent='Playback unavailable · dance tempo continues';});}
  else danceAudio.pause();
  refreshMusicControls();
}
function restartDanceAndMusic(){
  if(!danceAudioLoaded)return;
  danceAudio.currentTime=0;danceAudioStartTime=0;danceClock=0;danceAudioSync=true;danceEndingFrom=null;danceFinishedPose=null;
  if(inWinter&&(['danceOffer','danceWalk','dance','danceEnding'].includes(winterFlow)||(winterFlow==='explore'&&danceFinishedPose))){
    visitor.root.position.set(danceCenter.x-.92,0,danceCenter.z);guide.root.position.set(danceCenter.x+.92,0,danceCenter.z);
    visitor.root.rotation.y=Math.PI/2;guide.root.rotation.y=-Math.PI/2;winterFlow='dance';player.position.set(visitor.root.position.x,0,visitor.root.position.z);
  }
  if(danceAudio.paused)danceAudio.play().then(refreshMusicControls).catch(()=>{danceAudioSync=false;musicStatus.textContent='Playback unavailable · dance tempo continues';});
  refreshMusicControls();
}
dancePlayPause.addEventListener('click',startOrPauseMusic);
document.querySelector('#danceRestart').addEventListener('click',restartDanceAndMusic);
danceVolume.addEventListener('input',()=>{danceAudio.volume=Number(danceVolume.value)});danceAudio.volume=Number(danceVolume.value);
danceTempo.addEventListener('change',()=>{danceTempo.value=String(danceTempoBpm());if(danceAudioLoaded&&danceAudioSync)danceAudioStartTime=danceAudio.currentTime-danceClock*60/danceTempoBpm()});
danceProgress.addEventListener('input',()=>{if(danceAudioLoaded&&Number.isFinite(danceAudio.duration))danceAudio.currentTime=Number(danceProgress.value)/1000*danceAudio.duration});
danceAudio.addEventListener('timeupdate',()=>{if(Number.isFinite(danceAudio.duration)&&danceAudio.duration>0)danceProgress.value=String(Math.round(danceAudio.currentTime/danceAudio.duration*1000));if(winterCues.length)setWinterCaption(captionAt(winterCues,danceAudio.currentTime));refreshMusicControls()});
danceAudio.addEventListener('play',refreshMusicControls);danceAudio.addEventListener('pause',refreshMusicControls);danceAudio.addEventListener('ended',()=>{
  refreshMusicControls();
  if(inWinter&&winterFlow==='dance'){danceEndingFrom=samplePairedDance(danceClock,{loop:true});danceEndTimer=0;winterFlow='danceEnding';}
  else if(inWinter&&['danceOffer','danceWalk'].includes(winterFlow)){danceAudioSync=false;musicStatus.textContent='Track finished · dance continues at the selected tempo';}
});
refreshMusicControls();
function showWinterDialogue(mode='intro',text='Hello, my dear cutie-cutie! This is another trend I’ve wanted to try with you. In real life, we have neither snow nor the chance to dance together, so I made this place for us to complete one more trend together. Now, give me your hand, and let’s dance together here, at least.'){
  winterDialogue.textContent=text;setWinterChoices(mode);winterConversation.hidden=false;dialogueOpen=true;
  if(locked)document.exitPointerLock();
}
function beginWinterDestination(){
  if(inWinter||inWish||inAutumn||inCelestia||inObsession||!started||dialogueOpen||sceneTransitioning)return;
  sceneTransitioning=true;
  winterOrb.activate();
  museumSnapshot={visitor:{x:visitor.root.position.x,y:visitor.root.position.y,z:visitor.root.position.z,yaw:visitor.root.rotation.y},guide:{x:guide.root.position.x,y:guide.root.position.y,z:guide.root.position.z,yaw:guide.root.rotation.y},player:{x:player.position.x,y:player.position.y,z:player.position.z,yaw:player.yaw,pitch:player.pitch},flow,tourMode,tourWaypoint};
  inWinter=true;flow='winter';tourMode=false;dialogueOpen=true;winterFlow='transition';winterIntroTimer=0;
  winterPrompt.hidden=true;winterHud.hidden=true;musicDock.hidden=true;pause.hidden=true;tourNote.hidden=true;danceFinishedPose=null;
  if(locked)document.exitPointerLock();
  setTimeout(()=>sceneTransition.classList.add('active'),520);
  setTimeout(()=>{
    moveCharactersBetweenScenes(museumScene,winterRoom.scene,[visitor,guide]);
    visitor.root.position.set(-1.05,0,14);visitor.root.rotation.y=0;
    guide.root.position.set(1.05,0,9.3);guide.root.rotation.y=0;
    player.position.set(visitor.root.position.x,0,visitor.root.position.z);player.yaw=0;player.pitch=.1;
    activeScene=winterRoom.scene;winterHud.querySelector('span').textContent='ENCHANTED WINTER BALLROOM';winterHud.hidden=false;musicDock.hidden=false;winterFlow='arrival';dialogueOpen=false;
    document.querySelector('.location').textContent='ENCHANTED WINTER BALLROOM';
    setTimeout(()=>{sceneTransition.classList.remove('active');sceneTransitioning=false;},80);
  },980);
}
function showWishForm(){
  if(!inWish||wishIntroPhase!=='welcome')return;
  wishIntroPhase='form';wishWelcome.hidden=true;wishFormOverlay.hidden=false;dialogueOpen=true;
  setTimeout(()=>wishInput.focus(),40);
}
function submitWish(event){
  event?.preventDefault();
  if(!inWish||wishIntroPhase!=='form')return;
  const wish=wishInput.value.trim();if(!wish){wishInput.focus();return;}
  wishEcho.textContent=`“${wish}”`;
  wishForm.reset();
  wishFormOverlay.hidden=true;wishResultOverlay.hidden=false;wishIntroPhase='celebration';wishGuideArrived=true;dialogueOpen=true;
  resetPersonPose(guide);guide.root.rotation.y=0;wishingRoom.celebrateWish();
}
function finishWishIntroduction(){
  if(!inWish||!wishIntroActive||wishIntroPhase!=='celebration')return;
  wishIntroActive=false;wishIntroPhase='done';wishResultOverlay.hidden=true;dialogueOpen=false;resetPersonPose(guide);requestLock();
}
function updateWishGuide(dt){
  if(!inWish||!wishIntroActive||wishIntroPhase!=='welcome'||wishGuideArrived)return 0;
  const target={x:visitor.root.position.x+1.15,z:visitor.root.position.z-2.25};
  const step=movePersonToward(guide,target.x,target.z,1.45,dt);
  if(step.arrived)wishGuideArrived=true;
  return step.distance/Math.max(dt,.001);
}
function applyWishIntroPose(dt){
  if(!inWish||!wishIntroActive)return;
  if(wishIntroPhase==='form'){
    const faceVisitor=yawForDirection(visitor.root.position.x-guide.root.position.x,visitor.root.position.z-guide.root.position.z);
    guide.root.rotation.y=rotateYawToward(guide.root.rotation.y,faceVisitor,3.4*dt);
    guide.upper.position.y=.84;guide.upper.rotation.set(-.34,0,0);guide.head.rotation.x=-.16;
    guide.legPivots.forEach((leg,index)=>{leg.position.y=.68;leg.rotation.x=-.08+(index?-.02:.02)});
    guide.kneePivots.forEach(knee=>{knee.rotation.x=.18;knee.rotation.z=0});
    guide.armPivots[0].rotation.set(.2,0,.08);guide.forearmPivots[0].rotation.x=.14;
    guide.armPivots[1].rotation.set(.66,0,-.12);guide.forearmPivots[1].rotation.x=.3;
  }else if(wishIntroPhase==='celebration'){
    guide.root.rotation.y=rotateYawToward(guide.root.rotation.y,0,2.8*dt);
    guide.upper.position.y=1.08;guide.upper.rotation.x=.08;guide.head.rotation.x=.18;
    guide.armPivots[0].rotation.set(-.78,0,.18);guide.armPivots[1].rotation.set(-.78,0,-.18);
    guide.forearmPivots.forEach(arm=>{arm.rotation.x=-.12;arm.rotation.z=0});
  }
}
function beginWishDestination(){
  if(inWish||inWinter||inAutumn||inCelestia||inObsession||!started||dialogueOpen||sceneTransitioning)return;
  sceneTransitioning=true;
  wishSnapshot={visitor:{x:visitor.root.position.x,y:visitor.root.position.y,z:visitor.root.position.z,yaw:visitor.root.rotation.y},guide:{x:guide.root.position.x,y:guide.root.position.y,z:guide.root.position.z,yaw:guide.root.rotation.y},player:{x:player.position.x,y:player.position.y,z:player.position.z,yaw:player.yaw,pitch:player.pitch},flow,tourMode,tourWaypoint};
  inWish=true;flow='wish';tourMode=false;dialogueOpen=true;wishIntroActive=false;wishIntroPhase='welcome';wishGuideArrived=false;wishWelcome.hidden=true;wishFormOverlay.hidden=true;wishResultOverlay.hidden=true;wishInput.value='';wishEcho.textContent='';wishingRoom.resetWishCelebration();
  wishOrb.activate();
  winterPrompt.hidden=true;gatePrompt.hidden=true;winterHud.hidden=true;musicDock.hidden=true;pause.hidden=true;tourNote.hidden=true;
  if(locked)document.exitPointerLock?.();
  setTimeout(()=>sceneTransition.classList.add('active'),880);
  setTimeout(()=>{
    moveCharactersBetweenScenes(museumScene,wishingRoom.scene,[visitor,guide]);
    visitor.root.position.set(0,0,15);visitor.root.rotation.y=0;
    resetPersonPose(visitor);resetPersonPose(guide);guide.root.position.set(2.8,0,7.2);guide.root.rotation.y=yawForDirection(visitor.root.position.x-2.8,visitor.root.position.z-7.2);
    player.position.set(visitor.root.position.x,0,visitor.root.position.z);player.yaw=0;player.pitch=-.22;
    activeScene=wishingRoom.scene;winterHud.querySelector('span').textContent='11:11 · THE WISHING UNIVERSE';winterHud.hidden=false;dialogueOpen=true;wishIntroActive=true;wishIntroPhase='welcome';wishWelcome.hidden=false;
    document.querySelector('.location').textContent='11:11 · MAKE YOUR WISH';
    setTimeout(()=>{sceneTransition.classList.remove('active');sceneTransitioning=false;},80);
  },1340);
}
function beginAutumnDestination(){
  if(inAutumn||inWinter||inWish||inCelestia||inObsession||!started||dialogueOpen||sceneTransitioning)return;
  sceneTransitioning=true;
  autumnSnapshot={visitor:{x:visitor.root.position.x,y:visitor.root.position.y,z:visitor.root.position.z,yaw:visitor.root.rotation.y},guide:{x:guide.root.position.x,y:guide.root.position.y,z:guide.root.position.z,yaw:guide.root.rotation.y},player:{x:player.position.x,y:player.position.y,z:player.position.z,yaw:player.yaw,pitch:player.pitch},flow,tourMode,tourWaypoint};
  inAutumn=true;flow='autumn';tourMode=false;dialogueOpen=true;autumnOrb.activate();
  autumnScenic=true;autumnExploreStarted=false;autumnIntroElapsed=0;autumnPromptTimer=0;autumnExplorePrompt.hidden=true;autumnJourney.cameraPosition.set(0,8,34);autumnJourney.cameraTarget.set(0,2,-10);
  autumnAudio.setMuted(false);autumnAudio.start();beginAutumnSong();
  winterPrompt.hidden=true;wishPrompt.hidden=true;autumnPrompt.hidden=true;gatePrompt.hidden=true;winterHud.hidden=true;musicDock.hidden=true;pause.hidden=true;tourNote.hidden=true;
  if(locked)document.exitPointerLock?.();
  setTimeout(()=>sceneTransition.classList.add('active'),880);
  setTimeout(()=>{
    moveCharactersBetweenScenes(museumScene,autumnRoom.scene,[visitor,guide]);
    resetAutumnJourney();
    activeScene=autumnRoom.scene;winterHud.querySelector('span').textContent='AUTUMN REVERIE · THE BLOOMING HORIZON';winterHud.hidden=false;autumnControls.hidden=false;
    document.querySelector('.location').textContent='AUTUMN REVERIE';dialogueOpen=false;
    setTimeout(()=>{sceneTransition.classList.remove('active');sceneTransitioning=false;},80);
  },1340);
}
function setCelestiaNotice(text='',duration=6){
  celestiaNotice.textContent=text;celestiaNotice.hidden=!text;celestiaNoticeTimer=duration;
}
function revealCelestiaMessage(){
  clearInterval(celestiaMessageTimer);
  const fullMessage=celestiaWelcomeCopy.dataset.fullMessage??celestiaWelcomeCopy.textContent.trim();
  celestiaWelcomeCopy.dataset.fullMessage=fullMessage;
  celestiaWelcomeCopy.replaceChildren();
  const words=fullMessage.split(/\s+/);let index=0;
  celestiaWelcomeCopy.parentElement.scrollTop=0;
  const revealNextWord=()=>{
    if(index>=words.length){clearInterval(celestiaMessageTimer);celestiaMessageTimer=0;return}
    if(index)celestiaWelcomeCopy.append(document.createTextNode(' '));
    celestiaWelcomeCopy.append(document.createTextNode(words[index++]));
    celestiaWelcomeCopy.parentElement.scrollTop=celestiaWelcomeCopy.parentElement.scrollHeight;
  };
  revealNextWord();celestiaMessageTimer=setInterval(revealNextWord,34);
}
function beginCelestiaExploration(){
  if(!inCelestia||celestiaIntro.phase!=='complete')return;
  celestiaIntro.phase='explore';celestiaIntro.elapsed=0;celestiaIntroPrompt.hidden=true;setCelestiaNotice('Explore freely. Press E near the cake, wish stars, memories or POKIEE POTATAO.');
  if(!locked)requestLock();
}
function startCelestiaCakeCeremony(){
  if(!inCelestia)return;
  const response=celestiaRoom.activateWish(celestiaProfile);setCelestiaNotice(response.label,10);
  if(response.action!=='celebration')return;
  celestiaWishPrompt.hidden=true;celestiaCutscene.phase='active';celestiaCutscene.elapsed=0;celestiaEvent.hidden=false;celestiaEventAction.textContent='SKIP TO EXPLORING';celestiaEventText.textContent='Hold your wish close as the candles shimmer.';dialogueOpen=true;celestiaInteractionPrompt.hidden=true;
  if(locked)document.exitPointerLock?.();
}
function finishCelestiaCutscene(){
  if(celestiaCutscene.phase==='active'){
    celestiaCutscene.phase='complete';celestiaCutscene.elapsed=0;dialogueOpen=false;celestiaEventText.textContent=`Your wish is on its way, ${celestiaProfile.name}. The paradise is yours to explore.`;celestiaEventAction.textContent='CONTINUE EXPLORING';
  }else if(celestiaCutscene.phase==='complete'){
    celestiaCutscene.phase='idle';celestiaEvent.hidden=true;requestLock();
  }
}
function updateCelestiaCutscene(dt){
  if(celestiaCutscene.phase!=='active')return;
  celestiaCutscene.elapsed+=dt;
  if(celestiaCutscene.elapsed<2.4)celestiaEventText.textContent='The candles shimmer while your birthday wish gathers light.';
  else if(celestiaCutscene.elapsed<5.4)celestiaEventText.textContent='A luminous wish rises above the birthday plaza.';
  else celestiaEventText.textContent='The clouds open. Golden light and fireworks fill the birthday sky.';
  if(celestiaCutscene.elapsed>=9)finishCelestiaCutscene();
}
function beginCelestiaDestination(){
  if(inCelestia||inWinter||inWish||inAutumn||inObsession||!started||dialogueOpen||sceneTransitioning)return;
  clearTimeout(celestiaTapMessageTimer);celestiaTapMessage.hidden=false;celestiaTapMessageTimer=setTimeout(()=>{celestiaTapMessage.hidden=true;celestiaTapMessageTimer=0},6000);
  sceneTransitioning=true;celestiaSnapshot={visitor:{x:visitor.root.position.x,y:visitor.root.position.y,z:visitor.root.position.z,yaw:visitor.root.rotation.y},guide:{x:guide.root.position.x,y:guide.root.position.y,z:guide.root.position.z,yaw:guide.root.rotation.y},player:{x:player.position.x,y:player.position.y,z:player.position.z,yaw:player.yaw,pitch:player.pitch},flow,tourMode,tourWaypoint};
  inCelestia=true;flow='celestia';tourMode=false;dialogueOpen=true;celestiaOrb.activate();celestiaRoom.reset();celestiaRoom.setProfile(celestiaProfile);
  celestiaIntro.phase='welcome';celestiaIntro.elapsed=0;celestiaNoticeTimer=0;celestiaPromptTimer=0;
  celestiaCutscene.phase='idle';celestiaCutscene.elapsed=0;celestiaOrbPrompt.hidden=true;celestiaIntroPrompt.hidden=true;celestiaWelcome.hidden=true;celestiaInteractionPrompt.hidden=true;celestiaEvent.hidden=true;celestiaWishPrompt.hidden=true;celestiaNotice.hidden=true;
  winterPrompt.hidden=true;wishPrompt.hidden=true;autumnPrompt.hidden=true;gatePrompt.hidden=true;winterHud.hidden=true;musicDock.hidden=true;pause.hidden=true;tourNote.hidden=true;
  if(locked)document.exitPointerLock?.();
  setTimeout(()=>sceneTransition.classList.add('active'),700);
  setTimeout(()=>{
    moveCharactersBetweenScenes(museumScene,celestiaRoom.scene,[visitor,guide]);resetPersonPose(visitor);resetPersonPose(guide);
    visitor.root.position.set(0,0,30);visitor.root.rotation.y=0;guide.root.position.set(0,0,12);guide.root.rotation.y=Math.PI;
    player.position.set(0,0,30);player.yaw=0;player.pitch=-.12;camera.position.set(0,20,55);
    activeScene=celestiaRoom.scene;winterHud.querySelector('span').textContent='CELESTIA · THE HEAVENLY BIRTHDAY PARADISE';winterHud.hidden=false;
    document.querySelector('.location').textContent='CELESTIA · BIRTHDAY PARADISE';celestiaIntro.phase='welcome';celestiaIntro.elapsed=0;celestiaWelcome.hidden=false;dialogueOpen=true;revealCelestiaMessage();
    setTimeout(()=>{sceneTransition.classList.remove('active');sceneTransitioning=false;},80);
  },1120);
}
function beginObsessionDestination(){
  if(inWinter||inWish||inAutumn||inCelestia||inObsession||!started||dialogueOpen||sceneTransitioning)return;
  sceneTransitioning=true;obsessionSnapshot={visitor:{x:visitor.root.position.x,y:visitor.root.position.y,z:visitor.root.position.z,yaw:visitor.root.rotation.y},guide:{x:guide.root.position.x,y:guide.root.position.y,z:guide.root.position.z,yaw:guide.root.rotation.y},player:{x:player.position.x,y:player.position.y,z:player.position.z,yaw:player.yaw,pitch:player.pitch},flow,tourMode,tourWaypoint};
  inObsession=true;obsessionEntered=false;flow='obsession';tourMode=false;dialogueOpen=true;obsessionOrb.activate();
  winterPrompt.hidden=true;wishPrompt.hidden=true;autumnPrompt.hidden=true;celestiaOrbPrompt.hidden=true;gatePrompt.hidden=true;winterHud.hidden=true;musicDock.hidden=true;pause.hidden=true;tourNote.hidden=true;
  if(locked)document.exitPointerLock();
  setTimeout(()=>sceneTransition.classList.add('active'),520);
  setTimeout(()=>{
    moveCharactersBetweenScenes(museumScene,obsessionRoom.scene,[visitor,guide]);resetPersonPose(visitor);resetPersonPose(guide);
    visitor.root.position.set(0,0,107);visitor.root.rotation.y=0;guide.root.position.set(-2.8,0,97.5);guide.root.rotation.y=0;
    player.position.set(0,0,107);player.yaw=0;player.pitch=-.08;camera.position.set(0,4.5,112);
    activeScene=obsessionRoom.scene;winterHud.querySelector('span').textContent='THINGS I AM OBSESSED WITH';winterHud.hidden=false;
    document.querySelector('.location').textContent='THINGS I AM OBSESSED WITH';obsessionWelcome.hidden=false;dialogueOpen=true;
    setTimeout(()=>{sceneTransition.classList.remove('active');sceneTransitioning=false;},80);
  },980);
}
function updateCelestiaIntro(dt){
  if(!inCelestia||celestiaIntro.phase==='explore'||celestiaIntro.phase==='complete')return 0;
  celestiaIntro.elapsed+=dt;
  if(celestiaIntro.phase==='reveal'){
    if(celestiaIntro.elapsed>=3.8){celestiaIntro.phase='approach';celestiaIntro.elapsed=0;}
  }else if(celestiaIntro.phase==='approach'){
    const step=movePersonToward(guide,visitor.root.position.x,visitor.root.position.z-1.5,1.35,dt);
    if(step.arrived){celestiaIntro.phase='greet';celestiaIntro.elapsed=0;visitor.root.rotation.y=yawForDirection(guide.root.position.x-visitor.root.position.x,guide.root.position.z-visitor.root.position.z);}
    return step.distance/Math.max(dt,.001);
  }else if(celestiaIntro.phase==='greet'){
    const target=yawForDirection(visitor.root.position.x-guide.root.position.x,visitor.root.position.z-guide.root.position.z);
    guide.root.rotation.y=rotateYawToward(guide.root.rotation.y,target,4*dt);
    if(celestiaIntro.elapsed>=1.1){celestiaIntro.phase='point';celestiaIntro.elapsed=0;setCelestiaNotice(`Welcome to Celestia, ${celestiaProfile.name}! ${celestiaProfile.greeting}`,8);}
  }else if(celestiaIntro.phase==='point'){
    guide.root.rotation.y=rotateYawToward(guide.root.rotation.y,Math.PI,2.6*dt);
    if(celestiaIntro.elapsed>=1.65){celestiaIntro.phase='complete';celestiaIntro.elapsed=0;celestiaIntroPrompt.hidden=false;}
  }
  return 0;
}
function applyCelestiaIntroPose(){
  if(!inCelestia)return;
  if(celestiaIntro.phase==='greet'){
    guide.upper.rotation.x=.06+Math.sin(celestiaIntro.elapsed*3)*.045;guide.armPivots[1].rotation.x=.5+Math.sin(celestiaIntro.elapsed*2.4)*.08;guide.armPivots[1].rotation.z=-.12;
  }else if(celestiaIntro.phase==='point'){
    guide.upper.rotation.x=-.025;guide.armPivots[1].rotation.set(1.16,0,-.18);
  }
}
function updateCelestiaCamera(dt,time){
  const midpoint=new THREE.Vector3((visitor.root.position.x+guide.root.position.x)*.5,0,(visitor.root.position.z+guide.root.position.z)*.5);
  let desired,target;
  if(celestiaCutscene.phase==='active'){
    const progress=THREE.MathUtils.smoothstep(celestiaCutscene.elapsed/9,0,1),angle=progress*Math.PI*.72;
    const close=new THREE.Vector3(8,7,-58),wide=new THREE.Vector3(Math.sin(angle)*34,31+Math.sin(progress*Math.PI)*7,14+Math.cos(angle)*28);
    desired=new THREE.Vector3().lerpVectors(close,wide,progress);target=new THREE.Vector3().lerpVectors(new THREE.Vector3(0,4,-73),new THREE.Vector3(0,5,-67),progress);
  }else if(celestiaCutscene.phase==='complete'){
    const angle=time*.065;desired=new THREE.Vector3(Math.sin(angle)*58,48,14+Math.cos(angle)*32);target=new THREE.Vector3(0,6,-65);
  }else if(celestiaIntro.phase==='reveal'){
    desired=new THREE.Vector3(0,23,57);target=new THREE.Vector3(0,4,-40);
  }else if(celestiaIntro.phase==='approach'){
    desired=new THREE.Vector3(midpoint.x+8,5,midpoint.z+9);target=new THREE.Vector3(midpoint.x,1.5,midpoint.z);
  }else{
    desired=new THREE.Vector3(midpoint.x+5.5,3.3,midpoint.z+5.6);target=new THREE.Vector3(midpoint.x,1.2,midpoint.z);
  }
  camera.position.lerp(desired,1-Math.exp(-1.5*dt));camera.lookAt(target);
}
function beginWinterDance(){
  winterConversation.hidden=true;dialogueOpen=false;winterFlow='danceOffer';danceClock=0;danceEndingFrom=null;danceFinishedPose=null;
  if(danceAudioLoaded){danceAudioSync=true;danceAudio.currentTime=0;danceAudioStartTime=0;danceAudio.play().then(refreshMusicControls).catch(()=>{danceAudioSync=false;musicStatus.textContent='Playback unavailable · dance tempo continues';});}
  else danceAudioSync=false;
  if(!locked)requestLock();
}
function finishWinterDance(finalPose){
  winterFlow='explore';danceFinishedPose=finalPose;
  showWinterDialogue('explore','That was beautiful. Would you like to explore the ballroom together?');
}
function exploreWinter(){
  winterConversation.hidden=true;dialogueOpen=false;winterFlow='explore';winterHud.hidden=false;
  if(!locked)requestLock();
}
function returnToMuseum(){
  if(sceneTransitioning)return;
  sceneTransitioning=true;
  const returningFromWinter=inWinter,returningFromWish=inWish,returningFromAutumn=inAutumn,returningFromCelestia=inCelestia,returningFromObsession=inObsession;
  if(returningFromWish){wishIntroActive=false;wishIntroPhase='idle';wishWelcome.hidden=true;wishFormOverlay.hidden=true;wishResultOverlay.hidden=true;wishingRoom.resetWishCelebration();}
  if(returningFromAutumn){autumnControls.hidden=true;autumnNaturePrompt.hidden=true;autumnExplorePrompt.hidden=true;autumnScenic=false;autumnExploreStarted=false;autumnAudio.setMuted(true);stopAutumnSong()}
  if(returningFromCelestia){clearTimeout(celestiaTapMessageTimer);celestiaTapMessageTimer=0;celestiaTapMessage.hidden=true;clearInterval(celestiaMessageTimer);celestiaMessageTimer=0;celestiaNotice.hidden=true;celestiaInteractionPrompt.hidden=true;celestiaIntroPrompt.hidden=true;celestiaWelcome.hidden=true;celestiaEvent.hidden=true;celestiaWishPrompt.hidden=true;celestiaOrbPrompt.hidden=true;}
  if(returningFromObsession){obsessionWelcome.hidden=true;galleryAudio.pause();galleryAudio.currentTime=0;}
  const sourceScene=returningFromWinter?winterRoom.scene:returningFromWish?wishingRoom.scene:returningFromAutumn?autumnRoom.scene:returningFromCelestia?celestiaRoom.scene:obsessionRoom.scene;
  const sourceRoom=returningFromWinter?winterRoom:returningFromWish?wishingRoom:returningFromAutumn?autumnRoom:returningFromCelestia?celestiaRoom:obsessionRoom;
  const snapshot=returningFromWinter?museumSnapshot:returningFromWish?wishSnapshot:returningFromAutumn?autumnSnapshot:returningFromCelestia?celestiaSnapshot:obsessionSnapshot;
  if(!snapshot){sceneTransitioning=false;return;}
  sourceRoom.activatePortal();
  winterConversation.hidden=true;dialogueOpen=true;winterPrompt.hidden=true;wishPrompt.hidden=true;autumnPrompt.hidden=true;gatePrompt.hidden=true;if(returningFromWinter)danceAudio.pause();
  if(!locked)requestLock();
  setTimeout(()=>sceneTransition.classList.add('active'),620);
  setTimeout(()=>{
    moveCharactersBetweenScenes(sourceScene,museumScene,[visitor,guide]);
    if(returningFromAutumn||returningFromCelestia||returningFromObsession){resetPersonPose(visitor);resetPersonPose(guide);}
    visitor.root.position.set(snapshot.visitor.x,snapshot.visitor.y,snapshot.visitor.z);visitor.root.rotation.y=snapshot.visitor.yaw;
    guide.root.position.set(snapshot.guide.x,snapshot.guide.y,snapshot.guide.z);guide.root.rotation.y=snapshot.guide.yaw;
    player.position.set(snapshot.player.x,snapshot.player.y,snapshot.player.z);player.yaw=snapshot.player.yaw;player.pitch=snapshot.player.pitch;
    flow=snapshot.flow;tourMode=snapshot.tourMode;tourWaypoint=snapshot.tourWaypoint;tourNote.hidden=!tourMode;
    activeScene=museumScene;inWinter=false;inWish=false;inAutumn=false;inCelestia=false;inObsession=false;obsessionEntered=false;dialogueOpen=false;winterHud.hidden=true;musicDock.hidden=true;winterFlow='arrival';wishSnapshot=null;autumnSnapshot=null;celestiaSnapshot=null;obsessionSnapshot=null;
    document.querySelector('.location').textContent='ECHHA’S BIRTHDAY';
    setTimeout(()=>{sceneTransition.classList.remove('active');sceneTransitioning=false;},80);
  },1080);
}
document.querySelector('#enter').addEventListener('click',beginMuseum);document.querySelector('#resume').addEventListener('click',requestLock);
document.querySelector('#returnMuseum').addEventListener('click',returnToMuseum);
wishWelcomeContinue.addEventListener('click',showWishForm);
wishForm.addEventListener('submit',submitWish);
wishResultContinue.addEventListener('click',finishWishIntroduction);
autumnExploreButton.addEventListener('click',startAutumnExploration);
document.querySelector('#celestiaExploreButton').addEventListener('click',beginCelestiaExploration);
celestiaWelcomeContinue.addEventListener('click',()=>{if(!inCelestia||celestiaIntro.phase!=='welcome')return;clearInterval(celestiaMessageTimer);celestiaMessageTimer=0;celestiaWelcome.hidden=true;celestiaIntro.phase='reveal';celestiaIntro.elapsed=0;dialogueOpen=false;if(!locked)requestLock()});
document.querySelector('#celestiaWishButton').addEventListener('click',startCelestiaCakeCeremony);
document.querySelector('#celestiaEventAction').addEventListener('click',finishCelestiaCutscene);
obsessionWelcomeContinue.addEventListener('click',()=>{if(!inObsession||obsessionWelcome.hidden)return;obsessionWelcome.hidden=true;dialogueOpen=false;galleryAudio.play().catch(()=>{});requestLock()});
autumnSongToggle.addEventListener('click',()=>{if(autumnTrack.paused){autumnTrack.play().then(()=>{autumnSongPlaying=true;autumnSong.classList.remove('paused');autumnSongToggle.textContent='Ⅱ';autumnSongToggle.setAttribute('aria-label','Pause soundtrack')}).catch(()=>{autumnSongPlaying=false;autumnSong.classList.add('paused')})}else{autumnTrack.pause();autumnSongPlaying=false;autumnSong.classList.add('paused');autumnSongToggle.textContent='▶';autumnSongToggle.setAttribute('aria-label','Play soundtrack')}});
autumnTrack.volume=Number(autumnTrackVolume.value);
autumnTrackVolume.addEventListener('input',()=>{autumnTrack.volume=Number(autumnTrackVolume.value)});
autumnTrack.addEventListener('play',()=>{autumnSongPlaying=true;autumnSong.classList.remove('paused');autumnSongToggle.textContent='Ⅱ';autumnSongToggle.setAttribute('aria-label','Pause soundtrack')});
autumnTrack.addEventListener('pause',()=>{autumnSongPlaying=false;autumnSong.classList.add('paused');autumnSongToggle.textContent='▶';autumnSongToggle.setAttribute('aria-label','Play soundtrack')});
autumnTrack.addEventListener('timeupdate',()=>{if(autumnCues.length)setAutumnCaption(captionAt(autumnCues,autumnTrack.currentTime))});
addEventListener('beforeunload',()=>autumnAudio.dispose());
let reducedEffects=true;
function setReducedEffects(enabled){
  reducedEffects=Boolean(enabled);winterRoom.setReducedEffects(reducedEffects);wishingRoom.setReducedEffects(reducedEffects);
  autumnRoom.setReducedEffects(reducedEffects);celestiaRoom.setReducedEffects(reducedEffects);obsessionRoom.setReducedEffects(reducedEffects);winterOrb.setReducedEffects(reducedEffects);wishOrb.setReducedEffects(reducedEffects);autumnOrb.setReducedEffects(reducedEffects);celestiaOrb.setReducedEffects(reducedEffects);obsessionOrb.setReducedEffects(reducedEffects);
}
setReducedEffects(true);
document.querySelector('#pause').hidden=true;
document.addEventListener('pointerlockchange',()=>{
  locked=document.pointerLockElement===renderer.domElement;
  document.body.classList.toggle('playing',locked);
  if(locked){document.querySelector('#welcome').style.display='none';pause.hidden=true;}
  else if(started&&!dialogueOpen&&!inWinter&&!inWish&&!inAutumn&&!inCelestia&&!inObsession){pause.hidden=false;}else if(inWinter||inWish||inAutumn||inCelestia||inObsession){pause.hidden=true;}
});
document.addEventListener('pointerlockerror',()=>{errorBox.hidden=false;errorBox.textContent='Your browser could not capture the mouse. Click the button again or use a desktop browser.'});
const orbRaycaster=new THREE.Raycaster(),pointerNdc=new THREE.Vector2(0,0);
document.addEventListener('click',event=>{if(inAutumn&&autumnJourney.phase==='complete'&&!autumnExploreStarted&&!autumnExplorePrompt.hidden&&event.target===renderer.domElement)startAutumnExploration();else if(!inWinter&&!inWish&&!inAutumn&&!inCelestia&&!inObsession&&started&&!dialogueOpen){if(winterHovered)beginWinterDestination();else if(wishHovered)beginWishDestination();else if(autumnHovered)beginAutumnDestination();else if(celestiaHovered)beginCelestiaDestination();else if(obsessionHovered)beginObsessionDestination()}});
document.addEventListener('mousemove',e=>{
  noteUIActivity();
  if(locked){if(!tourMode&&winterFlow!=='danceWalk'&&winterFlow!=='dance'){player.yaw-=e.movementX*.0021;player.pitch=clamp(player.pitch-e.movementY*.0018,-.55,.5)}pointerNdc.set(0,0)}
  else pointerNdc.set((e.clientX/innerWidth)*2-1,-(e.clientY/innerHeight)*2+1);
});
document.addEventListener('pointerdown',noteUIActivity,{passive:true});
document.addEventListener('pointermove',event=>{if(event.pointerType==='touch')noteUIActivity()},{passive:true});
document.addEventListener('keydown',noteUIActivity,{passive:true});
const viewCanvas=renderer.domElement;
viewCanvas.addEventListener('pointerdown',event=>{
  if(!coarseInput||event.pointerType!=='touch'||!started)return;
  viewCanvas.setPointerCapture(event.pointerId);
  const leftSide=event.clientX<innerWidth*.46&&event.clientY>innerHeight*.38;
  touchPointers.set(event.pointerId,{mode:leftSide?'move':'look',x:event.clientX,y:event.clientY,originX:event.clientX,originY:event.clientY});
  if(leftSide)touchMovePad.style.setProperty('--pad-active','1');
},{passive:true});
viewCanvas.addEventListener('pointermove',event=>{
  const touch=touchPointers.get(event.pointerId);if(!touch)return;
  const dx=event.clientX-touch.x,dy=event.clientY-touch.y;touch.x=event.clientX;touch.y=event.clientY;
  if(touch.mode==='move'){
    const padX=Math.max(-34,Math.min(34,event.clientX-touch.originX)),padY=Math.max(-34,Math.min(34,event.clientY-touch.originY));
    touchMove={strafe:padX/34,forward:-padY/34};touchMovePad.style.setProperty('--pad-x',`${padX}px`);touchMovePad.style.setProperty('--pad-y',`${padY}px`);
  }else if(!tourMode&&winterFlow!=='danceWalk'&&winterFlow!=='dance'){
    player.yaw-=dx*.0042;player.pitch=clamp(player.pitch-dy*.0032,-.55,.5);
  }
},{passive:true});
function endTouchControl(event){const touch=touchPointers.get(event.pointerId);if(!touch)return;touchPointers.delete(event.pointerId);if(touch.mode==='move'){touchMove={forward:0,strafe:0};touchMovePad.style.setProperty('--pad-x','0px');touchMovePad.style.setProperty('--pad-y','0px');touchMovePad.style.removeProperty('--pad-active')}}
viewCanvas.addEventListener('pointerup',endTouchControl);viewCanvas.addEventListener('pointercancel',endTouchControl);
touchInteract.addEventListener('click',()=>{document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e',bubbles:true}));document.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',key:'e',bubbles:true}))});
document.addEventListener('keydown',e=>{
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();keys.add(e.code);
  if(e.code==='KeyE'&&!e.repeat&&portraitNear){setPortraitCurtain(!portraitRevealed);return}
  if(inWish&&wishIntroActive&&['KeyE','Enter','Space'].includes(e.code)&&!e.repeat&&wishIntroPhase==='welcome'){showWishForm();return}
  if(inWish&&wishIntroActive&&['KeyE','Enter','Space'].includes(e.code)&&!e.repeat&&wishIntroPhase==='celebration'){finishWishIntroduction();return}
  if(inWinter&&e.code==='KeyM'&&!e.repeat)startOrPauseMusic();
  if(inWinter&&e.code==='KeyR'&&!e.repeat)restartDanceAndMusic();
  if(e.code==='KeyE'&&!e.repeat){if((inWinter||inWish||inAutumn||inCelestia||inObsession)&&winterGateNear)returnToMuseum();else if(inCelestia&&celestiaIntro.phase==='complete')beginCelestiaExploration();else if(inCelestia&&celestiaIntro.phase==='explore'){const response=celestiaRoom.interact(player.position,celestiaProfile,guide.root.position);if(response){setCelestiaNotice(response.label,response.kind==='cake'?10:7);if(response.kind==='cake'&&response.action==='wish')celestiaWishPrompt.hidden=false}}else if(inAutumn&&!autumnExploreStarted&&autumnJourney.phase==='complete')startAutumnExploration();else if(inAutumn&&autumnExploreStarted){const response=autumnRoom.interact(player.position);if(response){autumnNaturePrompt.textContent=response.label.replace(' — press E','');autumnNaturePrompt.hidden=false;autumnPromptTimer=3.2}}else if(!inWinter&&!inWish&&!inAutumn&&!inCelestia&&!inObsession&&winterOrbNear&&!dialogueOpen)beginWinterDestination();else if(!inWinter&&!inWish&&!inAutumn&&!inCelestia&&!inObsession&&wishOrbNear&&!dialogueOpen)beginWishDestination();else if(!inWinter&&!inWish&&!inAutumn&&!inCelestia&&!inObsession&&autumnOrbNear&&!dialogueOpen)beginAutumnDestination();else if(!inWinter&&!inWish&&!inAutumn&&!inCelestia&&!inObsession&&celestiaOrbNear&&!dialogueOpen)beginCelestiaDestination();else if(!inWinter&&!inWish&&!inAutumn&&!inCelestia&&!inObsession&&obsessionOrbNear&&!dialogueOpen)beginObsessionDestination()}
});document.addEventListener('keyup',e=>keys.delete(e.code));
function collides(x,z){if(Math.abs(x)>33.5||Math.abs(z)>47)return true;return obstacles.some(o=>Math.abs(x-o.x)<o.hx+player.radius&&Math.abs(z-o.z)<o.hz+player.radius)}
function movePersonToward(person,x,z,speed,dt){
  const step=stepTowardXZ(person.root.position,person.root.rotation.y,{x,z},speed,dt);
  person.root.position.x=step.x;person.root.position.z=step.z;person.root.rotation.y=step.yaw;
  return step;
}
function updateCelestiaGuideFollow(dt){
  if(dialogueOpen||celestiaCutscene.phase!=='idle')return 0;
  const visitorPosition=visitor.root.position,forwardX=Math.sin(visitor.root.rotation.y),forwardZ=Math.cos(visitor.root.rotation.y);
  const sideX=forwardZ,sideZ=-forwardX;
  const targets=[
    {x:visitorPosition.x-forwardX*2.1,z:visitorPosition.z-forwardZ*2.1},
    {x:visitorPosition.x-forwardX*2.05+sideX*.85,z:visitorPosition.z-forwardZ*2.05+sideZ*.85},
    {x:visitorPosition.x-forwardX*2.05-sideX*.85,z:visitorPosition.z-forwardZ*2.05-sideZ*.85}
  ];
  const separation=Math.hypot(guide.root.position.x-visitorPosition.x,guide.root.position.z-visitorPosition.z);
  if(separation<1.55){guide.root.rotation.y=rotateYawToward(guide.root.rotation.y,visitor.root.rotation.y,3.2*dt);return 0;}
  for(const target of targets){
    const step=stepTowardXZ(guide.root.position,guide.root.rotation.y,target,1.55,dt);
    if(!celestiaRoom.collides(step.x,step.z,.42)){
      guide.root.position.x=step.x;guide.root.position.z=step.z;guide.root.rotation.y=step.yaw;
      return step.distance/Math.max(dt,.001);
    }
  }
  guide.root.rotation.y=rotateYawToward(guide.root.rotation.y,visitor.root.rotation.y,2.4*dt);
  return 0;
}
function resetPersonPose(person){
  person.root.position.y=0;person.upper.position.y=1.08;person.upper.rotation.set(0,0,0);person.head.rotation.set(0,0,0);
  person.armPivots.forEach(arm=>arm.rotation.set(0,0,0));person.forearmPivots.forEach(arm=>arm.rotation.set(0,0,0));person.handPivots.forEach(hand=>hand.rotation.set(0,0,0));
  person.legPivots.forEach(leg=>{leg.position.y=.76;leg.rotation.set(0,0,0)});person.kneePivots.forEach(knee=>knee.rotation.set(0,0,0));
  person.gaitPhase=0;person.walkBlend=0;person.walking=false;
}
function setAutumnJourneyPhase(phase,line=''){
  autumnJourney.phase=phase;autumnJourney.elapsed=0;
  autumnNaturePrompt.textContent=line;autumnNaturePrompt.hidden=!line;
}
function resetAutumnJourney(){
  resetPersonPose(visitor);resetPersonPose(guide);
  const visitorFrame=autumnRoom.getPathFrame(.035),guideFrame=autumnRoom.getPathFrame(.17);
  visitor.root.position.set(visitorFrame.point.x,0,visitorFrame.point.z);visitor.root.rotation.y=yawForDirection(visitorFrame.tangent.x,visitorFrame.tangent.z);
  guide.root.position.set(guideFrame.point.x,0,guideFrame.point.z);guide.root.rotation.y=Math.PI;
  player.position.set(visitor.root.position.x,0,visitor.root.position.z);player.yaw=visitor.root.rotation.y;player.pitch=-.12;
  Object.assign(autumnJourney,{phase:'intro',elapsed:0,tourT:.05,kneelWeight:0,handWeight:0});
  autumnScenic=true;autumnExploreStarted=false;autumnIntroElapsed=0;autumnPromptTimer=0;
  autumnExplorePrompt.hidden=true;autumnNaturePrompt.hidden=true;
}
function setAutumnPairOnPath(t){
  const frame=autumnRoom.getPathFrame(t),yaw=yawForDirection(frame.tangent.x,frame.tangent.z);
  visitor.root.position.set(frame.point.x-frame.normal.x*.52,0,frame.point.z-frame.normal.z*.52);
  guide.root.position.set(frame.point.x+frame.normal.x*.52,0,frame.point.z+frame.normal.z*.52);
  visitor.root.rotation.y=rotateYawToward(visitor.root.rotation.y,yaw,.08);
  guide.root.rotation.y=rotateYawToward(guide.root.rotation.y,yaw,.08);
}
function updateAutumnJourney(dt){
  if(!inAutumn||autumnJourney.phase==='complete')return {visitorSpeed:0,guideSpeed:0};
  autumnJourney.elapsed+=dt;
  let visitorSpeed=0,guideSpeed=0;
  const phase=autumnJourney.phase;
  if(phase==='intro'){
    autumnIntroElapsed+=dt;
    const targetYaw=yawForDirection(visitor.root.position.x-guide.root.position.x,visitor.root.position.z-guide.root.position.z);
    guide.root.rotation.y=rotateYawToward(guide.root.rotation.y,targetYaw,1.2*dt);
    if(autumnJourney.elapsed>=4.2)setAutumnJourneyPhase('approach');
  }else if(phase==='approach'){
    const visitorFrame=autumnRoom.getPathFrame(.035),targetX=visitor.root.position.x+visitorFrame.tangent.x*1.08,targetZ=visitor.root.position.z+visitorFrame.tangent.z*1.08;
    const step=movePersonToward(guide,targetX,targetZ,1.18,dt);guideSpeed=step.distance/dt;
    if(step.arrived)setAutumnJourneyPhase('face');
  }else if(phase==='face'){
    const targetYaw=yawForDirection(visitor.root.position.x-guide.root.position.x,visitor.root.position.z-guide.root.position.z);
    guide.root.rotation.y=rotateYawToward(guide.root.rotation.y,targetYaw,4.2*dt);
    if(Math.abs(shortestYawDelta(guide.root.rotation.y,targetYaw))<.07)setAutumnJourneyPhase('kneel','“Welcome to this beautiful autumn world, Miss. May I offer you my hand?”');
  }else if(phase==='kneel'){
    autumnJourney.kneelWeight=THREE.MathUtils.smoothstep(autumnJourney.elapsed/1.45,0,1);
    if(autumnJourney.elapsed>=1.45)setAutumnJourneyPhase('offer','“The path is especially lovely today.”');
  }else if(phase==='offer'){
    autumnJourney.kneelWeight=1;autumnJourney.handWeight=1;
    if(autumnJourney.elapsed>=1.05)setAutumnJourneyPhase('accept','She reaches gently for his hand.');
  }else if(phase==='accept'){
    autumnJourney.kneelWeight=1;autumnJourney.handWeight=THREE.MathUtils.smoothstep(autumnJourney.elapsed/1.05,0,1);
    if(autumnJourney.elapsed>=1.05){autumnJourney.tourT=.05;setAutumnJourneyPhase('rise','Together, they set out along the golden path.');}
  }else if(phase==='rise'){
    const amount=THREE.MathUtils.smoothstep(autumnJourney.elapsed/1.5,0,1),frame=autumnRoom.getPathFrame(autumnJourney.tourT),yaw=yawForDirection(frame.tangent.x,frame.tangent.z);
    const targetVisitor=new THREE.Vector3(frame.point.x-frame.normal.x*.52,0,frame.point.z-frame.normal.z*.52),targetGuide=new THREE.Vector3(frame.point.x+frame.normal.x*.52,0,frame.point.z+frame.normal.z*.52);
    const visitorStart=new THREE.Vector3(visitor.root.position.x,0,visitor.root.position.z),guideStart=new THREE.Vector3(guide.root.position.x,0,guide.root.position.z);
    const oldV=visitor.root.position.clone(),oldG=guide.root.position.clone();
    visitor.root.position.lerpVectors(visitorStart,targetVisitor,amount);guide.root.position.lerpVectors(guideStart,targetGuide,amount);
    visitor.root.rotation.y=rotateYawToward(visitor.root.rotation.y,yaw,3.2*dt);guide.root.rotation.y=rotateYawToward(guide.root.rotation.y,yaw,3.2*dt);
    visitorSpeed=Math.hypot(visitor.root.position.x-oldV.x,visitor.root.position.z-oldV.z)/dt;guideSpeed=Math.hypot(guide.root.position.x-oldG.x,guide.root.position.z-oldG.z)/dt;
    autumnJourney.kneelWeight=1-amount;autumnJourney.handWeight=1;
    if(autumnJourney.elapsed>=1.5){autumnJourney.kneelWeight=0;setAutumnJourneyPhase('walk');}
  }else if(phase==='walk'){
    const previousVisitor=visitor.root.position.clone(),previousGuide=guide.root.position.clone();
    autumnJourney.tourT=Math.min(.5,autumnJourney.tourT+1.55*dt/autumnRoom.pathLength);setAutumnPairOnPath(autumnJourney.tourT);
    visitorSpeed=Math.hypot(visitor.root.position.x-previousVisitor.x,visitor.root.position.z-previousVisitor.z)/dt;guideSpeed=Math.hypot(guide.root.position.x-previousGuide.x,guide.root.position.z-previousGuide.z)/dt;
    autumnJourney.handWeight=1;
    if(autumnJourney.tourT>=.5){setAutumnPairOnPath(.5);setAutumnJourneyPhase('complete','');autumnScenic=true;autumnExplorePrompt.hidden=false;}
  }
  player.position.set(visitor.root.position.x,0,visitor.root.position.z);player.yaw=visitor.root.rotation.y;
  return {visitorSpeed,guideSpeed};
}
function solveArmToWorld(person,armIndex,worldTarget,weight=1){
  if(weight<=0)return;
  person.root.updateMatrixWorld(true);
  const arm=person.armPivots[armIndex],forearm=person.forearmPivots[armIndex];
  const target=person.upper.worldToLocal(worldTarget.clone()),shoulder=arm.position.clone(),delta=target.clone().sub(shoulder);
  const upperLength=.41,lowerLength=.33,maximum=upperLength+lowerLength-.015,minimum=Math.abs(upperLength-lowerLength)+.015;
  const distance=THREE.MathUtils.clamp(delta.length(),minimum,maximum);if(delta.lengthSq()<1e-8)return;
  const direction=delta.normalize(),bend=new THREE.Vector3(armIndex===0?-1:1,0,0).projectOnPlane(direction).normalize();
  if(bend.lengthSq()<.01)bend.set(0,0,-1).projectOnPlane(direction).normalize();
  const along=(upperLength*upperLength-lowerLength*lowerLength+distance*distance)/(2*distance),height=Math.sqrt(Math.max(.001,upperLength*upperLength-along*along));
  const elbow=shoulder.clone().addScaledVector(direction,along).addScaledVector(bend,height);
  const down=new THREE.Vector3(0,-1,0),desiredUpper=elbow.clone().sub(shoulder).normalize(),upperRotation=new THREE.Quaternion().setFromUnitVectors(down,desiredUpper);
  arm.quaternion.slerp(upperRotation,weight);
  const forearmDirection=target.sub(elbow).applyQuaternion(arm.quaternion.clone().invert()).normalize(),lowerRotation=new THREE.Quaternion().setFromUnitVectors(down,forearmDirection);
  forearm.quaternion.slerp(lowerRotation,weight);
}
function orientHandContact(person,armIndex,worldNormal,weight=1){
  if(weight<=0)return;
  person.root.updateMatrixWorld(true);
  const hand=person.handPivots[armIndex],parentRotation=hand.parent.getWorldQuaternion(new THREE.Quaternion());
  const worldRotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),worldNormal.clone().normalize());
  hand.quaternion.slerp(parentRotation.invert().multiply(worldRotation),weight);
}
function applyAutumnJourneyPose(){
  if(!inAutumn)return;
  const phase=autumnJourney.phase,kneel=phase==='kneel'||phase==='offer'||phase==='accept'||phase==='rise'?autumnJourney.kneelWeight:0;
  visitor.root.position.y=0;guide.root.position.y=0;
  guide.upper.position.y=THREE.MathUtils.lerp(1.08,.72,kneel);
  for(const leg of guide.legPivots)leg.position.y=THREE.MathUtils.lerp(.76,.45,kneel);
  if(kneel>.001){
    guide.legPivots[0].rotation.x=THREE.MathUtils.lerp(guide.legPivots[0].rotation.x,.95,kneel);
    guide.legPivots[1].rotation.x=THREE.MathUtils.lerp(guide.legPivots[1].rotation.x,.08,kneel);
    guide.kneePivots[0].rotation.x=THREE.MathUtils.lerp(guide.kneePivots[0].rotation.x,-.16,kneel);
    guide.kneePivots[1].rotation.x=THREE.MathUtils.lerp(guide.kneePivots[1].rotation.x,1.48,kneel);
    guide.upper.rotation.x=THREE.MathUtils.lerp(guide.upper.rotation.x,.12,kneel);
  }else{guide.upper.position.y=1.08;guide.upper.rotation.x=0;guide.legPivots.forEach(leg=>leg.position.y=.76);guide.kneePivots.forEach(knee=>{knee.rotation.x=0;knee.rotation.z=0});}
  const connected=phase==='offer'||phase==='accept'||phase==='rise'||phase==='walk'||(phase==='complete'&&!autumnExploreStarted);
  if(connected){
    const guideIndex=0,visitorIndex=1;
    const center=new THREE.Vector3((visitor.root.position.x+guide.root.position.x)*.5,phase==='offer'||phase==='accept'?1.2:1.18,(visitor.root.position.z+guide.root.position.z)*.5);
    const contactDirection=new THREE.Vector3(visitor.root.position.x-guide.root.position.x,0,visitor.root.position.z-guide.root.position.z).normalize();
    const guideTarget=center.clone().addScaledVector(contactDirection,.055),visitorTarget=center.clone().addScaledVector(contactDirection,-.055);
    autumnJourney.handPoint.copy(center);
    const guideWeight=phase==='offer'||phase==='accept'?1:autumnJourney.handWeight,visitorWeight=phase==='offer'?0:autumnJourney.handWeight;
    solveArmToWorld(guide,guideIndex,guideTarget,guideWeight);solveArmToWorld(visitor,visitorIndex,visitorTarget,visitorWeight);
    orientHandContact(guide,guideIndex,contactDirection,guideWeight);orientHandContact(visitor,visitorIndex,contactDirection.clone().negate(),visitorWeight);
  }else if(phase==='kneel'){
    const direction=new THREE.Vector3(visitor.root.position.x-guide.root.position.x,0,visitor.root.position.z-guide.root.position.z).normalize(),target=new THREE.Vector3((visitor.root.position.x+guide.root.position.x)*.5,1.2,(visitor.root.position.z+guide.root.position.z)*.5).addScaledVector(direction,.055),weight=THREE.MathUtils.smoothstep(autumnJourney.elapsed/.55,0,1);
    solveArmToWorld(guide,0,target,weight);orientHandContact(guide,0,direction,weight);
  }
}
function updateAutumnCamera(dt,time){
  const visitorPos=visitor.root.position,guidePos=guide.root.position,mid=new THREE.Vector3((visitorPos.x+guidePos.x)*.5,0,(visitorPos.z+guidePos.z)*.5);
  const frame=autumnRoom.getPathFrame(autumnJourney.tourT),phase=autumnJourney.phase;
  let desired,target;
  if(phase==='intro'){
    const sweep=Math.sin(autumnIntroElapsed*.24)*.16;
    desired=new THREE.Vector3(mid.x+Math.sin(sweep)*18,8.4,mid.z+20+Math.cos(sweep)*2);
    target=new THREE.Vector3(mid.x,3.2,mid.z-25);
  }else if(phase==='approach'){
    desired=new THREE.Vector3(mid.x+frame.normal.x*5.3-frame.tangent.x*3.2,4.0,mid.z+frame.normal.z*5.3-frame.tangent.z*3.2);
    target=new THREE.Vector3(mid.x,1.35,mid.z);
  }else if(['kneel','offer','accept','rise','face'].includes(phase)){
    desired=new THREE.Vector3(mid.x+frame.normal.x*4.7-frame.tangent.x*2.4,2.9,mid.z+frame.normal.z*4.7-frame.tangent.z*2.4);
    target=new THREE.Vector3(mid.x,1.05,mid.z);
  }else if(phase==='complete'&&!autumnExploreStarted){
    const angle=time*.2,radius=7.2;
    desired=new THREE.Vector3(mid.x+Math.cos(angle)*radius,3.7+Math.sin(angle*.55)*.35,mid.z+Math.sin(angle)*radius);
    target=new THREE.Vector3(mid.x,1.22,mid.z);
  }else{
    desired=new THREE.Vector3(mid.x+frame.normal.x*4.8-frame.tangent.x*6.5,4.6,mid.z+frame.normal.z*4.8-frame.tangent.z*6.5);
    target=new THREE.Vector3(mid.x,1.35,mid.z);
  }
  desired.y=Math.max(desired.y,2.2);
  const original=desired.clone();
  for(let i=0;i<7&&autumnRoom.collides(desired.x,desired.z,.55);i++){
    const blend=.82-i*.1;desired.lerpVectors(target,original,blend);desired.y=Math.max(2.5,original.y-(1-blend)*2.5);
  }
  autumnJourney.cameraTarget.lerp(target,1-Math.exp(-2.6*dt));
  autumnJourney.cameraPosition.lerp(desired,1-Math.exp(-(phase==='intro'?1.05:2.4)*dt));
  camera.position.copy(autumnJourney.cameraPosition);camera.lookAt(autumnJourney.cameraTarget);
}
function updateCharacterMotion(person,movementSpeed,dt,time){
  const targetBlend=movementSpeed>.05?1:0;
  person.walkBlend+=(targetBlend-person.walkBlend)*(1-Math.exp(-12*dt));
  if(movementSpeed>.05){
    person.gaitPhase+=movementSpeed*(Math.PI*2/WALK_STRIDE_METERS)*dt;
  }
  const blend=person.walkBlend,gait=Math.sin(person.gaitPhase);
  person.walking=blend>.05;
  const idleBob=Math.sin(time*1.8+(person.isVisitor?0:1.4))*.018;
  person.root.position.y=person.motion?0:idleBob*(1-blend)+Math.abs(Math.sin(person.gaitPhase*2))*.035*blend;
  person.armPivots.forEach((arm,i)=>{
    const target=gait*(i===0?1:-1)*.5*blend;
    arm.rotation.x+=(target-arm.rotation.x)*(1-Math.exp(-14*dt));
    if(!person.walking)arm.rotation.z*=Math.exp(-8*dt);
  });
  person.forearmPivots.forEach((forearm,i)=>{const target=(.08+gait*(i===0?-1:1)*.08)*blend;forearm.rotation.x+=(target-forearm.rotation.x)*(1-Math.exp(-12*dt));});
  person.handPivots.forEach(hand=>hand.quaternion.slerp(identityQuaternion,1-Math.exp(-10*dt)));
  if(!person.walking)person.upper.rotation.z*=Math.exp(-6*dt);
  person.legPivots.forEach((leg,i)=>{
    const target=gait*(i===0?1:-1)*.42*blend;
    leg.rotation.x+=(target-leg.rotation.x)*(1-Math.exp(-14*dt));
  });
  person.kneePivots.forEach((knee,i)=>{const target=Math.max(0,gait*(i===0?-1:1))*.16*blend;knee.rotation.x+=(target-knee.rotation.x)*(1-Math.exp(-12*dt));});
  if(person.motion){
    const dancePose=inWinter&&['danceOffer','dance','danceEnding'].includes(winterFlow);
    const walkWeight=dancePose?0:blend;
    person.motion.walkAction.setEffectiveWeight(walkWeight);
    person.motion.idleAction.setEffectiveWeight(1-walkWeight);
    person.motion.walkAction.timeScale=clamp(movementSpeed/Math.max(.1,player.speed),.15,1.7);
    person.motion.mixer.update(dt);
  }
  if(person.isVisitor&&!person.motion){
    // Preserve the earlier visitor gait: leg and arm pivots are driven above,
    // with a small torso sway following the walking rhythm.
    const sway=Math.sin(person.gaitPhase)*blend;
    person.upper.rotation.x=-.025*blend;
    person.upper.rotation.y=sway*.018;
    person.upper.rotation.z=sway*.026;
  }else if(person.walking)person.upper.rotation.x=0;
}
function applyDanceArticulation(person,pose){
  person.upper.rotation.set(pose.lean,0,pose.headSway*.055);
  person.head.rotation.set(pose.head,pose.headSway*.05,pose.headSway*.1);
  person.armPivots[1].rotation.set(pose.rightHand,0,pose.rightHandRoll);
  person.armPivots[0].rotation.set(pose.freeHand*.32,0,pose.freeHand);
  person.legPivots[0].rotation.x=pose.step;person.legPivots[1].rotation.x=-pose.step;
}
let last=performance.now(),clock=0;
function animate(now){
  requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05);last=now;clock+=dt;
  const canHideUI=started&&!dialogueOpen&&pause.hidden;
  document.body.classList.toggle('ui-idle',canHideUI&&now-lastUIActivity>5000);
  portraitNear=started&&activeScene===museumScene&&!dialogueOpen&&pause.hidden&&Math.hypot(player.position.x,player.position.z+43)<9;
  portraitRevealPrompt.hidden=!portraitNear;
  let visitorSpeed=0,guideSpeed=0,winterDancePose=null;
  winterOrb.update(dt,clock,winterHovered);
  wishOrb.update(dt,clock,wishHovered);
  autumnOrb.update(dt,clock,autumnHovered);
  celestiaOrb.update(dt,clock,celestiaHovered);
  obsessionOrb.update(dt,clock,obsessionHovered);
  if(inWinter){
    winterRoom.update(dt,clock);
    if(winterFlow==='arrival'&&!dialogueOpen){
      const arrival=movePersonToward(guide,visitor.root.position.x+.1,visitor.root.position.z-1.55,1.45,dt);guideSpeed=arrival.distance/dt;
      if(arrival.arrived){winterFlow='faceVisitor';winterIntroTimer=0}
    }else if(winterFlow==='faceVisitor'&&!dialogueOpen){
      const targetYaw=yawForDirection(visitor.root.position.x-guide.root.position.x,visitor.root.position.z-guide.root.position.z);
      guide.root.rotation.y=rotateYawToward(guide.root.rotation.y,targetYaw,5*dt);
      if(Math.abs(shortestYawDelta(guide.root.rotation.y,targetYaw))<.07){winterFlow='greeting';winterIntroTimer=0}
    }else if(winterFlow==='greeting'&&!dialogueOpen){
      winterIntroTimer+=dt;guide.upper.rotation.x=Math.sin(Math.min(winterIntroTimer/1.15,1)*Math.PI)*.2;
      if(winterIntroTimer>1.4){guide.upper.rotation.x=0;winterFlow='question';showWinterDialogue()}
    }else if(winterFlow==='danceOffer'&&!dialogueOpen){
      const beat=danceBeatForFrame(dt);winterDancePose=samplePairedDance(beat);
      if(beat>=4)winterFlow='danceWalk';
    }else if(winterFlow==='danceWalk'&&!dialogueOpen){
      const beat=danceBeatForFrame(dt),canAdvance=!danceAudioLoaded||!danceAudioSync||!danceAudio.paused||danceAudio.ended;
      winterDancePose=samplePairedDance(beat);
      if(canAdvance){
        const woman=movePersonToward(visitor,danceCenter.x-.78,danceCenter.z,1.8,dt),man=movePersonToward(guide,danceCenter.x+.78,danceCenter.z,1.8,dt);
        visitorSpeed=woman.distance/dt;guideSpeed=man.distance/dt;
        player.position.x=visitor.root.position.x;player.position.z=visitor.root.position.z;
        if(woman.arrived&&man.arrived){winterFlow='dance';player.pitch=.32}
      }
    }else if(winterFlow==='dance'){
      const beat=danceBeatForFrame(dt);winterDancePose=samplePairedDance(beat,{loop:danceAudioLoaded&&danceAudioSync});
      const canAdvance=!danceAudioLoaded||!danceAudioSync||!danceAudio.paused||danceAudio.ended;
      if(!danceAudioLoaded&&beat>=DANCE_PHRASE_BEATS){winterDancePose=samplePairedDance(DANCE_PHRASE_BEATS);finishWinterDance(winterDancePose);}
      if(canAdvance){
        const beforeVisitor={x:visitor.root.position.x,z:visitor.root.position.z},beforeGuide={x:guide.root.position.x,z:guide.root.position.z},v=winterDancePose.visitor,g=winterDancePose.guide;
        visitor.root.position.set(danceCenter.x+v.x,0,danceCenter.z+v.z);guide.root.position.set(danceCenter.x+g.x,0,danceCenter.z+g.z);
        visitor.root.rotation.y=v.yaw;guide.root.rotation.y=g.yaw;
        visitorSpeed=Math.hypot(visitor.root.position.x-beforeVisitor.x,visitor.root.position.z-beforeVisitor.z)/dt;
        guideSpeed=Math.hypot(guide.root.position.x-beforeGuide.x,guide.root.position.z-beforeGuide.z)/dt;
        player.position.x=visitor.root.position.x;player.position.z=visitor.root.position.z;
      }
    }else if(winterFlow==='danceEnding'){
      danceEndTimer+=dt;const finalPose=samplePairedDance(DANCE_PHRASE_BEATS);
      winterDancePose=blendDancePose(danceEndingFrom||finalPose,finalPose,danceEndTimer/2);
      const v=winterDancePose.visitor,g=winterDancePose.guide;
      visitor.root.position.set(danceCenter.x+v.x,0,danceCenter.z+v.z);guide.root.position.set(danceCenter.x+g.x,0,danceCenter.z+g.z);
      visitor.root.rotation.y=v.yaw;guide.root.rotation.y=g.yaw;player.position.x=visitor.root.position.x;player.position.z=visitor.root.position.z;
      if(danceEndTimer>=2){winterDancePose=finalPose;finishWinterDance(finalPose)}
    }
    winterOrbNear=false;wishOrbNear=false;winterPrompt.hidden=true;wishPrompt.hidden=true;
    winterGateNear=winterFlow!=='transition'&&Math.hypot(player.position.x,player.position.z-27)<3.8;
    gatePrompt.hidden=!winterGateNear||dialogueOpen;
  }else if(inWish){
    wishingRoom.update(dt,clock);
    guideSpeed=updateWishGuide(dt);
    winterGateNear=flow==='wish'&&visitor.root.parent===wishingRoom.scene&&Math.hypot(player.position.x,player.position.z-43)<4.2;
    gatePrompt.hidden=!winterGateNear||dialogueOpen;
    winterOrbNear=false;wishOrbNear=false;winterPrompt.hidden=true;wishPrompt.hidden=true;
  }else if(inCelestia){
    celestiaRoom.update(dt,clock,player.position);
    guideSpeed=updateCelestiaIntro(dt);
    updateCelestiaCutscene(dt);
    if(celestiaIntro.phase==='explore')guideSpeed=updateCelestiaGuideFollow(dt);
    celestiaNoticeTimer=Math.max(0,celestiaNoticeTimer-dt);if(celestiaNoticeTimer===0)celestiaNotice.hidden=true;
    if(celestiaIntro.phase==='explore'){
      const nearby=celestiaRoom.getNearbyInteraction(player.position,guide.root.position);celestiaInteractionPrompt.hidden=!nearby;
      if(nearby)celestiaInteractionPrompt.textContent=nearby.label;
    }else celestiaInteractionPrompt.hidden=true;
    winterGateNear=visitor.root.parent===celestiaRoom.scene&&Math.hypot(player.position.x,player.position.z-31)<4.2;
    gatePrompt.hidden=!winterGateNear||dialogueOpen;
    winterOrbNear=false;wishOrbNear=false;autumnOrbNear=false;celestiaOrbNear=false;winterPrompt.hidden=true;wishPrompt.hidden=true;autumnPrompt.hidden=true;celestiaOrbPrompt.hidden=true;
  }else if(inObsession){
    if(player.position.z<88)obsessionEntered=true;
    winterGateNear=obsessionEntered&&visitor.root.parent===obsessionRoom.scene&&Math.hypot(player.position.x,player.position.z-90)<4.2;
    gatePrompt.hidden=!winterGateNear||dialogueOpen;
    winterOrbNear=false;wishOrbNear=false;autumnOrbNear=false;celestiaOrbNear=false;obsessionOrbNear=false;winterPrompt.hidden=true;wishPrompt.hidden=true;autumnPrompt.hidden=true;celestiaOrbPrompt.hidden=true;obsessionOrbPrompt.hidden=true;
  }else if(inAutumn){
    autumnRoom.update(dt,clock,player.position);
    autumnAudio.update(dt,autumnRoom.getNearestBirdDistance(player.position),.42+.3*Math.sin(clock*.19),autumnRoom.getNearestWildlifeDistance(player.position));
    const journeyMotion=updateAutumnJourney(dt);visitorSpeed=journeyMotion.visitorSpeed;guideSpeed=journeyMotion.guideSpeed;
    autumnPromptTimer=Math.max(0,autumnPromptTimer-dt);
    if(autumnExploreStarted&&autumnPromptTimer<=0){const nearby=autumnRoom.getNearbyInteraction(player.position);autumnNaturePrompt.hidden=!nearby||dialogueOpen;if(nearby&&!dialogueOpen)autumnNaturePrompt.textContent=nearby.label;autumnPromptTimer=.18}
    winterGateNear=flow==='autumn'&&visitor.root.parent===autumnRoom.scene&&Math.hypot(player.position.x,player.position.z-88)<4.2;
    gatePrompt.hidden=!winterGateNear||dialogueOpen;
    winterOrbNear=false;wishOrbNear=false;autumnOrbNear=false;winterPrompt.hidden=true;wishPrompt.hidden=true;autumnPrompt.hidden=true;
  }else{
    winterGateNear=false;gatePrompt.hidden=true;
    if(started&&!dialogueOpen&&flow==='greeting'){
    const step=movePersonToward(guide,0,13.1,1.55,dt);guideSpeed=step.distance/dt;
    if(step.arrived){flow='bow';greetingTimer=0}
    }else if(flow==='bow'){
    greetingTimer+=dt;guide.upper.rotation.x=Math.sin(Math.min(greetingTimer/1.2,1)*Math.PI)*.24;
    guide.armPivots[1].rotation.z=Math.sin(greetingTimer*3.2)*.12;
    if(greetingTimer>1.45){guide.upper.rotation.x=0;guide.armPivots[1].rotation.z=0;flow='greet';openConversation('Welcome to our own world, my lady. I created this place for you and me, where society cannot come between us. Now, allow me to guide you and share a marvelous time together.')}
    }else if(tourMode&&flow==='orbTour'&&guidedOrbDestination){
    const orb={winter:winterOrb,wish:wishOrb,autumn:autumnOrb,celestia:celestiaOrb,obsession:obsessionOrb}[guidedOrbDestination];
    const target={x:orb.group.position.x,z:orb.group.position.z+2.7};
    const guideStep=movePersonToward(guide,target.x,target.z,2.05,dt);guideSpeed=guideStep.distance/Math.max(dt,.001);
    const followDistance=2.35,fx=guide.root.position.x+Math.sin(guide.root.rotation.y)*followDistance,fz=guide.root.position.z+Math.cos(guide.root.rotation.y)*followDistance;
    const visitorStep=movePersonToward(visitor,fx,fz,2.6,dt);visitorSpeed=visitorStep.distance/Math.max(dt,.001);
    player.position.x=visitor.root.position.x;player.position.z=visitor.root.position.z;player.yaw=THREE.MathUtils.damp(player.yaw,visitor.root.rotation.y,.9,dt);
    if(guideStep.arrived&&Math.hypot(visitor.root.position.x-guide.root.position.x,visitor.root.position.z-guide.root.position.z)<3.4){
      const destination=guidedOrbDestination;guidedOrbDestination=null;tourMode=false;flow='independent';tourNote.hidden=true;
      if(destination==='winter')beginWinterDestination();else if(destination==='wish')beginWishDestination();else if(destination==='autumn')beginAutumnDestination();else if(destination==='celestia')beginCelestiaDestination();else beginObsessionDestination();
    }
    }else if(tourMode&&flow==='tour'&&tourWaypoint<tourPath.length){
    const [gx,gz]=tourPath[tourWaypoint],guideStep=movePersonToward(guide,gx,gz,2.05,dt);guideSpeed=guideStep.distance/dt;
    const followDistance=2.35,fx=guide.root.position.x+Math.sin(guide.root.rotation.y)*followDistance,fz=guide.root.position.z+Math.cos(guide.root.rotation.y)*followDistance;
    const visitorStep=movePersonToward(visitor,fx,fz,2.6,dt);visitorSpeed=visitorStep.distance/dt;
    player.position.x=visitor.root.position.x;player.position.z=visitor.root.position.z;player.yaw=THREE.MathUtils.damp(player.yaw,visitor.root.rotation.y,.9,dt);
    if(guideStep.arrived&&Math.hypot(visitor.root.position.x-guide.root.position.x,visitor.root.position.z-guide.root.position.z)<3.4){guide.upper.rotation.y=Math.sin(clock*2.2)*.06;guide.armPivots[1].rotation.z=-.55;}
    if(guideStep.arrived&&Math.hypot(visitor.root.position.x-guide.root.position.x,visitor.root.position.z-guide.root.position.z)<3.8){
      if(tourWaypoint<tourPath.length-1){tourWaypoint++;}
      else{tourMode=false;flow='tourComplete';guide.upper.rotation.y=0;openConversation('And here is one of this world’s little treasures. I hope you enjoy exploring every special place I made for you.', 'end')}
    }
    }
    if((locked||coarseInput)&&!dialogueOpen&&!tourMode&&(flow==='independent'||flow==='tourComplete')){
    const forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)+touchMove.forward,strafe=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+touchMove.strafe,input=Boolean(forward||strafe);
    if(input){
      const run=keys.has('ShiftLeft')||keys.has('ShiftRight'),speed=player.speed*(run?1.55:1);
      const step=controlledStepXZ(player.position,visitor.root.rotation.y,player.yaw,forward,strafe,speed,dt,(x,z)=>!collides(x,z));
      visitor.root.rotation.y=step.yaw;
      if(step.moving){player.position.x=step.x;player.position.z=step.z;visitor.root.position.x=player.position.x;visitor.root.position.z=player.position.z;visitorSpeed=step.distance/dt}
    }
    }
  }
  if(inWinter&&winterFlow==='explore'&&(locked||coarseInput)&&!dialogueOpen){
    const forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)+touchMove.forward,strafe=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+touchMove.strafe,input=Boolean(forward||strafe);
    if(input){const run=keys.has('ShiftLeft')||keys.has('ShiftRight'),speed=player.speed*(run?1.55:1),step=controlledStepXZ(player.position,visitor.root.rotation.y,player.yaw,forward,strafe,speed,dt,(x,z)=>!winterRoom.collides(x,z,player.radius));visitor.root.rotation.y=step.yaw;if(step.moving){player.position.x=step.x;player.position.z=step.z;visitor.root.position.x=step.x;visitor.root.position.z=step.z;visitorSpeed=step.distance/dt}}
  }
  if(inWish&&(locked||coarseInput)&&!dialogueOpen){
    const forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)+touchMove.forward,strafe=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+touchMove.strafe,input=Boolean(forward||strafe);
    if(input){const run=keys.has('ShiftLeft')||keys.has('ShiftRight'),speed=player.speed*(run?1.55:1),step=controlledStepXZ(player.position,visitor.root.rotation.y,player.yaw,forward,strafe,speed,dt,(x,z)=>!wishingRoom.collides(x,z,player.radius));visitor.root.rotation.y=step.yaw;if(step.moving){player.position.x=step.x;player.position.z=step.z;visitor.root.position.x=step.x;visitor.root.position.z=step.z;visitorSpeed=step.distance/dt}}
  }
  if(inCelestia&&celestiaIntro.phase==='explore'&&(locked||coarseInput)&&!dialogueOpen){
    const forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)+touchMove.forward,strafe=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+touchMove.strafe,input=Boolean(forward||strafe);
    if(input){const run=keys.has('ShiftLeft')||keys.has('ShiftRight'),speed=player.speed*(run?1.55:1),step=controlledStepXZ(player.position,visitor.root.rotation.y,player.yaw,forward,strafe,speed,dt,(x,z)=>!celestiaRoom.collides(x,z,player.radius));visitor.root.rotation.y=step.yaw;if(step.moving){player.position.x=step.x;player.position.z=step.z;visitor.root.position.x=step.x;visitor.root.position.z=step.z;visitorSpeed=step.distance/dt}}
  }
  if(inObsession&&(locked||coarseInput)&&!dialogueOpen){
    const forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)+touchMove.forward,strafe=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+touchMove.strafe,input=Boolean(forward||strafe);
    if(input){const run=keys.has('ShiftLeft')||keys.has('ShiftRight'),speed=player.speed*(run?1.55:1),step=controlledStepXZ(player.position,visitor.root.rotation.y,player.yaw,forward,strafe,speed,dt,(x,z)=>!obsessionRoom.collides(x,z,player.radius));visitor.root.rotation.y=step.yaw;if(step.moving){player.position.x=step.x;player.position.z=step.z;visitor.root.position.x=step.x;visitor.root.position.z=step.z;visitorSpeed=step.distance/dt}}
  }
  if(inAutumn&&autumnExploreStarted&&(locked||coarseInput)&&!dialogueOpen){
    const forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)+touchMove.forward,strafe=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+touchMove.strafe,input=Boolean(forward||strafe);
    if(input){const run=keys.has('ShiftLeft')||keys.has('ShiftRight'),speed=player.speed*(run?1.55:1),step=controlledStepXZ(player.position,visitor.root.rotation.y,player.yaw,forward,strafe,speed,dt,(x,z)=>!autumnRoom.collides(x,z,player.radius));visitor.root.rotation.y=step.yaw;if(step.moving){player.position.x=step.x;player.position.z=step.z;visitor.root.position.x=step.x;visitor.root.position.z=step.z;visitorSpeed=step.distance/dt}}
  }
  updateCharacterMotion(visitor,visitorSpeed,dt,clock);updateCharacterMotion(guide,guideSpeed,dt,clock+.7);applyAutumnJourneyPose();applyCelestiaIntroPose();applyWishIntroPose(dt);
  if(inWinter&&(['danceOffer','danceWalk','dance','danceEnding'].includes(winterFlow)||(winterFlow==='explore'&&danceFinishedPose))){visitor.root.position.y=0;guide.root.position.y=0;}
  if(inWinter&&winterDancePose){applyDanceArticulation(visitor,winterDancePose.visitor);applyDanceArticulation(guide,winterDancePose.guide);}
  else if(inWinter&&winterFlow==='explore'&&danceFinishedPose){applyDanceArticulation(guide,danceFinishedPose.guide);if(visitorSpeed<.05)applyDanceArticulation(visitor,danceFinishedPose.visitor);}
  if(flow==='tourComplete'&&dialogueOpen){guide.armPivots[1].rotation.x=1.12;guide.armPivots[1].rotation.z=-.25}
  if(started){
    if(inWinter&&['dance','danceEnding'].includes(winterFlow)){
      const orbit=clock*.075,cameraPosition=new THREE.Vector3(danceCenter.x+Math.sin(orbit)*9.2,5.6+Math.sin(orbit*.55)*.48,danceCenter.z+Math.cos(orbit)*9.2);camera.position.lerp(cameraPosition,1-Math.exp(-1.8*dt));camera.lookAt(danceCenter.x,1.1,danceCenter.z);
    }else if(inCelestia&&(celestiaIntro.phase!=='explore'||celestiaCutscene.phase!=='idle')){updateCelestiaCamera(dt,clock)}
    else if(inWish&&wishIntroPhase==='celebration'){const desired=new THREE.Vector3(5.5,8.5,25),target=new THREE.Vector3(0,20,-34);camera.position.lerp(desired,1-Math.exp(-1.5*dt));camera.lookAt(target)}
    else if(inAutumn&&autumnScenic){updateAutumnCamera(dt,clock)}
    else{const distance=5.3,cosPitch=Math.cos(player.pitch),lookAt=new THREE.Vector3(player.position.x,1.35,player.position.z),target=new THREE.Vector3(player.position.x+Math.sin(player.yaw)*distance*cosPitch,1.55+Math.sin(player.pitch)*distance,player.position.z+Math.cos(player.yaw)*distance*cosPitch);if(inAutumn||inCelestia||inWish)camera.position.lerp(target,1-Math.exp(-3.2*dt));else camera.position.copy(target);camera.lookAt(lookAt)}
  }
  if(inWinter||inWish||inAutumn||inCelestia||inObsession){winterHovered=false;wishHovered=false;autumnHovered=false;celestiaHovered=false;obsessionHovered=false;winterOrbNear=false;wishOrbNear=false;autumnOrbNear=false;celestiaOrbNear=false;obsessionOrbNear=false;winterPrompt.hidden=true;wishPrompt.hidden=true;autumnPrompt.hidden=true;celestiaOrbPrompt.hidden=true;obsessionOrbPrompt.hidden=true;}
  else if(started){
    orbRaycaster.setFromCamera(pointerNdc,camera);winterHovered=orbRaycaster.intersectObject(winterOrb.orb,false).length>0;
    wishHovered=orbRaycaster.intersectObject(wishOrb.orb,false).length>0;
    autumnHovered=orbRaycaster.intersectObject(autumnOrb.core,false).length>0;
    celestiaHovered=orbRaycaster.intersectObject(celestiaOrb.core,false).length>0;
    obsessionHovered=orbRaycaster.intersectObject(obsessionOrb.core,false).length>0;
    winterOrbNear=Math.hypot(player.position.x-winterOrb.group.position.x,player.position.z-winterOrb.group.position.z)<3.2;
    wishOrbNear=Math.hypot(player.position.x-wishOrb.group.position.x,player.position.z-wishOrb.group.position.z)<3.2;
    autumnOrbNear=Math.hypot(player.position.x-autumnOrb.group.position.x,player.position.z-autumnOrb.group.position.z)<3.2;
    celestiaOrbNear=Math.hypot(player.position.x-celestiaOrb.group.position.x,player.position.z-celestiaOrb.group.position.z)<3.2;
    obsessionOrbNear=Math.hypot(player.position.x-obsessionOrb.group.position.x,player.position.z-obsessionOrb.group.position.z)<3.2;
    winterPrompt.hidden=!winterOrbNear||dialogueOpen;wishPrompt.hidden=!wishOrbNear||dialogueOpen;autumnPrompt.hidden=!autumnOrbNear||dialogueOpen;celestiaOrbPrompt.hidden=!celestiaOrbNear||dialogueOpen;obsessionOrbPrompt.hidden=!obsessionOrbNear||dialogueOpen;
  }else{winterHovered=false;wishHovered=false;autumnHovered=false;celestiaHovered=false;obsessionHovered=false;winterOrbNear=false;wishOrbNear=false;autumnOrbNear=false;celestiaOrbNear=false;obsessionOrbNear=false;winterPrompt.hidden=true;wishPrompt.hidden=true;autumnPrompt.hidden=true;celestiaOrbPrompt.hidden=true;obsessionOrbPrompt.hidden=true}
  renderer.render(activeScene,camera)
}requestAnimationFrame(animate);

addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight)});
