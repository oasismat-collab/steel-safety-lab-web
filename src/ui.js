import * as THREE from 'three';
const F='"Helvetica Neue",Arial,sans-serif', W=1200;
export class Panel{
  constructor(width=1.1){this.w=width;this.c=document.createElement('canvas');this.c.width=W;this.c.height=800;this.x=this.c.getContext('2d');
    this.t=new THREE.CanvasTexture(this.c);this.t.colorSpace=THREE.SRGBColorSpace;this.t.anisotropy=4;this.t.generateMipmaps=true;
    this.mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:this.t,transparent:true,depthTest:false,toneMapped:false,fog:false}));this.mesh.renderOrder=50;this.mesh.visible=false;this.btn=[];this.hover=null;this.mesh.userData.panel=this;}
  wrap(t,font,max){const x=this.x;x.font=font;const out=[];for(const para of String(t).split('\n')){let l='';for(const w of para.split(' ')){const n=l?l+' '+w:w;if(x.measureText(n).width>max&&l){out.push(l);l=w;}else l=n;}out.push(l);}return out;}
  show(spec){this.spec=spec;this.draw();this.mesh.visible=true;}
  hide(){this.mesh.visible=false;this.btn=[];this.hover=null;this.spec=null;}
  draw(){const s=this.spec;if(!s)return;const P=56,x=this.x,iw=W-2*P;
    const bodyF=`400 ${s.small?34:40}px ${F}`,lh=s.small?46:54;
    const title=s.title?this.wrap(s.title,`700 58px ${F}`,iw):[];const body=s.body?this.wrap(s.body,bodyF,iw):[];
    let h=P;if(s.kicker)h+=50;h+=title.length*68+(title.length?14:0)+body.length*lh+(body.length?26:0);
    const rows=[];const bs=s.buttons||[];
    if(s.list){for(const b of bs){const ls=this.wrap(b.label,`600 36px ${F}`,iw-110);const sub=b.sub?this.wrap(b.sub,`400 28px ${F}`,iw-110):[];rows.push([{...b,ls,sub,h:Math.max(84,36+ls.length*44+sub.length*36)}]);}}
    else{let r=[],u=0;for(const b of bs){x.font=`600 38px ${F}`;const w=Math.max(150,x.measureText(b.label).width+64);if(u+w>iw&&r.length){rows.push(r);r=[];u=0;}r.push({...b,w,h:92});u+=w+18;}if(r.length)rows.push(r);}
    for(const r of rows)h+=r[0].h+16;h+=P-16;h=Math.ceil(h);
    if(this.c.height!==h){this.c.height=h;this.t.dispose();}
    x.clearRect(0,0,W,h);x.fillStyle='rgba(13,19,23,.94)';this.rr(0,0,W,h,26);x.fill();
    if(s.accent){x.fillStyle=s.accent;x.save();this.rr(0,0,W,h,26);x.clip();x.fillRect(0,0,W,10);x.restore();}
    let y=P;x.textBaseline='top';
    if(s.kicker){x.font=`500 32px ${F}`;x.fillStyle='#9fb2ba';x.fillText(s.kicker,P,y);y+=50;}
    x.font=`700 58px ${F}`;x.fillStyle='#f3f7f8';for(const l of title){x.fillText(l,P,y);y+=68;}if(title.length)y+=14;
    x.font=bodyF;x.fillStyle='#d5dfe2';for(const l of body){x.fillText(l,P,y);y+=lh;}if(body.length)y+=26;
    this.btn=[];for(const r of rows){let bx=P;for(const b of r){const w=s.list?iw:b.w,on=this.hover===b.id;
      x.fillStyle=on?'#ffd257':b.primary?'#f2b61c':b.on?'#2f6f8f':'#26333a';this.rr(bx,y,w,b.h,14);x.fill();if(!b.primary&&!on){x.strokeStyle='#4b5d66';x.lineWidth=2;x.stroke();}
      x.fillStyle=(on||b.primary)?'#14181a':'#eef4f5';
      if(s.list){let ty=y+18;x.font=`600 36px ${F}`;for(const l of b.ls){x.fillText(l,bx+34,ty+4);ty+=44;}x.font=`400 28px ${F}`;x.fillStyle=on?'#2c3234':'#a9bac1';for(const l of b.sub){x.fillText(l,bx+34,ty+4);ty+=36;}}
      else{x.font=`600 38px ${F}`;x.fillText(b.label,bx+(w-x.measureText(b.label).width)/2,y+27);}
      this.btn.push({id:b.id,x:bx,y,w,h:b.h});bx+=w+18;}y+=r[0].h+16;}
    this.h=h;this.mesh.scale.set(this.w,this.w*h/W,1);this.t.needsUpdate=true;}
  rr(a,b,w,h,r){const x=this.x;x.beginPath();x.roundRect(a,b,w,h,r);}
  at(uv){const px=uv.x*W,py=(1-uv.y)*this.h;return this.btn.find(b=>px>=b.x&&px<=b.x+b.w&&py>=b.y&&py<=b.y+b.h)?.id??null;}
  setHover(id){if(id!==this.hover){this.hover=id;this.draw();return true;}return false;}
}
export function label(text,{size=.3,bg='#f2b61c',fg='#14181a',round=false,wide}={}){
  const c=document.createElement('canvas'),x=c.getContext('2d');const fs=64;x.font=`700 ${fs}px ${F}`;const lines=text.split('\n');const w=round?110:Math.max(...lines.map(l=>x.measureText(l).width))+56,h=round?110:lines.length*76+36;c.width=w;c.height=h;
  x.fillStyle=bg;x.beginPath();round?x.arc(55,55,53,0,7):x.roundRect(0,0,w,h,20);x.fill();x.font=`700 ${fs}px ${F}`;x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';lines.forEach((l,i)=>x.fillText(l,w/2,round?58:18+38+i*76+3));
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,toneMapped:false,fog:false}));s.scale.set(size*w/h*(round?1:lines.length*.8+.2),size*(round?1:lines.length*.8+.2),1);s.renderOrder=40;return s;}
export function sign(lines,w,h,{bg='#f4f4f0',fg='#16191a',head,headBg='#b3221d',font=64}={}){
  const c=document.createElement('canvas');c.width=512;c.height=Math.round(512*h/w);const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,c.width,c.height);let y=24;
  if(head){x.fillStyle=headBg;x.fillRect(0,0,512,font*1.5);x.fillStyle='#fff';x.font=`700 ${font}px ${F}`;x.textAlign='center';x.textBaseline='middle';x.fillText(head,256,font*.78);y=font*1.5+20;}
  x.fillStyle=fg;x.textAlign='left';x.textBaseline='top';for(const l of lines){x.font=`600 ${font*.62}px ${F}`;x.fillText(l,28,y);y+=font*.86;}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,color:0x8c8a86}));m.userData.sign=true;return m;}
