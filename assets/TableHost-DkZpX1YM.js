const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/arTable-D6zkmix2.js","assets/three-DzOb8X1e.js","assets/index-D6URn72H.js","assets/react-Dp8UUQdH.js","assets/index-VxM5DLJk.css","assets/sendLazy-fXL2CXJV.js","assets/DioramaViewer-CgTSycya.js","assets/diorRender-CC_BrjBd.js","assets/inknut-antiqua-latin-700-normal-CR_W7426.js","assets/viewerEngine-Cv98fj5M.js","assets/layerCanvas-oPkIFduf.js","assets/wakeKeeper-C17av2dt.js","assets/sendInWindow-DqRmPwT2.js"])))=>i.map(i=>d[i]);
import{X as lt,V as be,a3 as ct,aX as ut,aY as dt,av as V,a7 as xe,ap as X,ab as Ve,a8 as ft,ec as ht,g as ne,_ as pt}from"./index-D6URn72H.js";import{j as p,r as O}from"./react-Dp8UUQdH.js";import{d as Le,e as Ee,S as q,C as $e,R as je,i as ke,b as mt,h as Pe,j as gt,U as xt,k as wt}from"./sendLazy-fXL2CXJV.js";import{p as yt,u as He,V as bt,S as $t}from"./DioramaViewer-CgTSycya.js";import{stateOf as Ge,byZ as vt}from"./diorRender-CC_BrjBd.js";import{l as Mt}from"./layerCanvas-oPkIFduf.js";import{d as St}from"./viewerEngine-Cv98fj5M.js";const Oe="nothing to stand",_e=2048,jt=16e6;async function kt(e,t=()=>!0,a=jt){const n={...Ge(e),isOnionSkinEnabled:!1,isAnimationMode:!1};await lt(n.images);const o=vt(n.shapes),i=[...o.keys()].sort((h,w)=>w-h),r=yt(n,o,i);if(!r.length)throw new Error(Oe);const s=Math.sqrt(a/r.reduce((h,w)=>h+w.w*w.h,0)),l=Math.max(...r.map(h=>h.w*h.h)),c=h=>Math.min(s*Math.min(3,(l/(h.w*h.h))**.25),_e/h.w,_e/h.h),u=r.reduce((h,w)=>h+w.w*w.h*c(w)**2,0),g=Math.min(1,Math.sqrt(a/u)),x=[];for(const h of r){const w=c(h)*g,y=Math.max(1,Math.round(h.w*w)),f=Math.max(1,Math.round(h.h*w)),k=Mt({state:n,shapesByZ:o,sortedZs:i},h.z,i.map(be).filter(S=>S!==be(h.z)),h,y,f),A=be(h.z),I={index:A,canvas:k,x:h.x,y:h.y,w:h.w,h:h.h};if(x.push(n.layerPositions?{...I,position:ct(n.layerPositions,A)}:I),await new Promise(S=>setTimeout(S,0)),!t())throw Xe(x),new Error("superseded")}if(Ot(x),!x.length)throw new Error(Oe);const m=Math.min(...x.map(h=>h.x)),d=Math.min(...x.map(h=>h.y)),$={x:m,y:d,w:Math.max(...x.map(h=>h.x+h.w))-m,h:Math.max(...x.map(h=>h.y+h.h))-d};return{layers:x,box:$}}function Xe(e){for(const t of e)D(t.canvas)}const D=e=>{e.width=e.height=0};function Ot(e){for(let t=e.length-1;t>=0;t--){const a=e[t],n=a.canvas.width,o=a.canvas.height,i=a.canvas.getContext("2d").getImageData(0,0,n,o).data;let r=n,s=o,l=-1,c=-1;for(let m=0;m<o;m++)for(let d=0;d<n;d++)i[(m*n+d)*4+3]>12&&(d<r&&(r=d),d>l&&(l=d),m<s&&(s=m),c=m);if(l<0){D(a.canvas),e.splice(t,1);continue}r=Math.max(0,r-2),s=Math.max(0,s-2),l=Math.min(n,l+3),c=Math.min(o,c+3);const u=document.createElement("canvas");u.width=l-r,u.height=c-s,u.getContext("2d").drawImage(a.canvas,-r,-s),D(a.canvas),a.canvas=u;const g=a.w/n,x=a.h/o;a.x+=r*g,a.y+=s*x,a.w=u.width*g,a.h=u.height*x}}function qe(e){const t=Ge(e),a=St(t,{grunge:!0,particles:!0,wiggle:!0,vignette:!1});return{grunge:(a.grunge??.5)>=.8?.65:.35,motes:a.particles}}const N=12,fe=4,he=.4,ve={x:0,y:0};function Ct(e,t){return dt(`layer-${e}`,t%(N*fe),.5,1,!1,1,ve,!0),{x:ve.x/800,y:ve.y/800}}function At(e,t,a,n){const o=g=>{const x=Math.sin((n+a*7)*123.456+g)*1e4;return x-Math.floor(x)},i=Math.hypot(e.w,e.h),r=i*1.3/Math.min(t.width,t.height),s=o(1)*Math.PI*2,l=i*.13,c=r*(o(4)>.5?1:-1),u=r*(o(5)>.5?1:-1);return[Math.cos(s)*c,Math.sin(s)*c,-Math.sin(s)*u,Math.cos(s)*u,e.x+e.w/2+(o(2)-.5)*2*l,e.y+e.h/2+(o(3)-.5)*2*l]}const ie=1/14;function zt(e,t,a){const n=Math.max(e.width,e.height),o=n/1400,i=e.width+n*.25,r=e.height+n*.12,s=e.depth+n*.35;return ut(a).map((l,c)=>{const u=l.rotation,g=Math.cos(u),x=Math.sin(u),m=t.type==="circle"?Array.from({length:14},(d,$)=>[Math.cos($*Math.PI/7),Math.sin($*Math.PI/7)]):t.type==="square"?[[-1,-1],[1,-1],[1,1],[-1,1]]:l.strokeShape.map(d=>[d.x,d.y]);return{x:l.x/3e3*i,y:r/2+l.y/2e3*r,z:(l.z/2500+.5)*s,dx:l.vx*n*.5,dy:l.vy*n*.5+n*.03,r:l.r*t.size*o,grey:(l.shade<.5?Math.floor(l.shade*4)*30:195+Math.floor((l.shade-.5)*4)*40)/255,phase:c*.618034%1,outline:m.map(([d,$])=>[d*g-$*x,d*x+$*g])}})}function It(e,t){const a=(t/N+e.phase)%1;return{x:e.x+e.dx*(a-.5),y:Math.max(e.r,e.y+e.dy*(a-.5)),size:Math.max(1e-4,Math.min(1,a/ie,(1-a)/ie))}}function Tt(e){return[0,...[-e.phase+ie,1-e.phase-ie,1-e.phase-1e-4,1-e.phase,1-e.phase+ie].map(a=>a*N).filter(a=>a>0&&a<N),N]}const Et=e=>Math.round(40+70*e.intensity),De=new WeakMap;function Pt(e){let t=De.get(e);if(t!==void 0)return t;t=0;const a=e.box.x+e.box.w/2,n=e.box.y+e.box.h*.75;for(const o of e.layers){if(o.y+o.h<n)continue;const i=document.createElement("canvas"),r=i.width=96,s=i.height=96,l=i.getContext("2d",{willReadFrequently:!0});l.drawImage(o.canvas,0,0,r,s);const c=l.getImageData(0,0,r,s).data;for(let u=0;u<r*s;u++)c[u*4+3]>60&&o.y+(Math.floor(u/r)+.5)/s*o.h>n&&(t=Math.max(t,Math.abs(o.x+(u%r+.5)/r*o.w-a)))}return De.set(e,t),t}function _t(e,t,a){const n=t/Math.max(e.box.w,e.box.h),o=u=>u.position??u.index,i=e.layers.map(o),r=Math.min(...i),s=Math.max(...i)-r,l=s?a*t:0;return{planes:e.layers.map((u,g)=>({layer:g,cx:(u.x+u.w/2-e.box.x-e.box.w/2)*n,cy:(e.box.y+e.box.h-u.y-u.h/2)*n,z:s?((o(u)-r)/s-.5)*l:0,w:u.w*n,h:u.h*n})),width:e.box.w*n,height:e.box.h*n,depth:l,foot:Pt(e)*n}}const Re=.45,Dt=.73,Rt=e=>({x:Math.sin(e*Math.PI/180)*Re,z:-Math.cos(e*Math.PI/180)*Re}),Ut=[{from:-1,full:0,to:.07,blur:.011,weight:1},{from:0,full:.07,to:.4,blur:.03,weight:.72},{from:.07,full:.4,to:1.5,blur:.065,weight:.5}],pe=(e,t)=>{const a=document.createElement("canvas");return a.width=Math.max(1,Math.round(e)),a.height=Math.max(1,Math.round(t)),a},Ue=new WeakMap;function Ye(e){let t=Ue.get(e);if(!t){const a=Math.min(1,384/Math.max(e.width,e.height));t=pe(e.width*a,e.height*a);const n=t.getContext("2d");n.imageSmoothingQuality="high",n.drawImage(e,0,0,t.width,t.height),n.globalCompositeOperation="source-in",n.fillRect(0,0,t.width,t.height),Ue.set(e,t)}return t}const Bt=e=>({...e,layers:e.layers.map(t=>({...t,canvas:Ye(t.canvas)}))});function Ft(e,t,a,n){const o=Math.max(t.width,t.height),i=o*.2,r=t.planes.map(y=>y.z),s=-t.width/2+Math.min(0,n.x)*t.height-i,l=t.width+Math.abs(n.x)*t.height+i*2,c=Math.min(...r)+Math.min(0,n.z)*t.height-i,u=Math.max(...r)+Math.max(0,n.z)*t.height+i-c,g=a/Math.max(l,u),x=Math.round(l*g),m=Math.round(u*g),d=new Float32Array(x*m).fill(1);for(const y of Ut){const f=Math.max(1,Math.round(y.blur*o*g)),k=pe(x,m).getContext("2d",{willReadFrequently:!0});for(const S of t.planes){const U=Ye(e.layers[S.layer].canvas),R=pe(U.width,U.height),W=R.getContext("2d"),P=S.cy+S.h/2,T=j=>(P-j*o)/S.h*U.height;if((P-S.h)/o>y.to||P/o<y.from){D(R);continue}W.drawImage(U,0,0),W.globalCompositeOperation="destination-in";const B=W.createLinearGradient(0,T(y.to),0,T(y.from)),_=(y.to-y.full)/(y.to-y.from);B.addColorStop(0,"rgba(0,0,0,0)"),B.addColorStop(_,"#000"),B.addColorStop(1,y.from<0?"#000":"rgba(0,0,0,0)"),W.fillStyle=B,W.fillRect(0,0,R.width,R.height);const L=S.h/U.height*g;k.setTransform(S.w/U.width*g,0,-n.x*L,-n.z*L,(S.cx-S.w/2+n.x*P-s)*g,(S.z+n.z*P-c)*g),k.drawImage(R,0,0),D(R)}const A=k.getImageData(0,0,x,m).data;D(k.canvas);let I=new Float32Array(x*m);for(let S=0;S<I.length;S++)I[S]=A[S*4+3]/255;for(let S=0;S<3;S++)I=Be(Be(I,x,m,f),m,x,f);for(let S=0;S<I.length;S++)d[S]*=1-I[S]*y.weight*Dt}const $=pe(x,m),h=$.getContext("2d"),w=h.createImageData(x,m);for(let y=0;y<d.length;y++)w.data[y*4+3]=(1-d[y])*255;return h.putImageData(w,0,0),{canvas:$,x:s,z:c,w:l,d:u}}function Be(e,t,a,n){const o=new Float32Array(t*a),i=2*n+1;for(let r=0;r<a;r++){let s=0;const l=r*t;for(let c=0;c<=n&&c<t;c++)s+=e[l+c];for(let c=0;c<t;c++)o[c*a+r]=s/i,c+n+1<t&&(s+=e[l+c+n+1]),c-n>=0&&(s-=e[l+c-n])}return o}const re=3,Z=(e,t)=>{const a=document.createElement("canvas");return a.width=Math.max(1,e),a.height=Math.max(1,t),a},ce=(e,t,a)=>new Promise((n,o)=>e.toBlob(i=>i?n(i):o(new Error("no memory for a texture")),t,a));function Ze(e){const t=Z(e.width,e.height),a=e.getContext("2d").getImageData(0,0,t.width,t.height),n=a.data;for(let o=0;o<n.length;o+=4)n[o]=n[o+1]=n[o+2]=n[o+3],n[o+3]=255;return t.getContext("2d").putImageData(a,0,0),t}async function Ke(e,t,a){const n=e.canvas,o=n.width,i=n.height,r=Z(o,i),s=r.getContext("2d");s.drawImage(n,0,0),s.globalCompositeOperation="destination-over";for(let m=0;m<5;m++)s.drawImage(m?r:n,0,0);let l=n;for(let m=2;m<=256&&Math.min(o,i)/m>=1;m*=2){const d=Z(Math.round(o/m),Math.round(i/m)),$=d.getContext("2d");$.imageSmoothingQuality="high",$.drawImage(l,0,0,d.width,d.height);for(let h=0;h<3;h++){const w=Z(d.width,d.height);w.getContext("2d").drawImage(d,0,0),$.drawImage(w,0,0),D(w)}s.drawImage(d,0,0,o,i),l!==n&&D(l),l=d}l!==n&&D(l),s.fillStyle="#404040",s.fillRect(0,0,o,i);const c=Ze(n),u=c.getContext("2d").getImageData(0,0,o,i).data;let g=!0;for(let m=0;g&&m<u.length;m+=4)g=u[m]>=250;const x={color:await ce(r,"image/jpeg",.93),alpha:g?null:await ce(c,"image/png"),dirt:a?await Nt(e,t,r,c,a):[]};return D(r),D(c),x}async function Wt(e){const t=Z(e.naturalWidth,e.naturalHeight);t.getContext("2d").drawImage(e,0,0);const a=await Ke({index:0,canvas:t,x:0,y:0,w:1,h:1},{x:0,y:0,w:1,h:1},null);return D(t),{color:a.color,alpha:a.alpha}}async function Nt(e,t,a,n,o){const i=Math.max(1,a.width>>1),r=Math.max(1,a.height>>1),s=d=>{const $=Z(i,r).getContext("2d",{willReadFrequently:!0});d($);const{data:h}=$.getImageData(0,0,i,r);return D($.canvas),h},l=s(d=>d.drawImage(a,0,0,i,r)),c=s(d=>d.drawImage(n,0,0,i,r)),u=new Float32Array(i*r);for(let d=0;d<u.length;d++){const $=(l[d*4]+l[d*4+1]+l[d*4+2])/765;u[d]=c[d*4]*o.level*($<.5?1:(1-$)/$)}const g=i/e.w,x=r/e.h,m=[];for(let d=0;d<re;d++){const $=s(f=>{f.setTransform(g,0,0,x,-e.x*g,-e.y*x),f.transform(...At(t,o.picture,e.index,d)),f.drawImage(o.picture,-o.picture.width/2,-o.picture.height/2)}),h=Z(i,r),w=h.getContext("2d"),y=w.createImageData(i,r);for(let f=0;f<u.length;f++)y.data[f*4]=y.data[f*4+1]=y.data[f*4+2]=u[f]*Math.max(0,1-$[f*4]/127.5),y.data[f*4+3]=255;w.putImageData(y,0,0),m.push(await ce(h,"image/jpeg",.85)),D(h)}return m}function Je(e){return new Promise(t=>{const a=new Image;a.onload=()=>t(a),a.onerror=()=>t(null),window.setTimeout(()=>t(null),8e3),a.src=e})}async function Vt(e){const t=await Je("/viewer/grunge.webp");if(!t)return null;const a=document.createElement("canvas");return a.width=2048,a.height=Math.round(t.naturalHeight*2048/t.naturalWidth),a.getContext("2d").drawImage(t,0,0,a.width,a.height),{picture:a,level:e}}const Lt=()=>Je("/viewer/table-stamp.webp"),Ht={Rosa:[230,111,177],Azul:[66,97,161],Acento:[154,15,248]},Gt={Rosa:2e-4,Azul:4e-4,Acento:6e-4},le=(e,t,a,n,o)=>({ink:e,at:[[t-n/2,a+o/2],[t+n/2,a+o/2],[t+n/2,a-o/2],[t-n/2,a-o/2]]}),Qe=(e,t,a,n)=>({ink:e,at:Array.from({length:20},(o,i)=>[t+Math.cos(i*Math.PI/10)*n,a-Math.sin(i*Math.PI/10)*n])}),Xt=(e,t,a,n,o)=>Array.from({length:28},(i,r)=>{const s=(l,c)=>[t+Math.cos(l*Math.PI/14)*c,a-Math.sin(l*Math.PI/14)*c];return{ink:e,at:[s(r,n-o/2),s(r,n+o/2),s(r+1,n+o/2),s(r+1,n-o/2)]}}),Ce=(e,t)=>[...e.map(a=>({ink:"Rosa",at:a.at.map(([n,o])=>[n+t,o+t*.7])})),...e];function et(e,t,a,n){return[...Ce([...Xt("Azul",e,t,a,n),le("Azul",e,t,a*3.4,n),le("Azul",e,t,n,a*3.4)],n*.9),Qe("Acento",e,t,a*.34)]}function tt(e){const t=Math.max(e.width,e.height),a=t*.02,n=t*.004,o=t*.05,i=t*.018,r=Math.min(e.width/2,Math.max(e.foot,t*.25))+a,s=Math.max(...e.planes.map(u=>u.z))+a,l=(u,g,x)=>[le("Azul",u*(r+i+o/2),g,o,n),le("Azul",u*r,g+x*(i+o/2),n,o)],c=t*.126;return{front:[...Ce([...l(-1,s,1),...l(1,s,1)],n*.9),...et(r-t*.045,s+t*.045,t*.014,n*.8)],back:Ce([...l(-1,-a,-1),...l(1,-a,-1)],n*.9),tick:[-1,1].map(u=>le("Azul",u*(r+i+o*.2),0,o*.4,n*.7)),stamp:{x:-r+t*.02+c/2,z:s+t*.055,w:c,h:c*.638,turn:.035},half:r,margin:a}}function Ia(e){const t=tt(e),a=Math.min(...e.planes.map(s=>s.z)),n=Math.max(...e.planes.map(s=>s.z)),o=Math.max(e.width,e.height)*.0045,i=[];for(let s=-Math.floor(t.half/.05)*.05;s<=t.half;s+=.05)for(let l=-Math.floor((t.margin-a)/.05)*.05;l<=n+t.margin;l+=.05)Math.hypot(s,l)>.03&&i.push(Qe("Azul",s,l,o*.6));const r=s=>({...s,at:s.at.map(([l,c])=>[l,c+a])});return[...i,...t.front.slice(0,8),...t.back.map(r),...et(0,0,.014,o)]}const qt=Uint32Array.from({length:256},(e,t)=>{let a=t;for(let n=0;n<8;n++)a=a&1?3988292384^a>>>1:a>>>1;return a}),Yt=e=>{let t=-1;for(let a=0;a<e.length;a++)t=qt[(t^e[a])&255]^t>>>8;return~t>>>0};function Zt(e){const t=[],a=[],n=new TextEncoder;let o=0;const i=(c,u,g,x,m,d,$)=>{const h=new Uint8Array(u+x.length+g),w=new DataView(h.buffer),y=$?2:0;return w.setUint32(0,c,!0),$&&w.setUint16(4,20,!0),w.setUint16(4+y,20,!0),w.setUint16(12+y,23073,!0),w.setUint32(14+y,d,!0),w.setUint32(18+y,m.length,!0),w.setUint32(22+y,m.length,!0),w.setUint16(26+y,x.length,!0),w.setUint16(28+y,g,!0),h.set(x,u),g&&(w.setUint16(u+x.length,6534,!0),w.setUint16(u+x.length+2,g-4,!0)),h};for(const[c,u]of e){const g=n.encode(c),x=Yt(u);let m=(64-(o+30+g.length)%64)%64;m&&m<4&&(m+=64);const d=i(67324752,30,m,g,u,x,!1),$=i(33639248,46,0,g,u,x,!0);new DataView($.buffer).setUint32(42,o,!0),t.push(d,u),a.push($),o+=d.length+u.length}const r=a.reduce((c,u)=>c+u.length,0),s=new Uint8Array(22),l=new DataView(s.buffer);return l.setUint32(0,101010256,!0),l.setUint16(8,e.length,!0),l.setUint16(10,e.length,!0),l.setUint32(12,r,!0),l.setUint32(16,o,!0),new Blob([...t,...a,s],{type:"model/vnd.usdz+zip"})}const v=e=>Number(e.toFixed(6)).toString(),at=1e-4;function Fe(e,t){const a=-e.w/2,n=e.w/2,o=-e.h/2,i=e.h/2,r=e.cx,s=e.cy-t.height/2,l=t.width/2,c=t.height/2,u=at,g=[[r+a,s+o],[r+n,s+o],[r+n,s+i],[r+a,s+i]],x=[[-l,-c],[-l+u,-c],[-l,-c+u],[l,c],[l-u,c],[l,c-u]],m=[...g,...g,...x],d=[[0,0],[1,0],[1,1],[0,1],[0,0],[1,0],[1,1],[0,1],...x.map(()=>[0,0])],$=m.map((h,w)=>w>=4&&w<8?"(0, 0, -1)":"(0, 0, 1)");return`def Mesh "Recorte" (
			prepend apiSchemas = ["MaterialBindingAPI"]
		)
		{
			uniform bool doubleSided = 0
			uniform token subdivisionScheme = "none"
			float3[] extent = [(${v(-l)}, ${v(-c)}, 0), (${v(l)}, ${v(c)}, 0)]
			int[] faceVertexCounts = [3, 3, 3, 3, 3, 3]
			int[] faceVertexIndices = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 8, 9, 10, 11, 12, 13]
			point3f[] points = [${m.map(h=>`(${v(h[0])}, ${v(h[1])}, 0)`).join(", ")}]
			normal3f[] normals = [${$.join(", ")}] (
				interpolation = "vertex"
			)
			texCoord2f[] primvars:st = [${d.map(h=>`(${h[0]}, ${h[1]})`).join(", ")}] (
				interpolation = "vertex"
			)
			rel material:binding = </Diorama/Materiales/M${e.layer}>
		}`}function Kt(e,t,a,n){const o=e.cx,i=e.cy-t.height/2,r=t.width/2,s=t.height/2,l=at;return[1,-1].map(c=>{const u=v(c*n),x=[...[[o-e.w/2,i-e.h/2],[o+e.w/2,i-e.h/2],[o+e.w/2,i+e.h/2],[o-e.w/2,i+e.h/2]],[-r,-s],[-r+l,-s],[-r,-s+l],[r,s],[r-l,s],[r,s-l]];return`			def Mesh "${c>0?"Cara":"Dorso"}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${v(-r)}, ${v(-s)}, ${u}), (${v(r)}, ${v(s)}, ${u})]
				int[] faceVertexCounts = [3, 3, 3, 3]
				int[] faceVertexIndices = [${c>0?"0, 1, 2, 0, 2, 3, 4, 5, 6, 7, 8, 9":"0, 2, 1, 0, 3, 2, 4, 6, 5, 7, 9, 8"}]
				point3f[] points = [${x.map(m=>`(${v(m[0])}, ${v(m[1])}, ${u})`).join(", ")}]
				normal3f[] normals = [${x.map(()=>`(0, 0, ${c})`).join(", ")}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0)] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/Grunge${e.layer}_${a}>
			}`}).join(`
`)}function Jt(e,t){const a=Math.round(N/he);return(e+t+(Math.floor(e/re)%2&&e<a-re?e%re:0))%re}function Qt(e,t){const a=Math.round(N/he),n=[];for(let o=0;o<a;o++){const i=Jt(o,t)===e?"(1, 1, 1)":`(${Me}, ${Me}, ${Me})`;n.push([o*he,i],[(o+1)*he-1/J,i])}return n}const Me=1e-4;function oe(e,t,a){const n=`/Diorama/Materiales/${e}`,o=(i,r,s,l)=>`
			def Shader "${i}"
			{
				uniform token info:id = "UsdUVTexture"
				asset inputs:file = @texturas/${r}@
				float2 inputs:st.connect = <${n}/UV.outputs:result>
				token inputs:sourceColorSpace = "${s}"
				token inputs:wrapS = "clamp"
				token inputs:wrapT = "clamp"
				${l}
			}`;return`
		def Material "${e}"
		{
			token outputs:surface.connect = <${n}/Base.outputs:surface>
			def Shader "Base"
			{
				uniform token info:id = "UsdPreviewSurface"
				color3f inputs:diffuseColor = (0, 0, 0)
				color3f inputs:emissiveColor${t?`.connect = <${n}/Color.outputs:rgb>`:" = (0, 0, 0)"}
				float inputs:opacity${a?`.connect = <${n}/Alfa.outputs:r>`:" = 1"}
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
			}${t?o("Color",t,"sRGB","float3 outputs:rgb"):""}${a?o("Alfa",a,"raw","float outputs:r"):""}
		}`}const J=60,me=(e,t,a)=>`${e} ${t}.timeSamples = { ${a.map(([n,o])=>`${v(n*J)}: ${o}`).join(", ")} }`;function ea(e,t){const a=[];for(let n=0;n<N*fe;n++){const o=Ct(e,n),i=`(${v(o.x*t)}, ${v(o.y*t)}, 0)`;a.push([n/fe,i],[(n+1)/fe-1/J,i])}return a}const ta=(e,t)=>`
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
		}`,nt=e=>`Mota${Math.round(e*255)}`,aa=e=>e<=.04045?e/12.92:((e+.055)/1.055)**2.4;function na(e,t){const a=e.outline.length,n=[...e.outline,...e.outline].map(([r,s])=>`(${v(r*e.r)}, ${v(s*e.r)}, 0)`),o=(r,s)=>Array.from({length:a-2},(l,c)=>s?[r,r+c+2,r+c+1]:[r,r+c+1,r+c+2]).flat(),i=Tt(e).map(r=>({t:r,...It(e,r===N?N-1e-6:r)}));return`		def Xform "Mota${t}"
		{
			${me("double3","xformOp:translate",i.map(r=>[r.t,`(${v(r.x)}, ${v(r.y)}, ${v(e.z)})`]))}
			${me("double3","xformOp:scale",i.map(r=>[r.t,`(${v(r.size)}, ${v(r.size)}, ${v(r.size)})`]))}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:scale"]
			def Mesh "G" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${v(-2*e.r)}, ${v(-2*e.r)}, 0), (${v(2*e.r)}, ${v(2*e.r)}, 0)]
				int[] faceVertexCounts = [${Array(2*(a-2)).fill(3).join(", ")}]
				int[] faceVertexIndices = [${[...o(0,!1),...o(a,!0)].join(", ")}]
				point3f[] points = [${n.join(", ")}]
				normal3f[] normals = [${n.map((r,s)=>s<a?"(0, 0, 1)":"(0, 0, -1)").join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${nt(e.grey)}>
			}
		}`}const ot={Papel:[255,255,255],Canto:[212,212,212],Tinta:[26,26,26],Gris:[140,140,140],Claro:[205,205,205],Morado:[154,15,249],Lavanda:[241,228,255],...Ht},K=4;function oa(){const e=document.createElement("canvas");e.width=e.height=256;const t=e.getContext("2d");return Object.values(ot).forEach((a,n)=>{t.fillStyle=`rgb(${a.join(",")})`,t.fillRect(n%K*64,Math.floor(n/K)*64,64,64)}),ce(e,"image/jpeg",1)}function Ae(e,t){const a=t.flatMap(s=>s.at),n=s=>`(${s.map(v).join(", ")})`,o=s=>{const l=Object.keys(ot).indexOf(s);return`(${(l%K+.5)/K}, ${1-(Math.floor(l/K)+.5)/K})`};let i=0;const r=t.flatMap(s=>{const l=i;return i+=s.at.length,Array.from({length:s.at.length-2},(c,u)=>[l,l+u+1,l+u+2]).flat()});return`			def Mesh "${e}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [${n([0,1,2].map(s=>Math.min(...a.map(l=>l[s]))))}, ${n([0,1,2].map(s=>Math.max(...a.map(l=>l[s]))))}]
				int[] faceVertexCounts = [${Array(r.length/3).fill(3).join(", ")}]
				int[] faceVertexIndices = [${r.join(", ")}]
				point3f[] points = [${a.map(n).join(", ")}]
				normal3f[] normals = [${t.flatMap(s=>s.at.map(()=>n(s.up))).join(", ")}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [${t.flatMap(s=>s.at.map(()=>o(s.paint))).join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/Tintas>
			}`}const G=(e,t,a="")=>`		def Xform "${e}"
		{
			double3 xformOp:translate = (${t.map(v).join(", ")})
			uniform token[] xformOpOrder = ["xformOp:translate"]
${a}
		}`,ze=(e,t,a="")=>`		def Xform "${e}"
		{
			double3 xformOp:translate = (0, 0, 0)
			float3 xformOp:rotateXYZ = (${t?180:0}, 0, 0)
			double3 xformOp:scale = ${t?"(0.01, 0.01, 0.01)":"(1, 1, 1)"}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:rotateXYZ", "xformOp:scale"]
${a}
		}`,Se=(e,t=0)=>Ae("Tinta",e.map(a=>({paint:a.ink,up:[0,1,0],at:a.at.map(([n,o])=>[n,t+Gt[a.ink],o])}))),se=9e-4;function rt(e,t,a,n){const o=[0,1,2].map(r=>v(Math.min(...a.map(s=>s[r])))),i=[0,1,2].map(r=>v(Math.max(...a.map(s=>s[r]))));return`			def Mesh "${e}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${o.join(", ")}), (${i.join(", ")})]
				int[] faceVertexCounts = [3, 3]
				int[] faceVertexIndices = [0, 1, 2, 0, 2, 3]
				point3f[] points = [${a.map(r=>`(${r.map(v).join(", ")})`).join(", ")}]
				normal3f[] normals = [(0, 1, 0), (0, 1, 0), (0, 1, 0), (0, 1, 0)] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [${n.map(r=>`(${r.map(v).join(", ")})`).join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${t}>
			}`}const ra=(e,t)=>rt("Mancha",`Sombra${t}`,[[e.x,se,e.z+e.d],[e.x+e.w,se,e.z+e.d],[e.x+e.w,se,e.z],[e.x,se,e.z]],[[0,0],[1,0],[1,1],[0,1]]);function sa(e){const t=Math.cos(e.turn),a=Math.sin(e.turn);return rt("Sello","Sello",[[-1,1],[1,1],[1,-1],[-1,-1]].map(([n,o])=>{const i=n*e.w/2,r=o*e.h/2;return[e.x+i*t+r*a,se+6e-4,e.z-i*a+r*t]}),[[0,0],[1,0],[1,1],[0,1]])}function ge(e,t){const a=Math.max(...e.planes.map(n=>n.z));return{...e,planes:e.planes.map(n=>({...n,z:a-(a-n.z)*t}))}}const ue=(e,t,a,n,o)=>[[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]].flatMap(([i,r,s])=>Array.from({length:13},(l,c)=>{const u=(s+c/12)*Math.PI/2;return[e+i*(a/2-o)+Math.cos(u)*o,t+r*(n/2-o)+Math.sin(u)*o]}));function We(e,t,a){for(const[n,o]of[[t,1],[a,-1]])e=e.flatMap((i,r)=>{const s=e[(r+1)%e.length],l=(i[0]-n)*o>=0,c=(s[0]-n)*o>=0,u=(n-i[0])/(s[0]-i[0]);return[...l?[i]:[],...l!==c?[[n,i[1]+(s[1]-i[1])*u]]:[]]});return e}function ia(e,t){const a=t*.13/2,n=t*.36/2,o=t*.04,i=t*(.085+e*.05);return["Claro","Gris","Tinta"].map((r,s)=>{const l=(s-1)*i,c=(1-s)*i*.12;return{paint:r,up:2.4+s*.3,at:[[l-a,c-n-o],[l+a,c-n+o],[l+a,c+n+o],[l-a,c+n-o]]}})}function la(e,t,a,n,o,i){const r=Math.max(e.width,e.height),s=Math.min(.05,Math.max(.024,r*.068)),l=s*.08,c=V.length,u=s+l*2,g=s*c+l*2,x=Math.PI/6,m=Math.cos(x),d=Math.sin(x),$=s*.025,h=u/2+$,w=Math.max(...e.planes.map(j=>j.z))+r*.09+u+(a&&a.half<r*.32?r*.1:0),y=j=>[(j-(c-1)/2)*s,h*d,w-h*m],f=(j,b,M,E=!1)=>({paint:j,up:[0,E?-m:m,E?-d:d],at:(E?[...b].reverse():b).map(([C,H])=>[C,H*d+M/1e3*m,-H*m+M/1e3*d])}),k=j=>{const b=-y(j)[0],M=j?-s/2:-g,E=j<c-1?s/2:g,C=We(ue(b,0,g+$*2,u+$*2,u/2+$),M,E);return Ae("G",[f("Canto",C,0),f("Canto",C,0,!0),f("Papel",We(ue(b,0,g,u,u/2),M,E),.3),...ia(j,s).map(H=>f(H.paint,H.at,H.up))])},A=ue(0,0,s,s,s/2),I=ue(0,0,s*.88,s*.88,s*.44),S=Ae("G",[f("Lavanda",I,1.5),...A.map((j,b)=>{const M=(b+1)%A.length;return f("Morado",[j,A[M],I[M],I[b]],1.8)})]),U=j=>Math.min(...ge(e,j).planes.map(b=>b.z)),R=[...V.map((j,b)=>G(`Mando${b}`,y(b),k(b))),G("Elegido",y(o),S),...V.flatMap((j,b)=>[G(`Sitio${b}`,y(b)),...a?[G(`Meta${b}_Fondo`,[0,0,U(j)])]:[],...ge(e,j).planes.map(M=>G(`Meta${b}_${M.layer}`,[0,e.height/2,M.z]))]),...n?[ze("SombraSi",!1),ze("SombraNo",!0)]:[]],W=`				def Preliminary_Trigger "Empezar"
				{
					token info:id = "SceneTransition"
					token type = "enter"
				}`,P=(j,b,M)=>`rel actions = [${M.join(", ")}]
					token info:id = "Group"
					bool loops = ${b?1:0}
					int performCount = ${b?0:1}
					token type = "${j}"`,T=(j,b,M,E,C)=>`					def Preliminary_Action "${j}"
					{
						rel affectedObjects = <${t}/${b}>
						double duration = ${E}
						token easeType = "${C}"
						token info:id = "Transform"
						token type = "absolute"
						rel xformTarget = <${t}/${M}>
					}`,B=i.map((j,b)=>`			def Preliminary_Behavior "Vida${b}"
			{
				rel triggers = [<${t}/Behaviors/Vida${b}/Empezar>]
				rel actions = <${t}/Behaviors/Vida${b}/Bucle>
				uniform bool exclusive = 0
${W}
				def Preliminary_Action "Bucle"
				{
					${P("serial",!0,[`<${t}/Behaviors/Vida${b}/Bucle/Animar>`])}
					def Preliminary_Action "Animar"
					{
						rel affectedObjects = <${t}/${j}>
						double start = 0
						double duration = ${N}
						double animationSpeed = 1
						bool reversed = 0
						bool reverses = 0
						token info:id = "StartAnimation"
						token multiplePerformOperation = "allow"
					}
				}
			}`),_=n?V.map((j,b)=>{const M=`${t}/Behaviors/Sombrear${b}`;return`			def Preliminary_Behavior "Sombrear${b}"
			{
				rel triggers = [<${M}/Toque>]
				rel actions = <${M}/Todas>
				uniform bool exclusive = 0
				def Preliminary_Trigger "Toque"
				{
					rel affectedObjects = <${t}/Mando${b}>
					token info:id = "TapGesture"
				}
				def Preliminary_Action "Todas"
				{
					${P("parallel",!1,V.map((E,C)=>`<${M}/Todas/Cambiar${C}>`))}
${V.map((E,C)=>T(`Cambiar${C}`,`Sombra${C}`,b===C?"SombraSi":"SombraNo",.01,"none")).join(`
`)}
				}
			}`}):[],L=V.map((j,b)=>{const M=`${t}/Behaviors/Separar${b}`,E=[...e.planes.map(C=>[`Mover${C.layer}`,`Capa${C.layer}`,`Meta${b}_${C.layer}`,.6]),...a?[["MoverFondo","MarcasFondo",`Meta${b}_Fondo`,.6]]:[],["Elegir","Elegido",`Sitio${b}`,.25]];return`			def Preliminary_Behavior "Separar${b}"
			{
				rel triggers = [<${M}/Toque>]
				rel actions = <${M}/Todas>
				uniform bool exclusive = 1
				def Preliminary_Trigger "Toque"
				{
					rel affectedObjects = <${t}/Mando${b}>
					token info:id = "TapGesture"
				}
				def Preliminary_Action "Todas"
				{
					${P("parallel",!1,E.map(C=>`<${M}/Todas/${C[0]}>`))}
${E.map(C=>T(...C,"inout")).join(`
`)}
				}
			}`});return`${R.join(`
`)}
		def Scope "Behaviors"
		{
${[...B,...L,..._].join(`
`)}
		}`}async function ca(e,t,a){const n=Math.max(t.width,t.height),o=e.some(f=>f.dirt.length),i=a.wiggle||o||a.motes.length>0,r=a.shadow?a.buttons?V.map(a.shadow):[a.shadow(1)]:[],s=a.marks?tt(t):null,l=a.buttons?ge(t,V[a.opensAt]):t,c=Math.min(...l.planes.map(f=>f.z)),u=t.planes.map(f=>f.z).sort((f,k)=>f-k),g=Math.min(.004,...u.slice(1).map((f,k)=>f-u[k]).filter(f=>f>0)),x=Math.max(2e-4,g*.25*V[0]),m=f=>Fe(f,t)+e[f.layer].dirt.map((k,A)=>`
		def Xform "Grunge${A}"
		{
			${me("double3","xformOp:scale",Qt(A,f.layer))}
			uniform token[] xformOpOrder = ["xformOp:scale"]
${Kt(f,t,A,x)}
		}`).join(""),d=a.buttons?"/Diorama/Scenes/Scene":"/Diorama",$=`${l.planes.map(f=>`	def Xform "Capa${f.layer}"
	{
		double3 xformOp:translate = (0, ${v(t.height/2)}, ${v(f.z)})
		uniform token[] xformOpOrder = ["xformOp:translate"]
		${a.wiggle||o?`def Xform "Wiggle"
		{
			${a.wiggle?me("double3","xformOp:translate",ea(a.layerIndex(f.layer),n)):"double3 xformOp:translate = (0, 0, 0)"}
			uniform token[] xformOpOrder = ["xformOp:translate"]
			${m(f)}
		}`:Fe(f,t)}
${s?Se(s.tick,-t.height/2):""}
	}`).join(`
`)}
${a.motes.length?G("Motas",[0,0,0],a.motes.map(na).join(`
`)):""}
${r.map((f,k)=>ze(`Sombra${k}`,a.buttons&&k!==a.opensAt,ra(f,k))).join(`
`)}
${s?G("MarcasFrente",[0,0,0],Se(s.front)+(a.stamp?`
`+sa(s.stamp):""))+`
`+G("MarcasFondo",[0,0,c],Se(s.back)):""}
${a.buttons?la(t,d,s,r.length>0,a.opensAt,[...a.wiggle||o?t.planes.map(f=>`Capa${f.layer}/Wiggle`):[],...a.motes.length?["Motas"]:[]]):""}`,h=`#usda 1.0
(
	customLayerData = {
		string creator = "Diorame"
	}
	defaultPrim = "Diorama"
	metersPerUnit = 1
	upAxis = "Y"${i?`
	startTimeCode = 0
	endTimeCode = ${N*J}
	timeCodesPerSecond = ${J}
	framesPerSecond = ${J}`:""}
)

def Xform "Diorama" (
	kind = "component"
)
{
	def Scope "Materiales"
	{${t.planes.map(f=>oe(`M${f.layer}`,`color${f.layer}.jpg`,e[f.layer].alpha?`alfa${f.layer}.png`:null)).join("")}${[...new Set(a.motes.map(f=>f.grey))].map(f=>ta(nt(f),Array(3).fill(v(aa(f))).join(", "))).join("")}${t.planes.flatMap(f=>e[f.layer].dirt.map((k,A)=>oe(`Grunge${f.layer}_${A}`,null,`grunge${f.layer}_${A}.jpg`))).join("")}${r.map((f,k)=>oe(`Sombra${k}`,null,`sombra${k}.png`)).join("")}${s&&a.stamp?oe("Sello","sello.jpg","sello.png"):""}${s||a.buttons?oe("Tintas","tintas.jpg",null):""}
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
${$}
		}
	}`:$}
}
`,w=async f=>new Uint8Array(await f.arrayBuffer()),y=[["diorama.usda",new TextEncoder().encode(h)]];for(const f of t.planes){y.push([`texturas/color${f.layer}.jpg`,await w(e[f.layer].color)]);const k=e[f.layer].alpha;k&&y.push([`texturas/alfa${f.layer}.png`,await w(k)]);for(const[A,I]of e[f.layer].dirt.entries())y.push([`texturas/grunge${f.layer}_${A}.jpg`,await w(I)])}for(const[f,k]of r.entries()){const A=Ze(k.canvas);D(k.canvas),y.push([`texturas/sombra${f}.png`,await w(await ce(A,"image/png"))]),D(A)}return(s||a.buttons)&&y.push(["texturas/tintas.jpg",await w(await oa())]),s&&a.stamp&&y.push(["texturas/sello.jpg",await w(a.stamp.color)],["texturas/sello.png",await w(a.stamp.alpha)]),Zt(y)}const ua=.45,Ne=.5,da=20;let de=null;async function fa(e,t,a){if(de?.project===e&&(de.grunge||!t))return de;const n=await kt(e,a),o=t?await Vt(qe(e).grunge):null;try{const i=[];for(const r of n.layers){if(!a())throw new Error("superseded");i.push(await Ke(r,n.box,o))}return de={project:e,grunge:t,scene:Bt(n),files:i}}finally{Xe(n.layers),o&&D(o.picture)}}async function ha(e,t,a){const{scene:n,files:o}=await fa(e,t.grunge,a),{motes:i}=qe(e),r=t.marks&&n.layers.length>1,s=t.marks?await Lt():null,l=_t(n,ua,r?Ne:Ne*V[t.spread]);return ca(t.grunge?o:o.map(c=>({...c,dirt:[]})),l,{wiggle:t.wiggle,layerIndex:c=>n.layers[c].index,motes:t.particles?zt(l,i,Et(i)):[],buttons:r,opensAt:t.spread,marks:t.marks,stamp:s?await Wt(s):null,shadow:t.shadow?c=>Ft(n,ge(l,c),512,Rt(da)):null})}let Y=null;async function pa(e,t,a){const n=JSON.stringify(t);if(!Y||Y.project!==e||Y.choice!==n){const i=await ha(e,t,a);if(!a())throw new Error("superseded");Y&&URL.revokeObjectURL(Y.url),Y={project:e,choice:n,url:URL.createObjectURL(i)}}const{url:o}=Y;return()=>{const i=document.createElement("a");i.rel="ar",i.href=o,i.download="diorama.usdz",i.append(document.createElement("img")),i.style.display="none",document.body.append(i),i.click(),window.setTimeout(()=>i.remove(),1e3)}}const ma=[{key:"grunge",icon:"fx-grunge",label:"fx.texture.grunge.label"},{key:"particles",icon:"fx-particles",label:"fx.atmosphere.particles.label"},{key:"wiggle",icon:"fx-wiggle",label:"fx.atmosphere.stopMotion.label"},{key:"shadow",icon:"table-shadow",label:"viewer.table.fx.shadow"},{key:"marks",icon:"format-frame",label:"viewer.table.fx.marks"}];function st({control:e=!1,pick:t,onPick:a,on:n,off:o}){const{t:i}=xe();return p.jsx(p.Fragment,{children:ma.map(r=>p.jsxs("button",{type:"button","aria-pressed":t[r.key],onClick:()=>a({...t,[r.key]:!t[r.key]}),style:t[r.key]?n:o,children:[p.jsx(X,{name:r.icon,size:18}),i(e&&r.key==="marks"?"viewer.table.fx.marksApple":r.label)]},r.key))})}const ga={look:"viewer.table.hint.look",help:"viewer.table.hint.help",tap:"viewer.table.hint.tap",plain:"viewer.table.hint.plain",on:"viewer.table.hint.on",adrift:"viewer.table.hint.adrift"},xa=7e3,wa=O.forwardRef(function({layered:t,shown:a,hint:n,bare:o,pick:i,measures:r,onPick:s,onSize:l,onSpread:c,onDrop:u,onAgain:g,onExit:x},m){const{t:d,language:$}=xe(),[h,w]=O.useState(!1),[y,f]=O.useState(!1),[k,A]=O.useState(!1),I=O.useRef(null),S=He(I),U=O.useRef(0);O.useEffect(()=>{a&&n==="on"&&(U.current||=window.setTimeout(()=>A(!0),xa))},[a,n]),O.useEffect(()=>{if(a)return A(!1),w(!1),f(!1),()=>{window.clearTimeout(U.current),U.current=0}},[a]);const R=n==="on"||n==="adrift",W=n==="tap"||n==="plain",P=p.jsx("span",{role:"status",style:{font:`500 14px/1.4 ${ft.manrope}`,color:Ve.white,textShadow:"0 1px 6px rgba(0,0,0,0.8)",textAlign:"center",maxWidth:340},children:d(ga[n])}),T=_=>_<1?`${Math.round(_*100)} cm`:`${_.toLocaleString($,{minimumFractionDigits:1,maximumFractionDigits:1})} m`,B=(_,L,j,b,M,E,C,H)=>p.jsxs("label",{style:{...$e,flex:1,minWidth:0,cursor:"default"},children:[p.jsx("span",{"aria-hidden":!0,children:L}),p.jsx(bt,{label:_,said:C,min:b,max:M,step:E,value:j,onChange:H}),p.jsx("span",{style:{minWidth:52,textAlign:"right",fontVariantNumeric:"tabular-nums"},children:C})]});return p.jsxs("div",{ref:m,"data-table-overlay":"",style:{position:"fixed",inset:0,zIndex:3,display:a?"block":"none",touchAction:"none",userSelect:"none",WebkitUserSelect:"none"},children:[p.jsx("div",{ref:I,style:{position:"absolute",inset:0,pointerEvents:"none"}}),!o&&p.jsxs(p.Fragment,{children:[p.jsxs("div",{style:{position:"absolute",top:"max(12px, env(safe-area-inset-top))",left:12,right:12,display:"flex",justifyContent:"space-between",pointerEvents:"none"},children:[p.jsx(Le,{onClick:x,style:{pointerEvents:"auto"}}),p.jsx("button",{type:"button","aria-expanded":h,"aria-label":d("viewer.fx"),title:d("viewer.fx"),onClick:()=>w(_=>!_),style:{...Ee,pointerEvents:"auto"},children:p.jsx(X,{name:"sparkles",size:20})})]}),p.jsxs("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",flexDirection:"column",alignItems:"center",gap:10,pointerEvents:"none"},children:[!(k&&n==="on")&&!(S&&h)&&P,R&&p.jsxs("div",{style:{width:"100%",maxWidth:420,display:"grid",gap:10,pointerEvents:"auto"},children:[y&&t&&p.jsx("div",{style:{display:"flex"},children:B(d("viewer.table.spread"),d("viewer.table.spread.brief"),Math.min(2,r.spread),0,2,.01,T(r.spread*r.size),c)}),p.jsxs("div",{style:{display:"flex",gap:8},children:[B(d("viewer.table.size"),d("viewer.table.size"),Math.min(2,r.size),.1,2,.01,T(r.size),l),t&&p.jsx("button",{type:"button","aria-expanded":y,"aria-label":d("viewer.table.spread"),title:d("viewer.table.spread"),onClick:()=>f(_=>!_),style:y?{...q,width:44,padding:0}:Ee,children:p.jsx(X,{name:"layers",size:20})})]})]}),W&&p.jsxs("button",{type:"button",onClick:u,style:{...q,pointerEvents:"auto"},children:[p.jsx(X,{name:"table",size:18}),d("viewer.table.drop")]}),R&&p.jsxs("button",{type:"button",onClick:g,style:{...$e,pointerEvents:"auto"},children:[p.jsx(X,{name:"target",size:18}),d("viewer.table.again")]})]}),h&&p.jsx("div",{style:{position:"absolute",top:"calc(max(12px, env(safe-area-inset-top)) + 52px)",right:12,display:"grid",gridTemplateColumns:S?"1fr 1fr":"1fr",gap:8},children:p.jsx(st,{pick:i,onPick:s,on:{...q,justifyContent:"flex-start"},off:{...$e,justifyContent:"flex-start"}})})]}),o&&n==="adrift"&&p.jsx("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",justifyContent:"center"},children:P})]})});function ya({browser:e,link:t}){const{t:a}=xe(),[n,o]=O.useState(null),i=async()=>{o(await ht({url:t,text:""},!1)==="copied"?"copied":"failed")};return p.jsxs(p.Fragment,{children:[p.jsx("span",{children:a(e==="safari"?"viewer.table.elsewhere.safari":"viewer.table.elsewhere.chrome")}),e==="safari"&&p.jsx("a",{href:`x-safari-${t}`,style:{...q,textDecoration:"none"},children:a("viewer.table.elsewhere.go")}),p.jsxs("button",{type:"button",onClick:()=>void i(),style:e==="safari"?je:q,children:[p.jsx(X,{name:n==="copied"?"check":"duplicate",size:18}),p.jsx("span",{"aria-live":"polite",children:a(n==="copied"?"viewer.send.copied":"viewer.send.copy")})]}),n==="failed"&&p.jsx("p",{role:"alert",style:ke,children:a("viewer.table.elsewhere.copyFailed")}),p.jsx("p",{style:ke,children:a(e==="safari"?"viewer.table.elsewhere.safariFoot":"viewer.table.elsewhere.foot")})]})}const ba={empty:"viewer.table.empty",failed:"viewer.table.failed",camera:"viewer.table.camera",unavailable:"viewer.send.unavailable",unsupported:"viewer.table.unsupported"},$a={apple:!0,android:!1};function va({project:e,layered:t,pick:a,onPick:n,way:o,arrived:i,elsewhere:r,measures:s,onClose:l}){const{t:c}=xe(),[u,g]=O.useState(o?"making":"unsupported"),[x,m]=O.useState(0),[d,$]=O.useState(i||o!==null&&$a[o]),h=O.useRef(a);h.current=a;const[w,y]=O.useState(!1),[f,k]=O.useState("look"),[A,I]=O.useState(!1),[S,U]=O.useState({size:0,spread:0}),R=O.useCallback(()=>{const z=T.current;if(!z)return;const Q=z.sizeNow(),ee=z.spreadNow();U({size:Q,spread:ee}),s.current={size:Q,depth:ee,spread:h.current.spread}},[s]),W=O.useRef(null),P=O.useRef(null),T=O.useRef(null),B=O.useRef(!1),_=O.useRef(l);_.current=l;const L=O.useCallback(async()=>{if(!(!P.current||B.current)){B.current=!0;try{await P.current(),ne.tableOpened(o)}catch(z){console.warn("[table] camera",z),g("camera"),ne.tableFailed("camera")}finally{B.current=!1}}},[o]);O.useEffect(()=>{if(!o){ne.tableFailed("unsupported");return}let z=!1,Q=()=>{};const ee=()=>!z;return(async()=>{if(o==="apple"){const F=await pa(e,h.current,ee);P.current=async()=>{F(),_.current()};return}const{prepareArTable:te}=await pt(async()=>{const{prepareArTable:F}=await import("./arTable-D6zkmix2.js");return{prepareArTable:F}},__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12])).catch(()=>{throw new Error("unavailable")}),ae=await te(e,ee);Q=ae.free,P.current=async()=>{I(!1),T.current=await ae.open(W.current,h.current,{onHint:k,onResized:R,onTapped:()=>I(ye=>!ye),onEnd:ye=>{T.current=null,ye&&ne.tablePlaced(),z||_.current()}});const F=s.current;F.size!==void 0&&T.current.size(F.size),F.depth!==void 0&&F.spread===h.current.spread&&T.current.spread(F.depth),R(),g("open")}})().then(()=>{z||(g("ready"),!d&&navigator.userActivation?.isActive?L():$(!0))}).catch(te=>{if(z)return;const ae=te instanceof Error?te.message:"",F=ae===Oe?"empty":ae==="unavailable"?"unavailable":"failed";console.warn("[table]",te),g(F),ne.tableFailed(F==="failed"?"making":F)}),()=>{z=!0,T.current?.end(),P.current=null,Q()}},[x,o==="apple"?JSON.stringify(a):""]);const j=O.useRef(null),b=He(j);O.useEffect(()=>{j.current?.focus()},[]);const M=u==="making"||u==="ready"||u==="open"?null:ba[u],E=z=>{n(z),T.current?.setPick(z),o==="apple"&&g("making")},C=o==="apple"&&t,H=M?r&&u==="unsupported"?"viewer.table.elsewhere":M:i?"viewer.table.arrived":d?"viewer.table.before":"viewer.table.making",it=o!=="apple"?"viewer.table.where":C&&a.marks?"viewer.table.whereControl":"viewer.table.whereApple",we=b&&w&&d&&!M,Ie=!M&&p.jsx("span",{style:ke,children:c("viewer.table.private")}),Te={display:"flex",flexDirection:"column",gap:12,minWidth:0};return p.jsxs(p.Fragment,{children:[u!=="open"&&p.jsx("div",{ref:j,tabIndex:-1,role:"dialog","aria-modal":"true","aria-label":c("viewer.table.button"),style:{...mt,zIndex:2,outline:"none",background:Ve.viewer.backdrop},children:p.jsxs("div",{style:we?{...Pe,display:"grid",gridTemplateColumns:"1fr 1fr",gap:24,maxWidth:700}:Pe,children:[p.jsxs("div",{style:Te,children:[p.jsxs("div",{style:{display:"flex",alignItems:"center",gap:8},children:[p.jsx("strong",{role:M?"alert":"status",style:{flex:1,fontSize:M&&!r?14:17},children:c(H)}),!i&&p.jsx(Le,{onClick:l})]}),!M&&d&&p.jsx("span",{children:c(it)}),!M&&d&&p.jsxs("button",{type:"button",disabled:u!=="ready",onClick:()=>void L(),style:{...q,opacity:u==="ready"?1:.55},children:[p.jsx(X,{name:"table",size:18}),p.jsx("span",{role:"status",children:c(u==="ready"?"viewer.table.button":"viewer.table.making")})]}),u==="unsupported"&&r&&p.jsx(ya,{...r}),u==="camera"&&p.jsx("button",{type:"button",onClick:()=>void L(),style:q,children:c("viewer.receive.retry")}),u==="failed"&&p.jsx("button",{type:"button",onClick:()=>{g("making"),m(z=>z+1)},style:q,children:c("viewer.receive.retry")}),u==="unavailable"&&p.jsx(gt,{}),p.jsxs("div",{style:{display:"flex",gap:8},children:[!M&&d&&p.jsxs("button",{type:"button","aria-expanded":w,onClick:()=>y(z=>!z),style:{...je,flex:1},children:[c("viewer.table.settings"),p.jsx(X,{name:w?"chevron-up":"chevron-down",size:16})]}),i&&p.jsx("button",{type:"button",onClick:l,style:{...je,flex:1},children:c("viewer.table.justLook")})]}),(we||!w)&&Ie]}),!M&&d&&w&&p.jsxs("div",{style:Te,children:[p.jsx("div",{role:"group","aria-label":c("viewer.fx"),style:{display:"flex",flexWrap:"wrap",gap:8},children:p.jsx(st,{control:C,pick:a,onPick:E,on:wt,off:xt})}),t&&p.jsx($t,{spread:a.spread,onPick:z=>E({...a,spread:z})}),!we&&Ie]})]})}),o==="android"&&p.jsx(wa,{ref:W,layered:t,shown:u==="open",hint:f,bare:A,pick:a,measures:S,onPick:E,onSize:z=>{T.current?.size(z),R()},onSpread:z=>{T.current?.spread(z),R()},onDrop:()=>T.current?.drop(),onAgain:()=>T.current?.again(),onExit:()=>T.current?.end()})]})}const Ta=Object.freeze(Object.defineProperty({__proto__:null,default:va},Symbol.toStringTag,{value:"Module"}));export{he as G,Ht as I,N as L,Gt as R,Ne as T,fe as W,Ia as a,ua as b,Rt as c,D as d,tt as e,zt as f,At as g,Et as h,da as i,kt as j,qe as k,_t as l,It as m,Vt as n,Lt as o,Ta as p,Xe as r,Ft as s,Ct as w};
