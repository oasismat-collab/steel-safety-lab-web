// Every actor is a pure function of (T, branch), so the overhead replay re-runs exactly what happened.
import * as THREE from 'three';
import {blob,label,sign} from './assets_ui.js?v=202612012226';
import * as AU from './audio.js?v=202612012226';
const {clamp,lerp,smoothstep}=THREE.MathUtils; const ss=(t,a,b)=>smoothstep(t,a,b);
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const lampMat=(c)=>new THREE.MeshBasicMaterial({color:c});
function setLens(n,on,col){n.traverse(o=>{if(o.isMesh&&(o.material.name==='lens_off'||o.userData.lens)){o.userData.lens=true;o.userData.off??=o.material;o.material=on?(o.userData[col]??=lampMat(col)):o.userData.off;}});}
function swingGesture(f,T,amp=1){f.armR.rotation.x=amp*(2.5+.12*Math.sin(T*5));f.armR.rotation.z=.15;f.foreR.rotation.z=amp*(.35*Math.sin(T*5));f.foreR.rotation.x=amp*.35;}
function coil(variant){const s=variant==='B'?-1:1;return{
  id:'coil'+variant,key:'coil',model:variant==='B'?'coil_b':'coil_a',name:variant==='B'?'Coil Handling Bay, second arrangement':'Coil Handling Bay',sub:variant==='B'?'Same skills, different sightline and starting point':'Main scenario: suspended load at a crossing',
  start:variant==='B'?{x:.35,z:6.3}:{x:0,z:7.6},line:3.0,walk:{x0:-.85,x1:.85,z0:2.2,z1:8.9},hazardSide:-s,
  t0:-6,askAt:2,tProceed:13.4,step:{x:0,z:.9},tFreeze:15.55,tPause:9.5,tPauseEnd:19,tWait:13.6,tWaitEnd:21.5,clipY:2.75,focus:V(-s*2,0,0),back:10,K:8,probe:V(0,2.4,-.5),
  cuePos:[V(s*1.35,2.75,3),V(-s*2.6,.3,1.7),V(-s*5,5.2,-.8),V(.35,2.0,-5.6)],
  occluders:[[-s*2.1-.75,1.45,-s*2.1+.75,2.85],[-s*2.05-.65,3.9,-s*2.05+.65,5.2],[-s*3.75-.55,2.0,-s*3.75+.55,2.8],[-s*3.45-.6,4.1,-s*3.45+.6,5.4]],
  loadPath:[V(-s*20,0,-.8),V(s*10,0,-.8)],loadW:1.9,conflict:V(0,0,-.5),foot:z=>V(0,0,z),
  setup(S){S.cw=S.figure();S.cw.root.position.set(.3,0,-5.6);S.sh=blob(3,2.6,.55);S.root.add(S.sh);
    S.snd.crane=AU.emitter('crane');
    const g=sign(['Crossing signal','Status: ______','Reported: ______'],.5,.36,{head:'NOTICE',headBg:'#1f5f96',font:60});g.position.set(s*1.35,1.55,2.96);S.root.add(g);
    const k=sign(['Sightline zone','Do not stage','materials here'],.8,.55,{head:'KEEP CLEAR',font:64});k.position.set(-s*3.75,1.35,2.86);S.root.add(k);
    const o=sign(['ROLL SHOP'],1.4,.36,{font:88,bg:'#2c7a4b',fg:'#fff'});o.position.set(0,2.75,-9.3);S.root.add(o);},
  loadX(T,b){const x0=20,v=1.15;if(b==='pause'){const t0=9.5;if(T>t0){const d=3.2,u=Math.min(T-t0,d);return -s*(x0-v*t0-v*(u-u*u/(2*d)));}}return -s*(x0-v*T);},
  pose(S,T,b){const N=S.N,X=this.loadX(T,b);const moving=!(b==='pause'&&T>12.7);const sw=moving?Math.sin(T*1.7)*.035:Math.sin(T*1.7)*.05*Math.exp(-(T-12.7)*.4);
    N.bridge.position.x=X;N.trolley.position.x=X;N.load.position.set(X+sw*2,2.05,-.8);N.load.rotation.z=sw;N.ropes.position.set(X+sw*1.4,4.75,-.8);N.ropes.scale.y=4.2;N.ropes.rotation.z=sw*.35;
    N.beacon.position.x=X+1.5;S.sh.position.set(X,.014,-.8);const on=(T*2.2)%1<.5&&moving;N.beacon.traverse(o=>{if(o.isMesh){o.userData.off??=o.material;o.userData.on??=lampMat(0xffa21a);o.material=on?o.userData.on:o.userData.off;}});
    S.snd.crane.pos(V(X,6,-.8));S.snd.crane.gain(S.live?(moving?.5:.1):0);
    const f=S.cw,stop=b==='pause'&&T>11;const look=Math.sin(T*.8)>.15;f.root.rotation.y=Math.PI+(stop?-s*.35:0);
    f.head.rotation.y=stop?-s*-.2:look?s*-.9:0;if(stop){f.armR.rotation.set(1.5,0,.1);f.foreR.rotation.set(1.4,0,0);}else if(T>2.5)swingGesture(f,T);else{f.armR.rotation.set(.1,0,.05);f.foreR.rotation.set(.2,0,0);}
    f.root.position.y=0;},
}}
const rolling={id:'rolling',key:'rolling',model:'rolling',name:'Rolling Line',sub:'Still machinery and an incomplete handoff',
  start:{x:0,z:7},line:1.62,walk:{x0:-.8,x1:.8,z0:.9,z1:8},hazardSide:1,t0:-6,askAt:2,tProceed:12.2,step:{x:-.3,z:.7},tFreeze:15.0,tPause:9.5,tPauseEnd:18.5,tWait:14,tWaitEnd:18.5,clipY:4.7,focus:V(0,0,-.8),back:8.5,K:6,probe:V(0,2,3),
  cuePos:[V(3,2.0,3.05),V(.35,1.6,.35),V(1.5,2.75,.75),V(-1.55,1.65,.36)],occluders:[],loadPath:null,conflict:V(0,0,-1.1),conflictR:1.5,foot:z=>V(.1,0,z),
  setup(S){const b=sign(['Jam at stand 2-3. Cleared?','Left side done','Line status:','Confirmed by:','Time:'],1.3,.95,{head:'SHIFT HANDOFF',headBg:'#27455c',font:56});b.position.set(3.0,1.55,3.08);S.root.add(b);
    S.board=b;b.position.x=3.0;S.cw=S.figure();S.cw.root.position.set(-4.4,0,3.9);S.cw.root.rotation.y=1.9;S.snd.hum=AU.emitter('hum');S.snd.hum.pos(V(0,1.2,-5));S.snd.st=AU.emitter('steam');S.snd.st.pos(V(-1.5,1,.2));
    const p=sign(['No entry unless','confirmed safe'],.5,.34,{head:'CAUTION',headBg:'#c98a00',font:60});p.position.set(-2.1,1.6,.25);S.root.add(p);},
  roll(T){ // creep, then jog
    let a=.05*ss(T,5.5,6.1)+.08*ss(T,9.2,9.7);if(T>13.4){const u=T-13.4;a+=u<1?2.1*u*u:2.1+4.2*(u-1);const e=17-13.4;if(u>e)a=.13+2.1+4.2*(e-1);}return a;},
  pose(S,T,b){const N=S.N,a=this.roll(T);for(let i=0;i<3;i++){N['rt'+i].rotation.z=-a;N['rb'+i].rotation.z=a;}
    N.strip.position.x=Math.min(a*.3,1.1)*.8+(T>13.4&&T<17?Math.sin(T*47)*.012:0);N.strip.position.y=1.05+(T>13.4&&T<17?Math.sin(T*61)*.008:0);
    N.gate.rotation.y=b==='pause'?lerp(-1.4,0,ss(T,13,15)):-1.4; N.needle.rotation.z=-.6+.12*Math.sin(T*2.3)+.1*Math.sin(T*7.1)-.7*ss(T,12.9,13.6);
    S.snd.hum.gain(S.live?.25+.6*ss(T,12.9,14)*(T<17?1:.2):0);S.snd.st.gain(S.live?.03+.05*Math.max(0,Math.sin(T*2)):0);
    const f=S.cw;f.armR.rotation.set(1.9,0,.2);f.foreR.rotation.set(1.6,0,0);f.head.rotation.set(0,.25+.1*Math.sin(T*.7),0);}};
const dispatch={id:'dispatch',key:'dispatch',model:'dispatch',name:'Dispatch Aisle',sub:'Extra scenario: vehicles and pedestrians',
  start:{x:.1,z:7.6},line:1.2,walk:{x0:-.8,x1:.8,z0:.4,z1:8.6},hazardSide:-1,t0:-6,askAt:2,tProceed:11.1,step:{x:0,z:.75},tFreeze:13.0,tPause:8.8,tPauseEnd:18,tWait:11.6,tWaitEnd:20,clipY:3.4,focus:V(-1,0,0),back:9.5,K:8,probe:V(2,2.4,0),
  cuePos:[V(1,1.5,2.4),V(1.6,3.1,-3.8),V(-.9,.3,-1.2),V(5,3.4,-6)],occluders:[[-1.85,1.2,-1.65,9.4],[-12.5,3.6,-3.2,4.9]],loadPath:[V(-19,0,-1.2),V(14,0,-1.2)],loadW:1.6,conflict:V(0,0,-.6),foot:z=>V(0,0,z),
  setup(S){S.N.mirror.rotation.x=.55;S.N.gate.rotation.y=0;S.sh=blob(4.6,2.2,.6);S.root.add(S.sh);const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,4,64,64,64);g.addColorStop(0,'rgba(120,190,255,1)');g.addColorStop(.35,'rgba(40,100,255,.75)');g.addColorStop(1,'rgba(20,60,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);
    S.spot=new THREE.Mesh(new THREE.PlaneGeometry(1.3,1.0),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,toneMapped:false}));S.spot.rotation.x=-Math.PI/2;S.spot.position.y=.02;S.spot.renderOrder=3;S.root.add(S.spot);
    S.cw=S.figure();S.cw.root.position.set(3.4,0,-5.1);S.snd.truck=AU.emitter('truck');S.snd.eng=AU.emitter('engine');S.snd.eng.pos(V(4,1.5,-6.6));
    const d=sign(['DISPATCH OFFICE'],1.4,.34,{font:84,bg:'#2c7a4b',fg:'#fff'});d.position.set(0,2.6,-10.8);S.root.add(d);const g2=sign(['Keep gate','closed'],.42,.3,{head:'STOP',font:64});g2.position.set(1.0,.9,1.46);S.root.add(g2);},
  tx(T,b){if(b==='pause'&&T>8.6){const x=-18+2*(8.6-5);const u=Math.min(T-8.6,2.4);return x+2*(u-u*u/4.8);}return -18+2*Math.max(0,T-5)*1;},
  pose(S,T,b){const X=this.tx(T,b),mv=T>5&&!(b==='pause'&&T>11);S.N.truck.position.set(X,mv?Math.sin(T*22)*.004:0,-1.2);S.sh.position.set(X+.3,.014,-1.2);S.spot.position.x=X+2.8+3.4;
    S.snd.truck.pos(V(X,1,-1.2));S.snd.truck.gain(S.live?(mv?.3:.12):0);S.snd.eng.gain(S.live?.75:0);
    const f=S.cw;f.root.rotation.y=.3;f.armR.rotation.set(.9,0,0);f.foreR.rotation.set(1.1,0,0);f.head.rotation.x=.35;f.head.rotation.y=.1*Math.sin(T);}};
// additive particle burst that can be evaluated at any time (and so frozen)
function burst(n,seed){let r=seed;const R=()=>(r=(r*16807)%2147483647)/2147483647;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));const v=[];for(let i=0;i<n;i++){const a=R()*6.283,e=.35+R()*1.1,sp=3.6+R()*6.2;v.push([Math.cos(a)*Math.cos(e)*sp,Math.sin(e)*sp*1.15,Math.sin(a)*Math.cos(e)*sp+1.2,R()*.25]);}
  const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d'),q=x.createRadialGradient(16,16,0,16,16,16);q.addColorStop(0,'#fff6d8');q.addColorStop(.3,'#ffb340');q.addColorStop(1,'rgba(255,80,0,0)');x.fillStyle=q;x.fillRect(0,0,32,32);
  const p=new THREE.Points(g,new THREE.PointsMaterial({size:.2,map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,color:new THREE.Color(1.6,.62,.16)}));p.frustumCulled=false;
  p.userData.set=(t,o)=>{const P=g.attributes.position.array;for(let i=0;i<n;i++){const u=t-v[i][3];let y=u<0?-50:o.y+v[i][1]*u-4.9*u*u;let k=u;if(y<.03&&u>0)y=u<0?-50:.03;P[i*3]=o.x+v[i][0]*k*.8;P[i*3+1]=y;P[i*3+2]=o.z+v[i][2]*k*.8;}g.attributes.position.needsUpdate=true;p.visible=t>0&&t<2.4;};return p;}
const ladle={id:'ladle',key:'ladle',model:'ladle',name:'Ladle Bay',sub:'Extra scenario: molten metal and wet material',
  start:{x:0,z:7.6},line:2.5,walk:{x0:-.8,x1:.8,z0:1.7,z1:8.4},hazardSide:-1,t0:-6,askAt:2,tProceed:13,step:{x:-.3,z:.9},tFreeze:15.75,tPause:9.5,tPauseEnd:18.5,tWait:14,tWaitEnd:18,envI:3.2,clipY:3.4,focus:V(-1.2,0,-2.2),back:10,K:8,probe:V(0,2.2,1),
  cuePos:[V(-.4,1.2,2.4),V(-1.6,6.6,-3.1),V(-2.2,2.4,-3.2),V(1.5,3,2.1)],occluders:[],loadPath:null,conflict:V(-1.4,0,-1.8),conflictR:1.2,zone:{c:V(-2.4,0,-6.2),r:7.4},foot:z=>V(-.3,0,z),
  setup(S){S.sp=burst(1100,77);S.root.add(S.sp);S.glow=new THREE.PointLight(0xff7a2a,0);S.dr=[];const gm=new THREE.SphereGeometry(.022,6,6),mm=new THREE.MeshBasicMaterial({color:0xbfd4dc});for(let i=0;i<10;i++){const d=new THREE.Mesh(gm,mm);S.root.add(d);S.dr.push(d);}
    const lm=new THREE.LineBasicMaterial({color:0x15181a});const lg=new THREE.BufferGeometry().setFromPoints([V(-.8,0,0),V(0,9,0),V(.8,0,0)]);S.ln=new THREE.Line(lg,lm);S.root.add(S.ln);
    S.cw=S.figure();S.cw.root.position.set(7.4,0,-1.6);S.sh=blob(2.6,2.4,.5);S.root.add(S.sh);S.snd.roar=AU.emitter('roar');S.snd.roar.pos(V(-2.4,3,-6));S.snd.drip=AU.emitter('steam');S.snd.drip.pos(V(-2,2,-3));
    const p=sign(['Barrier control','Opened by: ____','Reason: ____'],.48,.36,{head:'RESTRICTED',font:54});p.position.set(1.5,1.35,2.09);S.root.add(p);const o=sign(['CONTROL BOOTH'],1.1,.28,{font:80,bg:'#2c7a4b',fg:'#fff'});o.position.set(6.4,2.2,-.42);S.root.add(o);},
  pose(S,T,b){const N=S.N;let y=1.7+2.7*ss(T,4,12.2),tip=-1.05*ss(T,13,14.9);if(b==='pause'){const yp=1.7+2.7*ss(9.5,4,12.2);if(T>9.5){y=lerp(yp,1.7,ss(T,12,17.5));tip=0;}}
    if(T>15.6&&b!=='pause')tip=-1.05;N.bin.position.y=y;N.bin.rotation.x=tip;const z=N.bin.position.z;S.ln.position.set(N.bin.position.x,y+.6,z+.7);S.ln.scale.y=(9.6-y)/9;S.sh.position.set(N.bin.position.x,.014,z+.7);S.sh.material.opacity=.5*(1-(y-1.7)/5);
    N.ladle.rotation.z=.03*Math.sin(T*.6)*0;const t=b==='pause'?-1:T-14.85;S.sp.userData.set(t,V(-2.4,3.6,-6.0));
    S.dr.forEach((d,i)=>{const k=i/10;if(i<5){const u=(T*.9+k*2)%1;d.position.set(-1.7+.06*Math.sin(i*9),6.9-6.9*u*u,-3.1);}else{const u=(T*1.3+k*2)%1;d.position.set(N.bin.position.x-.6+k*1.3,y-.1-Math.max(.1,y)*u*u,z+1.4);d.visible=y>1.9&&tip>-.3;}});
    S.snd.roar.gain(S.live?.35+(t>0?.9*Math.exp(-t):0):0);S.snd.drip.gain(S.live?.02:0);
    const f=S.cw;f.root.rotation.y=Math.PI*.6;const st=b==='pause'&&T>10;f.armR.rotation.set(st?1.6:.2,0,.1);f.foreR.rotation.set(st?1.3:.3,0,0);}};
export const SCENARIOS=[coil('A'),rolling,dispatch,ladle,coil('B')];
