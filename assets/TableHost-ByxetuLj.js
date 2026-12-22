const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/arTable-Bc5SzFEP.js","assets/three-DzOb8X1e.js","assets/index-BPPqkh2q.js","assets/react-Dp8UUQdH.js","assets/index-D7UyP7gv.css","assets/sendLazy-DfJdSDFx.js","assets/diorRender-EmJu40KY.js","assets/viewerEngine-DzCf939d.js","assets/DioramaViewer-BZoRZg8j.js","assets/wakeKeeper-C17av2dt.js","assets/sendInWindow-CRn-pY8j.js"])))=>i.map(i=>d[i]);
import{y as Ke,z as Ze,K as Je,L as Qe,S as L,u as Me,I as V,T as Pe,a as et,e as J,_ as tt}from"./index-BPPqkh2q.js";import{j as x,r as P}from"./react-Dp8UUQdH.js";import{c as Ee,d as ve,C as me,S as K,b as at,g as nt,j as ot,h as Se,U as rt,k as st,i as it}from"./sendLazy-DfJdSDFx.js";import{stateOf as _e,byZ as lt}from"./diorRender-EmJu40KY.js";import{l as re,d as ct,e as ut}from"./viewerEngine-DzCf939d.js";import{S as dt}from"./DioramaViewer-BZoRZg8j.js";const ye="nothing to stand",se=24,je=2048,ft=16e6;async function ht(e,t=()=>!0,a=ft){const n={..._e(e),isOnionSkinEnabled:!1,isAnimationMode:!1};await Ke(n.images);const s=lt(n.shapes),i=[...s.keys()].sort((h,p)=>p-h),r=n.format?.rect??null,o=[];for(const h of i){if(n.hiddenLayers.includes(re(h)))continue;const p=Ze(s.get(h));if(!p)continue;let u=p.minX-se,$=p.minY-se,k=p.maxX+se,z=p.maxY+se;r&&(u=Math.max(u,r.x),$=Math.max($,r.y),k=Math.min(k,r.x+r.w),z=Math.min(z,r.y+r.h)),k-u>=1&&z-$>=1&&o.push({z:h,x:u,y:$,w:k-u,h:z-$})}if(!o.length)throw new Error(ye);const l=Math.sqrt(a/o.reduce((h,p)=>h+p.w*p.h,0)),c=Math.max(...o.map(h=>h.w*h.h)),d=h=>Math.min(l*Math.min(3,(c/(h.w*h.h))**.25),je/h.w,je/h.h),g=o.reduce((h,p)=>h+p.w*p.h*d(p)**2,0),y=Math.min(1,Math.sqrt(a/g)),f=[];for(const h of o){const p=d(h)*y,u=Math.max(1,Math.round(h.w*p)),$=Math.max(1,Math.round(h.h*p)),k=ct({state:n,shapesByZ:s,sortedZs:i},h.z,i.map(re).filter(z=>z!==re(h.z)),h,u,$);if(f.push({index:re(h.z),canvas:k,x:h.x,y:h.y,w:h.w,h:h.h}),await new Promise(z=>setTimeout(z,0)),!t())throw De(f),new Error("superseded")}if(mt(f),!f.length)throw new Error(ye);const m=Math.min(...f.map(h=>h.x)),w=Math.min(...f.map(h=>h.y)),S={x:m,y:w,w:Math.max(...f.map(h=>h.x+h.w))-m,h:Math.max(...f.map(h=>h.y+h.h))-w};return{layers:f,box:S}}function De(e){for(const t of e)_(t.canvas)}const _=e=>{e.width=e.height=0};function mt(e){for(let t=e.length-1;t>=0;t--){const a=e[t],n=a.canvas.width,s=a.canvas.height,i=a.canvas.getContext("2d").getImageData(0,0,n,s).data;let r=n,o=s,l=-1,c=-1;for(let f=0;f<s;f++)for(let m=0;m<n;m++)i[(f*n+m)*4+3]>12&&(m<r&&(r=m),m>l&&(l=m),f<o&&(o=f),c=f);if(l<0){_(a.canvas),e.splice(t,1);continue}r=Math.max(0,r-2),o=Math.max(0,o-2),l=Math.min(n,l+3),c=Math.min(s,c+3);const d=document.createElement("canvas");d.width=l-r,d.height=c-o,d.getContext("2d").drawImage(a.canvas,-r,-o),_(a.canvas),a.canvas=d;const g=a.w/n,y=a.h/s;a.x+=r*g,a.y+=o*y,a.w=d.width*g,a.h=d.height*y}}function Re(e){const t=_e(e),a=ut(t,{grunge:!0,particles:!0,wiggle:!0,vignette:!1});return{grunge:(a.grunge??.5)>=.8?.65:.35,motes:a.particles}}const F=12,ce=4,ue=.4,pe={x:0,y:0};function pt(e,t){return Qe(`layer-${e}`,t%(F*ce),.5,1,!1,1,pe,!0),{x:pe.x/800,y:pe.y/800}}function gt(e,t,a,n){const s=g=>{const y=Math.sin((n+a*7)*123.456+g)*1e4;return y-Math.floor(y)},i=Math.hypot(e.w,e.h),r=i*1.3/Math.min(t.width,t.height),o=s(1)*Math.PI*2,l=i*.13,c=r*(s(4)>.5?1:-1),d=r*(s(5)>.5?1:-1);return[Math.cos(o)*c,Math.sin(o)*c,-Math.sin(o)*d,Math.cos(o)*d,e.x+e.w/2+(s(2)-.5)*2*l,e.y+e.h/2+(s(3)-.5)*2*l]}const ae=1/14;function xt(e,t,a){const n=Math.max(e.width,e.height),s=n/1400,i=e.width+n*.25,r=e.height+n*.12,o=e.depth+n*.35;return Je(a).map((l,c)=>{const d=l.rotation,g=Math.cos(d),y=Math.sin(d),f=t.type==="circle"?Array.from({length:14},(m,w)=>[Math.cos(w*Math.PI/7),Math.sin(w*Math.PI/7)]):t.type==="square"?[[-1,-1],[1,-1],[1,1],[-1,1]]:l.strokeShape.map(m=>[m.x,m.y]);return{x:l.x/3e3*i,y:r/2+l.y/2e3*r,z:(l.z/2500+.5)*o,dx:l.vx*n*.5,dy:l.vy*n*.5+n*.03,r:l.r*t.size*s,grey:(l.shade<.5?Math.floor(l.shade*4)*30:195+Math.floor((l.shade-.5)*4)*40)/255,phase:c*.618034%1,outline:f.map(([m,w])=>[m*g-w*y,m*y+w*g])}})}function yt(e,t){const a=(t/F+e.phase)%1;return{x:e.x+e.dx*(a-.5),y:Math.max(e.r,e.y+e.dy*(a-.5)),size:Math.max(1e-4,Math.min(1,a/ae,(1-a)/ae))}}function wt(e){return[0,...[-e.phase+ae,1-e.phase-ae,1-e.phase-1e-4,1-e.phase,1-e.phase+ae].map(a=>a*F).filter(a=>a>0&&a<F),F]}const bt=e=>Math.round(40+70*e.intensity),ke=new WeakMap;function $t(e){let t=ke.get(e);if(t!==void 0)return t;t=0;const a=e.box.x+e.box.w/2,n=e.box.y+e.box.h*.75;for(const s of e.layers){if(s.y+s.h<n)continue;const i=document.createElement("canvas"),r=i.width=96,o=i.height=96,l=i.getContext("2d",{willReadFrequently:!0});l.drawImage(s.canvas,0,0,r,o);const c=l.getImageData(0,0,r,o).data;for(let d=0;d<r*o;d++)c[d*4+3]>60&&s.y+(Math.floor(d/r)+.5)/o*s.h>n&&(t=Math.max(t,Math.abs(s.x+(d%r+.5)/r*s.w-a)))}return ke.set(e,t),t}function Mt(e,t,a){const n=t/Math.max(e.box.w,e.box.h),s=e.layers.map(c=>c.index),i=Math.min(...s),r=Math.max(...s)-i,o=r?a*t:0;return{planes:e.layers.map((c,d)=>({layer:d,cx:(c.x+c.w/2-e.box.x-e.box.w/2)*n,cy:(e.box.y+e.box.h-c.y-c.h/2)*n,z:r?((c.index-i)/r-.5)*o:0,w:c.w*n,h:c.h*n})),width:e.box.w*n,height:e.box.h*n,depth:o,foot:$t(e)*n}}const Ae=.45,vt=.73,St=e=>({x:Math.sin(e*Math.PI/180)*Ae,z:-Math.cos(e*Math.PI/180)*Ae}),jt=[{from:-1,full:0,to:.07,blur:.011,weight:1},{from:0,full:.07,to:.4,blur:.03,weight:.72},{from:.07,full:.4,to:1.5,blur:.065,weight:.5}],de=(e,t)=>{const a=document.createElement("canvas");return a.width=Math.max(1,Math.round(e)),a.height=Math.max(1,Math.round(t)),a},Oe=new WeakMap;function Ue(e){let t=Oe.get(e);if(!t){const a=Math.min(1,384/Math.max(e.width,e.height));t=de(e.width*a,e.height*a);const n=t.getContext("2d");n.imageSmoothingQuality="high",n.drawImage(e,0,0,t.width,t.height),n.globalCompositeOperation="source-in",n.fillRect(0,0,t.width,t.height),Oe.set(e,t)}return t}const kt=e=>({...e,layers:e.layers.map(t=>({...t,canvas:Ue(t.canvas)}))});function At(e,t,a,n){const s=Math.max(t.width,t.height),i=s*.2,r=t.planes.map(p=>p.z),o=-t.width/2+Math.min(0,n.x)*t.height-i,l=t.width+Math.abs(n.x)*t.height+i*2,c=Math.min(...r)+Math.min(0,n.z)*t.height-i,d=Math.max(...r)+Math.max(0,n.z)*t.height+i-c,g=a/Math.max(l,d),y=Math.round(l*g),f=Math.round(d*g),m=new Float32Array(y*f).fill(1);for(const p of jt){const u=Math.max(1,Math.round(p.blur*s*g)),$=de(y,f).getContext("2d",{willReadFrequently:!0});for(const j of t.planes){const T=Ue(e.layers[j.layer].canvas),D=de(T.width,T.height),I=D.getContext("2d"),R=j.cy+j.h/2,N=M=>(R-M*s)/j.h*T.height;if((R-j.h)/s>p.to||R/s<p.from){_(D);continue}I.drawImage(T,0,0),I.globalCompositeOperation="destination-in";const E=I.createLinearGradient(0,N(p.to),0,N(p.from)),H=(p.to-p.full)/(p.to-p.from);E.addColorStop(0,"rgba(0,0,0,0)"),E.addColorStop(H,"#000"),E.addColorStop(1,p.from<0?"#000":"rgba(0,0,0,0)"),I.fillStyle=E,I.fillRect(0,0,D.width,D.height);const O=j.h/T.height*g;$.setTransform(j.w/T.width*g,0,-n.x*O,-n.z*O,(j.cx-j.w/2+n.x*R-o)*g,(j.z+n.z*R-c)*g),$.drawImage(D,0,0),_(D)}const k=$.getImageData(0,0,y,f).data;_($.canvas);let z=new Float32Array(y*f);for(let j=0;j<z.length;j++)z[j]=k[j*4+3]/255;for(let j=0;j<3;j++)z=Ce(Ce(z,y,f,u),f,y,u);for(let j=0;j<z.length;j++)m[j]*=1-z[j]*p.weight*vt}const w=de(y,f),S=w.getContext("2d"),h=S.createImageData(y,f);for(let p=0;p<m.length;p++)h.data[p*4+3]=(1-m[p])*255;return S.putImageData(h,0,0),{canvas:w,x:o,z:c,w:l,d}}function Ce(e,t,a,n){const s=new Float32Array(t*a),i=2*n+1;for(let r=0;r<a;r++){let o=0;const l=r*t;for(let c=0;c<=n&&c<t;c++)o+=e[l+c];for(let c=0;c<t;c++)s[c*a+r]=o/i,c+n+1<t&&(o+=e[l+c+n+1]),c-n>=0&&(o-=e[l+c-n])}return s}const ee=3,Y=(e,t)=>{const a=document.createElement("canvas");return a.width=Math.max(1,e),a.height=Math.max(1,t),a},oe=(e,t,a)=>new Promise((n,s)=>e.toBlob(i=>i?n(i):s(new Error("no memory for a texture")),t,a));function Be(e){const t=Y(e.width,e.height),a=e.getContext("2d").getImageData(0,0,t.width,t.height),n=a.data;for(let s=0;s<n.length;s+=4)n[s]=n[s+1]=n[s+2]=n[s+3],n[s+3]=255;return t.getContext("2d").putImageData(a,0,0),t}async function Fe(e,t,a){const n=e.canvas,s=n.width,i=n.height,r=Y(s,i),o=r.getContext("2d");o.drawImage(n,0,0),o.globalCompositeOperation="destination-over";for(let f=0;f<5;f++)o.drawImage(f?r:n,0,0);let l=n;for(let f=2;f<=256&&Math.min(s,i)/f>=1;f*=2){const m=Y(Math.round(s/f),Math.round(i/f)),w=m.getContext("2d");w.imageSmoothingQuality="high",w.drawImage(l,0,0,m.width,m.height);for(let S=0;S<3;S++){const h=Y(m.width,m.height);h.getContext("2d").drawImage(m,0,0),w.drawImage(h,0,0),_(h)}o.drawImage(m,0,0,s,i),l!==n&&_(l),l=m}l!==n&&_(l),o.fillStyle="#404040",o.fillRect(0,0,s,i);const c=Be(n),d=c.getContext("2d").getImageData(0,0,s,i).data;let g=!0;for(let f=0;g&&f<d.length;f+=4)g=d[f]>=250;const y={color:await oe(r,"image/jpeg",.93),alpha:g?null:await oe(c,"image/png"),dirt:a?await Ct(e,t,r,c,a):[]};return _(r),_(c),y}async function Ot(e){const t=Y(e.naturalWidth,e.naturalHeight);t.getContext("2d").drawImage(e,0,0);const a=await Fe({index:0,canvas:t,x:0,y:0,w:1,h:1},{x:0,y:0,w:1,h:1},null);return _(t),{color:a.color,alpha:a.alpha}}async function Ct(e,t,a,n,s){const i=Math.max(1,a.width>>1),r=Math.max(1,a.height>>1),o=m=>{const w=Y(i,r).getContext("2d",{willReadFrequently:!0});m(w);const{data:S}=w.getImageData(0,0,i,r);return _(w.canvas),S},l=o(m=>m.drawImage(a,0,0,i,r)),c=o(m=>m.drawImage(n,0,0,i,r)),d=new Float32Array(i*r);for(let m=0;m<d.length;m++){const w=(l[m*4]+l[m*4+1]+l[m*4+2])/765;d[m]=c[m*4]*s.level*(w<.5?1:(1-w)/w)}const g=i/e.w,y=r/e.h,f=[];for(let m=0;m<ee;m++){const w=o(u=>{u.setTransform(g,0,0,y,-e.x*g,-e.y*y),u.transform(...gt(t,s.picture,e.index,m)),u.drawImage(s.picture,-s.picture.width/2,-s.picture.height/2)}),S=Y(i,r),h=S.getContext("2d"),p=h.createImageData(i,r);for(let u=0;u<d.length;u++)p.data[u*4]=p.data[u*4+1]=p.data[u*4+2]=d[u]*Math.max(0,1-w[u*4]/127.5),p.data[u*4+3]=255;h.putImageData(p,0,0),f.push(await oe(S,"image/jpeg",.85)),_(S)}return f}function We(e){return new Promise(t=>{const a=new Image;a.onload=()=>t(a),a.onerror=()=>t(null),window.setTimeout(()=>t(null),8e3),a.src=e})}async function zt(e){const t=await We("/viewer/grunge.webp");if(!t)return null;const a=document.createElement("canvas");return a.width=2048,a.height=Math.round(t.naturalHeight*2048/t.naturalWidth),a.getContext("2d").drawImage(t,0,0,a.width,a.height),{picture:a,level:e}}const It=()=>We("/viewer/table-stamp.webp"),Tt={Rosa:[230,111,177],Azul:[66,97,161],Acento:[154,15,248]},Pt={Rosa:2e-4,Azul:4e-4,Acento:6e-4},ne=(e,t,a,n,s)=>({ink:e,at:[[t-n/2,a+s/2],[t+n/2,a+s/2],[t+n/2,a-s/2],[t-n/2,a-s/2]]}),Le=(e,t,a,n)=>({ink:e,at:Array.from({length:20},(s,i)=>[t+Math.cos(i*Math.PI/10)*n,a-Math.sin(i*Math.PI/10)*n])}),Et=(e,t,a,n,s)=>Array.from({length:28},(i,r)=>{const o=(l,c)=>[t+Math.cos(l*Math.PI/14)*c,a-Math.sin(l*Math.PI/14)*c];return{ink:e,at:[o(r,n-s/2),o(r,n+s/2),o(r+1,n+s/2),o(r+1,n-s/2)]}}),we=(e,t)=>[...e.map(a=>({ink:"Rosa",at:a.at.map(([n,s])=>[n+t,s+t*.7])})),...e];function Ne(e,t,a,n){return[...we([...Et("Azul",e,t,a,n),ne("Azul",e,t,a*3.4,n),ne("Azul",e,t,n,a*3.4)],n*.9),Le("Acento",e,t,a*.34)]}function He(e){const t=Math.max(e.width,e.height),a=t*.02,n=t*.004,s=t*.05,i=t*.018,r=Math.min(e.width/2,Math.max(e.foot,t*.25))+a,o=Math.max(...e.planes.map(d=>d.z))+a,l=(d,g,y)=>[ne("Azul",d*(r+i+s/2),g,s,n),ne("Azul",d*r,g+y*(i+s/2),n,s)],c=t*.126;return{front:[...we([...l(-1,o,1),...l(1,o,1)],n*.9),...Ne(r-t*.045,o+t*.045,t*.014,n*.8)],back:we([...l(-1,-a,-1),...l(1,-a,-1)],n*.9),tick:[-1,1].map(d=>ne("Azul",d*(r+i+s*.2),0,s*.4,n*.7)),stamp:{x:-r+t*.02+c/2,z:o+t*.055,w:c,h:c*.638,turn:.035},half:r,margin:a}}function ma(e){const t=He(e),a=Math.min(...e.planes.map(o=>o.z)),n=Math.max(...e.planes.map(o=>o.z)),s=Math.max(e.width,e.height)*.0045,i=[];for(let o=-Math.floor(t.half/.05)*.05;o<=t.half;o+=.05)for(let l=-Math.floor((t.margin-a)/.05)*.05;l<=n+t.margin;l+=.05)Math.hypot(o,l)>.03&&i.push(Le("Azul",o,l,s*.6));const r=o=>({...o,at:o.at.map(([l,c])=>[l,c+a])});return[...i,...t.front.slice(0,8),...t.back.map(r),...Ne(0,0,.014,s)]}const _t=Uint32Array.from({length:256},(e,t)=>{let a=t;for(let n=0;n<8;n++)a=a&1?3988292384^a>>>1:a>>>1;return a}),Dt=e=>{let t=-1;for(let a=0;a<e.length;a++)t=_t[(t^e[a])&255]^t>>>8;return~t>>>0};function Rt(e){const t=[],a=[],n=new TextEncoder;let s=0;const i=(c,d,g,y,f,m,w)=>{const S=new Uint8Array(d+y.length+g),h=new DataView(S.buffer),p=w?2:0;return h.setUint32(0,c,!0),w&&h.setUint16(4,20,!0),h.setUint16(4+p,20,!0),h.setUint16(12+p,23073,!0),h.setUint32(14+p,m,!0),h.setUint32(18+p,f.length,!0),h.setUint32(22+p,f.length,!0),h.setUint16(26+p,y.length,!0),h.setUint16(28+p,g,!0),S.set(y,d),g&&(h.setUint16(d+y.length,6534,!0),h.setUint16(d+y.length+2,g-4,!0)),S};for(const[c,d]of e){const g=n.encode(c),y=Dt(d);let f=(64-(s+30+g.length)%64)%64;f&&f<4&&(f+=64);const m=i(67324752,30,f,g,d,y,!1),w=i(33639248,46,0,g,d,y,!0);new DataView(w.buffer).setUint32(42,s,!0),t.push(m,d),a.push(w),s+=m.length+d.length}const r=a.reduce((c,d)=>c+d.length,0),o=new Uint8Array(22),l=new DataView(o.buffer);return l.setUint32(0,101010256,!0),l.setUint16(8,e.length,!0),l.setUint16(10,e.length,!0),l.setUint32(12,r,!0),l.setUint32(16,s,!0),new Blob([...t,...a,o],{type:"model/vnd.usdz+zip"})}const v=e=>Number(e.toFixed(6)).toString(),Ve=1e-4;function ze(e,t){const a=-e.w/2,n=e.w/2,s=-e.h/2,i=e.h/2,r=e.cx,o=e.cy-t.height/2,l=t.width/2,c=t.height/2,d=Ve,g=[[r+a,o+s],[r+n,o+s],[r+n,o+i],[r+a,o+i]],y=[[-l,-c],[-l+d,-c],[-l,-c+d],[l,c],[l-d,c],[l,c-d]],f=[...g,...g,...y],m=[[0,0],[1,0],[1,1],[0,1],[0,0],[1,0],[1,1],[0,1],...y.map(()=>[0,0])],w=f.map((S,h)=>h>=4&&h<8?"(0, 0, -1)":"(0, 0, 1)");return`def Mesh "Recorte" (
			prepend apiSchemas = ["MaterialBindingAPI"]
		)
		{
			uniform bool doubleSided = 0
			uniform token subdivisionScheme = "none"
			float3[] extent = [(${v(-l)}, ${v(-c)}, 0), (${v(l)}, ${v(c)}, 0)]
			int[] faceVertexCounts = [3, 3, 3, 3, 3, 3]
			int[] faceVertexIndices = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 8, 9, 10, 11, 12, 13]
			point3f[] points = [${f.map(S=>`(${v(S[0])}, ${v(S[1])}, 0)`).join(", ")}]
			normal3f[] normals = [${w.join(", ")}] (
				interpolation = "vertex"
			)
			texCoord2f[] primvars:st = [${m.map(S=>`(${S[0]}, ${S[1]})`).join(", ")}] (
				interpolation = "vertex"
			)
			rel material:binding = </Diorama/Materiales/M${e.layer}>
		}`}function Ut(e,t,a,n){const s=e.cx,i=e.cy-t.height/2,r=t.width/2,o=t.height/2,l=Ve;return[1,-1].map(c=>{const d=v(c*n),y=[...[[s-e.w/2,i-e.h/2],[s+e.w/2,i-e.h/2],[s+e.w/2,i+e.h/2],[s-e.w/2,i+e.h/2]],[-r,-o],[-r+l,-o],[-r,-o+l],[r,o],[r-l,o],[r,o-l]];return`			def Mesh "${c>0?"Cara":"Dorso"}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${v(-r)}, ${v(-o)}, ${d}), (${v(r)}, ${v(o)}, ${d})]
				int[] faceVertexCounts = [3, 3, 3, 3]
				int[] faceVertexIndices = [${c>0?"0, 1, 2, 0, 2, 3, 4, 5, 6, 7, 8, 9":"0, 2, 1, 0, 3, 2, 4, 6, 5, 7, 9, 8"}]
				point3f[] points = [${y.map(f=>`(${v(f[0])}, ${v(f[1])}, ${d})`).join(", ")}]
				normal3f[] normals = [${y.map(()=>`(0, 0, ${c})`).join(", ")}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0)] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/Grunge${e.layer}_${a}>
			}`}).join(`
`)}function Bt(e,t){const a=Math.round(F/ue);return(e+t+(Math.floor(e/ee)%2&&e<a-ee?e%ee:0))%ee}function Ft(e,t){const a=Math.round(F/ue),n=[];for(let s=0;s<a;s++){const i=Bt(s,t)===e?"(1, 1, 1)":`(${ge}, ${ge}, ${ge})`;n.push([s*ue,i],[(s+1)*ue-1/Z,i])}return n}const ge=1e-4;function Q(e,t,a){const n=`/Diorama/Materiales/${e}`,s=(i,r,o,l)=>`
			def Shader "${i}"
			{
				uniform token info:id = "UsdUVTexture"
				asset inputs:file = @texturas/${r}@
				float2 inputs:st.connect = <${n}/UV.outputs:result>
				token inputs:sourceColorSpace = "${o}"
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
			}${t?s("Color",t,"sRGB","float3 outputs:rgb"):""}${a?s("Alfa",a,"raw","float outputs:r"):""}
		}`}const Z=60,fe=(e,t,a)=>`${e} ${t}.timeSamples = { ${a.map(([n,s])=>`${v(n*Z)}: ${s}`).join(", ")} }`;function Wt(e,t){const a=[];for(let n=0;n<F*ce;n++){const s=pt(e,n),i=`(${v(s.x*t)}, ${v(s.y*t)}, 0)`;a.push([n/ce,i],[(n+1)/ce-1/Z,i])}return a}const Lt=(e,t)=>`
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
		}`,Ge=e=>`Mota${Math.round(e*255)}`,Nt=e=>e<=.04045?e/12.92:((e+.055)/1.055)**2.4;function Ht(e,t){const a=e.outline.length,n=[...e.outline,...e.outline].map(([r,o])=>`(${v(r*e.r)}, ${v(o*e.r)}, 0)`),s=(r,o)=>Array.from({length:a-2},(l,c)=>o?[r,r+c+2,r+c+1]:[r,r+c+1,r+c+2]).flat(),i=wt(e).map(r=>({t:r,...yt(e,r===F?F-1e-6:r)}));return`		def Xform "Mota${t}"
		{
			${fe("double3","xformOp:translate",i.map(r=>[r.t,`(${v(r.x)}, ${v(r.y)}, ${v(e.z)})`]))}
			${fe("double3","xformOp:scale",i.map(r=>[r.t,`(${v(r.size)}, ${v(r.size)}, ${v(r.size)})`]))}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:scale"]
			def Mesh "G" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${v(-2*e.r)}, ${v(-2*e.r)}, 0), (${v(2*e.r)}, ${v(2*e.r)}, 0)]
				int[] faceVertexCounts = [${Array(2*(a-2)).fill(3).join(", ")}]
				int[] faceVertexIndices = [${[...s(0,!1),...s(a,!0)].join(", ")}]
				point3f[] points = [${n.join(", ")}]
				normal3f[] normals = [${n.map((r,o)=>o<a?"(0, 0, 1)":"(0, 0, -1)").join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/${Ge(e.grey)}>
			}
		}`}const Xe={Papel:[255,255,255],Canto:[212,212,212],Tinta:[26,26,26],Gris:[140,140,140],Claro:[205,205,205],Morado:[154,15,249],Lavanda:[241,228,255],...Tt},q=4;function Vt(){const e=document.createElement("canvas");e.width=e.height=256;const t=e.getContext("2d");return Object.values(Xe).forEach((a,n)=>{t.fillStyle=`rgb(${a.join(",")})`,t.fillRect(n%q*64,Math.floor(n/q)*64,64,64)}),oe(e,"image/jpeg",1)}function be(e,t){const a=t.flatMap(o=>o.at),n=o=>`(${o.map(v).join(", ")})`,s=o=>{const l=Object.keys(Xe).indexOf(o);return`(${(l%q+.5)/q}, ${1-(Math.floor(l/q)+.5)/q})`};let i=0;const r=t.flatMap(o=>{const l=i;return i+=o.at.length,Array.from({length:o.at.length-2},(c,d)=>[l,l+d+1,l+d+2]).flat()});return`			def Mesh "${e}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [${n([0,1,2].map(o=>Math.min(...a.map(l=>l[o]))))}, ${n([0,1,2].map(o=>Math.max(...a.map(l=>l[o]))))}]
				int[] faceVertexCounts = [${Array(r.length/3).fill(3).join(", ")}]
				int[] faceVertexIndices = [${r.join(", ")}]
				point3f[] points = [${a.map(n).join(", ")}]
				normal3f[] normals = [${t.flatMap(o=>o.at.map(()=>n(o.up))).join(", ")}] (
					interpolation = "vertex"
				)
				texCoord2f[] primvars:st = [${t.flatMap(o=>o.at.map(()=>s(o.paint))).join(", ")}] (
					interpolation = "vertex"
				)
				rel material:binding = </Diorama/Materiales/Tintas>
			}`}const G=(e,t,a="")=>`		def Xform "${e}"
		{
			double3 xformOp:translate = (${t.map(v).join(", ")})
			uniform token[] xformOpOrder = ["xformOp:translate"]
${a}
		}`,$e=(e,t,a="")=>`		def Xform "${e}"
		{
			double3 xformOp:translate = (0, 0, 0)
			float3 xformOp:rotateXYZ = (${t?180:0}, 0, 0)
			double3 xformOp:scale = ${t?"(0.01, 0.01, 0.01)":"(1, 1, 1)"}
			uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:rotateXYZ", "xformOp:scale"]
${a}
		}`,xe=(e,t=0)=>be("Tinta",e.map(a=>({paint:a.ink,up:[0,1,0],at:a.at.map(([n,s])=>[n,t+Pt[a.ink],s])}))),te=9e-4;function Ye(e,t,a,n){const s=[0,1,2].map(r=>v(Math.min(...a.map(o=>o[r])))),i=[0,1,2].map(r=>v(Math.max(...a.map(o=>o[r]))));return`			def Mesh "${e}" (
				prepend apiSchemas = ["MaterialBindingAPI"]
			)
			{
				uniform bool doubleSided = 0
				uniform token subdivisionScheme = "none"
				float3[] extent = [(${s.join(", ")}), (${i.join(", ")})]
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
			}`}const Gt=(e,t)=>Ye("Mancha",`Sombra${t}`,[[e.x,te,e.z+e.d],[e.x+e.w,te,e.z+e.d],[e.x+e.w,te,e.z],[e.x,te,e.z]],[[0,0],[1,0],[1,1],[0,1]]);function Xt(e){const t=Math.cos(e.turn),a=Math.sin(e.turn);return Ye("Sello","Sello",[[-1,1],[1,1],[1,-1],[-1,-1]].map(([n,s])=>{const i=n*e.w/2,r=s*e.h/2;return[e.x+i*t+r*a,te+6e-4,e.z-i*a+r*t]}),[[0,0],[1,0],[1,1],[0,1]])}function he(e,t){const a=Math.max(...e.planes.map(n=>n.z));return{...e,planes:e.planes.map(n=>({...n,z:a-(a-n.z)*t}))}}const ie=(e,t,a,n,s)=>[[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]].flatMap(([i,r,o])=>Array.from({length:13},(l,c)=>{const d=(o+c/12)*Math.PI/2;return[e+i*(a/2-s)+Math.cos(d)*s,t+r*(n/2-s)+Math.sin(d)*s]}));function Ie(e,t,a){for(const[n,s]of[[t,1],[a,-1]])e=e.flatMap((i,r)=>{const o=e[(r+1)%e.length],l=(i[0]-n)*s>=0,c=(o[0]-n)*s>=0,d=(n-i[0])/(o[0]-i[0]);return[...l?[i]:[],...l!==c?[[n,i[1]+(o[1]-i[1])*d]]:[]]});return e}function Yt(e,t){const a=t*.13/2,n=t*.36/2,s=t*.04,i=t*(.085+e*.05);return["Claro","Gris","Tinta"].map((r,o)=>{const l=(o-1)*i,c=(1-o)*i*.12;return{paint:r,up:2.4+o*.3,at:[[l-a,c-n-s],[l+a,c-n+s],[l+a,c+n+s],[l-a,c+n-s]]}})}function qt(e,t,a,n,s,i){const r=Math.max(e.width,e.height),o=Math.min(.05,Math.max(.024,r*.068)),l=o*.08,c=L.length,d=o+l*2,g=o*c+l*2,y=Math.PI/6,f=Math.cos(y),m=Math.sin(y),w=o*.025,S=d/2+w,h=Math.max(...e.planes.map(M=>M.z))+r*.09+d+(a&&a.half<r*.32?r*.1:0),p=M=>[(M-(c-1)/2)*o,S*m,h-S*f],u=(M,b,C,U=!1)=>({paint:M,up:[0,U?-f:f,U?-m:m],at:(U?[...b].reverse():b).map(([A,B])=>[A,B*m+C/1e3*f,-B*f+C/1e3*m])}),$=M=>{const b=-p(M)[0],C=M?-o/2:-g,U=M<c-1?o/2:g,A=Ie(ie(b,0,g+w*2,d+w*2,d/2+w),C,U);return be("G",[u("Canto",A,0),u("Canto",A,0,!0),u("Papel",Ie(ie(b,0,g,d,d/2),C,U),.3),...Yt(M,o).map(B=>u(B.paint,B.at,B.up))])},k=ie(0,0,o,o,o/2),z=ie(0,0,o*.88,o*.88,o*.44),j=be("G",[u("Lavanda",z,1.5),...k.map((M,b)=>{const C=(b+1)%k.length;return u("Morado",[M,k[C],z[C],z[b]],1.8)})]),T=M=>Math.min(...he(e,M).planes.map(b=>b.z)),D=[...L.map((M,b)=>G(`Mando${b}`,p(b),$(b))),G("Elegido",p(s),j),...L.flatMap((M,b)=>[G(`Sitio${b}`,p(b)),...a?[G(`Meta${b}_Fondo`,[0,0,T(M)])]:[],...he(e,M).planes.map(C=>G(`Meta${b}_${C.layer}`,[0,e.height/2,C.z]))]),...n?[$e("SombraSi",!1),$e("SombraNo",!0)]:[]],I=`				def Preliminary_Trigger "Empezar"
				{
					token info:id = "SceneTransition"
					token type = "enter"
				}`,R=(M,b,C)=>`rel actions = [${C.join(", ")}]
					token info:id = "Group"
					bool loops = ${b?1:0}
					int performCount = ${b?0:1}
					token type = "${M}"`,N=(M,b,C,U,A)=>`					def Preliminary_Action "${M}"
					{
						rel affectedObjects = <${t}/${b}>
						double duration = ${U}
						token easeType = "${A}"
						token info:id = "Transform"
						token type = "absolute"
						rel xformTarget = <${t}/${C}>
					}`,E=i.map((M,b)=>`			def Preliminary_Behavior "Vida${b}"
			{
				rel triggers = [<${t}/Behaviors/Vida${b}/Empezar>]
				rel actions = <${t}/Behaviors/Vida${b}/Bucle>
				uniform bool exclusive = 0
${I}
				def Preliminary_Action "Bucle"
				{
					${R("serial",!0,[`<${t}/Behaviors/Vida${b}/Bucle/Animar>`])}
					def Preliminary_Action "Animar"
					{
						rel affectedObjects = <${t}/${M}>
						double start = 0
						double duration = ${F}
						double animationSpeed = 1
						bool reversed = 0
						bool reverses = 0
						token info:id = "StartAnimation"
						token multiplePerformOperation = "allow"
					}
				}
			}`),H=n?L.map((M,b)=>{const C=`${t}/Behaviors/Sombrear${b}`;return`			def Preliminary_Behavior "Sombrear${b}"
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
					${R("parallel",!1,L.map((U,A)=>`<${C}/Todas/Cambiar${A}>`))}
${L.map((U,A)=>N(`Cambiar${A}`,`Sombra${A}`,b===A?"SombraSi":"SombraNo",.01,"none")).join(`
`)}
				}
			}`}):[],O=L.map((M,b)=>{const C=`${t}/Behaviors/Separar${b}`,U=[...e.planes.map(A=>[`Mover${A.layer}`,`Capa${A.layer}`,`Meta${b}_${A.layer}`,.6]),...a?[["MoverFondo","MarcasFondo",`Meta${b}_Fondo`,.6]]:[],["Elegir","Elegido",`Sitio${b}`,.25]];return`			def Preliminary_Behavior "Separar${b}"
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
					${R("parallel",!1,U.map(A=>`<${C}/Todas/${A[0]}>`))}
${U.map(A=>N(...A,"inout")).join(`
`)}
				}
			}`});return`${D.join(`
`)}
		def Scope "Behaviors"
		{
${[...E,...O,...H].join(`
`)}
		}`}async function Kt(e,t,a){const n=Math.max(t.width,t.height),s=e.some(u=>u.dirt.length),i=a.wiggle||s||a.motes.length>0,r=a.shadow?a.buttons?L.map(a.shadow):[a.shadow(1)]:[],o=a.marks?He(t):null,l=a.buttons?he(t,L[a.opensAt]):t,c=Math.min(...l.planes.map(u=>u.z)),d=t.planes.map(u=>u.z).sort((u,$)=>u-$),g=Math.min(.004,...d.slice(1).map((u,$)=>u-d[$]).filter(u=>u>0)),y=Math.max(2e-4,g*.25*L[0]),f=u=>ze(u,t)+e[u.layer].dirt.map(($,k)=>`
		def Xform "Grunge${k}"
		{
			${fe("double3","xformOp:scale",Ft(k,u.layer))}
			uniform token[] xformOpOrder = ["xformOp:scale"]
${Ut(u,t,k,y)}
		}`).join(""),m=a.buttons?"/Diorama/Scenes/Scene":"/Diorama",w=`${l.planes.map(u=>`	def Xform "Capa${u.layer}"
	{
		double3 xformOp:translate = (0, ${v(t.height/2)}, ${v(u.z)})
		uniform token[] xformOpOrder = ["xformOp:translate"]
		${a.wiggle||s?`def Xform "Wiggle"
		{
			${a.wiggle?fe("double3","xformOp:translate",Wt(a.layerIndex(u.layer),n)):"double3 xformOp:translate = (0, 0, 0)"}
			uniform token[] xformOpOrder = ["xformOp:translate"]
			${f(u)}
		}`:ze(u,t)}
${o?xe(o.tick,-t.height/2):""}
	}`).join(`
`)}
${a.motes.length?G("Motas",[0,0,0],a.motes.map(Ht).join(`
`)):""}
${r.map((u,$)=>$e(`Sombra${$}`,a.buttons&&$!==a.opensAt,Gt(u,$))).join(`
`)}
${o?G("MarcasFrente",[0,0,0],xe(o.front)+(a.stamp?`
`+Xt(o.stamp):""))+`
`+G("MarcasFondo",[0,0,c],xe(o.back)):""}
${a.buttons?qt(t,m,o,r.length>0,a.opensAt,[...a.wiggle||s?t.planes.map(u=>`Capa${u.layer}/Wiggle`):[],...a.motes.length?["Motas"]:[]]):""}`,S=`#usda 1.0
(
	customLayerData = {
		string creator = "Diorame"
	}
	defaultPrim = "Diorama"
	metersPerUnit = 1
	upAxis = "Y"${i?`
	startTimeCode = 0
	endTimeCode = ${F*Z}
	timeCodesPerSecond = ${Z}
	framesPerSecond = ${Z}`:""}
)

def Xform "Diorama" (
	kind = "component"
)
{
	def Scope "Materiales"
	{${t.planes.map(u=>Q(`M${u.layer}`,`color${u.layer}.jpg`,e[u.layer].alpha?`alfa${u.layer}.png`:null)).join("")}${[...new Set(a.motes.map(u=>u.grey))].map(u=>Lt(Ge(u),Array(3).fill(v(Nt(u))).join(", "))).join("")}${t.planes.flatMap(u=>e[u.layer].dirt.map(($,k)=>Q(`Grunge${u.layer}_${k}`,null,`grunge${u.layer}_${k}.jpg`))).join("")}${r.map((u,$)=>Q(`Sombra${$}`,null,`sombra${$}.png`)).join("")}${o&&a.stamp?Q("Sello","sello.jpg","sello.png"):""}${o||a.buttons?Q("Tintas","tintas.jpg",null):""}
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
${w}
		}
	}`:w}
}
`,h=async u=>new Uint8Array(await u.arrayBuffer()),p=[["diorama.usda",new TextEncoder().encode(S)]];for(const u of t.planes){p.push([`texturas/color${u.layer}.jpg`,await h(e[u.layer].color)]);const $=e[u.layer].alpha;$&&p.push([`texturas/alfa${u.layer}.png`,await h($)]);for(const[k,z]of e[u.layer].dirt.entries())p.push([`texturas/grunge${u.layer}_${k}.jpg`,await h(z)])}for(const[u,$]of r.entries()){const k=Be($.canvas);_($.canvas),p.push([`texturas/sombra${u}.png`,await h(await oe(k,"image/png"))]),_(k)}return(o||a.buttons)&&p.push(["texturas/tintas.jpg",await h(await Vt())]),o&&a.stamp&&p.push(["texturas/sello.jpg",await h(a.stamp.color)],["texturas/sello.png",await h(a.stamp.alpha)]),Rt(p)}const Zt=.45,Te=.5,Jt=20;let le=null;async function Qt(e,t,a){if(le?.project===e&&(le.grunge||!t))return le;const n=await ht(e,a),s=t?await zt(Re(e).grunge):null;try{const i=[];for(const r of n.layers){if(!a())throw new Error("superseded");i.push(await Fe(r,n.box,s))}return le={project:e,grunge:t,scene:kt(n),files:i}}finally{De(n.layers),s&&_(s.picture)}}async function ea(e,t,a){const{scene:n,files:s}=await Qt(e,t.grunge,a),{motes:i}=Re(e),r=t.marks&&n.layers.length>1,o=t.marks?await It():null,l=Mt(n,Zt,r?Te:Te*L[t.spread]);return Kt(t.grunge?s:s.map(c=>({...c,dirt:[]})),l,{wiggle:t.wiggle,layerIndex:c=>n.layers[c].index,motes:t.particles?xt(l,i,bt(i)):[],buttons:r,opensAt:t.spread,marks:t.marks,stamp:o?await Ot(o):null,shadow:t.shadow?c=>At(n,he(l,c),512,St(Jt)):null})}let X=null;async function ta(e,t,a){const n=JSON.stringify(t);if(!X||X.project!==e||X.choice!==n){const i=await ea(e,t,a);if(!a())throw new Error("superseded");X&&URL.revokeObjectURL(X.url),X={project:e,choice:n,url:URL.createObjectURL(i)}}const{url:s}=X;return()=>{const i=document.createElement("a");i.rel="ar",i.href=s,i.download="diorama.usdz",i.append(document.createElement("img")),i.style.display="none",document.body.append(i),i.click(),window.setTimeout(()=>i.remove(),1e3)}}const aa=[{key:"grunge",icon:"fx-grunge",label:"fx.texture.grunge.label"},{key:"particles",icon:"fx-particles",label:"fx.atmosphere.particles.label"},{key:"wiggle",icon:"fx-wiggle",label:"fx.atmosphere.stopMotion.label"},{key:"shadow",icon:"table-shadow",label:"viewer.table.fx.shadow"},{key:"marks",icon:"format-frame",label:"viewer.table.fx.marks"}];function qe({apple:e=!1,pick:t,onPick:a,on:n,off:s}){const{t:i}=Me();return x.jsx(x.Fragment,{children:aa.map(r=>x.jsxs("button",{type:"button","aria-pressed":t[r.key],onClick:()=>a({...t,[r.key]:!t[r.key]}),style:t[r.key]?n:s,children:[x.jsx(V,{name:r.icon,size:18}),i(e&&r.key==="marks"?"viewer.table.fx.marksApple":r.label)]},r.key))})}const na={look:"viewer.table.hint.look",help:"viewer.table.hint.help",tap:"viewer.table.hint.tap",plain:"viewer.table.hint.plain",on:"viewer.table.hint.on",adrift:"viewer.table.hint.adrift"},oa=7e3,ra=P.forwardRef(function({shown:t,hint:a,bare:n,pick:s,measures:i,onPick:r,onSize:o,onSpread:l,onDrop:c,onAgain:d,onExit:g},y){const{t:f,language:m}=Me(),[w,S]=P.useState(!1),[h,p]=P.useState(!1),[u,$]=P.useState(!1);P.useEffect(()=>{if($(!1),S(!1),a!=="on")return;const I=window.setTimeout(()=>$(!0),oa);return()=>window.clearTimeout(I)},[a]);const k=a==="on"||a==="adrift",z=a==="tap"||a==="plain",j=x.jsx("span",{role:"status",style:{font:`500 14px/1.4 ${et.manrope}`,color:Pe.white,textShadow:"0 1px 6px rgba(0,0,0,0.8)",textAlign:"center",maxWidth:340},children:f(na[a])}),T=I=>I<1?`${Math.round(I*100)} cm`:`${I.toLocaleString(m,{minimumFractionDigits:1,maximumFractionDigits:1})} m`,D=(I,R,N,E,H,O,M,b)=>x.jsxs("label",{style:{...me,flex:1,minWidth:0,cursor:"default"},children:[x.jsx(V,{name:R,size:18}),x.jsx("input",{type:"range","aria-label":I,"aria-valuetext":M,title:I,min:E,max:H,step:O,value:N,onChange:C=>b(Number(C.target.value)),style:{flex:1,minWidth:0,touchAction:"pan-x"}}),x.jsx("span",{style:{minWidth:52,textAlign:"right",fontVariantNumeric:"tabular-nums"},children:M})]});return x.jsxs("div",{ref:y,"data-table-overlay":"",style:{position:"fixed",inset:0,zIndex:3,display:t?"block":"none",touchAction:"none",userSelect:"none",WebkitUserSelect:"none"},children:[!n&&x.jsxs(x.Fragment,{children:[x.jsxs("div",{style:{position:"absolute",top:"max(12px, env(safe-area-inset-top))",left:12,right:12,display:"flex",justifyContent:"space-between"},children:[x.jsx(Ee,{onClick:g}),x.jsx("button",{type:"button","aria-expanded":w,"aria-label":f("viewer.fx"),title:f("viewer.fx"),onClick:()=>S(I=>!I),style:ve,children:x.jsx(V,{name:"sparkles",size:20})})]}),w&&x.jsx("div",{style:{position:"absolute",top:"calc(max(12px, env(safe-area-inset-top)) + 52px)",right:12,display:"grid",gap:8},children:x.jsx(qe,{pick:s,onPick:r,on:{...K,justifyContent:"flex-start"},off:{...me,justifyContent:"flex-start"}})}),x.jsxs("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",flexDirection:"column",alignItems:"center",gap:10},children:[!u&&j,k&&x.jsxs("div",{style:{width:"100%",maxWidth:420,display:"grid",gap:10},children:[h&&x.jsx("div",{style:{display:"flex"},children:D(f("viewer.table.spread"),"layers",Math.min(2,i.spread),0,2,.01,T(i.spread*i.size),l)}),x.jsxs("div",{style:{display:"flex",gap:8},children:[D(f("viewer.table.size"),"maximize",Math.min(2,i.size),.1,2,.01,T(i.size),o),x.jsx("button",{type:"button","aria-expanded":h,"aria-label":f("viewer.table.spread"),title:f("viewer.table.spread"),onClick:()=>p(I=>!I),style:h?{...K,width:44,padding:0}:ve,children:x.jsx(V,{name:"layers",size:20})})]})]}),z&&x.jsxs("button",{type:"button",onClick:c,style:K,children:[x.jsx(V,{name:"table",size:18}),f("viewer.table.drop")]}),k&&x.jsxs("button",{type:"button",onClick:d,style:me,children:[x.jsx(V,{name:"target",size:18}),f("viewer.table.again")]})]})]}),n&&a==="adrift"&&x.jsx("div",{style:{position:"absolute",left:12,right:12,bottom:"max(16px, env(safe-area-inset-bottom))",display:"flex",justifyContent:"center"},children:j})]})}),sa={empty:"viewer.table.empty",failed:"viewer.table.failed",camera:"viewer.table.camera",unavailable:"viewer.send.unavailable",unsupported:"viewer.table.unsupported"};function ia({project:e,pick:t,onPick:a,way:n,arrived:s,onClose:i}){const{t:r}=Me(),[o,l]=P.useState(n?"making":"unsupported"),[c,d]=P.useState(0),[g,y]=P.useState(s),f=P.useRef(t);f.current=t;const[m,w]=P.useState(!1),[S,h]=P.useState("look"),[p,u]=P.useState(!1),[$,k]=P.useState({size:0,spread:0}),z=P.useRef(null),j=P.useRef(null),T=P.useRef(null),D=P.useRef(!1),I=P.useRef(i);I.current=i;const R=P.useCallback(async()=>{if(!(!j.current||D.current)){D.current=!0;try{await j.current(),J.tableOpened(n)}catch(O){console.warn("[table] camera",O),l("camera"),J.tableFailed("camera")}finally{D.current=!1}}},[n]);P.useEffect(()=>{if(!n){J.tableFailed("unsupported");return}let O=!1,M=()=>{};const b=()=>!O,C=()=>{const A=T.current;A&&k({size:A.sizeNow(),spread:A.spreadNow()})};return(async()=>{if(n==="apple"){const W=await ta(e,f.current,b);j.current=async()=>{W(),I.current()};return}const{prepareArTable:A}=await tt(async()=>{const{prepareArTable:W}=await import("./arTable-Bc5SzFEP.js");return{prepareArTable:W}},__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10])).catch(()=>{throw new Error("unavailable")}),B=await A(e,b);M=B.free,j.current=async()=>{u(!1),T.current=await B.open(z.current,f.current,{onHint:h,onResized:C,onTapped:()=>u(W=>!W),onEnd:W=>{T.current=null,W&&J.tablePlaced(),O||I.current()}}),C(),l("open")}})().then(()=>{O||(l("ready"),!g&&navigator.userActivation?.isActive?R():y(!0))}).catch(A=>{if(O)return;const B=A instanceof Error?A.message:"",W=B===ye?"empty":B==="unavailable"?"unavailable":"failed";console.warn("[table]",A),l(W),J.tableFailed(W==="failed"?"making":W)}),()=>{O=!0,T.current?.end(),j.current=null,M()}},[c,n==="apple"?JSON.stringify(t):""]);const N=P.useRef(null);P.useEffect(()=>{N.current?.focus()},[]);const E=o==="making"||o==="ready"||o==="open"?null:sa[o],H=O=>{a(O),T.current?.setPick(O),n==="apple"&&l("making")};return x.jsxs(x.Fragment,{children:[o!=="open"&&x.jsx("div",{ref:N,tabIndex:-1,role:"dialog","aria-modal":"true","aria-label":r("viewer.table.button"),style:{...at,zIndex:2,outline:"none",background:Pe.viewer.backdrop},children:x.jsxs("div",{style:nt,children:[x.jsxs("div",{style:{display:"flex",alignItems:"center",gap:8},children:[x.jsx("strong",{role:E?"alert":"status",style:{flex:1,fontSize:E?14:17},children:r(E??(s?"viewer.table.arrived":o==="making"?"viewer.table.making":"viewer.table.ready"))}),!s&&x.jsx(Ee,{onClick:i})]}),!E&&g&&x.jsx("span",{children:r("viewer.table.where")}),!E&&g&&x.jsxs("button",{type:"button",disabled:o!=="ready",onClick:()=>void R(),style:{...K,opacity:o==="ready"?1:.55},children:[x.jsx(V,{name:"table",size:18}),r(o==="ready"?"viewer.table.button":"viewer.table.making")]}),o==="camera"&&x.jsx("button",{type:"button",onClick:()=>void R(),style:K,children:r("viewer.receive.retry")}),o==="failed"&&x.jsx("button",{type:"button",onClick:()=>{l("making"),d(O=>O+1)},style:K,children:r("viewer.receive.retry")}),o==="unavailable"&&x.jsx(ot,{}),x.jsxs("div",{style:{display:"flex",gap:8},children:[!E&&g&&x.jsxs("button",{type:"button","aria-expanded":m,onClick:()=>w(O=>!O),style:{...Se,flex:1},children:[r("viewer.table.settings"),x.jsx(V,{name:m?"chevron-up":"chevron-down",size:16})]}),s&&x.jsx("button",{type:"button",onClick:i,style:{...Se,flex:1},children:r("viewer.table.justLook")})]}),!E&&g&&m&&x.jsxs(x.Fragment,{children:[x.jsx("div",{role:"group","aria-label":r("viewer.fx"),style:{display:"flex",flexWrap:"wrap",gap:8},children:x.jsx(qe,{apple:n==="apple",pick:t,onPick:H,on:st,off:rt})}),x.jsx(dt,{spread:t.spread,onPick:O=>H({...t,spread:O})})]}),!E&&x.jsx("span",{style:it,children:r("viewer.table.private")})]})}),n==="android"&&x.jsx(ra,{ref:z,shown:o==="open",hint:S,bare:p,pick:t,measures:$,onPick:H,onSize:O=>{T.current?.size(O),k(M=>({...M,size:O}))},onSpread:O=>{T.current?.spread(O),k(M=>({...M,spread:O}))},onDrop:()=>T.current?.drop(),onAgain:()=>T.current?.again(),onExit:()=>T.current?.end()})]})}const pa=Object.freeze(Object.defineProperty({__proto__:null,default:ia},Symbol.toStringTag,{value:"Module"}));export{ue as G,Tt as I,F as L,Pt as R,Te as T,ce as W,ma as a,Zt as b,St as c,_ as d,He as e,xt as f,gt as g,bt as h,Jt as i,ht as j,Re as k,Mt as l,yt as m,zt as n,It as o,pa as p,De as r,At as s,pt as w};
