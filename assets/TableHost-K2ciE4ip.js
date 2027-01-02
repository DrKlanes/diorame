const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/arTable-DAGCCP5E.js","assets/three-D3mzCir5.js","assets/index-D-rz9_-L.js","assets/react-Dp8UUQdH.js","assets/index-D8mYQuN5.css","assets/viewerEngine-CgYFpW4Z.js","assets/diorRender-DMusMAkj.js","assets/inknut-antiqua-latin-700-normal-CR_W7426.js","assets/seenLight-Y6zYvm59.js","assets/layerCanvas-CChS0OAZ.js","assets/sendLazy-CD2P_GA8.js","assets/DioramaViewer-JHcRbzix.js","assets/wakeKeeper-C17av2dt.js","assets/sendInWindow-CDQjuW5a.js","assets/tableLaunch-B7fvZ61h.js"])))=>i.map(i=>d[i]);
import{ag as Et,ae as ze,am as It,bp as Tt,bq as Pt,eP as Z,_ as lt,aR as H,u as Ce,e as K,T as ct,f as _t,aW as Le,h2 as Rt,b as ce}from"./index-D-rz9_-L.js";import{j as p,r as T}from"./react-Dp8UUQdH.js";import{a as ut,b as Ke,S as Y,C as Ee,R as _e,i as Re,j as Ye,d as Dt,h as Ze,U as Ft,k as Ut}from"./sendLazy-CD2P_GA8.js";import{u as ft,V as Bt,S as Nt}from"./DioramaViewer-JHcRbzix.js";import{stateOf as dt,byZ as Lt}from"./diorRender-DMusMAkj.js";import{l as Wt}from"./layerCanvas-CChS0OAZ.js";import{p as Vt,i as Ht,e as Gt,f as Xt,g as U,h as qt,j as Kt,N as Yt,k as me,l as pt,m as Zt,n as ke,o as We,I as Ve,S as ht,q as ye,r as Jt}from"./viewerEngine-CgYFpW4Z.js";const De="nothing to stand";async function Qt(e,t=()=>!0,a=null){const n={...dt(e),isOnionSkinEnabled:!1,isAnimationMode:!1};await Et(n.images);const r=Lt(n.shapes),i=[...r.keys()].sort((x,g)=>g-x),s=Vt(n,r,i);if(!s.length)throw new Error(De);const{plans:o,splits:c,scales:u}=a?Ht(e):{plans:s,splits:[],scales:Gt(s,s.map(()=>1))},l=[];for(const[x,g]of o.entries()){const O=u[x],M=Math.max(1,Math.round(g.w*O)),y=Math.max(1,Math.round(g.h*O)),R={state:n,shapesByZ:r,sortedZs:i},F=i.map(ze).filter(w=>w!==ze(g.z)),N=c[x],C=a&&N?Xt(R,g,F,N,a,M,y):null,v=ze(g.z),f=C?{index:v,canvas:C.outline,sheets:C.sheets,x:C.x,y:C.y,w:C.w,h:C.h}:{index:v,canvas:Wt(R,g.z,F,g,M,y),x:g.x,y:g.y,w:g.w,h:g.h};if(l.push(n.layerPositions?{...f,position:It(n.layerPositions,v)}:f),await new Promise(w=>setTimeout(w,0)),!t())throw mt(l),new Error("superseded")}if(ea(l),!l.length)throw new Error(De);const d=Math.min(...l.map(x=>x.x)),h=Math.min(...l.map(x=>x.y)),m={x:d,y:h,w:Math.max(...l.map(x=>x.x+x.w))-d,h:Math.max(...l.map(x=>x.y+x.h))-h};return{layers:l,box:m}}function mt(e){for(const t of e)U(t.canvas),t.sheets&&qt(t.sheets)}function ea(e){for(let t=e.length-1;t>=0;t--){const a=e[t],n=a.canvas.width,r=a.canvas.height;if(a.sheets)continue;const i=a.canvas.getContext("2d").getImageData(0,0,n,r).data;let s=n,o=r,c=-1,u=-1;for(let m=0;m<r;m++)for(let x=0;x<n;x++)i[(m*n+x)*4+3]>12&&(x<s&&(s=x),x>c&&(c=x),m<o&&(o=m),u=m);if(c<0){U(a.canvas),e.splice(t,1);continue}s=Math.max(0,s-2),o=Math.max(0,o-2),c=Math.min(n,c+3),u=Math.min(r,u+3);const l=document.createElement("canvas");l.width=c-s,l.height=u-o,l.getContext("2d").drawImage(a.canvas,-s,-o),U(a.canvas),a.canvas=l;const d=a.w/n,h=a.h/r;a.x+=s*d,a.y+=o*h,a.w=l.width*d,a.h=l.height*h}}function gt(e){const t=dt(e),a=Kt(t,{...Yt,grunge:!0,particles:!0,wiggle:!0});return{grunge:(a.grunge??.5)>=.8?.65:.35,motes:a.particles}}const B=12,$e=4,ve=.4,Ie={x:0,y:0};function ta(e,t){return Pt(`layer-${e}`,t%(B*$e),.5,1,!1,1,Ie,!0),{x:Ie.x/800,y:Ie.y/800}}function aa(e,t,a,n){const r=d=>{const h=Math.sin((n+a*7)*123.456+d)*1e4;return h-Math.floor(h)},i=Math.hypot(e.w,e.h),s=i*1.3/Math.min(t.width,t.height),o=r(1)*Math.PI*2,c=i*.13,u=s*(r(4)>.5?1:-1),l=s*(r(5)>.5?1:-1);return[Math.cos(o)*u,Math.sin(o)*u,-Math.sin(o)*l,Math.cos(o)*l,e.x+e.w/2+(r(2)-.5)*2*c,e.y+e.h/2+(r(3)-.5)*2*c]}const pe=1/14;function na(e,t,a){const n=Math.max(e.width,e.height),r=n/1400,i=e.width+n*.25,s=e.height+n*.12,o=e.depth+n*.35;return Tt(a).map((c,u)=>{const l=c.rotation,d=Math.cos(l),h=Math.sin(l),m=t.type==="circle"?Array.from({length:14},(x,g)=>[Math.cos(g*Math.PI/7),Math.sin(g*Math.PI/7)]):t.type==="square"?[[-1,-1],[1,-1],[1,1],[-1,1]]:c.strokeShape.map(x=>[x.x,x.y]);return{x:c.x/3e3*i,y:s/2+c.y/2e3*s,z:(c.z/2500+.5)*o,dx:c.vx*n*.5,dy:c.vy*n*.5+n*.03,r:c.r*t.size*r,grey:(c.shade<.5?Math.floor(c.shade*4)*30:195+Math.floor((c.shade-.5)*4)*40)/255,phase:u*.618034%1,outline:m.map(([x,g])=>[x*d-g*h,x*h+g*d])}})}function oa(e,t){const a=(t/B+e.phase)%1;return{x:e.x+e.dx*(a-.5),y:Math.max(e.r,e.y+e.dy*(a-.5)),size:Math.max(1e-4,Math.min(1,a/pe,(1-a)/pe))}}function ra(e){return[0,...[-e.phase+pe,1-e.phase-pe,1-e.phase-1e-4,1-e.phase,1-e.phase+pe].map(a=>a*B).filter(a=>a>0&&a<B),B]}const sa=e=>Math.round(40+70*e.intensity),Je=new WeakMap;function ia(e){let t=Je.get(e);if(t!==void 0)return t;t=0;const a=e.box.x+e.box.w/2,n=e.box.y+e.box.h*.75;for(const r of e.layers){if(r.y+r.h<n)continue;const i=document.createElement("canvas"),s=i.width=96,o=i.height=96,c=i.getContext("2d",{willReadFrequently:!0});c.drawImage(r.canvas,0,0,s,o);const u=c.getImageData(0,0,s,o).data;for(let l=0;l<s*o;l++)u[l*4+3]>60&&r.y+(Math.floor(l/s)+.5)/o*r.h>n&&(t=Math.max(t,Math.abs(r.x+(l%s+.5)/s*r.w-a)))}return Je.set(e,t),t}function la(e,t,a){const n=t/Math.max(e.box.w,e.box.h),r=l=>l.position??l.index,i=e.layers.map(r),s=Math.min(...i),o=Math.max(...i)-s,c=o?a*t:0;return{planes:e.layers.map((l,d)=>({layer:d,cx:(l.x+l.w/2-e.box.x-e.box.w/2)*n,cy:(e.box.y+e.box.h-l.y-l.h/2)*n,z:o?((r(l)-s)/o-.5)*c:0,w:l.w*n,h:l.h*n})),width:e.box.w*n,height:e.box.h*n,depth:c,foot:ia(e)*n}}const Qe=.45,ca=.8,ua=e=>({x:Math.sin(e*Math.PI/180)*Qe,z:-Math.cos(e*Math.PI/180)*Qe}),fa=[{from:-1,full:0,to:.07,blur:.011,weight:1},{from:0,full:.07,to:.4,blur:.03,weight:.72},{from:.07,full:.4,to:1.5,blur:.065,weight:.5}],Me=(e,t)=>{const a=document.createElement("canvas");return a.width=Math.max(1,Math.round(e)),a.height=Math.max(1,Math.round(t)),a},et=new WeakMap;function xt(e){let t=et.get(e);if(!t){const a=Math.min(1,384/Math.max(e.width,e.height));t=Me(e.width*a,e.height*a);const n=t.getContext("2d");n.imageSmoothingQuality="high",n.drawImage(e,0,0,t.width,t.height),n.globalCompositeOperation="source-in",n.fillRect(0,0,t.width,t.height),et.set(e,t)}return t}const da=e=>({...e,layers:e.layers.map(t=>({...t,canvas:xt(t.canvas)}))});function pa(e,t,a,n){const r=Math.max(t.width,t.height),i=r*.2,s=t.planes.map(y=>y.z),o=-t.width/2+Math.min(0,n.x)*t.height-i,c=t.width+Math.abs(n.x)*t.height+i*2,u=Math.min(...s)+Math.min(0,n.z)*t.height-i,l=Math.max(...s)+Math.max(0,n.z)*t.height+i-u,d=a/Math.max(c,l),h=Math.round(c*d),m=Math.round(l*d),x=new Float32Array(h*m).fill(1);for(const y of fa){const R=Math.max(1,Math.round(y.blur*r*d)),F=Me(h,m).getContext("2d",{willReadFrequently:!0});for(const v of t.planes){const f=xt(e.layers[v.layer].canvas),w=Me(f.width,f.height),S=w.getContext("2d"),P=v.cy+v.h/2,_=b=>(P-b*r)/v.h*f.height;if((P-v.h)/r>y.to||P/r<y.from){U(w);continue}S.drawImage(f,0,0),S.globalCompositeOperation="destination-in";const k=S.createLinearGradient(0,_(y.to),0,_(y.from)),L=(y.to-y.full)/(y.to-y.from);k.addColorStop(0,"rgba(0,0,0,0)"),k.addColorStop(L,"#000"),k.addColorStop(1,y.from<0?"#000":"rgba(0,0,0,0)"),S.fillStyle=k,S.fillRect(0,0,w.width,w.height);const D=v.h/f.height*d;F.setTransform(v.w/f.width*d,0,-n.x*D,-n.z*D,(v.cx-v.w/2+n.x*P-o)*d,(v.z+n.z*P-u)*d),F.drawImage(w,0,0),U(w)}const N=F.getImageData(0,0,h,m).data;U(F.canvas);let C=new Float32Array(h*m);for(let v=0;v<C.length;v++)C[v]=N[v*4+3]/255;for(let v=0;v<3;v++)C=tt(tt(C,h,m,R),m,h,R);for(let v=0;v<C.length;v++)x[v]*=1-C[v]*y.weight*ca}const g=Me(h,m),O=g.getContext("2d"),M=O.createImageData(h,m);for(let y=0;y<x.length;y++)M.data[y*4+3]=(1-x[y])*255;return O.putImageData(M,0,0),{canvas:g,x:o,z:u,w:c,d:l}}function tt(e,t,a,n){const r=new Float32Array(t*a),i=2*n+1;for(let s=0;s<a;s++){let o=0;const c=s*t;for(let u=0;u<=n&&u<t;u++)o+=e[c+u];for(let u=0;u<t;u++)r[u*a+s]=o/i,u+n+1<t&&(o+=e[c+u+n+1]),u-n>=0&&(o-=e[c+u-n])}return r}const fe=3,G=(e,t,a)=>new Promise((n,r)=>e.toBlob(i=>i?n(i):r(new Error("no memory for a texture")),t,a));function yt(e){const t=me(e.width,e.height),a=e.getContext("2d").getImageData(0,0,t.width,t.height),n=a.data;for(let r=0;r<n.length;r+=4)n[r]=n[r+1]=n[r+2]=n[r+3],n[r+3]=255;return t.getContext("2d").putImageData(a,0,0),t}async function wt(e,t,a){if(e.sheets)return ya(e,e.sheets,t,a);const n=e.canvas,r=n.width,i=n.height,s=pt(n),o=yt(n),c=o.getContext("2d").getImageData(0,0,r,i).data;let u=!0;for(let d=0;u&&d<c.length;d+=4)u=c[d]>=250;const l={color:await G(s,"image/jpeg",.93),alpha:u?null:await G(o,"image/png"),dirt:a?await bt(e,t,r,i,d=>ma(d,s,o,a.level),a):[]};return U(s),U(o),l}async function ha(e){const t=me(e.width,e.height);t.getContext("2d").drawImage(e,0,0);const a=await wt({index:0,canvas:t,x:0,y:0,w:1,h:1},{x:0,y:0,w:1,h:1},null);return U(t),{color:a.color,alpha:a.alpha}}async function bt(e,t,a,n,r,i){const s=Math.max(1,a>>1),o=Math.max(1,n>>1),c=m=>{const x=me(s,o).getContext("2d",{willReadFrequently:!0});m(x);const{data:g}=x.getImageData(0,0,s,o);return U(x.canvas),g},u=r(m=>c(x=>x.drawImage(m,0,0,s,o))),l=s/e.w,d=o/e.h,h=[];for(let m=0;m<fe;m++){const x=c(y=>{y.setTransform(l,0,0,d,-e.x*l,-e.y*d),y.transform(...aa(t,i.picture,e.index,m)),y.drawImage(i.picture,-i.picture.width/2,-i.picture.height/2)}),g=me(s,o),O=g.getContext("2d"),M=O.createImageData(s,o);for(let y=0;y<u.length;y++)M.data[y*4]=M.data[y*4+1]=M.data[y*4+2]=u[y]*Math.max(0,1-x[y*4]/127.5),M.data[y*4+3]=255;O.putImageData(M,0,0),h.push(await G(g,"image/jpeg",.85)),U(g)}return h}const $t=e=>e<.5?1:(1-e)/e;function ma(e,t,a,n){const r=e(t),i=e(a),s=new Float32Array(r.length/4);for(let o=0;o<s.length;o++)s[o]=i[o*4]*n*$t((r[o*4]+r[o*4+1]+r[o*4+2])/765);return s}function ga(e,t,a){return"poses"in t?vt(t.poses.map(e),(n,r)=>[n[r+3],(n[r]+n[r+1]+n[r+2])/765],a):xa(e,t,a)}function vt(e,t,a){const n=new Float32Array(e[0].length/4).fill(1/0);for(const r of e)for(let i=0;i<n.length;i++){const[s,o]=t(r,i*4);n[i]=Math.min(n[i],s?s*a*$t(o):0)}return n}function xa(e,{packs:t,still:a,inks:n},r){const i=t.map(e),s=(d,h=0)=>(d[h]+d[h+1]+d[h+2])/765,o=a instanceof HTMLCanvasElement?e(a):null,c=a&&!o?s(a):0,u=ke(ht),l=Array.from({length:Ve},(d,h)=>({length:i[0].length,coats:n.map((m,x)=>({...ke(We(x,h)),light:s(m)}))}));return vt(l,({coats:d},h)=>{let m=i[u.pack][h+u.channel]/255,x=m*(o?s(o,h):c);for(const g of d){const O=i[g.pack][h+g.channel]/255;x=x*(1-O)+O*g.light,m=m*(1-O)+O}return[m*255,m?x/m:0]},r)}async function ya(e,t,a,n){const{width:r,height:i}="poses"in t?t.poses[0]:t.packs[0],s=n?await bt(e,a,r,i,l=>ga(l,t,n.level),n):[];if("poses"in t)return{color:null,alpha:null,dirt:s,ink:await wa(t,r,i)};const{packs:o,still:c,inks:u}=t;return{color:c instanceof HTMLCanvasElement?await G(c,"image/jpeg",.93):c,alpha:null,dirt:s,ink:{packs:await Promise.all(o.map(l=>G(l,"image/png"))),tints:u}}}async function wa({poses:e},t,a){const n=Array.from({length:Zt(0)},()=>new ImageData(t,a)),r=[],i=[];for(const s of n)new Uint32Array(s.data.buffer).fill(4278190080);for(const[s,o]of e.entries()){const{pack:c,channel:u}=ke(We(0,s)),l=o.getContext("2d").getImageData(0,0,t,a).data,d=n[c].data;for(let m=0;m<l.length;m+=4)d[m+u]=l[m+3];const h=pt(o);r.push(await G(h,"image/jpeg",.93)),U(h)}for(const s of n){const o=me(t,a);o.getContext("2d").putImageData(s,0,0),i.push(await G(o,"image/png")),U(o)}return{packs:i,tints:[],colors:r}}function Fe(e){return new Promise(t=>{const a=new Image;a.onload=()=>t(a),a.onerror=()=>t(null),window.setTimeout(()=>t(null),8e3),a.src=e})}async function ba(e){const t=await Fe("/viewer/grunge.webp");if(!t)return null;const a=document.createElement("canvas");return a.width=2048,a.height=Math.round(t.naturalHeight*2048/t.naturalWidth),a.getContext("2d").drawImage(t,0,0,a.width,a.height),{picture:a,level:e}}const $a=async()=>Z?(await lt(async()=>{const{paintPiece:e}=await import("./brandPiece-BTFlYvq5.js").then(t=>t.q);return{paintPiece:e}},[])).paintPiece(Fe):Fe("/viewer/table-stamp.webp"),va=e=>{e instanceof HTMLCanvasElement&&U(e)},Ma=Z?{Rosa:[247,245,240],Azul:[27,27,26],Acento:[27,27,26]}:{Rosa:[230,111,177],Azul:[66,97,161],Acento:[154,15,248]},ka={Rosa:2e-4,Azul:4e-4,Acento:6e-4},he=(e,t,a,n,r)=>({ink:e,at:[[t-n/2,a+r/2],[t+n/2,a+r/2],[t+n/2,a-r/2],[t-n/2,a-r/2]]}),je=(e,t,a,n)=>({ink:e,at:Array.from({length:20},(r,i)=>[t+Math.cos(i*Math.PI/10)*n,a-Math.sin(i*Math.PI/10)*n])}),ja=(e,t,a,n,r)=>Array.from({length:28},(i,s)=>{const o=(c,u)=>[t+Math.cos(c*Math.PI/14)*u,a-Math.sin(c*Math.PI/14)*u];return{ink:e,at:[o(s,n-r/2),o(s,n+r/2),o(s+1,n+r/2),o(s+1,n-r/2)]}}),at=Z?{tall:1,z:.0778}:{tall:.638,z:.055},Se=e=>e*.6,He=(e,t)=>[...e.map(a=>{const[n,r]=[0,1].map(i=>a.at.reduce((s,o)=>s+o[i],0)/a.at.length);return{ink:"Rosa",at:a.at.map(([i,s])=>[i+Math.sign(i-n)*Se(t),s+Math.sign(s-r)*Se(t)])}}),...e],Ue=(e,t,a=t*.9)=>Z?He(e,t):[...e.map(n=>({ink:"Rosa",at:n.at.map(([r,i])=>[r+a,i+a*.7])})),...e];function Mt(e,t,a,n){const r=[he("Azul",e,t,a*3.4,n),he("Azul",e,t,n,a*3.4)],i=ja("Azul",e,t,a,n);return[...Z?[je("Rosa",e,t,a+n/2+Se(n)),...He(r,n),...i]:Ue([...i,...r],n),je("Acento",e,t,a*.34)]}function kt(e){const t=Math.max(e.width,e.height),a=t*.02,n=t*.004,r=t*.05,i=t*.018,s=Math.min(e.width/2,Math.max(e.foot,t*.25))+a,o=Math.max(...e.planes.map(d=>d.z))+a,c=(d,h,m)=>[he("Azul",d*(s+i+r/2),h,r,n),he("Azul",d*s,h+m*(i+r/2),n,r)],u=t*.126,l=[-1,1].map(d=>he("Azul",d*(s+i+r*.2),0,r*.4,n*.7));return{front:[...Ue([...c(-1,o,1),...c(1,o,1)],n),...Mt(s-t*.045,o+t*.045,t*.014,n*.8)],back:Ue([...c(-1,-a,-1),...c(1,-a,-1)],n),tick:Z?He(l,n):l,stamp:{x:-s+t*.02+u/2,z:o+t*at.z,w:u,h:u*at.tall,turn:.035},half:s,margin:a}}function sn(e){const t=kt(e),a=Math.min(...e.planes.map(o=>o.z)),n=Math.max(...e.planes.map(o=>o.z)),r=Math.max(e.width,e.height)*.0045,i=[];for(let o=-Math.floor(t.half/.05)*.05;o<=t.half;o+=.05)for(let c=-Math.floor((t.margin-a)/.05)*.05;c<=n+t.margin;c+=.05)Math.hypot(o,c)>.03&&i.push(...Z?[je("Rosa",o,c,r*.6+Se(r))]:[],je("Azul",o,c,r*.6));const s=o=>({...o,at:o.at.map(([c,u])=>[c,u+a])});return[...i,...t.front.slice(0,8),...t.back.map(s),...Mt(0,0,.014,r)]}const Sa=Uint32Array.from({length:256},(e,t)=>{let a=t;for(let n=0;n<8;n++)a=a&1?3988292384^a>>>1:a>>>1;return a}),Oa=e=>{let t=-1;for(let a=0;a<e.length;a++)t=Sa[(t^e[a])&255]^t>>>8;return~t>>>0};function Ca(e){const t=[],a=[],n=new TextEncoder;let r=0;const i=(u,l,d,h,m,x,g)=>{const O=new Uint8Array(l+h.length+d),M=new DataView(O.buffer),y=g?2:0;return M.setUint32(0,u,!0),g&&M.setUint16(4,20,!0),M.setUint16(4+y,20,!0),M.setUint16(12+y,23073,!0),M.setUint32(14+y,x,!0),M.setUint32(18+y,m.length,!0),M.setUint32(22+y,m.length,!0),M.setUint16(26+y,h.length,!0),M.setUint16(28+y,d,!0),O.set(h,l),d&&(M.setUint16(l+h.length,6534,!0),M.setUint16(l+h.length+2,d-4,!0)),O};for(const[u,l]of e){const d=n.encode(u),h=Oa(l);let m=(64-(r+30+d.length)%64)%64;m&&m<4&&(m+=64);const x=i(67324752,30,m,d,l,h,!1),g=i(33639248,46,0,d,l,h,!0);new DataView(g.buffer).setUint32(42,r,!0),t.push(x,l),a.push(g),r+=x.length+l.length}const s=a.reduce((u,l)=>u+l.length,0),o=new Uint8Array(22),c=new DataView(o.buffer);return c.setUint32(0,101010256,!0),c.setUint16(8,e.length,!0),c.setUint16(10,e.length,!0),c.setUint32(12,s,!0),c.setUint32(16,r,!0),new Blob([...t,...a,o],{type:"model/vnd.usdz+zip"})}const j=e=>Number(e.toFixed(6)).toString(),jt=1e-4;function nt(e,t){const a=-e.w/2,n=e.w/2,r=-e.h/2,i=e.h/2,s=e.cx,o=e.cy-t.height/2,c=t.width/2,u=t.height/2,l=jt,d=[[s+a,o+r],[s+n,o+r],[s+n,o+i],[s+a,o+i]],h=[[-c,-u],[-c+l,-u],[-c,-u+l],[c,u],[c-l,u],[c,u-l]],m=[...d,...d,...h],x=[[0,0],[1,0],[1,1],[0,1],[0,0],[1,0],[1,1],[0,1],...h.map(()=>[0,0])],g=m.map((O,M)=>M>=4&&M<8?"(0, 0, -1)":"(0, 0, 1)");return`def Mesh "Recorte" (
			prepend apiSchemas = ["MaterialBindingAPI"]
		)
		{
			uniform bool doubleSided = 0
			uniform token subdivisionScheme = "none"
			float3[] extent = [(${j(-c)}, ${j(-u)}, 0), (${j(c)}, ${j(u)}, 0)]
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
		}`}function Te(e,t,a,n){const r=e.cx,i=e.cy-t.height/2,s=t.width/2,o=t.height/2,c=jt;return[1,-1].map(u=>{const l=j(u*n),h=[...[[r-e.w/2,i-e.h/2],[r+e.w/2,i-e.h/2],[r+e.w/2,i+e.h/2],[r-e.w/2,i+e.h/2]],[-s,-o],[-s+c,-o],[-s,-o+c],[s,o],[s-c,o],[s,o-c]];return`			def Mesh "${u>0?"Cara":"Dorso"}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${j(-s)}, ${j(-o)}, ${l}), (${j(s)}, ${j(o)}, ${l})]
				int[] faceVertexCounts = [3, 3, 3, 3]
				int[] faceVertexIndices = [${u>0?"0, 1, 2, 0, 2, 3, 4, 5, 6, 7, 8, 9":"0, 2, 1, 0, 3, 2, 4, 6, 5, 7, 9, 8"}]
				point3f[] points = [${h.map(m=>`(${j(m[0])}, ${j(m[1])}, ${l})`).join(", ")}]
				normal3f[] normals = [${h.map(()=>`(0, 0, ${u})`).join(", ")}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0)] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${a}>
			}`}).join(`
`)}function Aa(e,t){const a=Math.round(B/ve);return(e+t+(Math.floor(e/fe)%2&&e<a-fe?e%fe:0))%fe}function za(e,t){const a=Math.round(B/ve),n=[];for(let r=0;r<a;r++){const i=Aa(r,t)===e?"(1, 1, 1)":`(${re}, ${re}, ${re})`;n.push([r*ve,i],[(r+1)*ve-1/te,i])}return n}const re=1e-4;function Ea(e){const t="(0, 0, 0)",a="(0, -1000, 0)",n="(1, 1, 1)",r=`(${re}, ${re}, ${re})`,i=1/te,s=[[0,t]],o=[[0,e?r:n]];for(let c=e;c*ye<B+ye/2;c+=Ve){const u=(c-.5)*ye,l=u+ye;u>0&&(s.push([u-2*i,t],[u-i,a],[u,t]),o.push([u-2*i,r],[u-i,n])),l<B&&(s.push([l,t],[l+i,a],[l+2*i,t]),o.push([l+i,n],[l+2*i,r]))}return s.push([B,t]),o.push([B,e?r:n]),{at:s,size:o}}function Q(e,t,a,n="r"){const r=`/Diorama/Materiales/${e}`,i=(s,o,c,u)=>`
			def Shader "${s}"
			{
				uniform token info:id = "UsdUVTexture"
				asset inputs:file = @texturas/${o}@
				float2 inputs:st.connect = <${r}/UV.outputs:result>
				token inputs:sourceColorSpace = "${c}"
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
				color3f inputs:emissiveColor${typeof t=="string"?`.connect = <${r}/Color.outputs:rgb>`:` = (${(t??[0,0,0]).map(s=>j(Ot(s/255))).join(", ")})`}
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
		}`}const te=60,ne=(e,t,a)=>`${e} ${t}.timeSamples = { ${a.map(([n,r])=>`${j(n*te)}: ${r}`).join(", ")} }`;function Ia(e,t){const a=[];for(let n=0;n<B*$e;n++){const r=ta(e,n),i=`(${j(r.x*t)}, ${j(r.y*t)}, 0)`;a.push([n/$e,i],[(n+1)/$e-1/te,i])}return a}const Ta=(e,t)=>`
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
		}`,St=e=>`Mota${Math.round(e*255)}`,Ot=e=>e<=.04045?e/12.92:((e+.055)/1.055)**2.4;function Pa(e,t){const a=e.outline.length,n=[...e.outline,...e.outline].map(([s,o])=>`(${j(s*e.r)}, ${j(o*e.r)}, 0)`),r=(s,o)=>Array.from({length:a-2},(c,u)=>o?[s,s+u+2,s+u+1]:[s,s+u+1,s+u+2]).flat(),i=ra(e).map(s=>({t:s,...oa(e,s===B?B-1e-6:s)}));return`		def Xform "Mota${t}"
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
				rel material:binding = </Diorama/Materiales/${St(e.grey)}>
			}
		}`}const we=Z?{Papel:[253,252,249],Canto:[140,139,137],Elegido:[27,27,26],Fondo:[230,228,224]}:{Papel:[255,255,255],Canto:[212,212,212],Elegido:[154,15,249],Fondo:[241,228,255]},Ct={Papel:we.Papel,Canto:we.Canto,Tinta:[26,26,26],Gris:[140,140,140],Claro:[205,205,205],Elegido:we.Elegido,Fondo:we.Fondo,...Ma},oe=4;function _a(){const e=document.createElement("canvas");e.width=e.height=256;const t=e.getContext("2d");return Object.values(Ct).forEach((a,n)=>{t.fillStyle=`rgb(${a.join(",")})`,t.fillRect(n%oe*64,Math.floor(n/oe)*64,64,64)}),G(e,"image/jpeg",1)}function Be(e,t){const a=t.flatMap(o=>o.at),n=o=>`(${o.map(j).join(", ")})`,r=o=>{const c=Object.keys(Ct).indexOf(o);return`(${(c%oe+.5)/oe}, ${1-(Math.floor(c/oe)+.5)/oe})`};let i=0;const s=t.flatMap(o=>{const c=i;return i+=o.at.length,Array.from({length:o.at.length-2},(u,l)=>[c,c+l+1,c+l+2]).flat()});return`			def Mesh "${e}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [${n([0,1,2].map(o=>Math.min(...a.map(c=>c[o]))))}, ${n([0,1,2].map(o=>Math.max(...a.map(c=>c[o]))))}]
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
			}`}const q=(e,t,a="")=>`		def Xform "${e}"
		{
			double3 xformOp:translate = (${t.map(j).join(", ")})
			uniform token[] xformOpOrder = ["xformOp:translate"]
${a}
		}`,Ne=(e,t,a="")=>`		def Xform "${e}"
		{
			double3 xformOp:translate = (0, 0, 0)
			float3 xformOp:rotateXYZ = (${t?180:0}, 0, 0)
			double3 xformOp:scale = ${t?"(0.01, 0.01, 0.01)":"(1, 1, 1)"}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:rotateXYZ", "xformOp:scale"]
${a}
		}`,Pe=(e,t=0)=>Be("Tinta",e.map(a=>({paint:a.ink,up:[0,1,0],at:a.at.map(([n,r])=>[n,t+ka[a.ink],r])}))),de=9e-4;function At(e,t,a,n){const r=[0,1,2].map(s=>j(Math.min(...a.map(o=>o[s])))),i=[0,1,2].map(s=>j(Math.max(...a.map(o=>o[s]))));return`			def Mesh "${e}" (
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
			}`}const Ra=(e,t)=>At("Mancha",`Sombra${t}`,[[e.x,de,e.z+e.d],[e.x+e.w,de,e.z+e.d],[e.x+e.w,de,e.z],[e.x,de,e.z]],[[0,0],[1,0],[1,1],[0,1]]);function Da(e){const t=Math.cos(e.turn),a=Math.sin(e.turn);return At("Sello","Sello",[[-1,1],[1,1],[1,-1],[-1,-1]].map(([n,r])=>{const i=n*e.w/2,s=r*e.h/2;return[e.x+i*t+s*a,de+6e-4,e.z-i*a+s*t]}),[[0,0],[1,0],[1,1],[0,1]])}function Oe(e,t){const a=Math.max(...e.planes.map(n=>n.z));return{...e,planes:e.planes.map(n=>({...n,z:a-(a-n.z)*t}))}}const be=(e,t,a,n,r)=>[[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]].flatMap(([i,s,o])=>Array.from({length:13},(c,u)=>{const l=(o+u/12)*Math.PI/2;return[e+i*(a/2-r)+Math.cos(l)*r,t+s*(n/2-r)+Math.sin(l)*r]}));function ot(e,t,a){for(const[n,r]of[[t,1],[a,-1]])e=e.flatMap((i,s)=>{const o=e[(s+1)%e.length],c=(i[0]-n)*r>=0,u=(o[0]-n)*r>=0,l=(n-i[0])/(o[0]-i[0]);return[...c?[i]:[],...c!==u?[[n,i[1]+(o[1]-i[1])*l]]:[]]});return e}function Fa(e,t){const a=t*.13/2,n=t*.36/2,r=t*.04,i=t*(.085+e*.05);return["Claro","Gris","Tinta"].map((s,o)=>{const c=(o-1)*i,u=(1-o)*i*.12;return{paint:s,up:2.4+o*.3,at:[[c-a,u-n-r],[c+a,u-n+r],[c+a,u+n+r],[c-a,u+n-r]]}})}function Ua(e,t,a,n,r,i){const s=Math.max(e.width,e.height),o=Math.min(.05,Math.max(.024,s*.068)),c=o*.08,u=H.length,l=o+c*2,d=o*u+c*2,h=Math.PI/6,m=Math.cos(h),x=Math.sin(h),g=o*.025,O=l/2+g,M=Math.max(...e.planes.map(b=>b.z))+s*.09+l+(a&&a.half<s*.32?s*.1:0),y=b=>[(b-(u-1)/2)*o,O*x,M-O*m],R=(b,$,z,A=!1)=>({paint:b,up:[0,A?-m:m,A?-x:x],at:(A?[...$].reverse():$).map(([E,V])=>[E,V*x+z/1e3*m,-V*m+z/1e3*x])}),F=b=>{const $=-y(b)[0],z=b?-o/2:-d,A=b<u-1?o/2:d,E=ot(be($,0,d+g*2,l+g*2,l/2+g),z,A);return Be("G",[R("Canto",E,0),R("Canto",E,0,!0),R("Papel",ot(be($,0,d,l,l/2),z,A),.3),...Fa(b,o).map(V=>R(V.paint,V.at,V.up))])},N=be(0,0,o,o,o/2),C=be(0,0,o*.88,o*.88,o*.44),v=Be("G",[R("Fondo",C,1.5),...N.map((b,$)=>{const z=($+1)%N.length;return R("Elegido",[b,N[z],C[z],C[$]],1.8)})]),f=b=>Math.min(...Oe(e,b).planes.map($=>$.z)),w=[...H.map((b,$)=>q(`Mando${$}`,y($),F($))),q("Elegido",y(r),v),...H.flatMap((b,$)=>[q(`Sitio${$}`,y($)),...a?[q(`Meta${$}_Fondo`,[0,0,f(b)])]:[],...Oe(e,b).planes.map(z=>q(`Meta${$}_${z.layer}`,[0,e.height/2,z.z]))]),...n?[Ne("SombraSi",!1),Ne("SombraNo",!0)]:[]],S=`				def Preliminary_Trigger "Empezar"
				{
					token info:id = "SceneTransition"
					token type = "enter"
				}`,P=(b,$,z)=>`rel actions = [${z.join(", ")}]
					token info:id = "Group"
					bool loops = ${$?1:0}
					int performCount = ${$?0:1}
					token type = "${b}"`,_=(b,$,z,A,E)=>`					def Preliminary_Action "${b}"
					{
						rel affectedObjects = <${t}/${$}>
						double duration = ${A}
						token easeType = "${E}"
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
						double duration = ${B}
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
					${P("parallel",!1,H.map((A,E)=>`<${z}/Todas/Cambiar${E}>`))}
${H.map((A,E)=>_(`Cambiar${E}`,`Sombra${E}`,$===E?"SombraSi":"SombraNo",.01,"none")).join(`
`)}
				}
			}`}):[],D=H.map((b,$)=>{const z=`${t}/Behaviors/Separar${$}`,A=[...e.planes.map(E=>[`Mover${E.layer}`,`Capa${E.layer}`,`Meta${$}_${E.layer}`,.6]),...a?[["MoverFondo","MarcasFondo",`Meta${$}_Fondo`,.6]]:[],["Elegir","Elegido",`Sitio${$}`,.25]];return`			def Preliminary_Behavior "Separar${$}"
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
					${P("parallel",!1,A.map(E=>`<${z}/Todas/${E[0]}>`))}
${A.map(E=>_(...E,"inout")).join(`
`)}
				}
			}`});return`${w.join(`
`)}
		def Scope "Behaviors"
		{
${[...k,...D,...L].join(`
`)}
		}`}async function Ba(e,t,a){const n=Math.max(t.width,t.height),r=a.wiggle||e.some(f=>f.dirt.length||f.ink),i=r||a.motes.length>0,s=a.shadow?a.buttons?H.map(a.shadow):[a.shadow(1)]:[],o=a.marks?kt(t):null,c=a.buttons?Oe(t,H[a.opensAt]):t,u=Math.min(...c.planes.map(f=>f.z)),l=t.planes.map(f=>f.z).sort((f,w)=>f-w),d=Math.min(.004,...l.slice(1).map((f,w)=>f-l[w]).filter(f=>f>0)),h=Math.max(2e-4,d*.25*H[0]),m=f=>Math.max(1,e[f.layer].ink.tints.length),x=(f,w,S)=>`Tinta${f.layer}_${w}${S?`_${S}`:""}`,g=(f,w)=>{const{at:S,size:P}=Ea(w);return`
		def Xform "Tinta${w}"
		{
			${ne("double3","xformOp:translate",S)}
			${ne("double3","xformOp:scale",P)}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:scale"]
${Array.from({length:m(f)},(_,k)=>k?`			def Xform "Encima"
			{
${Te(f,t,x(f,w,k),h*2/3)}
			}`:Te(f,t,x(f,w,k),h/(m(f)+1))).join(`
`)}
		}`},O=Array.from({length:Ve},(f,w)=>w),M=f=>(e[f.layer].color?nt(f,t):"")+(e[f.layer].ink?O.map(w=>g(f,w)).join(""):"")+e[f.layer].dirt.map((w,S)=>`
		def Xform "Grunge${S}"
		{
			${ne("double3","xformOp:scale",za(S,f.layer))}
			uniform token[] xformOpOrder = ["xformOp:scale"]
${Te(f,t,`Grunge${f.layer}_${S}`,h)}
		}`).join(""),y=a.buttons?"/Diorama/Scenes/Scene":"/Diorama",R=`${c.planes.map(f=>`	def Xform "Capa${f.layer}"
	{
		double3 xformOp:translate = (0, ${j(t.height/2)}, ${j(f.z)})
		uniform token[] xformOpOrder = ["xformOp:translate"]
		${r?`def Xform "Wiggle"
		{
			${a.wiggle?ne("double3","xformOp:translate",Ia(a.layerIndex(f.layer),n)):"double3 xformOp:translate = (0, 0, 0)"}
			uniform token[] xformOpOrder = ["xformOp:translate"]
			${M(f)}
		}`:nt(f,t)}
${o?Pe(o.tick,-t.height/2):""}
	}`).join(`
`)}
${a.motes.length?q("Motas",[0,0,0],a.motes.map(Pa).join(`
`)):""}
${s.map((f,w)=>Ne(`Sombra${w}`,a.buttons&&w!==a.opensAt,Ra(f,w))).join(`
`)}
${o?q("MarcasFrente",[0,0,0],Pe(o.front)+(a.stamp?`
`+Da(o.stamp):""))+`
`+q("MarcasFondo",[0,0,u],Pe(o.back)):""}
${a.buttons?Ua(t,y,o,s.length>0,a.opensAt,[...r?t.planes.map(f=>`Capa${f.layer}/Wiggle`):[],...a.motes.length?["Motas"]:[]]):""}`,F=f=>{const{color:w,alpha:S,ink:P}=e[f.layer],_=k=>{const{pack:L,channel:D}=ke(k);return[`tinta${f.layer}_${L}.png`,"rgb"[D]]};return P?(w?Q(`M${f.layer}`,w instanceof Blob?`color${f.layer}.jpg`:w,..._(ht)):"")+O.flatMap(k=>(P.colors?[`tinta${f.layer}_color${k}.jpg`]:P.tints).map((L,D)=>Q(x(f,k,D),L,..._(We(D,k))))).join(""):Q(`M${f.layer}`,`color${f.layer}.jpg`,S?`alfa${f.layer}.png`:null)},N=`#usda 1.0
(
	customLayerData = {
		string creator = "Diorame"
	}
	defaultPrim = "Diorama"
	metersPerUnit = 1
	upAxis = "Y"${i?`
	startTimeCode = 0
	endTimeCode = ${B*te}
	timeCodesPerSecond = ${te}
	framesPerSecond = ${te}`:""}
)

def Xform "Diorama" (
	kind = "component"
)
{
	def Scope "Materiales"
	{${t.planes.map(F).join("")}${[...new Set(a.motes.map(f=>f.grey))].map(f=>Ta(St(f),Array(3).fill(j(Ot(f))).join(", "))).join("")}${t.planes.flatMap(f=>e[f.layer].dirt.map((w,S)=>Q(`Grunge${f.layer}_${S}`,null,`grunge${f.layer}_${S}.jpg`))).join("")}${s.map((f,w)=>Q(`Sombra${w}`,null,`sombra${w}.png`)).join("")}${o&&a.stamp?Q("Sello","sello.jpg","sello.png"):""}${o||a.buttons?Q("Tintas","tintas.jpg",null):""}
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
`,C=async f=>new Uint8Array(await f.arrayBuffer()),v=[["diorama.usda",new TextEncoder().encode(N)]];for(const f of t.planes){const{color:w,alpha:S,ink:P}=e[f.layer];w instanceof Blob&&v.push([`texturas/color${f.layer}.jpg`,await C(w)]);for(const[_,k]of(P?.packs??[]).entries())v.push([`texturas/tinta${f.layer}_${_}.png`,await C(k)]);for(const[_,k]of(P?.colors??[]).entries())v.push([`texturas/tinta${f.layer}_color${_}.jpg`,await C(k)]);S&&v.push([`texturas/alfa${f.layer}.png`,await C(S)]);for(const[_,k]of e[f.layer].dirt.entries())v.push([`texturas/grunge${f.layer}_${_}.jpg`,await C(k)])}for(const[f,w]of s.entries()){const S=yt(w.canvas);U(w.canvas),v.push([`texturas/sombra${f}.png`,await C(await G(S,"image/png"))]),U(S)}return(o||a.buttons)&&v.push(["texturas/tintas.jpg",await C(await _a())]),o&&a.stamp&&v.push(["texturas/sello.jpg",await C(a.stamp.color)],["texturas/sello.png",await C(a.stamp.alpha)]),Ca(v)}const Na=.45,rt=.5,La=20;let ue=null;async function Wa(e,t,a,n){if(ue?.project===e&&ue.ink===a&&(ue.grunge||!t))return ue;const r=await Qt(e,n,a?Jt(e):null),i=t?await ba(gt(e).grunge):null;try{const s=[];for(const o of r.layers){if(!n())throw new Error("superseded");s.push(await wt(o,r.box,i))}return ue={project:e,grunge:t,ink:a,scene:da(r),files:s}}finally{mt(r.layers),i&&U(i.picture)}}async function Va(e,t,a){const{scene:n,files:r}=await Wa(e,t.grunge,t.ink===!0,a),{motes:i}=gt(e),s=t.marks&&n.layers.length>1,o=t.marks?await $a():null,c=la(n,Na,s?rt:rt*H[t.spread]),u=o&&await ha(o);return va(o),Ba(t.grunge?r:r.map(l=>({...l,dirt:[]})),c,{wiggle:t.wiggle,layerIndex:l=>n.layers[l].index,motes:t.particles?na(c,i,sa(i)):[],buttons:s,opensAt:t.spread,marks:t.marks,stamp:u,shadow:t.shadow?l=>pa(n,Oe(c,l),512,ua(La)):null})}let ee=null;async function Ha(e,t,a){const n=JSON.stringify(t);if(!ee||ee.project!==e||ee.choice!==n){const i=await Va(e,t,a);if(!a())throw new Error("superseded");ee&&URL.revokeObjectURL(ee.url),ee={project:e,choice:n,url:URL.createObjectURL(i)}}const{url:r}=ee;return()=>{const i=document.createElement("a");i.rel="ar",i.href=r,i.download="diorama.usdz",i.append(document.createElement("img")),i.style.display="none",document.body.append(i),i.click(),window.setTimeout(()=>i.remove(),1e3)}}const Ga=[{key:"grunge",icon:"fx-grunge",label:"fx.texture.grunge.label"},{key:"particles",icon:"fx-particles",label:"fx.atmosphere.particles.label"},{key:"wiggle",icon:"fx-wiggle",label:"fx.atmosphere.stopMotion.label"},{key:"ink",icon:"fx-living-ink",label:"fx.atmosphere.livingInk.label"},{key:"shadow",icon:"table-shadow",label:"viewer.table.fx.shadow"},{key:"marks",icon:"format-frame",label:"viewer.table.fx.marks"}];function zt({control:e=!1,walks:t,pick:a,onPick:n,on:r,off:i}){const{t:s}=Ce();return p.jsx(p.Fragment,{children:Ga.filter(o=>o.key!=="ink"||t).map(o=>p.jsxs("button",{type:"button","aria-pressed":a[o.key]===!0,onClick:()=>n({...a,[o.key]:!a[o.key]}),style:a[o.key]?r:i,children:[p.jsx(K,{name:o.icon,size:18}),s(e&&o.key==="marks"?"viewer.table.fx.marksApple":o.label)]},o.key))})}const st={look:"viewer.table.hint.look",help:"viewer.table.hint.help",tap:"viewer.table.hint.tap",plain:"viewer.table.hint.plain",on:"viewer.table.hint.on",adrift:"viewer.table.hint.adrift"},Xa=7e3,qa=T.forwardRef(function({layered:t,walks:a,shown:n,hint:r,bare:i,pick:s,measures:o,onPick:c,onSize:u,onSpread:l,onDrop:d,onAgain:h,onExit:m},x){const{t:g,language:O}=Ce(),[M,y]=T.useState(!1),[R,F]=T.useState(!1),[N,C]=T.useState(!1),v=T.useRef(null),f=ft(v),w=T.useRef(0);T.useEffect(()=>{n&&r==="on"&&(w.current||=window.setTimeout(()=>C(!0),Xa))},[n,r]),T.useEffect(()=>{if(n)return C(!1),y(!1),F(!1),()=>{window.clearTimeout(w.current),w.current=0}},[n]);const S=r==="on"||r==="adrift",P=r==="tap"||r==="plain",_=p.jsx("span",{role:"status",style:{font:`500 14px/1.4 ${_t.manrope}`,color:ct.white,textShadow:"0 1px 6px rgba(0,0,0,0.8)",textAlign:"center",maxWidth:340},children:g(st[r])}),k=b=>b<1?`${Math.round(b*100)} cm`:`${b.toLocaleString(O,{minimumFractionDigits:1,maximumFractionDigits:1})} m`,L=(b,$,z,A,E,V,se,ge)=>p.jsxs("label",{style:{...Ee,flex:1,minWidth:0,cursor:"default"},children:[p.jsx("span",{"aria-hidden":!0,children:$}),p.jsx(Bt,{label:b,said:se,min:A,max:E,step:V,value:z,onChange:ge}),p.jsx("span",{style:{minWidth:52,textAlign:"right",fontVariantNumeric:"tabular-nums"},children:se})]}),D=Le();return p.jsxs("div",{ref:x,"data-table-overlay":"",style:{position:"fixed",inset:0,zIndex:3,display:n?"block":"none",touchAction:"none",userSelect:"none",WebkitUserSelect:"none"},children:[D&&p.jsx(D.CameraControls,{inner:v,short:f,bare:i,hint:N&&r==="on"?null:g(st[r]),adrift:r==="adrift",placed:S,there:P,size:{said:k(o.size),value:o.size,onChange:u},spread:t?{said:k(o.spread*o.size),value:o.spread,onChange:l}:null,more:R,onMore:()=>F(b=>!b),fxOpen:M,onFxOpen:()=>y(b=>!b),walks:a,pick:s,onPick:c,onDrop:d,onAgain:h,onExit:m}),!D&&p.jsx("div",{ref:v,style:{position:"absolute",inset:0,pointerEvents:"none"}}),!D&&!i&&p.jsxs(p.Fragment,{children:[p.jsxs("div",{style:{position:"absolute",top:"max(12px, env(safe-area-inset-top))",left:12,right:12,display:"flex",justifyContent:"space-between",pointerEvents:"none"},children:[p.jsx(ut,{onClick:m,style:{pointerEvents:"auto"}}),p.jsx("button",{type:"button","aria-expanded":M,"aria-label":g("viewer.fx"),title:g("viewer.fx"),onClick:()=>y(b=>!b),style:{...Ke,pointerEvents:"auto"},children:p.jsx(K,{name:"sparkles",size:20})})]}),p.jsxs("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",flexDirection:"column",alignItems:"center",gap:10,pointerEvents:"none"},children:[!(N&&r==="on")&&!(f&&M)&&_,S&&p.jsxs("div",{style:{width:"100%",maxWidth:420,display:"grid",gap:10,pointerEvents:"auto"},children:[R&&t&&p.jsx("div",{style:{display:"flex"},children:L(g("viewer.table.spread"),g("viewer.table.spread.brief"),Math.min(2,o.spread),0,2,.01,k(o.spread*o.size),l)}),p.jsxs("div",{style:{display:"flex",gap:8},children:[L(g("viewer.table.size"),g("viewer.table.size"),Math.min(2,o.size),.1,2,.01,k(o.size),u),t&&p.jsx("button",{type:"button","aria-expanded":R,"aria-label":g("viewer.table.spread"),title:g("viewer.table.spread"),onClick:()=>F(b=>!b),style:R?{...Y,width:44,padding:0}:Ke,children:p.jsx(K,{name:"layers",size:20})})]})]}),P&&p.jsxs("button",{type:"button",onClick:d,style:{...Y,pointerEvents:"auto"},children:[p.jsx(K,{name:"table",size:18}),g("viewer.table.drop")]}),S&&p.jsxs("button",{type:"button",onClick:h,style:{...Ee,pointerEvents:"auto"},children:[p.jsx(K,{name:"target",size:18}),g("viewer.table.again")]})]}),M&&p.jsx("div",{style:{position:"absolute",top:"calc(max(12px, env(safe-area-inset-top)) + 52px)",right:12,display:"grid",gridTemplateColumns:f?"1fr 1fr":"1fr",gap:8},children:p.jsx(zt,{walks:a,pick:s,onPick:c,on:{...Y,justifyContent:"flex-start"},off:{...Ee,justifyContent:"flex-start"}})})]}),!D&&i&&r==="adrift"&&p.jsx("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",justifyContent:"center"},children:_})]})});function it({browser:e,link:t}){const{t:a}=Ce(),[n,r]=T.useState(null),i=async()=>{r(await Rt({url:t,text:""},!1)==="copied"?"copied":"failed")},s=Le();return s?p.jsx(s.Elsewhere,{said:a(e==="safari"?"viewer.table.elsewhere.safari":"viewer.table.elsewhere.chrome"),go:e==="safari"?`x-safari-${t}`:null,copy:a(n==="copied"?"viewer.send.copied":"viewer.send.copy"),onCopy:()=>void i(),failed:n==="failed"?a("viewer.table.elsewhere.copyFailed"):null,foot:a(e==="safari"?"viewer.table.elsewhere.safariFoot":"viewer.table.elsewhere.foot")}):p.jsxs(p.Fragment,{children:[p.jsx("span",{children:a(e==="safari"?"viewer.table.elsewhere.safari":"viewer.table.elsewhere.chrome")}),e==="safari"&&p.jsx("a",{href:`x-safari-${t}`,style:{...Y,textDecoration:"none"},children:a("viewer.table.elsewhere.go")}),p.jsxs("button",{type:"button",onClick:()=>void i(),style:e==="safari"?_e:Y,children:[p.jsx(K,{name:n==="copied"?"check":"duplicate",size:18}),p.jsx("span",{"aria-live":"polite",children:a(n==="copied"?"viewer.send.copied":"viewer.send.copy")})]}),n==="failed"&&p.jsx("p",{role:"alert",style:Re,children:a("viewer.table.elsewhere.copyFailed")}),p.jsx("p",{style:Re,children:a(e==="safari"?"viewer.table.elsewhere.safariFoot":"viewer.table.elsewhere.foot")})]})}const Ka={empty:"viewer.table.empty",failed:"viewer.table.failed",camera:"viewer.table.camera",unavailable:"viewer.send.unavailable",unsupported:"viewer.table.unsupported"},Ya={apple:!0,android:!1};function Za({project:e,layered:t,pick:a,onPick:n,walks:r,way:i,arrived:s,elsewhere:o,measures:c,onClose:u}){const{t:l}=Ce(),[d,h]=T.useState(i?"making":"unsupported"),[m,x]=T.useState(0),[g,O]=T.useState(s||i!==null&&Ya[i]),M=T.useRef(a);M.current=a;const[y,R]=T.useState(!1),[F,N]=T.useState("look"),[C,v]=T.useState(!1),[f,w]=T.useState({size:0,spread:0}),S=T.useCallback(()=>{const I=k.current;if(!I)return;const X=I.sizeNow(),J=I.spreadNow();w({size:X,spread:J}),c.current={size:X,depth:J,spread:M.current.spread}},[c]),P=T.useRef(null),_=T.useRef(null),k=T.useRef(null),L=T.useRef(!1),D=T.useRef(u);D.current=u;const b=T.useCallback(async()=>{if(!(!_.current||L.current)){L.current=!0;try{await _.current(),ce.tableOpened(i)}catch(I){console.warn("[table] camera",I),h("camera"),ce.tableFailed("camera")}finally{L.current=!1}}},[i]);T.useEffect(()=>{if(!i){ce.tableFailed("unsupported");return}let I=!1,X=()=>{};const J=()=>!I;return(async()=>{if(i==="apple"){const W=await Ha(e,M.current,J);_.current=async()=>{W(),D.current()};return}const{prepareArTable:ie}=await lt(async()=>{const{prepareArTable:W}=await import("./arTable-DAGCCP5E.js");return{prepareArTable:W}},__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14])).catch(()=>{throw new Error("unavailable")}),le=await ie(e,M.current.ink===!0,J);X=le.free,_.current=async()=>{v(!1),k.current=await le.open(P.current,M.current,{onHint:N,onResized:S,onTapped:()=>v(Ae=>!Ae),onEnd:Ae=>{k.current=null,Ae&&ce.tablePlaced(),I||D.current()}});const W=c.current;W.size!==void 0&&k.current.size(W.size),W.depth!==void 0&&W.spread===M.current.spread&&k.current.spread(W.depth),S(),h("open")}})().then(()=>{I||(h("ready"),!g&&navigator.userActivation?.isActive?b():O(!0))}).catch(ie=>{if(I)return;const le=ie instanceof Error?ie.message:"",W=le===De?"empty":le==="unavailable"?"unavailable":"failed";console.warn("[table]",ie),h(W),ce.tableFailed(W==="failed"?"making":W)}),()=>{I=!0,k.current?.end(),_.current=null,X()}},[m,i==="apple"?JSON.stringify(a):""]);const $=T.useRef(null),z=ft($);T.useEffect(()=>{$.current?.focus()},[]);const A=d==="making"||d==="ready"||d==="open"?null:Ka[d],E=I=>{n(I),k.current?.setPick(I);const X=i==="android"&&!k.current&&I.ink!==a.ink;X&&x(J=>J+1),(X||i==="apple")&&h("making")},V=i==="apple"&&t,se=A?o&&d==="unsupported"?"viewer.table.elsewhere":A:s?"viewer.table.arrived":g?"viewer.table.before":"viewer.table.making",ge=i!=="apple"?"viewer.table.where":V&&a.marks?"viewer.table.whereControl":"viewer.table.whereApple",xe=z&&y&&g&&!A,Ge=!A&&p.jsx("span",{style:Re,children:l("viewer.table.private")}),Xe={display:"flex",flexDirection:"column",gap:12,minWidth:0},ae=Le(),qe=()=>{h("making"),x(I=>I+1)};return p.jsxs(p.Fragment,{children:[ae&&d!=="open"&&p.jsx(ae.TableCard,{ref:$,title:l(A&&!o?"viewer.table.button":se),onClose:s?void 0:u,failed:A&&!(o&&d==="unsupported")?l(A):null,where:!A&&g?l(ge):null,main:!A&&g?{name:l(d==="ready"?"viewer.table.button":"viewer.table.making"),ready:d==="ready",onAct:()=>void b()}:null,instead:d==="unsupported"?o&&p.jsx(it,{...o}):d==="unavailable"?p.jsx(ae.Acts,{children:p.jsx(Ye,{})}):(d==="camera"||d==="failed")&&p.jsx(ae.Acts,{children:p.jsx(ae.Act,{main:!0,onClick:d==="camera"?()=>void b():qe,children:l("viewer.receive.retry")})}),onJustLook:s?u:void 0,note:A?null:l("viewer.table.private"),settings:!A&&g?{open:y,onToggle:()=>R(I=>!I),layered:t}:null,beside:xe,pick:a,onPick:E,walks:r,control:V}),!ae&&d!=="open"&&p.jsx("div",{ref:$,tabIndex:-1,role:"dialog","aria-modal":"true","aria-label":l("viewer.table.button"),style:{...Dt,zIndex:2,outline:"none",background:ct.viewer.backdrop},children:p.jsxs("div",{style:xe?{...Ze,display:"grid",gridTemplateColumns:"1fr 1fr",gap:24,maxWidth:700}:Ze,children:[p.jsxs("div",{style:Xe,children:[p.jsxs("div",{style:{display:"flex",alignItems:"center",gap:8},children:[p.jsx("strong",{role:A?"alert":"status",style:{flex:1,fontSize:A&&!o?14:17},children:l(se)}),!s&&p.jsx(ut,{onClick:u})]}),!A&&g&&p.jsx("span",{children:l(ge)}),!A&&g&&p.jsxs("button",{type:"button",disabled:d!=="ready",onClick:()=>void b(),style:{...Y,opacity:d==="ready"?1:.55},children:[p.jsx(K,{name:"table",size:18}),p.jsx("span",{role:"status",children:l(d==="ready"?"viewer.table.button":"viewer.table.making")})]}),d==="unsupported"&&o&&p.jsx(it,{...o}),d==="camera"&&p.jsx("button",{type:"button",onClick:()=>void b(),style:Y,children:l("viewer.receive.retry")}),d==="failed"&&p.jsx("button",{type:"button",onClick:qe,style:Y,children:l("viewer.receive.retry")}),d==="unavailable"&&p.jsx(Ye,{}),p.jsxs("div",{style:{display:"flex",gap:8},children:[!A&&g&&p.jsxs("button",{type:"button","aria-expanded":y,onClick:()=>R(I=>!I),style:{..._e,flex:1},children:[l("viewer.table.settings"),p.jsx(K,{name:y?"chevron-up":"chevron-down",size:16})]}),s&&p.jsx("button",{type:"button",onClick:u,style:{..._e,flex:1},children:l("viewer.table.justLook")})]}),(xe||!y)&&Ge]}),!A&&g&&y&&p.jsxs("div",{style:Xe,children:[p.jsx("div",{role:"group","aria-label":l("viewer.fx"),style:{display:"flex",flexWrap:"wrap",gap:8},children:p.jsx(zt,{control:V,walks:r,pick:a,onPick:E,on:Ut,off:Ft})}),t&&p.jsx(Nt,{spread:a.spread,onPick:I=>E({...a,spread:I})}),!xe&&Ge]})]})}),i==="android"&&p.jsx(qa,{ref:P,layered:t,walks:r,shown:d==="open",hint:F,bare:C,pick:a,measures:f,onPick:E,onSize:I=>{k.current?.size(I),S()},onSpread:I=>{k.current?.spread(I),S()},onDrop:()=>k.current?.drop(),onAgain:()=>k.current?.again(),onExit:()=>k.current?.end()})]})}const ln=Object.freeze(Object.defineProperty({__proto__:null,default:Za},Symbol.toStringTag,{value:"Module"}));export{ve as G,Ma as I,B as L,ka as R,rt as T,$e as W,sn as a,Na as b,ua as c,kt as d,na as e,sa as f,aa as g,La as h,gt as i,ba as j,$a as k,la as l,oa as m,Qt as n,va as o,ln as p,mt as r,pa as s,ta as w};
