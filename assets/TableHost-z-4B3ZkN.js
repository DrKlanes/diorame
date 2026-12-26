const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/arTable-BOAN8Fc5.js","assets/three-BNI1OtOG.js","assets/index-BLm9e_QC.js","assets/react-Dp8UUQdH.js","assets/index-VxM5DLJk.css","assets/DioramaViewer-DspYmH4s.js","assets/diorRender-DrmeKiiv.js","assets/inknut-antiqua-latin-700-normal-CR_W7426.js","assets/sendLazy-B3QKEv-O.js","assets/viewerEngine-vEbaY4ko.js","assets/layerCanvas-6LDFIAWa.js","assets/wakeKeeper-C17av2dt.js","assets/sendInWindow-Cr8PV1i0.js"])))=>i.map(i=>d[i]);
import{V as ue,aE as wt,X as bt,a3 as $t,b2 as vt,b3 as Mt,av as W,a7 as Me,ap as q,ab as Ye,a8 as kt,ej as St,g as le,_ as jt}from"./index-BLm9e_QC.js";import{j as y,r as _}from"./react-Dp8UUQdH.js";import{d as Ze,e as Ue,S as Y,C as Oe,R as Ie,i as ze,b as Ot,h as Be,j as Ct,U as At,k as It}from"./sendLazy-B3QKEv-O.js";import{P as zt,I as te,i as Tt,c as pe,a as Et,p as Pt,s as _t,r as Dt,b as Rt,d as ge,l as Ut,u as Qe,V as Bt,S as Ft}from"./DioramaViewer-DspYmH4s.js";import{stateOf as Je,byZ as Lt}from"./diorRender-DrmeKiiv.js";import{a as Nt,l as Vt}from"./layerCanvas-6LDFIAWa.js";import{d as Ht,N as Wt}from"./viewerEngine-vEbaY4ko.js";const G=(e,t)=>{const a=document.createElement("canvas");return a.width=Math.max(1,e),a.height=Math.max(1,t),a},L=e=>{e.width=e.height=0};function et(e){const t=e.width,a=e.height,n=G(t,a),r=n.getContext("2d");r.drawImage(e,0,0),r.globalCompositeOperation="destination-over";for(let s=0;s<5;s++)r.drawImage(s?n:e,0,0);let i=e;for(let s=2;s<=256&&Math.min(t,a)/s>=1;s*=2){const o=G(Math.round(t/s),Math.round(a/s)),l=o.getContext("2d");l.imageSmoothingQuality="high",l.drawImage(i,0,0,o.width,o.height);for(let c=0;c<3;c++){const u=G(o.width,o.height);u.getContext("2d").drawImage(o,0,0),l.drawImage(u,0,0),L(u)}r.drawImage(o,0,0,t,a),i!==e&&L(i),i=o}return i!==e&&L(i),r.fillStyle="#404040",r.fillRect(0,0,t,a),n}const $e=pe(te),Gt=4.5/255,Fe=e=>[1,3,5].map(t=>parseInt(e.slice(t,t+2),16)*(1-Gt));function Xt(e,t,a,n,r,i,s){const o=ue(t.z),l=i/t.w,c=new Map([...n.bases].map(([x,S])=>[x,r.force*wt(S.th*l)]));if(![...c.values()].some(x=>x>0))return null;const u=(x,S,k)=>{const C=n.bases.get(x);return C?{...x,color:k,points:Et(C,o,S,{...r,force:c.get(x)})}:{...x,color:k}},d=x=>x.getContext("2d").getImageData(0,0,i,s).data,g=Array.from({length:zt},()=>new ImageData(i,s));for(const x of g)new Uint32Array(x.data.buffer).fill(4278190080);const w=e.shapesByZ.get(t.z),$=Nt(e,t.z,a,t,i,s),h=(x,S)=>{const k=d($.paint(w.map(C=>n.front.has(C)?x(C):C.isEraser?C:{...C,color:"#000000"})));for(let C=0;C<k.length;C+=4)k[C]&&S(C,k[C]*k[C+3]/246)};for(let x=0;x<te;x++){const{pack:S,channel:k}=pe(x),C=g[S].data;h(F=>u(F,x,"#ffffff"),(F,A)=>{C[F+k]=A})}const v=r.quiet?new Uint8ClampedArray(i*s):null;v&&h(x=>({...x,color:"#ffffff"}),(x,S)=>{v[x/4]=S});let b=null;if(n.still.some(Tt)){const x=$.paint(n.still),S=d(x),k=g[$e.pack].data;for(let C=0;C<S.length;C+=4)k[C+$e.channel]=S[C+3];b=n.under?Fe(n.under):Le(x,0,0,i,s)}$.release();let p=i,I=s,T=-1,B=-1;for(let x=0,S=0;x<s;x++)for(let k=0;k<i;k++,S+=4)(g.some(({data:C})=>C[S]>12||C[S+1]>12||C[S+2]>12)||v&&v[S/4]>12)&&(k<p&&(p=k),k>T&&(T=k),x<I&&(I=x),B=x);if(T<0)return b instanceof HTMLCanvasElement&&L(b),null;p=Math.max(0,p-2),I=Math.max(0,I-2);const f=Math.min(i,T+3)-p,m=Math.min(s,B+3)-I,O=t.w/i,E=t.h/s;if(b instanceof HTMLCanvasElement){const x=Le(b,p,I,f,m);L(b),b=et(x),L(x)}const z={packs:g.map(x=>{const S=G(f,m);return S.getContext("2d").putImageData(x,-p,-I),S}),still:b,ink:Fe(n.tint)};if(v){z.quiet=new Uint8ClampedArray(f*m);for(let x=0;x<m;x++)z.quiet.set(v.subarray((x+I)*i+p,(x+I)*i+p+f),x*f)}return{sheets:z,outline:Kt(z),x:t.x+p*O,y:t.y+I*E,w:f*O,h:m*E}}function Le(e,t,a,n,r){const i=G(n,r);return i.getContext("2d").drawImage(e,-t,-a),i}function Kt({packs:e,still:t}){const{width:a,height:n}=e[0],r=Math.min(1,384/Math.max(a,n)),i=G(Math.round(a*r),Math.round(n*r)),s=i.getContext("2d");s.imageSmoothingQuality="high";const[o,l]=[e[0],e[$e.pack]].map(u=>(s.drawImage(u,0,0,i.width,i.height),s.getImageData(0,0,i.width,i.height).data)),c=s.createImageData(i.width,i.height);for(let u=0;u<o.length;u+=4)c.data[u+3]=t?255-(255-o[u])*(255-l[u+$e.channel])/255:o[u];return s.putImageData(c,0,0),i}function qt({packs:e,still:t}){for(const a of[...e,t])a instanceof HTMLCanvasElement&&L(a)}const Te="nothing to stand";async function Yt(e,t=()=>!0,a,n=null){const r={...Je(e),isOnionSkinEnabled:!1,isAnimationMode:!1};await bt(r.images);const i=Lt(r.shapes),s=[...i.keys()].sort((h,v)=>v-h),o=Pt(r,i,s);if(!o.length)throw new Error(Te);const l=o.map(h=>n?_t(r,i.get(h.z),ue(h.z)):null),c=o.map((h,v)=>{const b=l[v];return n&&b?Dt(h,b,n,r.format?.rect??null):h}),u=Rt(c,l.map(h=>h?.cost??1),a),d=[];for(const[h,v]of c.entries()){const b=u[h],p=Math.max(1,Math.round(v.w*b)),I=Math.max(1,Math.round(v.h*b)),T={state:r,shapesByZ:i,sortedZs:s},B=s.map(ue).filter(z=>z!==ue(v.z)),f=l[h],m=n&&f?Xt(T,v,B,f,n,p,I):null,O=ue(v.z),E=m?{index:O,canvas:m.outline,sheets:m.sheets,x:m.x,y:m.y,w:m.w,h:m.h}:{index:O,canvas:Vt(T,v.z,B,v,p,I),x:v.x,y:v.y,w:v.w,h:v.h};if(d.push(r.layerPositions?{...E,position:$t(r.layerPositions,O)}:E),await new Promise(z=>setTimeout(z,0)),!t())throw tt(d),new Error("superseded")}if(Zt(d),!d.length)throw new Error(Te);const g=Math.min(...d.map(h=>h.x)),w=Math.min(...d.map(h=>h.y)),$={x:g,y:w,w:Math.max(...d.map(h=>h.x+h.w))-g,h:Math.max(...d.map(h=>h.y+h.h))-w};return{layers:d,box:$}}function tt(e){for(const t of e)L(t.canvas),t.sheets&&qt(t.sheets)}function Zt(e){for(let t=e.length-1;t>=0;t--){const a=e[t],n=a.canvas.width,r=a.canvas.height;if(a.sheets)continue;const i=a.canvas.getContext("2d").getImageData(0,0,n,r).data;let s=n,o=r,l=-1,c=-1;for(let w=0;w<r;w++)for(let $=0;$<n;$++)i[(w*n+$)*4+3]>12&&($<s&&(s=$),$>l&&(l=$),w<o&&(o=w),c=w);if(l<0){L(a.canvas),e.splice(t,1);continue}s=Math.max(0,s-2),o=Math.max(0,o-2),l=Math.min(n,l+3),c=Math.min(r,c+3);const u=document.createElement("canvas");u.width=l-s,u.height=c-o,u.getContext("2d").drawImage(a.canvas,-s,-o),L(a.canvas),a.canvas=u;const d=a.w/n,g=a.h/r;a.x+=s*d,a.y+=o*g,a.w=u.width*d,a.h=u.height*g}}function at(e){const t=Je(e),a=Ht(t,{...Wt,grunge:!0,particles:!0,wiggle:!0});return{grunge:(a.grunge??.5)>=.8?.65:.35,motes:a.particles}}const N=12,ye=4,we=.4,Ce={x:0,y:0};function Qt(e,t){return Mt(`layer-${e}`,t%(N*ye),.5,1,!1,1,Ce,!0),{x:Ce.x/800,y:Ce.y/800}}function Jt(e,t,a,n){const r=d=>{const g=Math.sin((n+a*7)*123.456+d)*1e4;return g-Math.floor(g)},i=Math.hypot(e.w,e.h),s=i*1.3/Math.min(t.width,t.height),o=r(1)*Math.PI*2,l=i*.13,c=s*(r(4)>.5?1:-1),u=s*(r(5)>.5?1:-1);return[Math.cos(o)*c,Math.sin(o)*c,-Math.sin(o)*u,Math.cos(o)*u,e.x+e.w/2+(r(2)-.5)*2*l,e.y+e.h/2+(r(3)-.5)*2*l]}const he=1/14;function ea(e,t,a){const n=Math.max(e.width,e.height),r=n/1400,i=e.width+n*.25,s=e.height+n*.12,o=e.depth+n*.35;return vt(a).map((l,c)=>{const u=l.rotation,d=Math.cos(u),g=Math.sin(u),w=t.type==="circle"?Array.from({length:14},($,h)=>[Math.cos(h*Math.PI/7),Math.sin(h*Math.PI/7)]):t.type==="square"?[[-1,-1],[1,-1],[1,1],[-1,1]]:l.strokeShape.map($=>[$.x,$.y]);return{x:l.x/3e3*i,y:s/2+l.y/2e3*s,z:(l.z/2500+.5)*o,dx:l.vx*n*.5,dy:l.vy*n*.5+n*.03,r:l.r*t.size*r,grey:(l.shade<.5?Math.floor(l.shade*4)*30:195+Math.floor((l.shade-.5)*4)*40)/255,phase:c*.618034%1,outline:w.map(([$,h])=>[$*d-h*g,$*g+h*d])}})}function ta(e,t){const a=(t/N+e.phase)%1;return{x:e.x+e.dx*(a-.5),y:Math.max(e.r,e.y+e.dy*(a-.5)),size:Math.max(1e-4,Math.min(1,a/he,(1-a)/he))}}function aa(e){return[0,...[-e.phase+he,1-e.phase-he,1-e.phase-1e-4,1-e.phase,1-e.phase+he].map(a=>a*N).filter(a=>a>0&&a<N),N]}const na=e=>Math.round(40+70*e.intensity),Ne=new WeakMap;function oa(e){let t=Ne.get(e);if(t!==void 0)return t;t=0;const a=e.box.x+e.box.w/2,n=e.box.y+e.box.h*.75;for(const r of e.layers){if(r.y+r.h<n)continue;const i=document.createElement("canvas"),s=i.width=96,o=i.height=96,l=i.getContext("2d",{willReadFrequently:!0});l.drawImage(r.canvas,0,0,s,o);const c=l.getImageData(0,0,s,o).data;for(let u=0;u<s*o;u++)c[u*4+3]>60&&r.y+(Math.floor(u/s)+.5)/o*r.h>n&&(t=Math.max(t,Math.abs(r.x+(u%s+.5)/s*r.w-a)))}return Ne.set(e,t),t}function ra(e,t,a){const n=t/Math.max(e.box.w,e.box.h),r=u=>u.position??u.index,i=e.layers.map(r),s=Math.min(...i),o=Math.max(...i)-s,l=o?a*t:0;return{planes:e.layers.map((u,d)=>({layer:d,cx:(u.x+u.w/2-e.box.x-e.box.w/2)*n,cy:(e.box.y+e.box.h-u.y-u.h/2)*n,z:o?((r(u)-s)/o-.5)*l:0,w:u.w*n,h:u.h*n})),width:e.box.w*n,height:e.box.h*n,depth:l,foot:oa(e)*n}}const Ve=.45,sa=.8,ia=e=>({x:Math.sin(e*Math.PI/180)*Ve,z:-Math.cos(e*Math.PI/180)*Ve}),la=[{from:-1,full:0,to:.07,blur:.011,weight:1},{from:0,full:.07,to:.4,blur:.03,weight:.72},{from:.07,full:.4,to:1.5,blur:.065,weight:.5}],be=(e,t)=>{const a=document.createElement("canvas");return a.width=Math.max(1,Math.round(e)),a.height=Math.max(1,Math.round(t)),a},He=new WeakMap;function nt(e){let t=He.get(e);if(!t){const a=Math.min(1,384/Math.max(e.width,e.height));t=be(e.width*a,e.height*a);const n=t.getContext("2d");n.imageSmoothingQuality="high",n.drawImage(e,0,0,t.width,t.height),n.globalCompositeOperation="source-in",n.fillRect(0,0,t.width,t.height),He.set(e,t)}return t}const ca=e=>({...e,layers:e.layers.map(t=>({...t,canvas:nt(t.canvas)}))});function ua(e,t,a,n){const r=Math.max(t.width,t.height),i=r*.2,s=t.planes.map(p=>p.z),o=-t.width/2+Math.min(0,n.x)*t.height-i,l=t.width+Math.abs(n.x)*t.height+i*2,c=Math.min(...s)+Math.min(0,n.z)*t.height-i,u=Math.max(...s)+Math.max(0,n.z)*t.height+i-c,d=a/Math.max(l,u),g=Math.round(l*d),w=Math.round(u*d),$=new Float32Array(g*w).fill(1);for(const p of la){const I=Math.max(1,Math.round(p.blur*r*d)),T=be(g,w).getContext("2d",{willReadFrequently:!0});for(const m of t.planes){const O=nt(e.layers[m.layer].canvas),E=be(O.width,O.height),z=E.getContext("2d"),x=m.cy+m.h/2,S=A=>(x-A*r)/m.h*O.height;if((x-m.h)/r>p.to||x/r<p.from){L(E);continue}z.drawImage(O,0,0),z.globalCompositeOperation="destination-in";const k=z.createLinearGradient(0,S(p.to),0,S(p.from)),C=(p.to-p.full)/(p.to-p.from);k.addColorStop(0,"rgba(0,0,0,0)"),k.addColorStop(C,"#000"),k.addColorStop(1,p.from<0?"#000":"rgba(0,0,0,0)"),z.fillStyle=k,z.fillRect(0,0,E.width,E.height);const F=m.h/O.height*d;T.setTransform(m.w/O.width*d,0,-n.x*F,-n.z*F,(m.cx-m.w/2+n.x*x-o)*d,(m.z+n.z*x-c)*d),T.drawImage(E,0,0),L(E)}const B=T.getImageData(0,0,g,w).data;L(T.canvas);let f=new Float32Array(g*w);for(let m=0;m<f.length;m++)f[m]=B[m*4+3]/255;for(let m=0;m<3;m++)f=We(We(f,g,w,I),w,g,I);for(let m=0;m<f.length;m++)$[m]*=1-f[m]*p.weight*sa}const h=be(g,w),v=h.getContext("2d"),b=v.createImageData(g,w);for(let p=0;p<$.length;p++)b.data[p*4+3]=(1-$[p])*255;return v.putImageData(b,0,0),{canvas:h,x:o,z:c,w:l,d:u}}function We(e,t,a,n){const r=new Float32Array(t*a),i=2*n+1;for(let s=0;s<a;s++){let o=0;const l=s*t;for(let c=0;c<=n&&c<t;c++)o+=e[l+c];for(let c=0;c<t;c++)r[c*a+s]=o/i,c+n+1<t&&(o+=e[l+c+n+1]),c-n>=0&&(o-=e[l+c-n])}return r}const fe=3,ae=(e,t,a)=>new Promise((n,r)=>e.toBlob(i=>i?n(i):r(new Error("no memory for a texture")),t,a));function ot(e){const t=G(e.width,e.height),a=e.getContext("2d").getImageData(0,0,t.width,t.height),n=a.data;for(let r=0;r<n.length;r+=4)n[r]=n[r+1]=n[r+2]=n[r+3],n[r+3]=255;return t.getContext("2d").putImageData(a,0,0),t}async function rt(e,t,a){if(e.sheets)return ma(e,e.sheets,t,a);const n=e.canvas,r=n.width,i=n.height,s=et(n),o=ot(n),l=o.getContext("2d").getImageData(0,0,r,i).data;let c=!0;for(let d=0;c&&d<l.length;d+=4)c=l[d]>=250;const u={color:await ae(s,"image/jpeg",.93),alpha:c?null:await ae(o,"image/png"),dirt:a?await st(e,t,r,i,d=>da(d,s,o,a.level),a):[]};return L(s),L(o),u}async function fa(e){const t=G(e.naturalWidth,e.naturalHeight);t.getContext("2d").drawImage(e,0,0);const a=await rt({index:0,canvas:t,x:0,y:0,w:1,h:1},{x:0,y:0,w:1,h:1},null);return L(t),{color:a.color,alpha:a.alpha}}async function st(e,t,a,n,r,i){const s=Math.max(1,a>>1),o=Math.max(1,n>>1),l=w=>{const $=G(s,o).getContext("2d",{willReadFrequently:!0});w($);const{data:h}=$.getImageData(0,0,s,o);return L($.canvas),h},c=r(w=>l($=>$.drawImage(w,0,0,s,o))),u=s/e.w,d=o/e.h,g=[];for(let w=0;w<fe;w++){const $=l(p=>{p.setTransform(u,0,0,d,-e.x*u,-e.y*d),p.transform(...Jt(t,i.picture,e.index,w)),p.drawImage(i.picture,-i.picture.width/2,-i.picture.height/2)}),h=G(s,o),v=h.getContext("2d"),b=v.createImageData(s,o);for(let p=0;p<c.length;p++)b.data[p*4]=b.data[p*4+1]=b.data[p*4+2]=c[p]*Math.max(0,1-$[p*4]/127.5),b.data[p*4+3]=255;v.putImageData(b,0,0),g.push(await ae(h,"image/jpeg",.85)),L(h)}return g}const it=e=>e<.5?1:(1-e)/e;function da(e,t,a,n){const r=e(t),i=e(a),s=new Float32Array(r.length/4);for(let o=0;o<s.length;o++)s[o]=i[o*4]*n*it((r[o*4]+r[o*4+1]+r[o*4+2])/765);return s}function ha(e,{packs:t,still:a,ink:n},r){const i=t.map(e),s=(g,w=0)=>(g[w]+g[w+1]+g[w+2])/765,o=s(n),l=a instanceof HTMLCanvasElement?e(a):null,c=a&&!l?s(a):0,u=pe(te),d=new Float32Array(i[0].length/4).fill(1/0);for(let g=0;g<te;g++){const{pack:w,channel:$}=pe(g);for(let h=0,v=0;h<d.length;h++,v+=4){const b=i[w][v+$]/255,p=(1-b)*i[u.pack][v+u.channel]/255,I=b+p;d[h]=Math.min(d[h],I?I*255*r*it((b*o+p*(l?s(l,v):c))/I):0)}}return d}async function ma(e,t,a,n){const{packs:r,still:i,ink:s}=t,{width:o,height:l}=r[0];return{color:i instanceof HTMLCanvasElement?await ae(i,"image/jpeg",.93):i,alpha:null,dirt:n?await st(e,a,o,l,c=>ha(c,t,n.level),n):[],ink:{packs:await Promise.all(r.map(c=>ae(c,"image/png"))),tint:s}}}function lt(e){return new Promise(t=>{const a=new Image;a.onload=()=>t(a),a.onerror=()=>t(null),window.setTimeout(()=>t(null),8e3),a.src=e})}async function pa(e){const t=await lt("/viewer/grunge.webp");if(!t)return null;const a=document.createElement("canvas");return a.width=2048,a.height=Math.round(t.naturalHeight*2048/t.naturalWidth),a.getContext("2d").drawImage(t,0,0,a.width,a.height),{picture:a,level:e}}const ga=()=>lt("/viewer/table-stamp.webp"),xa={Rosa:[230,111,177],Azul:[66,97,161],Acento:[154,15,248]},ya={Rosa:2e-4,Azul:4e-4,Acento:6e-4},me=(e,t,a,n,r)=>({ink:e,at:[[t-n/2,a+r/2],[t+n/2,a+r/2],[t+n/2,a-r/2],[t-n/2,a-r/2]]}),ct=(e,t,a,n)=>({ink:e,at:Array.from({length:20},(r,i)=>[t+Math.cos(i*Math.PI/10)*n,a-Math.sin(i*Math.PI/10)*n])}),wa=(e,t,a,n,r)=>Array.from({length:28},(i,s)=>{const o=(l,c)=>[t+Math.cos(l*Math.PI/14)*c,a-Math.sin(l*Math.PI/14)*c];return{ink:e,at:[o(s,n-r/2),o(s,n+r/2),o(s+1,n+r/2),o(s+1,n-r/2)]}}),Ee=(e,t)=>[...e.map(a=>({ink:"Rosa",at:a.at.map(([n,r])=>[n+t,r+t*.7])})),...e];function ut(e,t,a,n){return[...Ee([...wa("Azul",e,t,a,n),me("Azul",e,t,a*3.4,n),me("Azul",e,t,n,a*3.4)],n*.9),ct("Acento",e,t,a*.34)]}function ft(e){const t=Math.max(e.width,e.height),a=t*.02,n=t*.004,r=t*.05,i=t*.018,s=Math.min(e.width/2,Math.max(e.foot,t*.25))+a,o=Math.max(...e.planes.map(u=>u.z))+a,l=(u,d,g)=>[me("Azul",u*(s+i+r/2),d,r,n),me("Azul",u*s,d+g*(i+r/2),n,r)],c=t*.126;return{front:[...Ee([...l(-1,o,1),...l(1,o,1)],n*.9),...ut(s-t*.045,o+t*.045,t*.014,n*.8)],back:Ee([...l(-1,-a,-1),...l(1,-a,-1)],n*.9),tick:[-1,1].map(u=>me("Azul",u*(s+i+r*.2),0,r*.4,n*.7)),stamp:{x:-s+t*.02+c/2,z:o+t*.055,w:c,h:c*.638,turn:.035},half:s,margin:a}}function an(e){const t=ft(e),a=Math.min(...e.planes.map(o=>o.z)),n=Math.max(...e.planes.map(o=>o.z)),r=Math.max(e.width,e.height)*.0045,i=[];for(let o=-Math.floor(t.half/.05)*.05;o<=t.half;o+=.05)for(let l=-Math.floor((t.margin-a)/.05)*.05;l<=n+t.margin;l+=.05)Math.hypot(o,l)>.03&&i.push(ct("Azul",o,l,r*.6));const s=o=>({...o,at:o.at.map(([l,c])=>[l,c+a])});return[...i,...t.front.slice(0,8),...t.back.map(s),...ut(0,0,.014,r)]}const ba=Uint32Array.from({length:256},(e,t)=>{let a=t;for(let n=0;n<8;n++)a=a&1?3988292384^a>>>1:a>>>1;return a}),$a=e=>{let t=-1;for(let a=0;a<e.length;a++)t=ba[(t^e[a])&255]^t>>>8;return~t>>>0};function va(e){const t=[],a=[],n=new TextEncoder;let r=0;const i=(c,u,d,g,w,$,h)=>{const v=new Uint8Array(u+g.length+d),b=new DataView(v.buffer),p=h?2:0;return b.setUint32(0,c,!0),h&&b.setUint16(4,20,!0),b.setUint16(4+p,20,!0),b.setUint16(12+p,23073,!0),b.setUint32(14+p,$,!0),b.setUint32(18+p,w.length,!0),b.setUint32(22+p,w.length,!0),b.setUint16(26+p,g.length,!0),b.setUint16(28+p,d,!0),v.set(g,u),d&&(b.setUint16(u+g.length,6534,!0),b.setUint16(u+g.length+2,d-4,!0)),v};for(const[c,u]of e){const d=n.encode(c),g=$a(u);let w=(64-(r+30+d.length)%64)%64;w&&w<4&&(w+=64);const $=i(67324752,30,w,d,u,g,!1),h=i(33639248,46,0,d,u,g,!0);new DataView(h.buffer).setUint32(42,r,!0),t.push($,u),a.push(h),r+=$.length+u.length}const s=a.reduce((c,u)=>c+u.length,0),o=new Uint8Array(22),l=new DataView(o.buffer);return l.setUint32(0,101010256,!0),l.setUint16(8,e.length,!0),l.setUint16(10,e.length,!0),l.setUint32(12,s,!0),l.setUint32(16,r,!0),new Blob([...t,...a,o],{type:"model/vnd.usdz+zip"})}const j=e=>Number(e.toFixed(6)).toString(),dt=1e-4;function Ge(e,t){const a=-e.w/2,n=e.w/2,r=-e.h/2,i=e.h/2,s=e.cx,o=e.cy-t.height/2,l=t.width/2,c=t.height/2,u=dt,d=[[s+a,o+r],[s+n,o+r],[s+n,o+i],[s+a,o+i]],g=[[-l,-c],[-l+u,-c],[-l,-c+u],[l,c],[l-u,c],[l,c-u]],w=[...d,...d,...g],$=[[0,0],[1,0],[1,1],[0,1],[0,0],[1,0],[1,1],[0,1],...g.map(()=>[0,0])],h=w.map((v,b)=>b>=4&&b<8?"(0, 0, -1)":"(0, 0, 1)");return`def Mesh "Recorte" (
			prepend apiSchemas = ["MaterialBindingAPI"]
		)
		{
			uniform bool doubleSided = 0
			uniform token subdivisionScheme = "none"
			float3[] extent = [(${j(-l)}, ${j(-c)}, 0), (${j(l)}, ${j(c)}, 0)]
			int[] faceVertexCounts = [3, 3, 3, 3, 3, 3]
			int[] faceVertexIndices = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 8, 9, 10, 11, 12, 13]
			point3f[] points = [${w.map(v=>`(${j(v[0])}, ${j(v[1])}, 0)`).join(", ")}]
			normal3f[] normals = [${h.join(", ")}] (
				interpolation = "vertex"
			)
			texCoord2f[] primvars:st = [${$.map(v=>`(${v[0]}, ${v[1]})`).join(", ")}] (
				interpolation = "vertex"
			)
			rel material:binding = </Diorama/Materiales/M${e.layer}>
		}`}function Xe(e,t,a,n){const r=e.cx,i=e.cy-t.height/2,s=t.width/2,o=t.height/2,l=dt;return[1,-1].map(c=>{const u=j(c*n),g=[...[[r-e.w/2,i-e.h/2],[r+e.w/2,i-e.h/2],[r+e.w/2,i+e.h/2],[r-e.w/2,i+e.h/2]],[-s,-o],[-s+l,-o],[-s,-o+l],[s,o],[s-l,o],[s,o-l]];return`			def Mesh "${c>0?"Cara":"Dorso"}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${j(-s)}, ${j(-o)}, ${u}), (${j(s)}, ${j(o)}, ${u})]
				int[] faceVertexCounts = [3, 3, 3, 3]
				int[] faceVertexIndices = [${c>0?"0, 1, 2, 0, 2, 3, 4, 5, 6, 7, 8, 9":"0, 2, 1, 0, 3, 2, 4, 6, 5, 7, 9, 8"}]
				point3f[] points = [${g.map(w=>`(${j(w[0])}, ${j(w[1])}, ${u})`).join(", ")}]
				normal3f[] normals = [${g.map(()=>`(0, 0, ${c})`).join(", ")}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0)] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${a}>
			}`}).join(`
`)}function Ma(e,t){const a=Math.round(N/we);return(e+t+(Math.floor(e/fe)%2&&e<a-fe?e%fe:0))%fe}function ka(e,t){const a=Math.round(N/we),n=[];for(let r=0;r<a;r++){const i=Ma(r,t)===e?"(1, 1, 1)":`(${re}, ${re}, ${re})`;n.push([r*we,i],[(r+1)*we-1/ee,i])}return n}const re=1e-4;function Sa(e){const t="(0, 0, 0)",a="(0, -1000, 0)",n="(1, 1, 1)",r=`(${re}, ${re}, ${re})`,i=1/ee,s=[[0,t]],o=[[0,e?r:n]];for(let l=e;l*ge<N+ge/2;l+=te){const c=(l-.5)*ge,u=c+ge;c>0&&(s.push([c-2*i,t],[c-i,a],[c,t]),o.push([c-2*i,r],[c-i,n])),u<N&&(s.push([u,t],[u+i,a],[u+2*i,t]),o.push([u+i,n],[u+2*i,r]))}return s.push([N,t]),o.push([N,e?r:n]),{at:s,size:o}}function Q(e,t,a,n="r"){const r=`/Diorama/Materiales/${e}`,i=(s,o,l,c)=>`
			def Shader "${s}"
			{
				uniform token info:id = "UsdUVTexture"
				asset inputs:file = @texturas/${o}@
				float2 inputs:st.connect = <${r}/UV.outputs:result>
				token inputs:sourceColorSpace = "${l}"
				token inputs:wrapS = "clamp"
				token inputs:wrapT = "clamp"
				${c}
			}`;return`
		def Material "${e}"
		{
			token outputs:surface.connect = <${r}/Base.outputs:surface>
			def Shader "Base"
			{
				uniform token info:id = "UsdPreviewSurface"
				color3f inputs:diffuseColor = (0, 0, 0)
				color3f inputs:emissiveColor${typeof t=="string"?`.connect = <${r}/Color.outputs:rgb>`:` = (${(t??[0,0,0]).map(s=>j(mt(s/255))).join(", ")})`}
				float inputs:opacity${a?`.connect = <${r}/Alfa.outputs:${n}>`:" = 1"}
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
			}${typeof t=="string"?i("Color",t,"sRGB","float3 outputs:rgb"):""}${a?i("Alfa",a,"raw",`float outputs:${n}`):""}
		}`}const ee=60,ne=(e,t,a)=>`${e} ${t}.timeSamples = { ${a.map(([n,r])=>`${j(n*ee)}: ${r}`).join(", ")} }`;function ja(e,t){const a=[];for(let n=0;n<N*ye;n++){const r=Qt(e,n),i=`(${j(r.x*t)}, ${j(r.y*t)}, 0)`;a.push([n/ye,i],[(n+1)/ye-1/ee,i])}return a}const Oa=(e,t)=>`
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
		}`,ht=e=>`Mota${Math.round(e*255)}`,mt=e=>e<=.04045?e/12.92:((e+.055)/1.055)**2.4;function Ca(e,t){const a=e.outline.length,n=[...e.outline,...e.outline].map(([s,o])=>`(${j(s*e.r)}, ${j(o*e.r)}, 0)`),r=(s,o)=>Array.from({length:a-2},(l,c)=>o?[s,s+c+2,s+c+1]:[s,s+c+1,s+c+2]).flat(),i=aa(e).map(s=>({t:s,...ta(e,s===N?N-1e-6:s)}));return`		def Xform "Mota${t}"
		{
			${ne("double3","xformOp:translate",i.map(s=>[s.t,`(${j(s.x)}, ${j(s.y)}, ${j(e.z)})`]))}
			${ne("double3","xformOp:scale",i.map(s=>[s.t,`(${j(s.size)}, ${j(s.size)}, ${j(s.size)})`]))}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:scale"]
			def Mesh "G" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${j(-2*e.r)}, ${j(-2*e.r)}, 0), (${j(2*e.r)}, ${j(2*e.r)}, 0)]
				int[] faceVertexCounts = [${Array(2*(a-2)).fill(3).join(", ")}]
				int[] faceVertexIndices = [${[...r(0,!1),...r(a,!0)].join(", ")}]
				point3f[] points = [${n.join(", ")}]
				normal3f[] normals = [${n.map((s,o)=>o<a?"(0, 0, 1)":"(0, 0, -1)").join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${ht(e.grey)}>
			}
		}`}const pt={Papel:[255,255,255],Canto:[212,212,212],Tinta:[26,26,26],Gris:[140,140,140],Claro:[205,205,205],Morado:[154,15,249],Lavanda:[241,228,255],...xa},oe=4;function Aa(){const e=document.createElement("canvas");e.width=e.height=256;const t=e.getContext("2d");return Object.values(pt).forEach((a,n)=>{t.fillStyle=`rgb(${a.join(",")})`,t.fillRect(n%oe*64,Math.floor(n/oe)*64,64,64)}),ae(e,"image/jpeg",1)}function Pe(e,t){const a=t.flatMap(o=>o.at),n=o=>`(${o.map(j).join(", ")})`,r=o=>{const l=Object.keys(pt).indexOf(o);return`(${(l%oe+.5)/oe}, ${1-(Math.floor(l/oe)+.5)/oe})`};let i=0;const s=t.flatMap(o=>{const l=i;return i+=o.at.length,Array.from({length:o.at.length-2},(c,u)=>[l,l+u+1,l+u+2]).flat()});return`			def Mesh "${e}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [${n([0,1,2].map(o=>Math.min(...a.map(l=>l[o]))))}, ${n([0,1,2].map(o=>Math.max(...a.map(l=>l[o]))))}]
				int[] faceVertexCounts = [${Array(s.length/3).fill(3).join(", ")}]
				int[] faceVertexIndices = [${s.join(", ")}]
				point3f[] points = [${a.map(n).join(", ")}]
				normal3f[] normals = [${t.flatMap(o=>o.at.map(()=>n(o.up))).join(", ")}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [${t.flatMap(o=>o.at.map(()=>r(o.paint))).join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/Tintas>
			}`}const K=(e,t,a="")=>`		def Xform "${e}"
		{
			double3 xformOp:translate = (${t.map(j).join(", ")})
			uniform token[] xformOpOrder = ["xformOp:translate"]
${a}
		}`,_e=(e,t,a="")=>`		def Xform "${e}"
		{
			double3 xformOp:translate = (0, 0, 0)
			float3 xformOp:rotateXYZ = (${t?180:0}, 0, 0)
			double3 xformOp:scale = ${t?"(0.01, 0.01, 0.01)":"(1, 1, 1)"}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:rotateXYZ", "xformOp:scale"]
${a}
		}`,Ae=(e,t=0)=>Pe("Tinta",e.map(a=>({paint:a.ink,up:[0,1,0],at:a.at.map(([n,r])=>[n,t+ya[a.ink],r])}))),de=9e-4;function gt(e,t,a,n){const r=[0,1,2].map(s=>j(Math.min(...a.map(o=>o[s])))),i=[0,1,2].map(s=>j(Math.max(...a.map(o=>o[s]))));return`			def Mesh "${e}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${r.join(", ")}), (${i.join(", ")})]
				int[] faceVertexCounts = [3, 3]
				int[] faceVertexIndices = [0, 1, 2, 0, 2, 3]
				point3f[] points = [${a.map(s=>`(${s.map(j).join(", ")})`).join(", ")}]
				normal3f[] normals = [(0, 1, 0), (0, 1, 0), (0, 1, 0), (0, 1, 0)] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [${n.map(s=>`(${s.map(j).join(", ")})`).join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${t}>
			}`}const Ia=(e,t)=>gt("Mancha",`Sombra${t}`,[[e.x,de,e.z+e.d],[e.x+e.w,de,e.z+e.d],[e.x+e.w,de,e.z],[e.x,de,e.z]],[[0,0],[1,0],[1,1],[0,1]]);function za(e){const t=Math.cos(e.turn),a=Math.sin(e.turn);return gt("Sello","Sello",[[-1,1],[1,1],[1,-1],[-1,-1]].map(([n,r])=>{const i=n*e.w/2,s=r*e.h/2;return[e.x+i*t+s*a,de+6e-4,e.z-i*a+s*t]}),[[0,0],[1,0],[1,1],[0,1]])}function ve(e,t){const a=Math.max(...e.planes.map(n=>n.z));return{...e,planes:e.planes.map(n=>({...n,z:a-(a-n.z)*t}))}}const xe=(e,t,a,n,r)=>[[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]].flatMap(([i,s,o])=>Array.from({length:13},(l,c)=>{const u=(o+c/12)*Math.PI/2;return[e+i*(a/2-r)+Math.cos(u)*r,t+s*(n/2-r)+Math.sin(u)*r]}));function Ke(e,t,a){for(const[n,r]of[[t,1],[a,-1]])e=e.flatMap((i,s)=>{const o=e[(s+1)%e.length],l=(i[0]-n)*r>=0,c=(o[0]-n)*r>=0,u=(n-i[0])/(o[0]-i[0]);return[...l?[i]:[],...l!==c?[[n,i[1]+(o[1]-i[1])*u]]:[]]});return e}function Ta(e,t){const a=t*.13/2,n=t*.36/2,r=t*.04,i=t*(.085+e*.05);return["Claro","Gris","Tinta"].map((s,o)=>{const l=(o-1)*i,c=(1-o)*i*.12;return{paint:s,up:2.4+o*.3,at:[[l-a,c-n-r],[l+a,c-n+r],[l+a,c+n+r],[l-a,c+n-r]]}})}function Ea(e,t,a,n,r,i){const s=Math.max(e.width,e.height),o=Math.min(.05,Math.max(.024,s*.068)),l=o*.08,c=W.length,u=o+l*2,d=o*c+l*2,g=Math.PI/6,w=Math.cos(g),$=Math.sin(g),h=o*.025,v=u/2+h,b=Math.max(...e.planes.map(A=>A.z))+s*.09+u+(a&&a.half<s*.32?s*.1:0),p=A=>[(A-(c-1)/2)*o,v*$,b-v*w],I=(A,M,P,D=!1)=>({paint:A,up:[0,D?-w:w,D?-$:$],at:(D?[...M].reverse():M).map(([R,H])=>[R,H*$+P/1e3*w,-H*w+P/1e3*$])}),T=A=>{const M=-p(A)[0],P=A?-o/2:-d,D=A<c-1?o/2:d,R=Ke(xe(M,0,d+h*2,u+h*2,u/2+h),P,D);return Pe("G",[I("Canto",R,0),I("Canto",R,0,!0),I("Papel",Ke(xe(M,0,d,u,u/2),P,D),.3),...Ta(A,o).map(H=>I(H.paint,H.at,H.up))])},B=xe(0,0,o,o,o/2),f=xe(0,0,o*.88,o*.88,o*.44),m=Pe("G",[I("Lavanda",f,1.5),...B.map((A,M)=>{const P=(M+1)%B.length;return I("Morado",[A,B[P],f[P],f[M]],1.8)})]),O=A=>Math.min(...ve(e,A).planes.map(M=>M.z)),E=[...W.map((A,M)=>K(`Mando${M}`,p(M),T(M))),K("Elegido",p(r),m),...W.flatMap((A,M)=>[K(`Sitio${M}`,p(M)),...a?[K(`Meta${M}_Fondo`,[0,0,O(A)])]:[],...ve(e,A).planes.map(P=>K(`Meta${M}_${P.layer}`,[0,e.height/2,P.z]))]),...n?[_e("SombraSi",!1),_e("SombraNo",!0)]:[]],z=`				def Preliminary_Trigger "Empezar"
				{
					token info:id = "SceneTransition"
					token type = "enter"
				}`,x=(A,M,P)=>`rel actions = [${P.join(", ")}]
					token info:id = "Group"
					bool loops = ${M?1:0}
					int performCount = ${M?0:1}
					token type = "${A}"`,S=(A,M,P,D,R)=>`					def Preliminary_Action "${A}"
					{
						rel affectedObjects = <${t}/${M}>
						double duration = ${D}
						token easeType = "${R}"
						token info:id = "Transform"
						token type = "absolute"
						rel xformTarget = <${t}/${P}>
					}`,k=i.map((A,M)=>`			def Preliminary_Behavior "Vida${M}"
			{
				rel triggers = [<${t}/Behaviors/Vida${M}/Empezar>]
				rel actions = <${t}/Behaviors/Vida${M}/Bucle>
				uniform bool exclusive = 0
${z}
				def Preliminary_Action "Bucle"
				{
					${x("serial",!0,[`<${t}/Behaviors/Vida${M}/Bucle/Animar>`])}
					def Preliminary_Action "Animar"
					{
						rel affectedObjects = <${t}/${A}>
						double start = 0
						double duration = ${N}
						double animationSpeed = 1
						bool reversed = 0
						bool reverses = 0
						token info:id = "StartAnimation"
						token multiplePerformOperation = "allow"
					}
				}
			}`),C=n?W.map((A,M)=>{const P=`${t}/Behaviors/Sombrear${M}`;return`			def Preliminary_Behavior "Sombrear${M}"
			{
				rel triggers = [<${P}/Toque>]
				rel actions = <${P}/Todas>
				uniform bool exclusive = 0
				def Preliminary_Trigger "Toque"
				{
					rel affectedObjects = <${t}/Mando${M}>
					token info:id = "TapGesture"
				}
				def Preliminary_Action "Todas"
				{
					${x("parallel",!1,W.map((D,R)=>`<${P}/Todas/Cambiar${R}>`))}
${W.map((D,R)=>S(`Cambiar${R}`,`Sombra${R}`,M===R?"SombraSi":"SombraNo",.01,"none")).join(`
`)}
				}
			}`}):[],F=W.map((A,M)=>{const P=`${t}/Behaviors/Separar${M}`,D=[...e.planes.map(R=>[`Mover${R.layer}`,`Capa${R.layer}`,`Meta${M}_${R.layer}`,.6]),...a?[["MoverFondo","MarcasFondo",`Meta${M}_Fondo`,.6]]:[],["Elegir","Elegido",`Sitio${M}`,.25]];return`			def Preliminary_Behavior "Separar${M}"
			{
				rel triggers = [<${P}/Toque>]
				rel actions = <${P}/Todas>
				uniform bool exclusive = 1
				def Preliminary_Trigger "Toque"
				{
					rel affectedObjects = <${t}/Mando${M}>
					token info:id = "TapGesture"
				}
				def Preliminary_Action "Todas"
				{
					${x("parallel",!1,D.map(R=>`<${P}/Todas/${R[0]}>`))}
${D.map(R=>S(...R,"inout")).join(`
`)}
				}
			}`});return`${E.join(`
`)}
		def Scope "Behaviors"
		{
${[...k,...F,...C].join(`
`)}
		}`}async function Pa(e,t,a){const n=Math.max(t.width,t.height),r=a.wiggle||e.some(f=>f.dirt.length||f.ink),i=r||a.motes.length>0,s=a.shadow?a.buttons?W.map(a.shadow):[a.shadow(1)]:[],o=a.marks?ft(t):null,l=a.buttons?ve(t,W[a.opensAt]):t,c=Math.min(...l.planes.map(f=>f.z)),u=t.planes.map(f=>f.z).sort((f,m)=>f-m),d=Math.min(.004,...u.slice(1).map((f,m)=>f-u[m]).filter(f=>f>0)),g=Math.max(2e-4,d*.25*W[0]),w=(f,m)=>{const{at:O,size:E}=Sa(m);return`
		def Xform "Tinta${m}"
		{
			${ne("double3","xformOp:translate",O)}
			${ne("double3","xformOp:scale",E)}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:scale"]
${Xe(f,t,`Tinta${f.layer}_${m}`,g/2)}
		}`},$=Array.from({length:te},(f,m)=>m),h=f=>(e[f.layer].color?Ge(f,t):"")+(e[f.layer].ink?$.map(m=>w(f,m)).join(""):"")+e[f.layer].dirt.map((m,O)=>`
		def Xform "Grunge${O}"
		{
			${ne("double3","xformOp:scale",ka(O,f.layer))}
			uniform token[] xformOpOrder = ["xformOp:scale"]
${Xe(f,t,`Grunge${f.layer}_${O}`,g)}
		}`).join(""),v=a.buttons?"/Diorama/Scenes/Scene":"/Diorama",b=`${l.planes.map(f=>`	def Xform "Capa${f.layer}"
	{
		double3 xformOp:translate = (0, ${j(t.height/2)}, ${j(f.z)})
		uniform token[] xformOpOrder = ["xformOp:translate"]
		${r?`def Xform "Wiggle"
		{
			${a.wiggle?ne("double3","xformOp:translate",ja(a.layerIndex(f.layer),n)):"double3 xformOp:translate = (0, 0, 0)"}
			uniform token[] xformOpOrder = ["xformOp:translate"]
			${h(f)}
		}`:Ge(f,t)}
${o?Ae(o.tick,-t.height/2):""}
	}`).join(`
`)}
${a.motes.length?K("Motas",[0,0,0],a.motes.map(Ca).join(`
`)):""}
${s.map((f,m)=>_e(`Sombra${m}`,a.buttons&&m!==a.opensAt,Ia(f,m))).join(`
`)}
${o?K("MarcasFrente",[0,0,0],Ae(o.front)+(a.stamp?`
`+za(o.stamp):""))+`
`+K("MarcasFondo",[0,0,c],Ae(o.back)):""}
${a.buttons?Ea(t,v,o,s.length>0,a.opensAt,[...r?t.planes.map(f=>`Capa${f.layer}/Wiggle`):[],...a.motes.length?["Motas"]:[]]):""}`,p=f=>{const{color:m,alpha:O,ink:E}=e[f.layer],z=x=>{const{pack:S,channel:k}=pe(x);return[`tinta${f.layer}_${S}.png`,"rgb"[k]]};return E?(m?Q(`M${f.layer}`,m instanceof Blob?`color${f.layer}.jpg`:m,...z(te)):"")+$.map(x=>Q(`Tinta${f.layer}_${x}`,E.tint,...z(x))).join(""):Q(`M${f.layer}`,`color${f.layer}.jpg`,O?`alfa${f.layer}.png`:null)},I=`#usda 1.0
(
	customLayerData = {
		string creator = "Diorame"
	}
	defaultPrim = "Diorama"
	metersPerUnit = 1
	upAxis = "Y"${i?`
	startTimeCode = 0
	endTimeCode = ${N*ee}
	timeCodesPerSecond = ${ee}
	framesPerSecond = ${ee}`:""}
)

def Xform "Diorama" (
	kind = "component"
)
{
	def Scope "Materiales"
	{${t.planes.map(p).join("")}${[...new Set(a.motes.map(f=>f.grey))].map(f=>Oa(ht(f),Array(3).fill(j(mt(f))).join(", "))).join("")}${t.planes.flatMap(f=>e[f.layer].dirt.map((m,O)=>Q(`Grunge${f.layer}_${O}`,null,`grunge${f.layer}_${O}.jpg`))).join("")}${s.map((f,m)=>Q(`Sombra${m}`,null,`sombra${m}.png`)).join("")}${o&&a.stamp?Q("Sello","sello.jpg","sello.png"):""}${o||a.buttons?Q("Tintas","tintas.jpg",null):""}
	}
${a.buttons?`	def Scope "Scenes" (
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
${b}
		}
	}`:b}
}
`,T=async f=>new Uint8Array(await f.arrayBuffer()),B=[["diorama.usda",new TextEncoder().encode(I)]];for(const f of t.planes){const{color:m,alpha:O,ink:E}=e[f.layer];m instanceof Blob&&B.push([`texturas/color${f.layer}.jpg`,await T(m)]);for(const[z,x]of(E?.packs??[]).entries())B.push([`texturas/tinta${f.layer}_${z}.png`,await T(x)]);O&&B.push([`texturas/alfa${f.layer}.png`,await T(O)]);for(const[z,x]of e[f.layer].dirt.entries())B.push([`texturas/grunge${f.layer}_${z}.jpg`,await T(x)])}for(const[f,m]of s.entries()){const O=ot(m.canvas);L(m.canvas),B.push([`texturas/sombra${f}.png`,await T(await ae(O,"image/png"))]),L(O)}return(o||a.buttons)&&B.push(["texturas/tintas.jpg",await T(await Aa())]),o&&a.stamp&&B.push(["texturas/sello.jpg",await T(a.stamp.color)],["texturas/sello.png",await T(a.stamp.alpha)]),va(B)}const _a=.45,qe=.5,Da=20;let ce=null;async function Ra(e,t,a,n){if(ce?.project===e&&ce.ink===a&&(ce.grunge||!t))return ce;const r=await Yt(e,n,void 0,a?Ut(e):null),i=t?await pa(at(e).grunge):null;try{const s=[];for(const o of r.layers){if(!n())throw new Error("superseded");s.push(await rt(o,r.box,i))}return ce={project:e,grunge:t,ink:a,scene:ca(r),files:s}}finally{tt(r.layers),i&&L(i.picture)}}async function Ua(e,t,a){const{scene:n,files:r}=await Ra(e,t.grunge,t.ink===!0,a),{motes:i}=at(e),s=t.marks&&n.layers.length>1,o=t.marks?await ga():null,l=ra(n,_a,s?qe:qe*W[t.spread]);return Pa(t.grunge?r:r.map(c=>({...c,dirt:[]})),l,{wiggle:t.wiggle,layerIndex:c=>n.layers[c].index,motes:t.particles?ea(l,i,na(i)):[],buttons:s,opensAt:t.spread,marks:t.marks,stamp:o?await fa(o):null,shadow:t.shadow?c=>ua(n,ve(l,c),512,ia(Da)):null})}let J=null;async function Ba(e,t,a){const n=JSON.stringify(t);if(!J||J.project!==e||J.choice!==n){const i=await Ua(e,t,a);if(!a())throw new Error("superseded");J&&URL.revokeObjectURL(J.url),J={project:e,choice:n,url:URL.createObjectURL(i)}}const{url:r}=J;return()=>{const i=document.createElement("a");i.rel="ar",i.href=r,i.download="diorama.usdz",i.append(document.createElement("img")),i.style.display="none",document.body.append(i),i.click(),window.setTimeout(()=>i.remove(),1e3)}}const Fa=[{key:"grunge",icon:"fx-grunge",label:"fx.texture.grunge.label"},{key:"particles",icon:"fx-particles",label:"fx.atmosphere.particles.label"},{key:"wiggle",icon:"fx-wiggle",label:"fx.atmosphere.stopMotion.label"},{key:"ink",icon:"fx-living-ink",label:"fx.atmosphere.livingInk.label"},{key:"shadow",icon:"table-shadow",label:"viewer.table.fx.shadow"},{key:"marks",icon:"format-frame",label:"viewer.table.fx.marks"}];function xt({control:e=!1,walks:t,pick:a,onPick:n,on:r,off:i}){const{t:s}=Me();return y.jsx(y.Fragment,{children:Fa.filter(o=>o.key!=="ink"||t).map(o=>y.jsxs("button",{type:"button","aria-pressed":a[o.key]===!0,onClick:()=>n({...a,[o.key]:!a[o.key]}),style:a[o.key]?r:i,children:[y.jsx(q,{name:o.icon,size:18}),s(e&&o.key==="marks"?"viewer.table.fx.marksApple":o.label)]},o.key))})}const La={look:"viewer.table.hint.look",help:"viewer.table.hint.help",tap:"viewer.table.hint.tap",plain:"viewer.table.hint.plain",on:"viewer.table.hint.on",adrift:"viewer.table.hint.adrift"},Na=7e3,Va=_.forwardRef(function({layered:t,walks:a,shown:n,hint:r,bare:i,pick:s,measures:o,onPick:l,onSize:c,onSpread:u,onDrop:d,onAgain:g,onExit:w},$){const{t:h,language:v}=Me(),[b,p]=_.useState(!1),[I,T]=_.useState(!1),[B,f]=_.useState(!1),m=_.useRef(null),O=Qe(m),E=_.useRef(0);_.useEffect(()=>{n&&r==="on"&&(E.current||=window.setTimeout(()=>f(!0),Na))},[n,r]),_.useEffect(()=>{if(n)return f(!1),p(!1),T(!1),()=>{window.clearTimeout(E.current),E.current=0}},[n]);const z=r==="on"||r==="adrift",x=r==="tap"||r==="plain",S=y.jsx("span",{role:"status",style:{font:`500 14px/1.4 ${kt.manrope}`,color:Ye.white,textShadow:"0 1px 6px rgba(0,0,0,0.8)",textAlign:"center",maxWidth:340},children:h(La[r])}),k=F=>F<1?`${Math.round(F*100)} cm`:`${F.toLocaleString(v,{minimumFractionDigits:1,maximumFractionDigits:1})} m`,C=(F,A,M,P,D,R,H,ke)=>y.jsxs("label",{style:{...Oe,flex:1,minWidth:0,cursor:"default"},children:[y.jsx("span",{"aria-hidden":!0,children:A}),y.jsx(Bt,{label:F,said:H,min:P,max:D,step:R,value:M,onChange:ke}),y.jsx("span",{style:{minWidth:52,textAlign:"right",fontVariantNumeric:"tabular-nums"},children:H})]});return y.jsxs("div",{ref:$,"data-table-overlay":"",style:{position:"fixed",inset:0,zIndex:3,display:n?"block":"none",touchAction:"none",userSelect:"none",WebkitUserSelect:"none"},children:[y.jsx("div",{ref:m,style:{position:"absolute",inset:0,pointerEvents:"none"}}),!i&&y.jsxs(y.Fragment,{children:[y.jsxs("div",{style:{position:"absolute",top:"max(12px, env(safe-area-inset-top))",left:12,right:12,display:"flex",justifyContent:"space-between",pointerEvents:"none"},children:[y.jsx(Ze,{onClick:w,style:{pointerEvents:"auto"}}),y.jsx("button",{type:"button","aria-expanded":b,"aria-label":h("viewer.fx"),title:h("viewer.fx"),onClick:()=>p(F=>!F),style:{...Ue,pointerEvents:"auto"},children:y.jsx(q,{name:"sparkles",size:20})})]}),y.jsxs("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",flexDirection:"column",alignItems:"center",gap:10,pointerEvents:"none"},children:[!(B&&r==="on")&&!(O&&b)&&S,z&&y.jsxs("div",{style:{width:"100%",maxWidth:420,display:"grid",gap:10,pointerEvents:"auto"},children:[I&&t&&y.jsx("div",{style:{display:"flex"},children:C(h("viewer.table.spread"),h("viewer.table.spread.brief"),Math.min(2,o.spread),0,2,.01,k(o.spread*o.size),u)}),y.jsxs("div",{style:{display:"flex",gap:8},children:[C(h("viewer.table.size"),h("viewer.table.size"),Math.min(2,o.size),.1,2,.01,k(o.size),c),t&&y.jsx("button",{type:"button","aria-expanded":I,"aria-label":h("viewer.table.spread"),title:h("viewer.table.spread"),onClick:()=>T(F=>!F),style:I?{...Y,width:44,padding:0}:Ue,children:y.jsx(q,{name:"layers",size:20})})]})]}),x&&y.jsxs("button",{type:"button",onClick:d,style:{...Y,pointerEvents:"auto"},children:[y.jsx(q,{name:"table",size:18}),h("viewer.table.drop")]}),z&&y.jsxs("button",{type:"button",onClick:g,style:{...Oe,pointerEvents:"auto"},children:[y.jsx(q,{name:"target",size:18}),h("viewer.table.again")]})]}),b&&y.jsx("div",{style:{position:"absolute",top:"calc(max(12px, env(safe-area-inset-top)) + 52px)",right:12,display:"grid",gridTemplateColumns:O?"1fr 1fr":"1fr",gap:8},children:y.jsx(xt,{walks:a,pick:s,onPick:l,on:{...Y,justifyContent:"flex-start"},off:{...Oe,justifyContent:"flex-start"}})})]}),i&&r==="adrift"&&y.jsx("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",justifyContent:"center"},children:S})]})});function Ha({browser:e,link:t}){const{t:a}=Me(),[n,r]=_.useState(null),i=async()=>{r(await St({url:t,text:""},!1)==="copied"?"copied":"failed")};return y.jsxs(y.Fragment,{children:[y.jsx("span",{children:a(e==="safari"?"viewer.table.elsewhere.safari":"viewer.table.elsewhere.chrome")}),e==="safari"&&y.jsx("a",{href:`x-safari-${t}`,style:{...Y,textDecoration:"none"},children:a("viewer.table.elsewhere.go")}),y.jsxs("button",{type:"button",onClick:()=>void i(),style:e==="safari"?Ie:Y,children:[y.jsx(q,{name:n==="copied"?"check":"duplicate",size:18}),y.jsx("span",{"aria-live":"polite",children:a(n==="copied"?"viewer.send.copied":"viewer.send.copy")})]}),n==="failed"&&y.jsx("p",{role:"alert",style:ze,children:a("viewer.table.elsewhere.copyFailed")}),y.jsx("p",{style:ze,children:a(e==="safari"?"viewer.table.elsewhere.safariFoot":"viewer.table.elsewhere.foot")})]})}const Wa={empty:"viewer.table.empty",failed:"viewer.table.failed",camera:"viewer.table.camera",unavailable:"viewer.send.unavailable",unsupported:"viewer.table.unsupported"},Ga={apple:!0,android:!1};function Xa({project:e,layered:t,pick:a,onPick:n,walks:r,way:i,arrived:s,elsewhere:o,measures:l,onClose:c}){const{t:u}=Me(),[d,g]=_.useState(i?"making":"unsupported"),[w,$]=_.useState(0),[h,v]=_.useState(s||i!==null&&Ga[i]),b=_.useRef(a);b.current=a;const[p,I]=_.useState(!1),[T,B]=_.useState("look"),[f,m]=_.useState(!1),[O,E]=_.useState({size:0,spread:0}),z=_.useCallback(()=>{const U=k.current;if(!U)return;const X=U.sizeNow(),Z=U.spreadNow();E({size:X,spread:Z}),l.current={size:X,depth:Z,spread:b.current.spread}},[l]),x=_.useRef(null),S=_.useRef(null),k=_.useRef(null),C=_.useRef(!1),F=_.useRef(c);F.current=c;const A=_.useCallback(async()=>{if(!(!S.current||C.current)){C.current=!0;try{await S.current(),le.tableOpened(i)}catch(U){console.warn("[table] camera",U),g("camera"),le.tableFailed("camera")}finally{C.current=!1}}},[i]);_.useEffect(()=>{if(!i){le.tableFailed("unsupported");return}let U=!1,X=()=>{};const Z=()=>!U;return(async()=>{if(i==="apple"){const V=await Ba(e,b.current,Z);S.current=async()=>{V(),F.current()};return}const{prepareArTable:se}=await jt(async()=>{const{prepareArTable:V}=await import("./arTable-BOAN8Fc5.js");return{prepareArTable:V}},__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12])).catch(()=>{throw new Error("unavailable")}),ie=await se(e,b.current.ink===!0,Z);X=ie.free,S.current=async()=>{m(!1),k.current=await ie.open(x.current,b.current,{onHint:B,onResized:z,onTapped:()=>m(je=>!je),onEnd:je=>{k.current=null,je&&le.tablePlaced(),U||F.current()}});const V=l.current;V.size!==void 0&&k.current.size(V.size),V.depth!==void 0&&V.spread===b.current.spread&&k.current.spread(V.depth),z(),g("open")}})().then(()=>{U||(g("ready"),!h&&navigator.userActivation?.isActive?A():v(!0))}).catch(se=>{if(U)return;const ie=se instanceof Error?se.message:"",V=ie===Te?"empty":ie==="unavailable"?"unavailable":"failed";console.warn("[table]",se),g(V),le.tableFailed(V==="failed"?"making":V)}),()=>{U=!0,k.current?.end(),S.current=null,X()}},[w,i==="apple"?JSON.stringify(a):""]);const M=_.useRef(null),P=Qe(M);_.useEffect(()=>{M.current?.focus()},[]);const D=d==="making"||d==="ready"||d==="open"?null:Wa[d],R=U=>{n(U),k.current?.setPick(U);const X=i==="android"&&!k.current&&U.ink!==a.ink;X&&$(Z=>Z+1),(X||i==="apple")&&g("making")},H=i==="apple"&&t,ke=D?o&&d==="unsupported"?"viewer.table.elsewhere":D:s?"viewer.table.arrived":h?"viewer.table.before":"viewer.table.making",yt=i!=="apple"?"viewer.table.where":H&&a.marks?"viewer.table.whereControl":"viewer.table.whereApple",Se=P&&p&&h&&!D,De=!D&&y.jsx("span",{style:ze,children:u("viewer.table.private")}),Re={display:"flex",flexDirection:"column",gap:12,minWidth:0};return y.jsxs(y.Fragment,{children:[d!=="open"&&y.jsx("div",{ref:M,tabIndex:-1,role:"dialog","aria-modal":"true","aria-label":u("viewer.table.button"),style:{...Ot,zIndex:2,outline:"none",background:Ye.viewer.backdrop},children:y.jsxs("div",{style:Se?{...Be,display:"grid",gridTemplateColumns:"1fr 1fr",gap:24,maxWidth:700}:Be,children:[y.jsxs("div",{style:Re,children:[y.jsxs("div",{style:{display:"flex",alignItems:"center",gap:8},children:[y.jsx("strong",{role:D?"alert":"status",style:{flex:1,fontSize:D&&!o?14:17},children:u(ke)}),!s&&y.jsx(Ze,{onClick:c})]}),!D&&h&&y.jsx("span",{children:u(yt)}),!D&&h&&y.jsxs("button",{type:"button",disabled:d!=="ready",onClick:()=>void A(),style:{...Y,opacity:d==="ready"?1:.55},children:[y.jsx(q,{name:"table",size:18}),y.jsx("span",{role:"status",children:u(d==="ready"?"viewer.table.button":"viewer.table.making")})]}),d==="unsupported"&&o&&y.jsx(Ha,{...o}),d==="camera"&&y.jsx("button",{type:"button",onClick:()=>void A(),style:Y,children:u("viewer.receive.retry")}),d==="failed"&&y.jsx("button",{type:"button",onClick:()=>{g("making"),$(U=>U+1)},style:Y,children:u("viewer.receive.retry")}),d==="unavailable"&&y.jsx(Ct,{}),y.jsxs("div",{style:{display:"flex",gap:8},children:[!D&&h&&y.jsxs("button",{type:"button","aria-expanded":p,onClick:()=>I(U=>!U),style:{...Ie,flex:1},children:[u("viewer.table.settings"),y.jsx(q,{name:p?"chevron-up":"chevron-down",size:16})]}),s&&y.jsx("button",{type:"button",onClick:c,style:{...Ie,flex:1},children:u("viewer.table.justLook")})]}),(Se||!p)&&De]}),!D&&h&&p&&y.jsxs("div",{style:Re,children:[y.jsx("div",{role:"group","aria-label":u("viewer.fx"),style:{display:"flex",flexWrap:"wrap",gap:8},children:y.jsx(xt,{control:H,walks:r,pick:a,onPick:R,on:It,off:At})}),t&&y.jsx(Ft,{spread:a.spread,onPick:U=>R({...a,spread:U})}),!Se&&De]})]})}),i==="android"&&y.jsx(Va,{ref:x,layered:t,walks:r,shown:d==="open",hint:T,bare:f,pick:a,measures:O,onPick:R,onSize:U=>{k.current?.size(U),z()},onSpread:U=>{k.current?.spread(U),z()},onDrop:()=>k.current?.drop(),onAgain:()=>k.current?.again(),onExit:()=>k.current?.end()})]})}const nn=Object.freeze(Object.defineProperty({__proto__:null,default:Xa},Symbol.toStringTag,{value:"Module"}));export{we as G,xa as I,N as L,ya as R,qe as T,ye as W,an as a,_a as b,ia as c,L as d,ft as e,ea as f,Jt as g,na as h,Da as i,at as j,pa as k,ra as l,ta as m,ga as n,Yt as o,nn as p,tt as r,ua as s,Qt as w};
