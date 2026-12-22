const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/arTable-DJeWtxVu.js","assets/three-DzOb8X1e.js","assets/index-B_nQHsq1.js","assets/react-Dp8UUQdH.js","assets/index-D7UyP7gv.css","assets/sendLazy-a6ZgIW0P.js","assets/diorRender-DiYhWm-H.js","assets/viewerEngine-CX3uV8G1.js"])))=>i.map(i=>d[i]);
import{x as Gt,y as Xt,J as Yt,K as qt,u as bt,I as H,T as Kt,o as Zt,d as K,_ as Jt}from"./index-B_nQHsq1.js";import{j as w,r as P}from"./react-Dp8UUQdH.js";import{c as Ct,d as $t,C as dt,S as Y,b as Qt,g as te,U as ee,k as ae,j as ne,h as oe,i as re}from"./sendLazy-a6ZgIW0P.js";import{stateOf as zt,byZ as ie}from"./diorRender-DiYhWm-H.js";import{l as nt,d as se,e as le}from"./viewerEngine-CX3uV8G1.js";const pt="nothing to stand",ot=24,Mt=2048,ce=16e6;async function ue(t,e=()=>!0,a=ce){const n={...zt(t),isOnionSkinEnabled:!1,isAnimationMode:!1};await Gt(n.images);const i=ie(n.shapes),s=[...i.keys()].sort((d,c)=>c-d),o=n.format?.rect??null,r=[];for(const d of s){if(n.hiddenLayers.includes(nt(d)))continue;const c=Xt(i.get(d));if(!c)continue;let x=c.minX-ot,S=c.minY-ot,I=c.maxX+ot,A=c.maxY+ot;o&&(x=Math.max(x,o.x),S=Math.max(S,o.y),I=Math.min(I,o.x+o.w),A=Math.min(A,o.y+o.h)),I-x>=1&&A-S>=1&&r.push({z:d,x,y:S,w:I-x,h:A-S})}if(!r.length)throw new Error(pt);const l=Math.sqrt(a/r.reduce((d,c)=>d+c.w*c.h,0)),u=Math.max(...r.map(d=>d.w*d.h)),h=d=>Math.min(l*Math.min(3,(u/(d.w*d.h))**.25),Mt/d.w,Mt/d.h),g=r.reduce((d,c)=>d+c.w*c.h*h(c)**2,0),p=Math.min(1,Math.sqrt(a/g)),f=[];for(const d of r){const c=h(d)*p,x=Math.max(1,Math.round(d.w*c)),S=Math.max(1,Math.round(d.h*c)),I=se({state:n,shapesByZ:i,sortedZs:s},d.z,s.map(nt).filter(A=>A!==nt(d.z)),d,x,S);if(f.push({index:nt(d.z),canvas:I,x:d.x,y:d.y,w:d.w,h:d.h}),await new Promise(A=>setTimeout(A,0)),!e())throw It(f),new Error("superseded")}if(de(f),!f.length)throw new Error(pt);const m=Math.min(...f.map(d=>d.x)),b=Math.min(...f.map(d=>d.y)),$={x:m,y:b,w:Math.max(...f.map(d=>d.x+d.w))-m,h:Math.max(...f.map(d=>d.y+d.h))-b};return{layers:f,box:$}}function It(t){for(const e of t)E(e.canvas)}const E=t=>{t.width=t.height=0};function de(t){for(let e=t.length-1;e>=0;e--){const a=t[e],n=a.canvas.width,i=a.canvas.height,s=a.canvas.getContext("2d").getImageData(0,0,n,i).data;let o=n,r=i,l=-1,u=-1;for(let f=0;f<i;f++)for(let m=0;m<n;m++)s[(f*n+m)*4+3]>12&&(m<o&&(o=m),m>l&&(l=m),f<r&&(r=f),u=f);if(l<0){E(a.canvas),t.splice(e,1);continue}o=Math.max(0,o-2),r=Math.max(0,r-2),l=Math.min(n,l+3),u=Math.min(i,u+3);const h=document.createElement("canvas");h.width=l-o,h.height=u-r,h.getContext("2d").drawImage(a.canvas,-o,-r),E(a.canvas),a.canvas=h;const g=a.w/n,p=a.h/i;a.x+=o*g,a.y+=r*p,a.w=h.width*g,a.h=h.height*p}}function Tt(t){const e=zt(t),a=le(e,{grunge:!0,particles:!0,wiggle:!0,vignette:!1});return{grunge:(a.grunge??.5)>=.8?.65:.35,motes:a.particles}}const B=12,st=4,lt=.4,ht={x:0,y:0};function he(t,e){return qt(`layer-${t}`,e%(B*st),.5,1,!1,1,ht,!0),{x:ht.x/800,y:ht.y/800}}function fe(t,e,a,n){const i=g=>{const p=Math.sin((n+a*7)*123.456+g)*1e4;return p-Math.floor(p)},s=Math.hypot(t.w,t.h),o=s*1.3/Math.min(e.width,e.height),r=i(1)*Math.PI*2,l=s*.13,u=o*(i(4)>.5?1:-1),h=o*(i(5)>.5?1:-1);return[Math.cos(r)*u,Math.sin(r)*u,-Math.sin(r)*h,Math.cos(r)*h,t.x+t.w/2+(i(2)-.5)*2*l,t.y+t.h/2+(i(3)-.5)*2*l]}const tt=1/14;function me(t,e,a){const n=Math.max(t.width,t.height),i=n/1400,s=t.width+n*.25,o=t.height+n*.12,r=t.depth+n*.35;return Yt(a).map((l,u)=>{const h=l.rotation,g=Math.cos(h),p=Math.sin(h),f=e.type==="circle"?Array.from({length:14},(m,b)=>[Math.cos(b*Math.PI/7),Math.sin(b*Math.PI/7)]):e.type==="square"?[[-1,-1],[1,-1],[1,1],[-1,1]]:l.strokeShape.map(m=>[m.x,m.y]);return{x:l.x/3e3*s,y:o/2+l.y/2e3*o,z:(l.z/2500+.5)*r,dx:l.vx*n*.5,dy:l.vy*n*.5+n*.03,r:l.r*e.size*i,grey:(l.shade<.5?Math.floor(l.shade*4)*30:195+Math.floor((l.shade-.5)*4)*40)/255,phase:u*.618034%1,outline:f.map(([m,b])=>[m*g-b*p,m*p+b*g])}})}function pe(t,e){const a=(e/B+t.phase)%1;return{x:t.x+t.dx*(a-.5),y:Math.max(t.r,t.y+t.dy*(a-.5)),size:Math.max(1e-4,Math.min(1,a/tt,(1-a)/tt))}}function ge(t){return[0,...[-t.phase+tt,1-t.phase-tt,1-t.phase-1e-4,1-t.phase,1-t.phase+tt].map(a=>a*B).filter(a=>a>0&&a<B),B]}const xe=t=>Math.round(40+70*t.intensity),vt=new WeakMap;function ye(t){let e=vt.get(t);if(e!==void 0)return e;e=0;const a=t.box.x+t.box.w/2,n=t.box.y+t.box.h*.75;for(const i of t.layers){if(i.y+i.h<n)continue;const s=document.createElement("canvas"),o=s.width=96,r=s.height=96,l=s.getContext("2d",{willReadFrequently:!0});l.drawImage(i.canvas,0,0,o,r);const u=l.getImageData(0,0,o,r).data;for(let h=0;h<o*r;h++)u[h*4+3]>60&&i.y+(Math.floor(h/o)+.5)/r*i.h>n&&(e=Math.max(e,Math.abs(i.x+(h%o+.5)/o*i.w-a)))}return vt.set(t,e),e}function we(t,e,a){const n=e/Math.max(t.box.w,t.box.h),i=t.layers.map(u=>u.index),s=Math.min(...i),o=Math.max(...i)-s,r=o?a*e:0;return{planes:t.layers.map((u,h)=>({layer:h,cx:(u.x+u.w/2-t.box.x-t.box.w/2)*n,cy:(t.box.y+t.box.h-u.y-u.h/2)*n,z:o?((u.index-s)/o-.5)*r:0,w:u.w*n,h:u.h*n})),width:t.box.w*n,height:t.box.h*n,depth:r,foot:ye(t)*n}}const St=.45,be=.73,$e=t=>({x:Math.sin(t*Math.PI/180)*St,z:-Math.cos(t*Math.PI/180)*St}),Me=[{from:-1,full:0,to:.07,blur:.011,weight:1},{from:0,full:.07,to:.4,blur:.03,weight:.72},{from:.07,full:.4,to:1.5,blur:.065,weight:.5}],ct=(t,e)=>{const a=document.createElement("canvas");return a.width=Math.max(1,Math.round(t)),a.height=Math.max(1,Math.round(e)),a},jt=new WeakMap;function Pt(t){let e=jt.get(t);if(!e){const a=Math.min(1,384/Math.max(t.width,t.height));e=ct(t.width*a,t.height*a);const n=e.getContext("2d");n.imageSmoothingQuality="high",n.drawImage(t,0,0,e.width,e.height),n.globalCompositeOperation="source-in",n.fillRect(0,0,e.width,e.height),jt.set(t,e)}return e}const ve=t=>({...t,layers:t.layers.map(e=>({...e,canvas:Pt(e.canvas)}))});function Se(t,e,a,n){const i=Math.max(e.width,e.height),s=i*.2,o=e.planes.map(c=>c.z),r=-e.width/2+Math.min(0,n.x)*e.height-s,l=e.width+Math.abs(n.x)*e.height+s*2,u=Math.min(...o)+Math.min(0,n.z)*e.height-s,h=Math.max(...o)+Math.max(0,n.z)*e.height+s-u,g=a/Math.max(l,h),p=Math.round(l*g),f=Math.round(h*g),m=new Float32Array(p*f).fill(1);for(const c of Me){const x=Math.max(1,Math.round(c.blur*i*g)),S=ct(p,f).getContext("2d",{willReadFrequently:!0});for(const k of e.planes){const _=Pt(t.layers[k.layer].canvas),D=ct(_.width,_.height),C=D.getContext("2d"),U=k.cy+k.h/2,z=y=>(U-y*i)/k.h*_.height;if((U-k.h)/i>c.to||U/i<c.from){E(D);continue}C.drawImage(_,0,0),C.globalCompositeOperation="destination-in";const R=C.createLinearGradient(0,z(c.to),0,z(c.from)),N=(c.to-c.full)/(c.to-c.from);R.addColorStop(0,"rgba(0,0,0,0)"),R.addColorStop(N,"#000"),R.addColorStop(1,c.from<0?"#000":"rgba(0,0,0,0)"),C.fillStyle=R,C.fillRect(0,0,D.width,D.height);const j=k.h/_.height*g;S.setTransform(k.w/_.width*g,0,-n.x*j,-n.z*j,(k.cx-k.w/2+n.x*U-r)*g,(k.z+n.z*U-u)*g),S.drawImage(D,0,0),E(D)}const I=S.getImageData(0,0,p,f).data;E(S.canvas);let A=new Float32Array(p*f);for(let k=0;k<A.length;k++)A[k]=I[k*4+3]/255;for(let k=0;k<3;k++)A=kt(kt(A,p,f,x),f,p,x);for(let k=0;k<A.length;k++)m[k]*=1-A[k]*c.weight*be}const b=ct(p,f),$=b.getContext("2d"),d=$.createImageData(p,f);for(let c=0;c<m.length;c++)d.data[c*4+3]=(1-m[c])*255;return $.putImageData(d,0,0),{canvas:b,x:r,z:u,w:l,d:h}}function kt(t,e,a,n){const i=new Float32Array(e*a),s=2*n+1;for(let o=0;o<a;o++){let r=0;const l=o*e;for(let u=0;u<=n&&u<e;u++)r+=t[l+u];for(let u=0;u<e;u++)i[u*a+o]=r/s,u+n+1<e&&(r+=t[l+u+n+1]),u-n>=0&&(r-=t[l+u-n])}return i}const J=3,V=(t,e)=>{const a=document.createElement("canvas");return a.width=Math.max(1,t),a.height=Math.max(1,e),a},at=(t,e,a)=>new Promise((n,i)=>t.toBlob(s=>s?n(s):i(new Error("no memory for a texture")),e,a));function Et(t){const e=V(t.width,t.height),a=t.getContext("2d").getImageData(0,0,e.width,e.height),n=a.data;for(let i=0;i<n.length;i+=4)n[i]=n[i+1]=n[i+2]=n[i+3],n[i+3]=255;return e.getContext("2d").putImageData(a,0,0),e}async function _t(t,e,a){const n=t.canvas,i=n.width,s=n.height,o=V(i,s),r=o.getContext("2d");r.drawImage(n,0,0),r.globalCompositeOperation="destination-over";for(let f=0;f<5;f++)r.drawImage(f?o:n,0,0);let l=n;for(let f=2;f<=256&&Math.min(i,s)/f>=1;f*=2){const m=V(Math.round(i/f),Math.round(s/f)),b=m.getContext("2d");b.imageSmoothingQuality="high",b.drawImage(l,0,0,m.width,m.height);for(let $=0;$<3;$++){const d=V(m.width,m.height);d.getContext("2d").drawImage(m,0,0),b.drawImage(d,0,0),E(d)}r.drawImage(m,0,0,i,s),l!==n&&E(l),l=m}l!==n&&E(l),r.fillStyle="#404040",r.fillRect(0,0,i,s);const u=Et(n),h=u.getContext("2d").getImageData(0,0,i,s).data;let g=!0;for(let f=0;g&&f<h.length;f+=4)g=h[f]>=250;const p={color:await at(o,"image/jpeg",.93),alpha:g?null:await at(u,"image/png"),dirt:a?await ke(t,e,o,u,a):[]};return E(o),E(u),p}async function je(t){const e=V(t.naturalWidth,t.naturalHeight);e.getContext("2d").drawImage(t,0,0);const a=await _t({index:0,canvas:e,x:0,y:0,w:1,h:1},{x:0,y:0,w:1,h:1},null);return E(e),{color:a.color,alpha:a.alpha}}async function ke(t,e,a,n,i){const s=Math.max(1,a.width>>1),o=Math.max(1,a.height>>1),r=m=>{const b=V(s,o).getContext("2d",{willReadFrequently:!0});m(b);const{data:$}=b.getImageData(0,0,s,o);return E(b.canvas),$},l=r(m=>m.drawImage(a,0,0,s,o)),u=r(m=>m.drawImage(n,0,0,s,o)),h=new Float32Array(s*o);for(let m=0;m<h.length;m++){const b=(l[m*4]+l[m*4+1]+l[m*4+2])/765;h[m]=u[m*4]*i.level*(b<.5?1:(1-b)/b)}const g=s/t.w,p=o/t.h,f=[];for(let m=0;m<J;m++){const b=r(x=>{x.setTransform(g,0,0,p,-t.x*g,-t.y*p),x.transform(...fe(e,i.picture,t.index,m)),x.drawImage(i.picture,-i.picture.width/2,-i.picture.height/2)}),$=V(s,o),d=$.getContext("2d"),c=d.createImageData(s,o);for(let x=0;x<h.length;x++)c.data[x*4]=c.data[x*4+1]=c.data[x*4+2]=h[x]*Math.max(0,1-b[x*4]/127.5),c.data[x*4+3]=255;d.putImageData(c,0,0),f.push(await at($,"image/jpeg",.85)),E($)}return f}function Dt(t){return new Promise(e=>{const a=new Image;a.onload=()=>e(a),a.onerror=()=>e(null),window.setTimeout(()=>e(null),8e3),a.src=t})}async function Oe(t){const e=await Dt("/viewer/grunge.webp");if(!e)return null;const a=document.createElement("canvas");return a.width=2048,a.height=Math.round(e.naturalHeight*2048/e.naturalWidth),a.getContext("2d").drawImage(e,0,0,a.width,a.height),{picture:a,level:t}}const Ae=()=>Dt("/viewer/table-stamp.webp"),Ce={Rosa:[230,111,177],Azul:[66,97,161],Acento:[154,15,248]},ze={Rosa:2e-4,Azul:4e-4,Acento:6e-4},et=(t,e,a,n,i)=>({ink:t,at:[[e-n/2,a+i/2],[e+n/2,a+i/2],[e+n/2,a-i/2],[e-n/2,a-i/2]]}),Rt=(t,e,a,n)=>({ink:t,at:Array.from({length:20},(i,s)=>[e+Math.cos(s*Math.PI/10)*n,a-Math.sin(s*Math.PI/10)*n])}),Ie=(t,e,a,n,i)=>Array.from({length:28},(s,o)=>{const r=(l,u)=>[e+Math.cos(l*Math.PI/14)*u,a-Math.sin(l*Math.PI/14)*u];return{ink:t,at:[r(o,n-i/2),r(o,n+i/2),r(o+1,n+i/2),r(o+1,n-i/2)]}}),gt=(t,e)=>[...t.map(a=>({ink:"Rosa",at:a.at.map(([n,i])=>[n+e,i+e*.7])})),...t];function Ut(t,e,a,n){return[...gt([...Ie("Azul",t,e,a,n),et("Azul",t,e,a*3.4,n),et("Azul",t,e,n,a*3.4)],n*.9),Rt("Acento",t,e,a*.34)]}function Bt(t){const e=Math.max(t.width,t.height),a=e*.02,n=e*.004,i=e*.05,s=e*.018,o=Math.min(t.width/2,Math.max(t.foot,e*.25))+a,r=Math.max(...t.planes.map(h=>h.z))+a,l=(h,g,p)=>[et("Azul",h*(o+s+i/2),g,i,n),et("Azul",h*o,g+p*(s+i/2),n,i)],u=e*.126;return{front:[...gt([...l(-1,r,1),...l(1,r,1)],n*.9),...Ut(o-e*.045,r+e*.045,e*.014,n*.8)],back:gt([...l(-1,-a,-1),...l(1,-a,-1)],n*.9),tick:[-1,1].map(h=>et("Azul",h*(o+s+i*.2),0,i*.4,n*.7)),stamp:{x:-o+e*.02+u/2,z:r+e*.055,w:u,h:u*.638,turn:.035},half:o,margin:a}}function da(t){const e=Bt(t),a=Math.min(...t.planes.map(r=>r.z)),n=Math.max(...t.planes.map(r=>r.z)),i=Math.max(t.width,t.height)*.0045,s=[];for(let r=-Math.floor(e.half/.05)*.05;r<=e.half;r+=.05)for(let l=-Math.floor((e.margin-a)/.05)*.05;l<=n+e.margin;l+=.05)Math.hypot(r,l)>.03&&s.push(Rt("Azul",r,l,i*.6));const o=r=>({...r,at:r.at.map(([l,u])=>[l,u+a])});return[...s,...e.front.slice(0,8),...e.back.map(o),...Ut(0,0,.014,i)]}const Te=Uint32Array.from({length:256},(t,e)=>{let a=e;for(let n=0;n<8;n++)a=a&1?3988292384^a>>>1:a>>>1;return a}),Pe=t=>{let e=-1;for(let a=0;a<t.length;a++)e=Te[(e^t[a])&255]^e>>>8;return~e>>>0};function Ee(t){const e=[],a=[],n=new TextEncoder;let i=0;const s=(u,h,g,p,f,m,b)=>{const $=new Uint8Array(h+p.length+g),d=new DataView($.buffer),c=b?2:0;return d.setUint32(0,u,!0),b&&d.setUint16(4,20,!0),d.setUint16(4+c,20,!0),d.setUint16(12+c,23073,!0),d.setUint32(14+c,m,!0),d.setUint32(18+c,f.length,!0),d.setUint32(22+c,f.length,!0),d.setUint16(26+c,p.length,!0),d.setUint16(28+c,g,!0),$.set(p,h),g&&(d.setUint16(h+p.length,6534,!0),d.setUint16(h+p.length+2,g-4,!0)),$};for(const[u,h]of t){const g=n.encode(u),p=Pe(h);let f=(64-(i+30+g.length)%64)%64;f&&f<4&&(f+=64);const m=s(67324752,30,f,g,h,p,!1),b=s(33639248,46,0,g,h,p,!0);new DataView(b.buffer).setUint32(42,i,!0),e.push(m,h),a.push(b),i+=m.length+h.length}const o=a.reduce((u,h)=>u+h.length,0),r=new Uint8Array(22),l=new DataView(r.buffer);return l.setUint32(0,101010256,!0),l.setUint16(8,t.length,!0),l.setUint16(10,t.length,!0),l.setUint32(12,o,!0),l.setUint32(16,i,!0),new Blob([...e,...a,r],{type:"model/vnd.usdz+zip"})}const M=t=>Number(t.toFixed(6)).toString(),Ft=1e-4;function Ot(t,e){const a=-t.w/2,n=t.w/2,i=-t.h/2,s=t.h/2,o=t.cx,r=t.cy-e.height/2,l=e.width/2,u=e.height/2,h=Ft,g=[[o+a,r+i],[o+n,r+i],[o+n,r+s],[o+a,r+s]],p=[[-l,-u],[-l+h,-u],[-l,-u+h],[l,u],[l-h,u],[l,u-h]],f=[...g,...g,...p],m=[[0,0],[1,0],[1,1],[0,1],[0,0],[1,0],[1,1],[0,1],...p.map(()=>[0,0])],b=f.map(($,d)=>d>=4&&d<8?"(0, 0, -1)":"(0, 0, 1)");return`def Mesh "Recorte" (
			prepend apiSchemas = ["MaterialBindingAPI"]
		)
		{
			uniform bool doubleSided = 0
			uniform token subdivisionScheme = "none"
			float3[] extent = [(${M(-l)}, ${M(-u)}, 0), (${M(l)}, ${M(u)}, 0)]
			int[] faceVertexCounts = [3, 3, 3, 3, 3, 3]
			int[] faceVertexIndices = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 8, 9, 10, 11, 12, 13]
			point3f[] points = [${f.map($=>`(${M($[0])}, ${M($[1])}, 0)`).join(", ")}]
			normal3f[] normals = [${b.join(", ")}] (
				interpolation = "vertex"
			)
			texCoord2f[] primvars:st = [${m.map($=>`(${$[0]}, ${$[1]})`).join(", ")}] (
				interpolation = "vertex"
			)
			rel material:binding = </Diorama/Materiales/M${t.layer}>
		}`}function _e(t,e,a,n){const i=t.cx,s=t.cy-e.height/2,o=e.width/2,r=e.height/2,l=Ft;return[1,-1].map(u=>{const h=M(u*n),p=[...[[i-t.w/2,s-t.h/2],[i+t.w/2,s-t.h/2],[i+t.w/2,s+t.h/2],[i-t.w/2,s+t.h/2]],[-o,-r],[-o+l,-r],[-o,-r+l],[o,r],[o-l,r],[o,r-l]];return`			def Mesh "${u>0?"Cara":"Dorso"}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${M(-o)}, ${M(-r)}, ${h}), (${M(o)}, ${M(r)}, ${h})]
				int[] faceVertexCounts = [3, 3, 3, 3]
				int[] faceVertexIndices = [${u>0?"0, 1, 2, 0, 2, 3, 4, 5, 6, 7, 8, 9":"0, 2, 1, 0, 3, 2, 4, 6, 5, 7, 9, 8"}]
				point3f[] points = [${p.map(f=>`(${M(f[0])}, ${M(f[1])}, ${h})`).join(", ")}]
				normal3f[] normals = [${p.map(()=>`(0, 0, ${u})`).join(", ")}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0)] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/Grunge${t.layer}_${a}>
			}`}).join(`
`)}function De(t,e){const a=Math.round(B/lt);return(t+e+(Math.floor(t/J)%2&&t<a-J?t%J:0))%J}function Re(t,e){const a=Math.round(B/lt),n=[];for(let i=0;i<a;i++){const s=De(i,e)===t?"(1, 1, 1)":`(${ft}, ${ft}, ${ft})`;n.push([i*lt,s],[(i+1)*lt-1/q,s])}return n}const ft=1e-4;function Z(t,e,a){const n=`/Diorama/Materiales/${t}`,i=(s,o,r,l)=>`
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
		}`}const q=60,ut=(t,e,a)=>`${t} ${e}.timeSamples = { ${a.map(([n,i])=>`${M(n*q)}: ${i}`).join(", ")} }`;function Ue(t,e){const a=[];for(let n=0;n<B*st;n++){const i=he(t,n),s=`(${M(i.x*e)}, ${M(i.y*e)}, 0)`;a.push([n/st,s],[(n+1)/st-1/q,s])}return a}const Be=(t,e)=>`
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
		}`,Nt=t=>`Mota${Math.round(t*255)}`,Fe=t=>t<=.04045?t/12.92:((t+.055)/1.055)**2.4;function Ne(t,e){const a=t.outline.length,n=[...t.outline,...t.outline].map(([o,r])=>`(${M(o*t.r)}, ${M(r*t.r)}, 0)`),i=(o,r)=>Array.from({length:a-2},(l,u)=>r?[o,o+u+2,o+u+1]:[o,o+u+1,o+u+2]).flat(),s=ge(t).map(o=>({t:o,...pe(t,o===B?B-1e-6:o)}));return`		def Xform "Mota${e}"
		{
			${ut("double3","xformOp:translate",s.map(o=>[o.t,`(${M(o.x)}, ${M(o.y)}, ${M(t.z)})`]))}
			${ut("double3","xformOp:scale",s.map(o=>[o.t,`(${M(o.size)}, ${M(o.size)}, ${M(o.size)})`]))}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:scale"]
			def Mesh "G" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${M(-2*t.r)}, ${M(-2*t.r)}, 0), (${M(2*t.r)}, ${M(2*t.r)}, 0)]
				int[] faceVertexCounts = [${Array(2*(a-2)).fill(3).join(", ")}]
				int[] faceVertexIndices = [${[...i(0,!1),...i(a,!0)].join(", ")}]
				point3f[] points = [${n.join(", ")}]
				normal3f[] normals = [${n.map((o,r)=>r<a?"(0, 0, 1)":"(0, 0, -1)").join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${Nt(t.grey)}>
			}
		}`}const Wt={Papel:[255,255,255],Canto:[212,212,212],Tinta:[26,26,26],Gris:[140,140,140],Claro:[205,205,205],Morado:[154,15,249],Lavanda:[241,228,255],...Ce},X=4;function We(){const t=document.createElement("canvas");t.width=t.height=256;const e=t.getContext("2d");return Object.values(Wt).forEach((a,n)=>{e.fillStyle=`rgb(${a.join(",")})`,e.fillRect(n%X*64,Math.floor(n/X)*64,64,64)}),at(t,"image/jpeg",1)}function xt(t,e){const a=e.flatMap(r=>r.at),n=r=>`(${r.map(M).join(", ")})`,i=r=>{const l=Object.keys(Wt).indexOf(r);return`(${(l%X+.5)/X}, ${1-(Math.floor(l/X)+.5)/X})`};let s=0;const o=e.flatMap(r=>{const l=s;return s+=r.at.length,Array.from({length:r.at.length-2},(u,h)=>[l,l+h+1,l+h+2]).flat()});return`			def Mesh "${t}" (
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
			}`}const W=(t,e,a="")=>`		def Xform "${t}"
		{
			double3 xformOp:translate = (${e.map(M).join(", ")})
			uniform token[] xformOpOrder = ["xformOp:translate"]
${a}
		}`,yt=(t,e,a="")=>`		def Xform "${t}"
		{
			double3 xformOp:translate = (0, 0, 0)
			float3 xformOp:rotateXYZ = (${e?180:0}, 0, 0)
			double3 xformOp:scale = ${e?"(0.01, 0.01, 0.01)":"(1, 1, 1)"}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:rotateXYZ", "xformOp:scale"]
${a}
		}`,mt=(t,e=0)=>xt("Tinta",t.map(a=>({paint:a.ink,up:[0,1,0],at:a.at.map(([n,i])=>[n,e+ze[a.ink],i])}))),Q=9e-4;function Lt(t,e,a,n){const i=[0,1,2].map(o=>M(Math.min(...a.map(r=>r[o])))),s=[0,1,2].map(o=>M(Math.max(...a.map(r=>r[o]))));return`			def Mesh "${t}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${i.join(", ")}), (${s.join(", ")})]
				int[] faceVertexCounts = [3, 3]
				int[] faceVertexIndices = [0, 1, 2, 0, 2, 3]
				point3f[] points = [${a.map(o=>`(${o.map(M).join(", ")})`).join(", ")}]
				normal3f[] normals = [(0, 1, 0), (0, 1, 0), (0, 1, 0), (0, 1, 0)] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [${n.map(o=>`(${o.map(M).join(", ")})`).join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${e}>
			}`}const Le=(t,e)=>Lt("Mancha",`Sombra${e}`,[[t.x,Q,t.z+t.d],[t.x+t.w,Q,t.z+t.d],[t.x+t.w,Q,t.z],[t.x,Q,t.z]],[[0,0],[1,0],[1,1],[0,1]]);function He(t){const e=Math.cos(t.turn),a=Math.sin(t.turn);return Lt("Sello","Sello",[[-1,1],[1,1],[1,-1],[-1,-1]].map(([n,i])=>{const s=n*t.w/2,o=i*t.h/2;return[t.x+s*e+o*a,Q+6e-4,t.z-s*a+o*e]}),[[0,0],[1,0],[1,1],[0,1]])}const F=[.35,1,2,3.2],Ht=1;function wt(t,e){const a=Math.max(...t.planes.map(n=>n.z));return{...t,planes:t.planes.map(n=>({...n,z:a-(a-n.z)*e}))}}const rt=(t,e,a,n,i)=>[[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]].flatMap(([s,o,r])=>Array.from({length:13},(l,u)=>{const h=(r+u/12)*Math.PI/2;return[t+s*(a/2-i)+Math.cos(h)*i,e+o*(n/2-i)+Math.sin(h)*i]}));function At(t,e,a){for(const[n,i]of[[e,1],[a,-1]])t=t.flatMap((s,o)=>{const r=t[(o+1)%t.length],l=(s[0]-n)*i>=0,u=(r[0]-n)*i>=0,h=(n-s[0])/(r[0]-s[0]);return[...l?[s]:[],...l!==u?[[n,s[1]+(r[1]-s[1])*h]]:[]]});return t}function Ve(t,e){const a=e*.13/2,n=e*.36/2,i=e*.04,s=e*(.085+t*.05);return["Claro","Gris","Tinta"].map((o,r)=>{const l=(r-1)*s,u=(1-r)*s*.12;return{paint:o,up:2.4+r*.3,at:[[l-a,u-n-i],[l+a,u-n+i],[l+a,u+n+i],[l-a,u+n-i]]}})}function Ge(t,e,a,n,i){const s=Math.max(t.width,t.height),o=Math.min(.05,Math.max(.024,s*.068)),r=o*.08,l=F.length,u=o+r*2,h=o*l+r*2,g=Math.PI/6,p=Math.cos(g),f=Math.sin(g),m=o*.025,b=u/2+m,$=Math.max(...t.planes.map(j=>j.z))+s*.09+u+(a&&a.half<s*.32?s*.1:0),d=j=>[(j-(l-1)/2)*o,b*f,$-b*p],c=(j,y,v,T=!1)=>({paint:j,up:[0,T?-p:p,T?-f:f],at:(T?[...y].reverse():y).map(([O,G])=>[O,G*f+v/1e3*p,-G*p+v/1e3*f])}),x=j=>{const y=-d(j)[0],v=j?-o/2:-h,T=j<l-1?o/2:h,O=At(rt(y,0,h+m*2,u+m*2,u/2+m),v,T);return xt("G",[c("Canto",O,0),c("Canto",O,0,!0),c("Papel",At(rt(y,0,h,u,u/2),v,T),.3),...Ve(j,o).map(G=>c(G.paint,G.at,G.up))])},S=rt(0,0,o,o,o/2),I=rt(0,0,o*.88,o*.88,o*.44),A=xt("G",[c("Lavanda",I,1.5),...S.map((j,y)=>{const v=(y+1)%S.length;return c("Morado",[j,S[v],I[v],I[y]],1.8)})]),k=j=>Math.min(...wt(t,j).planes.map(y=>y.z)),_=[...F.map((j,y)=>W(`Mando${y}`,d(y),x(y))),W("Elegido",d(Ht),A),...F.flatMap((j,y)=>[W(`Sitio${y}`,d(y)),...a?[W(`Meta${y}_Fondo`,[0,0,k(j)])]:[],...wt(t,j).planes.map(v=>W(`Meta${y}_${v.layer}`,[0,t.height/2,v.z]))]),...n?[yt("SombraSi",!1),yt("SombraNo",!0)]:[]],D=`				def Preliminary_Trigger "Empezar"
				{
					token info:id = "SceneTransition"
					token type = "enter"
				}`,C=(j,y,v)=>`rel actions = [${v.join(", ")}]
					token info:id = "Group"
					bool loops = ${y?1:0}
					int performCount = ${y?0:1}
					token type = "${j}"`,U=(j,y,v,T,O)=>`					def Preliminary_Action "${j}"
					{
						rel affectedObjects = <${e}/${y}>
						double duration = ${T}
						token easeType = "${O}"
						token info:id = "Transform"
						token type = "absolute"
						rel xformTarget = <${e}/${v}>
					}`,z=i.map((j,y)=>`			def Preliminary_Behavior "Vida${y}"
			{
				rel triggers = [<${e}/Behaviors/Vida${y}/Empezar>]
				rel actions = <${e}/Behaviors/Vida${y}/Bucle>
				uniform bool exclusive = 0
${D}
				def Preliminary_Action "Bucle"
				{
					${C("serial",!0,[`<${e}/Behaviors/Vida${y}/Bucle/Animar>`])}
					def Preliminary_Action "Animar"
					{
						rel affectedObjects = <${e}/${j}>
						double start = 0
						double duration = ${B}
						double animationSpeed = 1
						bool reversed = 0
						bool reverses = 0
						token info:id = "StartAnimation"
						token multiplePerformOperation = "allow"
					}
				}
			}`),R=n?F.map((j,y)=>{const v=`${e}/Behaviors/Sombrear${y}`;return`			def Preliminary_Behavior "Sombrear${y}"
			{
				rel triggers = [<${v}/Toque>]
				rel actions = <${v}/Todas>
				uniform bool exclusive = 0
				def Preliminary_Trigger "Toque"
				{
					rel affectedObjects = <${e}/Mando${y}>
					token info:id = "TapGesture"
				}
				def Preliminary_Action "Todas"
				{
					${C("parallel",!1,F.map((T,O)=>`<${v}/Todas/Cambiar${O}>`))}
${F.map((T,O)=>U(`Cambiar${O}`,`Sombra${O}`,y===O?"SombraSi":"SombraNo",.01,"none")).join(`
`)}
				}
			}`}):[],N=F.map((j,y)=>{const v=`${e}/Behaviors/Separar${y}`,T=[...t.planes.map(O=>[`Mover${O.layer}`,`Capa${O.layer}`,`Meta${y}_${O.layer}`,.6]),...a?[["MoverFondo","MarcasFondo",`Meta${y}_Fondo`,.6]]:[],["Elegir","Elegido",`Sitio${y}`,.25]];return`			def Preliminary_Behavior "Separar${y}"
			{
				rel triggers = [<${v}/Toque>]
				rel actions = <${v}/Todas>
				uniform bool exclusive = 1
				def Preliminary_Trigger "Toque"
				{
					rel affectedObjects = <${e}/Mando${y}>
					token info:id = "TapGesture"
				}
				def Preliminary_Action "Todas"
				{
					${C("parallel",!1,T.map(O=>`<${v}/Todas/${O[0]}>`))}
${T.map(O=>U(...O,"inout")).join(`
`)}
				}
			}`});return`${_.join(`
`)}
		def Scope "Behaviors"
		{
${[...z,...N,...R].join(`
`)}
		}`}async function Xe(t,e,a){const n=Math.max(e.width,e.height),i=t.some(c=>c.dirt.length),s=a.wiggle||i||a.motes.length>0,o=a.shadow?a.buttons?F.map(a.shadow):[a.shadow(1)]:[],r=a.marks?Bt(e):null,l=Math.min(...e.planes.map(c=>c.z)),u=e.planes.map(c=>c.z).sort((c,x)=>c-x),h=Math.min(.004,...u.slice(1).map((c,x)=>c-u[x]).filter(c=>c>0)),g=Math.max(2e-4,h*.25*F[0]),p=c=>Ot(c,e)+t[c.layer].dirt.map((x,S)=>`
		def Xform "Grunge${S}"
		{
			${ut("double3","xformOp:scale",Re(S,c.layer))}
			uniform token[] xformOpOrder = ["xformOp:scale"]
${_e(c,e,S,g)}
		}`).join(""),f=a.buttons?"/Diorama/Scenes/Scene":"/Diorama",m=`${e.planes.map(c=>`	def Xform "Capa${c.layer}"
	{
		double3 xformOp:translate = (0, ${M(e.height/2)}, ${M(c.z)})
		uniform token[] xformOpOrder = ["xformOp:translate"]
		${a.wiggle||i?`def Xform "Wiggle"
		{
			${a.wiggle?ut("double3","xformOp:translate",Ue(a.layerIndex(c.layer),n)):"double3 xformOp:translate = (0, 0, 0)"}
			uniform token[] xformOpOrder = ["xformOp:translate"]
			${p(c)}
		}`:Ot(c,e)}
${r?mt(r.tick,-e.height/2):""}
	}`).join(`
`)}
${a.motes.length?W("Motas",[0,0,0],a.motes.map(Ne).join(`
`)):""}
${o.map((c,x)=>yt(`Sombra${x}`,a.buttons&&x!==Ht,Le(c,x))).join(`
`)}
${r?W("MarcasFrente",[0,0,0],mt(r.front)+(a.stamp?`
`+He(r.stamp):""))+`
`+W("MarcasFondo",[0,0,l],mt(r.back)):""}
${a.buttons?Ge(e,f,r,o.length>0,[...a.wiggle||i?e.planes.map(c=>`Capa${c.layer}/Wiggle`):[],...a.motes.length?["Motas"]:[]]):""}`,b=`#usda 1.0
(
	customLayerData = {
		string creator = "Diorame"
	}
	defaultPrim = "Diorama"
	metersPerUnit = 1
	upAxis = "Y"${s?`
	startTimeCode = 0
	endTimeCode = ${B*q}
	timeCodesPerSecond = ${q}
	framesPerSecond = ${q}`:""}
)

def Xform "Diorama" (
	kind = "component"
)
{
	def Scope "Materiales"
	{${e.planes.map(c=>Z(`M${c.layer}`,`color${c.layer}.jpg`,t[c.layer].alpha?`alfa${c.layer}.png`:null)).join("")}${[...new Set(a.motes.map(c=>c.grey))].map(c=>Be(Nt(c),Array(3).fill(M(Fe(c))).join(", "))).join("")}${e.planes.flatMap(c=>t[c.layer].dirt.map((x,S)=>Z(`Grunge${c.layer}_${S}`,null,`grunge${c.layer}_${S}.jpg`))).join("")}${o.map((c,x)=>Z(`Sombra${x}`,null,`sombra${x}.png`)).join("")}${r&&a.stamp?Z("Sello","sello.jpg","sello.png"):""}${r||a.buttons?Z("Tintas","tintas.jpg",null):""}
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
${m}
		}
	}`:m}
}
`,$=async c=>new Uint8Array(await c.arrayBuffer()),d=[["diorama.usda",new TextEncoder().encode(b)]];for(const c of e.planes){d.push([`texturas/color${c.layer}.jpg`,await $(t[c.layer].color)]);const x=t[c.layer].alpha;x&&d.push([`texturas/alfa${c.layer}.png`,await $(x)]);for(const[S,I]of t[c.layer].dirt.entries())d.push([`texturas/grunge${c.layer}_${S}.jpg`,await $(I)])}for(const[c,x]of o.entries()){const S=Et(x.canvas);E(x.canvas),d.push([`texturas/sombra${c}.png`,await $(await at(S,"image/png"))]),E(S)}return(r||a.buttons)&&d.push(["texturas/tintas.jpg",await $(await We())]),r&&a.stamp&&d.push(["texturas/sello.jpg",await $(a.stamp.color)],["texturas/sello.png",await $(a.stamp.alpha)]),Ee(d)}const Ye=.45,qe=.5,Ke=20;let it=null;async function Ze(t,e,a){if(it?.project===t&&(it.grunge||!e))return it;const n=await ue(t,a),i=e?await Oe(Tt(t).grunge):null;try{const s=[];for(const o of n.layers){if(!a())throw new Error("superseded");s.push(await _t(o,n.box,i))}return it={project:t,grunge:e,scene:ve(n),files:s}}finally{It(n.layers),i&&E(i.picture)}}async function Je(t,e,a){const{scene:n,files:i}=await Ze(t,e.grunge,a),{motes:s}=Tt(t),o=e.marks?await Ae():null,r=we(n,Ye,qe);return Xe(e.grunge?i:i.map(l=>({...l,dirt:[]})),r,{wiggle:e.wiggle,layerIndex:l=>n.layers[l].index,motes:e.particles?me(r,s,xe(s)):[],buttons:e.marks&&n.layers.length>1&&r.depth>0,marks:e.marks,stamp:o?await je(o):null,shadow:e.shadow?l=>Se(n,wt(r,l),512,$e(Ke)):null})}let L=null;async function Qe(t,e,a){const n=JSON.stringify(e);if(!L||L.project!==t||L.choice!==n){const s=await Je(t,e,a);if(!a())throw new Error("superseded");L&&URL.revokeObjectURL(L.url),L={project:t,choice:n,url:URL.createObjectURL(s)}}const{url:i}=L;return()=>{const s=document.createElement("a");s.rel="ar",s.href=i,s.download="diorama.usdz",s.append(document.createElement("img")),s.style.display="none",document.body.append(s),s.click(),window.setTimeout(()=>s.remove(),1e3)}}const ta=[{key:"grunge",icon:"fx-grunge",label:"fx.texture.grunge.label"},{key:"particles",icon:"fx-particles",label:"fx.atmosphere.particles.label"},{key:"wiggle",icon:"fx-wiggle",label:"fx.atmosphere.stopMotion.label"},{key:"shadow",icon:"table-shadow",label:"viewer.table.fx.shadow"},{key:"marks",icon:"format-frame",label:"viewer.table.fx.marks"}];function Vt({apple:t=!1,pick:e,onPick:a,on:n,off:i}){const{t:s}=bt();return w.jsx(w.Fragment,{children:ta.map(o=>w.jsxs("button",{type:"button","aria-pressed":e[o.key],onClick:()=>a({...e,[o.key]:!e[o.key]}),style:e[o.key]?n:i,children:[w.jsx(H,{name:o.icon,size:18}),s(t&&o.key==="marks"?"viewer.table.fx.marksApple":o.label)]},o.key))})}const ea={look:"viewer.table.hint.look",help:"viewer.table.hint.help",tap:"viewer.table.hint.tap",plain:"viewer.table.hint.plain",on:"viewer.table.hint.on",adrift:"viewer.table.hint.adrift"},aa=7e3,na=P.forwardRef(function({shown:e,hint:a,bare:n,pick:i,measures:s,onPick:o,onSize:r,onSpread:l,onDrop:u,onAgain:h,onExit:g},p){const{t:f,language:m}=bt(),[b,$]=P.useState(!1),[d,c]=P.useState(!1),[x,S]=P.useState(!1);P.useEffect(()=>{if(S(!1),$(!1),a!=="on")return;const C=window.setTimeout(()=>S(!0),aa);return()=>window.clearTimeout(C)},[a]);const I=a==="on"||a==="adrift",A=a==="tap"||a==="plain",k=w.jsx("span",{role:"status",style:{font:`500 14px/1.4 ${Zt.manrope}`,color:Kt.white,textShadow:"0 1px 6px rgba(0,0,0,0.8)",textAlign:"center",maxWidth:340},children:f(ea[a])}),_=C=>C<1?`${Math.round(C*100)} cm`:`${C.toLocaleString(m,{minimumFractionDigits:1,maximumFractionDigits:1})} m`,D=(C,U,z,R,N,j,y,v)=>w.jsxs("label",{style:{...dt,flex:1,minWidth:0,cursor:"default"},children:[w.jsx(H,{name:U,size:18}),w.jsx("input",{type:"range","aria-label":C,"aria-valuetext":y,title:C,min:R,max:N,step:j,value:z,onChange:T=>v(Number(T.target.value)),style:{flex:1,minWidth:0,touchAction:"pan-x"}}),w.jsx("span",{style:{minWidth:52,textAlign:"right",fontVariantNumeric:"tabular-nums"},children:y})]});return w.jsxs("div",{ref:p,"data-table-overlay":"",style:{position:"fixed",inset:0,zIndex:3,display:e?"block":"none",touchAction:"none",userSelect:"none",WebkitUserSelect:"none"},children:[!n&&w.jsxs(w.Fragment,{children:[w.jsxs("div",{style:{position:"absolute",top:"max(12px, env(safe-area-inset-top))",left:12,right:12,display:"flex",justifyContent:"space-between"},children:[w.jsx(Ct,{onClick:g}),w.jsx("button",{type:"button","aria-expanded":b,"aria-label":f("viewer.fx"),title:f("viewer.fx"),onClick:()=>$(C=>!C),style:$t,children:w.jsx(H,{name:"sparkles",size:20})})]}),b&&w.jsx("div",{style:{position:"absolute",top:"calc(max(12px, env(safe-area-inset-top)) + 52px)",right:12,display:"grid",gap:8},children:w.jsx(Vt,{pick:i,onPick:o,on:{...Y,justifyContent:"flex-start"},off:{...dt,justifyContent:"flex-start"}})}),w.jsxs("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",flexDirection:"column",alignItems:"center",gap:10},children:[!x&&k,I&&w.jsxs("div",{style:{width:"100%",maxWidth:420,display:"grid",gap:10},children:[d&&w.jsx("div",{style:{display:"flex"},children:D(f("viewer.table.spread"),"layers",Math.min(2,s.spread),0,2,.01,_(s.spread*s.size),l)}),w.jsxs("div",{style:{display:"flex",gap:8},children:[D(f("viewer.table.size"),"maximize",Math.min(2,s.size),.1,2,.01,_(s.size),r),w.jsx("button",{type:"button","aria-expanded":d,"aria-label":f("viewer.table.spread"),title:f("viewer.table.spread"),onClick:()=>c(C=>!C),style:d?{...Y,width:44,padding:0}:$t,children:w.jsx(H,{name:"layers",size:20})})]})]}),A&&w.jsxs("button",{type:"button",onClick:u,style:Y,children:[w.jsx(H,{name:"table",size:18}),f("viewer.table.drop")]}),I&&w.jsxs("button",{type:"button",onClick:h,style:dt,children:[w.jsx(H,{name:"target",size:18}),f("viewer.table.again")]})]})]}),n&&a==="adrift"&&w.jsx("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",justifyContent:"center"},children:k})]})}),oa={empty:"viewer.table.empty",failed:"viewer.table.failed",camera:"viewer.table.camera",unavailable:"viewer.send.unavailable",unsupported:"viewer.table.unsupported"};function ra({project:t,pick:e,onPick:a,way:n,arrived:i,onClose:s}){const{t:o}=bt(),[r,l]=P.useState(n?"making":"unsupported"),[u,h]=P.useState(0),[g,p]=P.useState(i),f=P.useRef(e);f.current=e;const[m,b]=P.useState("look"),[$,d]=P.useState(!1),[c,x]=P.useState({size:0,spread:0}),S=P.useRef(null),I=P.useRef(null),A=P.useRef(null),k=P.useRef(!1),_=P.useRef(s);_.current=s;const D=P.useCallback(async()=>{if(!(!I.current||k.current)){k.current=!0;try{await I.current(),K.tableOpened(n)}catch(z){console.warn("[table] camera",z),l("camera"),K.tableFailed("camera")}finally{k.current=!1}}},[n]);P.useEffect(()=>{if(!n){K.tableFailed("unsupported");return}let z=!1,R=()=>{};const N=()=>!z,j=()=>{const v=A.current;v&&x({size:v.sizeNow(),spread:v.spreadNow()})};return(async()=>{if(n==="apple"){const O=await Qe(t,f.current,N);I.current=async()=>{O(),_.current()};return}const{prepareArTable:v}=await Jt(async()=>{const{prepareArTable:O}=await import("./arTable-DJeWtxVu.js");return{prepareArTable:O}},__vite__mapDeps([0,1,2,3,4,5,6,7])).catch(()=>{throw new Error("unavailable")}),T=await v(t,N);R=T.free,I.current=async()=>{d(!1),A.current=await T.open(S.current,f.current,{onHint:b,onResized:j,onTapped:()=>d(O=>!O),onEnd:O=>{A.current=null,O&&K.tablePlaced(),z||_.current()}}),j(),l("open")}})().then(()=>{z||(l("ready"),!g&&navigator.userActivation?.isActive?D():p(!0))}).catch(v=>{if(z)return;const T=v instanceof Error?v.message:"",O=T===pt?"empty":T==="unavailable"?"unavailable":"failed";console.warn("[table]",v),l(O),K.tableFailed(O==="failed"?"making":O)}),()=>{z=!0,A.current?.end(),I.current=null,R()}},[u,n==="apple"?JSON.stringify(e):""]);const C=r==="making"||r==="ready"||r==="open"?null:oa[r],U=z=>{a(z),A.current?.setPick(z),n==="apple"&&l("making")};return w.jsxs(w.Fragment,{children:[r!=="open"&&w.jsx("div",{role:"dialog","aria-modal":"true","aria-label":o("viewer.table.button"),style:{...Qt,zIndex:2},children:w.jsxs("div",{style:te,children:[w.jsxs("div",{style:{display:"flex",alignItems:"center",gap:8},children:[w.jsx("strong",{role:C?"alert":"status",style:{flex:1,fontSize:C?14:17},children:o(C??(i?"viewer.table.arrived":r==="making"?"viewer.table.making":"viewer.table.ready"))}),!i&&w.jsx(Ct,{onClick:s})]}),!C&&g&&w.jsx("span",{children:o("viewer.table.where")}),!C&&g&&w.jsx("div",{role:"group","aria-label":o("viewer.fx"),style:{display:"flex",flexWrap:"wrap",gap:8},children:w.jsx(Vt,{apple:n==="apple",pick:e,onPick:U,on:ae,off:ee})}),!C&&g&&w.jsxs("button",{type:"button",disabled:r!=="ready",onClick:()=>void D(),style:{...Y,opacity:r==="ready"?1:.55},children:[w.jsx(H,{name:"table",size:18}),o(r==="ready"?"viewer.table.button":"viewer.table.making")]}),r==="camera"&&w.jsx("button",{type:"button",onClick:()=>void D(),style:Y,children:o("viewer.receive.retry")}),r==="failed"&&w.jsx("button",{type:"button",onClick:()=>{l("making"),h(z=>z+1)},style:Y,children:o("viewer.receive.retry")}),r==="unavailable"&&w.jsx(ne,{}),i&&w.jsx("button",{type:"button",onClick:s,style:oe,children:o("viewer.table.justLook")}),!C&&w.jsx("span",{style:re,children:o("viewer.table.private")})]})}),n==="android"&&w.jsx(na,{ref:S,shown:r==="open",hint:m,bare:$,pick:e,measures:c,onPick:U,onSize:z=>{A.current?.size(z),x(R=>({...R,size:z}))},onSpread:z=>{A.current?.spread(z),x(R=>({...R,spread:z}))},onDrop:()=>A.current?.drop(),onAgain:()=>A.current?.again(),onExit:()=>A.current?.end()})]})}const ha=Object.freeze(Object.defineProperty({__proto__:null,default:ra},Symbol.toStringTag,{value:"Module"}));export{lt as G,Ce as I,B as L,ze as R,qe as T,st as W,da as a,Ye as b,$e as c,E as d,Bt as e,me as f,fe as g,xe as h,Ke as i,ue as j,Tt as k,we as l,pe as m,Oe as n,Ae as o,ha as p,It as r,Se as s,he as w};
