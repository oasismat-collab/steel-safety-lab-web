import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const TL=new THREE.TextureLoader(), GL=new GLTFLoader(), tcache=new Map();
let MATS,LM,renderer;
const retry=async(f,what,n=5)=>{let e;for(let i=0;i<n;i++){try{return await f();}catch(x){e=x;await new Promise(r=>setTimeout(r,250*2**i));}}throw new Error(`Could not load ${what}`);};
const getJSON=u=>retry(async()=>{const r=await fetch(u);if(!r.ok)throw r.status;return r.json();},u);
export async function init(r){renderer=r;[MATS,LM]=await Promise.all([getJSON('src/materials.json'),getJSON('models/lightmaps.json')]);}
async function tex(url,srgb,ch=0){ if(tcache.has(url))return tcache.get(url);
  const p=retry(()=>TL.loadAsync(url),url).then(t=>{t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.channel=ch;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t});
  tcache.set(url,p);p.catch(()=>tcache.delete(url));return p;}
const HAS={n:new Set(['concrete','coiledge','clad','block','hrcoil']),r:new Set(['concrete','paint','steel','rust','hrcoil'])};
async function material(name,lm){
  const d=MATS[name]||{color:'#888',tex:'',metal:0,rough:.7};
  if(d.emit){const m=new THREE.MeshBasicMaterial({color:name==='molten'?new THREE.Color(1.15,1.0,.8):name==='hot'?new THREE.Color(1.2,.95,.8):new THREE.Color(d.color).multiplyScalar(name==='lamp'?3.2:.75)});if(name==='hot'||name==='molten')m.toneMapped=false;if(d.tex)m.map=await tex(`tex/${d.tex}.jpg`,true);m.name=name;return m;}
  const m=new THREE.MeshStandardMaterial({color:d.color,metalness:d.metal,roughness:d.rough});m.name=name;
  if(d.tex){m.map=await tex(`tex/${d.tex}.jpg`,true);if(HAS.n.has(d.tex))m.normalMap=await tex(`tex/${d.tex}_n.jpg`,false);if(HAS.r.has(d.tex)){m.roughnessMap=await tex(`tex/${d.tex}_r.jpg`,false);m.roughness=1;}}
  if(d.alpha){m.transparent=true;m.opacity=d.alpha;m.depthWrite=false;if(name!=='water')m.side=THREE.DoubleSide;}
  if(lm){m.lightMap=lm.t;m.lightMapIntensity=Math.PI*lm.s;
    // baked irradiance replaces image-based diffuse; keep image-based specular only
    m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_maps>',THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );',''));};
    m.customProgramCacheKey=()=>'lm';}
  return m;}
export async function load(name,{lightmap=true}={}){
  const g=(await retry(()=>GL.loadAsync(`models/${name}.glb`),`models/${name}.glb`)).scene; g.updateMatrixWorld(true);
  const lms={}; if(lightmap&&LM[name+'_floor'])for(const k of['floor','static'])lms[k]={t:await tex(`models/${name}_${k}.jpg`,true,1),s:LM[`${name}_${k}`]};
  const mats={},jobs=[],statics=[];
  g.traverse(o=>{if(!o.isMesh)return;let n=o;while(n.parent&&n.parent!==g)n=n.parent;const root=n.name;
    const k=root==='static'?'static':(root==='floor'||root==='marks')?'floor':null, key=o.material.name+'|'+(k||'');
    if(k){statics.push(o);o.matrixAutoUpdate=false;}
    jobs.push((mats[key]??=material(o.material.name,k&&lms[k])).then(m=>{o.material=m;if(root==='marks'){o.renderOrder=1;}}));});
  await Promise.all(jobs);
  const N={};g.traverse(o=>{if(o.name&&!N[o.name]){N[o.name]=o;o.userData.home=o.position.clone();}});
  for(const k in mats)mats[k]=await mats[k];const ms=Object.values(mats);
  return {root:g,N,mats:ms,staticMats:Object.entries(mats).filter(([k])=>!k.endsWith('|')),statics};}
export async function bakeEnv(scene,asset,pos,dynI=1){ // capture the lit room as image-based lighting
  const rt=new THREE.WebGLCubeRenderTarget(128,{type:THREE.HalfFloatType});const cc=new THREE.CubeCamera(.1,100,rt);cc.position.copy(pos);scene.add(cc);
  const pm=new THREE.PMREMGenerator(renderer),xr=renderer.xr.enabled;renderer.xr.enabled=false;const tm=renderer.toneMapping;renderer.toneMapping=THREE.NoToneMapping;
  let env=null;for(let i=0;i<2;i++){cc.update(renderer,scene);const e=pm.fromCubemap(rt.texture).texture;
    for(const m of asset.mats)if(m.isMeshStandardMaterial){m.envMap=e;m.envMapIntensity=m.lightMap?1.2:dynI;m.needsUpdate=true;}env?.dispose?.();env=e;}
  renderer.toneMapping=tm;renderer.xr.enabled=xr;scene.remove(cc);pm.dispose();rt.dispose();return env;}
export function setEnv(asset,env){for(const m of asset.mats)if(m.isMeshStandardMaterial){m.envMap=env;m.envMapIntensity=1.6;m.needsUpdate=true;}}
let blobT;export function blob(w,d,a=.5){ if(!blobT){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,10,64,64,64);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(.55,'rgba(0,0,0,.6)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);blobT=new THREE.CanvasTexture(c);}
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({map:blobT,transparent:true,opacity:a,depthWrite:false,color:0}));m.rotation.x=-Math.PI/2;m.position.y=.012;m.renderOrder=2;return m;}
export function disposeAsset(a){a.root.traverse(o=>{if(o.isMesh)o.geometry.dispose()});a.mats.forEach(m=>m.dispose());for(const[,p]of[])p;}
