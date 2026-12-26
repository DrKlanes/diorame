const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/arTable-BMFnBDYS.js","assets/three-DzOb8X1e.js","assets/index-C2g3ubOM.js","assets/react-Dp8UUQdH.js","assets/index-VxM5DLJk.css","assets/sendLazy-Cnav0HMz.js","assets/DioramaViewer-DwS3DWm8.js","assets/diorRender-BNZfaA4F.js","assets/inknut-antiqua-latin-700-normal-CR_W7426.js","assets/viewerEngine-D0l-pKuH.js","assets/layerCanvas-DD5lorKd.js","assets/wakeKeeper-C17av2dt.js","assets/sendInWindow-BuofR0wk.js"])))=>i.map(i=>d[i]);
import{ek as kt,el as St,em as jt,en as Ot,eo as Ct,ep as At,V as ne,eq as It,X as zt,a3 as Tt,aX as Et,aY as Pt,av as H,a7 as ke,ap as K,ab as et,a8 as _t,ec as Dt,g as ue,_ as Rt}from"./index-C2g3ubOM.js";import{j as x,r as R}from"./react-Dp8UUQdH.js";import{d as tt,e as Fe,S as Y,C as Oe,R as Ie,i as ze,b as Ut,h as Le,j as Bt,U as Ft,k as Lt}from"./sendLazy-Cnav0HMz.js";import{p as Nt,u as nt,V as Vt,S as Ht}from"./DioramaViewer-DwS3DWm8.js";import{stateOf as Re,byZ as Wt}from"./diorRender-BNZfaA4F.js";import{a as Gt,l as Xt}from"./layerCanvas-DD5lorKd.js";import{d as qt}from"./viewerEngine-D0l-pKuH.js";const W=5,J=16/60;function Kt(e){const t=Re(e),n=e.postProcessingEnabled;if(!t.fxMasterEnabled||n?.livingInk!==!0)return null;const{force:a,mark:s}=kt(t,0);return{force:a,mark:s}}function at(e,t,n,{force:a,mark:s}){const i=St(e,t),o=n/W*Math.PI/2,r=new Float32Array(e.m),l=new Float32Array(e.m);jt(e,i*n*J,i*W*J,a,s,Math.sin(o)/(Math.sin(o)+Math.cos(o)),r,l);const u=Array.from({length:2*Ot+2*e.m},()=>({x:0,y:0}));return Ct(e,r,l,u),u}const Yt=(e,t)=>e.th/2*(1+.32*t)*(1+.23*t),ha=e=>Math.floor(e/J+.5)%W,X=(e,t)=>{const n=document.createElement("canvas");return n.width=Math.max(1,e),n.height=Math.max(1,t),n},F=e=>{e.width=e.height=0};function ot(e){const t=e.width,n=e.height,a=X(t,n),s=a.getContext("2d");s.drawImage(e,0,0),s.globalCompositeOperation="destination-over";for(let o=0;o<5;o++)s.drawImage(o?a:e,0,0);let i=e;for(let o=2;o<=256&&Math.min(t,n)/o>=1;o*=2){const r=X(Math.round(t/o),Math.round(n/o)),l=r.getContext("2d");l.imageSmoothingQuality="high",l.drawImage(i,0,0,r.width,r.height);for(let u=0;u<3;u++){const c=X(r.width,r.height);c.getContext("2d").drawImage(r,0,0),l.drawImage(c,0,0),F(c)}s.drawImage(r,0,0,t,n),i!==e&&F(i),i=r}return i!==e&&F(i),s.fillStyle="#404040",s.fillRect(0,0,t,n),a}const ge=e=>({pack:Math.floor(e/3),channel:e%3}),xe=ge(W),Te=xe.pack+1,Zt=4.5/255,Ne=e=>[1,3,5].map(t=>parseInt(e.slice(t,t+2),16)*(1-Zt)),Me=e=>!e.isEraser;function Ve(e){const t=new Set(e.filter(Me).map(a=>a.color.toLowerCase())),[n]=t;return t.size===1&&/^#[0-9a-f]{6}$/.test(n)?n:null}function Qt(e,t,n){const a=new Map,s=[];for(const f of t){const d=At(f);if(d){a.set(f,d);continue}if(f.type==="image"||f.isDrawInside&&a.size)return null;s.push(f)}const i=e.layerRenderModes?.[n]!=="grad"||Jt(e,n),o=i&&Ve([...a.keys()]);if(!o)return null;const r=s.some(f=>f.isDrawInside)?[]:s.filter(f=>Me(f)&&f.color.toLowerCase()===o),l=new Set([...a.keys(),...r]),u=s.filter(f=>!l.has(f)),c=Ve(u);return{bases:a,front:l,still:u,tint:o,under:c,cost:c||!u.some(Me)?Te/2:(Te+1)/2}}const Jt=(e,t)=>e.layerGradParams?.[t]?.gradType==="fade";function en(e,t,n,a){let s=e.x,i=e.y,o=e.x+e.w,r=e.y+e.h;const l=ne(e.z),u=(c,f,d)=>c-d>=s&&c+d<=o&&f-d>=i&&f+d<=r;for(const c of t.bases.values()){const f=Yt(c,n.force);if(!(u(c.minX,c.minY,f)&&u(c.maxX,c.maxY,f)))for(let d=0;d<W;d++)for(const p of at(c,l,d,n))s=Math.min(s,p.x-2),i=Math.min(i,p.y-2),o=Math.max(o,p.x+2),r=Math.max(r,p.y+2)}return a&&(s=Math.max(s,a.x),i=Math.max(i,a.y),o=Math.min(o,a.x+a.w),r=Math.min(r,a.y+a.h)),{z:e.z,x:s,y:i,w:o-s,h:r-i}}function tn(e,t,n,a,s,i,o){const r=ne(t.z),l=i/t.w,u=new Map([...a.bases].map(([$,O])=>[$,s.force*It(O.th*l)]));if(![...u.values()].some($=>$>0))return null;const c=($,O,S)=>{const I=a.bases.get($);return I?{...$,color:S,points:at(I,r,O,{...s,force:u.get($)})}:{...$,color:S}},f=$=>$.getContext("2d").getImageData(0,0,i,o).data,d=Array.from({length:Te},()=>new ImageData(i,o));for(const $ of d)new Uint32Array($.data.buffer).fill(4278190080);const p=e.shapesByZ.get(t.z),y=Gt(e,t.z,n,t,i,o);for(let $=0;$<W;$++){const O=f(y.paint(p.map(z=>a.front.has(z)?c(z,$,"#ffffff"):z.isEraser?z:{...z,color:"#000000"}))),{pack:S,channel:I}=ge($),P=d[S].data;for(let z=0;z<O.length;z+=4)O[z]&&(P[z+I]=O[z]*O[z+3]/246)}let w=null;if(a.still.some(Me)){const $=y.paint(a.still),O=f($),S=d[xe.pack].data;for(let I=0;I<O.length;I+=4)S[I+xe.channel]=O[I+3];w=a.under?Ne(a.under):He($,0,0,i,o)}y.release();let j=i,M=o,g=-1,b=-1;for(let $=0,O=0;$<o;$++)for(let S=0;S<i;S++,O+=4)d.some(({data:I})=>I[O]>12||I[O+1]>12||I[O+2]>12)&&(S<j&&(j=S),S>g&&(g=S),$<M&&(M=$),b=$);if(g<0)return w instanceof HTMLCanvasElement&&F(w),null;j=Math.max(0,j-2),M=Math.max(0,M-2);const v=Math.min(i,g+3)-j,E=Math.min(o,b+3)-M,h=t.w/i,m=t.h/o;if(w instanceof HTMLCanvasElement){const $=He(w,j,M,v,E);F(w),w=ot($),F($)}const A={packs:d.map($=>{const O=X(v,E);return O.getContext("2d").putImageData($,-j,-M),O}),still:w,ink:Ne(a.tint)};return{sheets:A,outline:nn(A),x:t.x+j*h,y:t.y+M*m,w:v*h,h:E*m}}function He(e,t,n,a,s){const i=X(a,s);return i.getContext("2d").drawImage(e,-t,-n),i}function nn({packs:e,still:t}){const{width:n,height:a}=e[0],s=Math.min(1,384/Math.max(n,a)),i=X(Math.round(n*s),Math.round(a*s)),o=i.getContext("2d");o.imageSmoothingQuality="high";const[r,l]=[e[0],e[xe.pack]].map(c=>(o.drawImage(c,0,0,i.width,i.height),o.getImageData(0,0,i.width,i.height).data)),u=o.createImageData(i.width,i.height);for(let c=0;c<r.length;c+=4)u.data[c+3]=t?255-(255-r[c])*(255-l[c+xe.channel])/255:r[c];return o.putImageData(u,0,0),i}function an({packs:e,still:t}){for(const n of[...e,t])n instanceof HTMLCanvasElement&&F(n)}const Ee="nothing to stand",We=2048,on=16e6;async function rn(e,t=()=>!0,n=on,a=null){const s={...Re(e),isOnionSkinEnabled:!1,isAnimationMode:!1};await zt(s.images);const i=Wt(s.shapes),o=[...i.keys()].sort((b,v)=>v-b),r=Nt(s,i,o);if(!r.length)throw new Error(Ee);const l=r.map(b=>a?Qt(s,i.get(b.z),ne(b.z)):null),u=r.map((b,v)=>{const E=l[v];return a&&E?en(b,E,a,s.format?.rect??null):b}),c=Math.sqrt(n/u.reduce((b,v)=>b+v.w*v.h,0)),f=Math.max(...u.map(b=>b.w*b.h)),d=b=>Math.min(c*Math.min(3,(f/(b.w*b.h))**.25),We/b.w,We/b.h),p=u.reduce((b,v,E)=>b+v.w*v.h*d(v)**2*(l[E]?.cost??1),0),y=Math.min(1,Math.sqrt(n/p)),w=[];for(const[b,v]of u.entries()){const E=d(v)*y,h=Math.max(1,Math.round(v.w*E)),m=Math.max(1,Math.round(v.h*E)),A={state:s,shapesByZ:i,sortedZs:o},$=o.map(ne).filter(z=>z!==ne(v.z)),O=l[b],S=a&&O?tn(A,v,$,O,a,h,m):null,I=ne(v.z),P=S?{index:I,canvas:S.outline,sheets:S.sheets,x:S.x,y:S.y,w:S.w,h:S.h}:{index:I,canvas:Xt(A,v.z,$,v,h,m),x:v.x,y:v.y,w:v.w,h:v.h};if(w.push(s.layerPositions?{...P,position:Tt(s.layerPositions,I)}:P),await new Promise(z=>setTimeout(z,0)),!t())throw rt(w),new Error("superseded")}if(sn(w),!w.length)throw new Error(Ee);const j=Math.min(...w.map(b=>b.x)),M=Math.min(...w.map(b=>b.y)),g={x:j,y:M,w:Math.max(...w.map(b=>b.x+b.w))-j,h:Math.max(...w.map(b=>b.y+b.h))-M};return{layers:w,box:g}}function rt(e){for(const t of e)F(t.canvas),t.sheets&&an(t.sheets)}function sn(e){for(let t=e.length-1;t>=0;t--){const n=e[t],a=n.canvas.width,s=n.canvas.height;if(n.sheets)continue;const i=n.canvas.getContext("2d").getImageData(0,0,a,s).data;let o=a,r=s,l=-1,u=-1;for(let p=0;p<s;p++)for(let y=0;y<a;y++)i[(p*a+y)*4+3]>12&&(y<o&&(o=y),y>l&&(l=y),p<r&&(r=p),u=p);if(l<0){F(n.canvas),e.splice(t,1);continue}o=Math.max(0,o-2),r=Math.max(0,r-2),l=Math.min(a,l+3),u=Math.min(s,u+3);const c=document.createElement("canvas");c.width=l-o,c.height=u-r,c.getContext("2d").drawImage(n.canvas,-o,-r),F(n.canvas),n.canvas=c;const f=n.w/a,d=n.h/s;n.x+=o*f,n.y+=r*d,n.w=c.width*f,n.h=c.height*d}}function st(e){const t=Re(e),n=qt(t,{grunge:!0,particles:!0,wiggle:!0,vignette:!1});return{grunge:(n.grunge??.5)>=.8?.65:.35,motes:n.particles}}const L=12,we=4,be=.4,Ce={x:0,y:0};function ln(e,t){return Pt(`layer-${e}`,t%(L*we),.5,1,!1,1,Ce,!0),{x:Ce.x/800,y:Ce.y/800}}function cn(e,t,n,a){const s=f=>{const d=Math.sin((a+n*7)*123.456+f)*1e4;return d-Math.floor(d)},i=Math.hypot(e.w,e.h),o=i*1.3/Math.min(t.width,t.height),r=s(1)*Math.PI*2,l=i*.13,u=o*(s(4)>.5?1:-1),c=o*(s(5)>.5?1:-1);return[Math.cos(r)*u,Math.sin(r)*u,-Math.sin(r)*c,Math.cos(r)*c,e.x+e.w/2+(s(2)-.5)*2*l,e.y+e.h/2+(s(3)-.5)*2*l]}const me=1/14;function un(e,t,n){const a=Math.max(e.width,e.height),s=a/1400,i=e.width+a*.25,o=e.height+a*.12,r=e.depth+a*.35;return Et(n).map((l,u)=>{const c=l.rotation,f=Math.cos(c),d=Math.sin(c),p=t.type==="circle"?Array.from({length:14},(y,w)=>[Math.cos(w*Math.PI/7),Math.sin(w*Math.PI/7)]):t.type==="square"?[[-1,-1],[1,-1],[1,1],[-1,1]]:l.strokeShape.map(y=>[y.x,y.y]);return{x:l.x/3e3*i,y:o/2+l.y/2e3*o,z:(l.z/2500+.5)*r,dx:l.vx*a*.5,dy:l.vy*a*.5+a*.03,r:l.r*t.size*s,grey:(l.shade<.5?Math.floor(l.shade*4)*30:195+Math.floor((l.shade-.5)*4)*40)/255,phase:u*.618034%1,outline:p.map(([y,w])=>[y*f-w*d,y*d+w*f])}})}function fn(e,t){const n=(t/L+e.phase)%1;return{x:e.x+e.dx*(n-.5),y:Math.max(e.r,e.y+e.dy*(n-.5)),size:Math.max(1e-4,Math.min(1,n/me,(1-n)/me))}}function hn(e){return[0,...[-e.phase+me,1-e.phase-me,1-e.phase-1e-4,1-e.phase,1-e.phase+me].map(n=>n*L).filter(n=>n>0&&n<L),L]}const dn=e=>Math.round(40+70*e.intensity),Ge=new WeakMap;function mn(e){let t=Ge.get(e);if(t!==void 0)return t;t=0;const n=e.box.x+e.box.w/2,a=e.box.y+e.box.h*.75;for(const s of e.layers){if(s.y+s.h<a)continue;const i=document.createElement("canvas"),o=i.width=96,r=i.height=96,l=i.getContext("2d",{willReadFrequently:!0});l.drawImage(s.canvas,0,0,o,r);const u=l.getImageData(0,0,o,r).data;for(let c=0;c<o*r;c++)u[c*4+3]>60&&s.y+(Math.floor(c/o)+.5)/r*s.h>a&&(t=Math.max(t,Math.abs(s.x+(c%o+.5)/o*s.w-n)))}return Ge.set(e,t),t}function pn(e,t,n){const a=t/Math.max(e.box.w,e.box.h),s=c=>c.position??c.index,i=e.layers.map(s),o=Math.min(...i),r=Math.max(...i)-o,l=r?n*t:0;return{planes:e.layers.map((c,f)=>({layer:f,cx:(c.x+c.w/2-e.box.x-e.box.w/2)*a,cy:(e.box.y+e.box.h-c.y-c.h/2)*a,z:r?((s(c)-o)/r-.5)*l:0,w:c.w*a,h:c.h*a})),width:e.box.w*a,height:e.box.h*a,depth:l,foot:mn(e)*a}}const Xe=.45,gn=.73,xn=e=>({x:Math.sin(e*Math.PI/180)*Xe,z:-Math.cos(e*Math.PI/180)*Xe}),yn=[{from:-1,full:0,to:.07,blur:.011,weight:1},{from:0,full:.07,to:.4,blur:.03,weight:.72},{from:.07,full:.4,to:1.5,blur:.065,weight:.5}],$e=(e,t)=>{const n=document.createElement("canvas");return n.width=Math.max(1,Math.round(e)),n.height=Math.max(1,Math.round(t)),n},qe=new WeakMap;function it(e){let t=qe.get(e);if(!t){const n=Math.min(1,384/Math.max(e.width,e.height));t=$e(e.width*n,e.height*n);const a=t.getContext("2d");a.imageSmoothingQuality="high",a.drawImage(e,0,0,t.width,t.height),a.globalCompositeOperation="source-in",a.fillRect(0,0,t.width,t.height),qe.set(e,t)}return t}const wn=e=>({...e,layers:e.layers.map(t=>({...t,canvas:it(t.canvas)}))});function bn(e,t,n,a){const s=Math.max(t.width,t.height),i=s*.2,o=t.planes.map(g=>g.z),r=-t.width/2+Math.min(0,a.x)*t.height-i,l=t.width+Math.abs(a.x)*t.height+i*2,u=Math.min(...o)+Math.min(0,a.z)*t.height-i,c=Math.max(...o)+Math.max(0,a.z)*t.height+i-u,f=n/Math.max(l,c),d=Math.round(l*f),p=Math.round(c*f),y=new Float32Array(d*p).fill(1);for(const g of yn){const b=Math.max(1,Math.round(g.blur*s*f)),v=$e(d,p).getContext("2d",{willReadFrequently:!0});for(const m of t.planes){const A=it(e.layers[m.layer].canvas),$=$e(A.width,A.height),O=$.getContext("2d"),S=m.cy+m.h/2,I=T=>(S-T*s)/m.h*A.height;if((S-m.h)/s>g.to||S/s<g.from){F($);continue}O.drawImage(A,0,0),O.globalCompositeOperation="destination-in";const P=O.createLinearGradient(0,I(g.to),0,I(g.from)),z=(g.to-g.full)/(g.to-g.from);P.addColorStop(0,"rgba(0,0,0,0)"),P.addColorStop(z,"#000"),P.addColorStop(1,g.from<0?"#000":"rgba(0,0,0,0)"),O.fillStyle=P,O.fillRect(0,0,$.width,$.height);const G=m.h/A.height*f;v.setTransform(m.w/A.width*f,0,-a.x*G,-a.z*G,(m.cx-m.w/2+a.x*S-r)*f,(m.z+a.z*S-u)*f),v.drawImage($,0,0),F($)}const E=v.getImageData(0,0,d,p).data;F(v.canvas);let h=new Float32Array(d*p);for(let m=0;m<h.length;m++)h[m]=E[m*4+3]/255;for(let m=0;m<3;m++)h=Ke(Ke(h,d,p,b),p,d,b);for(let m=0;m<h.length;m++)y[m]*=1-h[m]*g.weight*gn}const w=$e(d,p),j=w.getContext("2d"),M=j.createImageData(d,p);for(let g=0;g<y.length;g++)M.data[g*4+3]=(1-y[g])*255;return j.putImageData(M,0,0),{canvas:w,x:r,z:u,w:l,d:c}}function Ke(e,t,n,a){const s=new Float32Array(t*n),i=2*a+1;for(let o=0;o<n;o++){let r=0;const l=o*t;for(let u=0;u<=a&&u<t;u++)r+=e[l+u];for(let u=0;u<t;u++)s[u*n+o]=r/i,u+a+1<t&&(r+=e[l+u+a+1]),u-a>=0&&(r-=e[l+u-a])}return s}const he=3,te=(e,t,n)=>new Promise((a,s)=>e.toBlob(i=>i?a(i):s(new Error("no memory for a texture")),t,n));function lt(e){const t=X(e.width,e.height),n=e.getContext("2d").getImageData(0,0,t.width,t.height),a=n.data;for(let s=0;s<a.length;s+=4)a[s]=a[s+1]=a[s+2]=a[s+3],a[s+3]=255;return t.getContext("2d").putImageData(n,0,0),t}async function ct(e,t,n){if(e.sheets)return kn(e,e.sheets,t,n);const a=e.canvas,s=a.width,i=a.height,o=ot(a),r=lt(a),l=r.getContext("2d").getImageData(0,0,s,i).data;let u=!0;for(let f=0;u&&f<l.length;f+=4)u=l[f]>=250;const c={color:await te(o,"image/jpeg",.93),alpha:u?null:await te(r,"image/png"),dirt:n?await ut(e,t,s,i,f=>Mn(f,o,r,n.level),n):[]};return F(o),F(r),c}async function $n(e){const t=X(e.naturalWidth,e.naturalHeight);t.getContext("2d").drawImage(e,0,0);const n=await ct({index:0,canvas:t,x:0,y:0,w:1,h:1},{x:0,y:0,w:1,h:1},null);return F(t),{color:n.color,alpha:n.alpha}}async function ut(e,t,n,a,s,i){const o=Math.max(1,n>>1),r=Math.max(1,a>>1),l=p=>{const y=X(o,r).getContext("2d",{willReadFrequently:!0});p(y);const{data:w}=y.getImageData(0,0,o,r);return F(y.canvas),w},u=s(p=>l(y=>y.drawImage(p,0,0,o,r))),c=o/e.w,f=r/e.h,d=[];for(let p=0;p<he;p++){const y=l(g=>{g.setTransform(c,0,0,f,-e.x*c,-e.y*f),g.transform(...cn(t,i.picture,e.index,p)),g.drawImage(i.picture,-i.picture.width/2,-i.picture.height/2)}),w=X(o,r),j=w.getContext("2d"),M=j.createImageData(o,r);for(let g=0;g<u.length;g++)M.data[g*4]=M.data[g*4+1]=M.data[g*4+2]=u[g]*Math.max(0,1-y[g*4]/127.5),M.data[g*4+3]=255;j.putImageData(M,0,0),d.push(await te(w,"image/jpeg",.85)),F(w)}return d}const ft=e=>e<.5?1:(1-e)/e;function Mn(e,t,n,a){const s=e(t),i=e(n),o=new Float32Array(s.length/4);for(let r=0;r<o.length;r++)o[r]=i[r*4]*a*ft((s[r*4]+s[r*4+1]+s[r*4+2])/765);return o}function vn(e,{packs:t,still:n,ink:a},s){const i=t.map(e),o=(d,p=0)=>(d[p]+d[p+1]+d[p+2])/765,r=o(a),l=n instanceof HTMLCanvasElement?e(n):null,u=n&&!l?o(n):0,c=ge(W),f=new Float32Array(i[0].length/4).fill(1/0);for(let d=0;d<W;d++){const{pack:p,channel:y}=ge(d);for(let w=0,j=0;w<f.length;w++,j+=4){const M=i[p][j+y]/255,g=(1-M)*i[c.pack][j+c.channel]/255,b=M+g;f[w]=Math.min(f[w],b?b*255*s*ft((M*r+g*(l?o(l,j):u))/b):0)}}return f}async function kn(e,t,n,a){const{packs:s,still:i,ink:o}=t,{width:r,height:l}=s[0];return{color:i instanceof HTMLCanvasElement?await te(i,"image/jpeg",.93):i,alpha:null,dirt:a?await ut(e,n,r,l,u=>vn(u,t,a.level),a):[],ink:{packs:await Promise.all(s.map(u=>te(u,"image/png"))),tint:o}}}function ht(e){return new Promise(t=>{const n=new Image;n.onload=()=>t(n),n.onerror=()=>t(null),window.setTimeout(()=>t(null),8e3),n.src=e})}async function Sn(e){const t=await ht("/viewer/grunge.webp");if(!t)return null;const n=document.createElement("canvas");return n.width=2048,n.height=Math.round(t.naturalHeight*2048/t.naturalWidth),n.getContext("2d").drawImage(t,0,0,n.width,n.height),{picture:n,level:e}}const jn=()=>ht("/viewer/table-stamp.webp"),On={Rosa:[230,111,177],Azul:[66,97,161],Acento:[154,15,248]},Cn={Rosa:2e-4,Azul:4e-4,Acento:6e-4},pe=(e,t,n,a,s)=>({ink:e,at:[[t-a/2,n+s/2],[t+a/2,n+s/2],[t+a/2,n-s/2],[t-a/2,n-s/2]]}),dt=(e,t,n,a)=>({ink:e,at:Array.from({length:20},(s,i)=>[t+Math.cos(i*Math.PI/10)*a,n-Math.sin(i*Math.PI/10)*a])}),An=(e,t,n,a,s)=>Array.from({length:28},(i,o)=>{const r=(l,u)=>[t+Math.cos(l*Math.PI/14)*u,n-Math.sin(l*Math.PI/14)*u];return{ink:e,at:[r(o,a-s/2),r(o,a+s/2),r(o+1,a+s/2),r(o+1,a-s/2)]}}),Pe=(e,t)=>[...e.map(n=>({ink:"Rosa",at:n.at.map(([a,s])=>[a+t,s+t*.7])})),...e];function mt(e,t,n,a){return[...Pe([...An("Azul",e,t,n,a),pe("Azul",e,t,n*3.4,a),pe("Azul",e,t,a,n*3.4)],a*.9),dt("Acento",e,t,n*.34)]}function pt(e){const t=Math.max(e.width,e.height),n=t*.02,a=t*.004,s=t*.05,i=t*.018,o=Math.min(e.width/2,Math.max(e.foot,t*.25))+n,r=Math.max(...e.planes.map(c=>c.z))+n,l=(c,f,d)=>[pe("Azul",c*(o+i+s/2),f,s,a),pe("Azul",c*o,f+d*(i+s/2),a,s)],u=t*.126;return{front:[...Pe([...l(-1,r,1),...l(1,r,1)],a*.9),...mt(o-t*.045,r+t*.045,t*.014,a*.8)],back:Pe([...l(-1,-n,-1),...l(1,-n,-1)],a*.9),tick:[-1,1].map(c=>pe("Azul",c*(o+i+s*.2),0,s*.4,a*.7)),stamp:{x:-o+t*.02+u/2,z:r+t*.055,w:u,h:u*.638,turn:.035},half:o,margin:n}}function da(e){const t=pt(e),n=Math.min(...e.planes.map(r=>r.z)),a=Math.max(...e.planes.map(r=>r.z)),s=Math.max(e.width,e.height)*.0045,i=[];for(let r=-Math.floor(t.half/.05)*.05;r<=t.half;r+=.05)for(let l=-Math.floor((t.margin-n)/.05)*.05;l<=a+t.margin;l+=.05)Math.hypot(r,l)>.03&&i.push(dt("Azul",r,l,s*.6));const o=r=>({...r,at:r.at.map(([l,u])=>[l,u+n])});return[...i,...t.front.slice(0,8),...t.back.map(o),...mt(0,0,.014,s)]}const In=Uint32Array.from({length:256},(e,t)=>{let n=t;for(let a=0;a<8;a++)n=n&1?3988292384^n>>>1:n>>>1;return n}),zn=e=>{let t=-1;for(let n=0;n<e.length;n++)t=In[(t^e[n])&255]^t>>>8;return~t>>>0};function Tn(e){const t=[],n=[],a=new TextEncoder;let s=0;const i=(u,c,f,d,p,y,w)=>{const j=new Uint8Array(c+d.length+f),M=new DataView(j.buffer),g=w?2:0;return M.setUint32(0,u,!0),w&&M.setUint16(4,20,!0),M.setUint16(4+g,20,!0),M.setUint16(12+g,23073,!0),M.setUint32(14+g,y,!0),M.setUint32(18+g,p.length,!0),M.setUint32(22+g,p.length,!0),M.setUint16(26+g,d.length,!0),M.setUint16(28+g,f,!0),j.set(d,c),f&&(M.setUint16(c+d.length,6534,!0),M.setUint16(c+d.length+2,f-4,!0)),j};for(const[u,c]of e){const f=a.encode(u),d=zn(c);let p=(64-(s+30+f.length)%64)%64;p&&p<4&&(p+=64);const y=i(67324752,30,p,f,c,d,!1),w=i(33639248,46,0,f,c,d,!0);new DataView(w.buffer).setUint32(42,s,!0),t.push(y,c),n.push(w),s+=y.length+c.length}const o=n.reduce((u,c)=>u+c.length,0),r=new Uint8Array(22),l=new DataView(r.buffer);return l.setUint32(0,101010256,!0),l.setUint16(8,e.length,!0),l.setUint16(10,e.length,!0),l.setUint32(12,o,!0),l.setUint32(16,s,!0),new Blob([...t,...n,r],{type:"model/vnd.usdz+zip"})}const C=e=>Number(e.toFixed(6)).toString(),gt=1e-4;function Ye(e,t){const n=-e.w/2,a=e.w/2,s=-e.h/2,i=e.h/2,o=e.cx,r=e.cy-t.height/2,l=t.width/2,u=t.height/2,c=gt,f=[[o+n,r+s],[o+a,r+s],[o+a,r+i],[o+n,r+i]],d=[[-l,-u],[-l+c,-u],[-l,-u+c],[l,u],[l-c,u],[l,u-c]],p=[...f,...f,...d],y=[[0,0],[1,0],[1,1],[0,1],[0,0],[1,0],[1,1],[0,1],...d.map(()=>[0,0])],w=p.map((j,M)=>M>=4&&M<8?"(0, 0, -1)":"(0, 0, 1)");return`def Mesh "Recorte" (
			prepend apiSchemas = ["MaterialBindingAPI"]
		)
		{
			uniform bool doubleSided = 0
			uniform token subdivisionScheme = "none"
			float3[] extent = [(${C(-l)}, ${C(-u)}, 0), (${C(l)}, ${C(u)}, 0)]
			int[] faceVertexCounts = [3, 3, 3, 3, 3, 3]
			int[] faceVertexIndices = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 8, 9, 10, 11, 12, 13]
			point3f[] points = [${p.map(j=>`(${C(j[0])}, ${C(j[1])}, 0)`).join(", ")}]
			normal3f[] normals = [${w.join(", ")}] (
				interpolation = "vertex"
			)
			texCoord2f[] primvars:st = [${y.map(j=>`(${j[0]}, ${j[1]})`).join(", ")}] (
				interpolation = "vertex"
			)
			rel material:binding = </Diorama/Materiales/M${e.layer}>
		}`}function Ze(e,t,n,a){const s=e.cx,i=e.cy-t.height/2,o=t.width/2,r=t.height/2,l=gt;return[1,-1].map(u=>{const c=C(u*a),d=[...[[s-e.w/2,i-e.h/2],[s+e.w/2,i-e.h/2],[s+e.w/2,i+e.h/2],[s-e.w/2,i+e.h/2]],[-o,-r],[-o+l,-r],[-o,-r+l],[o,r],[o-l,r],[o,r-l]];return`			def Mesh "${u>0?"Cara":"Dorso"}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${C(-o)}, ${C(-r)}, ${c}), (${C(o)}, ${C(r)}, ${c})]
				int[] faceVertexCounts = [3, 3, 3, 3]
				int[] faceVertexIndices = [${u>0?"0, 1, 2, 0, 2, 3, 4, 5, 6, 7, 8, 9":"0, 2, 1, 0, 3, 2, 4, 6, 5, 7, 9, 8"}]
				point3f[] points = [${d.map(p=>`(${C(p[0])}, ${C(p[1])}, ${c})`).join(", ")}]
				normal3f[] normals = [${d.map(()=>`(0, 0, ${u})`).join(", ")}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0)] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${n}>
			}`}).join(`
`)}function En(e,t){const n=Math.round(L/be);return(e+t+(Math.floor(e/he)%2&&e<n-he?e%he:0))%he}function Pn(e,t){const n=Math.round(L/be),a=[];for(let s=0;s<n;s++){const i=En(s,t)===e?"(1, 1, 1)":`(${re}, ${re}, ${re})`;a.push([s*be,i],[(s+1)*be-1/ee,i])}return a}const re=1e-4;function _n(e){const t="(0, 0, 0)",n="(0, -1000, 0)",a="(1, 1, 1)",s=`(${re}, ${re}, ${re})`,i=1/ee,o=[[0,t]],r=[[0,e?s:a]];for(let l=e;l*J<L+J/2;l+=W){const u=(l-.5)*J,c=u+J;u>0&&(o.push([u-2*i,t],[u-i,n],[u,t]),r.push([u-2*i,s],[u-i,a])),c<L&&(o.push([c,t],[c+i,n],[c+2*i,t]),r.push([c+i,a],[c+2*i,s]))}return o.push([L,t]),r.push([L,e?s:a]),{at:o,size:r}}function Z(e,t,n,a="r"){const s=`/Diorama/Materiales/${e}`,i=(o,r,l,u)=>`
			def Shader "${o}"
			{
				uniform token info:id = "UsdUVTexture"
				asset inputs:file = @texturas/${r}@
				float2 inputs:st.connect = <${s}/UV.outputs:result>
				token inputs:sourceColorSpace = "${l}"
				token inputs:wrapS = "clamp"
				token inputs:wrapT = "clamp"
				${u}
			}`;return`
		def Material "${e}"
		{
			token outputs:surface.connect = <${s}/Base.outputs:surface>
			def Shader "Base"
			{
				uniform token info:id = "UsdPreviewSurface"
				color3f inputs:diffuseColor = (0, 0, 0)
				color3f inputs:emissiveColor${typeof t=="string"?`.connect = <${s}/Color.outputs:rgb>`:` = (${(t??[0,0,0]).map(o=>C(yt(o/255))).join(", ")})`}
				float inputs:opacity${n?`.connect = <${s}/Alfa.outputs:${a}>`:" = 1"}
				int inputs:useSpecularWorkflow = 1
				color3f inputs:specularColor = (0, 0, 0)
				float inputs:roughness = 1
				float inputs:ior = 1
				token outputs:surface
			}
			def Shader "UV"
			{
				uniform token info:id = "UsdPrimvarReader_float2"
				string inputs:varname = "st"
				float2 outputs:result
			}${typeof t=="string"?i("Color",t,"sRGB","float3 outputs:rgb"):""}${n?i("Alfa",n,"raw",`float outputs:${a}`):""}
		}`}const ee=60,ae=(e,t,n)=>`${e} ${t}.timeSamples = { ${n.map(([a,s])=>`${C(a*ee)}: ${s}`).join(", ")} }`;function Dn(e,t){const n=[];for(let a=0;a<L*we;a++){const s=ln(e,a),i=`(${C(s.x*t)}, ${C(s.y*t)}, 0)`;n.push([a/we,i],[(a+1)/we-1/ee,i])}return n}const Rn=(e,t)=>`
		def Material "${e}"
		{
			token outputs:surface.connect = </Diorama/Materiales/${e}/S.outputs:surface>
			def Shader "S"
			{
				uniform token info:id = "UsdPreviewSurface"
				color3f inputs:diffuseColor = (0, 0, 0)
				color3f inputs:emissiveColor = (${t})
				int inputs:useSpecularWorkflow = 1
				color3f inputs:specularColor = (0, 0, 0)
				float inputs:roughness = 1
				token outputs:surface
			}
		}`,xt=e=>`Mota${Math.round(e*255)}`,yt=e=>e<=.04045?e/12.92:((e+.055)/1.055)**2.4;function Un(e,t){const n=e.outline.length,a=[...e.outline,...e.outline].map(([o,r])=>`(${C(o*e.r)}, ${C(r*e.r)}, 0)`),s=(o,r)=>Array.from({length:n-2},(l,u)=>r?[o,o+u+2,o+u+1]:[o,o+u+1,o+u+2]).flat(),i=hn(e).map(o=>({t:o,...fn(e,o===L?L-1e-6:o)}));return`		def Xform "Mota${t}"
		{
			${ae("double3","xformOp:translate",i.map(o=>[o.t,`(${C(o.x)}, ${C(o.y)}, ${C(e.z)})`]))}
			${ae("double3","xformOp:scale",i.map(o=>[o.t,`(${C(o.size)}, ${C(o.size)}, ${C(o.size)})`]))}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:scale"]
			def Mesh "G" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${C(-2*e.r)}, ${C(-2*e.r)}, 0), (${C(2*e.r)}, ${C(2*e.r)}, 0)]
				int[] faceVertexCounts = [${Array(2*(n-2)).fill(3).join(", ")}]
				int[] faceVertexIndices = [${[...s(0,!1),...s(n,!0)].join(", ")}]
				point3f[] points = [${a.join(", ")}]
				normal3f[] normals = [${a.map((o,r)=>r<n?"(0, 0, 1)":"(0, 0, -1)").join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${xt(e.grey)}>
			}
		}`}const wt={Papel:[255,255,255],Canto:[212,212,212],Tinta:[26,26,26],Gris:[140,140,140],Claro:[205,205,205],Morado:[154,15,249],Lavanda:[241,228,255],...On},oe=4;function Bn(){const e=document.createElement("canvas");e.width=e.height=256;const t=e.getContext("2d");return Object.values(wt).forEach((n,a)=>{t.fillStyle=`rgb(${n.join(",")})`,t.fillRect(a%oe*64,Math.floor(a/oe)*64,64,64)}),te(e,"image/jpeg",1)}function _e(e,t){const n=t.flatMap(r=>r.at),a=r=>`(${r.map(C).join(", ")})`,s=r=>{const l=Object.keys(wt).indexOf(r);return`(${(l%oe+.5)/oe}, ${1-(Math.floor(l/oe)+.5)/oe})`};let i=0;const o=t.flatMap(r=>{const l=i;return i+=r.at.length,Array.from({length:r.at.length-2},(u,c)=>[l,l+c+1,l+c+2]).flat()});return`			def Mesh "${e}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [${a([0,1,2].map(r=>Math.min(...n.map(l=>l[r]))))}, ${a([0,1,2].map(r=>Math.max(...n.map(l=>l[r]))))}]
				int[] faceVertexCounts = [${Array(o.length/3).fill(3).join(", ")}]
				int[] faceVertexIndices = [${o.join(", ")}]
				point3f[] points = [${n.map(a).join(", ")}]
				normal3f[] normals = [${t.flatMap(r=>r.at.map(()=>a(r.up))).join(", ")}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [${t.flatMap(r=>r.at.map(()=>s(r.paint))).join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/Tintas>
			}`}const q=(e,t,n="")=>`		def Xform "${e}"
		{
			double3 xformOp:translate = (${t.map(C).join(", ")})
			uniform token[] xformOpOrder = ["xformOp:translate"]
${n}
		}`,De=(e,t,n="")=>`		def Xform "${e}"
		{
			double3 xformOp:translate = (0, 0, 0)
			float3 xformOp:rotateXYZ = (${t?180:0}, 0, 0)
			double3 xformOp:scale = ${t?"(0.01, 0.01, 0.01)":"(1, 1, 1)"}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:rotateXYZ", "xformOp:scale"]
${n}
		}`,Ae=(e,t=0)=>_e("Tinta",e.map(n=>({paint:n.ink,up:[0,1,0],at:n.at.map(([a,s])=>[a,t+Cn[n.ink],s])}))),de=9e-4;function bt(e,t,n,a){const s=[0,1,2].map(o=>C(Math.min(...n.map(r=>r[o])))),i=[0,1,2].map(o=>C(Math.max(...n.map(r=>r[o]))));return`			def Mesh "${e}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${s.join(", ")}), (${i.join(", ")})]
				int[] faceVertexCounts = [3, 3]
				int[] faceVertexIndices = [0, 1, 2, 0, 2, 3]
				point3f[] points = [${n.map(o=>`(${o.map(C).join(", ")})`).join(", ")}]
				normal3f[] normals = [(0, 1, 0), (0, 1, 0), (0, 1, 0), (0, 1, 0)] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [${a.map(o=>`(${o.map(C).join(", ")})`).join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${t}>
			}`}const Fn=(e,t)=>bt("Mancha",`Sombra${t}`,[[e.x,de,e.z+e.d],[e.x+e.w,de,e.z+e.d],[e.x+e.w,de,e.z],[e.x,de,e.z]],[[0,0],[1,0],[1,1],[0,1]]);function Ln(e){const t=Math.cos(e.turn),n=Math.sin(e.turn);return bt("Sello","Sello",[[-1,1],[1,1],[1,-1],[-1,-1]].map(([a,s])=>{const i=a*e.w/2,o=s*e.h/2;return[e.x+i*t+o*n,de+6e-4,e.z-i*n+o*t]}),[[0,0],[1,0],[1,1],[0,1]])}function ve(e,t){const n=Math.max(...e.planes.map(a=>a.z));return{...e,planes:e.planes.map(a=>({...a,z:n-(n-a.z)*t}))}}const ye=(e,t,n,a,s)=>[[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]].flatMap(([i,o,r])=>Array.from({length:13},(l,u)=>{const c=(r+u/12)*Math.PI/2;return[e+i*(n/2-s)+Math.cos(c)*s,t+o*(a/2-s)+Math.sin(c)*s]}));function Qe(e,t,n){for(const[a,s]of[[t,1],[n,-1]])e=e.flatMap((i,o)=>{const r=e[(o+1)%e.length],l=(i[0]-a)*s>=0,u=(r[0]-a)*s>=0,c=(a-i[0])/(r[0]-i[0]);return[...l?[i]:[],...l!==u?[[a,i[1]+(r[1]-i[1])*c]]:[]]});return e}function Nn(e,t){const n=t*.13/2,a=t*.36/2,s=t*.04,i=t*(.085+e*.05);return["Claro","Gris","Tinta"].map((o,r)=>{const l=(r-1)*i,u=(1-r)*i*.12;return{paint:o,up:2.4+r*.3,at:[[l-n,u-a-s],[l+n,u-a+s],[l+n,u+a+s],[l-n,u+a-s]]}})}function Vn(e,t,n,a,s,i){const o=Math.max(e.width,e.height),r=Math.min(.05,Math.max(.024,o*.068)),l=r*.08,u=H.length,c=r+l*2,f=r*u+l*2,d=Math.PI/6,p=Math.cos(d),y=Math.sin(d),w=r*.025,j=c/2+w,M=Math.max(...e.planes.map(T=>T.z))+o*.09+c+(n&&n.half<o*.32?o*.1:0),g=T=>[(T-(u-1)/2)*r,j*y,M-j*p],b=(T,k,_,U=!1)=>({paint:T,up:[0,U?-p:p,U?-y:y],at:(U?[...k].reverse():k).map(([D,V])=>[D,V*y+_/1e3*p,-V*p+_/1e3*y])}),v=T=>{const k=-g(T)[0],_=T?-r/2:-f,U=T<u-1?r/2:f,D=Qe(ye(k,0,f+w*2,c+w*2,c/2+w),_,U);return _e("G",[b("Canto",D,0),b("Canto",D,0,!0),b("Papel",Qe(ye(k,0,f,c,c/2),_,U),.3),...Nn(T,r).map(V=>b(V.paint,V.at,V.up))])},E=ye(0,0,r,r,r/2),h=ye(0,0,r*.88,r*.88,r*.44),m=_e("G",[b("Lavanda",h,1.5),...E.map((T,k)=>{const _=(k+1)%E.length;return b("Morado",[T,E[_],h[_],h[k]],1.8)})]),A=T=>Math.min(...ve(e,T).planes.map(k=>k.z)),$=[...H.map((T,k)=>q(`Mando${k}`,g(k),v(k))),q("Elegido",g(s),m),...H.flatMap((T,k)=>[q(`Sitio${k}`,g(k)),...n?[q(`Meta${k}_Fondo`,[0,0,A(T)])]:[],...ve(e,T).planes.map(_=>q(`Meta${k}_${_.layer}`,[0,e.height/2,_.z]))]),...a?[De("SombraSi",!1),De("SombraNo",!0)]:[]],O=`				def Preliminary_Trigger "Empezar"
				{
					token info:id = "SceneTransition"
					token type = "enter"
				}`,S=(T,k,_)=>`rel actions = [${_.join(", ")}]
					token info:id = "Group"
					bool loops = ${k?1:0}
					int performCount = ${k?0:1}
					token type = "${T}"`,I=(T,k,_,U,D)=>`					def Preliminary_Action "${T}"
					{
						rel affectedObjects = <${t}/${k}>
						double duration = ${U}
						token easeType = "${D}"
						token info:id = "Transform"
						token type = "absolute"
						rel xformTarget = <${t}/${_}>
					}`,P=i.map((T,k)=>`			def Preliminary_Behavior "Vida${k}"
			{
				rel triggers = [<${t}/Behaviors/Vida${k}/Empezar>]
				rel actions = <${t}/Behaviors/Vida${k}/Bucle>
				uniform bool exclusive = 0
${O}
				def Preliminary_Action "Bucle"
				{
					${S("serial",!0,[`<${t}/Behaviors/Vida${k}/Bucle/Animar>`])}
					def Preliminary_Action "Animar"
					{
						rel affectedObjects = <${t}/${T}>
						double start = 0
						double duration = ${L}
						double animationSpeed = 1
						bool reversed = 0
						bool reverses = 0
						token info:id = "StartAnimation"
						token multiplePerformOperation = "allow"
					}
				}
			}`),z=a?H.map((T,k)=>{const _=`${t}/Behaviors/Sombrear${k}`;return`			def Preliminary_Behavior "Sombrear${k}"
			{
				rel triggers = [<${_}/Toque>]
				rel actions = <${_}/Todas>
				uniform bool exclusive = 0
				def Preliminary_Trigger "Toque"
				{
					rel affectedObjects = <${t}/Mando${k}>
					token info:id = "TapGesture"
				}
				def Preliminary_Action "Todas"
				{
					${S("parallel",!1,H.map((U,D)=>`<${_}/Todas/Cambiar${D}>`))}
${H.map((U,D)=>I(`Cambiar${D}`,`Sombra${D}`,k===D?"SombraSi":"SombraNo",.01,"none")).join(`
`)}
				}
			}`}):[],G=H.map((T,k)=>{const _=`${t}/Behaviors/Separar${k}`,U=[...e.planes.map(D=>[`Mover${D.layer}`,`Capa${D.layer}`,`Meta${k}_${D.layer}`,.6]),...n?[["MoverFondo","MarcasFondo",`Meta${k}_Fondo`,.6]]:[],["Elegir","Elegido",`Sitio${k}`,.25]];return`			def Preliminary_Behavior "Separar${k}"
			{
				rel triggers = [<${_}/Toque>]
				rel actions = <${_}/Todas>
				uniform bool exclusive = 1
				def Preliminary_Trigger "Toque"
				{
					rel affectedObjects = <${t}/Mando${k}>
					token info:id = "TapGesture"
				}
				def Preliminary_Action "Todas"
				{
					${S("parallel",!1,U.map(D=>`<${_}/Todas/${D[0]}>`))}
${U.map(D=>I(...D,"inout")).join(`
`)}
				}
			}`});return`${$.join(`
`)}
		def Scope "Behaviors"
		{
${[...P,...G,...z].join(`
`)}
		}`}async function Hn(e,t,n){const a=Math.max(t.width,t.height),s=n.wiggle||e.some(h=>h.dirt.length||h.ink),i=s||n.motes.length>0,o=n.shadow?n.buttons?H.map(n.shadow):[n.shadow(1)]:[],r=n.marks?pt(t):null,l=n.buttons?ve(t,H[n.opensAt]):t,u=Math.min(...l.planes.map(h=>h.z)),c=t.planes.map(h=>h.z).sort((h,m)=>h-m),f=Math.min(.004,...c.slice(1).map((h,m)=>h-c[m]).filter(h=>h>0)),d=Math.max(2e-4,f*.25*H[0]),p=(h,m)=>{const{at:A,size:$}=_n(m);return`
		def Xform "Tinta${m}"
		{
			${ae("double3","xformOp:translate",A)}
			${ae("double3","xformOp:scale",$)}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:scale"]
${Ze(h,t,`Tinta${h.layer}_${m}`,d/2)}
		}`},y=Array.from({length:W},(h,m)=>m),w=h=>(e[h.layer].color?Ye(h,t):"")+(e[h.layer].ink?y.map(m=>p(h,m)).join(""):"")+e[h.layer].dirt.map((m,A)=>`
		def Xform "Grunge${A}"
		{
			${ae("double3","xformOp:scale",Pn(A,h.layer))}
			uniform token[] xformOpOrder = ["xformOp:scale"]
${Ze(h,t,`Grunge${h.layer}_${A}`,d)}
		}`).join(""),j=n.buttons?"/Diorama/Scenes/Scene":"/Diorama",M=`${l.planes.map(h=>`	def Xform "Capa${h.layer}"
	{
		double3 xformOp:translate = (0, ${C(t.height/2)}, ${C(h.z)})
		uniform token[] xformOpOrder = ["xformOp:translate"]
		${s?`def Xform "Wiggle"
		{
			${n.wiggle?ae("double3","xformOp:translate",Dn(n.layerIndex(h.layer),a)):"double3 xformOp:translate = (0, 0, 0)"}
			uniform token[] xformOpOrder = ["xformOp:translate"]
			${w(h)}
		}`:Ye(h,t)}
${r?Ae(r.tick,-t.height/2):""}
	}`).join(`
`)}
${n.motes.length?q("Motas",[0,0,0],n.motes.map(Un).join(`
`)):""}
${o.map((h,m)=>De(`Sombra${m}`,n.buttons&&m!==n.opensAt,Fn(h,m))).join(`
`)}
${r?q("MarcasFrente",[0,0,0],Ae(r.front)+(n.stamp?`
`+Ln(r.stamp):""))+`
`+q("MarcasFondo",[0,0,u],Ae(r.back)):""}
${n.buttons?Vn(t,j,r,o.length>0,n.opensAt,[...s?t.planes.map(h=>`Capa${h.layer}/Wiggle`):[],...n.motes.length?["Motas"]:[]]):""}`,g=h=>{const{color:m,alpha:A,ink:$}=e[h.layer],O=S=>{const{pack:I,channel:P}=ge(S);return[`tinta${h.layer}_${I}.png`,"rgb"[P]]};return $?(m?Z(`M${h.layer}`,m instanceof Blob?`color${h.layer}.jpg`:m,...O(W)):"")+y.map(S=>Z(`Tinta${h.layer}_${S}`,$.tint,...O(S))).join(""):Z(`M${h.layer}`,`color${h.layer}.jpg`,A?`alfa${h.layer}.png`:null)},b=`#usda 1.0
(
	customLayerData = {
		string creator = "Diorame"
	}
	defaultPrim = "Diorama"
	metersPerUnit = 1
	upAxis = "Y"${i?`
	startTimeCode = 0
	endTimeCode = ${L*ee}
	timeCodesPerSecond = ${ee}
	framesPerSecond = ${ee}`:""}
)

def Xform "Diorama" (
	kind = "component"
)
{
	def Scope "Materiales"
	{${t.planes.map(g).join("")}${[...new Set(n.motes.map(h=>h.grey))].map(h=>Rn(xt(h),Array(3).fill(C(yt(h))).join(", "))).join("")}${t.planes.flatMap(h=>e[h.layer].dirt.map((m,A)=>Z(`Grunge${h.layer}_${A}`,null,`grunge${h.layer}_${A}.jpg`))).join("")}${o.map((h,m)=>Z(`Sombra${m}`,null,`sombra${m}.png`)).join("")}${r&&n.stamp?Z("Sello","sello.jpg","sello.png"):""}${r||n.buttons?Z("Tintas","tintas.jpg",null):""}
	}
${n.buttons?`	def Scope "Scenes" (
		kind = "sceneLibrary"
	)
	{
		def Xform "Scene" (
			prepend apiSchemas = ["Preliminary_AnchoringAPI"]
			customData = {
				bool preliminary_collidesWithEnvironment = 0
				string sceneName = "Scene"
			}
			sceneName = "Scene"
		)
		{
			token preliminary:anchoring:type = "plane"
			token preliminary:planeAnchoring:alignment = "horizontal"
${M}
		}
	}`:M}
}
`,v=async h=>new Uint8Array(await h.arrayBuffer()),E=[["diorama.usda",new TextEncoder().encode(b)]];for(const h of t.planes){const{color:m,alpha:A,ink:$}=e[h.layer];m instanceof Blob&&E.push([`texturas/color${h.layer}.jpg`,await v(m)]);for(const[O,S]of($?.packs??[]).entries())E.push([`texturas/tinta${h.layer}_${O}.png`,await v(S)]);A&&E.push([`texturas/alfa${h.layer}.png`,await v(A)]);for(const[O,S]of e[h.layer].dirt.entries())E.push([`texturas/grunge${h.layer}_${O}.jpg`,await v(S)])}for(const[h,m]of o.entries()){const A=lt(m.canvas);F(m.canvas),E.push([`texturas/sombra${h}.png`,await v(await te(A,"image/png"))]),F(A)}return(r||n.buttons)&&E.push(["texturas/tintas.jpg",await v(await Bn())]),r&&n.stamp&&E.push(["texturas/sello.jpg",await v(n.stamp.color)],["texturas/sello.png",await v(n.stamp.alpha)]),Tn(E)}const Wn=.45,Je=.5,Gn=20;let fe=null;async function Xn(e,t,n,a){if(fe?.project===e&&fe.ink===n&&(fe.grunge||!t))return fe;const s=await rn(e,a,void 0,n?Kt(e):null),i=t?await Sn(st(e).grunge):null;try{const o=[];for(const r of s.layers){if(!a())throw new Error("superseded");o.push(await ct(r,s.box,i))}return fe={project:e,grunge:t,ink:n,scene:wn(s),files:o}}finally{rt(s.layers),i&&F(i.picture)}}async function qn(e,t,n,a){const{scene:s,files:i}=await Xn(e,t.grunge,n,a),{motes:o}=st(e),r=t.marks&&s.layers.length>1,l=t.marks?await jn():null,u=pn(s,Wn,r?Je:Je*H[t.spread]);return Hn(t.grunge?i:i.map(c=>({...c,dirt:[]})),u,{wiggle:t.wiggle,layerIndex:c=>s.layers[c].index,motes:t.particles?un(u,o,dn(o)):[],buttons:r,opensAt:t.spread,marks:t.marks,stamp:l?await $n(l):null,shadow:t.shadow?c=>bn(s,ve(u,c),512,xn(Gn)):null})}let Q=null;async function Kn(e,t,n,a=!1){const s=JSON.stringify([t,a]);if(!Q||Q.project!==e||Q.choice!==s){const o=await qn(e,t,a,n);if(!n())throw new Error("superseded");Q&&URL.revokeObjectURL(Q.url),Q={project:e,choice:s,url:URL.createObjectURL(o)}}const{url:i}=Q;return()=>{const o=document.createElement("a");o.rel="ar",o.href=i,o.download="diorama.usdz",o.append(document.createElement("img")),o.style.display="none",document.body.append(o),o.click(),window.setTimeout(()=>o.remove(),1e3)}}const Yn=[{key:"grunge",icon:"fx-grunge",label:"fx.texture.grunge.label"},{key:"particles",icon:"fx-particles",label:"fx.atmosphere.particles.label"},{key:"wiggle",icon:"fx-wiggle",label:"fx.atmosphere.stopMotion.label"},{key:"shadow",icon:"table-shadow",label:"viewer.table.fx.shadow"},{key:"marks",icon:"format-frame",label:"viewer.table.fx.marks"}];function $t({control:e=!1,pick:t,onPick:n,on:a,off:s}){const{t:i}=ke();return x.jsx(x.Fragment,{children:Yn.map(o=>x.jsxs("button",{type:"button","aria-pressed":t[o.key],onClick:()=>n({...t,[o.key]:!t[o.key]}),style:t[o.key]?a:s,children:[x.jsx(K,{name:o.icon,size:18}),i(e&&o.key==="marks"?"viewer.table.fx.marksApple":o.label)]},o.key))})}const Zn={look:"viewer.table.hint.look",help:"viewer.table.hint.help",tap:"viewer.table.hint.tap",plain:"viewer.table.hint.plain",on:"viewer.table.hint.on",adrift:"viewer.table.hint.adrift"},Qn=7e3,Jn=R.forwardRef(function({layered:t,shown:n,hint:a,bare:s,pick:i,measures:o,onPick:r,onSize:l,onSpread:u,onDrop:c,onAgain:f,onExit:d},p){const{t:y,language:w}=ke(),[j,M]=R.useState(!1),[g,b]=R.useState(!1),[v,E]=R.useState(!1),h=R.useRef(null),m=nt(h),A=R.useRef(0);R.useEffect(()=>{n&&a==="on"&&(A.current||=window.setTimeout(()=>E(!0),Qn))},[n,a]),R.useEffect(()=>{if(n)return E(!1),M(!1),b(!1),()=>{window.clearTimeout(A.current),A.current=0}},[n]);const $=a==="on"||a==="adrift",O=a==="tap"||a==="plain",S=x.jsx("span",{role:"status",style:{font:`500 14px/1.4 ${_t.manrope}`,color:et.white,textShadow:"0 1px 6px rgba(0,0,0,0.8)",textAlign:"center",maxWidth:340},children:y(Zn[a])}),I=z=>z<1?`${Math.round(z*100)} cm`:`${z.toLocaleString(w,{minimumFractionDigits:1,maximumFractionDigits:1})} m`,P=(z,G,T,k,_,U,D,V)=>x.jsxs("label",{style:{...Oe,flex:1,minWidth:0,cursor:"default"},children:[x.jsx("span",{"aria-hidden":!0,children:G}),x.jsx(Vt,{label:z,said:D,min:k,max:_,step:U,value:T,onChange:V}),x.jsx("span",{style:{minWidth:52,textAlign:"right",fontVariantNumeric:"tabular-nums"},children:D})]});return x.jsxs("div",{ref:p,"data-table-overlay":"",style:{position:"fixed",inset:0,zIndex:3,display:n?"block":"none",touchAction:"none",userSelect:"none",WebkitUserSelect:"none"},children:[x.jsx("div",{ref:h,style:{position:"absolute",inset:0,pointerEvents:"none"}}),!s&&x.jsxs(x.Fragment,{children:[x.jsxs("div",{style:{position:"absolute",top:"max(12px, env(safe-area-inset-top))",left:12,right:12,display:"flex",justifyContent:"space-between",pointerEvents:"none"},children:[x.jsx(tt,{onClick:d,style:{pointerEvents:"auto"}}),x.jsx("button",{type:"button","aria-expanded":j,"aria-label":y("viewer.fx"),title:y("viewer.fx"),onClick:()=>M(z=>!z),style:{...Fe,pointerEvents:"auto"},children:x.jsx(K,{name:"sparkles",size:20})})]}),x.jsxs("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",flexDirection:"column",alignItems:"center",gap:10,pointerEvents:"none"},children:[!(v&&a==="on")&&!(m&&j)&&S,$&&x.jsxs("div",{style:{width:"100%",maxWidth:420,display:"grid",gap:10,pointerEvents:"auto"},children:[g&&t&&x.jsx("div",{style:{display:"flex"},children:P(y("viewer.table.spread"),y("viewer.table.spread.brief"),Math.min(2,o.spread),0,2,.01,I(o.spread*o.size),u)}),x.jsxs("div",{style:{display:"flex",gap:8},children:[P(y("viewer.table.size"),y("viewer.table.size"),Math.min(2,o.size),.1,2,.01,I(o.size),l),t&&x.jsx("button",{type:"button","aria-expanded":g,"aria-label":y("viewer.table.spread"),title:y("viewer.table.spread"),onClick:()=>b(z=>!z),style:g?{...Y,width:44,padding:0}:Fe,children:x.jsx(K,{name:"layers",size:20})})]})]}),O&&x.jsxs("button",{type:"button",onClick:c,style:{...Y,pointerEvents:"auto"},children:[x.jsx(K,{name:"table",size:18}),y("viewer.table.drop")]}),$&&x.jsxs("button",{type:"button",onClick:f,style:{...Oe,pointerEvents:"auto"},children:[x.jsx(K,{name:"target",size:18}),y("viewer.table.again")]})]}),j&&x.jsx("div",{style:{position:"absolute",top:"calc(max(12px, env(safe-area-inset-top)) + 52px)",right:12,display:"grid",gridTemplateColumns:m?"1fr 1fr":"1fr",gap:8},children:x.jsx($t,{pick:i,onPick:r,on:{...Y,justifyContent:"flex-start"},off:{...Oe,justifyContent:"flex-start"}})})]}),s&&a==="adrift"&&x.jsx("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",justifyContent:"center"},children:S})]})});function ea({browser:e,link:t}){const{t:n}=ke(),[a,s]=R.useState(null),i=async()=>{s(await Dt({url:t,text:""},!1)==="copied"?"copied":"failed")};return x.jsxs(x.Fragment,{children:[x.jsx("span",{children:n(e==="safari"?"viewer.table.elsewhere.safari":"viewer.table.elsewhere.chrome")}),e==="safari"&&x.jsx("a",{href:`x-safari-${t}`,style:{...Y,textDecoration:"none"},children:n("viewer.table.elsewhere.go")}),x.jsxs("button",{type:"button",onClick:()=>void i(),style:e==="safari"?Ie:Y,children:[x.jsx(K,{name:a==="copied"?"check":"duplicate",size:18}),x.jsx("span",{"aria-live":"polite",children:n(a==="copied"?"viewer.send.copied":"viewer.send.copy")})]}),a==="failed"&&x.jsx("p",{role:"alert",style:ze,children:n("viewer.table.elsewhere.copyFailed")}),x.jsx("p",{style:ze,children:n(e==="safari"?"viewer.table.elsewhere.safariFoot":"viewer.table.elsewhere.foot")})]})}const ta={empty:"viewer.table.empty",failed:"viewer.table.failed",camera:"viewer.table.camera",unavailable:"viewer.send.unavailable",unsupported:"viewer.table.unsupported"},na={apple:!0,android:!1};function aa({project:e,layered:t,pick:n,onPick:a,ink:s,way:i,arrived:o,elsewhere:r,measures:l,onClose:u}){const{t:c}=ke(),[f,d]=R.useState(i?"making":"unsupported"),[p,y]=R.useState(0),[w,j]=R.useState(o||i!==null&&na[i]),M=R.useRef(n);M.current=n;const[g,b]=R.useState(!1),[v,E]=R.useState("look"),[h,m]=R.useState(!1),[A,$]=R.useState({size:0,spread:0}),O=R.useCallback(()=>{const B=P.current;if(!B)return;const se=B.sizeNow(),ie=B.spreadNow();$({size:se,spread:ie}),l.current={size:se,depth:ie,spread:M.current.spread}},[l]),S=R.useRef(null),I=R.useRef(null),P=R.useRef(null),z=R.useRef(!1),G=R.useRef(u);G.current=u;const T=R.useCallback(async()=>{if(!(!I.current||z.current)){z.current=!0;try{await I.current(),ue.tableOpened(i)}catch(B){console.warn("[table] camera",B),d("camera"),ue.tableFailed("camera")}finally{z.current=!1}}},[i]);R.useEffect(()=>{if(!i){ue.tableFailed("unsupported");return}let B=!1,se=()=>{};const ie=()=>!B;return(async()=>{if(i==="apple"){const N=await Kn(e,M.current,ie,s);I.current=async()=>{N(),G.current()};return}const{prepareArTable:le}=await Rt(async()=>{const{prepareArTable:N}=await import("./arTable-BMFnBDYS.js");return{prepareArTable:N}},__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12])).catch(()=>{throw new Error("unavailable")}),ce=await le(e,ie,s);se=ce.free,I.current=async()=>{m(!1),P.current=await ce.open(S.current,M.current,{onHint:E,onResized:O,onTapped:()=>m(je=>!je),onEnd:je=>{P.current=null,je&&ue.tablePlaced(),B||G.current()}});const N=l.current;N.size!==void 0&&P.current.size(N.size),N.depth!==void 0&&N.spread===M.current.spread&&P.current.spread(N.depth),O(),d("open")}})().then(()=>{B||(d("ready"),!w&&navigator.userActivation?.isActive?T():j(!0))}).catch(le=>{if(B)return;const ce=le instanceof Error?le.message:"",N=ce===Ee?"empty":ce==="unavailable"?"unavailable":"failed";console.warn("[table]",le),d(N),ue.tableFailed(N==="failed"?"making":N)}),()=>{B=!0,P.current?.end(),I.current=null,se()}},[p,i==="apple"?JSON.stringify(n):""]);const k=R.useRef(null),_=nt(k);R.useEffect(()=>{k.current?.focus()},[]);const U=f==="making"||f==="ready"||f==="open"?null:ta[f],D=B=>{a(B),P.current?.setPick(B),i==="apple"&&d("making")},V=i==="apple"&&t,Mt=U?r&&f==="unsupported"?"viewer.table.elsewhere":U:o?"viewer.table.arrived":w?"viewer.table.before":"viewer.table.making",vt=i!=="apple"?"viewer.table.where":V&&n.marks?"viewer.table.whereControl":"viewer.table.whereApple",Se=_&&g&&w&&!U,Ue=!U&&x.jsx("span",{style:ze,children:c("viewer.table.private")}),Be={display:"flex",flexDirection:"column",gap:12,minWidth:0};return x.jsxs(x.Fragment,{children:[f!=="open"&&x.jsx("div",{ref:k,tabIndex:-1,role:"dialog","aria-modal":"true","aria-label":c("viewer.table.button"),style:{...Ut,zIndex:2,outline:"none",background:et.viewer.backdrop},children:x.jsxs("div",{style:Se?{...Le,display:"grid",gridTemplateColumns:"1fr 1fr",gap:24,maxWidth:700}:Le,children:[x.jsxs("div",{style:Be,children:[x.jsxs("div",{style:{display:"flex",alignItems:"center",gap:8},children:[x.jsx("strong",{role:U?"alert":"status",style:{flex:1,fontSize:U&&!r?14:17},children:c(Mt)}),!o&&x.jsx(tt,{onClick:u})]}),!U&&w&&x.jsx("span",{children:c(vt)}),!U&&w&&x.jsxs("button",{type:"button",disabled:f!=="ready",onClick:()=>void T(),style:{...Y,opacity:f==="ready"?1:.55},children:[x.jsx(K,{name:"table",size:18}),x.jsx("span",{role:"status",children:c(f==="ready"?"viewer.table.button":"viewer.table.making")})]}),f==="unsupported"&&r&&x.jsx(ea,{...r}),f==="camera"&&x.jsx("button",{type:"button",onClick:()=>void T(),style:Y,children:c("viewer.receive.retry")}),f==="failed"&&x.jsx("button",{type:"button",onClick:()=>{d("making"),y(B=>B+1)},style:Y,children:c("viewer.receive.retry")}),f==="unavailable"&&x.jsx(Bt,{}),x.jsxs("div",{style:{display:"flex",gap:8},children:[!U&&w&&x.jsxs("button",{type:"button","aria-expanded":g,onClick:()=>b(B=>!B),style:{...Ie,flex:1},children:[c("viewer.table.settings"),x.jsx(K,{name:g?"chevron-up":"chevron-down",size:16})]}),o&&x.jsx("button",{type:"button",onClick:u,style:{...Ie,flex:1},children:c("viewer.table.justLook")})]}),(Se||!g)&&Ue]}),!U&&w&&g&&x.jsxs("div",{style:Be,children:[x.jsx("div",{role:"group","aria-label":c("viewer.fx"),style:{display:"flex",flexWrap:"wrap",gap:8},children:x.jsx($t,{control:V,pick:n,onPick:D,on:Lt,off:Ft})}),t&&x.jsx(Ht,{spread:n.spread,onPick:B=>D({...n,spread:B})}),!Se&&Ue]})]})}),i==="android"&&x.jsx(Jn,{ref:S,layered:t,shown:f==="open",hint:v,bare:h,pick:n,measures:A,onPick:D,onSize:B=>{P.current?.size(B),O()},onSpread:B=>{P.current?.spread(B),O()},onDrop:()=>P.current?.drop(),onAgain:()=>P.current?.again(),onExit:()=>P.current?.end()})]})}const ma=Object.freeze(Object.defineProperty({__proto__:null,default:aa},Symbol.toStringTag,{value:"Module"}));export{be as G,On as I,L,Cn as R,Je as T,we as W,da as a,Wn as b,ge as c,F as d,xn as e,pt as f,cn as g,un as h,dn as i,W as j,Gn as k,pn as l,fn as m,ha as n,rn as o,Kt as p,st as q,Sn as r,bn as s,jn as t,rt as u,ma as v,ln as w};
