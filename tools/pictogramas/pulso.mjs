// El pulso. Tres reglas, las mismas para toda la familia:
//  1. lo recto se queda recto; 2. lo redondo es un pelo desigual, siempre hacia el mismo lado; 3. cada esquina, con su propio radio.
import svgpath from 'svgpath';
const f=n=>+n.toFixed(2),TAU=2*Math.PI;
const RING=[.034,.014],DOT=[.055,.02],CORNER={tl:.8,tr:1.25,br:.95,bl:1.45};
const wave=(t,[a,b],k)=>1+k*(a*Math.cos(2*(t+.45))+b*Math.cos(3*(t-.5)));
const dw=(t,[a,b],k)=>-k*(2*a*Math.sin(2*(t+.45))+3*b*Math.sin(3*(t-.5)));
function round(cx,cy,r,a0,sweep,amp,k){const n=Math.max(1,Math.ceil(Math.abs(sweep)/(TAU/6)-1e-6)),d=sweep/n;const P=t=>{const q=r*wave(t,amp,k);return [cx+q*Math.cos(t),cy+q*Math.sin(t)]},T=t=>{const q=r*wave(t,amp,k),u=r*dw(t,amp,k);return [u*Math.cos(t)-q*Math.sin(t),u*Math.sin(t)+q*Math.cos(t)]};
 let o='';for(let i=0;i<n;i++){const s=a0+i*d,e=s+d,h=4/3*Math.tan(d/4),p=P(s),q=P(e),u=T(s),v=T(e);o+='C'+[p[0]+u[0]*h,p[1]+u[1]*h,q[0]-v[0]*h,q[1]-v[1]*h,q[0],q[1]].map(f).join(' ')}return {start:P(a0).map(f),path:o,end:P(a0+sweep)}}
function centre(p,r,large,sw,q){const dx=(p[0]-q[0])/2,dy=(p[1]-q[1])/2,d2=dx*dx+dy*dy;r=Math.max(r,Math.sqrt(d2));const c=Math.sqrt(Math.max(0,(r*r-d2)/d2))*(large===sw?-1:1),cx=c*dy+(p[0]+q[0])/2,cy=-c*dx+(p[1]+q[1])/2;
 const a=Math.atan2(p[1]-cy,p[0]-cx);let s=Math.atan2(q[1]-cy,q[0]-cx)-a;if(sw&&s<=1e-9)s+=TAU;if(!sw&&s>=-1e-9)s-=TAU;return {cx,cy,r,a,s}}
function line(d,k){const seg=[];let p=[0,0],s=[0,0];svgpath(d).abs().unshort().iterate(q=>{const [c,...a]=q,o={c,a,p};if(c==='M'){p=s=[a[0],a[1]]}else if(c==='Z')p=s;else if(c==='H')p=[a[0],p[1]];else if(c==='V')p=[p[0],a[0]];else p=a.slice(-2);o.q=p;seg.push(o)});
 const isLine=x=>x&&'LHVZ'.includes(x.c);
 // esquinas: un cuarto de círculo entre dos rectas en ángulo recto
 seg.forEach((x,i)=>{if(x.c!=='A')return;const g=centre(x.p,x.a[0],x.a[3],x.a[4],x.q);x.g=g;const straight=Math.abs(Math.abs(g.s)-Math.PI/2)<.02;
  let j=i-1;const prev=seg[j]?.c==='M'?null:seg[j],next=seg[i+1];
  if(straight&&(isLine(prev)||isLine(next)||(seg[j]?.c==='M'))&&x.a[0]<=3){const kx=Math.abs(x.p[0]-g.cx)>Math.abs(x.q[0]-g.cx)?x.p[0]:x.q[0],ky=Math.abs(x.p[1]-g.cy)>Math.abs(x.q[1]-g.cy)?x.p[1]:x.q[1];
   const key=(ky<g.cy?'t':'b')+(kx<g.cx?'l':'r'),r=x.a[0]*(1+k*(CORNER[key]-1));const mv=P=>[kx+(P[0]-kx)*r/x.a[0],ky+(P[1]-ky)*r/x.a[0]];x.corner={r,p:mv(x.p),q:mv(x.q)}}});
 let o='';seg.forEach((x,i)=>{const n=seg[i+1];if(x.c==='M'){let P=x.q;if(n?.corner&&isLine(seg.slice(i).find(y=>y.c==='Z')||{c:'x'}))P=n.corner.p;
   // el cierre de una esquina en el punto de partida
   const sub=[];for(let j=i+1;j<seg.length&&seg[j].c!=='M';j++)sub.push(seg[j]);const last=sub[sub.length-1]?.c==='Z'?sub[sub.length-2]:null;if(last?.corner&&Math.hypot(last.q[0]-P[0],last.q[1]-P[1])<.02)P=last.corner.q;
   if(n?.c==='A'&&!n.corner){P=round(n.g.cx,n.g.cy,n.g.r,n.g.a,n.g.s,RING,k).start}
   o+='M'+P.map(f).join(' ')}
  else if(x.c==='Z')o+='Z';
  else if(isLine(x)){let Q=x.q;if(n?.corner)Q=n.corner.p;else if(n?.c==='A')Q=round(n.g.cx,n.g.cy,n.g.r,n.g.a,n.g.s,RING,k).start;o+='L'+Q.map(f).join(' ')}
  else if(x.c==='A'){if(x.corner){const h=.5523,c=x.corner,kx=Math.abs(x.p[0]-x.g.cx)>Math.abs(x.q[0]-x.g.cx)?x.p[0]:x.q[0],ky=Math.abs(x.p[1]-x.g.cy)>Math.abs(x.q[1]-x.g.cy)?x.p[1]:x.q[1];o+='C'+[c.p[0]+(kx-c.p[0])*h,c.p[1]+(ky-c.p[1])*h,c.q[0]+(kx-c.q[0])*h,c.q[1]+(ky-c.q[1])*h,c.q[0],c.q[1]].map(f).join(' ')}else o+=round(x.g.cx,x.g.cy,x.g.r,x.g.a,x.g.s,RING,k).path}
  else o+=x.c+x.a.map(f).join(' ')});return o}
const dot=(x,y,r,k)=>{const q=round(x,y,r,-.35,TAU,DOT,k);return 'M'+q.start.join(' ')+q.path+'Z'};
export const pulso=(d,k=1)=>{const [a,mass='']=d.split('|'),[l,...ds]=a.split('•');return {l:l?line(l,k):'',s:ds.map(q=>{const [x,y,r=1.9]=q.split(' ').map(Number);return dot(x,y,k?Math.max(r,1.2):r,k)}).join('')+mass}};
