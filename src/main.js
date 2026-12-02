import * as THREE from 'three';
import * as AS from './assets.js?v=202612012226';import * as AU from './audio.js?v=202612012226';import * as LOG from './log.js?v=202612012226';
import {Panel,label} from './ui.js?v=202612012226';import {SCENARIOS} from './scenarios.js?v=202612012226';import {makeHands} from './hands.js?v=202612012226';import {makeHaze} from './haze.js?v=202612012226';
const Q=new URLSearchParams(location.search),$=id=>document.getElementById(id);
const V=(x,y,z)=>new THREE.Vector3(x,y,z),UP=V(0,1,0);
const R=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:Q.has('shot')});
R.setPixelRatio(Math.min(devicePixelRatio,2));R.setSize(innerWidth,innerHeight);R.toneMapping=THREE.AgXToneMapping;R.toneMappingExposure=1.25;R.xr.enabled=true;R.xr.setReferenceSpaceType('local-floor');R.localClippingEnabled=true;document.body.prepend(R.domElement);
const scene=new THREE.Scene(),BG=new THREE.Color(0x1b1916);scene.background=BG;const FOG=.019;scene.fog=new THREE.FogExp2(0x2b2620,FOG);const HAZE=makeHaze(scene);
const cam=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.06,140),rig=new THREE.Group();rig.add(cam);scene.add(rig);cam.position.set(0,1.65,0);
const LINES=await fetch('src/lines.json').then(r=>r.json());await AS.init(R);
const WORKER=await AS.load('worker',{lightmap:false}),PROPS=await AS.load('props',{lightmap:false});
// ---- fade / tint ----
const veil=new THREE.Mesh(new THREE.SphereGeometry(.4,16,12),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:1,side:THREE.BackSide,depthTest:false,depthWrite:false,fog:false,toneMapped:false}));veil.renderOrder=45;cam.add(veil);
let fadeTo=0,fadeV=1,tint=0,tintTo=0;const fade=async(v)=>{fadeTo=v;await until(()=>Math.abs(fadeV-v)<.02);};
// ---- waiters ----
const waiters=[];let clock=0;const until=f=>new Promise((res,rej)=>waiters.push({f,res,rej,run:runId}));const sleep=s=>{const e=clock+s;return until(()=>clock>=e);};
let runId=0;class Cancel extends Error{}
// ---- UI ----
const panel=new Panel(1.15),side=new Panel(.8),cap=new Panel(.95);for(const p of[panel,side,cap])rig.add(p.mesh);
function headLocal(){const p=cam.position.clone(),f=V(0,0,-1).applyQuaternion(cam.quaternion);return{p,yaw:Math.atan2(-f.x,-f.z)};}
const flat=()=>!R.xr.isPresenting;
function layoutFlat(){if(!flat())return;const d=1.5,hh=Math.tan(THREE.MathUtils.degToRad(cam.fov/2))*d,hw=hh*cam.aspect;for(const p of[panel,side,cap]){if(!p.mesh.visible)continue;const a=p.anchor||'center',ar=p.h/1200;
  const maxW=a==='center'?Math.min(1.5,hw*1.84):Math.min(1.05,hw*1.84),maxH=a==='center'?hh*1.8:hh*.95;const w=Math.min(maxW,maxH/ar),h=w*ar;p.mesh.scale.set(w,h,1);
  const ex=hw-w/2-.05,x=a==='left'?-ex:a==='right'?ex:0,y=a==='center'?0:-(hh-h/2-.13);
  p.mesh.position.set(x,y,-d).applyQuaternion(cam.quaternion).add(cam.position);p.mesh.quaternion.copy(cam.quaternion);}}
function put(p,{dist=1.5,yaw=0,dy=-.08,pitch=0,base,aim,anchor='center'}={}){p.anchor=anchor;if(flat()){cam.rotation.set(pitchDesk,yawDesk,0,'YXZ');layoutFlat();return;}dist*=NEAR;dy*=NEAR;const h=headLocal(),y=(base??h.yaw)+yaw;if(aim!=null){const c=Math.cos(aim)*dist;p.mesh.position.set(h.p.x-Math.sin(y)*c,h.p.y+Math.sin(aim)*dist,h.p.z-Math.cos(y)*c);p.mesh.rotation.set(aim,y,0,'YXZ');return;}p.mesh.position.set(h.p.x-Math.sin(y)*dist,h.p.y+dy,h.p.z-Math.cos(y)*dist);p.mesh.rotation.set(pitch,y,0,'YXZ');}
const NEAR=.4;function reachable(on){for(const p of[panel,side,cap]){p.w0??=p.w;p.w=p.w0*(on?NEAR:1);p.mesh.material.depthTest=on&&p!==cap;p.mesh.material.needsUpdate=true;}}
let resolver=null;function ask(p,spec,pos){p.show(spec);put(p,pos);return new Promise((res,rej)=>{resolver={p,res,rej,run:runId};});}
function click(id){AU.blip();if(resolver){const r=resolver;resolver=null;r.res(id);}}
// ---- figures ----
function figure(opts={}){const r=WORKER.root.clone(true);const g=n=>r.getObjectByName(n);const f={root:new THREE.Group(),body:g('body'),head:g('head'),armL:g('armL'),armR:g('armR'),foreL:g('foreL'),foreR:g('foreR')};f.root.add(r);
  if(opts.ghost){const m=new THREE.MeshBasicMaterial({color:0x32c7e8,transparent:true,opacity:.8});r.traverse(o=>{if(o.isMesh)o.material=m;});}else f.root.add(AS.blob(.9,.9,.5));return f;}
// ---- scene state ----
let S=null;
let enterId=0;
async function enter(def){const my=++enterId;
  const A=await AS.load(def.model);if(my!==enterId){AS.disposeAsset(A);throw new Cancel();}if(S){Object.values(S.snd).forEach(e=>e.stop());scene.remove(S.root);AS.disposeAsset(S.A);S=null;}const root=new THREE.Group();root.add(A.root);scene.add(root);
  S={def,A,N:A.N,root,snd:{},T:0,branch:'observe',speed:1,live:true,figure:()=>{const f=figure();root.add(f.root);return f;}};
  def.setup(S);S.T=def.t0;def.pose(S,def.t0,'observe');const env=await AS.bakeEnv(scene,A,def.probe,def.envI||2.3);HANDS.enter(S);await HAZE.enter(def.model,root,def.haze||1);AS.setEnv(WORKER,env);AS.setEnv(PROPS,env);
  await R.compileAsync(scene,cam).catch(()=>{});
}
// ---- placement ----
let seated=false,yawDesk=0,pitchDesk=0;
function place(x,z,yaw=0,y=0){const h=headLocal(),k=rig.scale.x;rig.rotation.y=R.xr.isPresenting?yaw-h.yaw:yaw;if(!R.xr.isPresenting){yawDesk=0;pitchDesk=0;cam.rotation.set(0,0,0);cam.position.set(0,1.65,0);}
  const o=V(cam.position.x,0,cam.position.z).multiplyScalar(k).applyAxisAngle(UP,rig.rotation.y);rig.position.set(x-o.x,y+(seated&&k===1?.42:0),z-o.z);rig.updateMatrixWorld(true);}
const headW=V(),dirW=V();function headWorld(){cam.getWorldPosition(headW);cam.getWorldDirection(dirW);return headW;}
// ---- clipping for cutaway ----
function cutaway(y,xr){if(!S)return;const ps=y==null?null:[new THREE.Plane(V(0,-1,0),y)];if(ps&&xr){ps.push(new THREE.Plane(V(1,0,0),-(S.def.focus.x-xr)),new THREE.Plane(V(-1,0,0),S.def.focus.x+xr));}
  for(const[k,m]of S.A.staticMats){if(m.name==='concrete'||k.endsWith('|floor')||k.startsWith('mark_')){m.clippingPlanes=ps&&xr?ps.slice(1):null;}else m.clippingPlanes=ps;m.needsUpdate=true;}}
// ---- menu ----
let mode='flat';
async function menu(){const id=++runId;try{await menuBody(id);}catch(e){if(!(e instanceof Cancel))failed(e,SCENARIOS[0]);}}
async function menuBody(id){for(const p of[panel,side,cap])p.hide();clearReplay();
  if(!S||S.def!==SCENARIOS[0]){await fade(1);rig.scale.setScalar(1);await enter(SCENARIOS[0]);}
  cutaway(null);S.T=0;S.branch='observe';S.speed=0;S.live=true;tintTo=0;scene.fog.density=mode==='ar'?0:FOG;rig.scale.setScalar(1);
  if(mode==='ar'){S.root.visible=false;scene.background=null;}else{S.root.visible=true;scene.background=BG;}
  place(0,7.6,0);AU.ambience(.25);await fade(0);
  const c=await ask(panel,{kicker:`Session ${LOG.session}`,title:mode==='ar'?'Tabletop replay':'Steel Safety Scenario Lab',body:mode==='ar'?'Pick a scenario to see the overhead replay as a model in your room.':'Pick a scenario.',list:true,small:true,
    buttons:[...SCENARIOS.map(s=>({id:s.id,label:s.name,sub:s.sub})),...(mode==='ar'?[]:[{id:'seat',label:seated?'Seated height: on':'Seated height: off'},...(mode==='flat'?[{id:'csv',label:`Download study log (${LOG.count()} rows)`}]:[])])]},{dist:1.55,dy:.02});
  if(id!==runId)return;if(c==='seat'){seated=!seated;return menu();}if(c==='csv'){LOG.download();return menu();}
  const def=SCENARIOS.find(s=>s.id===c);if(!def)return menu();(mode==='ar'?tabletop(def):play(def)).catch(e=>failed(e,def));
}
async function failed(e,def){if(e instanceof Cancel)return;console.error(e);const id=++runId;clearReplay();for(const p of[side,cap])p.hide();rig.scale.setScalar(1);tintTo=0;fadeTo=0;
  const c=await ask(panel,{title:'This scenario did not load',body:'Check the connection, then try again.\n\n'+(e.message||e),buttons:[{id:'retry',label:'Try again',primary:true},{id:'menu',label:'Menu'}]},{dist:1.5});if(id!==runId)return;
  panel.hide();if(c==='retry')(mode==='ar'?tabletop(def):play(def)).catch(x=>failed(x,def));else menu();}
function leave(){if(!S||(flat()&&$('gate').style.display!=='none'))return;resolver=null;pending=null;enterId++;AU.hush();tintTo=0;for(const p of[panel,side,cap])p.hide();menu();}
// ---- decision inputs ----
let pending=null;const decide=v=>{if(pending){const p=pending;pending=null;p(v);}};
// ---- scenario ----
async function play(def){const id=++runId,L=LINES[def.key],alive=()=>{if(id!==runId)throw new Cancel();};
  panel.hide();await fade(1);alive();await enter(def);alive();scene.fog.density=FOG;rig.scale.setScalar(1);cutaway(null);S.speed=0;
  place(def.start.x,def.start.z,0);await sleep(.3);await fade(0);AU.ambience(.5);
  AU.say(def.key+'_brief');
  const b=await ask(panel,{kicker:L.place,title:L.title,body:L.brief+'\n\nWalk over the red line to go. '+(mode==='vr'?'To call, lift the radio from your chest to your mouth, or press A or X.':'Press R, or use the prompt, to call on the radio.')+'',buttons:[{id:'go',label:'Start',primary:true},{id:'menu',label:'Menu'}]},{dist:1.6});alive();panel.hide();AU.hush();if(b==='menu')return menu();
  // observe
  S.T=def.t0;S.branch='observe';S.speed=1;S.gaze=def.cuePos.map(()=>({t:0,first:null}));const t0=clock;let via='prompt';
  const choice=await new Promise(res=>{pending=res;
    (async()=>{await until(()=>S.T>=def.askAt||!pending);if(!pending||id!==runId)return;ask(side,{title:L.ask,buttons:[{id:'proceed',label:L.go},{id:'pause',label:L.hold}]},{dist:1.35,yaw:def.hazardSide*.5,dy:-.3,pitch:-.2,base:worldYaw(0),anchor:def.hazardSide>0?'left':'right'}).then(c=>decide({c,via:'prompt'}),()=>{});})();
    (async()=>{await until(()=>!pending||S.T>=def.tWait);if(pending)decide({c:'wait',via:'timeout'});})();
    (async()=>{await until(()=>!pending||headWorld().z<def.line-.2);if(pending)decide({c:'proceed',via:'walked'});})();
  });alive();resolver=null;side.hide();via=choice.via;const ch=choice.c,dt=+(clock-t0).toFixed(1),gaze=S.gaze;
  S.branch=ch;
  if(ch==='proceed'){await fade(1);place(def.step.x,def.step.z+(0),0);S.T=Math.max(S.T<def.tFreeze-1?def.tProceed:def.tProceed,def.tProceed);await fade(0);await until(()=>S.T>=def.tFreeze);alive();S.speed=0;S.T=def.tFreeze;S.live=false;AU.thump();AU.ambience(.04,.2);tintTo=.34;await sleep(1.8);}
  else if(ch==='pause'){if(S.T<def.tPause){fadeTo=.85;await sleep(.35);S.T=def.tPause;fadeTo=0;}
    for(let i=0;i<L.radio.length;i++){const[w,t]=L.radio[i];cap.show({kicker:w==='you'?'You, on the radio':'Radio reply',body:t,accent:w==='you'?'#32c7e8':'#f2b61c',small:true});put(cap,{dist:1.5,dy:-.42,pitch:-.25,anchor:'bottom'});const d=await AU.say(`${def.key}_radio${i}`);await sleep(Math.max(d||0,2+t.split(" ").length*.33)+.4);alive();}
    cap.hide();if(def.key==='dispatch')AU.horn();await until(()=>S.T>=def.tPauseEnd);alive();S.speed=.0;S.live=false;}
  else{await until(()=>S.T>=def.tWaitEnd);alive();S.speed=0;S.live=false;}
  AU.say(`${def.key}_${ch}`);
  await ask(panel,{title:{proceed:'Stopped before contact',pause:'You interrupted it',wait:'You waited'}[ch],body:L[ch],accent:{proceed:'#e0452f',pause:'#39b36b',wait:'#f2b61c'}[ch],buttons:[{id:'n',label:'Continue',primary:true}]},{dist:1.6});alive();AU.hush();
  // reflect before the reveal
  const q=await ask(panel,{kicker:'Before the replay',title:'Which sign did you notice first?',list:true,small:true,buttons:[...L.cues.map((c,i)=>({id:String(i),label:c[0]})),{id:'none',label:'I did not notice a sign'}]},{dist:1.6});alive();
  await ask(panel,{kicker:'Before the replay',title:'Say it out loud',body:'Tell your facilitator what could have happened next, and what you would do now.',buttons:[{id:'n',label:'See it from above',primary:true}]},{dist:1.6});alive();panel.hide();
  LOG.add({scenario:def.id,choice:ch,via,objects_handled:[...HANDS.stats.objects].join(' '),surfaces_touched:HANDS.stats.touches,decision_s:dt,first_sign:q==='none'?'none':L.cues[+q][0],...Object.fromEntries(gaze.flatMap((g,i)=>[[`sign${i+1}_facing_s`,+g.t.toFixed(1)],[`sign${i+1}_first_s`,g.first==null?'':+g.first.toFixed(1)]]))});
  await replay(def,ch,alive);
  panel.hide();side.hide();
  const n=await ask(panel,{kicker:'Wrap up',title:'What made it possible',body:L.wrong+'\n\nThe signs were there before the movement was. When information is missing, hold your position and ask through your plant\'s approved process.',buttons:[{id:'again',label:'Try again'},...(def.id==='coilA'?[{id:'b',label:'Second arrangement'}]:[]),{id:'menu',label:'Menu',primary:true}]},{dist:1.6});alive();
  await fade(1);clearReplay();cutaway(null);tintTo=0;if(n==='again')return play(def);if(n==='b')return play(SCENARIOS.find(s=>s.id==='coilB'));return menu();
}
const narrow=()=>flat()?Math.max(1,1.35/cam.aspect):1;
const worldYaw=w=>w-rig.rotation.y;
// ---- replay ----
let RP=null;function clearReplay(){if(S)for(const n of['bridge','trolley','beacon'])if(S.N[n])S.N[n].visible=true;if(RP){RP.g.removeFromParent();RP.g.traverse(o=>{o.geometry?.dispose?.()});RP=null;}}
const flatMat=(c,o)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,side:THREE.DoubleSide,fog:false,toneMapped:false});
function strip(a,b,w,y,m){const d=b.clone().sub(a),L=d.length(),g=new THREE.PlaneGeometry(L,w);g.rotateX(-Math.PI/2);const q=new THREE.Mesh(g,m);q.position.copy(a).add(b).multiplyScalar(.5).setY(y);q.rotation.y=-Math.atan2(d.z,d.x);q.renderOrder=4;return q;}
function shadows(eye,occ,m){const out=[];for(const[x0,z0,x1,z1]of occ){const cs=[[Math.min(x0,x1),z0],[Math.max(x0,x1),z0],[Math.max(x0,x1),z1],[Math.min(x0,x1),z1]].map(([x,z])=>({x,z,a:0}));const mx=(x0+x1)/2-eye.x,mz=(z0+z1)/2-eye.z,ref=Math.atan2(mz,mx);for(const c of cs){let a=Math.atan2(c.z-eye.z,c.x-eye.x)-ref;while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;c.a=a;}
    cs.sort((p,q)=>p.a-q.a);const p=cs[0],q=cs[3];const far=c=>{const dx=c.x-eye.x,dz=c.z-eye.z,l=Math.hypot(dx,dz);let k=24/l;if(dz<0)k=Math.min(k,(-9-eye.z)/dz);if(dz>0)k=Math.min(k,(9-eye.z)/dz);if(dx<0)k=Math.min(k,(-18-eye.x)/dx);if(dx>0)k=Math.min(k,(18-eye.x)/dx);return{x:eye.x+dx*Math.max(1,k),z:eye.z+dz*Math.max(1,k)};};const pf=far(p),qf=far(q);
    const sh=new THREE.Shape([new THREE.Vector2(p.x,-p.z),new THREE.Vector2(pf.x,-pf.z),...(Math.abs(pf.x-qf.x)>.1&&Math.abs(pf.z-qf.z)>.1?[new THREE.Vector2(Math.abs(pf.x)>Math.abs(qf.x)?pf.x:qf.x,-(Math.abs(pf.z)>Math.abs(qf.z)?pf.z:qf.z))]:[]),new THREE.Vector2(qf.x,-qf.z),new THREE.Vector2(q.x,-q.z)]);const g=new THREE.ShapeGeometry(sh);g.rotateX(-Math.PI/2);const o=new THREE.Mesh(g,m);o.position.y=.03;o.renderOrder=3;out.push(o);}return out;}
function buildReplay(def){clearReplay();const g=new THREE.Group();S.root.add(g);RP={g,pins:[],def,k:(mode==='ar'?1.9:1)/rig.scale.x};const L=LINES[def.key];
  const lineZ=def.line+.3;
  if(def.loadPath)g.add(strip(def.loadPath[0],def.loadPath[1],def.loadW,.04,flatMat(0xe0452f,.38)));
  g.add(strip(def.foot(def.start.z),def.foot(def.loadPath?-4.5:def.step.z-.6),.34,.05,flatMat(0x32c7e8,.75)));
  if(def.zone){const z=new THREE.Mesh(new THREE.RingGeometry(.1,def.zone.r,64,1,Math.PI,Math.PI).rotateX(-Math.PI/2),flatMat(0xe0452f,.25));z.position.copy(def.zone.c).setY(.045);z.renderOrder=3;z.rotation.y=0;g.add(z);}
  RP.hid=def.occluders.length?shadows(V(def.foot(0).x,0,lineZ),def.occluders,flatMat(0x05080a,.5)):[];RP.hid.forEach(h=>g.add(h));
  const c=new THREE.Mesh(new THREE.RingGeometry((def.conflictR||1.1)*.78,def.conflictR||1.1,48).rotateX(-Math.PI/2),flatMat(0xffd21f,.95));c.position.copy(def.conflict).setY(.07);c.renderOrder=6;g.add(c);RP.con=c;
  const you=label('You',{size:.42,bg:'#32c7e8'});RP.you=figure({ghost:true});RP.you.root.add(you);you.position.y=3.3;g.add(RP.you.root);
  if(RP.hid.length){const h=label('Hidden from you',{size:.6,bg:'#05080a',fg:'#fff'});h.position.set(def.occluders[0][0]+def.hazardSide*3.2,.4,-3.6);g.add(h);}
  g.traverse(o=>{if(o.isSprite)o.scale.multiplyScalar(RP.k*1.6);});
  def.cuePos.forEach((p,i)=>{const n=label(String(i+1),{size:1,round:true});n.position.copy(p);n.position.y=Math.max(p.y,.3)+.25;g.add(n);const st=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,1,6),flatMat(0xf2b61c,.9));st.scale.y=n.position.y;st.position.set(p.x,n.position.y/2,p.z);g.add(st);RP.pins.push(n);});}
function replayPose(T,b){const d=S.def;d.pose(S,T,b);const z0=d.start.z,zl=d.line+.35;const t1=Math.max(3,d.tProceed-2.2);let z=THREE.MathUtils.lerp(z0,zl,THREE.MathUtils.clamp(T/t1,0,1));if(b==='proceed'&&T>t1)z=THREE.MathUtils.lerp(zl,d.step.z,THREE.MathUtils.clamp((T-t1)/(d.tFreeze-t1-.3),0,1));
  const p=d.foot(z);RP.you.root.position.set(p.x,0,z);RP.con.scale.setScalar(1+.12*Math.sin(clock*5));RP.con.visible=true;RP.con.material.color.setHex(b==='pause'?0x39b36b:0xffd21f);}
const endT=(d,b)=>b==='proceed'?d.tFreeze:b==='pause'?d.tPauseEnd:d.tWaitEnd;
async function replay(def,ch,alive){const ar0=mode==='ar';await fade(1);alive();S.live=false;def.pose(S,0,ch);Object.values(S.snd).forEach(e=>e.gain(0));rig.scale.setScalar(ar0?24:def.K*narrow());buildReplay(def);for(const n of['bridge','trolley','beacon'])if(S.N[n])S.N[n].visible=false;tintTo=0;scene.fog.density=0;AU.ambience(.08);
  const ar=mode==='ar';cutaway(def.clipY,ar?13:null);
  if(ar){rig.scale.setScalar(24);place(def.focus.x,def.focus.z+24*.95,0,-24*.72);S.root.visible=true;}
  else{rig.scale.setScalar(def.K*narrow());place(def.focus.x,def.focus.z+def.back*narrow()+(R.xr.isPresenting?4:0),0);if(!R.xr.isPresenting){pitchDesk=-.82;}}
  await fade(0);
  RP.b=ch;RP.T=Math.max(0,endT(def,ch)-12);RP.play=true;RP.i=-1;RP.pins.forEach(p=>p.visible=true);const L=LINES[def.key];
  for(;;){const cue=RP.i>=0?L.cues[RP.i]:null;
    RP.pins.forEach((p,i)=>{p.userData.big=i===RP.i;});
    const o=RP.b==='proceed'?'pause':'proceed';
    const r=await ask(side,{kicker:cue?`Sign ${RP.i+1} of ${L.cues.length}`:R.xr.isPresenting?'Overhead replay. Look down':'Overhead replay',title:cue?cue[0]:{proceed:'If you cross',pause:'If you hold and ask',wait:'If you wait in silence'}[RP.b],body:cue?cue[1]:'Blue is your route. '+(def.loadPath?'Red is the moving load. Dark areas were hidden from you at the line. ':def.zone?'Red is the reach of a splash in this model. ':'')+'The ring is where they meet.',small:true,accent:RP.b==='pause'?'#39b36b':'#e0452f',
      buttons:[{id:'next',label:RP.i<L.cues.length-1?(RP.i<0?'Show the signs':'Next sign'):'Back to overview',primary:RP.i<L.cues.length-1},{id:'play',label:'Replay'},{id:'half',label:RP.slow?'Normal speed':'Slow'},{id:'other',label:o==='proceed'?'Compare: crossing':'Compare: asking'},{id:'done',label:'Finish',primary:RP.i>=L.cues.length-1}]},ar?{dist:1.1,yaw:.7,aim:-.2,base:worldYaw(0)}:R.xr.isPresenting?{dist:1.5,yaw:.68,aim:-.4,base:worldYaw(0)}:{anchor:'left'});alive();
    if(r==='next'){RP.i=RP.i<L.cues.length-1?RP.i+1:-1;}if(r==='play'){RP.T=Math.max(0,endT(def,RP.b)-12);}if(r==='half')RP.slow=!RP.slow;if(r==='other'){RP.b=o;RP.T=Math.max(0,endT(def,RP.b)-12);}if(r==='done')break;}
  side.hide();RP.play=false;for(const n of['bridge','trolley','beacon'])if(S.N[n])S.N[n].visible=true;}
async function tabletop(def){const id=++runId,alive=()=>{if(id!==runId)throw new Cancel();};panel.hide();await fade(1);await enter(def);alive();scene.background=null;await replay(def,'proceed',alive);await fade(1);clearReplay();menu();}
// ---- input ----
const ray=new THREE.Raycaster(),hits=[];let reticle;{reticle=new THREE.Mesh(new THREE.RingGeometry(.16,.22,32).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x32c7e8,transparent:true,opacity:.9,depthTest:false,toneMapped:false}));reticle.visible=false;reticle.renderOrder=30;scene.add(reticle);}
function pickUI(){layoutFlat();let best=null;for(const p of[panel,side]){if(!p.mesh.visible)continue;p.mesh.updateWorldMatrix(true,false);const h=ray.intersectObject(p.mesh)[0];if(h&&(!best||h.distance<best.d))best={p,d:h.distance,id:p.at(h.uv)};}return best;}
const inWalk=(x,z)=>{const w=S?.def.walk;return w&&S.speed>0&&S.branch==='observe'&&x>=w.x0&&x<=w.x1&&z>=w.z0&&z<=w.z1;};
function floorHit(){const o=ray.ray.origin,d=ray.ray.direction;if(d.y>-.08)return null;const t=-o.y/d.y,p=o.clone().addScaledVector(d,t);return t<9&&inWalk(p.x,p.z)?p:null;}
const ctrls=[0,1].map(i=>{const c=R.xr.getController(i);c.userData.i=i;const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0,0,0),V(0,0,-1)]),new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.6,depthTest:false,toneMapped:false}));l.renderOrder=60;l.scale.z=2;c.add(l);c.userData.line=l;const dot=new THREE.Mesh(new THREE.SphereGeometry(.009,12,8),new THREE.MeshBasicMaterial({color:0xffd257,depthTest:false,toneMapped:false}));dot.renderOrder=61;dot.visible=false;c.add(dot);c.userData.dot=dot;rig.add(c);
  const gr=R.xr.getControllerGrip(i);rig.add(gr);c.userData.grip=gr;c.visible=false;
  c.addEventListener('connected',e=>{c.userData.src=e.data;gr.clear();c.userData.grip=gr;});
  c.addEventListener('disconnected',()=>{c.userData.src=null;gr.clear();});
  c.addEventListener('selectstart',()=>{active=c;const h=c.userData.hand;if(h?.hover)return;if(h&&HANDS.grab(h)){h.by='selectend';return;}aim(c);const u=pickUI();if(u){if(u.id!=null){buzz(c);click(u.id);}return;}const f=floorHit();if(f){place(f.x,f.z,rig.rotation.y+headLocal().yaw);}});
  c.addEventListener('squeezestart',()=>{const h=c.userData.hand;if(h&&HANDS.grab(h))h.by='squeezeend';});for(const ev of['selectend','squeezeend'])c.addEventListener(ev,()=>{const h=c.userData.hand;if(h&&(h.by??ev)===ev){h.by=null;HANDS.release(h);}});return c;});
const HANDS=makeHands({R,rig,scene,cam,PROPS,ctrls,panels:[panel,side],onPress:id=>click(id),onRadio:()=>radio(),say:t=>{cap.show({body:t,accent:'#e0452f',small:true});put(cap,{dist:1.5,dy:-.42,pitch:-.25,anchor:'bottom'});setTimeout(()=>{if(cap.spec?.body===t)cap.hide();},2200);}});
let active=ctrls[1];const M4=new THREE.Matrix4();
function aim(c){c.updateWorldMatrix(true,false);M4.identity().extractRotation(c.matrixWorld);ray.ray.origin.setFromMatrixPosition(c.matrixWorld);ray.ray.direction.set(0,0,-1).applyMatrix4(M4);}
const buzz=(c,a=.5,d=30)=>{try{c.userData.src?.gamepad?.hapticActuators?.[0]?.pulse(a,d)}catch{}};
let snap=false,xPrev=false;
function xrInput(dt){let hov=null;reticle.visible=false;
  for(const c of ctrls){const s=c.userData.src;if(!s){c.visible=false;continue;}aim(c);const hd=c.userData.hand;c.userData.line.visible=!(hd&&(hd.held||hd.over||hd.near));const u=c.userData.line.visible?pickUI():null;const k=rig.scale.x;c.userData.line.scale.z=u?u.d/k:2.5;c.userData.dot.visible=!!u;if(u)c.userData.dot.position.z=-u.d/k;if(u&&u.id!=null)hov={u,c};else if(!u&&c===active&&c.userData.line.visible){const f=floorHit();if(f){reticle.visible=true;reticle.position.copy(f).setY(.03);c.userData.line.scale.z=f.distanceTo(ray.ray.origin);}}
    const gp=s.gamepad;if(!gp)continue;const ax=gp.axes.length>2?[gp.axes[2],gp.axes[3]]:[gp.axes[0]||0,gp.axes[1]||0];
    if(s.handedness==='right'){if(Math.abs(ax[0])>.7&&!snap&&rig.scale.x===1){snap=true;turn(-Math.sign(ax[0])*Math.PI/6);}if(Math.abs(ax[0])<.3&&Math.abs(ax[0])>=0)snap=false;}
    else walk(ax[0],ax[1],dt);
    const x=!!(gp.buttons[4]?.pressed);if(x&&!c.userData.x){buzz(c);radio();}c.userData.x=x;const y=!!(gp.buttons[5]?.pressed);if(y&&!c.userData.y){buzz(c);c.userData.y=y;leave();}c.userData.y=y;}
  for(const p of[panel,side]){let id=hov?.u.p===p?hov.u.id:null;for(const h of Object.values(HANDS.H))if(h.hover?.p===p&&h.hover.id!=null)id=h.hover.id;if(p.mesh.visible&&p.setHover(id)&&id!=null&&hov)buzz(hov.c,.2,15);}}
function turn(a){const h=headWorld().clone();rig.rotation.y+=a;rig.updateMatrixWorld(true);const n=headWorld();rig.position.x+=h.x-n.x;rig.position.z+=h.z-n.z;}
let moveV=0;function walk(sx,sz,dt){if(Math.hypot(sx,sz)<.15)return;const h=headWorld();if(!inWalk(THREE.MathUtils.clamp(h.x,S?.def.walk.x0??0,S?.def.walk.x1??0),h.z)&&!(S?.branch==='observe'&&S.speed>0))return;const f=V(dirW.x,0,dirW.z).normalize(),r=V(-f.z,0,f.x),m=f.multiplyScalar(-sz).addScaledVector(r,sx).multiplyScalar(1.3*dt);const w=S.def.walk;const nx=THREE.MathUtils.clamp(h.x+m.x,w.x0,w.x1),nz=THREE.MathUtils.clamp(h.z+m.z,w.z0,w.z1);rig.position.x+=nx-h.x;rig.position.z+=nz-h.z;moveV=1;}
const radio=()=>{if(pending)decide({c:'pause',via:'radio'});};
const keys={};addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyR')radio();if(e.code==='Escape')leave();});addEventListener('keyup',e=>keys[e.code]=false);
let drag=null,moved=0,press=null;const ndc=e=>new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);
const el=R.domElement;el.style.touchAction='none';el.addEventListener('pointerdown',e=>{moved=0;ray.setFromCamera(ndc(e),cam);const u=pickUI();press=u?.id??null;drag=press==null?[e.clientX,e.clientY]:null;});
el.addEventListener('pointermove',e=>{if(drag){const dx=e.clientX-drag[0],dy=e.clientY-drag[1];moved+=Math.abs(dx)+Math.abs(dy);yawDesk+=dx*.004;pitchDesk=THREE.MathUtils.clamp(pitchDesk+dy*.004,-1.4,1.3);drag=[e.clientX,e.clientY];}ray.setFromCamera(ndc(e),cam);const u=pickUI();for(const p of[panel,side])if(p.mesh.visible)p.setHover(u?.p===p?u.id:null);el.style.cursor=u?.id!=null?'pointer':'grab';});
el.addEventListener('pointerup',e=>{drag=null;if(press!=null){ray.setFromCamera(ndc(e),cam);const u=pickUI();if(u?.id===press)click(press);press=null;}});
addEventListener('resize',()=>{if(R.xr.isPresenting)return;R.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();});
// ---- loop ----
let last=0;function step(dt){clock+=dt;
  fadeV+=THREE.MathUtils.clamp(fadeTo-fadeV,-dt*3.6,dt*3.6);tint+=THREE.MathUtils.clamp(tintTo-tint,-dt*2,dt*2);veil.visible=fadeV>.004||tint>.004;veil.material.color.setRGB(tint*.02*(1-fadeV),tint*.16*(1-fadeV),tint*.3*(1-fadeV));veil.material.opacity=Math.max(fadeV,tint);
  HANDS.update(dt,{show:mode==='vr'&&!!S&&!RP});if(R.xr.isPresenting)xrInput(dt);else{cam.rotation.set(pitchDesk,yawDesk,0,'YXZ');layoutFlat();const sx=(keys.KeyD?1:0)-(keys.KeyA?1:0),sz=(keys.KeyS?1:0)-(keys.KeyW?1:0);if(sx||sz)walk(sx,sz,dt);}
  cam.updateMatrixWorld(true);headWorld();AU.listener(headW,dirW);HAZE.update(clock,headW,!!S&&scene.fog.density>0&&mode!=='ar'&&!RP,R.xr.isPresenting?1.6:R.getPixelRatio());
  if(S){if(RP?.play){const e=endT(S.def,RP.b);RP.T=Math.min(RP.T+dt*(RP.slow?.4:1),e);replayPose(RP.T,RP.b);RP.hold=(RP.T>=e)?(RP.hold||0)+dt:0;if(RP.hold>4){RP.T=Math.max(0,e-12);RP.hold=0;}RP.pins.forEach(p=>{const k=(p.userData.big?1.75+.15*Math.sin(clock*5):1)*RP.k*1.0;p.scale.set(k,k,1);});}
    else if(S.speed>0){S.T+=dt*S.speed;S.def.pose(S,S.T,S.branch);
      if(S.branch==='observe'&&S.gaze)S.def.cuePos.forEach((c,i)=>{const d=c.clone().sub(headW).normalize().dot(dirW);if(d>.97){S.gaze[i].t+=dt;S.gaze[i].first??=S.T-S.def.t0;}});}}
  for(let i=waiters.length-1;i>=0;i--){const w=waiters[i];if(w.run!==runId&&w.run<runId){waiters.splice(i,1);w.rej(new Cancel());continue;}let ok=false;try{ok=w.f();}catch(e){console.error(e);}if(ok){waiters.splice(i,1);w.res();}}
}
addEventListener('unhandledrejection',e=>{if(e.reason instanceof Cancel)e.preventDefault();});
R.setAnimationLoop(t=>{const dt=Math.min(.05,(t-last)/1000||0);last=t;step(dt);R.render(scene,cam);});
// ---- start ----
async function session(kind){try{await AU.start();const s=await navigator.xr.requestSession(kind,{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking','bounded-floor']});mode=kind==='immersive-ar'?'ar':'vr';R.xr.setFoveation(.7);reachable(true);await R.xr.setSession(s);$('gate').style.display='none';s.addEventListener('end',()=>{mode='flat';reachable(false);$('gate').style.display='';$('hint').style.display=$('menu').style.display='none';clearReplay();rig.scale.setScalar(1);tintTo=0;fadeTo=0;runId++;cam.position.set(0,1.65,0);R.setSize(innerWidth,innerHeight);for(const p of[panel,side,cap])p.hide();resolver=null;pending=null;});await sleep(.4);menu();}catch(e){$('err').textContent='Could not start: '+e.message;}}
$('menu').onclick=leave;
$('vr').onclick=()=>session('immersive-vr');$('ar').onclick=()=>session('immersive-ar');
$('flat').onclick=async()=>{await AU.start();mode='flat';$('gate').style.display='none';$('hint').style.display='block';$('menu').style.display='block';menu();};
if(navigator.xr){navigator.xr.isSessionSupported('immersive-vr').then(o=>$('vr').disabled=!o);navigator.xr.isSessionSupported('immersive-ar').then(o=>$('ar').disabled=!o);}else $('err').textContent='';
if(!navigator.xr||!isSecureContext)$('err').textContent='VR needs a headset browser and an https or localhost address. You can still run it on this screen.';
try{await enter(SCENARIOS[0]);S.speed=0;place(0,7.6,0);fadeTo=0;}catch(e){console.error(e);$('err').textContent='Load failed: '+e.message;}
window.__lab={get S(){return S},get RP(){return RP},click,rig,cam,R,scene,SCENARIOS,panel,side,cap,step,LOG,set yaw(v){yawDesk=v},set pitch(v){pitchDesk=v},get runId(){return runId},decide,HANDS,HAZE,get mode(){return mode}};
