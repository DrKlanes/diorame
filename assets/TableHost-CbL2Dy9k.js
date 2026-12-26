const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/arTable-CEUoe3I6.js","assets/three-BNI1OtOG.js","assets/index-C7IRGlO7.js","assets/react-Dp8UUQdH.js","assets/index-VxM5DLJk.css","assets/viewerEngine-Bsj_dZZb.js","assets/diorRender-DsT_ZRwa.js","assets/inknut-antiqua-latin-700-normal-CR_W7426.js","assets/layerCanvas-De6h0ph2.js","assets/sendLazy-M4YnMIHi.js","assets/DioramaViewer-Bsu4c4U9.js","assets/wakeKeeper-C17av2dt.js","assets/sendInWindow-CgU7kR1X.js"])))=>i.map(i=>d[i]);
import{X as wt,V as ke,a3 as bt,b0 as $t,b1 as vt,av as H,a7 as be,ap as q,ab as Ke,a8 as Mt,ej as kt,g as se,_ as jt}from"./index-C7IRGlO7.js";import{j as x,r as I}from"./react-Dp8UUQdH.js";import{d as qe,e as Be,S as Y,C as je,R as Ce,i as Ie,b as St,h as Fe,j as Ot,U as At,k as Ct}from"./sendLazy-M4YnMIHi.js";import{u as Ye,V as It,S as zt}from"./DioramaViewer-Bsu4c4U9.js";import{stateOf as Ze,byZ as Tt}from"./diorRender-DsT_ZRwa.js";import{l as Et}from"./layerCanvas-De6h0ph2.js";import{p as Pt,i as _t,e as Dt,f as Rt,g as F,h as Ut,j as Bt,N as Ft,k as de,l as Je,m as Nt,n as ye,o as _e,I as De,S as Qe,q as pe,r as Lt}from"./viewerEngine-Bsj_dZZb.js";const ze="nothing to stand";async function Wt(e,t=()=>!0,a=null){const n={...Ze(e),isOnionSkinEnabled:!1,isAnimationMode:!1};await wt(n.images);const r=Tt(n.shapes),i=[...r.keys()].sort((h,g)=>g-h),s=Pt(n,r,i);if(!s.length)throw new Error(ze);const{plans:o,splits:l,scales:u}=a?_t(e):{plans:s,splits:[],scales:Dt(s,s.map(()=>1))},c=[];for(const[h,g]of o.entries()){const S=u[h],v=Math.max(1,Math.round(g.w*S)),y=Math.max(1,Math.round(g.h*S)),R={state:n,shapesByZ:r,sortedZs:i},U=i.map(ke).filter(w=>w!==ke(g.z)),N=l[h],A=a&&N?Rt(R,g,U,N,a,v,y):null,$=ke(g.z),f=A?{index:$,canvas:A.outline,sheets:A.sheets,x:A.x,y:A.y,w:A.w,h:A.h}:{index:$,canvas:Et(R,g.z,U,g,v,y),x:g.x,y:g.y,w:g.w,h:g.h};if(c.push(n.layerPositions?{...f,position:bt(n.layerPositions,$)}:f),await new Promise(w=>setTimeout(w,0)),!t())throw et(c),new Error("superseded")}if(Vt(c),!c.length)throw new Error(ze);const d=Math.min(...c.map(h=>h.x)),p=Math.min(...c.map(h=>h.y)),m={x:d,y:p,w:Math.max(...c.map(h=>h.x+h.w))-d,h:Math.max(...c.map(h=>h.y+h.h))-p};return{layers:c,box:m}}function et(e){for(const t of e)F(t.canvas),t.sheets&&Ut(t.sheets)}function Vt(e){for(let t=e.length-1;t>=0;t--){const a=e[t],n=a.canvas.width,r=a.canvas.height;if(a.sheets)continue;const i=a.canvas.getContext("2d").getImageData(0,0,n,r).data;let s=n,o=r,l=-1,u=-1;for(let m=0;m<r;m++)for(let h=0;h<n;h++)i[(m*n+h)*4+3]>12&&(h<s&&(s=h),h>l&&(l=h),m<o&&(o=m),u=m);if(l<0){F(a.canvas),e.splice(t,1);continue}s=Math.max(0,s-2),o=Math.max(0,o-2),l=Math.min(n,l+3),u=Math.min(r,u+3);const c=document.createElement("canvas");c.width=l-s,c.height=u-o,c.getContext("2d").drawImage(a.canvas,-s,-o),F(a.canvas),a.canvas=c;const d=a.w/n,p=a.h/r;a.x+=s*d,a.y+=o*p,a.w=c.width*d,a.h=c.height*p}}function tt(e){const t=Ze(e),a=Bt(t,{...Ft,grunge:!0,particles:!0,wiggle:!0});return{grunge:(a.grunge??.5)>=.8?.65:.35,motes:a.particles}}const B=12,me=4,ge=.4,Se={x:0,y:0};function Ht(e,t){return vt(`layer-${e}`,t%(B*me),.5,1,!1,1,Se,!0),{x:Se.x/800,y:Se.y/800}}function Gt(e,t,a,n){const r=d=>{const p=Math.sin((n+a*7)*123.456+d)*1e4;return p-Math.floor(p)},i=Math.hypot(e.w,e.h),s=i*1.3/Math.min(t.width,t.height),o=r(1)*Math.PI*2,l=i*.13,u=s*(r(4)>.5?1:-1),c=s*(r(5)>.5?1:-1);return[Math.cos(o)*u,Math.sin(o)*u,-Math.sin(o)*c,Math.cos(o)*c,e.x+e.w/2+(r(2)-.5)*2*l,e.y+e.h/2+(r(3)-.5)*2*l]}const ue=1/14;function Xt(e,t,a){const n=Math.max(e.width,e.height),r=n/1400,i=e.width+n*.25,s=e.height+n*.12,o=e.depth+n*.35;return $t(a).map((l,u)=>{const c=l.rotation,d=Math.cos(c),p=Math.sin(c),m=t.type==="circle"?Array.from({length:14},(h,g)=>[Math.cos(g*Math.PI/7),Math.sin(g*Math.PI/7)]):t.type==="square"?[[-1,-1],[1,-1],[1,1],[-1,1]]:l.strokeShape.map(h=>[h.x,h.y]);return{x:l.x/3e3*i,y:s/2+l.y/2e3*s,z:(l.z/2500+.5)*o,dx:l.vx*n*.5,dy:l.vy*n*.5+n*.03,r:l.r*t.size*r,grey:(l.shade<.5?Math.floor(l.shade*4)*30:195+Math.floor((l.shade-.5)*4)*40)/255,phase:u*.618034%1,outline:m.map(([h,g])=>[h*d-g*p,h*p+g*d])}})}function Kt(e,t){const a=(t/B+e.phase)%1;return{x:e.x+e.dx*(a-.5),y:Math.max(e.r,e.y+e.dy*(a-.5)),size:Math.max(1e-4,Math.min(1,a/ue,(1-a)/ue))}}function qt(e){return[0,...[-e.phase+ue,1-e.phase-ue,1-e.phase-1e-4,1-e.phase,1-e.phase+ue].map(a=>a*B).filter(a=>a>0&&a<B),B]}const Yt=e=>Math.round(40+70*e.intensity),Ne=new WeakMap;function Zt(e){let t=Ne.get(e);if(t!==void 0)return t;t=0;const a=e.box.x+e.box.w/2,n=e.box.y+e.box.h*.75;for(const r of e.layers){if(r.y+r.h<n)continue;const i=document.createElement("canvas"),s=i.width=96,o=i.height=96,l=i.getContext("2d",{willReadFrequently:!0});l.drawImage(r.canvas,0,0,s,o);const u=l.getImageData(0,0,s,o).data;for(let c=0;c<s*o;c++)u[c*4+3]>60&&r.y+(Math.floor(c/s)+.5)/o*r.h>n&&(t=Math.max(t,Math.abs(r.x+(c%s+.5)/s*r.w-a)))}return Ne.set(e,t),t}function Jt(e,t,a){const n=t/Math.max(e.box.w,e.box.h),r=c=>c.position??c.index,i=e.layers.map(r),s=Math.min(...i),o=Math.max(...i)-s,l=o?a*t:0;return{planes:e.layers.map((c,d)=>({layer:d,cx:(c.x+c.w/2-e.box.x-e.box.w/2)*n,cy:(e.box.y+e.box.h-c.y-c.h/2)*n,z:o?((r(c)-s)/o-.5)*l:0,w:c.w*n,h:c.h*n})),width:e.box.w*n,height:e.box.h*n,depth:l,foot:Zt(e)*n}}const Le=.45,Qt=.8,ea=e=>({x:Math.sin(e*Math.PI/180)*Le,z:-Math.cos(e*Math.PI/180)*Le}),ta=[{from:-1,full:0,to:.07,blur:.011,weight:1},{from:0,full:.07,to:.4,blur:.03,weight:.72},{from:.07,full:.4,to:1.5,blur:.065,weight:.5}],xe=(e,t)=>{const a=document.createElement("canvas");return a.width=Math.max(1,Math.round(e)),a.height=Math.max(1,Math.round(t)),a},We=new WeakMap;function at(e){let t=We.get(e);if(!t){const a=Math.min(1,384/Math.max(e.width,e.height));t=xe(e.width*a,e.height*a);const n=t.getContext("2d");n.imageSmoothingQuality="high",n.drawImage(e,0,0,t.width,t.height),n.globalCompositeOperation="source-in",n.fillRect(0,0,t.width,t.height),We.set(e,t)}return t}const aa=e=>({...e,layers:e.layers.map(t=>({...t,canvas:at(t.canvas)}))});function na(e,t,a,n){const r=Math.max(t.width,t.height),i=r*.2,s=t.planes.map(y=>y.z),o=-t.width/2+Math.min(0,n.x)*t.height-i,l=t.width+Math.abs(n.x)*t.height+i*2,u=Math.min(...s)+Math.min(0,n.z)*t.height-i,c=Math.max(...s)+Math.max(0,n.z)*t.height+i-u,d=a/Math.max(l,c),p=Math.round(l*d),m=Math.round(c*d),h=new Float32Array(p*m).fill(1);for(const y of ta){const R=Math.max(1,Math.round(y.blur*r*d)),U=xe(p,m).getContext("2d",{willReadFrequently:!0});for(const $ of t.planes){const f=at(e.layers[$.layer].canvas),w=xe(f.width,f.height),j=w.getContext("2d"),_=$.cy+$.h/2,P=O=>(_-O*r)/$.h*f.height;if((_-$.h)/r>y.to||_/r<y.from){F(w);continue}j.drawImage(f,0,0),j.globalCompositeOperation="destination-in";const M=j.createLinearGradient(0,P(y.to),0,P(y.from)),L=(y.to-y.full)/(y.to-y.from);M.addColorStop(0,"rgba(0,0,0,0)"),M.addColorStop(L,"#000"),M.addColorStop(1,y.from<0?"#000":"rgba(0,0,0,0)"),j.fillStyle=M,j.fillRect(0,0,w.width,w.height);const D=$.h/f.height*d;U.setTransform($.w/f.width*d,0,-n.x*D,-n.z*D,($.cx-$.w/2+n.x*_-o)*d,($.z+n.z*_-u)*d),U.drawImage(w,0,0),F(w)}const N=U.getImageData(0,0,p,m).data;F(U.canvas);let A=new Float32Array(p*m);for(let $=0;$<A.length;$++)A[$]=N[$*4+3]/255;for(let $=0;$<3;$++)A=Ve(Ve(A,p,m,R),m,p,R);for(let $=0;$<A.length;$++)h[$]*=1-A[$]*y.weight*Qt}const g=xe(p,m),S=g.getContext("2d"),v=S.createImageData(p,m);for(let y=0;y<h.length;y++)v.data[y*4+3]=(1-h[y])*255;return S.putImageData(v,0,0),{canvas:g,x:o,z:u,w:l,d:c}}function Ve(e,t,a,n){const r=new Float32Array(t*a),i=2*n+1;for(let s=0;s<a;s++){let o=0;const l=s*t;for(let u=0;u<=n&&u<t;u++)o+=e[l+u];for(let u=0;u<t;u++)r[u*a+s]=o/i,u+n+1<t&&(o+=e[l+u+n+1]),u-n>=0&&(o-=e[l+u-n])}return r}const le=3,G=(e,t,a)=>new Promise((n,r)=>e.toBlob(i=>i?n(i):r(new Error("no memory for a texture")),t,a));function nt(e){const t=de(e.width,e.height),a=e.getContext("2d").getImageData(0,0,t.width,t.height),n=a.data;for(let r=0;r<n.length;r+=4)n[r]=n[r+1]=n[r+2]=n[r+3],n[r+3]=255;return t.getContext("2d").putImageData(a,0,0),t}async function ot(e,t,a){if(e.sheets)return la(e,e.sheets,t,a);const n=e.canvas,r=n.width,i=n.height,s=Je(n),o=nt(n),l=o.getContext("2d").getImageData(0,0,r,i).data;let u=!0;for(let d=0;u&&d<l.length;d+=4)u=l[d]>=250;const c={color:await G(s,"image/jpeg",.93),alpha:u?null:await G(o,"image/png"),dirt:a?await rt(e,t,r,i,d=>ra(d,s,o,a.level),a):[]};return F(s),F(o),c}async function oa(e){const t=de(e.naturalWidth,e.naturalHeight);t.getContext("2d").drawImage(e,0,0);const a=await ot({index:0,canvas:t,x:0,y:0,w:1,h:1},{x:0,y:0,w:1,h:1},null);return F(t),{color:a.color,alpha:a.alpha}}async function rt(e,t,a,n,r,i){const s=Math.max(1,a>>1),o=Math.max(1,n>>1),l=m=>{const h=de(s,o).getContext("2d",{willReadFrequently:!0});m(h);const{data:g}=h.getImageData(0,0,s,o);return F(h.canvas),g},u=r(m=>l(h=>h.drawImage(m,0,0,s,o))),c=s/e.w,d=o/e.h,p=[];for(let m=0;m<le;m++){const h=l(y=>{y.setTransform(c,0,0,d,-e.x*c,-e.y*d),y.transform(...Gt(t,i.picture,e.index,m)),y.drawImage(i.picture,-i.picture.width/2,-i.picture.height/2)}),g=de(s,o),S=g.getContext("2d"),v=S.createImageData(s,o);for(let y=0;y<u.length;y++)v.data[y*4]=v.data[y*4+1]=v.data[y*4+2]=u[y]*Math.max(0,1-h[y*4]/127.5),v.data[y*4+3]=255;S.putImageData(v,0,0),p.push(await G(g,"image/jpeg",.85)),F(g)}return p}const st=e=>e<.5?1:(1-e)/e;function ra(e,t,a,n){const r=e(t),i=e(a),s=new Float32Array(r.length/4);for(let o=0;o<s.length;o++)s[o]=i[o*4]*n*st((r[o*4]+r[o*4+1]+r[o*4+2])/765);return s}function sa(e,t,a){return"poses"in t?it(t.poses.map(e),(n,r)=>[n[r+3],(n[r]+n[r+1]+n[r+2])/765],a):ia(e,t,a)}function it(e,t,a){const n=new Float32Array(e[0].length/4).fill(1/0);for(const r of e)for(let i=0;i<n.length;i++){const[s,o]=t(r,i*4);n[i]=Math.min(n[i],s?s*a*st(o):0)}return n}function ia(e,{packs:t,still:a,inks:n},r){const i=t.map(e),s=(d,p=0)=>(d[p]+d[p+1]+d[p+2])/765,o=a instanceof HTMLCanvasElement?e(a):null,l=a&&!o?s(a):0,u=ye(Qe),c=Array.from({length:De},(d,p)=>({length:i[0].length,coats:n.map((m,h)=>({...ye(_e(h,p)),light:s(m)}))}));return it(c,({coats:d},p)=>{let m=i[u.pack][p+u.channel]/255,h=m*(o?s(o,p):l);for(const g of d){const S=i[g.pack][p+g.channel]/255;h=h*(1-S)+S*g.light,m=m*(1-S)+S}return[m*255,m?h/m:0]},r)}async function la(e,t,a,n){const{width:r,height:i}="poses"in t?t.poses[0]:t.packs[0],s=n?await rt(e,a,r,i,c=>sa(c,t,n.level),n):[];if("poses"in t)return{color:null,alpha:null,dirt:s,ink:await ca(t,r,i)};const{packs:o,still:l,inks:u}=t;return{color:l instanceof HTMLCanvasElement?await G(l,"image/jpeg",.93):l,alpha:null,dirt:s,ink:{packs:await Promise.all(o.map(c=>G(c,"image/png"))),tints:u}}}async function ca({poses:e},t,a){const n=Array.from({length:Nt(0)},()=>new ImageData(t,a)),r=[],i=[];for(const s of n)new Uint32Array(s.data.buffer).fill(4278190080);for(const[s,o]of e.entries()){const{pack:l,channel:u}=ye(_e(0,s)),c=o.getContext("2d").getImageData(0,0,t,a).data,d=n[l].data;for(let m=0;m<c.length;m+=4)d[m+u]=c[m+3];const p=Je(o);r.push(await G(p,"image/jpeg",.93)),F(p)}for(const s of n){const o=de(t,a);o.getContext("2d").putImageData(s,0,0),i.push(await G(o,"image/png")),F(o)}return{packs:i,tints:[],colors:r}}function lt(e){return new Promise(t=>{const a=new Image;a.onload=()=>t(a),a.onerror=()=>t(null),window.setTimeout(()=>t(null),8e3),a.src=e})}async function ua(e){const t=await lt("/viewer/grunge.webp");if(!t)return null;const a=document.createElement("canvas");return a.width=2048,a.height=Math.round(t.naturalHeight*2048/t.naturalWidth),a.getContext("2d").drawImage(t,0,0,a.width,a.height),{picture:a,level:e}}const fa=()=>lt("/viewer/table-stamp.webp"),da={Rosa:[230,111,177],Azul:[66,97,161],Acento:[154,15,248]},pa={Rosa:2e-4,Azul:4e-4,Acento:6e-4},fe=(e,t,a,n,r)=>({ink:e,at:[[t-n/2,a+r/2],[t+n/2,a+r/2],[t+n/2,a-r/2],[t-n/2,a-r/2]]}),ct=(e,t,a,n)=>({ink:e,at:Array.from({length:20},(r,i)=>[t+Math.cos(i*Math.PI/10)*n,a-Math.sin(i*Math.PI/10)*n])}),ha=(e,t,a,n,r)=>Array.from({length:28},(i,s)=>{const o=(l,u)=>[t+Math.cos(l*Math.PI/14)*u,a-Math.sin(l*Math.PI/14)*u];return{ink:e,at:[o(s,n-r/2),o(s,n+r/2),o(s+1,n+r/2),o(s+1,n-r/2)]}}),Te=(e,t)=>[...e.map(a=>({ink:"Rosa",at:a.at.map(([n,r])=>[n+t,r+t*.7])})),...e];function ut(e,t,a,n){return[...Te([...ha("Azul",e,t,a,n),fe("Azul",e,t,a*3.4,n),fe("Azul",e,t,n,a*3.4)],n*.9),ct("Acento",e,t,a*.34)]}function ft(e){const t=Math.max(e.width,e.height),a=t*.02,n=t*.004,r=t*.05,i=t*.018,s=Math.min(e.width/2,Math.max(e.foot,t*.25))+a,o=Math.max(...e.planes.map(c=>c.z))+a,l=(c,d,p)=>[fe("Azul",c*(s+i+r/2),d,r,n),fe("Azul",c*s,d+p*(i+r/2),n,r)],u=t*.126;return{front:[...Te([...l(-1,o,1),...l(1,o,1)],n*.9),...ut(s-t*.045,o+t*.045,t*.014,n*.8)],back:Te([...l(-1,-a,-1),...l(1,-a,-1)],n*.9),tick:[-1,1].map(c=>fe("Azul",c*(s+i+r*.2),0,r*.4,n*.7)),stamp:{x:-s+t*.02+u/2,z:o+t*.055,w:u,h:u*.638,turn:.035},half:s,margin:a}}function Za(e){const t=ft(e),a=Math.min(...e.planes.map(o=>o.z)),n=Math.max(...e.planes.map(o=>o.z)),r=Math.max(e.width,e.height)*.0045,i=[];for(let o=-Math.floor(t.half/.05)*.05;o<=t.half;o+=.05)for(let l=-Math.floor((t.margin-a)/.05)*.05;l<=n+t.margin;l+=.05)Math.hypot(o,l)>.03&&i.push(ct("Azul",o,l,r*.6));const s=o=>({...o,at:o.at.map(([l,u])=>[l,u+a])});return[...i,...t.front.slice(0,8),...t.back.map(s),...ut(0,0,.014,r)]}const ma=Uint32Array.from({length:256},(e,t)=>{let a=t;for(let n=0;n<8;n++)a=a&1?3988292384^a>>>1:a>>>1;return a}),ga=e=>{let t=-1;for(let a=0;a<e.length;a++)t=ma[(t^e[a])&255]^t>>>8;return~t>>>0};function xa(e){const t=[],a=[],n=new TextEncoder;let r=0;const i=(u,c,d,p,m,h,g)=>{const S=new Uint8Array(c+p.length+d),v=new DataView(S.buffer),y=g?2:0;return v.setUint32(0,u,!0),g&&v.setUint16(4,20,!0),v.setUint16(4+y,20,!0),v.setUint16(12+y,23073,!0),v.setUint32(14+y,h,!0),v.setUint32(18+y,m.length,!0),v.setUint32(22+y,m.length,!0),v.setUint16(26+y,p.length,!0),v.setUint16(28+y,d,!0),S.set(p,c),d&&(v.setUint16(c+p.length,6534,!0),v.setUint16(c+p.length+2,d-4,!0)),S};for(const[u,c]of e){const d=n.encode(u),p=ga(c);let m=(64-(r+30+d.length)%64)%64;m&&m<4&&(m+=64);const h=i(67324752,30,m,d,c,p,!1),g=i(33639248,46,0,d,c,p,!0);new DataView(g.buffer).setUint32(42,r,!0),t.push(h,c),a.push(g),r+=h.length+c.length}const s=a.reduce((u,c)=>u+c.length,0),o=new Uint8Array(22),l=new DataView(o.buffer);return l.setUint32(0,101010256,!0),l.setUint16(8,e.length,!0),l.setUint16(10,e.length,!0),l.setUint32(12,s,!0),l.setUint32(16,r,!0),new Blob([...t,...a,o],{type:"model/vnd.usdz+zip"})}const k=e=>Number(e.toFixed(6)).toString(),dt=1e-4;function He(e,t){const a=-e.w/2,n=e.w/2,r=-e.h/2,i=e.h/2,s=e.cx,o=e.cy-t.height/2,l=t.width/2,u=t.height/2,c=dt,d=[[s+a,o+r],[s+n,o+r],[s+n,o+i],[s+a,o+i]],p=[[-l,-u],[-l+c,-u],[-l,-u+c],[l,u],[l-c,u],[l,u-c]],m=[...d,...d,...p],h=[[0,0],[1,0],[1,1],[0,1],[0,0],[1,0],[1,1],[0,1],...p.map(()=>[0,0])],g=m.map((S,v)=>v>=4&&v<8?"(0, 0, -1)":"(0, 0, 1)");return`def Mesh "Recorte" (
			prepend apiSchemas = ["MaterialBindingAPI"]
		)
		{
			uniform bool doubleSided = 0
			uniform token subdivisionScheme = "none"
			float3[] extent = [(${k(-l)}, ${k(-u)}, 0), (${k(l)}, ${k(u)}, 0)]
			int[] faceVertexCounts = [3, 3, 3, 3, 3, 3]
			int[] faceVertexIndices = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 8, 9, 10, 11, 12, 13]
			point3f[] points = [${m.map(S=>`(${k(S[0])}, ${k(S[1])}, 0)`).join(", ")}]
			normal3f[] normals = [${g.join(", ")}] (
				interpolation = "vertex"
			)
			texCoord2f[] primvars:st = [${h.map(S=>`(${S[0]}, ${S[1]})`).join(", ")}] (
				interpolation = "vertex"
			)
			rel material:binding = </Diorama/Materiales/M${e.layer}>
		}`}function Oe(e,t,a,n){const r=e.cx,i=e.cy-t.height/2,s=t.width/2,o=t.height/2,l=dt;return[1,-1].map(u=>{const c=k(u*n),p=[...[[r-e.w/2,i-e.h/2],[r+e.w/2,i-e.h/2],[r+e.w/2,i+e.h/2],[r-e.w/2,i+e.h/2]],[-s,-o],[-s+l,-o],[-s,-o+l],[s,o],[s-l,o],[s,o-l]];return`			def Mesh "${u>0?"Cara":"Dorso"}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${k(-s)}, ${k(-o)}, ${c}), (${k(s)}, ${k(o)}, ${c})]
				int[] faceVertexCounts = [3, 3, 3, 3]
				int[] faceVertexIndices = [${u>0?"0, 1, 2, 0, 2, 3, 4, 5, 6, 7, 8, 9":"0, 2, 1, 0, 3, 2, 4, 6, 5, 7, 9, 8"}]
				point3f[] points = [${p.map(m=>`(${k(m[0])}, ${k(m[1])}, ${c})`).join(", ")}]
				normal3f[] normals = [${p.map(()=>`(0, 0, ${u})`).join(", ")}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0)] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${a}>
			}`}).join(`
`)}function ya(e,t){const a=Math.round(B/ge);return(e+t+(Math.floor(e/le)%2&&e<a-le?e%le:0))%le}function wa(e,t){const a=Math.round(B/ge),n=[];for(let r=0;r<a;r++){const i=ya(r,t)===e?"(1, 1, 1)":`(${ne}, ${ne}, ${ne})`;n.push([r*ge,i],[(r+1)*ge-1/ee,i])}return n}const ne=1e-4;function ba(e){const t="(0, 0, 0)",a="(0, -1000, 0)",n="(1, 1, 1)",r=`(${ne}, ${ne}, ${ne})`,i=1/ee,s=[[0,t]],o=[[0,e?r:n]];for(let l=e;l*pe<B+pe/2;l+=De){const u=(l-.5)*pe,c=u+pe;u>0&&(s.push([u-2*i,t],[u-i,a],[u,t]),o.push([u-2*i,r],[u-i,n])),c<B&&(s.push([c,t],[c+i,a],[c+2*i,t]),o.push([c+i,n],[c+2*i,r]))}return s.push([B,t]),o.push([B,e?r:n]),{at:s,size:o}}function J(e,t,a,n="r"){const r=`/Diorama/Materiales/${e}`,i=(s,o,l,u)=>`
			def Shader "${s}"
			{
				uniform token info:id = "UsdUVTexture"
				asset inputs:file = @texturas/${o}@
				float2 inputs:st.connect = <${r}/UV.outputs:result>
				token inputs:sourceColorSpace = "${l}"
				token inputs:wrapS = "clamp"
				token inputs:wrapT = "clamp"
				${u}
			}`;return`
		def Material "${e}"
		{
			token outputs:surface.connect = <${r}/Base.outputs:surface>
			def Shader "Base"
			{
				uniform token info:id = "UsdPreviewSurface"
				color3f inputs:diffuseColor = (0, 0, 0)
				color3f inputs:emissiveColor${typeof t=="string"?`.connect = <${r}/Color.outputs:rgb>`:` = (${(t??[0,0,0]).map(s=>k(ht(s/255))).join(", ")})`}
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
		}`}const ee=60,te=(e,t,a)=>`${e} ${t}.timeSamples = { ${a.map(([n,r])=>`${k(n*ee)}: ${r}`).join(", ")} }`;function $a(e,t){const a=[];for(let n=0;n<B*me;n++){const r=Ht(e,n),i=`(${k(r.x*t)}, ${k(r.y*t)}, 0)`;a.push([n/me,i],[(n+1)/me-1/ee,i])}return a}const va=(e,t)=>`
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
		}`,pt=e=>`Mota${Math.round(e*255)}`,ht=e=>e<=.04045?e/12.92:((e+.055)/1.055)**2.4;function Ma(e,t){const a=e.outline.length,n=[...e.outline,...e.outline].map(([s,o])=>`(${k(s*e.r)}, ${k(o*e.r)}, 0)`),r=(s,o)=>Array.from({length:a-2},(l,u)=>o?[s,s+u+2,s+u+1]:[s,s+u+1,s+u+2]).flat(),i=qt(e).map(s=>({t:s,...Kt(e,s===B?B-1e-6:s)}));return`		def Xform "Mota${t}"
		{
			${te("double3","xformOp:translate",i.map(s=>[s.t,`(${k(s.x)}, ${k(s.y)}, ${k(e.z)})`]))}
			${te("double3","xformOp:scale",i.map(s=>[s.t,`(${k(s.size)}, ${k(s.size)}, ${k(s.size)})`]))}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:scale"]
			def Mesh "G" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${k(-2*e.r)}, ${k(-2*e.r)}, 0), (${k(2*e.r)}, ${k(2*e.r)}, 0)]
				int[] faceVertexCounts = [${Array(2*(a-2)).fill(3).join(", ")}]
				int[] faceVertexIndices = [${[...r(0,!1),...r(a,!0)].join(", ")}]
				point3f[] points = [${n.join(", ")}]
				normal3f[] normals = [${n.map((s,o)=>o<a?"(0, 0, 1)":"(0, 0, -1)").join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${pt(e.grey)}>
			}
		}`}const mt={Papel:[255,255,255],Canto:[212,212,212],Tinta:[26,26,26],Gris:[140,140,140],Claro:[205,205,205],Morado:[154,15,249],Lavanda:[241,228,255],...da},ae=4;function ka(){const e=document.createElement("canvas");e.width=e.height=256;const t=e.getContext("2d");return Object.values(mt).forEach((a,n)=>{t.fillStyle=`rgb(${a.join(",")})`,t.fillRect(n%ae*64,Math.floor(n/ae)*64,64,64)}),G(e,"image/jpeg",1)}function Ee(e,t){const a=t.flatMap(o=>o.at),n=o=>`(${o.map(k).join(", ")})`,r=o=>{const l=Object.keys(mt).indexOf(o);return`(${(l%ae+.5)/ae}, ${1-(Math.floor(l/ae)+.5)/ae})`};let i=0;const s=t.flatMap(o=>{const l=i;return i+=o.at.length,Array.from({length:o.at.length-2},(u,c)=>[l,l+c+1,l+c+2]).flat()});return`			def Mesh "${e}" (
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
			double3 xformOp:translate = (${t.map(k).join(", ")})
			uniform token[] xformOpOrder = ["xformOp:translate"]
${a}
		}`,Pe=(e,t,a="")=>`		def Xform "${e}"
		{
			double3 xformOp:translate = (0, 0, 0)
			float3 xformOp:rotateXYZ = (${t?180:0}, 0, 0)
			double3 xformOp:scale = ${t?"(0.01, 0.01, 0.01)":"(1, 1, 1)"}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:rotateXYZ", "xformOp:scale"]
${a}
		}`,Ae=(e,t=0)=>Ee("Tinta",e.map(a=>({paint:a.ink,up:[0,1,0],at:a.at.map(([n,r])=>[n,t+pa[a.ink],r])}))),ce=9e-4;function gt(e,t,a,n){const r=[0,1,2].map(s=>k(Math.min(...a.map(o=>o[s])))),i=[0,1,2].map(s=>k(Math.max(...a.map(o=>o[s]))));return`			def Mesh "${e}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${r.join(", ")}), (${i.join(", ")})]
				int[] faceVertexCounts = [3, 3]
				int[] faceVertexIndices = [0, 1, 2, 0, 2, 3]
				point3f[] points = [${a.map(s=>`(${s.map(k).join(", ")})`).join(", ")}]
				normal3f[] normals = [(0, 1, 0), (0, 1, 0), (0, 1, 0), (0, 1, 0)] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [${n.map(s=>`(${s.map(k).join(", ")})`).join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${t}>
			}`}const ja=(e,t)=>gt("Mancha",`Sombra${t}`,[[e.x,ce,e.z+e.d],[e.x+e.w,ce,e.z+e.d],[e.x+e.w,ce,e.z],[e.x,ce,e.z]],[[0,0],[1,0],[1,1],[0,1]]);function Sa(e){const t=Math.cos(e.turn),a=Math.sin(e.turn);return gt("Sello","Sello",[[-1,1],[1,1],[1,-1],[-1,-1]].map(([n,r])=>{const i=n*e.w/2,s=r*e.h/2;return[e.x+i*t+s*a,ce+6e-4,e.z-i*a+s*t]}),[[0,0],[1,0],[1,1],[0,1]])}function we(e,t){const a=Math.max(...e.planes.map(n=>n.z));return{...e,planes:e.planes.map(n=>({...n,z:a-(a-n.z)*t}))}}const he=(e,t,a,n,r)=>[[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]].flatMap(([i,s,o])=>Array.from({length:13},(l,u)=>{const c=(o+u/12)*Math.PI/2;return[e+i*(a/2-r)+Math.cos(c)*r,t+s*(n/2-r)+Math.sin(c)*r]}));function Ge(e,t,a){for(const[n,r]of[[t,1],[a,-1]])e=e.flatMap((i,s)=>{const o=e[(s+1)%e.length],l=(i[0]-n)*r>=0,u=(o[0]-n)*r>=0,c=(n-i[0])/(o[0]-i[0]);return[...l?[i]:[],...l!==u?[[n,i[1]+(o[1]-i[1])*c]]:[]]});return e}function Oa(e,t){const a=t*.13/2,n=t*.36/2,r=t*.04,i=t*(.085+e*.05);return["Claro","Gris","Tinta"].map((s,o)=>{const l=(o-1)*i,u=(1-o)*i*.12;return{paint:s,up:2.4+o*.3,at:[[l-a,u-n-r],[l+a,u-n+r],[l+a,u+n+r],[l-a,u+n-r]]}})}function Aa(e,t,a,n,r,i){const s=Math.max(e.width,e.height),o=Math.min(.05,Math.max(.024,s*.068)),l=o*.08,u=H.length,c=o+l*2,d=o*u+l*2,p=Math.PI/6,m=Math.cos(p),h=Math.sin(p),g=o*.025,S=c/2+g,v=Math.max(...e.planes.map(O=>O.z))+s*.09+c+(a&&a.half<s*.32?s*.1:0),y=O=>[(O-(u-1)/2)*o,S*h,v-S*m],R=(O,b,C,z=!1)=>({paint:O,up:[0,z?-m:m,z?-h:h],at:(z?[...b].reverse():b).map(([T,V])=>[T,V*h+C/1e3*m,-V*m+C/1e3*h])}),U=O=>{const b=-y(O)[0],C=O?-o/2:-d,z=O<u-1?o/2:d,T=Ge(he(b,0,d+g*2,c+g*2,c/2+g),C,z);return Ee("G",[R("Canto",T,0),R("Canto",T,0,!0),R("Papel",Ge(he(b,0,d,c,c/2),C,z),.3),...Oa(O,o).map(V=>R(V.paint,V.at,V.up))])},N=he(0,0,o,o,o/2),A=he(0,0,o*.88,o*.88,o*.44),$=Ee("G",[R("Lavanda",A,1.5),...N.map((O,b)=>{const C=(b+1)%N.length;return R("Morado",[O,N[C],A[C],A[b]],1.8)})]),f=O=>Math.min(...we(e,O).planes.map(b=>b.z)),w=[...H.map((O,b)=>K(`Mando${b}`,y(b),U(b))),K("Elegido",y(r),$),...H.flatMap((O,b)=>[K(`Sitio${b}`,y(b)),...a?[K(`Meta${b}_Fondo`,[0,0,f(O)])]:[],...we(e,O).planes.map(C=>K(`Meta${b}_${C.layer}`,[0,e.height/2,C.z]))]),...n?[Pe("SombraSi",!1),Pe("SombraNo",!0)]:[]],j=`				def Preliminary_Trigger "Empezar"
				{
					token info:id = "SceneTransition"
					token type = "enter"
				}`,_=(O,b,C)=>`rel actions = [${C.join(", ")}]
					token info:id = "Group"
					bool loops = ${b?1:0}
					int performCount = ${b?0:1}
					token type = "${O}"`,P=(O,b,C,z,T)=>`					def Preliminary_Action "${O}"
					{
						rel affectedObjects = <${t}/${b}>
						double duration = ${z}
						token easeType = "${T}"
						token info:id = "Transform"
						token type = "absolute"
						rel xformTarget = <${t}/${C}>
					}`,M=i.map((O,b)=>`			def Preliminary_Behavior "Vida${b}"
			{
				rel triggers = [<${t}/Behaviors/Vida${b}/Empezar>]
				rel actions = <${t}/Behaviors/Vida${b}/Bucle>
				uniform bool exclusive = 0
${j}
				def Preliminary_Action "Bucle"
				{
					${_("serial",!0,[`<${t}/Behaviors/Vida${b}/Bucle/Animar>`])}
					def Preliminary_Action "Animar"
					{
						rel affectedObjects = <${t}/${O}>
						double start = 0
						double duration = ${B}
						double animationSpeed = 1
						bool reversed = 0
						bool reverses = 0
						token info:id = "StartAnimation"
						token multiplePerformOperation = "allow"
					}
				}
			}`),L=n?H.map((O,b)=>{const C=`${t}/Behaviors/Sombrear${b}`;return`			def Preliminary_Behavior "Sombrear${b}"
			{
				rel triggers = [<${C}/Toque>]
				rel actions = <${C}/Todas>
				uniform bool exclusive = 0
				def Preliminary_Trigger "Toque"
				{
					rel affectedObjects = <${t}/Mando${b}>
					token info:id = "TapGesture"
				}
				def Preliminary_Action "Todas"
				{
					${_("parallel",!1,H.map((z,T)=>`<${C}/Todas/Cambiar${T}>`))}
${H.map((z,T)=>P(`Cambiar${T}`,`Sombra${T}`,b===T?"SombraSi":"SombraNo",.01,"none")).join(`
`)}
				}
			}`}):[],D=H.map((O,b)=>{const C=`${t}/Behaviors/Separar${b}`,z=[...e.planes.map(T=>[`Mover${T.layer}`,`Capa${T.layer}`,`Meta${b}_${T.layer}`,.6]),...a?[["MoverFondo","MarcasFondo",`Meta${b}_Fondo`,.6]]:[],["Elegir","Elegido",`Sitio${b}`,.25]];return`			def Preliminary_Behavior "Separar${b}"
			{
				rel triggers = [<${C}/Toque>]
				rel actions = <${C}/Todas>
				uniform bool exclusive = 1
				def Preliminary_Trigger "Toque"
				{
					rel affectedObjects = <${t}/Mando${b}>
					token info:id = "TapGesture"
				}
				def Preliminary_Action "Todas"
				{
					${_("parallel",!1,z.map(T=>`<${C}/Todas/${T[0]}>`))}
${z.map(T=>P(...T,"inout")).join(`
`)}
				}
			}`});return`${w.join(`
`)}
		def Scope "Behaviors"
		{
${[...M,...D,...L].join(`
`)}
		}`}async function Ca(e,t,a){const n=Math.max(t.width,t.height),r=a.wiggle||e.some(f=>f.dirt.length||f.ink),i=r||a.motes.length>0,s=a.shadow?a.buttons?H.map(a.shadow):[a.shadow(1)]:[],o=a.marks?ft(t):null,l=a.buttons?we(t,H[a.opensAt]):t,u=Math.min(...l.planes.map(f=>f.z)),c=t.planes.map(f=>f.z).sort((f,w)=>f-w),d=Math.min(.004,...c.slice(1).map((f,w)=>f-c[w]).filter(f=>f>0)),p=Math.max(2e-4,d*.25*H[0]),m=f=>Math.max(1,e[f.layer].ink.tints.length),h=(f,w,j)=>`Tinta${f.layer}_${w}${j?`_${j}`:""}`,g=(f,w)=>{const{at:j,size:_}=ba(w);return`
		def Xform "Tinta${w}"
		{
			${te("double3","xformOp:translate",j)}
			${te("double3","xformOp:scale",_)}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:scale"]
${Array.from({length:m(f)},(P,M)=>M?`			def Xform "Encima"
			{
${Oe(f,t,h(f,w,M),p*2/3)}
			}`:Oe(f,t,h(f,w,M),p/(m(f)+1))).join(`
`)}
		}`},S=Array.from({length:De},(f,w)=>w),v=f=>(e[f.layer].color?He(f,t):"")+(e[f.layer].ink?S.map(w=>g(f,w)).join(""):"")+e[f.layer].dirt.map((w,j)=>`
		def Xform "Grunge${j}"
		{
			${te("double3","xformOp:scale",wa(j,f.layer))}
			uniform token[] xformOpOrder = ["xformOp:scale"]
${Oe(f,t,`Grunge${f.layer}_${j}`,p)}
		}`).join(""),y=a.buttons?"/Diorama/Scenes/Scene":"/Diorama",R=`${l.planes.map(f=>`	def Xform "Capa${f.layer}"
	{
		double3 xformOp:translate = (0, ${k(t.height/2)}, ${k(f.z)})
		uniform token[] xformOpOrder = ["xformOp:translate"]
		${r?`def Xform "Wiggle"
		{
			${a.wiggle?te("double3","xformOp:translate",$a(a.layerIndex(f.layer),n)):"double3 xformOp:translate = (0, 0, 0)"}
			uniform token[] xformOpOrder = ["xformOp:translate"]
			${v(f)}
		}`:He(f,t)}
${o?Ae(o.tick,-t.height/2):""}
	}`).join(`
`)}
${a.motes.length?K("Motas",[0,0,0],a.motes.map(Ma).join(`
`)):""}
${s.map((f,w)=>Pe(`Sombra${w}`,a.buttons&&w!==a.opensAt,ja(f,w))).join(`
`)}
${o?K("MarcasFrente",[0,0,0],Ae(o.front)+(a.stamp?`
`+Sa(o.stamp):""))+`
`+K("MarcasFondo",[0,0,u],Ae(o.back)):""}
${a.buttons?Aa(t,y,o,s.length>0,a.opensAt,[...r?t.planes.map(f=>`Capa${f.layer}/Wiggle`):[],...a.motes.length?["Motas"]:[]]):""}`,U=f=>{const{color:w,alpha:j,ink:_}=e[f.layer],P=M=>{const{pack:L,channel:D}=ye(M);return[`tinta${f.layer}_${L}.png`,"rgb"[D]]};return _?(w?J(`M${f.layer}`,w instanceof Blob?`color${f.layer}.jpg`:w,...P(Qe)):"")+S.flatMap(M=>(_.colors?[`tinta${f.layer}_color${M}.jpg`]:_.tints).map((L,D)=>J(h(f,M,D),L,...P(_e(D,M))))).join(""):J(`M${f.layer}`,`color${f.layer}.jpg`,j?`alfa${f.layer}.png`:null)},N=`#usda 1.0
(
	customLayerData = {
		string creator = "Diorame"
	}
	defaultPrim = "Diorama"
	metersPerUnit = 1
	upAxis = "Y"${i?`
	startTimeCode = 0
	endTimeCode = ${B*ee}
	timeCodesPerSecond = ${ee}
	framesPerSecond = ${ee}`:""}
)

def Xform "Diorama" (
	kind = "component"
)
{
	def Scope "Materiales"
	{${t.planes.map(U).join("")}${[...new Set(a.motes.map(f=>f.grey))].map(f=>va(pt(f),Array(3).fill(k(ht(f))).join(", "))).join("")}${t.planes.flatMap(f=>e[f.layer].dirt.map((w,j)=>J(`Grunge${f.layer}_${j}`,null,`grunge${f.layer}_${j}.jpg`))).join("")}${s.map((f,w)=>J(`Sombra${w}`,null,`sombra${w}.png`)).join("")}${o&&a.stamp?J("Sello","sello.jpg","sello.png"):""}${o||a.buttons?J("Tintas","tintas.jpg",null):""}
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
${R}
		}
	}`:R}
}
`,A=async f=>new Uint8Array(await f.arrayBuffer()),$=[["diorama.usda",new TextEncoder().encode(N)]];for(const f of t.planes){const{color:w,alpha:j,ink:_}=e[f.layer];w instanceof Blob&&$.push([`texturas/color${f.layer}.jpg`,await A(w)]);for(const[P,M]of(_?.packs??[]).entries())$.push([`texturas/tinta${f.layer}_${P}.png`,await A(M)]);for(const[P,M]of(_?.colors??[]).entries())$.push([`texturas/tinta${f.layer}_color${P}.jpg`,await A(M)]);j&&$.push([`texturas/alfa${f.layer}.png`,await A(j)]);for(const[P,M]of e[f.layer].dirt.entries())$.push([`texturas/grunge${f.layer}_${P}.jpg`,await A(M)])}for(const[f,w]of s.entries()){const j=nt(w.canvas);F(w.canvas),$.push([`texturas/sombra${f}.png`,await A(await G(j,"image/png"))]),F(j)}return(o||a.buttons)&&$.push(["texturas/tintas.jpg",await A(await ka())]),o&&a.stamp&&$.push(["texturas/sello.jpg",await A(a.stamp.color)],["texturas/sello.png",await A(a.stamp.alpha)]),xa($)}const Ia=.45,Xe=.5,za=20;let ie=null;async function Ta(e,t,a,n){if(ie?.project===e&&ie.ink===a&&(ie.grunge||!t))return ie;const r=await Wt(e,n,a?Lt(e):null),i=t?await ua(tt(e).grunge):null;try{const s=[];for(const o of r.layers){if(!n())throw new Error("superseded");s.push(await ot(o,r.box,i))}return ie={project:e,grunge:t,ink:a,scene:aa(r),files:s}}finally{et(r.layers),i&&F(i.picture)}}async function Ea(e,t,a){const{scene:n,files:r}=await Ta(e,t.grunge,t.ink===!0,a),{motes:i}=tt(e),s=t.marks&&n.layers.length>1,o=t.marks?await fa():null,l=Jt(n,Ia,s?Xe:Xe*H[t.spread]);return Ca(t.grunge?r:r.map(u=>({...u,dirt:[]})),l,{wiggle:t.wiggle,layerIndex:u=>n.layers[u].index,motes:t.particles?Xt(l,i,Yt(i)):[],buttons:s,opensAt:t.spread,marks:t.marks,stamp:o?await oa(o):null,shadow:t.shadow?u=>na(n,we(l,u),512,ea(za)):null})}let Q=null;async function Pa(e,t,a){const n=JSON.stringify(t);if(!Q||Q.project!==e||Q.choice!==n){const i=await Ea(e,t,a);if(!a())throw new Error("superseded");Q&&URL.revokeObjectURL(Q.url),Q={project:e,choice:n,url:URL.createObjectURL(i)}}const{url:r}=Q;return()=>{const i=document.createElement("a");i.rel="ar",i.href=r,i.download="diorama.usdz",i.append(document.createElement("img")),i.style.display="none",document.body.append(i),i.click(),window.setTimeout(()=>i.remove(),1e3)}}const _a=[{key:"grunge",icon:"fx-grunge",label:"fx.texture.grunge.label"},{key:"particles",icon:"fx-particles",label:"fx.atmosphere.particles.label"},{key:"wiggle",icon:"fx-wiggle",label:"fx.atmosphere.stopMotion.label"},{key:"ink",icon:"fx-living-ink",label:"fx.atmosphere.livingInk.label"},{key:"shadow",icon:"table-shadow",label:"viewer.table.fx.shadow"},{key:"marks",icon:"format-frame",label:"viewer.table.fx.marks"}];function xt({control:e=!1,walks:t,pick:a,onPick:n,on:r,off:i}){const{t:s}=be();return x.jsx(x.Fragment,{children:_a.filter(o=>o.key!=="ink"||t).map(o=>x.jsxs("button",{type:"button","aria-pressed":a[o.key]===!0,onClick:()=>n({...a,[o.key]:!a[o.key]}),style:a[o.key]?r:i,children:[x.jsx(q,{name:o.icon,size:18}),s(e&&o.key==="marks"?"viewer.table.fx.marksApple":o.label)]},o.key))})}const Da={look:"viewer.table.hint.look",help:"viewer.table.hint.help",tap:"viewer.table.hint.tap",plain:"viewer.table.hint.plain",on:"viewer.table.hint.on",adrift:"viewer.table.hint.adrift"},Ra=7e3,Ua=I.forwardRef(function({layered:t,walks:a,shown:n,hint:r,bare:i,pick:s,measures:o,onPick:l,onSize:u,onSpread:c,onDrop:d,onAgain:p,onExit:m},h){const{t:g,language:S}=be(),[v,y]=I.useState(!1),[R,U]=I.useState(!1),[N,A]=I.useState(!1),$=I.useRef(null),f=Ye($),w=I.useRef(0);I.useEffect(()=>{n&&r==="on"&&(w.current||=window.setTimeout(()=>A(!0),Ra))},[n,r]),I.useEffect(()=>{if(n)return A(!1),y(!1),U(!1),()=>{window.clearTimeout(w.current),w.current=0}},[n]);const j=r==="on"||r==="adrift",_=r==="tap"||r==="plain",P=x.jsx("span",{role:"status",style:{font:`500 14px/1.4 ${Mt.manrope}`,color:Ke.white,textShadow:"0 1px 6px rgba(0,0,0,0.8)",textAlign:"center",maxWidth:340},children:g(Da[r])}),M=D=>D<1?`${Math.round(D*100)} cm`:`${D.toLocaleString(S,{minimumFractionDigits:1,maximumFractionDigits:1})} m`,L=(D,O,b,C,z,T,V,$e)=>x.jsxs("label",{style:{...je,flex:1,minWidth:0,cursor:"default"},children:[x.jsx("span",{"aria-hidden":!0,children:O}),x.jsx(It,{label:D,said:V,min:C,max:z,step:T,value:b,onChange:$e}),x.jsx("span",{style:{minWidth:52,textAlign:"right",fontVariantNumeric:"tabular-nums"},children:V})]});return x.jsxs("div",{ref:h,"data-table-overlay":"",style:{position:"fixed",inset:0,zIndex:3,display:n?"block":"none",touchAction:"none",userSelect:"none",WebkitUserSelect:"none"},children:[x.jsx("div",{ref:$,style:{position:"absolute",inset:0,pointerEvents:"none"}}),!i&&x.jsxs(x.Fragment,{children:[x.jsxs("div",{style:{position:"absolute",top:"max(12px, env(safe-area-inset-top))",left:12,right:12,display:"flex",justifyContent:"space-between",pointerEvents:"none"},children:[x.jsx(qe,{onClick:m,style:{pointerEvents:"auto"}}),x.jsx("button",{type:"button","aria-expanded":v,"aria-label":g("viewer.fx"),title:g("viewer.fx"),onClick:()=>y(D=>!D),style:{...Be,pointerEvents:"auto"},children:x.jsx(q,{name:"sparkles",size:20})})]}),x.jsxs("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",flexDirection:"column",alignItems:"center",gap:10,pointerEvents:"none"},children:[!(N&&r==="on")&&!(f&&v)&&P,j&&x.jsxs("div",{style:{width:"100%",maxWidth:420,display:"grid",gap:10,pointerEvents:"auto"},children:[R&&t&&x.jsx("div",{style:{display:"flex"},children:L(g("viewer.table.spread"),g("viewer.table.spread.brief"),Math.min(2,o.spread),0,2,.01,M(o.spread*o.size),c)}),x.jsxs("div",{style:{display:"flex",gap:8},children:[L(g("viewer.table.size"),g("viewer.table.size"),Math.min(2,o.size),.1,2,.01,M(o.size),u),t&&x.jsx("button",{type:"button","aria-expanded":R,"aria-label":g("viewer.table.spread"),title:g("viewer.table.spread"),onClick:()=>U(D=>!D),style:R?{...Y,width:44,padding:0}:Be,children:x.jsx(q,{name:"layers",size:20})})]})]}),_&&x.jsxs("button",{type:"button",onClick:d,style:{...Y,pointerEvents:"auto"},children:[x.jsx(q,{name:"table",size:18}),g("viewer.table.drop")]}),j&&x.jsxs("button",{type:"button",onClick:p,style:{...je,pointerEvents:"auto"},children:[x.jsx(q,{name:"target",size:18}),g("viewer.table.again")]})]}),v&&x.jsx("div",{style:{position:"absolute",top:"calc(max(12px, env(safe-area-inset-top)) + 52px)",right:12,display:"grid",gridTemplateColumns:f?"1fr 1fr":"1fr",gap:8},children:x.jsx(xt,{walks:a,pick:s,onPick:l,on:{...Y,justifyContent:"flex-start"},off:{...je,justifyContent:"flex-start"}})})]}),i&&r==="adrift"&&x.jsx("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",justifyContent:"center"},children:P})]})});function Ba({browser:e,link:t}){const{t:a}=be(),[n,r]=I.useState(null),i=async()=>{r(await kt({url:t,text:""},!1)==="copied"?"copied":"failed")};return x.jsxs(x.Fragment,{children:[x.jsx("span",{children:a(e==="safari"?"viewer.table.elsewhere.safari":"viewer.table.elsewhere.chrome")}),e==="safari"&&x.jsx("a",{href:`x-safari-${t}`,style:{...Y,textDecoration:"none"},children:a("viewer.table.elsewhere.go")}),x.jsxs("button",{type:"button",onClick:()=>void i(),style:e==="safari"?Ce:Y,children:[x.jsx(q,{name:n==="copied"?"check":"duplicate",size:18}),x.jsx("span",{"aria-live":"polite",children:a(n==="copied"?"viewer.send.copied":"viewer.send.copy")})]}),n==="failed"&&x.jsx("p",{role:"alert",style:Ie,children:a("viewer.table.elsewhere.copyFailed")}),x.jsx("p",{style:Ie,children:a(e==="safari"?"viewer.table.elsewhere.safariFoot":"viewer.table.elsewhere.foot")})]})}const Fa={empty:"viewer.table.empty",failed:"viewer.table.failed",camera:"viewer.table.camera",unavailable:"viewer.send.unavailable",unsupported:"viewer.table.unsupported"},Na={apple:!0,android:!1};function La({project:e,layered:t,pick:a,onPick:n,walks:r,way:i,arrived:s,elsewhere:o,measures:l,onClose:u}){const{t:c}=be(),[d,p]=I.useState(i?"making":"unsupported"),[m,h]=I.useState(0),[g,S]=I.useState(s||i!==null&&Na[i]),v=I.useRef(a);v.current=a;const[y,R]=I.useState(!1),[U,N]=I.useState("look"),[A,$]=I.useState(!1),[f,w]=I.useState({size:0,spread:0}),j=I.useCallback(()=>{const E=M.current;if(!E)return;const X=E.sizeNow(),Z=E.spreadNow();w({size:X,spread:Z}),l.current={size:X,depth:Z,spread:v.current.spread}},[l]),_=I.useRef(null),P=I.useRef(null),M=I.useRef(null),L=I.useRef(!1),D=I.useRef(u);D.current=u;const O=I.useCallback(async()=>{if(!(!P.current||L.current)){L.current=!0;try{await P.current(),se.tableOpened(i)}catch(E){console.warn("[table] camera",E),p("camera"),se.tableFailed("camera")}finally{L.current=!1}}},[i]);I.useEffect(()=>{if(!i){se.tableFailed("unsupported");return}let E=!1,X=()=>{};const Z=()=>!E;return(async()=>{if(i==="apple"){const W=await Pa(e,v.current,Z);P.current=async()=>{W(),D.current()};return}const{prepareArTable:oe}=await jt(async()=>{const{prepareArTable:W}=await import("./arTable-CEUoe3I6.js");return{prepareArTable:W}},__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12])).catch(()=>{throw new Error("unavailable")}),re=await oe(e,v.current.ink===!0,Z);X=re.free,P.current=async()=>{$(!1),M.current=await re.open(_.current,v.current,{onHint:N,onResized:j,onTapped:()=>$(Me=>!Me),onEnd:Me=>{M.current=null,Me&&se.tablePlaced(),E||D.current()}});const W=l.current;W.size!==void 0&&M.current.size(W.size),W.depth!==void 0&&W.spread===v.current.spread&&M.current.spread(W.depth),j(),p("open")}})().then(()=>{E||(p("ready"),!g&&navigator.userActivation?.isActive?O():S(!0))}).catch(oe=>{if(E)return;const re=oe instanceof Error?oe.message:"",W=re===ze?"empty":re==="unavailable"?"unavailable":"failed";console.warn("[table]",oe),p(W),se.tableFailed(W==="failed"?"making":W)}),()=>{E=!0,M.current?.end(),P.current=null,X()}},[m,i==="apple"?JSON.stringify(a):""]);const b=I.useRef(null),C=Ye(b);I.useEffect(()=>{b.current?.focus()},[]);const z=d==="making"||d==="ready"||d==="open"?null:Fa[d],T=E=>{n(E),M.current?.setPick(E);const X=i==="android"&&!M.current&&E.ink!==a.ink;X&&h(Z=>Z+1),(X||i==="apple")&&p("making")},V=i==="apple"&&t,$e=z?o&&d==="unsupported"?"viewer.table.elsewhere":z:s?"viewer.table.arrived":g?"viewer.table.before":"viewer.table.making",yt=i!=="apple"?"viewer.table.where":V&&a.marks?"viewer.table.whereControl":"viewer.table.whereApple",ve=C&&y&&g&&!z,Re=!z&&x.jsx("span",{style:Ie,children:c("viewer.table.private")}),Ue={display:"flex",flexDirection:"column",gap:12,minWidth:0};return x.jsxs(x.Fragment,{children:[d!=="open"&&x.jsx("div",{ref:b,tabIndex:-1,role:"dialog","aria-modal":"true","aria-label":c("viewer.table.button"),style:{...St,zIndex:2,outline:"none",background:Ke.viewer.backdrop},children:x.jsxs("div",{style:ve?{...Fe,display:"grid",gridTemplateColumns:"1fr 1fr",gap:24,maxWidth:700}:Fe,children:[x.jsxs("div",{style:Ue,children:[x.jsxs("div",{style:{display:"flex",alignItems:"center",gap:8},children:[x.jsx("strong",{role:z?"alert":"status",style:{flex:1,fontSize:z&&!o?14:17},children:c($e)}),!s&&x.jsx(qe,{onClick:u})]}),!z&&g&&x.jsx("span",{children:c(yt)}),!z&&g&&x.jsxs("button",{type:"button",disabled:d!=="ready",onClick:()=>void O(),style:{...Y,opacity:d==="ready"?1:.55},children:[x.jsx(q,{name:"table",size:18}),x.jsx("span",{role:"status",children:c(d==="ready"?"viewer.table.button":"viewer.table.making")})]}),d==="unsupported"&&o&&x.jsx(Ba,{...o}),d==="camera"&&x.jsx("button",{type:"button",onClick:()=>void O(),style:Y,children:c("viewer.receive.retry")}),d==="failed"&&x.jsx("button",{type:"button",onClick:()=>{p("making"),h(E=>E+1)},style:Y,children:c("viewer.receive.retry")}),d==="unavailable"&&x.jsx(Ot,{}),x.jsxs("div",{style:{display:"flex",gap:8},children:[!z&&g&&x.jsxs("button",{type:"button","aria-expanded":y,onClick:()=>R(E=>!E),style:{...Ce,flex:1},children:[c("viewer.table.settings"),x.jsx(q,{name:y?"chevron-up":"chevron-down",size:16})]}),s&&x.jsx("button",{type:"button",onClick:u,style:{...Ce,flex:1},children:c("viewer.table.justLook")})]}),(ve||!y)&&Re]}),!z&&g&&y&&x.jsxs("div",{style:Ue,children:[x.jsx("div",{role:"group","aria-label":c("viewer.fx"),style:{display:"flex",flexWrap:"wrap",gap:8},children:x.jsx(xt,{control:V,walks:r,pick:a,onPick:T,on:Ct,off:At})}),t&&x.jsx(zt,{spread:a.spread,onPick:E=>T({...a,spread:E})}),!ve&&Re]})]})}),i==="android"&&x.jsx(Ua,{ref:_,layered:t,walks:r,shown:d==="open",hint:U,bare:A,pick:a,measures:f,onPick:T,onSize:E=>{M.current?.size(E),j()},onSpread:E=>{M.current?.spread(E),j()},onDrop:()=>M.current?.drop(),onAgain:()=>M.current?.again(),onExit:()=>M.current?.end()})]})}const Ja=Object.freeze(Object.defineProperty({__proto__:null,default:La},Symbol.toStringTag,{value:"Module"}));export{ge as G,da as I,B as L,pa as R,Xe as T,me as W,Za as a,Ia as b,ea as c,ft as d,Xt as e,Yt as f,Gt as g,za as h,tt as i,ua as j,fa as k,Jt as l,Kt as m,Wt as n,Ja as o,et as r,na as s,Ht as w};
