import * as THREE from 'three';
import { CharacterModel } from '../rendering/CharacterModel.js';
export const FALSE_MAYA_STAGE = { id:'false-maya',title:'False Maya',objective:'Inspect the figure inside the observation glass',x:0,y:-3,z:-268 };
export const FALSE_MAYA_ITEM = { id:'false-maya',type:'false-maya',label:'Verify Maya’s biometric signature',x:0,y:-3,z:-266 };
export const FALSE_MAYA_BEATS = [
  {duration:6,speaker:'MAYA / PROJECTION',text:'You found me, Arin. Come closer. There is no one left above us.',identity:'maya'},
  {duration:5,speaker:'VALE / BIOMETRIC CHECK',text:'No pulse. No heat. This is a synthetic projection wearing Maya’s face.',identity:'scan'},
  {duration:6,speaker:'PROJECTION / VALE',text:'Maya died before you arrived. You remember saving people because we gave you those memories.',identity:'vale'},
  {duration:7,speaker:'MAYA / LIVE INTERRUPTION',text:'Vale, that is not me. It is using your expectations. Kade is between you and the relay. Do not let it choose your next memory.',identity:'live'},
];
export function recordRevelation(flags) {
  if(flags['false-maya-complete']) return false;
  flags['false-maya-complete']=true; flags['maya-live-interruption']=true; flags['boss-unlocked']=true; return true;
}
export function buildFalseMaya(level) {
  level.bounds.minZ=-279; level.walkSurfaces.push({id:'projection-room',minX:-12,maxX:12,minZ:-279,maxZ:-259,y:-3,layer:'lower'});
  level.box(0,-3.3,-269,24,.6,20,level.dark);
  for(const x of [-12.5,12.5]) level.box(x,-.5,-269,1,5,20,level.concrete,true);
  const glass=new THREE.MeshStandardMaterial({color:'#6bbcc5',transparent:true,opacity:.2,metalness:.4,roughness:.15}); level.materials.push(glass);
  level.box(0,-1.3,-269,7,3.4,.12,glass,true);
  level.projection=new CharacterModel(); level.projection.group.position.set(0,-3,-271); level.group.add(level.projection.group); level.projection.setWeapon('melee');
  for(const mat of level.projection.materials){mat.transparent=true;mat.opacity=.48;mat.emissive=new THREE.Color('#28a9c8');mat.emissiveIntensity=.6;}
  level.projectionLabel=level.label('SYNTHETIC IMAGE / NO BIOMETRICS',0,.5,-268.8,8,.45,'#76d4df');
  level.mapAreas.push({id:'projection',name:'OBSERVATION GLASS',x:0,y:-3,z:-268,radius:14});
}
export function drawFalseMaya(level,camera,beat,progress,settings){
  camera.position.set(2,-1.2,-264); camera.lookAt(0,-1.4,-271);
  const vale=beat.identity==='vale'; level.projection.group.scale.set(vale?1.08:1,1,1);
  for(const mat of level.projection.materials){mat.color.set(vale?'#ce8d63':'#5aafc3');mat.opacity=beat.identity==='live'?.15:.48;}
  level.projection.group.rotation.y=settings.reducedMotion?0:Math.sin(progress*3)*.04;
}
