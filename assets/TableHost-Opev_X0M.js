const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/arTable-dCwjI528.js","assets/three-BNI1OtOG.js","assets/index-DnVR3leY.js","assets/react-Dp8UUQdH.js","assets/index-B6YsXP7w.css","assets/viewerEngine-BrMYII-r.js","assets/diorRender-D_5KqgpK.js","assets/inknut-antiqua-latin-700-normal-CR_W7426.js","assets/layerCanvas-Cm_5MVrY.js","assets/sendLazy-C1zrZWXH.js","assets/DioramaViewer-C6jIEfMJ.js","assets/wakeKeeper-C17av2dt.js","assets/sendInWindow-BINoaYX5.js","assets/tableLaunch-B7fvZ61h.js"])))=>i.map(i=>d[i]);
import{X as At,V as Ce,a3 as Ct,be as zt,bf as It,ep as re,aG as H,a7 as Oe,aA as q,ax as rt,ay as Tt,aL as Be,gx as Et,g as ce,_ as Pt}from"./index-DnVR3leY.js";import{j as p,r as E}from"./react-Dp8UUQdH.js";import{a as st,b as Xe,S as Y,C as ze,R as Pe,i as _e,j as Ke,d as _t,h as qe,U as Rt,k as Dt}from"./sendLazy-C1zrZWXH.js";import{u as it,V as Ut,S as Ft}from"./DioramaViewer-C6jIEfMJ.js";import{stateOf as lt,byZ as Bt}from"./diorRender-D_5KqgpK.js";import{l as Nt}from"./layerCanvas-Cm_5MVrY.js";import{p as Lt,i as Wt,e as Vt,f as Ht,g as B,h as Gt,j as Xt,N as Kt,k as me,l as ct,m as qt,n as Me,o as Ne,I as Le,S as ut,q as ye,r as Yt}from"./viewerEngine-BrMYII-r.js";const Re="nothing to stand";async function Zt(e,t=()=>!0,a=null){const n={...lt(e),isOnionSkinEnabled:!1,isAnimationMode:!1};await At(n.images);const r=Bt(n.shapes),i=[...r.keys()].sort((x,g)=>g-x),s=Lt(n,r,i);if(!s.length)throw new Error(Re);const{plans:o,splits:l,scales:u}=a?Wt(e):{plans:s,splits:[],scales:Vt(s,s.map(()=>1))},c=[];for(const[x,g]of o.entries()){const O=u[x],M=Math.max(1,Math.round(g.w*O)),y=Math.max(1,Math.round(g.h*O)),R={state:n,shapesByZ:r,sortedZs:i},U=i.map(Ce).filter(w=>w!==Ce(g.z)),N=l[x],A=a&&N?Ht(R,g,U,N,a,M,y):null,v=Ce(g.z),f=A?{index:v,canvas:A.outline,sheets:A.sheets,x:A.x,y:A.y,w:A.w,h:A.h}:{index:v,canvas:Nt(R,g.z,U,g,M,y),x:g.x,y:g.y,w:g.w,h:g.h};if(c.push(n.layerPositions?{...f,position:Ct(n.layerPositions,v)}:f),await new Promise(w=>setTimeout(w,0)),!t())throw ft(c),new Error("superseded")}if(Jt(c),!c.length)throw new Error(Re);const d=Math.min(...c.map(x=>x.x)),h=Math.min(...c.map(x=>x.y)),m={x:d,y:h,w:Math.max(...c.map(x=>x.x+x.w))-d,h:Math.max(...c.map(x=>x.y+x.h))-h};return{layers:c,box:m}}function ft(e){for(const t of e)B(t.canvas),t.sheets&&Gt(t.sheets)}function Jt(e){for(let t=e.length-1;t>=0;t--){const a=e[t],n=a.canvas.width,r=a.canvas.height;if(a.sheets)continue;const i=a.canvas.getContext("2d").getImageData(0,0,n,r).data;let s=n,o=r,l=-1,u=-1;for(let m=0;m<r;m++)for(let x=0;x<n;x++)i[(m*n+x)*4+3]>12&&(x<s&&(s=x),x>l&&(l=x),m<o&&(o=m),u=m);if(l<0){B(a.canvas),e.splice(t,1);continue}s=Math.max(0,s-2),o=Math.max(0,o-2),l=Math.min(n,l+3),u=Math.min(r,u+3);const c=document.createElement("canvas");c.width=l-s,c.height=u-o,c.getContext("2d").drawImage(a.canvas,-s,-o),B(a.canvas),a.canvas=c;const d=a.w/n,h=a.h/r;a.x+=s*d,a.y+=o*h,a.w=c.width*d,a.h=c.height*h}}function dt(e){const t=lt(e),a=Xt(t,{...Kt,grunge:!0,particles:!0,wiggle:!0});return{grunge:(a.grunge??.5)>=.8?.65:.35,motes:a.particles}}const F=12,be=4,$e=.4,Ie={x:0,y:0};function Qt(e,t){return It(`layer-${e}`,t%(F*be),.5,1,!1,1,Ie,!0),{x:Ie.x/800,y:Ie.y/800}}function ea(e,t,a,n){const r=d=>{const h=Math.sin((n+a*7)*123.456+d)*1e4;return h-Math.floor(h)},i=Math.hypot(e.w,e.h),s=i*1.3/Math.min(t.width,t.height),o=r(1)*Math.PI*2,l=i*.13,u=s*(r(4)>.5?1:-1),c=s*(r(5)>.5?1:-1);return[Math.cos(o)*u,Math.sin(o)*u,-Math.sin(o)*c,Math.cos(o)*c,e.x+e.w/2+(r(2)-.5)*2*l,e.y+e.h/2+(r(3)-.5)*2*l]}const pe=1/14;function ta(e,t,a){const n=Math.max(e.width,e.height),r=n/1400,i=e.width+n*.25,s=e.height+n*.12,o=e.depth+n*.35;return zt(a).map((l,u)=>{const c=l.rotation,d=Math.cos(c),h=Math.sin(c),m=t.type==="circle"?Array.from({length:14},(x,g)=>[Math.cos(g*Math.PI/7),Math.sin(g*Math.PI/7)]):t.type==="square"?[[-1,-1],[1,-1],[1,1],[-1,1]]:l.strokeShape.map(x=>[x.x,x.y]);return{x:l.x/3e3*i,y:s/2+l.y/2e3*s,z:(l.z/2500+.5)*o,dx:l.vx*n*.5,dy:l.vy*n*.5+n*.03,r:l.r*t.size*r,grey:(l.shade<.5?Math.floor(l.shade*4)*30:195+Math.floor((l.shade-.5)*4)*40)/255,phase:u*.618034%1,outline:m.map(([x,g])=>[x*d-g*h,x*h+g*d])}})}function aa(e,t){const a=(t/F+e.phase)%1;return{x:e.x+e.dx*(a-.5),y:Math.max(e.r,e.y+e.dy*(a-.5)),size:Math.max(1e-4,Math.min(1,a/pe,(1-a)/pe))}}function na(e){return[0,...[-e.phase+pe,1-e.phase-pe,1-e.phase-1e-4,1-e.phase,1-e.phase+pe].map(a=>a*F).filter(a=>a>0&&a<F),F]}const oa=e=>Math.round(40+70*e.intensity),Ye=new WeakMap;function ra(e){let t=Ye.get(e);if(t!==void 0)return t;t=0;const a=e.box.x+e.box.w/2,n=e.box.y+e.box.h*.75;for(const r of e.layers){if(r.y+r.h<n)continue;const i=document.createElement("canvas"),s=i.width=96,o=i.height=96,l=i.getContext("2d",{willReadFrequently:!0});l.drawImage(r.canvas,0,0,s,o);const u=l.getImageData(0,0,s,o).data;for(let c=0;c<s*o;c++)u[c*4+3]>60&&r.y+(Math.floor(c/s)+.5)/o*r.h>n&&(t=Math.max(t,Math.abs(r.x+(c%s+.5)/s*r.w-a)))}return Ye.set(e,t),t}function sa(e,t,a){const n=t/Math.max(e.box.w,e.box.h),r=c=>c.position??c.index,i=e.layers.map(r),s=Math.min(...i),o=Math.max(...i)-s,l=o?a*t:0;return{planes:e.layers.map((c,d)=>({layer:d,cx:(c.x+c.w/2-e.box.x-e.box.w/2)*n,cy:(e.box.y+e.box.h-c.y-c.h/2)*n,z:o?((r(c)-s)/o-.5)*l:0,w:c.w*n,h:c.h*n})),width:e.box.w*n,height:e.box.h*n,depth:l,foot:ra(e)*n}}const Ze=.45,ia=.8,la=e=>({x:Math.sin(e*Math.PI/180)*Ze,z:-Math.cos(e*Math.PI/180)*Ze}),ca=[{from:-1,full:0,to:.07,blur:.011,weight:1},{from:0,full:.07,to:.4,blur:.03,weight:.72},{from:.07,full:.4,to:1.5,blur:.065,weight:.5}],ve=(e,t)=>{const a=document.createElement("canvas");return a.width=Math.max(1,Math.round(e)),a.height=Math.max(1,Math.round(t)),a},Je=new WeakMap;function pt(e){let t=Je.get(e);if(!t){const a=Math.min(1,384/Math.max(e.width,e.height));t=ve(e.width*a,e.height*a);const n=t.getContext("2d");n.imageSmoothingQuality="high",n.drawImage(e,0,0,t.width,t.height),n.globalCompositeOperation="source-in",n.fillRect(0,0,t.width,t.height),Je.set(e,t)}return t}const ua=e=>({...e,layers:e.layers.map(t=>({...t,canvas:pt(t.canvas)}))});function fa(e,t,a,n){const r=Math.max(t.width,t.height),i=r*.2,s=t.planes.map(y=>y.z),o=-t.width/2+Math.min(0,n.x)*t.height-i,l=t.width+Math.abs(n.x)*t.height+i*2,u=Math.min(...s)+Math.min(0,n.z)*t.height-i,c=Math.max(...s)+Math.max(0,n.z)*t.height+i-u,d=a/Math.max(l,c),h=Math.round(l*d),m=Math.round(c*d),x=new Float32Array(h*m).fill(1);for(const y of ca){const R=Math.max(1,Math.round(y.blur*r*d)),U=ve(h,m).getContext("2d",{willReadFrequently:!0});for(const v of t.planes){const f=pt(e.layers[v.layer].canvas),w=ve(f.width,f.height),S=w.getContext("2d"),P=v.cy+v.h/2,_=b=>(P-b*r)/v.h*f.height;if((P-v.h)/r>y.to||P/r<y.from){B(w);continue}S.drawImage(f,0,0),S.globalCompositeOperation="destination-in";const k=S.createLinearGradient(0,_(y.to),0,_(y.from)),L=(y.to-y.full)/(y.to-y.from);k.addColorStop(0,"rgba(0,0,0,0)"),k.addColorStop(L,"#000"),k.addColorStop(1,y.from<0?"#000":"rgba(0,0,0,0)"),S.fillStyle=k,S.fillRect(0,0,w.width,w.height);const D=v.h/f.height*d;U.setTransform(v.w/f.width*d,0,-n.x*D,-n.z*D,(v.cx-v.w/2+n.x*P-o)*d,(v.z+n.z*P-u)*d),U.drawImage(w,0,0),B(w)}const N=U.getImageData(0,0,h,m).data;B(U.canvas);let A=new Float32Array(h*m);for(let v=0;v<A.length;v++)A[v]=N[v*4+3]/255;for(let v=0;v<3;v++)A=Qe(Qe(A,h,m,R),m,h,R);for(let v=0;v<A.length;v++)x[v]*=1-A[v]*y.weight*ia}const g=ve(h,m),O=g.getContext("2d"),M=O.createImageData(h,m);for(let y=0;y<x.length;y++)M.data[y*4+3]=(1-x[y])*255;return O.putImageData(M,0,0),{canvas:g,x:o,z:u,w:l,d:c}}function Qe(e,t,a,n){const r=new Float32Array(t*a),i=2*n+1;for(let s=0;s<a;s++){let o=0;const l=s*t;for(let u=0;u<=n&&u<t;u++)o+=e[l+u];for(let u=0;u<t;u++)r[u*a+s]=o/i,u+n+1<t&&(o+=e[l+u+n+1]),u-n>=0&&(o-=e[l+u-n])}return r}const fe=3,G=(e,t,a)=>new Promise((n,r)=>e.toBlob(i=>i?n(i):r(new Error("no memory for a texture")),t,a));function ht(e){const t=me(e.width,e.height),a=e.getContext("2d").getImageData(0,0,t.width,t.height),n=a.data;for(let r=0;r<n.length;r+=4)n[r]=n[r+1]=n[r+2]=n[r+3],n[r+3]=255;return t.getContext("2d").putImageData(a,0,0),t}async function mt(e,t,a){if(e.sheets)return ga(e,e.sheets,t,a);const n=e.canvas,r=n.width,i=n.height,s=ct(n),o=ht(n),l=o.getContext("2d").getImageData(0,0,r,i).data;let u=!0;for(let d=0;u&&d<l.length;d+=4)u=l[d]>=250;const c={color:await G(s,"image/jpeg",.93),alpha:u?null:await G(o,"image/png"),dirt:a?await gt(e,t,r,i,d=>pa(d,s,o,a.level),a):[]};return B(s),B(o),c}async function da(e){const t=me(e.naturalWidth,e.naturalHeight);t.getContext("2d").drawImage(e,0,0);const a=await mt({index:0,canvas:t,x:0,y:0,w:1,h:1},{x:0,y:0,w:1,h:1},null);return B(t),{color:a.color,alpha:a.alpha}}async function gt(e,t,a,n,r,i){const s=Math.max(1,a>>1),o=Math.max(1,n>>1),l=m=>{const x=me(s,o).getContext("2d",{willReadFrequently:!0});m(x);const{data:g}=x.getImageData(0,0,s,o);return B(x.canvas),g},u=r(m=>l(x=>x.drawImage(m,0,0,s,o))),c=s/e.w,d=o/e.h,h=[];for(let m=0;m<fe;m++){const x=l(y=>{y.setTransform(c,0,0,d,-e.x*c,-e.y*d),y.transform(...ea(t,i.picture,e.index,m)),y.drawImage(i.picture,-i.picture.width/2,-i.picture.height/2)}),g=me(s,o),O=g.getContext("2d"),M=O.createImageData(s,o);for(let y=0;y<u.length;y++)M.data[y*4]=M.data[y*4+1]=M.data[y*4+2]=u[y]*Math.max(0,1-x[y*4]/127.5),M.data[y*4+3]=255;O.putImageData(M,0,0),h.push(await G(g,"image/jpeg",.85)),B(g)}return h}const xt=e=>e<.5?1:(1-e)/e;function pa(e,t,a,n){const r=e(t),i=e(a),s=new Float32Array(r.length/4);for(let o=0;o<s.length;o++)s[o]=i[o*4]*n*xt((r[o*4]+r[o*4+1]+r[o*4+2])/765);return s}function ha(e,t,a){return"poses"in t?yt(t.poses.map(e),(n,r)=>[n[r+3],(n[r]+n[r+1]+n[r+2])/765],a):ma(e,t,a)}function yt(e,t,a){const n=new Float32Array(e[0].length/4).fill(1/0);for(const r of e)for(let i=0;i<n.length;i++){const[s,o]=t(r,i*4);n[i]=Math.min(n[i],s?s*a*xt(o):0)}return n}function ma(e,{packs:t,still:a,inks:n},r){const i=t.map(e),s=(d,h=0)=>(d[h]+d[h+1]+d[h+2])/765,o=a instanceof HTMLCanvasElement?e(a):null,l=a&&!o?s(a):0,u=Me(ut),c=Array.from({length:Le},(d,h)=>({length:i[0].length,coats:n.map((m,x)=>({...Me(Ne(x,h)),light:s(m)}))}));return yt(c,({coats:d},h)=>{let m=i[u.pack][h+u.channel]/255,x=m*(o?s(o,h):l);for(const g of d){const O=i[g.pack][h+g.channel]/255;x=x*(1-O)+O*g.light,m=m*(1-O)+O}return[m*255,m?x/m:0]},r)}async function ga(e,t,a,n){const{width:r,height:i}="poses"in t?t.poses[0]:t.packs[0],s=n?await gt(e,a,r,i,c=>ha(c,t,n.level),n):[];if("poses"in t)return{color:null,alpha:null,dirt:s,ink:await xa(t,r,i)};const{packs:o,still:l,inks:u}=t;return{color:l instanceof HTMLCanvasElement?await G(l,"image/jpeg",.93):l,alpha:null,dirt:s,ink:{packs:await Promise.all(o.map(c=>G(c,"image/png"))),tints:u}}}async function xa({poses:e},t,a){const n=Array.from({length:qt(0)},()=>new ImageData(t,a)),r=[],i=[];for(const s of n)new Uint32Array(s.data.buffer).fill(4278190080);for(const[s,o]of e.entries()){const{pack:l,channel:u}=Me(Ne(0,s)),c=o.getContext("2d").getImageData(0,0,t,a).data,d=n[l].data;for(let m=0;m<c.length;m+=4)d[m+u]=c[m+3];const h=ct(o);r.push(await G(h,"image/jpeg",.93)),B(h)}for(const s of n){const o=me(t,a);o.getContext("2d").putImageData(s,0,0),i.push(await G(o,"image/png")),B(o)}return{packs:i,tints:[],colors:r}}const ya="/assets/owl-stamp-Dmj94j9V.png";function wt(e){return new Promise(t=>{const a=new Image;a.onload=()=>t(a),a.onerror=()=>t(null),window.setTimeout(()=>t(null),8e3),a.src=e})}async function wa(e){const t=await wt("/viewer/grunge.webp");if(!t)return null;const a=document.createElement("canvas");return a.width=2048,a.height=Math.round(t.naturalHeight*2048/t.naturalWidth),a.getContext("2d").drawImage(t,0,0,a.width,a.height),{picture:a,level:e}}const ba=()=>wt(re?ya:"/viewer/table-stamp.webp"),$a=re?{Rosa:[247,245,240],Azul:[27,27,26],Acento:[27,27,26]}:{Rosa:[230,111,177],Azul:[66,97,161],Acento:[154,15,248]},va={Rosa:2e-4,Azul:4e-4,Acento:6e-4},he=(e,t,a,n,r)=>({ink:e,at:[[t-n/2,a+r/2],[t+n/2,a+r/2],[t+n/2,a-r/2],[t-n/2,a-r/2]]}),ke=(e,t,a,n)=>({ink:e,at:Array.from({length:20},(r,i)=>[t+Math.cos(i*Math.PI/10)*n,a-Math.sin(i*Math.PI/10)*n])}),Ma=(e,t,a,n,r)=>Array.from({length:28},(i,s)=>{const o=(l,u)=>[t+Math.cos(l*Math.PI/14)*u,a-Math.sin(l*Math.PI/14)*u];return{ink:e,at:[o(s,n-r/2),o(s,n+r/2),o(s+1,n+r/2),o(s+1,n-r/2)]}}),je=e=>e*.6,We=(e,t)=>[...e.map(a=>{const[n,r]=[0,1].map(i=>a.at.reduce((s,o)=>s+o[i],0)/a.at.length);return{ink:"Rosa",at:a.at.map(([i,s])=>[i+Math.sign(i-n)*je(t),s+Math.sign(s-r)*je(t)])}}),...e],De=(e,t,a=t*.9)=>re?We(e,t):[...e.map(n=>({ink:"Rosa",at:n.at.map(([r,i])=>[r+a,i+a*.7])})),...e];function bt(e,t,a,n){const r=[he("Azul",e,t,a*3.4,n),he("Azul",e,t,n,a*3.4)],i=Ma("Azul",e,t,a,n);return[...re?[ke("Rosa",e,t,a+n/2+je(n)),...We(r,n),...i]:De([...i,...r],n),ke("Acento",e,t,a*.34)]}function $t(e){const t=Math.max(e.width,e.height),a=t*.02,n=t*.004,r=t*.05,i=t*.018,s=Math.min(e.width/2,Math.max(e.foot,t*.25))+a,o=Math.max(...e.planes.map(d=>d.z))+a,l=(d,h,m)=>[he("Azul",d*(s+i+r/2),h,r,n),he("Azul",d*s,h+m*(i+r/2),n,r)],u=t*.126,c=[-1,1].map(d=>he("Azul",d*(s+i+r*.2),0,r*.4,n*.7));return{front:[...De([...l(-1,o,1),...l(1,o,1)],n),...bt(s-t*.045,o+t*.045,t*.014,n*.8)],back:De([...l(-1,-a,-1),...l(1,-a,-1)],n),tick:re?We(c,n):c,stamp:{x:-s+t*.02+u/2,z:o+t*.055,w:u,h:u*.638,turn:.035},half:s,margin:a}}function on(e){const t=$t(e),a=Math.min(...e.planes.map(o=>o.z)),n=Math.max(...e.planes.map(o=>o.z)),r=Math.max(e.width,e.height)*.0045,i=[];for(let o=-Math.floor(t.half/.05)*.05;o<=t.half;o+=.05)for(let l=-Math.floor((t.margin-a)/.05)*.05;l<=n+t.margin;l+=.05)Math.hypot(o,l)>.03&&i.push(...re?[ke("Rosa",o,l,r*.6+je(r))]:[],ke("Azul",o,l,r*.6));const s=o=>({...o,at:o.at.map(([l,u])=>[l,u+a])});return[...i,...t.front.slice(0,8),...t.back.map(s),...bt(0,0,.014,r)]}const ka=Uint32Array.from({length:256},(e,t)=>{let a=t;for(let n=0;n<8;n++)a=a&1?3988292384^a>>>1:a>>>1;return a}),ja=e=>{let t=-1;for(let a=0;a<e.length;a++)t=ka[(t^e[a])&255]^t>>>8;return~t>>>0};function Sa(e){const t=[],a=[],n=new TextEncoder;let r=0;const i=(u,c,d,h,m,x,g)=>{const O=new Uint8Array(c+h.length+d),M=new DataView(O.buffer),y=g?2:0;return M.setUint32(0,u,!0),g&&M.setUint16(4,20,!0),M.setUint16(4+y,20,!0),M.setUint16(12+y,23073,!0),M.setUint32(14+y,x,!0),M.setUint32(18+y,m.length,!0),M.setUint32(22+y,m.length,!0),M.setUint16(26+y,h.length,!0),M.setUint16(28+y,d,!0),O.set(h,c),d&&(M.setUint16(c+h.length,6534,!0),M.setUint16(c+h.length+2,d-4,!0)),O};for(const[u,c]of e){const d=n.encode(u),h=ja(c);let m=(64-(r+30+d.length)%64)%64;m&&m<4&&(m+=64);const x=i(67324752,30,m,d,c,h,!1),g=i(33639248,46,0,d,c,h,!0);new DataView(g.buffer).setUint32(42,r,!0),t.push(x,c),a.push(g),r+=x.length+c.length}const s=a.reduce((u,c)=>u+c.length,0),o=new Uint8Array(22),l=new DataView(o.buffer);return l.setUint32(0,101010256,!0),l.setUint16(8,e.length,!0),l.setUint16(10,e.length,!0),l.setUint32(12,s,!0),l.setUint32(16,r,!0),new Blob([...t,...a,o],{type:"model/vnd.usdz+zip"})}const j=e=>Number(e.toFixed(6)).toString(),vt=1e-4;function et(e,t){const a=-e.w/2,n=e.w/2,r=-e.h/2,i=e.h/2,s=e.cx,o=e.cy-t.height/2,l=t.width/2,u=t.height/2,c=vt,d=[[s+a,o+r],[s+n,o+r],[s+n,o+i],[s+a,o+i]],h=[[-l,-u],[-l+c,-u],[-l,-u+c],[l,u],[l-c,u],[l,u-c]],m=[...d,...d,...h],x=[[0,0],[1,0],[1,1],[0,1],[0,0],[1,0],[1,1],[0,1],...h.map(()=>[0,0])],g=m.map((O,M)=>M>=4&&M<8?"(0, 0, -1)":"(0, 0, 1)");return`def Mesh "Recorte" (
			prepend apiSchemas = ["MaterialBindingAPI"]
		)
		{
			uniform bool doubleSided = 0
			uniform token subdivisionScheme = "none"
			float3[] extent = [(${j(-l)}, ${j(-u)}, 0), (${j(l)}, ${j(u)}, 0)]
			int[] faceVertexCounts = [3, 3, 3, 3, 3, 3]
			int[] faceVertexIndices = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 8, 9, 10, 11, 12, 13]
			point3f[] points = [${m.map(O=>`(${j(O[0])}, ${j(O[1])}, 0)`).join(", ")}]
			normal3f[] normals = [${g.join(", ")}] (
				interpolation = "vertex"
			)
			texCoord2f[] primvars:st = [${x.map(O=>`(${O[0]}, ${O[1]})`).join(", ")}] (
				interpolation = "vertex"
			)
			rel material:binding = </Diorama/Materiales/M${e.layer}>
		}`}function Te(e,t,a,n){const r=e.cx,i=e.cy-t.height/2,s=t.width/2,o=t.height/2,l=vt;return[1,-1].map(u=>{const c=j(u*n),h=[...[[r-e.w/2,i-e.h/2],[r+e.w/2,i-e.h/2],[r+e.w/2,i+e.h/2],[r-e.w/2,i+e.h/2]],[-s,-o],[-s+l,-o],[-s,-o+l],[s,o],[s-l,o],[s,o-l]];return`			def Mesh "${u>0?"Cara":"Dorso"}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${j(-s)}, ${j(-o)}, ${c}), (${j(s)}, ${j(o)}, ${c})]
				int[] faceVertexCounts = [3, 3, 3, 3]
				int[] faceVertexIndices = [${u>0?"0, 1, 2, 0, 2, 3, 4, 5, 6, 7, 8, 9":"0, 2, 1, 0, 3, 2, 4, 6, 5, 7, 9, 8"}]
				point3f[] points = [${h.map(m=>`(${j(m[0])}, ${j(m[1])}, ${c})`).join(", ")}]
				normal3f[] normals = [${h.map(()=>`(0, 0, ${u})`).join(", ")}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0)] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${a}>
			}`}).join(`
`)}function Oa(e,t){const a=Math.round(F/$e);return(e+t+(Math.floor(e/fe)%2&&e<a-fe?e%fe:0))%fe}function Aa(e,t){const a=Math.round(F/$e),n=[];for(let r=0;r<a;r++){const i=Oa(r,t)===e?"(1, 1, 1)":`(${oe}, ${oe}, ${oe})`;n.push([r*$e,i],[(r+1)*$e-1/ee,i])}return n}const oe=1e-4;function Ca(e){const t="(0, 0, 0)",a="(0, -1000, 0)",n="(1, 1, 1)",r=`(${oe}, ${oe}, ${oe})`,i=1/ee,s=[[0,t]],o=[[0,e?r:n]];for(let l=e;l*ye<F+ye/2;l+=Le){const u=(l-.5)*ye,c=u+ye;u>0&&(s.push([u-2*i,t],[u-i,a],[u,t]),o.push([u-2*i,r],[u-i,n])),c<F&&(s.push([c,t],[c+i,a],[c+2*i,t]),o.push([c+i,n],[c+2*i,r]))}return s.push([F,t]),o.push([F,e?r:n]),{at:s,size:o}}function J(e,t,a,n="r"){const r=`/Diorama/Materiales/${e}`,i=(s,o,l,u)=>`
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
				color3f inputs:emissiveColor${typeof t=="string"?`.connect = <${r}/Color.outputs:rgb>`:` = (${(t??[0,0,0]).map(s=>j(kt(s/255))).join(", ")})`}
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
		}`}const ee=60,ae=(e,t,a)=>`${e} ${t}.timeSamples = { ${a.map(([n,r])=>`${j(n*ee)}: ${r}`).join(", ")} }`;function za(e,t){const a=[];for(let n=0;n<F*be;n++){const r=Qt(e,n),i=`(${j(r.x*t)}, ${j(r.y*t)}, 0)`;a.push([n/be,i],[(n+1)/be-1/ee,i])}return a}const Ia=(e,t)=>`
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
		}`,Mt=e=>`Mota${Math.round(e*255)}`,kt=e=>e<=.04045?e/12.92:((e+.055)/1.055)**2.4;function Ta(e,t){const a=e.outline.length,n=[...e.outline,...e.outline].map(([s,o])=>`(${j(s*e.r)}, ${j(o*e.r)}, 0)`),r=(s,o)=>Array.from({length:a-2},(l,u)=>o?[s,s+u+2,s+u+1]:[s,s+u+1,s+u+2]).flat(),i=na(e).map(s=>({t:s,...aa(e,s===F?F-1e-6:s)}));return`		def Xform "Mota${t}"
		{
			${ae("double3","xformOp:translate",i.map(s=>[s.t,`(${j(s.x)}, ${j(s.y)}, ${j(e.z)})`]))}
			${ae("double3","xformOp:scale",i.map(s=>[s.t,`(${j(s.size)}, ${j(s.size)}, ${j(s.size)})`]))}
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
				rel material:binding = </Diorama/Materiales/${Mt(e.grey)}>
			}
		}`}const jt={Papel:[255,255,255],Canto:[212,212,212],Tinta:[26,26,26],Gris:[140,140,140],Claro:[205,205,205],Morado:[154,15,249],Lavanda:[241,228,255],...$a},ne=4;function Ea(){const e=document.createElement("canvas");e.width=e.height=256;const t=e.getContext("2d");return Object.values(jt).forEach((a,n)=>{t.fillStyle=`rgb(${a.join(",")})`,t.fillRect(n%ne*64,Math.floor(n/ne)*64,64,64)}),G(e,"image/jpeg",1)}function Ue(e,t){const a=t.flatMap(o=>o.at),n=o=>`(${o.map(j).join(", ")})`,r=o=>{const l=Object.keys(jt).indexOf(o);return`(${(l%ne+.5)/ne}, ${1-(Math.floor(l/ne)+.5)/ne})`};let i=0;const s=t.flatMap(o=>{const l=i;return i+=o.at.length,Array.from({length:o.at.length-2},(u,c)=>[l,l+c+1,l+c+2]).flat()});return`			def Mesh "${e}" (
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
		}`,Fe=(e,t,a="")=>`		def Xform "${e}"
		{
			double3 xformOp:translate = (0, 0, 0)
			float3 xformOp:rotateXYZ = (${t?180:0}, 0, 0)
			double3 xformOp:scale = ${t?"(0.01, 0.01, 0.01)":"(1, 1, 1)"}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:rotateXYZ", "xformOp:scale"]
${a}
		}`,Ee=(e,t=0)=>Ue("Tinta",e.map(a=>({paint:a.ink,up:[0,1,0],at:a.at.map(([n,r])=>[n,t+va[a.ink],r])}))),de=9e-4;function St(e,t,a,n){const r=[0,1,2].map(s=>j(Math.min(...a.map(o=>o[s])))),i=[0,1,2].map(s=>j(Math.max(...a.map(o=>o[s]))));return`			def Mesh "${e}" (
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
			}`}const Pa=(e,t)=>St("Mancha",`Sombra${t}`,[[e.x,de,e.z+e.d],[e.x+e.w,de,e.z+e.d],[e.x+e.w,de,e.z],[e.x,de,e.z]],[[0,0],[1,0],[1,1],[0,1]]);function _a(e){const t=Math.cos(e.turn),a=Math.sin(e.turn);return St("Sello","Sello",[[-1,1],[1,1],[1,-1],[-1,-1]].map(([n,r])=>{const i=n*e.w/2,s=r*e.h/2;return[e.x+i*t+s*a,de+6e-4,e.z-i*a+s*t]}),[[0,0],[1,0],[1,1],[0,1]])}function Se(e,t){const a=Math.max(...e.planes.map(n=>n.z));return{...e,planes:e.planes.map(n=>({...n,z:a-(a-n.z)*t}))}}const we=(e,t,a,n,r)=>[[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]].flatMap(([i,s,o])=>Array.from({length:13},(l,u)=>{const c=(o+u/12)*Math.PI/2;return[e+i*(a/2-r)+Math.cos(c)*r,t+s*(n/2-r)+Math.sin(c)*r]}));function tt(e,t,a){for(const[n,r]of[[t,1],[a,-1]])e=e.flatMap((i,s)=>{const o=e[(s+1)%e.length],l=(i[0]-n)*r>=0,u=(o[0]-n)*r>=0,c=(n-i[0])/(o[0]-i[0]);return[...l?[i]:[],...l!==u?[[n,i[1]+(o[1]-i[1])*c]]:[]]});return e}function Ra(e,t){const a=t*.13/2,n=t*.36/2,r=t*.04,i=t*(.085+e*.05);return["Claro","Gris","Tinta"].map((s,o)=>{const l=(o-1)*i,u=(1-o)*i*.12;return{paint:s,up:2.4+o*.3,at:[[l-a,u-n-r],[l+a,u-n+r],[l+a,u+n+r],[l-a,u+n-r]]}})}function Da(e,t,a,n,r,i){const s=Math.max(e.width,e.height),o=Math.min(.05,Math.max(.024,s*.068)),l=o*.08,u=H.length,c=o+l*2,d=o*u+l*2,h=Math.PI/6,m=Math.cos(h),x=Math.sin(h),g=o*.025,O=c/2+g,M=Math.max(...e.planes.map(b=>b.z))+s*.09+c+(a&&a.half<s*.32?s*.1:0),y=b=>[(b-(u-1)/2)*o,O*x,M-O*m],R=(b,$,z,C=!1)=>({paint:b,up:[0,C?-m:m,C?-x:x],at:(C?[...$].reverse():$).map(([I,V])=>[I,V*x+z/1e3*m,-V*m+z/1e3*x])}),U=b=>{const $=-y(b)[0],z=b?-o/2:-d,C=b<u-1?o/2:d,I=tt(we($,0,d+g*2,c+g*2,c/2+g),z,C);return Ue("G",[R("Canto",I,0),R("Canto",I,0,!0),R("Papel",tt(we($,0,d,c,c/2),z,C),.3),...Ra(b,o).map(V=>R(V.paint,V.at,V.up))])},N=we(0,0,o,o,o/2),A=we(0,0,o*.88,o*.88,o*.44),v=Ue("G",[R("Lavanda",A,1.5),...N.map((b,$)=>{const z=($+1)%N.length;return R("Morado",[b,N[z],A[z],A[$]],1.8)})]),f=b=>Math.min(...Se(e,b).planes.map($=>$.z)),w=[...H.map((b,$)=>K(`Mando${$}`,y($),U($))),K("Elegido",y(r),v),...H.flatMap((b,$)=>[K(`Sitio${$}`,y($)),...a?[K(`Meta${$}_Fondo`,[0,0,f(b)])]:[],...Se(e,b).planes.map(z=>K(`Meta${$}_${z.layer}`,[0,e.height/2,z.z]))]),...n?[Fe("SombraSi",!1),Fe("SombraNo",!0)]:[]],S=`				def Preliminary_Trigger "Empezar"
				{
					token info:id = "SceneTransition"
					token type = "enter"
				}`,P=(b,$,z)=>`rel actions = [${z.join(", ")}]
					token info:id = "Group"
					bool loops = ${$?1:0}
					int performCount = ${$?0:1}
					token type = "${b}"`,_=(b,$,z,C,I)=>`					def Preliminary_Action "${b}"
					{
						rel affectedObjects = <${t}/${$}>
						double duration = ${C}
						token easeType = "${I}"
						token info:id = "Transform"
						token type = "absolute"
						rel xformTarget = <${t}/${z}>
					}`,k=i.map((b,$)=>`			def Preliminary_Behavior "Vida${$}"
			{
				rel triggers = [<${t}/Behaviors/Vida${$}/Empezar>]
				rel actions = <${t}/Behaviors/Vida${$}/Bucle>
				uniform bool exclusive = 0
${S}
				def Preliminary_Action "Bucle"
				{
					${P("serial",!0,[`<${t}/Behaviors/Vida${$}/Bucle/Animar>`])}
					def Preliminary_Action "Animar"
					{
						rel affectedObjects = <${t}/${b}>
						double start = 0
						double duration = ${F}
						double animationSpeed = 1
						bool reversed = 0
						bool reverses = 0
						token info:id = "StartAnimation"
						token multiplePerformOperation = "allow"
					}
				}
			}`),L=n?H.map((b,$)=>{const z=`${t}/Behaviors/Sombrear${$}`;return`			def Preliminary_Behavior "Sombrear${$}"
			{
				rel triggers = [<${z}/Toque>]
				rel actions = <${z}/Todas>
				uniform bool exclusive = 0
				def Preliminary_Trigger "Toque"
				{
					rel affectedObjects = <${t}/Mando${$}>
					token info:id = "TapGesture"
				}
				def Preliminary_Action "Todas"
				{
					${P("parallel",!1,H.map((C,I)=>`<${z}/Todas/Cambiar${I}>`))}
${H.map((C,I)=>_(`Cambiar${I}`,`Sombra${I}`,$===I?"SombraSi":"SombraNo",.01,"none")).join(`
`)}
				}
			}`}):[],D=H.map((b,$)=>{const z=`${t}/Behaviors/Separar${$}`,C=[...e.planes.map(I=>[`Mover${I.layer}`,`Capa${I.layer}`,`Meta${$}_${I.layer}`,.6]),...a?[["MoverFondo","MarcasFondo",`Meta${$}_Fondo`,.6]]:[],["Elegir","Elegido",`Sitio${$}`,.25]];return`			def Preliminary_Behavior "Separar${$}"
			{
				rel triggers = [<${z}/Toque>]
				rel actions = <${z}/Todas>
				uniform bool exclusive = 1
				def Preliminary_Trigger "Toque"
				{
					rel affectedObjects = <${t}/Mando${$}>
					token info:id = "TapGesture"
				}
				def Preliminary_Action "Todas"
				{
					${P("parallel",!1,C.map(I=>`<${z}/Todas/${I[0]}>`))}
${C.map(I=>_(...I,"inout")).join(`
`)}
				}
			}`});return`${w.join(`
`)}
		def Scope "Behaviors"
		{
${[...k,...D,...L].join(`
`)}
		}`}async function Ua(e,t,a){const n=Math.max(t.width,t.height),r=a.wiggle||e.some(f=>f.dirt.length||f.ink),i=r||a.motes.length>0,s=a.shadow?a.buttons?H.map(a.shadow):[a.shadow(1)]:[],o=a.marks?$t(t):null,l=a.buttons?Se(t,H[a.opensAt]):t,u=Math.min(...l.planes.map(f=>f.z)),c=t.planes.map(f=>f.z).sort((f,w)=>f-w),d=Math.min(.004,...c.slice(1).map((f,w)=>f-c[w]).filter(f=>f>0)),h=Math.max(2e-4,d*.25*H[0]),m=f=>Math.max(1,e[f.layer].ink.tints.length),x=(f,w,S)=>`Tinta${f.layer}_${w}${S?`_${S}`:""}`,g=(f,w)=>{const{at:S,size:P}=Ca(w);return`
		def Xform "Tinta${w}"
		{
			${ae("double3","xformOp:translate",S)}
			${ae("double3","xformOp:scale",P)}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:scale"]
${Array.from({length:m(f)},(_,k)=>k?`			def Xform "Encima"
			{
${Te(f,t,x(f,w,k),h*2/3)}
			}`:Te(f,t,x(f,w,k),h/(m(f)+1))).join(`
`)}
		}`},O=Array.from({length:Le},(f,w)=>w),M=f=>(e[f.layer].color?et(f,t):"")+(e[f.layer].ink?O.map(w=>g(f,w)).join(""):"")+e[f.layer].dirt.map((w,S)=>`
		def Xform "Grunge${S}"
		{
			${ae("double3","xformOp:scale",Aa(S,f.layer))}
			uniform token[] xformOpOrder = ["xformOp:scale"]
${Te(f,t,`Grunge${f.layer}_${S}`,h)}
		}`).join(""),y=a.buttons?"/Diorama/Scenes/Scene":"/Diorama",R=`${l.planes.map(f=>`	def Xform "Capa${f.layer}"
	{
		double3 xformOp:translate = (0, ${j(t.height/2)}, ${j(f.z)})
		uniform token[] xformOpOrder = ["xformOp:translate"]
		${r?`def Xform "Wiggle"
		{
			${a.wiggle?ae("double3","xformOp:translate",za(a.layerIndex(f.layer),n)):"double3 xformOp:translate = (0, 0, 0)"}
			uniform token[] xformOpOrder = ["xformOp:translate"]
			${M(f)}
		}`:et(f,t)}
${o?Ee(o.tick,-t.height/2):""}
	}`).join(`
`)}
${a.motes.length?K("Motas",[0,0,0],a.motes.map(Ta).join(`
`)):""}
${s.map((f,w)=>Fe(`Sombra${w}`,a.buttons&&w!==a.opensAt,Pa(f,w))).join(`
`)}
${o?K("MarcasFrente",[0,0,0],Ee(o.front)+(a.stamp?`
`+_a(o.stamp):""))+`
`+K("MarcasFondo",[0,0,u],Ee(o.back)):""}
${a.buttons?Da(t,y,o,s.length>0,a.opensAt,[...r?t.planes.map(f=>`Capa${f.layer}/Wiggle`):[],...a.motes.length?["Motas"]:[]]):""}`,U=f=>{const{color:w,alpha:S,ink:P}=e[f.layer],_=k=>{const{pack:L,channel:D}=Me(k);return[`tinta${f.layer}_${L}.png`,"rgb"[D]]};return P?(w?J(`M${f.layer}`,w instanceof Blob?`color${f.layer}.jpg`:w,..._(ut)):"")+O.flatMap(k=>(P.colors?[`tinta${f.layer}_color${k}.jpg`]:P.tints).map((L,D)=>J(x(f,k,D),L,..._(Ne(D,k))))).join(""):J(`M${f.layer}`,`color${f.layer}.jpg`,S?`alfa${f.layer}.png`:null)},N=`#usda 1.0
(
	customLayerData = {
		string creator = "Diorame"
	}
	defaultPrim = "Diorama"
	metersPerUnit = 1
	upAxis = "Y"${i?`
	startTimeCode = 0
	endTimeCode = ${F*ee}
	timeCodesPerSecond = ${ee}
	framesPerSecond = ${ee}`:""}
)

def Xform "Diorama" (
	kind = "component"
)
{
	def Scope "Materiales"
	{${t.planes.map(U).join("")}${[...new Set(a.motes.map(f=>f.grey))].map(f=>Ia(Mt(f),Array(3).fill(j(kt(f))).join(", "))).join("")}${t.planes.flatMap(f=>e[f.layer].dirt.map((w,S)=>J(`Grunge${f.layer}_${S}`,null,`grunge${f.layer}_${S}.jpg`))).join("")}${s.map((f,w)=>J(`Sombra${w}`,null,`sombra${w}.png`)).join("")}${o&&a.stamp?J("Sello","sello.jpg","sello.png"):""}${o||a.buttons?J("Tintas","tintas.jpg",null):""}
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
`,A=async f=>new Uint8Array(await f.arrayBuffer()),v=[["diorama.usda",new TextEncoder().encode(N)]];for(const f of t.planes){const{color:w,alpha:S,ink:P}=e[f.layer];w instanceof Blob&&v.push([`texturas/color${f.layer}.jpg`,await A(w)]);for(const[_,k]of(P?.packs??[]).entries())v.push([`texturas/tinta${f.layer}_${_}.png`,await A(k)]);for(const[_,k]of(P?.colors??[]).entries())v.push([`texturas/tinta${f.layer}_color${_}.jpg`,await A(k)]);S&&v.push([`texturas/alfa${f.layer}.png`,await A(S)]);for(const[_,k]of e[f.layer].dirt.entries())v.push([`texturas/grunge${f.layer}_${_}.jpg`,await A(k)])}for(const[f,w]of s.entries()){const S=ht(w.canvas);B(w.canvas),v.push([`texturas/sombra${f}.png`,await A(await G(S,"image/png"))]),B(S)}return(o||a.buttons)&&v.push(["texturas/tintas.jpg",await A(await Ea())]),o&&a.stamp&&v.push(["texturas/sello.jpg",await A(a.stamp.color)],["texturas/sello.png",await A(a.stamp.alpha)]),Sa(v)}const Fa=.45,at=.5,Ba=20;let ue=null;async function Na(e,t,a,n){if(ue?.project===e&&ue.ink===a&&(ue.grunge||!t))return ue;const r=await Zt(e,n,a?Yt(e):null),i=t?await wa(dt(e).grunge):null;try{const s=[];for(const o of r.layers){if(!n())throw new Error("superseded");s.push(await mt(o,r.box,i))}return ue={project:e,grunge:t,ink:a,scene:ua(r),files:s}}finally{ft(r.layers),i&&B(i.picture)}}async function La(e,t,a){const{scene:n,files:r}=await Na(e,t.grunge,t.ink===!0,a),{motes:i}=dt(e),s=t.marks&&n.layers.length>1,o=t.marks?await ba():null,l=sa(n,Fa,s?at:at*H[t.spread]);return Ua(t.grunge?r:r.map(u=>({...u,dirt:[]})),l,{wiggle:t.wiggle,layerIndex:u=>n.layers[u].index,motes:t.particles?ta(l,i,oa(i)):[],buttons:s,opensAt:t.spread,marks:t.marks,stamp:o?await da(o):null,shadow:t.shadow?u=>fa(n,Se(l,u),512,la(Ba)):null})}let Q=null;async function Wa(e,t,a){const n=JSON.stringify(t);if(!Q||Q.project!==e||Q.choice!==n){const i=await La(e,t,a);if(!a())throw new Error("superseded");Q&&URL.revokeObjectURL(Q.url),Q={project:e,choice:n,url:URL.createObjectURL(i)}}const{url:r}=Q;return()=>{const i=document.createElement("a");i.rel="ar",i.href=r,i.download="diorama.usdz",i.append(document.createElement("img")),i.style.display="none",document.body.append(i),i.click(),window.setTimeout(()=>i.remove(),1e3)}}const Va=[{key:"grunge",icon:"fx-grunge",label:"fx.texture.grunge.label"},{key:"particles",icon:"fx-particles",label:"fx.atmosphere.particles.label"},{key:"wiggle",icon:"fx-wiggle",label:"fx.atmosphere.stopMotion.label"},{key:"ink",icon:"fx-living-ink",label:"fx.atmosphere.livingInk.label"},{key:"shadow",icon:"table-shadow",label:"viewer.table.fx.shadow"},{key:"marks",icon:"format-frame",label:"viewer.table.fx.marks"}];function Ot({control:e=!1,walks:t,pick:a,onPick:n,on:r,off:i}){const{t:s}=Oe();return p.jsx(p.Fragment,{children:Va.filter(o=>o.key!=="ink"||t).map(o=>p.jsxs("button",{type:"button","aria-pressed":a[o.key]===!0,onClick:()=>n({...a,[o.key]:!a[o.key]}),style:a[o.key]?r:i,children:[p.jsx(q,{name:o.icon,size:18}),s(e&&o.key==="marks"?"viewer.table.fx.marksApple":o.label)]},o.key))})}const nt={look:"viewer.table.hint.look",help:"viewer.table.hint.help",tap:"viewer.table.hint.tap",plain:"viewer.table.hint.plain",on:"viewer.table.hint.on",adrift:"viewer.table.hint.adrift"},Ha=7e3,Ga=E.forwardRef(function({layered:t,walks:a,shown:n,hint:r,bare:i,pick:s,measures:o,onPick:l,onSize:u,onSpread:c,onDrop:d,onAgain:h,onExit:m},x){const{t:g,language:O}=Oe(),[M,y]=E.useState(!1),[R,U]=E.useState(!1),[N,A]=E.useState(!1),v=E.useRef(null),f=it(v),w=E.useRef(0);E.useEffect(()=>{n&&r==="on"&&(w.current||=window.setTimeout(()=>A(!0),Ha))},[n,r]),E.useEffect(()=>{if(n)return A(!1),y(!1),U(!1),()=>{window.clearTimeout(w.current),w.current=0}},[n]);const S=r==="on"||r==="adrift",P=r==="tap"||r==="plain",_=p.jsx("span",{role:"status",style:{font:`500 14px/1.4 ${Tt.manrope}`,color:rt.white,textShadow:"0 1px 6px rgba(0,0,0,0.8)",textAlign:"center",maxWidth:340},children:g(nt[r])}),k=b=>b<1?`${Math.round(b*100)} cm`:`${b.toLocaleString(O,{minimumFractionDigits:1,maximumFractionDigits:1})} m`,L=(b,$,z,C,I,V,se,ge)=>p.jsxs("label",{style:{...ze,flex:1,minWidth:0,cursor:"default"},children:[p.jsx("span",{"aria-hidden":!0,children:$}),p.jsx(Ut,{label:b,said:se,min:C,max:I,step:V,value:z,onChange:ge}),p.jsx("span",{style:{minWidth:52,textAlign:"right",fontVariantNumeric:"tabular-nums"},children:se})]}),D=Be();return p.jsxs("div",{ref:x,"data-table-overlay":"",style:{position:"fixed",inset:0,zIndex:3,display:n?"block":"none",touchAction:"none",userSelect:"none",WebkitUserSelect:"none"},children:[D&&p.jsx(D.CameraControls,{inner:v,short:f,bare:i,hint:N&&r==="on"?null:g(nt[r]),adrift:r==="adrift",placed:S,there:P,size:{said:k(o.size),value:o.size,onChange:u},spread:t?{said:k(o.spread*o.size),value:o.spread,onChange:c}:null,more:R,onMore:()=>U(b=>!b),fxOpen:M,onFxOpen:()=>y(b=>!b),walks:a,pick:s,onPick:l,onDrop:d,onAgain:h,onExit:m}),!D&&p.jsx("div",{ref:v,style:{position:"absolute",inset:0,pointerEvents:"none"}}),!D&&!i&&p.jsxs(p.Fragment,{children:[p.jsxs("div",{style:{position:"absolute",top:"max(12px, env(safe-area-inset-top))",left:12,right:12,display:"flex",justifyContent:"space-between",pointerEvents:"none"},children:[p.jsx(st,{onClick:m,style:{pointerEvents:"auto"}}),p.jsx("button",{type:"button","aria-expanded":M,"aria-label":g("viewer.fx"),title:g("viewer.fx"),onClick:()=>y(b=>!b),style:{...Xe,pointerEvents:"auto"},children:p.jsx(q,{name:"sparkles",size:20})})]}),p.jsxs("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",flexDirection:"column",alignItems:"center",gap:10,pointerEvents:"none"},children:[!(N&&r==="on")&&!(f&&M)&&_,S&&p.jsxs("div",{style:{width:"100%",maxWidth:420,display:"grid",gap:10,pointerEvents:"auto"},children:[R&&t&&p.jsx("div",{style:{display:"flex"},children:L(g("viewer.table.spread"),g("viewer.table.spread.brief"),Math.min(2,o.spread),0,2,.01,k(o.spread*o.size),c)}),p.jsxs("div",{style:{display:"flex",gap:8},children:[L(g("viewer.table.size"),g("viewer.table.size"),Math.min(2,o.size),.1,2,.01,k(o.size),u),t&&p.jsx("button",{type:"button","aria-expanded":R,"aria-label":g("viewer.table.spread"),title:g("viewer.table.spread"),onClick:()=>U(b=>!b),style:R?{...Y,width:44,padding:0}:Xe,children:p.jsx(q,{name:"layers",size:20})})]})]}),P&&p.jsxs("button",{type:"button",onClick:d,style:{...Y,pointerEvents:"auto"},children:[p.jsx(q,{name:"table",size:18}),g("viewer.table.drop")]}),S&&p.jsxs("button",{type:"button",onClick:h,style:{...ze,pointerEvents:"auto"},children:[p.jsx(q,{name:"target",size:18}),g("viewer.table.again")]})]}),M&&p.jsx("div",{style:{position:"absolute",top:"calc(max(12px, env(safe-area-inset-top)) + 52px)",right:12,display:"grid",gridTemplateColumns:f?"1fr 1fr":"1fr",gap:8},children:p.jsx(Ot,{walks:a,pick:s,onPick:l,on:{...Y,justifyContent:"flex-start"},off:{...ze,justifyContent:"flex-start"}})})]}),!D&&i&&r==="adrift"&&p.jsx("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",justifyContent:"center"},children:_})]})});function ot({browser:e,link:t}){const{t:a}=Oe(),[n,r]=E.useState(null),i=async()=>{r(await Et({url:t,text:""},!1)==="copied"?"copied":"failed")},s=Be();return s?p.jsx(s.Elsewhere,{said:a(e==="safari"?"viewer.table.elsewhere.safari":"viewer.table.elsewhere.chrome"),go:e==="safari"?`x-safari-${t}`:null,copy:a(n==="copied"?"viewer.send.copied":"viewer.send.copy"),onCopy:()=>void i(),failed:n==="failed"?a("viewer.table.elsewhere.copyFailed"):null,foot:a(e==="safari"?"viewer.table.elsewhere.safariFoot":"viewer.table.elsewhere.foot")}):p.jsxs(p.Fragment,{children:[p.jsx("span",{children:a(e==="safari"?"viewer.table.elsewhere.safari":"viewer.table.elsewhere.chrome")}),e==="safari"&&p.jsx("a",{href:`x-safari-${t}`,style:{...Y,textDecoration:"none"},children:a("viewer.table.elsewhere.go")}),p.jsxs("button",{type:"button",onClick:()=>void i(),style:e==="safari"?Pe:Y,children:[p.jsx(q,{name:n==="copied"?"check":"duplicate",size:18}),p.jsx("span",{"aria-live":"polite",children:a(n==="copied"?"viewer.send.copied":"viewer.send.copy")})]}),n==="failed"&&p.jsx("p",{role:"alert",style:_e,children:a("viewer.table.elsewhere.copyFailed")}),p.jsx("p",{style:_e,children:a(e==="safari"?"viewer.table.elsewhere.safariFoot":"viewer.table.elsewhere.foot")})]})}const Xa={empty:"viewer.table.empty",failed:"viewer.table.failed",camera:"viewer.table.camera",unavailable:"viewer.send.unavailable",unsupported:"viewer.table.unsupported"},Ka={apple:!0,android:!1};function qa({project:e,layered:t,pick:a,onPick:n,walks:r,way:i,arrived:s,elsewhere:o,measures:l,onClose:u}){const{t:c}=Oe(),[d,h]=E.useState(i?"making":"unsupported"),[m,x]=E.useState(0),[g,O]=E.useState(s||i!==null&&Ka[i]),M=E.useRef(a);M.current=a;const[y,R]=E.useState(!1),[U,N]=E.useState("look"),[A,v]=E.useState(!1),[f,w]=E.useState({size:0,spread:0}),S=E.useCallback(()=>{const T=k.current;if(!T)return;const X=T.sizeNow(),Z=T.spreadNow();w({size:X,spread:Z}),l.current={size:X,depth:Z,spread:M.current.spread}},[l]),P=E.useRef(null),_=E.useRef(null),k=E.useRef(null),L=E.useRef(!1),D=E.useRef(u);D.current=u;const b=E.useCallback(async()=>{if(!(!_.current||L.current)){L.current=!0;try{await _.current(),ce.tableOpened(i)}catch(T){console.warn("[table] camera",T),h("camera"),ce.tableFailed("camera")}finally{L.current=!1}}},[i]);E.useEffect(()=>{if(!i){ce.tableFailed("unsupported");return}let T=!1,X=()=>{};const Z=()=>!T;return(async()=>{if(i==="apple"){const W=await Wa(e,M.current,Z);_.current=async()=>{W(),D.current()};return}const{prepareArTable:ie}=await Pt(async()=>{const{prepareArTable:W}=await import("./arTable-dCwjI528.js");return{prepareArTable:W}},__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12,13])).catch(()=>{throw new Error("unavailable")}),le=await ie(e,M.current.ink===!0,Z);X=le.free,_.current=async()=>{v(!1),k.current=await le.open(P.current,M.current,{onHint:N,onResized:S,onTapped:()=>v(Ae=>!Ae),onEnd:Ae=>{k.current=null,Ae&&ce.tablePlaced(),T||D.current()}});const W=l.current;W.size!==void 0&&k.current.size(W.size),W.depth!==void 0&&W.spread===M.current.spread&&k.current.spread(W.depth),S(),h("open")}})().then(()=>{T||(h("ready"),!g&&navigator.userActivation?.isActive?b():O(!0))}).catch(ie=>{if(T)return;const le=ie instanceof Error?ie.message:"",W=le===Re?"empty":le==="unavailable"?"unavailable":"failed";console.warn("[table]",ie),h(W),ce.tableFailed(W==="failed"?"making":W)}),()=>{T=!0,k.current?.end(),_.current=null,X()}},[m,i==="apple"?JSON.stringify(a):""]);const $=E.useRef(null),z=it($);E.useEffect(()=>{$.current?.focus()},[]);const C=d==="making"||d==="ready"||d==="open"?null:Xa[d],I=T=>{n(T),k.current?.setPick(T);const X=i==="android"&&!k.current&&T.ink!==a.ink;X&&x(Z=>Z+1),(X||i==="apple")&&h("making")},V=i==="apple"&&t,se=C?o&&d==="unsupported"?"viewer.table.elsewhere":C:s?"viewer.table.arrived":g?"viewer.table.before":"viewer.table.making",ge=i!=="apple"?"viewer.table.where":V&&a.marks?"viewer.table.whereControl":"viewer.table.whereApple",xe=z&&y&&g&&!C,Ve=!C&&p.jsx("span",{style:_e,children:c("viewer.table.private")}),He={display:"flex",flexDirection:"column",gap:12,minWidth:0},te=Be(),Ge=()=>{h("making"),x(T=>T+1)};return p.jsxs(p.Fragment,{children:[te&&d!=="open"&&p.jsx(te.TableCard,{ref:$,title:c(C&&!o?"viewer.table.button":se),onClose:s?void 0:u,failed:C&&!(o&&d==="unsupported")?c(C):null,where:!C&&g?c(ge):null,main:!C&&g?{name:c(d==="ready"?"viewer.table.button":"viewer.table.making"),ready:d==="ready",onAct:()=>void b()}:null,instead:d==="unsupported"?o&&p.jsx(ot,{...o}):d==="unavailable"?p.jsx(te.Acts,{children:p.jsx(Ke,{})}):(d==="camera"||d==="failed")&&p.jsx(te.Acts,{children:p.jsx(te.Act,{main:!0,onClick:d==="camera"?()=>void b():Ge,children:c("viewer.receive.retry")})}),onJustLook:s?u:void 0,note:C?null:c("viewer.table.private"),settings:!C&&g?{open:y,onToggle:()=>R(T=>!T),layered:t}:null,beside:xe,pick:a,onPick:I,walks:r,control:V}),!te&&d!=="open"&&p.jsx("div",{ref:$,tabIndex:-1,role:"dialog","aria-modal":"true","aria-label":c("viewer.table.button"),style:{..._t,zIndex:2,outline:"none",background:rt.viewer.backdrop},children:p.jsxs("div",{style:xe?{...qe,display:"grid",gridTemplateColumns:"1fr 1fr",gap:24,maxWidth:700}:qe,children:[p.jsxs("div",{style:He,children:[p.jsxs("div",{style:{display:"flex",alignItems:"center",gap:8},children:[p.jsx("strong",{role:C?"alert":"status",style:{flex:1,fontSize:C&&!o?14:17},children:c(se)}),!s&&p.jsx(st,{onClick:u})]}),!C&&g&&p.jsx("span",{children:c(ge)}),!C&&g&&p.jsxs("button",{type:"button",disabled:d!=="ready",onClick:()=>void b(),style:{...Y,opacity:d==="ready"?1:.55},children:[p.jsx(q,{name:"table",size:18}),p.jsx("span",{role:"status",children:c(d==="ready"?"viewer.table.button":"viewer.table.making")})]}),d==="unsupported"&&o&&p.jsx(ot,{...o}),d==="camera"&&p.jsx("button",{type:"button",onClick:()=>void b(),style:Y,children:c("viewer.receive.retry")}),d==="failed"&&p.jsx("button",{type:"button",onClick:Ge,style:Y,children:c("viewer.receive.retry")}),d==="unavailable"&&p.jsx(Ke,{}),p.jsxs("div",{style:{display:"flex",gap:8},children:[!C&&g&&p.jsxs("button",{type:"button","aria-expanded":y,onClick:()=>R(T=>!T),style:{...Pe,flex:1},children:[c("viewer.table.settings"),p.jsx(q,{name:y?"chevron-up":"chevron-down",size:16})]}),s&&p.jsx("button",{type:"button",onClick:u,style:{...Pe,flex:1},children:c("viewer.table.justLook")})]}),(xe||!y)&&Ve]}),!C&&g&&y&&p.jsxs("div",{style:He,children:[p.jsx("div",{role:"group","aria-label":c("viewer.fx"),style:{display:"flex",flexWrap:"wrap",gap:8},children:p.jsx(Ot,{control:V,walks:r,pick:a,onPick:I,on:Dt,off:Rt})}),t&&p.jsx(Ft,{spread:a.spread,onPick:T=>I({...a,spread:T})}),!xe&&Ve]})]})}),i==="android"&&p.jsx(Ga,{ref:P,layered:t,walks:r,shown:d==="open",hint:U,bare:A,pick:a,measures:f,onPick:I,onSize:T=>{k.current?.size(T),S()},onSpread:T=>{k.current?.spread(T),S()},onDrop:()=>k.current?.drop(),onAgain:()=>k.current?.again(),onExit:()=>k.current?.end()})]})}const rn=Object.freeze(Object.defineProperty({__proto__:null,default:qa},Symbol.toStringTag,{value:"Module"}));export{$e as G,$a as I,F as L,va as R,at as T,be as W,on as a,Fa as b,la as c,$t as d,ta as e,oa as f,ea as g,Ba as h,dt as i,wa as j,ba as k,sa as l,aa as m,Zt as n,rn as o,ft as r,fa as s,Qt as w};
