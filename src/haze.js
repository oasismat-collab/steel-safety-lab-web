// Mill atmosphere: daylight shafts through the high windows, and slow dust in the air.
// Shaft positions come from the Blender build (models/fx.json), so they line up with the baked window light.
import * as THREE from 'three';
const FX=fetch('models/fx.json').then(r=>r.ok?r.json():{}).catch(()=>({}));
const shaftMat=new THREE.ShaderMaterial({
  uniforms:{uT:{value:0},uK:{value:1}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,
  vertexShader:`varying vec2 vU;varying vec3 vN,vV;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform float uT,uK;varying vec2 vU;varying vec3 vN,vV;
    void main(){float t=1.-vU.y,d=length(vV);
      float a=smoothstep(0.,.1,t)*(1.-smoothstep(.35,1.,t))*pow(sin(3.14159*vU.x),1.6);
      a*=smoothstep(.12,.7,abs(dot(vN,vV/d)))*smoothstep(.8,4.,d);
      a*=.62+.22*sin(vU.x*21.+uT*.13)*sin(vU.x*6.7-uT*.09)+.16*sin(vU.x*47.-t*3.+uT*.2);
      gl_FragColor=vec4(vec3(1.,.9,.74)*a*.32*uK,1.);}`});
function shaft(x,y,z,dx,dy,dz,w,L){
  const g=new THREE.Group(),d=new THREE.Vector3(dx,dy,dz).normalize();
  const geo=new THREE.PlaneGeometry(w,L,1,1).translate(0,-L/2,0);
  for(let i=0;i<3;i++){const m=new THREE.Mesh(geo,shaftMat);m.rotation.y=i*Math.PI/3;m.renderOrder=6;m.frustumCulled=false;g.add(m);}
  g.position.set(x,y,z);g.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),d);g.userData.geo=geo;return g;}
function dust(n=900,box=14){
  const p=new Float32Array(n*3),s=new Float32Array(n);for(let i=0;i<n;i++){p.set([Math.random()*box,Math.random()*box*.6,Math.random()*box],i*3);s[i]=Math.random();}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('seed',new THREE.BufferAttribute(s,1));
  const m=new THREE.ShaderMaterial({uniforms:{uT:{value:0},uC:{value:new THREE.Vector3()},uB:{value:box},uPx:{value:1}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,
    vertexShader:`attribute float seed;uniform float uT,uB,uPx;uniform vec3 uC;varying float vA;
      void main(){vec3 q=position+vec3(sin(uT*.11+seed*40.)*.6+uT*.05,-uT*(.02+.03*seed),cos(uT*.09+seed*30.)*.6);
        vec3 h=vec3(uB,uB*.6,uB);vec3 w=mod(q-uC+h*.5,h)-h*.5+uC;w.y=clamp(w.y,.05,9.);
        vec4 mv=viewMatrix*vec4(w,1.);float d=-mv.z;vA=smoothstep(.3,1.2,d)*(1.-smoothstep(4.,uB*.5,d))*(.35+.65*seed);
        gl_PointSize=clamp(uPx*(1.4+seed)*9./d,1.,5.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying float vA;void main(){vec2 c=gl_PointCoord-.5;float r=1.-smoothstep(.15,.5,length(c));gl_FragColor=vec4(vec3(1.,.86,.68)*r*vA*.5,1.);}`});
  const pts=new THREE.Points(g,m);pts.frustumCulled=false;pts.renderOrder=7;return pts;}
export function makeHaze(scene){
  let group=null;const D=dust();scene.add(D);
  return{
    async enter(name,root,k=1){if(group){group.parent?.remove(group);group.children.forEach(c=>c.userData.geo?.dispose());}
      group=new THREE.Group();group.name='haze';const fx=(await FX)[name]||{};(fx.shafts||[]).forEach(a=>group.add(shaft(...a)));shaftMat.uniforms.uK.value=k;root.add(group);},
    update(t,camPos,on,px){shaftMat.uniforms.uT.value=t;D.material.uniforms.uT.value=t;D.material.uniforms.uC.value.copy(camPos);D.material.uniforms.uPx.value=px;
      D.visible=on;if(group)group.visible=on;},
    get count(){return group?group.children.length:0;}};}
