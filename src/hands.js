// Hands: gloved hands driven by controllers or by the headset's hand tracking. Touch, press, pick up, throw.
import * as THREE from 'three';
import * as AU from './audio.js?v=202612012226';
import {sign} from './ui.js?v=202612012226';
const V=(x,y,z)=>new THREE.Vector3(x,y,z),{clamp,lerp}=THREE.MathUtils,E=(x,y,z)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z));
const F=['thumb','index-finger','middle-finger','ring-finger','pinky-finger'];
// rest shape in the wrist frame, right hand (-z fingers, +y back of hand, thumb at -x). Mirrored in x for the left.
const REST={k:[[-.026,-.012,-.03],[-.031,.002,-.094],[-.010,.004,-.098],[.012,.003,-.093],[.032,0,-.084]],
  len:[[.046,.034,.027],[.043,.026,.021],[.047,.029,.022],[.042,.027,.021],[.034,.021,.019]]};
const CURL=[[.25,.55,.75],[1.35,1.6,.95],[1.4,1.65,.95],[1.45,1.65,.95],[1.5,1.6,.95]];
const R_TIP=.0105,UPY=V(0,1,0);
const tp={a:V(),b:V(),c:V(),d:V(),q:new THREE.Quaternion(),q2:new THREE.Quaternion(),s:V(),m:new THREE.Matrix4(),m2:new THREE.Matrix4(),x:V(),y:V(),z:V()};
const METAL=/struct|yellow|orange|blue|green|grey|dark|red|white|steel|coiledge|hr|rust|wrap|hazard|silver|clad|roof|sign/;
const kind=n=>/hot|molten/.test(n)?'hot':/concrete|block|refract/.test(n)?'stone':n==='wood'?'wood':METAL.test(n)?'metal':'soft';

// ---- everything within arm's reach of the walkway, as a triangle grid ----
const CELL=.14,key=(x,y,z)=>(x+200)*1e6+(y+200)*1e3+(z+200);
class Touch{
  constructor(){this.g=new Map();this.t=[];}
  add(mesh,box,tag){mesh.updateWorldMatrix(true,false);const p=mesh.geometry.attributes.position,ix=mesh.geometry.index,n=ix?ix.count:p.count,mat=tag||mesh.material.name||'sign';
    for(let i=0;i<n;i+=3){const v=[0,1,2].map(k=>V().fromBufferAttribute(p,ix?ix.getX(i+k):i+k).applyMatrix4(mesh.matrixWorld));const bb=new THREE.Box3().setFromPoints(v);if(!bb.intersectsBox(box))continue;
      const tri=new THREE.Triangle(...v),N=tri.getNormal(V());if(N.lengthSq()<.5)continue;const pl=new THREE.Plane().setFromNormalAndCoplanarPoint(N,v[0]),id=this.t.length;this.t.push({tri,N,mat,two:mat==='sign',bb:bb.clone().expandByScalar(.06)});
      const lo=bb.min.clone().max(box.min).addScalar(-.06),hi=bb.max.clone().min(box.max).addScalar(.06);
      for(let x=Math.floor(lo.x/CELL);x<=Math.floor(hi.x/CELL);x++)for(let y=Math.floor(lo.y/CELL);y<=Math.floor(hi.y/CELL);y++)for(let z=Math.floor(lo.z/CELL);z<=Math.floor(hi.z/CELL);z++){
        if(Math.abs(pl.distanceToPoint(tp.a.set((x+.5)*CELL,(y+.5)*CELL,(z+.5)*CELL)))>CELL+.06)continue;const k=key(x,y,z);let c=this.g.get(k);if(!c)this.g.set(k,c=[]);c.push(id);}}}
  near(p,max,from){let best=null,bd=max*max;const c=this.g.get(key(Math.floor(p.x/CELL),Math.floor(p.y/CELL),Math.floor(p.z/CELL)));
    if(p.y<max&&p.y>-.2){best={d:p.y,n:UPY,mat:'concrete'};bd=p.y*p.y;}
    if(c)for(const id of c){const t=this.t[id];if(!t.bb.containsPoint(p))continue;t.tri.closestPointToPoint(p,tp.b);const d2=tp.b.distanceToSquared(p);if(d2<bd){let n=t.N;tp.c.copy(p).sub(tp.b);let sd=tp.c.dot(n);if(t.two&&from&&tp.d.copy(from).sub(tp.b).dot(n)<0){n=n.clone().negate();sd=-sd;}bd=d2;best={d:sd<0?-Math.sqrt(d2):Math.sqrt(d2),n,mat:t.mat,p:(best&&best.p||V()).copy(tp.b)};}}
    return best;}
}

export function makeHands({R,rig,scene,cam,PROPS,ctrls,panels,onPress,onRadio,say}){
  const mats=PROPS.mats;
  // ---- hand models ----
  for(const m of mats)if(m.name==='glove')m.color.set('#8f7348');else if(m.name==='navy')m.color.set('#46596e');
  const boneGeo=PROPS.N.bone.geometry||PROPS.N.bone.children[0].geometry,boneMat=PROPS.N.bone.material||PROPS.N.bone.children[0].material;
  const make=h=>{const g=new THREE.Group();g.visible=false;const palm=PROPS.N[h==='left'?'palmL':'palmR'].clone();palm.matrixAutoUpdate=false;const bones=new THREE.InstancedMesh(boneGeo,boneMat,15);bones.frustumCulled=false;bones.instanceMatrix.setUsage(THREE.DynamicDrawUsage);g.add(palm,bones);rig.add(g);
    return{h,s:h==='left'?-1:1,g,palm,bones,J:Array.from({length:25},()=>V()),W:new THREE.Matrix4(),curl:[.3,.25,.35,.4,.4],anchor:new THREE.Matrix4(),held:null,near:null,off:V(),contact:new Map(),poke:null,vel:V(),last:V(),seen:0,ring:null};};
  const H={left:make('left'),right:make('right')};
  const ringTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');const g=x.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'rgba(255,230,170,.9)');g.addColorStop(.35,'rgba(255,200,90,.35)');g.addColorStop(1,'rgba(255,190,60,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
  for(const h of Object.values(H)){h.ring=new THREE.Sprite(new THREE.SpriteMaterial({map:ringTex,transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,fog:false}));h.ring.scale.setScalar(.05);h.ring.renderOrder=46;h.ring.visible=false;scene.add(h.ring);}
  const hands=[0,1].map(i=>{const x=R.xr.getHand(i);rig.add(x);return x;});
  const buzz=(h,a,d)=>{try{h.src?.gamepad?.hapticActuators?.[0]?.pulse(a,d)}catch{}};

  // ---- objects ----
  const objs=[];const root=new THREE.Group();root.visible=false;scene.add(root);
  function obj(id,node,{r,snap,rest=0,home,label}){const g=new THREE.Group();const m=PROPS.N[node].clone();m.position.set(0,0,0);const own=[];
    m.traverse(o=>{if(o.isMesh){o.material=o.material.clone();if(o.material.emissive){own.push(o.material);mats.push(o.material);}}});g.add(m);root.add(g);
    const O={id,g,r,snap,rest,home,own,held:null,v:V(),w:V(),fly:false,still:0,worn:false,label};objs.push(O);return O;}
  const board=sign([''],.2,.27,{font:40});board.rotation.x=-Math.PI/2;board.position.set(0,.0055,.012);
  const radio=obj('radio','radio',{r:.09,rest:.018,label:'Radio',snap:h=>({p:V(-h.s*.012,-.032,-.075),q:E(0,0,-h.s*Math.PI/2)})});
  const hat=obj('hardhat','hardhat',{r:.17,rest:.004,label:'Hard hat',home:V(-.005,.985,-.17)});
  const clip=obj('clipboard','clipboard',{r:.16,rest:.005,label:'Walk sheet',home:V(-.02,.985,.15)});clip.g.add(board);
  const coupon=obj('coupon','coupon',{r:.09,rest:.008,label:'Steel sample',home:V(.1,.99,.06)});
  const station=PROPS.N.station.clone();station.position.set(0,0,0);root.add(station);
  let touch=null,S=null,stats={objects:new Set(),touches:0},base=V(),radioHot=0,radioDone=false;
  const homeOf=O=>O===radio?null:base.clone().add(O.home);
  function reset(O){O.held=null;O.fly=false;O.worn=false;O.g.visible=true;O.still=0;if(O.home){O.g.position.copy(homeOf(O));O.g.quaternion.identity();if(O===clip)O.g.rotation.y=-.12;if(O===coupon)O.g.rotation.y=.5;}}
  function enter(s){ // new scenario: rebuild what can be felt, put things back on the shelf
    S=s;for(const h of Object.values(H)){h.held=null;h.contact.clear();}const d=s.def,sx=1.0;base.set(sx,0,d.start.z-.75);station.position.copy(base);for(const O of objs)reset(O);
    const t=sign(['Walk sheet','Area: '+d.name.split(',')[0],'Walked by:','Time in:','Time out:','Notes:'],.2,.27,{font:56});board.material.map.dispose();board.material=t.material;board.geometry.dispose();board.geometry=t.geometry;
    touch=new Touch();const w=d.walk,box=new THREE.Box3(V(-1.9,0,w.z0-.9),V(1.9,2.4,w.z1+.9));
    s.root.updateMatrixWorld(true);
    s.root.traverse(o=>{if(!o.isMesh||!o.visible)return;let n=o;while(n.parent&&n.parent!==s.A.root&&n.parent!==s.root)n=n.parent;const st=n.name==='static',gate=n.name==='gate',sg=o.userData.sign;if(st||gate||sg)touch.add(o,box,sg?'sign':null);});
    station.updateWorldMatrix(true,true);root.updateWorldMatrix(true,true);station.traverse(o=>{if(o.isMesh)touch.add(o,box);});
    stats={objects:new Set(),touches:0};}

  // ---- poses ----
  function fromController(h,c){const gr=c.userData.grip;h.g.visible=gr.visible&&c.visible;if(!h.g.visible)return;
    const gp=h.src.gamepad,b=gp?.buttons||[],tr=b[0]?.value||0,sq=b[1]?.value||0,onT=b[0]?.touched||tr>.02,holding=h.held?1:0;
    const want=[holding?.75:clamp(.15+.55*Math.max(sq,tr*.6)+(b[4]?.touched||b[5]?.touched||b[3]?.touched?.15:0),0,1),holding?.72:clamp(onT?.3+.5*tr:sq>.4?0:.16,0,1),...[0,0,0].map((_,i)=>holding?.75:clamp(.24+.06*i+.66*sq,0,1))];
    for(let i=0;i<5;i++)h.curl[i]=lerp(h.curl[i],want[i],.35);
    // fingers point where the controller points; wrist sits behind the grip
    tp.q.copy(c.quaternion).multiply(E(-.22,0,-h.s*1.1));tp.a.set(0,-.028,-.085).applyQuaternion(tp.q);tp.b.copy(gr.position).sub(tp.a);h.W.compose(tp.b,tp.q,tp.s.set(1,1,1));
    for(let f=0;f<5;f++){const k=REST.k[f],L=REST.len[f],cu=h.curl[f];tp.a.set(k[0]*h.s,k[1],k[2]);let ax=0;const spread=(f-2)*-.07*h.s*(1-cu);h.J[f*5].copy(tp.a).applyMatrix4(h.W);
      for(let i=0;i<3;i++){ax+=CURL[f][i]*cu;if(f===0){tp.d.set(h.s*(-.62+.75*cu),-.28-.25*cu*(i+.5),-.75-.1*i).normalize();if(i)tp.d.applyAxisAngle(UPY,-h.s*ax*.55);}else tp.d.set(-spread,-Math.sin(ax),-Math.cos(ax)).normalize();
        tp.a.addScaledVector(tp.d,L[i]);h.J[f*5+i+1].copy(tp.a).applyMatrix4(h.W);}}
    h.width=1;place(h);}
  function fromTracking(h,x){const j=x.joints,w=j?.wrist;h.g.visible=!!(w&&w.visible&&x.visible!==false);if(!h.g.visible)return;
    let ok=true;for(let f=0;f<5;f++){const n=f?['phalanx-proximal','phalanx-intermediate','phalanx-distal','tip']:['metacarpal','phalanx-proximal','phalanx-distal','tip'];n.forEach((k,i)=>{const q=j[F[f]+'-'+k];if(!q){ok=false;return;}h.J[f*5+i].copy(q.position);});}
    if(!ok){h.g.visible=false;return;}h.W.compose(w.position,w.quaternion,tp.s.set(1,1,1));h.width=clamp(h.J[10].distanceTo(w.position)/.098,.75,1.25);place(h);}
  function place(h){h.palm.matrix.copy(h.W);if(h.width!==1)h.palm.matrix.scale(tp.s.setScalar(h.width));h.palm.matrixWorldNeedsUpdate=true;
    tp.x.setFromMatrixColumn(h.W,1);let n=0;for(let f=0;f<5;f++)for(let i=0;i<3;i++){const a=h.J[f*5+i],b=h.J[f*5+i+1],tip=i===2;tp.d.copy(b).sub(a);let L=tp.d.length();if(L<1e-4)L=1e-4;tp.d.divideScalar(L);tp.q.setFromUnitVectors(tp.z.set(0,0,-1),tp.d);const th=(f===0?1.18:f===4?.9:1)*(1-.05*i)*h.width;
      tp.m.compose(a,tp.q,tp.s.set(th,th,(tip?Math.max(.008,L-.004):L)/.03));h.bones.setMatrixAt(n++,tp.m);}
    h.bones.instanceMatrix.needsUpdate=true;
    // grab anchor: palm for a fist, between thumb and index for a pinch
    if(h.src?.hand)tp.a.copy(h.J[3]).add(h.J[8]).multiplyScalar(.5);else tp.a.set(0,-.04,-.085).applyMatrix4(h.W);tp.q.setFromRotationMatrix(h.W);h.anchor.compose(tp.a,tp.q,tp.s.set(1,1,1));}

  // ---- grab ----
  const aw=h=>tp.m2.multiplyMatrices(rig.matrixWorld,h.anchor);
  function nearest(h){tp.x.setFromMatrixPosition(aw(h));tp.y.copy(h.J[8]).applyMatrix4(rig.matrixWorld);let best=null,bd=1;for(const O of objs){if(O.held&&O.held!==h)continue;const d=Math.min(O.g.position.distanceTo(tp.x),O.g.position.distanceTo(tp.y))/(O.r+.06);if(d<bd){bd=d;best=O;}}return best;}
  function grab(h){if(!active()||h.held||!h.g.visible)return false;const O=nearest(h);if(!O)return false;if(O.held)O.held.held=null;O.held=h;O.worn=false;O.g.visible=true;O.fly=false;h.held=O;stats.objects.add(O.id);
    O.off=new THREE.Matrix4();if(O.snap&&!h.src?.hand){const s=O.snap(h);O.off.compose(V(0,.04,.085).add(s.p),s.q,V(1,1,1));}else{O.g.updateMatrixWorld();O.off.copy(aw(h)).invert().multiply(O.g.matrixWorld);}
    if(O===radio&&h.src?.hand){tp.a.set(0,-.02,0);O.off.compose(tp.a,E(Math.PI/2,0,0),V(1,1,1));}
    buzz(h,.6,35);AU.contact('soft',O.g.position,.5);return true;}
  function release(h){const O=h.held;if(!O)return;h.held=null;O.held=null;
    if(O===radio){radioDone=false;return;}
    cam.getWorldPosition(tp.a);tp.a.y+=.1;if(O===hat&&O.g.position.distanceTo(tp.a)<.3){O.worn=true;O.g.visible=false;AU.contact('soft',O.g.position,.8);buzz(h,.4,40);return;}
    O.fly=true;O.still=0;O.v.copy(h.vel).clampLength(0,6);O.w.set(h.vel.z,0,-h.vel.x).multiplyScalar(1.2);}
  const active=()=>R.xr.isPresenting&&S&&root.visible;

  // ---- per frame ----
  function update(dt,{show,fade}){
    const on=R.xr.isPresenting;root.visible=on&&show&&rig.scale.x===1;
    for(const h of Object.values(H)){h.src=null;}
    ctrls.forEach((c,i)=>{const s=c.userData.src;if(!s||!H[s.handedness])return;const h=H[s.handedness];h.src=s;h.c=c;c.userData.hand=h;if(s.hand)fromTracking(h,hands[i]);else fromController(h,c);});
    cam.getWorldPosition(tp.z);const head=tp.z.clone();
    for(const h of Object.values(H)){h.ring.visible=false;h.g.position.set(0,0,0);if(!h.src||!on){h.g.visible=false;if(h.held)release(h);h.poke=null;h.last.set(0,0,0);continue;}if(!h.g.visible){h.poke=null;continue;}
      const w=V().setFromMatrixPosition(aw(h));if(h.last.lengthSq()&&dt>0){tp.a.copy(w).sub(h.last).divideScalar(dt);if(tp.a.length()<12)h.vel.lerp(tp.a,.45);}h.last.copy(w);
      press(h);if(root.visible&&touch&&!h.held)feel(h,head,dt);else h.contact.clear();
      const n=root.visible&&!h.held?nearest(h):null;if(n!==h.near){if(n)buzz(h,.15,12);h.near=n;}}
    for(const O of objs){const hi=root.visible&&Object.values(H).some(h=>h.near===O&&!h.held);for(const m of O.own){m.emissive.setHex(hi?0x6a4a10:0);}}
    if(!root.visible){for(const h of Object.values(H))if(h.held){const O=h.held;h.held=null;reset(O);}return;}
    for(const O of objs)move(O,dt,head);
    // radio held to the mouth: call in
    if(radio.held){tp.a.copy(head);const near=radio.g.position.distanceTo(tp.a)<.3;radioHot=near?radioHot+dt:0;const k=radio.held.src?.gamepad?.buttons?.[0]?.value>.6;if(!radioDone&&(radioHot>.45||(k&&near))){radioDone=true;buzz(radio.held,.8,90);AU.blip(1900,.06);onRadio();}if(!near&&radioHot===0)radioDone=false;}else{radioHot=0;radioDone=false;}
  }
  function move(O,dt,head){
    if(O.held){tp.m.multiplyMatrices(aw(O.held),O.off);tp.m.decompose(O.g.position,O.g.quaternion,tp.s);return;}
    if(O===radio){const yaw=Math.atan2(-V(0,0,-1).applyQuaternion(cam.getWorldQuaternion(tp.q)).x,-V(0,0,-1).applyQuaternion(tp.q).z);if(O.yaw==null)O.yaw=yaw;let dy=yaw-O.yaw;while(dy>Math.PI)dy-=2*Math.PI;while(dy<-Math.PI)dy+=2*Math.PI;O.yaw+=dy*Math.min(1,dt*5);
      tp.q.setFromAxisAngle(UPY,O.yaw);tp.a.set(-.17,-.36,-.17).applyQuaternion(tp.q).add(head);O.g.position.lerp(tp.a,O.g.position.distanceTo(tp.a)>.8?1:Math.min(1,dt*14));O.g.quaternion.slerp(tp.q.multiply(E(-.25,0,0)),Math.min(1,dt*14));return;}
    if(O.worn){cam.getWorldQuaternion(tp.q);O.g.quaternion.copy(tp.q);O.g.position.copy(tp.a.set(0,.085,.05).applyQuaternion(tp.q)).add(head);return;}
    if(!O.fly){O.still+=dt;if(O.home&&O.g.position.y<.3&&O.still>8)reset(O);return;}
    const st=Math.max(1,Math.ceil(dt/.012)),d=dt/st;for(let i=0;i<st;i++){O.v.y-=9.8*d;O.g.position.addScaledVector(O.v,d);const l=O.w.length();if(l>.01)O.g.quaternion.premultiply(tp.q.setFromAxisAngle(tp.a.copy(O.w).divideScalar(l),l*d));
      const rr=O.rest+.004,c=touch.near(tp.x.copy(O.g.position),rr,null);
      if(c&&c.d<rr){O.g.position.addScaledVector(c.n,rr-c.d);const vn=O.v.dot(c.n);if(vn<0){if(vn<-.5)AU.contact(O===coupon?'metal':kind(c.mat)==='metal'?'metal':'stone',O.g.position,clamp(-vn/4,.1,1));O.v.addScaledVector(c.n,-vn*1.28);O.v.multiplyScalar(.6);O.w.multiplyScalar(.5);}
        if(c.n.y>.7&&O.v.length()<.35){O.fly=false;O.still=0;const y=new THREE.Euler().setFromQuaternion(O.g.quaternion,'YXZ').y;O.g.quaternion.setFromAxisAngle(UPY,y);break;}}}
    if(O.g.position.distanceTo(head)>7||O.g.position.y<-1)reset(O);}
  const SAMPLE=[3,8,13,18,23,7,12];
  function feel(h,head,dt){ // finger tips, two finger joints and the palm against nearby surfaces
    let hit=null;const pts=[...SAMPLE.map(i=>tp.a.copy(h.J[i]).applyMatrix4(rig.matrixWorld).clone()),V().setFromMatrixPosition(aw(h))];let best=0;const off=V(),now=new Set();
    for(const p of pts){const c=touch.near(p,.05,head);if(!c)continue;const pen=R_TIP+.002-c.d;if(pen>0){now.add(kind(c.mat));if(pen>best){best=pen;off.copy(c.n).multiplyScalar(Math.min(pen,.07));hit={p:p.clone().addScaledVector(c.n,-c.d),k:kind(c.mat)};}}}
    tp.q.setFromRotationMatrix(rig.matrixWorld).invert();h.off.lerp(off.applyQuaternion(tp.q),hit?.7:.4);h.g.position.copy(h.off);
    if(hit){h.ring.visible=true;h.ring.position.copy(hit.p);const k=hit.k;if(!h.contact.has('on')){const sp=clamp(h.vel.length()/1.6,.12,1);h.contact.set('on',1);stats.touches++;AU.contact(k==='hot'?'metal':k,hit.p,sp);buzz(h,.25+.6*sp,k==='metal'?28:45);if(k==='hot')say?.('Too hot to touch');}
      else if(h.vel.length()>.25&&(h.rub=(h.rub||0)+dt)>.06){h.rub=0;buzz(h,.1,10);}h.gone=0;}
    else{h.gone=(h.gone||0)+dt;if(h.gone>.12)h.contact.clear();}}
  function press(h){ // finger tip on a floating button
    const tip=tp.a.copy(h.J[8]).applyMatrix4(rig.matrixWorld);h.over=false;let st=null;
    for(const p of panels){if(!p.mesh.visible||!p.btn.length)continue;p.mesh.updateWorldMatrix(true,false);const l=p.mesh.worldToLocal(tp.b.copy(tip));if(Math.abs(l.x)>.55||Math.abs(l.y)>.55||l.z>.14||l.z<-.08)continue;h.over=true;const id=p.at({x:l.x+.5,y:l.y+.5});st={p,z:l.z,id};
      if(h.poke&&h.poke.p===p){if(h.poke.armed&&h.poke.z>.008&&l.z<=.008&&id!=null&&!h.held){h.poke={p,z:l.z,armed:false};buzz(h,.8,30);onPress(id);return;}h.poke.armed=h.poke.armed||l.z>.03;h.poke.z=l.z;}else h.poke={p,z:l.z,armed:l.z>.012};}
    if(!st)h.poke=null;h.hover=st&&st.z<.09?st:null;}
  return{update,enter,grab,release,H,objs,radio,get touch(){return touch},get stats(){return stats},root};
}
