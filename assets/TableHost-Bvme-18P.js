const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/arTable-Ce-bYSZk.js","assets/three-DzOb8X1e.js","assets/index-Ct6fVxYt.js","assets/react-Dp8UUQdH.js","assets/index-Du1V2Hqd.css","assets/sendLazy-6qYHHJhq.js","assets/DioramaViewer-WuCJQOfg.js","assets/diorRender-CP8a6CBh.js","assets/viewerEngine-BxBWN7Dm.js","assets/wakeKeeper-C17av2dt.js","assets/sendInWindow-DOzheHH7.js"])))=>i.map(i=>d[i]);
import{G as lt,P as ct,Q as ut,S as L,u as xe,I as X,T as Le,a as dt,bg as ft,o as ne,_ as ht}from"./index-Ct6fVxYt.js";import{j as p,r as O}from"./react-Dp8UUQdH.js";import{d as Ve,e as Ee,S as q,C as be,R as je,i as ke,b as pt,h as Pe,j as mt,U as gt,k as xt}from"./sendLazy-6qYHHJhq.js";import{p as wt,u as He,V as yt,S as bt}from"./DioramaViewer-WuCJQOfg.js";import{stateOf as Ge,byZ as $t}from"./diorRender-CP8a6CBh.js";import{d as vt,l as $e,e as Mt}from"./viewerEngine-BxBWN7Dm.js";const Oe="nothing to stand",_e=2048,St=16e6;async function jt(e,t=()=>!0,a=St){const n={...Ge(e),isOnionSkinEnabled:!1,isAnimationMode:!1};await lt(n.images);const o=$t(n.shapes),i=[...o.keys()].sort((h,w)=>w-h),r=wt(n,o,i);if(!r.length)throw new Error(Oe);const s=Math.sqrt(a/r.reduce((h,w)=>h+w.w*w.h,0)),l=Math.max(...r.map(h=>h.w*h.h)),c=h=>Math.min(s*Math.min(3,(l/(h.w*h.h))**.25),_e/h.w,_e/h.h),u=r.reduce((h,w)=>h+w.w*w.h*c(w)**2,0),x=Math.min(1,Math.sqrt(a/u)),g=[];for(const h of r){const w=c(h)*x,y=Math.max(1,Math.round(h.w*w)),f=Math.max(1,Math.round(h.h*w)),j=vt({state:n,shapesByZ:o,sortedZs:i},h.z,i.map($e).filter(C=>C!==$e(h.z)),h,y,f);if(g.push({index:$e(h.z),canvas:j,x:h.x,y:h.y,w:h.w,h:h.h}),await new Promise(C=>setTimeout(C,0)),!t())throw Xe(g),new Error("superseded")}if(kt(g),!g.length)throw new Error(Oe);const m=Math.min(...g.map(h=>h.x)),d=Math.min(...g.map(h=>h.y)),$={x:m,y:d,w:Math.max(...g.map(h=>h.x+h.w))-m,h:Math.max(...g.map(h=>h.y+h.h))-d};return{layers:g,box:$}}function Xe(e){for(const t of e)D(t.canvas)}const D=e=>{e.width=e.height=0};function kt(e){for(let t=e.length-1;t>=0;t--){const a=e[t],n=a.canvas.width,o=a.canvas.height,i=a.canvas.getContext("2d").getImageData(0,0,n,o).data;let r=n,s=o,l=-1,c=-1;for(let m=0;m<o;m++)for(let d=0;d<n;d++)i[(m*n+d)*4+3]>12&&(d<r&&(r=d),d>l&&(l=d),m<s&&(s=m),c=m);if(l<0){D(a.canvas),e.splice(t,1);continue}r=Math.max(0,r-2),s=Math.max(0,s-2),l=Math.min(n,l+3),c=Math.min(o,c+3);const u=document.createElement("canvas");u.width=l-r,u.height=c-s,u.getContext("2d").drawImage(a.canvas,-r,-s),D(a.canvas),a.canvas=u;const x=a.w/n,g=a.h/o;a.x+=r*x,a.y+=s*g,a.w=u.width*x,a.h=u.height*g}}function qe(e){const t=Ge(e),a=Mt(t,{grunge:!0,particles:!0,wiggle:!0,vignette:!1});return{grunge:(a.grunge??.5)>=.8?.65:.35,motes:a.particles}}const N=12,fe=4,he=.4,ve={x:0,y:0};function Ot(e,t){return ut(`layer-${e}`,t%(N*fe),.5,1,!1,1,ve,!0),{x:ve.x/800,y:ve.y/800}}function Ct(e,t,a,n){const o=x=>{const g=Math.sin((n+a*7)*123.456+x)*1e4;return g-Math.floor(g)},i=Math.hypot(e.w,e.h),r=i*1.3/Math.min(t.width,t.height),s=o(1)*Math.PI*2,l=i*.13,c=r*(o(4)>.5?1:-1),u=r*(o(5)>.5?1:-1);return[Math.cos(s)*c,Math.sin(s)*c,-Math.sin(s)*u,Math.cos(s)*u,e.x+e.w/2+(o(2)-.5)*2*l,e.y+e.h/2+(o(3)-.5)*2*l]}const ie=1/14;function At(e,t,a){const n=Math.max(e.width,e.height),o=n/1400,i=e.width+n*.25,r=e.height+n*.12,s=e.depth+n*.35;return ct(a).map((l,c)=>{const u=l.rotation,x=Math.cos(u),g=Math.sin(u),m=t.type==="circle"?Array.from({length:14},(d,$)=>[Math.cos($*Math.PI/7),Math.sin($*Math.PI/7)]):t.type==="square"?[[-1,-1],[1,-1],[1,1],[-1,1]]:l.strokeShape.map(d=>[d.x,d.y]);return{x:l.x/3e3*i,y:r/2+l.y/2e3*r,z:(l.z/2500+.5)*s,dx:l.vx*n*.5,dy:l.vy*n*.5+n*.03,r:l.r*t.size*o,grey:(l.shade<.5?Math.floor(l.shade*4)*30:195+Math.floor((l.shade-.5)*4)*40)/255,phase:c*.618034%1,outline:m.map(([d,$])=>[d*x-$*g,d*g+$*x])}})}function zt(e,t){const a=(t/N+e.phase)%1;return{x:e.x+e.dx*(a-.5),y:Math.max(e.r,e.y+e.dy*(a-.5)),size:Math.max(1e-4,Math.min(1,a/ie,(1-a)/ie))}}function It(e){return[0,...[-e.phase+ie,1-e.phase-ie,1-e.phase-1e-4,1-e.phase,1-e.phase+ie].map(a=>a*N).filter(a=>a>0&&a<N),N]}const Tt=e=>Math.round(40+70*e.intensity),De=new WeakMap;function Et(e){let t=De.get(e);if(t!==void 0)return t;t=0;const a=e.box.x+e.box.w/2,n=e.box.y+e.box.h*.75;for(const o of e.layers){if(o.y+o.h<n)continue;const i=document.createElement("canvas"),r=i.width=96,s=i.height=96,l=i.getContext("2d",{willReadFrequently:!0});l.drawImage(o.canvas,0,0,r,s);const c=l.getImageData(0,0,r,s).data;for(let u=0;u<r*s;u++)c[u*4+3]>60&&o.y+(Math.floor(u/r)+.5)/s*o.h>n&&(t=Math.max(t,Math.abs(o.x+(u%r+.5)/r*o.w-a)))}return De.set(e,t),t}function Pt(e,t,a){const n=t/Math.max(e.box.w,e.box.h),o=e.layers.map(c=>c.index),i=Math.min(...o),r=Math.max(...o)-i,s=r?a*t:0;return{planes:e.layers.map((c,u)=>({layer:u,cx:(c.x+c.w/2-e.box.x-e.box.w/2)*n,cy:(e.box.y+e.box.h-c.y-c.h/2)*n,z:r?((c.index-i)/r-.5)*s:0,w:c.w*n,h:c.h*n})),width:e.box.w*n,height:e.box.h*n,depth:s,foot:Et(e)*n}}const Re=.45,_t=.73,Dt=e=>({x:Math.sin(e*Math.PI/180)*Re,z:-Math.cos(e*Math.PI/180)*Re}),Rt=[{from:-1,full:0,to:.07,blur:.011,weight:1},{from:0,full:.07,to:.4,blur:.03,weight:.72},{from:.07,full:.4,to:1.5,blur:.065,weight:.5}],pe=(e,t)=>{const a=document.createElement("canvas");return a.width=Math.max(1,Math.round(e)),a.height=Math.max(1,Math.round(t)),a},Ue=new WeakMap;function Ye(e){let t=Ue.get(e);if(!t){const a=Math.min(1,384/Math.max(e.width,e.height));t=pe(e.width*a,e.height*a);const n=t.getContext("2d");n.imageSmoothingQuality="high",n.drawImage(e,0,0,t.width,t.height),n.globalCompositeOperation="source-in",n.fillRect(0,0,t.width,t.height),Ue.set(e,t)}return t}const Ut=e=>({...e,layers:e.layers.map(t=>({...t,canvas:Ye(t.canvas)}))});function Bt(e,t,a,n){const o=Math.max(t.width,t.height),i=o*.2,r=t.planes.map(y=>y.z),s=-t.width/2+Math.min(0,n.x)*t.height-i,l=t.width+Math.abs(n.x)*t.height+i*2,c=Math.min(...r)+Math.min(0,n.z)*t.height-i,u=Math.max(...r)+Math.max(0,n.z)*t.height+i-c,x=a/Math.max(l,u),g=Math.round(l*x),m=Math.round(u*x),d=new Float32Array(g*m).fill(1);for(const y of Rt){const f=Math.max(1,Math.round(y.blur*o*x)),j=pe(g,m).getContext("2d",{willReadFrequently:!0});for(const k of t.planes){const U=Ye(e.layers[k.layer].canvas),R=pe(U.width,U.height),W=R.getContext("2d"),P=k.cy+k.h/2,I=S=>(P-S*o)/k.h*U.height;if((P-k.h)/o>y.to||P/o<y.from){D(R);continue}W.drawImage(U,0,0),W.globalCompositeOperation="destination-in";const B=W.createLinearGradient(0,I(y.to),0,I(y.from)),_=(y.to-y.full)/(y.to-y.from);B.addColorStop(0,"rgba(0,0,0,0)"),B.addColorStop(_,"#000"),B.addColorStop(1,y.from<0?"#000":"rgba(0,0,0,0)"),W.fillStyle=B,W.fillRect(0,0,R.width,R.height);const V=k.h/U.height*x;j.setTransform(k.w/U.width*x,0,-n.x*V,-n.z*V,(k.cx-k.w/2+n.x*P-s)*x,(k.z+n.z*P-c)*x),j.drawImage(R,0,0),D(R)}const C=j.getImageData(0,0,g,m).data;D(j.canvas);let E=new Float32Array(g*m);for(let k=0;k<E.length;k++)E[k]=C[k*4+3]/255;for(let k=0;k<3;k++)E=Be(Be(E,g,m,f),m,g,f);for(let k=0;k<E.length;k++)d[k]*=1-E[k]*y.weight*_t}const $=pe(g,m),h=$.getContext("2d"),w=h.createImageData(g,m);for(let y=0;y<d.length;y++)w.data[y*4+3]=(1-d[y])*255;return h.putImageData(w,0,0),{canvas:$,x:s,z:c,w:l,d:u}}function Be(e,t,a,n){const o=new Float32Array(t*a),i=2*n+1;for(let r=0;r<a;r++){let s=0;const l=r*t;for(let c=0;c<=n&&c<t;c++)s+=e[l+c];for(let c=0;c<t;c++)o[c*a+r]=s/i,c+n+1<t&&(s+=e[l+c+n+1]),c-n>=0&&(s-=e[l+c-n])}return o}const re=3,Z=(e,t)=>{const a=document.createElement("canvas");return a.width=Math.max(1,e),a.height=Math.max(1,t),a},ce=(e,t,a)=>new Promise((n,o)=>e.toBlob(i=>i?n(i):o(new Error("no memory for a texture")),t,a));function Ze(e){const t=Z(e.width,e.height),a=e.getContext("2d").getImageData(0,0,t.width,t.height),n=a.data;for(let o=0;o<n.length;o+=4)n[o]=n[o+1]=n[o+2]=n[o+3],n[o+3]=255;return t.getContext("2d").putImageData(a,0,0),t}async function Ke(e,t,a){const n=e.canvas,o=n.width,i=n.height,r=Z(o,i),s=r.getContext("2d");s.drawImage(n,0,0),s.globalCompositeOperation="destination-over";for(let m=0;m<5;m++)s.drawImage(m?r:n,0,0);let l=n;for(let m=2;m<=256&&Math.min(o,i)/m>=1;m*=2){const d=Z(Math.round(o/m),Math.round(i/m)),$=d.getContext("2d");$.imageSmoothingQuality="high",$.drawImage(l,0,0,d.width,d.height);for(let h=0;h<3;h++){const w=Z(d.width,d.height);w.getContext("2d").drawImage(d,0,0),$.drawImage(w,0,0),D(w)}s.drawImage(d,0,0,o,i),l!==n&&D(l),l=d}l!==n&&D(l),s.fillStyle="#404040",s.fillRect(0,0,o,i);const c=Ze(n),u=c.getContext("2d").getImageData(0,0,o,i).data;let x=!0;for(let m=0;x&&m<u.length;m+=4)x=u[m]>=250;const g={color:await ce(r,"image/jpeg",.93),alpha:x?null:await ce(c,"image/png"),dirt:a?await Wt(e,t,r,c,a):[]};return D(r),D(c),g}async function Ft(e){const t=Z(e.naturalWidth,e.naturalHeight);t.getContext("2d").drawImage(e,0,0);const a=await Ke({index:0,canvas:t,x:0,y:0,w:1,h:1},{x:0,y:0,w:1,h:1},null);return D(t),{color:a.color,alpha:a.alpha}}async function Wt(e,t,a,n,o){const i=Math.max(1,a.width>>1),r=Math.max(1,a.height>>1),s=d=>{const $=Z(i,r).getContext("2d",{willReadFrequently:!0});d($);const{data:h}=$.getImageData(0,0,i,r);return D($.canvas),h},l=s(d=>d.drawImage(a,0,0,i,r)),c=s(d=>d.drawImage(n,0,0,i,r)),u=new Float32Array(i*r);for(let d=0;d<u.length;d++){const $=(l[d*4]+l[d*4+1]+l[d*4+2])/765;u[d]=c[d*4]*o.level*($<.5?1:(1-$)/$)}const x=i/e.w,g=r/e.h,m=[];for(let d=0;d<re;d++){const $=s(f=>{f.setTransform(x,0,0,g,-e.x*x,-e.y*g),f.transform(...Ct(t,o.picture,e.index,d)),f.drawImage(o.picture,-o.picture.width/2,-o.picture.height/2)}),h=Z(i,r),w=h.getContext("2d"),y=w.createImageData(i,r);for(let f=0;f<u.length;f++)y.data[f*4]=y.data[f*4+1]=y.data[f*4+2]=u[f]*Math.max(0,1-$[f*4]/127.5),y.data[f*4+3]=255;w.putImageData(y,0,0),m.push(await ce(h,"image/jpeg",.85)),D(h)}return m}function Qe(e){return new Promise(t=>{const a=new Image;a.onload=()=>t(a),a.onerror=()=>t(null),window.setTimeout(()=>t(null),8e3),a.src=e})}async function Nt(e){const t=await Qe("/viewer/grunge.webp");if(!t)return null;const a=document.createElement("canvas");return a.width=2048,a.height=Math.round(t.naturalHeight*2048/t.naturalWidth),a.getContext("2d").drawImage(t,0,0,a.width,a.height),{picture:a,level:e}}const Lt=()=>Qe("/viewer/table-stamp.webp"),Vt={Rosa:[230,111,177],Azul:[66,97,161],Acento:[154,15,248]},Ht={Rosa:2e-4,Azul:4e-4,Acento:6e-4},le=(e,t,a,n,o)=>({ink:e,at:[[t-n/2,a+o/2],[t+n/2,a+o/2],[t+n/2,a-o/2],[t-n/2,a-o/2]]}),Je=(e,t,a,n)=>({ink:e,at:Array.from({length:20},(o,i)=>[t+Math.cos(i*Math.PI/10)*n,a-Math.sin(i*Math.PI/10)*n])}),Gt=(e,t,a,n,o)=>Array.from({length:28},(i,r)=>{const s=(l,c)=>[t+Math.cos(l*Math.PI/14)*c,a-Math.sin(l*Math.PI/14)*c];return{ink:e,at:[s(r,n-o/2),s(r,n+o/2),s(r+1,n+o/2),s(r+1,n-o/2)]}}),Ce=(e,t)=>[...e.map(a=>({ink:"Rosa",at:a.at.map(([n,o])=>[n+t,o+t*.7])})),...e];function et(e,t,a,n){return[...Ce([...Gt("Azul",e,t,a,n),le("Azul",e,t,a*3.4,n),le("Azul",e,t,n,a*3.4)],n*.9),Je("Acento",e,t,a*.34)]}function tt(e){const t=Math.max(e.width,e.height),a=t*.02,n=t*.004,o=t*.05,i=t*.018,r=Math.min(e.width/2,Math.max(e.foot,t*.25))+a,s=Math.max(...e.planes.map(u=>u.z))+a,l=(u,x,g)=>[le("Azul",u*(r+i+o/2),x,o,n),le("Azul",u*r,x+g*(i+o/2),n,o)],c=t*.126;return{front:[...Ce([...l(-1,s,1),...l(1,s,1)],n*.9),...et(r-t*.045,s+t*.045,t*.014,n*.8)],back:Ce([...l(-1,-a,-1),...l(1,-a,-1)],n*.9),tick:[-1,1].map(u=>le("Azul",u*(r+i+o*.2),0,o*.4,n*.7)),stamp:{x:-r+t*.02+c/2,z:s+t*.055,w:c,h:c*.638,turn:.035},half:r,margin:a}}function Aa(e){const t=tt(e),a=Math.min(...e.planes.map(s=>s.z)),n=Math.max(...e.planes.map(s=>s.z)),o=Math.max(e.width,e.height)*.0045,i=[];for(let s=-Math.floor(t.half/.05)*.05;s<=t.half;s+=.05)for(let l=-Math.floor((t.margin-a)/.05)*.05;l<=n+t.margin;l+=.05)Math.hypot(s,l)>.03&&i.push(Je("Azul",s,l,o*.6));const r=s=>({...s,at:s.at.map(([l,c])=>[l,c+a])});return[...i,...t.front.slice(0,8),...t.back.map(r),...et(0,0,.014,o)]}const Xt=Uint32Array.from({length:256},(e,t)=>{let a=t;for(let n=0;n<8;n++)a=a&1?3988292384^a>>>1:a>>>1;return a}),qt=e=>{let t=-1;for(let a=0;a<e.length;a++)t=Xt[(t^e[a])&255]^t>>>8;return~t>>>0};function Yt(e){const t=[],a=[],n=new TextEncoder;let o=0;const i=(c,u,x,g,m,d,$)=>{const h=new Uint8Array(u+g.length+x),w=new DataView(h.buffer),y=$?2:0;return w.setUint32(0,c,!0),$&&w.setUint16(4,20,!0),w.setUint16(4+y,20,!0),w.setUint16(12+y,23073,!0),w.setUint32(14+y,d,!0),w.setUint32(18+y,m.length,!0),w.setUint32(22+y,m.length,!0),w.setUint16(26+y,g.length,!0),w.setUint16(28+y,x,!0),h.set(g,u),x&&(w.setUint16(u+g.length,6534,!0),w.setUint16(u+g.length+2,x-4,!0)),h};for(const[c,u]of e){const x=n.encode(c),g=qt(u);let m=(64-(o+30+x.length)%64)%64;m&&m<4&&(m+=64);const d=i(67324752,30,m,x,u,g,!1),$=i(33639248,46,0,x,u,g,!0);new DataView($.buffer).setUint32(42,o,!0),t.push(d,u),a.push($),o+=d.length+u.length}const r=a.reduce((c,u)=>c+u.length,0),s=new Uint8Array(22),l=new DataView(s.buffer);return l.setUint32(0,101010256,!0),l.setUint16(8,e.length,!0),l.setUint16(10,e.length,!0),l.setUint32(12,r,!0),l.setUint32(16,o,!0),new Blob([...t,...a,s],{type:"model/vnd.usdz+zip"})}const v=e=>Number(e.toFixed(6)).toString(),at=1e-4;function Fe(e,t){const a=-e.w/2,n=e.w/2,o=-e.h/2,i=e.h/2,r=e.cx,s=e.cy-t.height/2,l=t.width/2,c=t.height/2,u=at,x=[[r+a,s+o],[r+n,s+o],[r+n,s+i],[r+a,s+i]],g=[[-l,-c],[-l+u,-c],[-l,-c+u],[l,c],[l-u,c],[l,c-u]],m=[...x,...x,...g],d=[[0,0],[1,0],[1,1],[0,1],[0,0],[1,0],[1,1],[0,1],...g.map(()=>[0,0])],$=m.map((h,w)=>w>=4&&w<8?"(0, 0, -1)":"(0, 0, 1)");return`def Mesh "Recorte" (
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
		}`}function Zt(e,t,a,n){const o=e.cx,i=e.cy-t.height/2,r=t.width/2,s=t.height/2,l=at;return[1,-1].map(c=>{const u=v(c*n),g=[...[[o-e.w/2,i-e.h/2],[o+e.w/2,i-e.h/2],[o+e.w/2,i+e.h/2],[o-e.w/2,i+e.h/2]],[-r,-s],[-r+l,-s],[-r,-s+l],[r,s],[r-l,s],[r,s-l]];return`			def Mesh "${c>0?"Cara":"Dorso"}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${v(-r)}, ${v(-s)}, ${u}), (${v(r)}, ${v(s)}, ${u})]
				int[] faceVertexCounts = [3, 3, 3, 3]
				int[] faceVertexIndices = [${c>0?"0, 1, 2, 0, 2, 3, 4, 5, 6, 7, 8, 9":"0, 2, 1, 0, 3, 2, 4, 6, 5, 7, 9, 8"}]
				point3f[] points = [${g.map(m=>`(${v(m[0])}, ${v(m[1])}, ${u})`).join(", ")}]
				normal3f[] normals = [${g.map(()=>`(0, 0, ${c})`).join(", ")}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0)] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/Grunge${e.layer}_${a}>
			}`}).join(`
`)}function Kt(e,t){const a=Math.round(N/he);return(e+t+(Math.floor(e/re)%2&&e<a-re?e%re:0))%re}function Qt(e,t){const a=Math.round(N/he),n=[];for(let o=0;o<a;o++){const i=Kt(o,t)===e?"(1, 1, 1)":`(${Me}, ${Me}, ${Me})`;n.push([o*he,i],[(o+1)*he-1/Q,i])}return n}const Me=1e-4;function oe(e,t,a){const n=`/Diorama/Materiales/${e}`,o=(i,r,s,l)=>`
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
		}`}const Q=60,me=(e,t,a)=>`${e} ${t}.timeSamples = { ${a.map(([n,o])=>`${v(n*Q)}: ${o}`).join(", ")} }`;function Jt(e,t){const a=[];for(let n=0;n<N*fe;n++){const o=Ot(e,n),i=`(${v(o.x*t)}, ${v(o.y*t)}, 0)`;a.push([n/fe,i],[(n+1)/fe-1/Q,i])}return a}const ea=(e,t)=>`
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
		}`,nt=e=>`Mota${Math.round(e*255)}`,ta=e=>e<=.04045?e/12.92:((e+.055)/1.055)**2.4;function aa(e,t){const a=e.outline.length,n=[...e.outline,...e.outline].map(([r,s])=>`(${v(r*e.r)}, ${v(s*e.r)}, 0)`),o=(r,s)=>Array.from({length:a-2},(l,c)=>s?[r,r+c+2,r+c+1]:[r,r+c+1,r+c+2]).flat(),i=It(e).map(r=>({t:r,...zt(e,r===N?N-1e-6:r)}));return`		def Xform "Mota${t}"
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
		}`}const ot={Papel:[255,255,255],Canto:[212,212,212],Tinta:[26,26,26],Gris:[140,140,140],Claro:[205,205,205],Morado:[154,15,249],Lavanda:[241,228,255],...Vt},K=4;function na(){const e=document.createElement("canvas");e.width=e.height=256;const t=e.getContext("2d");return Object.values(ot).forEach((a,n)=>{t.fillStyle=`rgb(${a.join(",")})`,t.fillRect(n%K*64,Math.floor(n/K)*64,64,64)}),ce(e,"image/jpeg",1)}function Ae(e,t){const a=t.flatMap(s=>s.at),n=s=>`(${s.map(v).join(", ")})`,o=s=>{const l=Object.keys(ot).indexOf(s);return`(${(l%K+.5)/K}, ${1-(Math.floor(l/K)+.5)/K})`};let i=0;const r=t.flatMap(s=>{const l=i;return i+=s.at.length,Array.from({length:s.at.length-2},(c,u)=>[l,l+u+1,l+u+2]).flat()});return`			def Mesh "${e}" (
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
		}`,Se=(e,t=0)=>Ae("Tinta",e.map(a=>({paint:a.ink,up:[0,1,0],at:a.at.map(([n,o])=>[n,t+Ht[a.ink],o])}))),se=9e-4;function rt(e,t,a,n){const o=[0,1,2].map(r=>v(Math.min(...a.map(s=>s[r])))),i=[0,1,2].map(r=>v(Math.max(...a.map(s=>s[r]))));return`			def Mesh "${e}" (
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
			}`}const oa=(e,t)=>rt("Mancha",`Sombra${t}`,[[e.x,se,e.z+e.d],[e.x+e.w,se,e.z+e.d],[e.x+e.w,se,e.z],[e.x,se,e.z]],[[0,0],[1,0],[1,1],[0,1]]);function ra(e){const t=Math.cos(e.turn),a=Math.sin(e.turn);return rt("Sello","Sello",[[-1,1],[1,1],[1,-1],[-1,-1]].map(([n,o])=>{const i=n*e.w/2,r=o*e.h/2;return[e.x+i*t+r*a,se+6e-4,e.z-i*a+r*t]}),[[0,0],[1,0],[1,1],[0,1]])}function ge(e,t){const a=Math.max(...e.planes.map(n=>n.z));return{...e,planes:e.planes.map(n=>({...n,z:a-(a-n.z)*t}))}}const ue=(e,t,a,n,o)=>[[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]].flatMap(([i,r,s])=>Array.from({length:13},(l,c)=>{const u=(s+c/12)*Math.PI/2;return[e+i*(a/2-o)+Math.cos(u)*o,t+r*(n/2-o)+Math.sin(u)*o]}));function We(e,t,a){for(const[n,o]of[[t,1],[a,-1]])e=e.flatMap((i,r)=>{const s=e[(r+1)%e.length],l=(i[0]-n)*o>=0,c=(s[0]-n)*o>=0,u=(n-i[0])/(s[0]-i[0]);return[...l?[i]:[],...l!==c?[[n,i[1]+(s[1]-i[1])*u]]:[]]});return e}function sa(e,t){const a=t*.13/2,n=t*.36/2,o=t*.04,i=t*(.085+e*.05);return["Claro","Gris","Tinta"].map((r,s)=>{const l=(s-1)*i,c=(1-s)*i*.12;return{paint:r,up:2.4+s*.3,at:[[l-a,c-n-o],[l+a,c-n+o],[l+a,c+n+o],[l-a,c+n-o]]}})}function ia(e,t,a,n,o,i){const r=Math.max(e.width,e.height),s=Math.min(.05,Math.max(.024,r*.068)),l=s*.08,c=L.length,u=s+l*2,x=s*c+l*2,g=Math.PI/6,m=Math.cos(g),d=Math.sin(g),$=s*.025,h=u/2+$,w=Math.max(...e.planes.map(S=>S.z))+r*.09+u+(a&&a.half<r*.32?r*.1:0),y=S=>[(S-(c-1)/2)*s,h*d,w-h*m],f=(S,b,M,T=!1)=>({paint:S,up:[0,T?-m:m,T?-d:d],at:(T?[...b].reverse():b).map(([A,H])=>[A,H*d+M/1e3*m,-H*m+M/1e3*d])}),j=S=>{const b=-y(S)[0],M=S?-s/2:-x,T=S<c-1?s/2:x,A=We(ue(b,0,x+$*2,u+$*2,u/2+$),M,T);return Ae("G",[f("Canto",A,0),f("Canto",A,0,!0),f("Papel",We(ue(b,0,x,u,u/2),M,T),.3),...sa(S,s).map(H=>f(H.paint,H.at,H.up))])},C=ue(0,0,s,s,s/2),E=ue(0,0,s*.88,s*.88,s*.44),k=Ae("G",[f("Lavanda",E,1.5),...C.map((S,b)=>{const M=(b+1)%C.length;return f("Morado",[S,C[M],E[M],E[b]],1.8)})]),U=S=>Math.min(...ge(e,S).planes.map(b=>b.z)),R=[...L.map((S,b)=>G(`Mando${b}`,y(b),j(b))),G("Elegido",y(o),k),...L.flatMap((S,b)=>[G(`Sitio${b}`,y(b)),...a?[G(`Meta${b}_Fondo`,[0,0,U(S)])]:[],...ge(e,S).planes.map(M=>G(`Meta${b}_${M.layer}`,[0,e.height/2,M.z]))]),...n?[ze("SombraSi",!1),ze("SombraNo",!0)]:[]],W=`				def Preliminary_Trigger "Empezar"
				{
					token info:id = "SceneTransition"
					token type = "enter"
				}`,P=(S,b,M)=>`rel actions = [${M.join(", ")}]
					token info:id = "Group"
					bool loops = ${b?1:0}
					int performCount = ${b?0:1}
					token type = "${S}"`,I=(S,b,M,T,A)=>`					def Preliminary_Action "${S}"
					{
						rel affectedObjects = <${t}/${b}>
						double duration = ${T}
						token easeType = "${A}"
						token info:id = "Transform"
						token type = "absolute"
						rel xformTarget = <${t}/${M}>
					}`,B=i.map((S,b)=>`			def Preliminary_Behavior "Vida${b}"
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
						rel affectedObjects = <${t}/${S}>
						double start = 0
						double duration = ${N}
						double animationSpeed = 1
						bool reversed = 0
						bool reverses = 0
						token info:id = "StartAnimation"
						token multiplePerformOperation = "allow"
					}
				}
			}`),_=n?L.map((S,b)=>{const M=`${t}/Behaviors/Sombrear${b}`;return`			def Preliminary_Behavior "Sombrear${b}"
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
					${P("parallel",!1,L.map((T,A)=>`<${M}/Todas/Cambiar${A}>`))}
${L.map((T,A)=>I(`Cambiar${A}`,`Sombra${A}`,b===A?"SombraSi":"SombraNo",.01,"none")).join(`
`)}
				}
			}`}):[],V=L.map((S,b)=>{const M=`${t}/Behaviors/Separar${b}`,T=[...e.planes.map(A=>[`Mover${A.layer}`,`Capa${A.layer}`,`Meta${b}_${A.layer}`,.6]),...a?[["MoverFondo","MarcasFondo",`Meta${b}_Fondo`,.6]]:[],["Elegir","Elegido",`Sitio${b}`,.25]];return`			def Preliminary_Behavior "Separar${b}"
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
					${P("parallel",!1,T.map(A=>`<${M}/Todas/${A[0]}>`))}
${T.map(A=>I(...A,"inout")).join(`
`)}
				}
			}`});return`${R.join(`
`)}
		def Scope "Behaviors"
		{
${[...B,...V,..._].join(`
`)}
		}`}async function la(e,t,a){const n=Math.max(t.width,t.height),o=e.some(f=>f.dirt.length),i=a.wiggle||o||a.motes.length>0,r=a.shadow?a.buttons?L.map(a.shadow):[a.shadow(1)]:[],s=a.marks?tt(t):null,l=a.buttons?ge(t,L[a.opensAt]):t,c=Math.min(...l.planes.map(f=>f.z)),u=t.planes.map(f=>f.z).sort((f,j)=>f-j),x=Math.min(.004,...u.slice(1).map((f,j)=>f-u[j]).filter(f=>f>0)),g=Math.max(2e-4,x*.25*L[0]),m=f=>Fe(f,t)+e[f.layer].dirt.map((j,C)=>`
		def Xform "Grunge${C}"
		{
			${me("double3","xformOp:scale",Qt(C,f.layer))}
			uniform token[] xformOpOrder = ["xformOp:scale"]
${Zt(f,t,C,g)}
		}`).join(""),d=a.buttons?"/Diorama/Scenes/Scene":"/Diorama",$=`${l.planes.map(f=>`	def Xform "Capa${f.layer}"
	{
		double3 xformOp:translate = (0, ${v(t.height/2)}, ${v(f.z)})
		uniform token[] xformOpOrder = ["xformOp:translate"]
		${a.wiggle||o?`def Xform "Wiggle"
		{
			${a.wiggle?me("double3","xformOp:translate",Jt(a.layerIndex(f.layer),n)):"double3 xformOp:translate = (0, 0, 0)"}
			uniform token[] xformOpOrder = ["xformOp:translate"]
			${m(f)}
		}`:Fe(f,t)}
${s?Se(s.tick,-t.height/2):""}
	}`).join(`
`)}
${a.motes.length?G("Motas",[0,0,0],a.motes.map(aa).join(`
`)):""}
${r.map((f,j)=>ze(`Sombra${j}`,a.buttons&&j!==a.opensAt,oa(f,j))).join(`
`)}
${s?G("MarcasFrente",[0,0,0],Se(s.front)+(a.stamp?`
`+ra(s.stamp):""))+`
`+G("MarcasFondo",[0,0,c],Se(s.back)):""}
${a.buttons?ia(t,d,s,r.length>0,a.opensAt,[...a.wiggle||o?t.planes.map(f=>`Capa${f.layer}/Wiggle`):[],...a.motes.length?["Motas"]:[]]):""}`,h=`#usda 1.0
(
	customLayerData = {
		string creator = "Diorame"
	}
	defaultPrim = "Diorama"
	metersPerUnit = 1
	upAxis = "Y"${i?`
	startTimeCode = 0
	endTimeCode = ${N*Q}
	timeCodesPerSecond = ${Q}
	framesPerSecond = ${Q}`:""}
)

def Xform "Diorama" (
	kind = "component"
)
{
	def Scope "Materiales"
	{${t.planes.map(f=>oe(`M${f.layer}`,`color${f.layer}.jpg`,e[f.layer].alpha?`alfa${f.layer}.png`:null)).join("")}${[...new Set(a.motes.map(f=>f.grey))].map(f=>ea(nt(f),Array(3).fill(v(ta(f))).join(", "))).join("")}${t.planes.flatMap(f=>e[f.layer].dirt.map((j,C)=>oe(`Grunge${f.layer}_${C}`,null,`grunge${f.layer}_${C}.jpg`))).join("")}${r.map((f,j)=>oe(`Sombra${j}`,null,`sombra${j}.png`)).join("")}${s&&a.stamp?oe("Sello","sello.jpg","sello.png"):""}${s||a.buttons?oe("Tintas","tintas.jpg",null):""}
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
`,w=async f=>new Uint8Array(await f.arrayBuffer()),y=[["diorama.usda",new TextEncoder().encode(h)]];for(const f of t.planes){y.push([`texturas/color${f.layer}.jpg`,await w(e[f.layer].color)]);const j=e[f.layer].alpha;j&&y.push([`texturas/alfa${f.layer}.png`,await w(j)]);for(const[C,E]of e[f.layer].dirt.entries())y.push([`texturas/grunge${f.layer}_${C}.jpg`,await w(E)])}for(const[f,j]of r.entries()){const C=Ze(j.canvas);D(j.canvas),y.push([`texturas/sombra${f}.png`,await w(await ce(C,"image/png"))]),D(C)}return(s||a.buttons)&&y.push(["texturas/tintas.jpg",await w(await na())]),s&&a.stamp&&y.push(["texturas/sello.jpg",await w(a.stamp.color)],["texturas/sello.png",await w(a.stamp.alpha)]),Yt(y)}const ca=.45,Ne=.5,ua=20;let de=null;async function da(e,t,a){if(de?.project===e&&(de.grunge||!t))return de;const n=await jt(e,a),o=t?await Nt(qe(e).grunge):null;try{const i=[];for(const r of n.layers){if(!a())throw new Error("superseded");i.push(await Ke(r,n.box,o))}return de={project:e,grunge:t,scene:Ut(n),files:i}}finally{Xe(n.layers),o&&D(o.picture)}}async function fa(e,t,a){const{scene:n,files:o}=await da(e,t.grunge,a),{motes:i}=qe(e),r=t.marks&&n.layers.length>1,s=t.marks?await Lt():null,l=Pt(n,ca,r?Ne:Ne*L[t.spread]);return la(t.grunge?o:o.map(c=>({...c,dirt:[]})),l,{wiggle:t.wiggle,layerIndex:c=>n.layers[c].index,motes:t.particles?At(l,i,Tt(i)):[],buttons:r,opensAt:t.spread,marks:t.marks,stamp:s?await Ft(s):null,shadow:t.shadow?c=>Bt(n,ge(l,c),512,Dt(ua)):null})}let Y=null;async function ha(e,t,a){const n=JSON.stringify(t);if(!Y||Y.project!==e||Y.choice!==n){const i=await fa(e,t,a);if(!a())throw new Error("superseded");Y&&URL.revokeObjectURL(Y.url),Y={project:e,choice:n,url:URL.createObjectURL(i)}}const{url:o}=Y;return()=>{const i=document.createElement("a");i.rel="ar",i.href=o,i.download="diorama.usdz",i.append(document.createElement("img")),i.style.display="none",document.body.append(i),i.click(),window.setTimeout(()=>i.remove(),1e3)}}const pa=[{key:"grunge",icon:"fx-grunge",label:"fx.texture.grunge.label"},{key:"particles",icon:"fx-particles",label:"fx.atmosphere.particles.label"},{key:"wiggle",icon:"fx-wiggle",label:"fx.atmosphere.stopMotion.label"},{key:"shadow",icon:"table-shadow",label:"viewer.table.fx.shadow"},{key:"marks",icon:"format-frame",label:"viewer.table.fx.marks"}];function st({control:e=!1,pick:t,onPick:a,on:n,off:o}){const{t:i}=xe();return p.jsx(p.Fragment,{children:pa.map(r=>p.jsxs("button",{type:"button","aria-pressed":t[r.key],onClick:()=>a({...t,[r.key]:!t[r.key]}),style:t[r.key]?n:o,children:[p.jsx(X,{name:r.icon,size:18}),i(e&&r.key==="marks"?"viewer.table.fx.marksApple":r.label)]},r.key))})}const ma={look:"viewer.table.hint.look",help:"viewer.table.hint.help",tap:"viewer.table.hint.tap",plain:"viewer.table.hint.plain",on:"viewer.table.hint.on",adrift:"viewer.table.hint.adrift"},ga=7e3,xa=O.forwardRef(function({layered:t,shown:a,hint:n,bare:o,pick:i,measures:r,onPick:s,onSize:l,onSpread:c,onDrop:u,onAgain:x,onExit:g},m){const{t:d,language:$}=xe(),[h,w]=O.useState(!1),[y,f]=O.useState(!1),[j,C]=O.useState(!1),E=O.useRef(null),k=He(E),U=O.useRef(0);O.useEffect(()=>{a&&n==="on"&&(U.current||=window.setTimeout(()=>C(!0),ga))},[a,n]),O.useEffect(()=>{if(a)return C(!1),w(!1),f(!1),()=>{window.clearTimeout(U.current),U.current=0}},[a]);const R=n==="on"||n==="adrift",W=n==="tap"||n==="plain",P=p.jsx("span",{role:"status",style:{font:`500 14px/1.4 ${dt.manrope}`,color:Le.white,textShadow:"0 1px 6px rgba(0,0,0,0.8)",textAlign:"center",maxWidth:340},children:d(ma[n])}),I=_=>_<1?`${Math.round(_*100)} cm`:`${_.toLocaleString($,{minimumFractionDigits:1,maximumFractionDigits:1})} m`,B=(_,V,S,b,M,T,A,H)=>p.jsxs("label",{style:{...be,flex:1,minWidth:0,cursor:"default"},children:[p.jsx("span",{"aria-hidden":!0,children:V}),p.jsx(yt,{label:_,said:A,min:b,max:M,step:T,value:S,onChange:H}),p.jsx("span",{style:{minWidth:52,textAlign:"right",fontVariantNumeric:"tabular-nums"},children:A})]});return p.jsxs("div",{ref:m,"data-table-overlay":"",style:{position:"fixed",inset:0,zIndex:3,display:a?"block":"none",touchAction:"none",userSelect:"none",WebkitUserSelect:"none"},children:[p.jsx("div",{ref:E,style:{position:"absolute",inset:0,pointerEvents:"none"}}),!o&&p.jsxs(p.Fragment,{children:[p.jsxs("div",{style:{position:"absolute",top:"max(12px, env(safe-area-inset-top))",left:12,right:12,display:"flex",justifyContent:"space-between",pointerEvents:"none"},children:[p.jsx(Ve,{onClick:g,style:{pointerEvents:"auto"}}),p.jsx("button",{type:"button","aria-expanded":h,"aria-label":d("viewer.fx"),title:d("viewer.fx"),onClick:()=>w(_=>!_),style:{...Ee,pointerEvents:"auto"},children:p.jsx(X,{name:"sparkles",size:20})})]}),p.jsxs("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",flexDirection:"column",alignItems:"center",gap:10,pointerEvents:"none"},children:[!(j&&n==="on")&&!(k&&h)&&P,R&&p.jsxs("div",{style:{width:"100%",maxWidth:420,display:"grid",gap:10,pointerEvents:"auto"},children:[y&&t&&p.jsx("div",{style:{display:"flex"},children:B(d("viewer.table.spread"),d("viewer.table.spread.brief"),Math.min(2,r.spread),0,2,.01,I(r.spread*r.size),c)}),p.jsxs("div",{style:{display:"flex",gap:8},children:[B(d("viewer.table.size"),d("viewer.table.size"),Math.min(2,r.size),.1,2,.01,I(r.size),l),t&&p.jsx("button",{type:"button","aria-expanded":y,"aria-label":d("viewer.table.spread"),title:d("viewer.table.spread"),onClick:()=>f(_=>!_),style:y?{...q,width:44,padding:0}:Ee,children:p.jsx(X,{name:"layers",size:20})})]})]}),W&&p.jsxs("button",{type:"button",onClick:u,style:{...q,pointerEvents:"auto"},children:[p.jsx(X,{name:"table",size:18}),d("viewer.table.drop")]}),R&&p.jsxs("button",{type:"button",onClick:x,style:{...be,pointerEvents:"auto"},children:[p.jsx(X,{name:"target",size:18}),d("viewer.table.again")]})]}),h&&p.jsx("div",{style:{position:"absolute",top:"calc(max(12px, env(safe-area-inset-top)) + 52px)",right:12,display:"grid",gridTemplateColumns:k?"1fr 1fr":"1fr",gap:8},children:p.jsx(st,{pick:i,onPick:s,on:{...q,justifyContent:"flex-start"},off:{...be,justifyContent:"flex-start"}})})]}),o&&n==="adrift"&&p.jsx("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",justifyContent:"center"},children:P})]})});function wa({browser:e,link:t}){const{t:a}=xe(),[n,o]=O.useState(null),i=async()=>{o(await ft({url:t,text:""},!1)==="copied"?"copied":"failed")};return p.jsxs(p.Fragment,{children:[p.jsx("span",{children:a(e==="safari"?"viewer.table.elsewhere.safari":"viewer.table.elsewhere.chrome")}),e==="safari"&&p.jsx("a",{href:`x-safari-${t}`,style:{...q,textDecoration:"none"},children:a("viewer.table.elsewhere.go")}),p.jsxs("button",{type:"button",onClick:()=>void i(),style:e==="safari"?je:q,children:[p.jsx(X,{name:n==="copied"?"check":"duplicate",size:18}),p.jsx("span",{"aria-live":"polite",children:a(n==="copied"?"viewer.send.copied":"viewer.send.copy")})]}),n==="failed"&&p.jsx("p",{role:"alert",style:ke,children:a("viewer.table.elsewhere.copyFailed")}),p.jsx("p",{style:ke,children:a(e==="safari"?"viewer.table.elsewhere.safariFoot":"viewer.table.elsewhere.foot")})]})}const ya={empty:"viewer.table.empty",failed:"viewer.table.failed",camera:"viewer.table.camera",unavailable:"viewer.send.unavailable",unsupported:"viewer.table.unsupported"},ba={apple:!0,android:!1};function $a({project:e,layered:t,pick:a,onPick:n,way:o,arrived:i,elsewhere:r,measures:s,onClose:l}){const{t:c}=xe(),[u,x]=O.useState(o?"making":"unsupported"),[g,m]=O.useState(0),[d,$]=O.useState(i||o!==null&&ba[o]),h=O.useRef(a);h.current=a;const[w,y]=O.useState(!1),[f,j]=O.useState("look"),[C,E]=O.useState(!1),[k,U]=O.useState({size:0,spread:0}),R=O.useCallback(()=>{const z=I.current;if(!z)return;const J=z.sizeNow(),ee=z.spreadNow();U({size:J,spread:ee}),s.current={size:J,depth:ee,spread:h.current.spread}},[s]),W=O.useRef(null),P=O.useRef(null),I=O.useRef(null),B=O.useRef(!1),_=O.useRef(l);_.current=l;const V=O.useCallback(async()=>{if(!(!P.current||B.current)){B.current=!0;try{await P.current(),ne.tableOpened(o)}catch(z){console.warn("[table] camera",z),x("camera"),ne.tableFailed("camera")}finally{B.current=!1}}},[o]);O.useEffect(()=>{if(!o){ne.tableFailed("unsupported");return}let z=!1,J=()=>{};const ee=()=>!z;return(async()=>{if(o==="apple"){const F=await ha(e,h.current,ee);P.current=async()=>{F(),_.current()};return}const{prepareArTable:te}=await ht(async()=>{const{prepareArTable:F}=await import("./arTable-Ce-bYSZk.js");return{prepareArTable:F}},__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10])).catch(()=>{throw new Error("unavailable")}),ae=await te(e,ee);J=ae.free,P.current=async()=>{E(!1),I.current=await ae.open(W.current,h.current,{onHint:j,onResized:R,onTapped:()=>E(ye=>!ye),onEnd:ye=>{I.current=null,ye&&ne.tablePlaced(),z||_.current()}});const F=s.current;F.size!==void 0&&I.current.size(F.size),F.depth!==void 0&&F.spread===h.current.spread&&I.current.spread(F.depth),R(),x("open")}})().then(()=>{z||(x("ready"),!d&&navigator.userActivation?.isActive?V():$(!0))}).catch(te=>{if(z)return;const ae=te instanceof Error?te.message:"",F=ae===Oe?"empty":ae==="unavailable"?"unavailable":"failed";console.warn("[table]",te),x(F),ne.tableFailed(F==="failed"?"making":F)}),()=>{z=!0,I.current?.end(),P.current=null,J()}},[g,o==="apple"?JSON.stringify(a):""]);const S=O.useRef(null),b=He(S);O.useEffect(()=>{S.current?.focus()},[]);const M=u==="making"||u==="ready"||u==="open"?null:ya[u],T=z=>{n(z),I.current?.setPick(z),o==="apple"&&x("making")},A=o==="apple"&&t,H=M?r&&u==="unsupported"?"viewer.table.elsewhere":M:i?"viewer.table.arrived":d?"viewer.table.before":"viewer.table.making",it=o!=="apple"?"viewer.table.where":A&&a.marks?"viewer.table.whereControl":"viewer.table.whereApple",we=b&&w&&d&&!M,Ie=!M&&p.jsx("span",{style:ke,children:c("viewer.table.private")}),Te={display:"flex",flexDirection:"column",gap:12,minWidth:0};return p.jsxs(p.Fragment,{children:[u!=="open"&&p.jsx("div",{ref:S,tabIndex:-1,role:"dialog","aria-modal":"true","aria-label":c("viewer.table.button"),style:{...pt,zIndex:2,outline:"none",background:Le.viewer.backdrop},children:p.jsxs("div",{style:we?{...Pe,display:"grid",gridTemplateColumns:"1fr 1fr",gap:24,maxWidth:700}:Pe,children:[p.jsxs("div",{style:Te,children:[p.jsxs("div",{style:{display:"flex",alignItems:"center",gap:8},children:[p.jsx("strong",{role:M?"alert":"status",style:{flex:1,fontSize:M&&!r?14:17},children:c(H)}),!i&&p.jsx(Ve,{onClick:l})]}),!M&&d&&p.jsx("span",{children:c(it)}),!M&&d&&p.jsxs("button",{type:"button",disabled:u!=="ready",onClick:()=>void V(),style:{...q,opacity:u==="ready"?1:.55},children:[p.jsx(X,{name:"table",size:18}),p.jsx("span",{role:"status",children:c(u==="ready"?"viewer.table.button":"viewer.table.making")})]}),u==="unsupported"&&r&&p.jsx(wa,{...r}),u==="camera"&&p.jsx("button",{type:"button",onClick:()=>void V(),style:q,children:c("viewer.receive.retry")}),u==="failed"&&p.jsx("button",{type:"button",onClick:()=>{x("making"),m(z=>z+1)},style:q,children:c("viewer.receive.retry")}),u==="unavailable"&&p.jsx(mt,{}),p.jsxs("div",{style:{display:"flex",gap:8},children:[!M&&d&&p.jsxs("button",{type:"button","aria-expanded":w,onClick:()=>y(z=>!z),style:{...je,flex:1},children:[c("viewer.table.settings"),p.jsx(X,{name:w?"chevron-up":"chevron-down",size:16})]}),i&&p.jsx("button",{type:"button",onClick:l,style:{...je,flex:1},children:c("viewer.table.justLook")})]}),(we||!w)&&Ie]}),!M&&d&&w&&p.jsxs("div",{style:Te,children:[p.jsx("div",{role:"group","aria-label":c("viewer.fx"),style:{display:"flex",flexWrap:"wrap",gap:8},children:p.jsx(st,{control:A,pick:a,onPick:T,on:xt,off:gt})}),t&&p.jsx(bt,{spread:a.spread,onPick:z=>T({...a,spread:z})}),!we&&Ie]})]})}),o==="android"&&p.jsx(xa,{ref:W,layered:t,shown:u==="open",hint:f,bare:C,pick:a,measures:k,onPick:T,onSize:z=>{I.current?.size(z),R()},onSpread:z=>{I.current?.spread(z),R()},onDrop:()=>I.current?.drop(),onAgain:()=>I.current?.again(),onExit:()=>I.current?.end()})]})}const za=Object.freeze(Object.defineProperty({__proto__:null,default:$a},Symbol.toStringTag,{value:"Module"}));export{he as G,Vt as I,N as L,Ht as R,Ne as T,fe as W,Aa as a,ca as b,Dt as c,D as d,tt as e,At as f,Ct as g,Tt as h,ua as i,jt as j,qe as k,Pt as l,zt as m,Nt as n,Lt as o,za as p,Xe as r,Bt as s,Ot as w};
