const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/arTable-GNJncJQX.js","assets/three-DzOb8X1e.js","assets/index-BwNSfnVU.js","assets/react-Dp8UUQdH.js","assets/index-D7UyP7gv.css","assets/sendLazy-D1iEViWJ.js","assets/diorRender-kv3FaCtA.js","assets/viewerEngine-DyROJEKZ.js"])))=>i.map(i=>d[i]);
import{x as Lt,y as Nt,J as Vt,K as Gt,u as Ot,T as Ht,o as Xt,I as V,d as K,_ as Yt}from"./index-BwNSfnVU.js";import{r as _,j as b}from"./react-Dp8UUQdH.js";import{c as At,d as wt,S as Y,C as ut,b as qt,g as Kt,j as Zt,h as Jt,i as Qt}from"./sendLazy-D1iEViWJ.js";import{stateOf as Ct,byZ as te}from"./diorRender-kv3FaCtA.js";import{l as nt,d as ee,e as ae}from"./viewerEngine-DyROJEKZ.js";const ft="nothing to stand",ot=24,bt=2048,ne=16e6;async function oe(t,e=()=>!0,a=ne){const n={...Ct(t),isOnionSkinEnabled:!1,isAnimationMode:!1};await Lt(n.images);const i=te(n.shapes),s=[...i.keys()].sort((h,c)=>c-h),o=n.format?.rect??null,r=[];for(const h of s){if(n.hiddenLayers.includes(nt(h)))continue;const c=Nt(i.get(h));if(!c)continue;let y=c.minX-ot,M=c.minY-ot,C=c.maxX+ot,I=c.maxY+ot;o&&(y=Math.max(y,o.x),M=Math.max(M,o.y),C=Math.min(C,o.x+o.w),I=Math.min(I,o.y+o.h)),C-y>=1&&I-M>=1&&r.push({z:h,x:y,y:M,w:C-y,h:I-M})}if(!r.length)throw new Error(ft);const l=Math.sqrt(a/r.reduce((h,c)=>h+c.w*c.h,0)),u=Math.max(...r.map(h=>h.w*h.h)),d=h=>Math.min(l*Math.min(3,(u/(h.w*h.h))**.25),bt/h.w,bt/h.h),x=r.reduce((h,c)=>h+c.w*c.h*d(c)**2,0),g=Math.min(1,Math.sqrt(a/x)),m=[];for(const h of r){const c=d(h)*g,y=Math.max(1,Math.round(h.w*c)),M=Math.max(1,Math.round(h.h*c)),C=ee({state:n,shapesByZ:i,sortedZs:s},h.z,s.map(nt).filter(I=>I!==nt(h.z)),h,y,M);if(m.push({index:nt(h.z),canvas:C,x:h.x,y:h.y,w:h.w,h:h.h}),await new Promise(I=>setTimeout(I,0)),!e())throw zt(m),new Error("superseded")}if(re(m),!m.length)throw new Error(ft);const f=Math.min(...m.map(h=>h.x)),w=Math.min(...m.map(h=>h.y)),$={x:f,y:w,w:Math.max(...m.map(h=>h.x+h.w))-f,h:Math.max(...m.map(h=>h.y+h.h))-w};return{layers:m,box:$}}function zt(t){for(const e of t)E(e.canvas)}const E=t=>{t.width=t.height=0};function re(t){for(let e=t.length-1;e>=0;e--){const a=t[e],n=a.canvas.width,i=a.canvas.height,s=a.canvas.getContext("2d").getImageData(0,0,n,i).data;let o=n,r=i,l=-1,u=-1;for(let m=0;m<i;m++)for(let f=0;f<n;f++)s[(m*n+f)*4+3]>12&&(f<o&&(o=f),f>l&&(l=f),m<r&&(r=m),u=m);if(l<0){E(a.canvas),t.splice(e,1);continue}o=Math.max(0,o-2),r=Math.max(0,r-2),l=Math.min(n,l+3),u=Math.min(i,u+3);const d=document.createElement("canvas");d.width=l-o,d.height=u-r,d.getContext("2d").drawImage(a.canvas,-o,-r),E(a.canvas),a.canvas=d;const x=a.w/n,g=a.h/i;a.x+=o*x,a.y+=r*g,a.w=d.width*x,a.h=d.height*g}}function ie(t){const e=Ct(t),a=ae(e,{grunge:!0,particles:!0,wiggle:!0,vignette:!1});return{grunge:(a.grunge??.5)>=.8?.65:.35,motes:a.particles}}const U=12,it=4,st=.4,dt={x:0,y:0};function se(t,e){return Gt(`layer-${t}`,e%(U*it),.5,1,!1,1,dt,!0),{x:dt.x/800,y:dt.y/800}}function le(t,e,a,n){const i=x=>{const g=Math.sin((n+a*7)*123.456+x)*1e4;return g-Math.floor(g)},s=Math.hypot(t.w,t.h),o=s*1.3/Math.min(e.width,e.height),r=i(1)*Math.PI*2,l=s*.13,u=o*(i(4)>.5?1:-1),d=o*(i(5)>.5?1:-1);return[Math.cos(r)*u,Math.sin(r)*u,-Math.sin(r)*d,Math.cos(r)*d,t.x+t.w/2+(i(2)-.5)*2*l,t.y+t.h/2+(i(3)-.5)*2*l]}const tt=1/14;function ce(t,e,a){const n=Math.max(t.width,t.height),i=n/1400,s=t.width+n*.25,o=t.height+n*.12,r=t.depth+n*.35;return Vt(a).map((l,u)=>{const d=l.rotation,x=Math.cos(d),g=Math.sin(d),m=e.type==="circle"?Array.from({length:14},(f,w)=>[Math.cos(w*Math.PI/7),Math.sin(w*Math.PI/7)]):e.type==="square"?[[-1,-1],[1,-1],[1,1],[-1,1]]:l.strokeShape.map(f=>[f.x,f.y]);return{x:l.x/3e3*s,y:o/2+l.y/2e3*o,z:(l.z/2500+.5)*r,dx:l.vx*n*.5,dy:l.vy*n*.5+n*.03,r:l.r*e.size*i,grey:(l.shade<.5?Math.floor(l.shade*4)*30:195+Math.floor((l.shade-.5)*4)*40)/255,phase:u*.618034%1,outline:m.map(([f,w])=>[f*x-w*g,f*g+w*x])}})}function ue(t,e){const a=(e/U+t.phase)%1;return{x:t.x+t.dx*(a-.5),y:Math.max(t.r,t.y+t.dy*(a-.5)),size:Math.max(1e-4,Math.min(1,a/tt,(1-a)/tt))}}function de(t){return[0,...[-t.phase+tt,1-t.phase-tt,1-t.phase-1e-4,1-t.phase,1-t.phase+tt].map(a=>a*U).filter(a=>a>0&&a<U),U]}const he=t=>Math.round(40+70*t.intensity),$t=new WeakMap;function me(t){let e=$t.get(t);if(e!==void 0)return e;e=0;const a=t.box.x+t.box.w/2,n=t.box.y+t.box.h*.75;for(const i of t.layers){if(i.y+i.h<n)continue;const s=document.createElement("canvas"),o=s.width=96,r=s.height=96,l=s.getContext("2d",{willReadFrequently:!0});l.drawImage(i.canvas,0,0,o,r);const u=l.getImageData(0,0,o,r).data;for(let d=0;d<o*r;d++)u[d*4+3]>60&&i.y+(Math.floor(d/o)+.5)/r*i.h>n&&(e=Math.max(e,Math.abs(i.x+(d%o+.5)/o*i.w-a)))}return $t.set(t,e),e}function fe(t,e,a){const n=e/Math.max(t.box.w,t.box.h),i=t.layers.map(u=>u.index),s=Math.min(...i),o=Math.max(...i)-s,r=o?a*e:0;return{planes:t.layers.map((u,d)=>({layer:d,cx:(u.x+u.w/2-t.box.x-t.box.w/2)*n,cy:(t.box.y+t.box.h-u.y-u.h/2)*n,z:o?((u.index-s)/o-.5)*r:0,w:u.w*n,h:u.h*n})),width:t.box.w*n,height:t.box.h*n,depth:r,foot:me(t)*n}}const Mt=.45,pe=.73,ge=t=>({x:Math.sin(t*Math.PI/180)*Mt,z:-Math.cos(t*Math.PI/180)*Mt}),xe=[{from:-1,full:0,to:.07,blur:.011,weight:1},{from:0,full:.07,to:.4,blur:.03,weight:.72},{from:.07,full:.4,to:1.5,blur:.065,weight:.5}],lt=(t,e)=>{const a=document.createElement("canvas");return a.width=Math.max(1,Math.round(t)),a.height=Math.max(1,Math.round(e)),a},vt=new WeakMap;function ye(t){let e=vt.get(t);if(!e){const a=Math.min(1,384/Math.max(t.width,t.height));e=lt(t.width*a,t.height*a);const n=e.getContext("2d");n.imageSmoothingQuality="high",n.drawImage(t,0,0,e.width,e.height),n.globalCompositeOperation="source-in",n.fillRect(0,0,e.width,e.height),vt.set(t,e)}return e}function we(t,e,a,n){const i=Math.max(e.width,e.height),s=i*.2,o=e.planes.map(c=>c.z),r=-e.width/2+Math.min(0,n.x)*e.height-s,l=e.width+Math.abs(n.x)*e.height+s*2,u=Math.min(...o)+Math.min(0,n.z)*e.height-s,d=Math.max(...o)+Math.max(0,n.z)*e.height+s-u,x=a/Math.max(l,d),g=Math.round(l*x),m=Math.round(d*x),f=new Float32Array(g*m).fill(1);for(const c of xe){const y=Math.max(1,Math.round(c.blur*i*x)),M=lt(g,m).getContext("2d",{willReadFrequently:!0});for(const S of e.planes){const D=ye(t.layers[S.layer].canvas),T=lt(D.width,D.height),j=T.getContext("2d"),A=S.cy+S.h/2,R=p=>(A-p*i)/S.h*D.height;if((A-S.h)/i>c.to||A/i<c.from){E(T);continue}j.drawImage(D,0,0),j.globalCompositeOperation="destination-in";const B=j.createLinearGradient(0,R(c.to),0,R(c.from)),W=(c.to-c.full)/(c.to-c.from);B.addColorStop(0,"rgba(0,0,0,0)"),B.addColorStop(W,"#000"),B.addColorStop(1,c.from<0?"#000":"rgba(0,0,0,0)"),j.fillStyle=B,j.fillRect(0,0,T.width,T.height);const k=S.h/D.height*x;M.setTransform(S.w/D.width*x,0,-n.x*k,-n.z*k,(S.cx-S.w/2+n.x*A-r)*x,(S.z+n.z*A-u)*x),M.drawImage(T,0,0),E(T)}const C=M.getImageData(0,0,g,m).data;E(M.canvas);let I=new Float32Array(g*m);for(let S=0;S<I.length;S++)I[S]=C[S*4+3]/255;for(let S=0;S<3;S++)I=St(St(I,g,m,y),m,g,y);for(let S=0;S<I.length;S++)f[S]*=1-I[S]*c.weight*pe}const w=lt(g,m),$=w.getContext("2d"),h=$.createImageData(g,m);for(let c=0;c<f.length;c++)h.data[c*4+3]=(1-f[c])*255;return $.putImageData(h,0,0),{canvas:w,x:r,z:u,w:l,d}}function St(t,e,a,n){const i=new Float32Array(e*a),s=2*n+1;for(let o=0;o<a;o++){let r=0;const l=o*e;for(let u=0;u<=n&&u<e;u++)r+=t[l+u];for(let u=0;u<e;u++)i[u*a+o]=r/s,u+n+1<e&&(r+=t[l+u+n+1]),u-n>=0&&(r-=t[l+u-n])}return i}const J=3,G=(t,e)=>{const a=document.createElement("canvas");return a.width=Math.max(1,t),a.height=Math.max(1,e),a},at=(t,e,a)=>new Promise((n,i)=>t.toBlob(s=>s?n(s):i(new Error("no memory for a texture")),e,a));function It(t){const e=G(t.width,t.height),a=t.getContext("2d").getImageData(0,0,e.width,e.height),n=a.data;for(let i=0;i<n.length;i+=4)n[i]=n[i+1]=n[i+2]=n[i+3],n[i+3]=255;return e.getContext("2d").putImageData(a,0,0),e}async function Pt(t,e,a){const n=t.canvas,i=n.width,s=n.height,o=G(i,s),r=o.getContext("2d");r.drawImage(n,0,0),r.globalCompositeOperation="destination-over";for(let m=0;m<5;m++)r.drawImage(m?o:n,0,0);let l=n;for(let m=2;m<=256&&Math.min(i,s)/m>=1;m*=2){const f=G(Math.round(i/m),Math.round(s/m)),w=f.getContext("2d");w.imageSmoothingQuality="high",w.drawImage(l,0,0,f.width,f.height);for(let $=0;$<3;$++){const h=G(f.width,f.height);h.getContext("2d").drawImage(f,0,0),w.drawImage(h,0,0),E(h)}r.drawImage(f,0,0,i,s),l!==n&&E(l),l=f}l!==n&&E(l),r.fillStyle="#404040",r.fillRect(0,0,i,s);const u=It(n),d=u.getContext("2d").getImageData(0,0,i,s).data;let x=!0;for(let m=0;x&&m<d.length;m+=4)x=d[m]>=250;const g={color:await at(o,"image/jpeg",.93),alpha:x?null:await at(u,"image/png"),dirt:a?await $e(t,e,o,u,a):[]};return E(o),E(u),g}async function be(t){const e=G(t.naturalWidth,t.naturalHeight);e.getContext("2d").drawImage(t,0,0);const a=await Pt({index:0,canvas:e,x:0,y:0,w:1,h:1},{x:0,y:0,w:1,h:1},null);return E(e),{color:a.color,alpha:a.alpha}}async function $e(t,e,a,n,i){const s=Math.max(1,a.width>>1),o=Math.max(1,a.height>>1),r=f=>{const w=G(s,o).getContext("2d",{willReadFrequently:!0});f(w);const{data:$}=w.getImageData(0,0,s,o);return E(w.canvas),$},l=r(f=>f.drawImage(a,0,0,s,o)),u=r(f=>f.drawImage(n,0,0,s,o)),d=new Float32Array(s*o);for(let f=0;f<d.length;f++){const w=(l[f*4]+l[f*4+1]+l[f*4+2])/765;d[f]=u[f*4]*i.level*(w<.5?1:(1-w)/w)}const x=s/t.w,g=o/t.h,m=[];for(let f=0;f<J;f++){const w=r(y=>{y.setTransform(x,0,0,g,-t.x*x,-t.y*g),y.transform(...le(e,i.picture,t.index,f)),y.drawImage(i.picture,-i.picture.width/2,-i.picture.height/2)}),$=G(s,o),h=$.getContext("2d"),c=h.createImageData(s,o);for(let y=0;y<d.length;y++)c.data[y*4]=c.data[y*4+1]=c.data[y*4+2]=d[y]*Math.max(0,1-w[y*4]/127.5),c.data[y*4+3]=255;h.putImageData(c,0,0),m.push(await at($,"image/jpeg",.85)),E($)}return m}function Tt(t){return new Promise(e=>{const a=new Image;a.onload=()=>e(a),a.onerror=()=>e(null),window.setTimeout(()=>e(null),8e3),a.src=t})}async function Me(t){const e=await Tt("/viewer/grunge.webp");if(!e)return null;const a=document.createElement("canvas");return a.width=2048,a.height=Math.round(e.naturalHeight*2048/e.naturalWidth),a.getContext("2d").drawImage(e,0,0,a.width,a.height),{picture:a,level:t}}const ve=()=>Tt("/viewer/table-stamp.webp"),Se={Rosa:[230,111,177],Azul:[66,97,161],Acento:[154,15,248]},je={Rosa:2e-4,Azul:4e-4,Acento:6e-4},et=(t,e,a,n,i)=>({ink:t,at:[[e-n/2,a+i/2],[e+n/2,a+i/2],[e+n/2,a-i/2],[e-n/2,a-i/2]]}),_t=(t,e,a,n)=>({ink:t,at:Array.from({length:20},(i,s)=>[e+Math.cos(s*Math.PI/10)*n,a-Math.sin(s*Math.PI/10)*n])}),ke=(t,e,a,n,i)=>Array.from({length:28},(s,o)=>{const r=(l,u)=>[e+Math.cos(l*Math.PI/14)*u,a-Math.sin(l*Math.PI/14)*u];return{ink:t,at:[r(o,n-i/2),r(o,n+i/2),r(o+1,n+i/2),r(o+1,n-i/2)]}}),pt=(t,e)=>[...t.map(a=>({ink:"Rosa",at:a.at.map(([n,i])=>[n+e,i+e*.7])})),...t];function Et(t,e,a,n){return[...pt([...ke("Azul",t,e,a,n),et("Azul",t,e,a*3.4,n),et("Azul",t,e,n,a*3.4)],n*.9),_t("Acento",t,e,a*.34)]}function Dt(t){const e=Math.max(t.width,t.height),a=e*.02,n=e*.004,i=e*.05,s=e*.018,o=Math.min(t.width/2,Math.max(t.foot,e*.25))+a,r=Math.max(...t.planes.map(d=>d.z))+a,l=(d,x,g)=>[et("Azul",d*(o+s+i/2),x,i,n),et("Azul",d*o,x+g*(s+i/2),n,i)],u=e*.126;return{front:[...pt([...l(-1,r,1),...l(1,r,1)],n*.9),...Et(o-e*.045,r+e*.045,e*.014,n*.8)],back:pt([...l(-1,-a,-1),...l(1,-a,-1)],n*.9),tick:[-1,1].map(d=>et("Azul",d*(o+s+i*.2),0,i*.4,n*.7)),stamp:{x:-o+e*.02+u/2,z:r+e*.055,w:u,h:u*.638,turn:.035},half:o,margin:a}}function ra(t){const e=Dt(t),a=Math.min(...t.planes.map(r=>r.z)),n=Math.max(...t.planes.map(r=>r.z)),i=Math.max(t.width,t.height)*.0045,s=[];for(let r=-Math.floor(e.half/.05)*.05;r<=e.half;r+=.05)for(let l=-Math.floor((e.margin-a)/.05)*.05;l<=n+e.margin;l+=.05)Math.hypot(r,l)>.03&&s.push(_t("Azul",r,l,i*.6));const o=r=>({...r,at:r.at.map(([l,u])=>[l,u+a])});return[...s,...e.front.slice(0,8),...e.back.map(o),...Et(0,0,.014,i)]}const Oe=Uint32Array.from({length:256},(t,e)=>{let a=e;for(let n=0;n<8;n++)a=a&1?3988292384^a>>>1:a>>>1;return a}),Ae=t=>{let e=-1;for(let a=0;a<t.length;a++)e=Oe[(e^t[a])&255]^e>>>8;return~e>>>0};function Ce(t){const e=[],a=[],n=new TextEncoder;let i=0;const s=(u,d,x,g,m,f,w)=>{const $=new Uint8Array(d+g.length+x),h=new DataView($.buffer),c=w?2:0;return h.setUint32(0,u,!0),w&&h.setUint16(4,20,!0),h.setUint16(4+c,20,!0),h.setUint16(12+c,23073,!0),h.setUint32(14+c,f,!0),h.setUint32(18+c,m.length,!0),h.setUint32(22+c,m.length,!0),h.setUint16(26+c,g.length,!0),h.setUint16(28+c,x,!0),$.set(g,d),x&&(h.setUint16(d+g.length,6534,!0),h.setUint16(d+g.length+2,x-4,!0)),$};for(const[u,d]of t){const x=n.encode(u),g=Ae(d);let m=(64-(i+30+x.length)%64)%64;m&&m<4&&(m+=64);const f=s(67324752,30,m,x,d,g,!1),w=s(33639248,46,0,x,d,g,!0);new DataView(w.buffer).setUint32(42,i,!0),e.push(f,d),a.push(w),i+=f.length+d.length}const o=a.reduce((u,d)=>u+d.length,0),r=new Uint8Array(22),l=new DataView(r.buffer);return l.setUint32(0,101010256,!0),l.setUint16(8,t.length,!0),l.setUint16(10,t.length,!0),l.setUint32(12,o,!0),l.setUint32(16,i,!0),new Blob([...e,...a,r],{type:"model/vnd.usdz+zip"})}const v=t=>Number(t.toFixed(6)).toString(),Rt=1e-4;function jt(t,e){const a=-t.w/2,n=t.w/2,i=-t.h/2,s=t.h/2,o=t.cx,r=t.cy-e.height/2,l=e.width/2,u=e.height/2,d=Rt,x=[[o+a,r+i],[o+n,r+i],[o+n,r+s],[o+a,r+s]],g=[[-l,-u],[-l+d,-u],[-l,-u+d],[l,u],[l-d,u],[l,u-d]],m=[...x,...x,...g],f=[[0,0],[1,0],[1,1],[0,1],[0,0],[1,0],[1,1],[0,1],...g.map(()=>[0,0])],w=m.map(($,h)=>h>=4&&h<8?"(0, 0, -1)":"(0, 0, 1)");return`def Mesh "Recorte" (
			prepend apiSchemas = ["MaterialBindingAPI"]
		)
		{
			uniform bool doubleSided = 0
			uniform token subdivisionScheme = "none"
			float3[] extent = [(${v(-l)}, ${v(-u)}, 0), (${v(l)}, ${v(u)}, 0)]
			int[] faceVertexCounts = [3, 3, 3, 3, 3, 3]
			int[] faceVertexIndices = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 8, 9, 10, 11, 12, 13]
			point3f[] points = [${m.map($=>`(${v($[0])}, ${v($[1])}, 0)`).join(", ")}]
			normal3f[] normals = [${w.join(", ")}] (
				interpolation = "vertex"
			)
			texCoord2f[] primvars:st = [${f.map($=>`(${$[0]}, ${$[1]})`).join(", ")}] (
				interpolation = "vertex"
			)
			rel material:binding = </Diorama/Materiales/M${t.layer}>
		}`}function ze(t,e,a,n){const i=t.cx,s=t.cy-e.height/2,o=e.width/2,r=e.height/2,l=Rt;return[1,-1].map(u=>{const d=v(u*n),g=[...[[i-t.w/2,s-t.h/2],[i+t.w/2,s-t.h/2],[i+t.w/2,s+t.h/2],[i-t.w/2,s+t.h/2]],[-o,-r],[-o+l,-r],[-o,-r+l],[o,r],[o-l,r],[o,r-l]];return`			def Mesh "${u>0?"Cara":"Dorso"}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${v(-o)}, ${v(-r)}, ${d}), (${v(o)}, ${v(r)}, ${d})]
				int[] faceVertexCounts = [3, 3, 3, 3]
				int[] faceVertexIndices = [${u>0?"0, 1, 2, 0, 2, 3, 4, 5, 6, 7, 8, 9":"0, 2, 1, 0, 3, 2, 4, 6, 5, 7, 9, 8"}]
				point3f[] points = [${g.map(m=>`(${v(m[0])}, ${v(m[1])}, ${d})`).join(", ")}]
				normal3f[] normals = [${g.map(()=>`(0, 0, ${u})`).join(", ")}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0)] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/Grunge${t.layer}_${a}>
			}`}).join(`
`)}function Ie(t,e){const a=Math.round(U/st);return(t+e+(Math.floor(t/J)%2&&t<a-J?t%J:0))%J}function Pe(t,e){const a=Math.round(U/st),n=[];for(let i=0;i<a;i++){const s=Ie(i,e)===t?"(1, 1, 1)":`(${ht}, ${ht}, ${ht})`;n.push([i*st,s],[(i+1)*st-1/q,s])}return n}const ht=1e-4;function Z(t,e,a){const n=`/Diorama/Materiales/${t}`,i=(s,o,r,l)=>`
			def Shader "${s}"
			{
				uniform token info:id = "UsdUVTexture"
				asset inputs:file = @texturas/${o}@
				float2 inputs:st.connect = <${n}/UV.outputs:result>
				token inputs:sourceColorSpace = "${r}"
				token inputs:wrapS = "clamp"
				token inputs:wrapT = "clamp"
				${l}
			}`;return`
		def Material "${t}"
		{
			token outputs:surface.connect = <${n}/Base.outputs:surface>
			def Shader "Base"
			{
				uniform token info:id = "UsdPreviewSurface"
				color3f inputs:diffuseColor = (0, 0, 0)
				color3f inputs:emissiveColor${e?`.connect = <${n}/Color.outputs:rgb>`:" = (0, 0, 0)"}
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
			}${e?i("Color",e,"sRGB","float3 outputs:rgb"):""}${a?i("Alfa",a,"raw","float outputs:r"):""}
		}`}const q=60,ct=(t,e,a)=>`${t} ${e}.timeSamples = { ${a.map(([n,i])=>`${v(n*q)}: ${i}`).join(", ")} }`;function Te(t,e){const a=[];for(let n=0;n<U*it;n++){const i=se(t,n),s=`(${v(i.x*e)}, ${v(i.y*e)}, 0)`;a.push([n/it,s],[(n+1)/it-1/q,s])}return a}const _e=(t,e)=>`
		def Material "${t}"
		{
			token outputs:surface.connect = </Diorama/Materiales/${t}/S.outputs:surface>
			def Shader "S"
			{
				uniform token info:id = "UsdPreviewSurface"
				color3f inputs:diffuseColor = (0, 0, 0)
				color3f inputs:emissiveColor = (${e})
				int inputs:useSpecularWorkflow = 1
				color3f inputs:specularColor = (0, 0, 0)
				float inputs:roughness = 1
				token outputs:surface
			}
		}`,Ut=t=>`Mota${Math.round(t*255)}`,Ee=t=>t<=.04045?t/12.92:((t+.055)/1.055)**2.4;function De(t,e){const a=t.outline.length,n=[...t.outline,...t.outline].map(([o,r])=>`(${v(o*t.r)}, ${v(r*t.r)}, 0)`),i=(o,r)=>Array.from({length:a-2},(l,u)=>r?[o,o+u+2,o+u+1]:[o,o+u+1,o+u+2]).flat(),s=de(t).map(o=>({t:o,...ue(t,o===U?U-1e-6:o)}));return`		def Xform "Mota${e}"
		{
			${ct("double3","xformOp:translate",s.map(o=>[o.t,`(${v(o.x)}, ${v(o.y)}, ${v(t.z)})`]))}
			${ct("double3","xformOp:scale",s.map(o=>[o.t,`(${v(o.size)}, ${v(o.size)}, ${v(o.size)})`]))}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:scale"]
			def Mesh "G" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${v(-2*t.r)}, ${v(-2*t.r)}, 0), (${v(2*t.r)}, ${v(2*t.r)}, 0)]
				int[] faceVertexCounts = [${Array(2*(a-2)).fill(3).join(", ")}]
				int[] faceVertexIndices = [${[...i(0,!1),...i(a,!0)].join(", ")}]
				point3f[] points = [${n.join(", ")}]
				normal3f[] normals = [${n.map((o,r)=>r<a?"(0, 0, 1)":"(0, 0, -1)").join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${Ut(t.grey)}>
			}
		}`}const Bt={Papel:[255,255,255],Canto:[212,212,212],Tinta:[26,26,26],Gris:[140,140,140],Claro:[205,205,205],Morado:[154,15,249],Lavanda:[241,228,255],...Se},X=4;function Re(){const t=document.createElement("canvas");t.width=t.height=256;const e=t.getContext("2d");return Object.values(Bt).forEach((a,n)=>{e.fillStyle=`rgb(${a.join(",")})`,e.fillRect(n%X*64,Math.floor(n/X)*64,64,64)}),at(t,"image/jpeg",1)}function gt(t,e){const a=e.flatMap(r=>r.at),n=r=>`(${r.map(v).join(", ")})`,i=r=>{const l=Object.keys(Bt).indexOf(r);return`(${(l%X+.5)/X}, ${1-(Math.floor(l/X)+.5)/X})`};let s=0;const o=e.flatMap(r=>{const l=s;return s+=r.at.length,Array.from({length:r.at.length-2},(u,d)=>[l,l+d+1,l+d+2]).flat()});return`			def Mesh "${t}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [${n([0,1,2].map(r=>Math.min(...a.map(l=>l[r]))))}, ${n([0,1,2].map(r=>Math.max(...a.map(l=>l[r]))))}]
				int[] faceVertexCounts = [${Array(o.length/3).fill(3).join(", ")}]
				int[] faceVertexIndices = [${o.join(", ")}]
				point3f[] points = [${a.map(n).join(", ")}]
				normal3f[] normals = [${e.flatMap(r=>r.at.map(()=>n(r.up))).join(", ")}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [${e.flatMap(r=>r.at.map(()=>i(r.paint))).join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/Tintas>
			}`}const L=(t,e,a="")=>`		def Xform "${t}"
		{
			double3 xformOp:translate = (${e.map(v).join(", ")})
			uniform token[] xformOpOrder = ["xformOp:translate"]
${a}
		}`,xt=(t,e,a="")=>`		def Xform "${t}"
		{
			double3 xformOp:translate = (0, 0, 0)
			float3 xformOp:rotateXYZ = (${e?180:0}, 0, 0)
			double3 xformOp:scale = ${e?"(0.01, 0.01, 0.01)":"(1, 1, 1)"}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:rotateXYZ", "xformOp:scale"]
${a}
		}`,mt=(t,e=0)=>gt("Tinta",t.map(a=>({paint:a.ink,up:[0,1,0],at:a.at.map(([n,i])=>[n,e+je[a.ink],i])}))),Q=9e-4;function Ft(t,e,a,n){const i=[0,1,2].map(o=>v(Math.min(...a.map(r=>r[o])))),s=[0,1,2].map(o=>v(Math.max(...a.map(r=>r[o]))));return`			def Mesh "${t}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${i.join(", ")}), (${s.join(", ")})]
				int[] faceVertexCounts = [3, 3]
				int[] faceVertexIndices = [0, 1, 2, 0, 2, 3]
				point3f[] points = [${a.map(o=>`(${o.map(v).join(", ")})`).join(", ")}]
				normal3f[] normals = [(0, 1, 0), (0, 1, 0), (0, 1, 0), (0, 1, 0)] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [${n.map(o=>`(${o.map(v).join(", ")})`).join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${e}>
			}`}const Ue=(t,e)=>Ft("Mancha",`Sombra${e}`,[[t.x,Q,t.z+t.d],[t.x+t.w,Q,t.z+t.d],[t.x+t.w,Q,t.z],[t.x,Q,t.z]],[[0,0],[1,0],[1,1],[0,1]]);function Be(t){const e=Math.cos(t.turn),a=Math.sin(t.turn);return Ft("Sello","Sello",[[-1,1],[1,1],[1,-1],[-1,-1]].map(([n,i])=>{const s=n*t.w/2,o=i*t.h/2;return[t.x+s*e+o*a,Q+6e-4,t.z-s*a+o*e]}),[[0,0],[1,0],[1,1],[0,1]])}const F=[.35,1,2,3.2],Wt=1;function yt(t,e){const a=Math.max(...t.planes.map(n=>n.z));return{...t,planes:t.planes.map(n=>({...n,z:a-(a-n.z)*e}))}}const rt=(t,e,a,n,i)=>[[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]].flatMap(([s,o,r])=>Array.from({length:13},(l,u)=>{const d=(r+u/12)*Math.PI/2;return[t+s*(a/2-i)+Math.cos(d)*i,e+o*(n/2-i)+Math.sin(d)*i]}));function kt(t,e,a){for(const[n,i]of[[e,1],[a,-1]])t=t.flatMap((s,o)=>{const r=t[(o+1)%t.length],l=(s[0]-n)*i>=0,u=(r[0]-n)*i>=0,d=(n-s[0])/(r[0]-s[0]);return[...l?[s]:[],...l!==u?[[n,s[1]+(r[1]-s[1])*d]]:[]]});return t}function Fe(t,e){const a=e*.13/2,n=e*.36/2,i=e*.04,s=e*(.085+t*.05);return["Claro","Gris","Tinta"].map((o,r)=>{const l=(r-1)*s,u=(1-r)*s*.12;return{paint:o,up:2.4+r*.3,at:[[l-a,u-n-i],[l+a,u-n+i],[l+a,u+n+i],[l-a,u+n-i]]}})}function We(t,e,a,n,i){const s=Math.max(t.width,t.height),o=Math.min(.05,Math.max(.024,s*.068)),r=o*.08,l=F.length,u=o+r*2,d=o*l+r*2,x=Math.PI/6,g=Math.cos(x),m=Math.sin(x),f=o*.025,w=u/2+f,$=Math.max(...t.planes.map(k=>k.z))+s*.09+u+(a&&a.half<s*.32?s*.1:0),h=k=>[(k-(l-1)/2)*o,w*m,$-w*g],c=(k,p,O,z=!1)=>({paint:k,up:[0,z?-g:g,z?-m:m],at:(z?[...p].reverse():p).map(([P,H])=>[P,H*m+O/1e3*g,-H*g+O/1e3*m])}),y=k=>{const p=-h(k)[0],O=k?-o/2:-d,z=k<l-1?o/2:d,P=kt(rt(p,0,d+f*2,u+f*2,u/2+f),O,z);return gt("G",[c("Canto",P,0),c("Canto",P,0,!0),c("Papel",kt(rt(p,0,d,u,u/2),O,z),.3),...Fe(k,o).map(H=>c(H.paint,H.at,H.up))])},M=rt(0,0,o,o,o/2),C=rt(0,0,o*.88,o*.88,o*.44),I=gt("G",[c("Lavanda",C,1.5),...M.map((k,p)=>{const O=(p+1)%M.length;return c("Morado",[k,M[O],C[O],C[p]],1.8)})]),S=k=>Math.min(...yt(t,k).planes.map(p=>p.z)),D=[...F.map((k,p)=>L(`Mando${p}`,h(p),y(p))),L("Elegido",h(Wt),I),...F.flatMap((k,p)=>[L(`Sitio${p}`,h(p)),...a?[L(`Meta${p}_Fondo`,[0,0,S(k)])]:[],...yt(t,k).planes.map(O=>L(`Meta${p}_${O.layer}`,[0,t.height/2,O.z]))]),...n?[xt("SombraSi",!1),xt("SombraNo",!0)]:[]],T=`				def Preliminary_Trigger "Empezar"
				{
					token info:id = "SceneTransition"
					token type = "enter"
				}`,j=(k,p,O)=>`rel actions = [${O.join(", ")}]
					token info:id = "Group"
					bool loops = ${p?1:0}
					int performCount = ${p?0:1}
					token type = "${k}"`,A=(k,p,O,z,P)=>`					def Preliminary_Action "${k}"
					{
						rel affectedObjects = <${e}/${p}>
						double duration = ${z}
						token easeType = "${P}"
						token info:id = "Transform"
						token type = "absolute"
						rel xformTarget = <${e}/${O}>
					}`,R=i.map((k,p)=>`			def Preliminary_Behavior "Vida${p}"
			{
				rel triggers = [<${e}/Behaviors/Vida${p}/Empezar>]
				rel actions = <${e}/Behaviors/Vida${p}/Bucle>
				uniform bool exclusive = 0
${T}
				def Preliminary_Action "Bucle"
				{
					${j("serial",!0,[`<${e}/Behaviors/Vida${p}/Bucle/Animar>`])}
					def Preliminary_Action "Animar"
					{
						rel affectedObjects = <${e}/${k}>
						double start = 0
						double duration = ${U}
						double animationSpeed = 1
						bool reversed = 0
						bool reverses = 0
						token info:id = "StartAnimation"
						token multiplePerformOperation = "allow"
					}
				}
			}`),B=n?F.map((k,p)=>{const O=`${e}/Behaviors/Sombrear${p}`;return`			def Preliminary_Behavior "Sombrear${p}"
			{
				rel triggers = [<${O}/Toque>]
				rel actions = <${O}/Todas>
				uniform bool exclusive = 0
				def Preliminary_Trigger "Toque"
				{
					rel affectedObjects = <${e}/Mando${p}>
					token info:id = "TapGesture"
				}
				def Preliminary_Action "Todas"
				{
					${j("parallel",!1,F.map((z,P)=>`<${O}/Todas/Cambiar${P}>`))}
${F.map((z,P)=>A(`Cambiar${P}`,`Sombra${P}`,p===P?"SombraSi":"SombraNo",.01,"none")).join(`
`)}
				}
			}`}):[],W=F.map((k,p)=>{const O=`${e}/Behaviors/Separar${p}`,z=[...t.planes.map(P=>[`Mover${P.layer}`,`Capa${P.layer}`,`Meta${p}_${P.layer}`,.6]),...a?[["MoverFondo","MarcasFondo",`Meta${p}_Fondo`,.6]]:[],["Elegir","Elegido",`Sitio${p}`,.25]];return`			def Preliminary_Behavior "Separar${p}"
			{
				rel triggers = [<${O}/Toque>]
				rel actions = <${O}/Todas>
				uniform bool exclusive = 1
				def Preliminary_Trigger "Toque"
				{
					rel affectedObjects = <${e}/Mando${p}>
					token info:id = "TapGesture"
				}
				def Preliminary_Action "Todas"
				{
					${j("parallel",!1,z.map(P=>`<${O}/Todas/${P[0]}>`))}
${z.map(P=>A(...P,"inout")).join(`
`)}
				}
			}`});return`${D.join(`
`)}
		def Scope "Behaviors"
		{
${[...R,...W,...B].join(`
`)}
		}`}async function Le(t,e,a){const n=Math.max(e.width,e.height),i=t.some(c=>c.dirt.length),s=a.wiggle||i||a.motes.length>0,o=a.shadow?a.buttons?F.map(a.shadow):[a.shadow(1)]:[],r=a.marks?Dt(e):null,l=Math.min(...e.planes.map(c=>c.z)),u=e.planes.map(c=>c.z).sort((c,y)=>c-y),d=Math.min(.004,...u.slice(1).map((c,y)=>c-u[y]).filter(c=>c>0)),x=Math.max(2e-4,d*.25*F[0]),g=c=>jt(c,e)+t[c.layer].dirt.map((y,M)=>`
		def Xform "Grunge${M}"
		{
			${ct("double3","xformOp:scale",Pe(M,c.layer))}
			uniform token[] xformOpOrder = ["xformOp:scale"]
${ze(c,e,M,x)}
		}`).join(""),m=a.buttons?"/Diorama/Scenes/Scene":"/Diorama",f=`${e.planes.map(c=>`	def Xform "Capa${c.layer}"
	{
		double3 xformOp:translate = (0, ${v(e.height/2)}, ${v(c.z)})
		uniform token[] xformOpOrder = ["xformOp:translate"]
		${a.wiggle||i?`def Xform "Wiggle"
		{
			${a.wiggle?ct("double3","xformOp:translate",Te(a.layerIndex(c.layer),n)):"double3 xformOp:translate = (0, 0, 0)"}
			uniform token[] xformOpOrder = ["xformOp:translate"]
			${g(c)}
		}`:jt(c,e)}
${r?mt(r.tick,-e.height/2):""}
	}`).join(`
`)}
${a.motes.length?L("Motas",[0,0,0],a.motes.map(De).join(`
`)):""}
${o.map((c,y)=>xt(`Sombra${y}`,a.buttons&&y!==Wt,Ue(c,y))).join(`
`)}
${r?L("MarcasFrente",[0,0,0],mt(r.front)+(a.stamp?`
`+Be(r.stamp):""))+`
`+L("MarcasFondo",[0,0,l],mt(r.back)):""}
${a.buttons?We(e,m,r,o.length>0,[...a.wiggle||i?e.planes.map(c=>`Capa${c.layer}/Wiggle`):[],...a.motes.length?["Motas"]:[]]):""}`,w=`#usda 1.0
(
	customLayerData = {
		string creator = "Diorame"
	}
	defaultPrim = "Diorama"
	metersPerUnit = 1
	upAxis = "Y"${s?`
	startTimeCode = 0
	endTimeCode = ${U*q}
	timeCodesPerSecond = ${q}
	framesPerSecond = ${q}`:""}
)

def Xform "Diorama" (
	kind = "component"
)
{
	def Scope "Materiales"
	{${e.planes.map(c=>Z(`M${c.layer}`,`color${c.layer}.jpg`,t[c.layer].alpha?`alfa${c.layer}.png`:null)).join("")}${[...new Set(a.motes.map(c=>c.grey))].map(c=>_e(Ut(c),Array(3).fill(v(Ee(c))).join(", "))).join("")}${e.planes.flatMap(c=>t[c.layer].dirt.map((y,M)=>Z(`Grunge${c.layer}_${M}`,null,`grunge${c.layer}_${M}.jpg`))).join("")}${o.map((c,y)=>Z(`Sombra${y}`,null,`sombra${y}.png`)).join("")}${r&&a.stamp?Z("Sello","sello.jpg","sello.png"):""}${r||a.buttons?Z("Tintas","tintas.jpg",null):""}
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
${f}
		}
	}`:f}
}
`,$=async c=>new Uint8Array(await c.arrayBuffer()),h=[["diorama.usda",new TextEncoder().encode(w)]];for(const c of e.planes){h.push([`texturas/color${c.layer}.jpg`,await $(t[c.layer].color)]);const y=t[c.layer].alpha;y&&h.push([`texturas/alfa${c.layer}.png`,await $(y)]);for(const[M,C]of t[c.layer].dirt.entries())h.push([`texturas/grunge${c.layer}_${M}.jpg`,await $(C)])}for(const[c,y]of o.entries()){const M=It(y.canvas);E(y.canvas),h.push([`texturas/sombra${c}.png`,await $(await at(M,"image/png"))]),E(M)}return(r||a.buttons)&&h.push(["texturas/tintas.jpg",await $(await Re())]),r&&a.stamp&&h.push(["texturas/sello.jpg",await $(a.stamp.color)],["texturas/sello.png",await $(a.stamp.alpha)]),Ce(h)}const Ne=.45,Ve=.5,Ge=20;async function He(t,e,a){const n=await oe(t,a),i=ie(t),[s,o]=await Promise.all([e.grunge?Me(i.grunge):null,ve()]);try{const r=[],l=n.layers.length>1;for(const d of n.layers){if(!a())throw new Error("superseded");r.push(await Pt(d,n.box,s))}const u=fe(n,Ne,Ve);return await Le(r,u,{wiggle:e.wiggle,layerIndex:d=>n.layers[d].index,motes:e.particles?ce(u,i.motes,he(i.motes)):[],buttons:l&&u.depth>0,marks:!0,stamp:o?await be(o):null,shadow:e.shadow?d=>we(n,yt(u,d),512,ge(Ge)):null})}finally{zt(n.layers),s&&E(s.picture)}}let N=null;async function Xe(t,e,a){const n=JSON.stringify(e);if(!N||N.project!==t||N.choice!==n){const s=await He(t,e,a);if(!a())throw new Error("superseded");N&&URL.revokeObjectURL(N.url),N={project:t,choice:n,url:URL.createObjectURL(s)}}const{url:i}=N;return()=>{const s=document.createElement("a");s.rel="ar",s.href=i,s.download="diorama.usdz",s.append(document.createElement("img")),s.style.display="none",document.body.append(s),s.click(),window.setTimeout(()=>s.remove(),1e3)}}const Ye={look:"viewer.table.hint.look",help:"viewer.table.hint.help",tap:"viewer.table.hint.tap",plain:"viewer.table.hint.plain",on:"viewer.table.hint.on",adrift:"viewer.table.hint.adrift"},qe=[{key:"grunge",icon:"fx-grunge",label:"fx.texture.grunge.label"},{key:"particles",icon:"fx-particles",label:"fx.atmosphere.particles.label"},{key:"wiggle",icon:"fx-wiggle",label:"fx.atmosphere.stopMotion.label"},{key:"shadow",icon:"table-shadow",label:"viewer.table.shadow"}],Ke=7e3,Ze=_.forwardRef(function({shown:e,hint:a,bare:n,pick:i,measures:s,onPick:o,onSize:r,onSpread:l,onDrop:u,onAgain:d,onExit:x},g){const{t:m,language:f}=Ot(),[w,$]=_.useState(!1),[h,c]=_.useState(!1),[y,M]=_.useState(!1);_.useEffect(()=>{if(M(!1),$(!1),a!=="on")return;const j=window.setTimeout(()=>M(!0),Ke);return()=>window.clearTimeout(j)},[a]);const C=a==="on"||a==="adrift",I=a==="tap"||a==="plain",S=b.jsx("span",{role:"status",style:{font:`500 14px/1.4 ${Xt.manrope}`,color:Ht.white,textShadow:"0 1px 6px rgba(0,0,0,0.8)",textAlign:"center",maxWidth:340},children:m(Ye[a])}),D=j=>j<1?`${Math.round(j*100)} cm`:`${j.toLocaleString(f,{minimumFractionDigits:1,maximumFractionDigits:1})} m`,T=(j,A,R,B,W,k,p,O)=>b.jsxs("label",{style:{...ut,flex:1,minWidth:0,cursor:"default"},children:[b.jsx(V,{name:A,size:18}),b.jsx("input",{type:"range","aria-label":j,"aria-valuetext":p,title:j,min:B,max:W,step:k,value:R,onChange:z=>O(Number(z.target.value)),style:{flex:1,minWidth:0,touchAction:"pan-x"}}),b.jsx("span",{style:{minWidth:52,textAlign:"right",fontVariantNumeric:"tabular-nums"},children:p})]});return b.jsxs("div",{ref:g,"data-table-overlay":"",style:{position:"fixed",inset:0,zIndex:3,display:e?"block":"none",touchAction:"none",userSelect:"none",WebkitUserSelect:"none"},children:[!n&&b.jsxs(b.Fragment,{children:[b.jsxs("div",{style:{position:"absolute",top:"max(12px, env(safe-area-inset-top))",left:12,right:12,display:"flex",justifyContent:"space-between"},children:[b.jsx(At,{onClick:x}),b.jsx("button",{type:"button","aria-expanded":w,"aria-label":m("viewer.fx"),title:m("viewer.fx"),onClick:()=>$(j=>!j),style:wt,children:b.jsx(V,{name:"sparkles",size:20})})]}),w&&b.jsx("div",{style:{position:"absolute",top:"calc(max(12px, env(safe-area-inset-top)) + 52px)",right:12,display:"grid",gap:8},children:qe.map(j=>b.jsxs("button",{type:"button","aria-pressed":i[j.key],onClick:()=>o({...i,[j.key]:!i[j.key]}),style:{...i[j.key]?Y:ut,justifyContent:"flex-start"},children:[b.jsx(V,{name:j.icon,size:18}),m(j.label)]},j.key))}),b.jsxs("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",flexDirection:"column",alignItems:"center",gap:10},children:[!y&&S,C&&b.jsxs("div",{style:{width:"100%",maxWidth:420,display:"grid",gap:10},children:[h&&b.jsx("div",{style:{display:"flex"},children:T(m("viewer.table.spread"),"layers",Math.min(2,s.spread),0,2,.01,D(s.spread*s.size),l)}),b.jsxs("div",{style:{display:"flex",gap:8},children:[T(m("viewer.table.size"),"maximize",Math.min(2,s.size),.1,2,.01,D(s.size),r),b.jsx("button",{type:"button","aria-expanded":h,"aria-label":m("viewer.table.spread"),title:m("viewer.table.spread"),onClick:()=>c(j=>!j),style:h?{...Y,width:44,padding:0}:wt,children:b.jsx(V,{name:"layers",size:20})})]})]}),I&&b.jsxs("button",{type:"button",onClick:u,style:Y,children:[b.jsx(V,{name:"table",size:18}),m("viewer.table.drop")]}),C&&b.jsxs("button",{type:"button",onClick:d,style:ut,children:[b.jsx(V,{name:"target",size:18}),m("viewer.table.again")]})]})]}),n&&a==="adrift"&&b.jsx("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",justifyContent:"center"},children:S})]})}),Je={empty:"viewer.table.empty",failed:"viewer.table.failed",camera:"viewer.table.camera",unavailable:"viewer.send.unavailable",unsupported:"viewer.table.unsupported"};function Qe({project:t,fx:e,shadow:a,way:n,arrived:i,onClose:s}){const{t:o}=Ot(),[r,l]=_.useState(n?"making":"unsupported"),[u,d]=_.useState(0),[x,g]=_.useState(()=>({grunge:e.grunge,wiggle:e.wiggle,particles:e.particles,shadow:a})),[m,f]=_.useState("look"),[w,$]=_.useState(!1),[h,c]=_.useState({size:0,spread:0}),y=_.useRef(null),M=_.useRef(null),C=_.useRef(null),I=_.useRef(!1),S=_.useRef(s);S.current=s;const D=_.useCallback(async()=>{if(!(!M.current||I.current)){I.current=!0;try{await M.current(),K.tableOpened(n)}catch(A){console.warn("[table] camera",A),l("camera"),K.tableFailed("camera")}finally{I.current=!1}}},[n]);_.useEffect(()=>{if(!n){K.tableFailed("unsupported");return}let A=!1,R=()=>{};const B=()=>!A,W=()=>{const p=C.current;p&&c({size:p.sizeNow(),spread:p.spreadNow()})};return(async()=>{if(n==="apple"){const z=await Xe(t,x,B);M.current=async()=>{z(),S.current()};return}const{prepareArTable:p}=await Yt(async()=>{const{prepareArTable:z}=await import("./arTable-GNJncJQX.js");return{prepareArTable:z}},__vite__mapDeps([0,1,2,3,4,5,6,7])).catch(()=>{throw new Error("unavailable")}),O=await p(t,x,B);R=O.free,M.current=async()=>{$(!1),C.current=await O.open(y.current,{onHint:f,onResized:W,onTapped:()=>$(z=>!z),onEnd:z=>{C.current=null,z&&K.tablePlaced(),A||S.current()}}),W(),l("open")}})().then(()=>{A||(l("ready"),!i&&navigator.userActivation?.isActive&&D())}).catch(p=>{if(A)return;const O=p instanceof Error?p.message:"",z=O===ft?"empty":O==="unavailable"?"unavailable":"failed";console.warn("[table]",p),l(z),K.tableFailed(z==="failed"?"making":z)}),()=>{A=!0,C.current?.end(),M.current=null,R()}},[u]);const T=r==="making"||r==="ready"||r==="open"?null:Je[r],j=A=>{g(A),C.current?.setPick(A)};return b.jsxs(b.Fragment,{children:[r!=="open"&&b.jsx("div",{role:"dialog","aria-modal":"true","aria-label":o("viewer.table.button"),style:{...qt,zIndex:2},children:b.jsxs("div",{style:Kt,children:[b.jsxs("div",{style:{display:"flex",alignItems:"center",gap:8},children:[b.jsx("strong",{role:T?"alert":"status",style:{flex:1,fontSize:T?14:17},children:o(T??(i?"viewer.table.arrived":r==="making"?"viewer.table.making":"viewer.table.ready"))}),!i&&b.jsx(At,{onClick:s})]}),!T&&(i||r==="ready")&&b.jsx("span",{children:o("viewer.table.where")}),!T&&(i||r==="ready")&&b.jsxs("button",{type:"button",disabled:r!=="ready",onClick:()=>void D(),style:{...Y,opacity:r==="ready"?1:.55},children:[b.jsx(V,{name:"table",size:18}),o(r==="ready"?"viewer.table.button":"viewer.table.making")]}),r==="camera"&&b.jsx("button",{type:"button",onClick:()=>void D(),style:Y,children:o("viewer.receive.retry")}),r==="failed"&&b.jsx("button",{type:"button",onClick:()=>{l("making"),d(A=>A+1)},style:Y,children:o("viewer.receive.retry")}),r==="unavailable"&&b.jsx(Zt,{}),i&&b.jsx("button",{type:"button",onClick:s,style:Jt,children:o("viewer.table.justLook")}),!T&&b.jsx("span",{style:Qt,children:o("viewer.table.private")})]})}),n==="android"&&b.jsx(Ze,{ref:y,shown:r==="open",hint:m,bare:w,pick:x,measures:h,onPick:j,onSize:A=>{C.current?.size(A),c(R=>({...R,size:A}))},onSpread:A=>{C.current?.spread(A),c(R=>({...R,spread:A}))},onDrop:()=>C.current?.drop(),onAgain:()=>C.current?.again(),onExit:()=>C.current?.end()})]})}const ia=Object.freeze(Object.defineProperty({__proto__:null,default:Qe},Symbol.toStringTag,{value:"Module"}));export{st as G,Se as I,U as L,je as R,Ve as T,it as W,ra as a,Ne as b,ge as c,E as d,Ge as e,ce as f,le as g,he as h,Dt as i,oe as j,ie as k,fe as l,ue as m,Me as n,ve as o,ia as p,zt as r,we as s,se as w};
