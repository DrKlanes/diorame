import{X as _a,x as qa,S as Na,s as co,B as Ia,m as ja,n as Yt,o as No,q as za,t as Io,u as Oa,v as $a,w as Ua,A as Ga,y as Wa,z as Xa}from"./index-Drnu-iIq.js";const Ka=17.2,jo=`#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`,Xe=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uRes; uniform float uPxMm; uniform float uSeed;
float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(h12(i),h12(i+vec2(1,0)),u.x), mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),u.x),u.y); }
vec3 s2l(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045,c)); }
vec3 l2s(vec3 c){ c=max(c,0.); return mix(c*12.92, 1.055*pow(c,vec3(1./2.4))-.055, step(.0031308,c)); }
float pick(vec4 a, vec4 b, int i){ return i<4 ? a[i] : b[i-4]; }
// pendiente de la densidad suavizada a escala de ±0,5 mm: distingue un degradado (pendiente) de una zona plana casi llena
float slope(sampler2D LA, sampler2D LB, vec2 uv, int i, float pxmm){ vec2 h=vec2(.5*pxmm)/uRes;
  float gx=pick(texture(LA,uv+vec2(h.x,0)),texture(LB,uv+vec2(h.x,0)),i)-pick(texture(LA,uv-vec2(h.x,0)),texture(LB,uv-vec2(h.x,0)),i);
  float gy=pick(texture(LA,uv+vec2(0,h.y)),texture(LB,uv+vec2(0,h.y)),i)-pick(texture(LA,uv-vec2(0,h.y)),texture(LB,uv-vec2(0,h.y)),i);
  return abs(gx)+abs(gy); }
`,Po=`
uniform sampler2D uExB, uExR, uExLut; uniform vec2 uExBSize, uExRSize; uniform float uExPxMm;
vec2 hash2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
float exS(sampler2D T, vec2 sz, float row, vec2 mm, float seed){
  vec2 uv=mm*uExPxMm/sz; vec2 g=uv*3.4641016;
  vec2 sk=vec2(g.x, -.57735027*g.x+1.15470054*g.y); vec2 b=floor(sk), f=fract(sk); float z=1.-f.x-f.y;
  vec2 v1,v2,v3; vec3 w;
  if(z>0.){ w=vec3(z,f.y,f.x); v1=b; v2=b+vec2(0,1); v3=b+vec2(1,0); } else { w=vec3(-z,1.-f.y,1.-f.x); v1=b+vec2(1); v2=b+vec2(1,0); v3=b+vec2(0,1); }
  w=pow(w,vec3(5.)); w/=(w.x+w.y+w.z);
  vec2 dx=dFdx(uv), dy=dFdy(uv);
  float t1=textureGrad(T,uv+hash2(v1+seed),dx,dy).r, t2=textureGrad(T,uv+hash2(v2+seed),dx,dy).r, t3=textureGrad(T,uv+hash2(v3+seed),dx,dy).r;
  float G=(dot(w,vec3(t1,t2,t3))-.5)*inversesqrt(dot(w,w))+.5;
  return texture(uExLut, vec2(clamp(G,0.,1.)*(255./256.)+.5/256., row)).r*2.;
}
float exThick(vec2 mm, float seed){ return exS(uExB, uExBSize, .25, mm, seed); }
float exThickR(vec2 mm, float seed){ return exS(uExR, uExRSize, .75, mm, seed); }
float exT(vec2 mm, float seed, float sel){ return sel<.5 ? exThick(mm,seed) : exThickR(mm,seed); }   // negro: tinta oscura; rojo: tintas claras
`,Ao=`
vec3 oklabL(vec3 c){
  float l=.4122214708*c.r+.5363325363*c.g+.0514459929*c.b, m=.2119034982*c.r+.6806995451*c.g+.1073969566*c.b, s=.0883024619*c.r+.2817188376*c.g+.6299787005*c.b;
  l=pow(max(l,1e-7),1./3.); m=pow(max(m,1e-7),1./3.); s=pow(max(s,1e-7),1./3.);
  return vec3(.2104542553*l+.7936177850*m-.0040720468*s, 1.9779984951*l-2.4285922050*m+.4505937099*s, .0259040371*l+.7827717662*m-.8086757660*s); }`,He=`layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
void put(inout vec4 A, inout vec4 B, int i, float v){ if(i<4) A[i]=v; else B[i-4]=v; }`,ot=Xe+`uniform vec2 uOff; uniform vec2 uImg;
vec2 gpx(){ return gl_FragCoord.xy+uOff; }
`,Va=Xe+He+`
uniform vec3 uInk[8]; uniform int uN; uniform vec3 uPaper; uniform float uMu;
void main(){
  ivec2 f=ivec2(gl_FragCoord.xy); int Z=f.x/33, X=f.x-Z*33, Y=f.y;
  vec3 t=s2l(vec3(float(X),float(Y),float(Z))/32.);
  float H[8]; for(int i=0;i<8;i++) H[i]=0.;
    // Mínimos cuadrados en densidad óptica con regularización L2 «consciente del tono»: cada tinta paga menos cuanto más
    // paralela es su densidad a la del color buscado (un gris lo imprimen el gris y el negro; un rojo, el rojo). Es estrictamente
    // convexo → solución ÚNICA y CONTINUA en el color (sin umbrales L1 que se coman las luces ni saltos entre tintas).
    vec3 P=max(uPaper,vec3(.05)); vec3 b=-log(clamp(t/P,.003,1.)); vec3 Wc=vec3(.9,1.5,.6);
    float bn=sqrt(dot(Wc*b,b))+1e-4;
    vec3 a[8]; float lam[8];
    for(int i=0;i<8;i++){ a[i]= i<uN ? -log(clamp(uInk[i]/P,.003,1.)) : vec3(0.);
      float an=sqrt(dot(Wc*a[i],a[i]))+1e-4; float c=clamp(dot(Wc*a[i],b)/(an*bn),0.,1.);
      lam[i]=dot(Wc*a[i],a[i])*(uMu*.02+ .9*pow(1.-c,1.5)) ; }
    float D[8]; for(int i=0;i<8;i++) D[i]=0.;
    vec3 r=b;
    for(int it=0;it<80;it++){ for(int k=0;k<8;k++){ if(k<uN){
      float n2=dot(Wc*a[k],a[k]); vec3 rk=r+D[k]*a[k];
      float nd=clamp(dot(Wc*a[k],rk)/(n2+lam[k]+1e-6),0.,1.); r=rk-nd*a[k]; D[k]=nd; } } }
    float YP=dot(P,vec3(.2126,.7152,.0722));
    for(int i=0;i<8;i++){ if(i<uN){ float Yi=clamp(dot(uInk[i],vec3(.2126,.7152,.0722))/YP,.001,.999); H[i]=clamp((1.-pow(Yi,D[i]))/(1.-Yi),0.,1.); } }
  vec4 A=vec4(0),B=vec4(0); for(int i=0;i<8;i++){ if(i<uN) put(A,B,i,H[i]); }
  oA=A; oB=B; }`,Ha=Xe+`
out vec4 o;
uniform sampler2D uSrc; uniform vec2 uSrcRes; uniform float uSmoothPx; uniform vec3 uSrcPaper; uniform vec3 uPaper;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec4 c0=texture(uSrc,uv); vec3 ctr=mix(vec3(1.),c0.rgb,c0.a);
  vec3 acc=vec3(0); float wsum=0.; float r=max(uSmoothPx,.0001);
  for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){
    vec2 off=vec2(i,j)*r*.5/uSrcRes;
    vec4 s=texture(uSrc,uv+off); vec3 c=mix(vec3(1.),s.rgb,s.a);
    float ws=exp(-float(i*i+j*j)/4.5), wr=exp(-dot(c-ctr,c-ctr)/.012);
    acc+=c*ws*wr; wsum+=ws*wr; }
  vec3 cl=s2l(acc/wsum)/s2l(uSrcPaper)*uPaper;
  o=vec4(l2s(min(cl,vec3(1.))),1.);
}`,Ya=Xe+He+`
uniform sampler2D uPrep, uSetA, uSetB; uniform int uN; uniform float uMinDot;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; vec3 c=clamp(texture(uPrep,uv).rgb,0.,1.)*32.;
  float z0=min(floor(c.b),31.), fz=c.b-z0;
  vec2 q0=vec2(z0*33.+c.r+.5, c.g+.5)/vec2(1089.,33.), q1=vec2((z0+1.)*33.+c.r+.5, c.g+.5)/vec2(1089.,33.);
  vec4 A=mix(texture(uSetA,q0),texture(uSetA,q1),fz), B=mix(texture(uSetB,q0),texture(uSetB,q1),fz);
  // tonos muy bajos: la trama no sujeta el punto y se pierden, pero sin escalón
  A*=smoothstep(vec4(uMinDot*.25),vec4(uMinDot*1.25),A); B*=smoothstep(vec4(uMinDot*.25),vec4(uMinDot*1.25),B);
  oA=A; oB=B;
}`,Qa=Xe+He+`
uniform sampler2D uRawA, uRawB, uWA, uWB; uniform int uN; uniform float uFill;
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec4 rA=texture(uRawA,uv), rB=texture(uRawB,uv), wA=texture(uWA,uv), wB=texture(uWB,uv);
  vec4 A=vec4(0), B=vec4(0);
  for(int i=0;i<8;i++){ if(i<uN){
    float d=pick(rA,rB,i), W=pick(wA,wB,i), cov=0., Wc=0.;
    for(int j=0;j<8;j++){ if(j>i && j<uN){ cov+=pick(rA,rB,j); Wc+=pick(wA,wB,j); } }   // tintas que imprimen después (más oscuras)
    float rho=min(1., W/max(.25, 1.-min(Wc,.95)));                                  // densidad de esta tinta alrededor, sin contar los huecos
    // solo bajo tinta oscura SÓLIDA (bordes de formas): en zonas de tono la sobreimpresión ya la decide la separación y rellenar
    // allí oscurecía y manchaba los degradados
    float sol=0.; for(int j=0;j<8;j++){ if(j>i && j<uN) sol=max(sol, pick(rA,rB,j)); }
    float f=min(rho,1.)*smoothstep(.85,.97,sol)*smoothstep(.035,.13,W)*uFill;                      // trap fino en bordes; trazos finos, relleno completo
    put(A,B,i,max(d,f)); } }
  oA=A; oB=B; }`,Za=Xe+He+`
uniform sampler2D uSA, uSB; uniform int uN; uniform vec2 uCtr; uniform mat2 uM[8]; uniform vec2 uT[8];
void main(){
  vec2 mm=gl_FragCoord.xy/uPxMm; vec4 A=vec4(0), B=vec4(0);
  for(int i=0;i<8;i++){ if(i>=uN) break;
    vec2 q=uM[i]*(mm-uCtr)+uCtr+uT[i]; vec2 uv=q*uPxMm/uRes; float v=0.;
    if(all(greaterThanEqual(uv,vec2(0))) && all(lessThanEqual(uv,vec2(1)))) v=pick(texture(uSA,uv),texture(uSB,uv),i);
    put(A,B,i,v); }
  oA=A; oB=B;
}`,Ja=Xe+He+`
uniform sampler2D uTexA, uTexB; uniform vec2 uDir; uniform float uSig;
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec4 a=vec4(0), b=vec4(0); float w=0.;
  for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)/18.); vec2 o2=uDir*float(i)*uSig/3./uRes; a+=texture(uTexA,uv+o2)*k; b+=texture(uTexB,uv+o2)*k; w+=k; }
  oA=a/w; oB=b/w; }`,Eo=Xe+Po+He+`
uniform sampler2D uSepA, uSepB, uSolA, uSolB, uLocA, uLocB, uGreen; uniform int uN, uMode;
uniform float uGrain, uLoad, uLpi, uMottle, uStarve, uTexAmp, uStreak, uSolidLv, uTrap; uniform float uExSel[8];
// Grain touch: umbral sobre un campo continuo de ruido azul (un texel = un grano). La cobertura es exactamente x
// (CDF inversa medida del campo), los granos se funden en tonos medios y quedan huecos sueltos en tonos altos. Sin rejilla.
float fmDots(vec2 mm, float x, float s){
  // Grain touch: umbral sobre "ruido verde" (racimos de puntos, como la difusión de error de la riso + tinta que se funde).
  // El campo está ecualizado: umbral x → cobertura x. Se integra con 9 submuestras por píxel, como el sensor del escáner.
  float cov=0.; float tx=uGrain/3.; float px=1./(uPxMm*tx);
  for(int j=0;j<3;j++) for(int i=0;i<3;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+(vec2(i,j)-1.)/3.*px;   // desfase acotado: con semillas altas, float32 perdía las submuestras
    float f=texture(uGreen,p/1024.).r;
    float h=h12(floor(p/3.)+s*3.1);
    float on=step(f,x);
    float load=mix(uLoad,1.,h);                               // grano aislado: no siempre carga tinta plena (medido: 60–80 %)
    float hole=mix(uLoad,1.,fract(h*7.3));                    // hueco aislado: la tinta vecina lo cierra en parte
    cov+= on*mix(load,1.,smoothstep(.3,.7,x)) + (1.-on)*(1.-mix(hole,1.,smoothstep(.7,.3,x))); }
  return cov/9.; }
float amDots(vec2 mm, float x, float s, float a){
  vec2 r=mat2(cos(a),sin(a),-sin(a),cos(a))*mm*(uLpi/25.4);
  float spot=.5+.25*(cos(6.2831853*r.x)+cos(6.2831853*r.y)) + (h12(floor(r)+s)-.5)*.06;
  float aa=fwidth(spot)*.8+.01;
  return smoothstep(1.-x-aa, 1.-x+aa, spot); }
void main(){
  vec2 mm=gl_FragCoord.xy/uPxMm; vec2 uv=gl_FragCoord.xy/uRes;
  vec4 sA=texture(uSepA,uv), sB=texture(uSepB,uv), qA=texture(uSolA,uv), qB=texture(uSolB,uv), lA=texture(uLocA,uv), lB=texture(uLocB,uv);
  vec4 A=vec4(0), B=vec4(0);
  float ang[8]=float[8](.2618,1.309,0.,.7854,.5236,1.0472,.1309,1.1781);
  float sumD=0.; for(int j=0;j<8;j++){ if(j>=uN) break; sumD+=pick(sA,sB,j); }
  for(int i=0;i<8;i++){ if(i>=uN) break;
    float d=pick(sA,sB,i);
    // trapping: donde otra tinta ocupa el sitio y esta plancha está a menos de ~0,2 mm, la tinta se solapa (como un trap real)
    if(d<.05 && sumD-d>.5) d=max(d, uTrap*smoothstep(.04,.3,pick(lA,lB,i)));
    if(d<=0.){ continue; }
    float tone=1.-smoothstep(.06,.18,abs(d-pick(lA,lB,i)));     // zona suave (degradado o tinte) vs. borde/línea
    bool grad= tone>.5 && slope(uLocA,uLocB,uv,i,uPxMm)>.02;
    d=mix(d,1.,smoothstep(max(uSolidLv,.93),.99,d)*(grad?.3:1.));   // casi lleno → se cierra hacia sólido de forma continua (sin escalón)
    if(d>=.995){ put(A,B,i,1.); continue; }
    float s=uSeed*7.31+float(i)*19.17;
    float t=exT(mm,s,uExSel[i]);
    float x=d*(1.+uTexAmp*(t-1.))*(1.+uMottle*.05*(vnoise(mm/28.+s)-.5)*2.);
    x+=uStreak*.05*(vnoise(vec2(mm.x/.35, mm.y/30.)+s*2.3)-.5)*2.;
    float g= uMode==0 ? fmDots(mm,x,s) : amDots(mm,x,s,ang[i]);
    // codifico en un solo valor: zona de línea → d (se umbraliza en SPREAD); zona de tono → puntos ya dibujados
    put(A,B,i, mix(d, g, tone)); }
  oA=A; oB=B;
}`,ua=Xe+Po+He+`
uniform sampler2D uScrA, uScrB, uSepA, uSepB, uLocA, uLocB; uniform int uN; uniform float uBleedPx, uGain, uEdge, uSolidLv; uniform float uExSel[8];
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec2 mm=gl_FragCoord.xy/uPxMm;
  vec4 a=vec4(0), b=vec4(0); float w=0.; float r=max(uBleedPx,.35);
  for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ float k=exp(-float(i*i+j*j)/2.); vec2 o2=vec2(i,j)*r*.5/uRes; a+=texture(uScrA,uv+o2)*k; b+=texture(uScrB,uv+o2)*k; w+=k; }
  a/=w; b/=w;
  vec4 sA=texture(uSepA,uv), sB=texture(uSepB,uv), lA=texture(uLocA,uv), lB=texture(uLocB,uv);
  vec4 A=vec4(0), B=vec4(0);
  for(int i=0;i<8;i++){ if(i>=uN) break;
    float s=uSeed*7.31+float(i)*19.17;
    float v=pick(a,b,i); float d=pick(sA,sB,i);
    float tone=1.-smoothstep(.06,.18,abs(d-pick(lA,lB,i))); bool grad= tone>.5 && slope(uLocA,uLocB,uv,i,uPxMm)>.02;
    if(d>=.995) tone=0.;
    float t=exT(mm,s,uExSel[i])-1., t2=exThickR(mm*2.3+17.,s*1.7)-1.;
    float aa=clamp(.5/(2.*r+1.),.06,.3);
    float edge=smoothstep(uGain-aa, uGain+aa, v + uEdge*(2.2*t+1.6*t2));
    put(A,B,i, mix(edge, v, tone)); }
  oA=A; oB=B; }`,en=Xe+Po+`
out vec4 o;
uniform sampler2D uCovA, uCovB, uFib, uInc, uSolA, uSolB; uniform float uStarve; uniform int uN; uniform vec3 uInk[8]; uniform float uOp[8]; uniform vec3 uPaper;
uniform float uPaperTex, uFibers, uIncl, uVoids, uMottle, uTexAmp; uniform float uExSel[8];
float fbm3(vec2 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*vnoise(p); p=p*2.03+17.1; a*=.5; } return s/.875; }
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec2 mm=gl_FragCoord.xy/uPxMm;
  vec4 F1=texture(uFib, mm/12.), F2=texture(uFib, mat2(.8,.6,-.6,.8)*mm/17.3+.37);
  float fib=max(F1.r,F2.r*.85);
  vec4 I=texture(uInc, mm/61.);
  vec3 c=uPaper*(1.+uPaperTex*(.02*(fbm3(mm/.18)-.5)*2.+.015*(fbm3(mm/2.5)-.5)*2.))*(1.+uFibers*.04*fib);
  c=mix(c, c*vec3(.6,.58,.55), uIncl*I.r); c=mix(c, c*vec3(.8,.84,.92), uIncl*I.g*.7);
  vec4 cA=texture(uCovA,uv), cB=texture(uCovB,uv);
  for(int i=0;i<8;i++){ if(i>=uN) break;
    float k=pick(cA,cB,i); if(k<=0.) continue;
    float s=uSeed*7.31+float(i)*19.17;
    float t=exT(mm,s,uExSel[i]);
    float th=1.+uTexAmp*(t-1.);
    th-=uVoids*.9*smoothstep(.93,.8,t);                         // los huecos reales se abren
    th*=1.+uMottle*.05*(vnoise(mm/28.+s)-.5)*2.;
    th*=1.-uStarve*.12*smoothstep(.7,1.,pick(texture(uSolA,uv),texture(uSolB,uv),i));   // sólidos grandes: el tambor se queda corto de tinta
    k*=1.-uVoids*.5*smoothstep(.6,.9,fib*uFibers);              // fibras que rechazan tinta
    vec3 T=pow(max(uInk[i],vec3(1e-3)), vec3(max(th,0.)));
    c=mix(c, mix(c*T, uPaper*T, uOp[i]), k); }
  o=vec4(l2s(min(c,vec3(1.))),1.); }`,fa=Xe+`
out vec4 o;
uniform sampler2D uComp; uniform float uBlurPx, uNoise; uniform int uNorm; uniform vec3 uPaper;
void main(){ vec2 fc=vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y); vec2 uv=fc/uRes;
  vec3 a=vec3(0); float w=0.; float r=max(uBlurPx,.05);
  for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ float k=exp(-float(i*i+j*j)/(2.*r*r)); a+=s2l(texture(uComp,uv+vec2(i,j)/uRes).rgb)*k; w+=k; }
  vec3 c=a/w;
  if(uNorm==1) c=c/uPaper;
  vec3 s=l2s(min(c,vec3(1.)));
  float n=(h12(fc*.37+uSeed)-.5)*.02 + (h12(floor(fc*.5)+uSeed*1.3)-.5)*.012;
  s+=(vec3(h12(fc+uSeed), h12(fc+uSeed+3.1), h12(fc+uSeed+7.7))-.5)*uNoise*.025 + n*uNoise;
  o=vec4(clamp(s,0.,1.),1.); }`,rt=8,tn={Black:.32,Cornflower:.35,"Light Gray":.4,Gray:.35,Granite:.35,"Metallic Gold":.4,Charcoal:.25,Midnight:.2},on={"#000000":"#25222a"},an=[["Black","#000000"],["Midnight","#435060"],["Mist","#d5e4c0"],["White","#ffffff"],["Hunter Green","#407060"],["Teal","#00838a"],["Green","#00a95c"],["Kelly Green","#67b346"],["Light Lime","#e3ed55"],["RisoFederal Blue","#3d5588"],["Medium Blue","#3255a4"],["Blue","#0078bf"],["Cornflower","#62a8e5"],["Aqua","#5ec8e5"],["Burgundy","#914e72"],["Violet","#9d7ad2"],["Brick","#a75154"],["Bright Red","#f15060"],["Fluorescent Pink","#ff48b0"],["Light Mauve","#e6b5c9"],["Flat Gold","#bb8b41"],["Orange","#ff6c2f"],["Yellow","#ffe800"],["Sunflower","#ffb511"]],nn=[["Fluorescent Pink","#ff48b0"],["Yellow","#ffe800"],["Medium Blue","#3255a4"],["Black","#000000"]],J=e=>(e=e.replace("#",""),[0,2,4].map(o=>parseInt(e.substr(o,2),16)/255)),rn=e=>e<=.04045?e/12.92:Math.pow((e+.055)/1.055,2.4),qe=e=>e.map(rn);function ee(e){const[o,a,t]=qe(e),n=Math.cbrt(.4122214708*o+.5363325363*a+.0514459929*t),r=Math.cbrt(.2119034982*o+.6806995451*a+.1073969566*t),u=Math.cbrt(.0883024619*o+.2817188376*a+.6299787005*t);return[.2104542553*n+.793617785*r-.0040720468*u,1.9779984951*n-2.428592205*r+.4505937099*u,.0259040371*n+.7827717662*r-.808675766*u]}const Dt=(e,o)=>Math.hypot(e[0]-o[0],2*(e[1]-o[1]),2*(e[2]-o[2])),$t=e=>on[e.toLowerCase()]||e,sn=(e,o)=>tn[e]??(ee(J(o))[0]<.3?.3:.15);function mt(e){let o=e>>>0||1;return()=>(o^=o<<13,o>>>=0,o^=o>>17,o^=o<<5,o>>>=0,o/4294967296)}function ln(e,o,a){let t=null,n=1e9;const r=ee(o);for(const[u,c]of e){if(a.has(u))continue;const i=Dt(ee(J(c)),r);i<n&&(n=i,t=[u,c])}return t}const cn={inks:["#000000"],names:["Black"],opac:[.32],printW:240,pxmm:11.8,srcPaper:[1,1,1],smooth:.25,inkCost:.03,pair:.01,trap:1,minDot:.06,solidLv:.8,fill:1,single:.035,misreg:.3,rot:.04,scl:.6,screen:0,grain:.16,inkLoad:.6,lpi:85,gain:.5,bleed:.045,edge:.5,texAmp:.85,mottle:.5,streak:0,voids:.15,starve:.15,paperTex:.2,fibers:.25,incl:.15,paper:"#f3efe6",scanBlur:.7,scanNoise:.35,normWhite:1,seed:1},zo={white:{paper:"#f8f7f3",fibers:.15,incl:0,paperTex:.15},natural:{paper:"#f3efe6",fibers:.25,incl:.12,paperTex:.2},recycled:{paper:"#ebe5d6",fibers:.5,incl:.6,paperTex:.35},cream:{paper:"#f4e9d0",fibers:.3,incl:.15,paperTex:.22}},un={inkSet:"own",maxInks:6,paper:"natural",screen:"grain",screenSize:.5,imperfection:.4,resolution:.7,reprintFps:0},Fe=(e,o,a)=>e+(o-e)*a;function Lo(e,o){return{printW:240,pxmm:o*Fe(.4,1,e)/240,crisp:e<.5,scanBlur:Fe(1,.65,e),scanNoise:Fe(.6,.35,e)}}function fn(e,o){const a=Object.assign({},un,e),t=a.imperfection,n=a.resolution,r=a.screenSize;return Object.assign({...Lo(n,o),screen:a.screen==="dots"?1:0,grain:Fe(.09,.3,r),lpi:Math.round(Fe(120,45,r)),misreg:.04+.6*Math.pow(t,1.6),rot:Fe(.01,.1,t),scl:Fe(.2,1.2,t),edge:Fe(.2,.65,t),voids:Fe(.05,.4,t),texAmp:Fe(.5,1.05,t),starve:Fe(.05,.4,t),mottle:Fe(.3,1.2,t),bleed:Fe(.04,.07,t),inkLoad:Fe(.75,.5,t)},zo[a.paper]||zo.natural)}function mn(e){const o=e.getExtension("EXT_disjoint_timer_query_webgl2");let a="off";const t=new Map,n=new Map,r=[],u=[];let c=0;const i=new Uint8Array(4),h=(s,f)=>{let g=t.get(s);g||(g=[],t.set(s,g)),g.push(f)};return{get mode(){return a},timerAvailable:!!o,setMode(s){a=s==="timer"&&!o?"off":s,t.clear(),n.clear(),r.length=0},frameStart(){a==="sync"&&(e.readPixels(0,0,1,1,e.RGBA,e.UNSIGNED_BYTE,i),c=performance.now()),a==="timer"&&this.poll()},before(s,f){if(n.has(s)||(n.set(s,f),r.push(s)),a!=="timer"||!o)return null;const g=e.createQuery();return e.beginQuery(o.TIME_ELAPSED_EXT,g),g},after(s,f){if(a==="sync"){e.readPixels(0,0,1,1,e.RGBA,e.UNSIGNED_BYTE,i);const g=performance.now();h(s,g-c),c=g}else f&&o&&(e.endQuery(o.TIME_ELAPSED_EXT),u.push({name:s,q:f}))},poll(){if(o)for(;u.length&&e.getQueryParameter(u[0].q,e.QUERY_RESULT_AVAILABLE);){const{name:s,q:f}=u.shift();e.getParameter(o.GPU_DISJOINT_EXT)||h(s,e.getQueryParameter(f,e.QUERY_RESULT)/1e6),e.deleteQuery(f)}},report(){return r.map(s=>{const f=[...t.get(s)??[]].sort((g,E)=>g-E);return{name:s,p50:f.length?f[Math.floor(f.length/2)]:null,n:f.length,info:n.get(s)}})}}}const pn=`onmessage = e => {
	const { vs, list } = e.data; let gl = null;
	try { gl = new OffscreenCanvas(1, 1).getContext('webgl2'); } catch (_) {}
	if (!gl) { postMessage(0); return; }
	gl.getExtension('KHR_parallel_shader_compile');
	const progs = list.map(fs => { const p = gl.createProgram();
		for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
		gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); return p; });
	for (const p of progs) gl.getProgramParameter(p, gl.LINK_STATUS);
	const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
	postMessage(1);
};`,Oo=new Set;let jt=typeof Worker<"u"&&typeof OffscreenCanvas<"u";const dn=()=>jt;function hn(e,o){const a=o.filter(t=>!Oo.has(t));return!a.length||!jt?Promise.resolve():(a.forEach(t=>Oo.add(t)),new Promise(t=>{try{const n=URL.createObjectURL(new Blob([pn],{type:"text/javascript"})),r=new Worker(n),u=c=>{c||(jt=!1),r.terminate(),URL.revokeObjectURL(n),t()};r.onmessage=c=>u(c.data===1),r.onerror=()=>u(!1),r.postMessage({vs:e,list:a})}catch{jt=!1,t()}}))}const vn=ot+`
out vec4 o;
uniform sampler2D uMA, uMB, uFA, uFB, uOri; uniform vec2 uSheetMm; uniform vec3 uMk[6]; uniform int uNk, uMed, uOriRows; uniform vec2 uCOff[6];
uniform float uWobble, uCover, uStroke, uAng, uOverlap, uStrength, uSlop, uDry, uWobMm, uGran, uDryB, uBloom, uFast;
// v23.31 · huecos del rotulador en escala con el Descuido. uGapP: cuántos (punta seca, se queda corta, no se da, zonas sin colorear);
// uGapL: largo de cada familia (×) y radio máximo de las zonas sin colorear en mm
uniform vec4 uGapP, uGapL;
vec4 gDisk[9]; int gNd;                                                        // zonas sin colorear cerca de este píxel (las elige marker)
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.07+11.3; a*=.5; } return s/.9375; }
float mkA(int i, vec2 pmm){ vec2 q=(pmm*uPxMm-uOff)/uRes; return pick(texture(uMA,q),texture(uMB,q),i); }
// rotulador: campo de zona a resolución completa (XEDGE desenfocado), normalizado por su peso. Ningún borde lee la rejilla a ¼.
float mkF(int i, vec2 pmm){ vec2 q=(pmm*uPxMm-uOff)/uRes; vec4 b=texture(uFB,q); return pick(texture(uFA,q),b,i)/max(b.b,.12); }
// cuánto hay de los OTROS rotuladores en este punto (0 = papel o mi zona; 1 = zona de otro)
float othF(int i, vec2 pmm){ vec2 q=(pmm*uPxMm-uOff)/uRes; vec4 a=texture(uFA,q), b=texture(uFB,q); return (a.r+a.g+a.b+a.a+b.r+b.g-pick(a,b,i))/max(b.b,.12); }
// Trazo de rotulador de punta biselada, calibrado con trazos reales (Moisés, 24-oct): extremos casi rectos con esquinas romas,
// banda oscura al FINAL (la punta se para y descarga) y filo fino al empezar; filo oscuro estrecho en los bordes largos (marca
// las costuras al solapar); grano fino de tinta; estrías claras cuando va seco; pulso imperfecto; casi siempre el mismo sentido.
// v23.31: el deshilachado de la salida rápida (mismo cálculo), para el extremo de APOYO de un hueco: se acaba la tinta por los dos lados
float frayEnd(float e, float Lf, float dv, float hw, float wk, float u, float k, float j, float fi, float side){
  float t=clamp(e/Lf,0.,1.);
  float fx=(dv/hw*.5+.5)*15., fid=floor(fx), fr=fx-fid, fn=fid+(fr<.5?-1.:1.);
  float wn=clamp(.5-(.5-abs(fr-.5))*wk/15.*uPxMm,0.,.5), ft=max(.04,.5/(Lf*uPxMm));
  float r0=(.2+.8*pow(h12(vec2(fid,k*5.+j+fi)),.6))*(.5+.5*side)+.12;
  float r1=(.2+.8*pow(h12(vec2(fn,k*5.+j+fi)),.6))*(.5+.5*side)+.12;
  float fibOn=mix(smoothstep(1.-t-ft,1.-t+ft,r0), smoothstep(1.-t-ft,1.-t+ft,r1), wn);
  float gap=smoothstep(.45,.62,vnoise(vec2(dv/(wk*.03),u/7.+k)));
  return fibOn*mix(1.-gap*.9,1.,smoothstep(.65,1.,t))*mix(.55,1.,t); }
float strokes(int i, vec2 p, float fi, float ang, float zs, float kcut, float zdir, float lim, float glim, float tidy, float ct){
  vec2 dir=vec2(cos(ang),sin(ang)), nr=vec2(-dir.y,dir.x);
  float u=dot(p,dir), v=dot(p,nr);
  float W=uStroke, sp=W*(1.-uOverlap);
  float kc=floor(v/sp); float D=0.;
  // v23.18: ventanas de candidatos COMPLETAS. Con dk −1…2 y dj −1…0 se perdían trazos que sí llegaban a este píxel (la pasada
  // se curva y se inclina hasta ~7 mm; el trazo siguiente empieza antes de su celda): cada pérdida dejaba un corte seco y recto
  // (rendija de papel con canto en escalera). Ahora −5…5 y −1…1, con un descarte barato antes de leer nada.
  for(int dk=-5; dk<=5; dk++){
    float k=kc+float(dk); float hk=h12(vec2(k,fi*7.3+uSeed*.17+zs));
    float wk=W*(.95+.25*h12(vec2(k,fi+2.2+zs)));
    float vc=(k+.5)*sp+(hk-.5)*sp*.45;                                        // separación irregular entre pasadas
    float slope=(h12(vec2(k,fi+5.5+zs))-.5)*.022*(1.-.85*tidy);                 // en figuras alargadas se va recto a lo largo
    float sgn= h12(vec2(k,fi+9.9+zs))<.8 ? zdir : -zdir;
    // trazos de la zona vecina: cada uno entra hasta donde llega (≤ 6 mm). v23.18: el corte, con un píxel de rampa a lo largo de la
    // distancia real a su límite (glim = pendiente de la distancia de banda), no seco: era una línea oblicua en escalera
    float lw=1.;
    if(lim>0.){ lw=clamp(.5+(min(1.+6.*h12(vec2(k,fi+12.1+zs)),6.)-lim)/max(glim,.05)*uPxMm,0.,1.); if(lw<=0.) continue; }
    float P=90.+140.*h12(vec2(k,fi+8.8+zs)); float uo=h12(vec2(k,fi+1.1+zs))*P;   // trazos largos: casi siempre acaban en el contorno
    float Lh=.66*P+3.; if(abs(v-vc)>abs(slope)*Lh+.00025*Lh*Lh+.12+wk*.6) continue;   // esta pasada no llega a este píxel
    // v23.31: HUECOS DE LA PASADA. Sustituyen a las «zonas sin pintar» de ruido suave de 40 mm (aclaraban como un aerógrafo). Cada
    // hueco es un EXTREMO más del trazo, con distancias exactas en mm: punta redonda, bisel, banda oscura o deshilachado. Entran en
    // escala con el Descuido (ga = (1−Cobertura)·4: 0 → 1 con la Cobertura de fábrica), en rampas continuas; el largo crece con su peso:
    //   punta seca (desde 0): cortes cortos y frecuentes, casi siempre deshilachados;  se queda corta (30–70 %): la pasada empieza tarde
    //   o no llega;  no se da (65–100 %): huecos largos, franjas de papel;  y las zonas sin colorear de marker() (65–100 %).
    float gLo=1e3, gHi=1e3, cLo=0., cHi=0., wLo=0., wHi=0.;
    float ga=(1.-uCover)*4.;
    if(ga>0.){
      for(int f=0; f<3; f++){
        float r=f==0 ? min(ga/.35,1.) : (f==1 ? clamp((ga-.3)/.4,0.,1.) : clamp((ga-.65)/.35,0.,1.));
        if(r<=0.) continue;
        float Lc=f==0?30.:(f==1?70.:140.), Lm=(f==0?8.:(f==1?25.:90.))*uGapL[f], fw=f==0?.85:(f==1?.4:.2);
        float pg=clamp(uGapP[f]*r*max(ga,1.),0.,.95), ff=float(f);
        float og=h12(vec2(k,fi+14.2+zs+ff*3.7))*Lc, c0=floor((u+og)/Lc);
        for(int dc=-1; dc<=1; dc++){ float c=c0+float(dc); vec2 hc=vec2(c,k*1.37+fi*5.3+zs+ff*11.3);
          float hv=h12(hc); if(hv>=pg) continue;                                  // nace con largo 0 y crece con el Descuido
          float Lg=Lm*(.15+.85*h12(hc+3.1))*clamp((pg-hv)/.1,0.,1.), g0=c*Lc-og+h12(hc+7.7)*(Lc-Lg), g1=g0+Lg;
          if(u<.5*(g0+g1)){ if(g0-u<gHi){ gHi=g0-u; cHi=c+ff*97.; wHi=fw; } } else if(u-g1<gLo){ gLo=u-g1; cLo=c+ff*97.; wLo=fw; } } }
      // zonas sin colorear: cada pasada corta SU cuerda del disco, con su propio temblor (borde de extremos de trazo, no degradado)
      for(int d=0; d<9; d++){ if(d<gNd){ vec4 Dk=gDisk[d]; float vd=vc-dot(Dk.xy,nr);
        if(abs(vd)<Dk.z){ float hh=sqrt(Dk.z*Dk.z-vd*vd)*(.8+.35*h12(vec2(k,Dk.w+zs))), uc=dot(Dk.xy,dir)+(h12(vec2(Dk.w,k+zs))-.5)*.25*Dk.z, g0=uc-hh, g1=uc+hh;
          if(u<uc){ if(g0-u<gHi){ gHi=g0-u; cHi=Dk.w+k*.37; wHi=.5; } } else if(u-g1<gLo){ gLo=u-g1; cLo=Dk.w+k*.37; wLo=.5; } } } } }
    float j0=floor((u+uo)/P);
    for(int dj=-1; dj<=1; dj++){
      float j=j0+float(dj); float hj=h12(vec2(k*13.1+j,fi+3.3+zs));
      float hn=h12(vec2(k*13.1+j+1.,fi+3.3+zs));
      float s0=j*P-uo+(hj-.5)*P*.2, s1=(j+1.)*P-uo+(hn-.5)*P*.2+P*(.02+.1*h12(vec2(j,k+fi)));   // el siguiente trazo empieza antes de que este acabe: sin huecos
      if(u<s0-3. || u>s1+3.) continue;                                          // fuera del trazo (con bisel y punta)
      float um=(s0+s1)*.5; float cur=(h12(vec2(j,k*3.+fi))-.5)*.0005;
      float vcc=vc+slope*(u-um)+cur*(u-um)*(u-um)+(vnoise(vec2(u/9.,k*3.+fi))-.5)*.22;   // el pulso no es perfecto
      float dv=v-vcc; if(abs(dv)>wk*.6) continue;
      vec2 pc=dir*u+nr*vcc;
      float m=mkF(i,pc), g=(mkF(i,pc+dir*.7)-mkF(i,pc-dir*.7))/1.4;
      float thr=.5+(h12(vec2(k+j*.37,fi+4.4))-.5)*.2;                              // umbral estable: un hueco del original no corta pasadas
      float eM=(m-thr)/max(abs(g),.025)+(h12(vec2(k*1.7+j,fi+6.1))-.42)*2.6*uSlop;   // en el contorno: unas pasadas se pasan ~1,5 mm, otras no llegan
      float sk=dv*kcut;                                                         // bisel: corte recto, algo inclinado, igual en los dos extremos
      // el final contra el contorno sigue la forma EN ESTE PÍXEL (no solo en el eje del trazo): en contornos curvos u oblicuos el corte
      // a escuadra de cada pasada dibujaba una escalera del ancho del rotulador. Se conserva un 10 % del corte biselado (carácter de punta)
      // y el mismo pasarse/quedarse corto de cada pasada.
      vec2 gp=vec2(mkF(i,p+vec2(.6,0.))-mkF(i,p-vec2(.6,0.)), mkF(i,p+vec2(0.,.6))-mkF(i,p-vec2(0.,.6)))/1.2;
      float eP=(mkF(i,p)-thr)/max(length(gp),.025)+(h12(vec2(k*1.7+j,fi+6.1))-.42)*2.6*uSlop+(vnoise(p/1.1+fi*3.7)-.5)*.35*(.4+uSlop);
      // ¿EXTREMO o FLANCO? El trazo pinta a lo largo de las manchas, así que casi todo su contorno corre A SU LADO. Ahí la
      // pendiente a lo largo del trazo (g) es casi nula: dividir por ella daba ±20 mm (un bloque del ancho de la pasada) y su
      // signo elegía extremo al azar: almenas cuadradas (v23.9). wE: 1 si el contorno CRUZA el trazo, 0 si corre a su lado.
      float cg=dot(gp,dir)/max(length(gp),1e-4), wE=smoothstep(.25,.6,abs(cg));
      float eC=eP+.1*wE*clamp(eM-eP,-2.,2.);                                    // el bisel, acotado y solo en extremos de verdad
      // v23.18: el contorno es una DISTANCIA en mm (pendiente 1) y su papel de extremo crece con wE, sin decidir por el signo de la
      // pendiente en cada píxel. Antes: eF/eB divididos por max(wE,.02) (×50) y elegidos por gd ≥ 0 píxel a píxel; en flancos y
      // contactos el signo bailaba y el corte saltaba ±0,1·bisel entre píxeles vecinos: diente de sierra.
      float eK=eC+.1*sk*wE*clamp(cg*4.,-1.,1.);                                 // con bisel solo en los extremos de verdad
      float ea=min(min(u-s0,gLo)+sk, mix(30.,eK,cg>0.?wE:0.)), eb=min(min(s1-u,gHi)-sk, mix(30.,eK,cg<0.?wE:0.));   // v23.31: + huecos
      if(sgn<0.){ float t=ea; ea=eb; eb=t; }                                    // ea: extremo de salida; eb: extremo de apoyo (banda oscura)
      bool cutX=sgn>0. ? gLo<u-s0 : gHi<s1-u; float cid=sgn>0.?cLo:cHi, wX=sgn>0.?wLo:wHi;   // ¿la salida de este tramo es un hueco?
      bool cutB=sgn>0. ? gHi<s1-u : gLo<u-s0; float cidB=sgn>0.?cHi:cLo, wB=sgn>0.?wHi:wLo;  // ¿y el apoyo?
      float xr=clamp(dv/(wk*.5),-1.,1.), rnd=.3*wk*(1.-sqrt(1.-xr*xr));          // en un hueco la punta es redonda, no un canto
      if(cutX) ea-=rnd; if(cutB) eb-=rnd;
      float hw=wk*.5;
      // TRAZO RÁPIDO (calibrado con trazos reales): al levantar deprisa, la salida se deshilacha en fibras paralelas de largos
      // distintos, con huecos de papel, menos tinta en la punta y un lado más largo (la punta biselada se levanta inclinada).
      float fast=step(h12(vec2(j*1.3,k+fi*1.7)),uFast);
      if(cutX) fast=step(h12(vec2(cid*1.3,k+fi*2.9)),wX);                       // v23.31: al quedarse sin tinta se levanta deshilachando
      float Lf=fast*wk*(.6+2.2*h12(vec2(k,j+fi*2.9)));
      float side=(h12(vec2(j*3.1,k+fi))<.5?-1.:1.)*clamp(dv/hw,-1.,1.);
      float fz=1.;
      if(Lf>0. && ea<Lf){
        float t=clamp(ea/Lf,0.,1.);                                             // 0 en la punta, 1 donde empieza el cuerpo
        // v23.18: cada fibra se funde con la vecina en el último medio píxel (antes, canto seco entre fibras: escalera en diagonal);
        // la punta, con al menos un píxel de rampa
        float fx=(dv/hw*.5+.5)*15., fid=floor(fx), fr=fx-fid, fn=fid+(fr<.5?-1.:1.);
        float wn=clamp(.5-(.5-abs(fr-.5))*wk/15.*uPxMm,0.,.5), ft=max(.04,.5/(Lf*uPxMm));
        float r0=(.2+.8*pow(h12(vec2(fid,k*5.+j+fi)),.6))*(.5+.5*side)+.12;    // el lado largo llega más lejos
        float r1=(.2+.8*pow(h12(vec2(fn,k*5.+j+fi)),.6))*(.5+.5*side)+.12;
        float fibOn=mix(smoothstep(1.-t-ft,1.-t+ft,r0), smoothstep(1.-t-ft,1.-t+ft,r1), wn);
        float gap=smoothstep(.45,.62,vnoise(vec2(dv/(wk*.03),u/7.+k)));          // huecos finos entre fibras
        fz=fibOn*mix(1.-gap*.9,1.,smoothstep(.65,1.,t))*mix(.55,1.,t); }
      if(fast>0.){                                                              // a veces se rompe a medio camino y deja islas
        float tt=ea/max(ea+eb,1.);
        float br=step(h12(vec2(j,k*2.3+fi)),.12)*(1.-smoothstep(.15,.3,tt));        // rotura rara y cerca de la salida
        fz*=1.-br*(1.-smoothstep(.18,.3,vnoise(vec2(u/3.5+j*3.,dv/(wk*.6)+k*2.))+.1)); }
      // contra OTRO color no se deshilacha ni se rompe: ahí el papel visto es un halo, no un gesto. Se decide por TRAZO (¿qué hay
      // justo pasado su extremo de salida?), no por píxel: si no, el deshilachado reaparece en una línea paralela a la frontera.
      if(fast>0.){ vec2 pe=p+(sgn>0.?-dir:dir)*(clamp(ea,0.,30.)+.6); fz=mix(fz,1.,max(ct,smoothstep(.15,.4,othF(i,pe))*(1.-min(uSlop,1.)))); }
      float cutF=1.;                                                            // la salida rápida no tiene canto recto: su punta se corta
      if(fast>0.){ cutF=clamp(.5+ea*uPxMm,0.,1.); ea=max(ea,.6); }              // con un píxel de rampa (antes, salto de −9 mm: canto seco)
      float frB=0.;                                                             // v23.31: el apoyo de un hueco también puede salir deshilachado
      if(cutB){ frB=step(h12(vec2(cidB*1.7,k+fi*3.3)),wB); float LfB=frB*wk*(.6+2.2*h12(vec2(k,cidB+fi*4.1)));
        if(LfB>0.){ if(eb<LfB) fz*=mix(frayEnd(eb,LfB,dv,hw,wk,u,k,cidB+.5,fi,-side),1.,ct); cutF*=clamp(.5+eb*uPxMm,0.,1.); eb=max(eb,.6); } }
      float eA=hw-abs(dv)+(vnoise(vec2(u/1.6,k+fi))-.5)*.09+(vnoise(p/.12+fi)-.5)*.05;
      float eE=min(min(ea,eb), eK)+(vnoise(p/.15+fi*2.)-.5)*.06+.15*ct;   // el flanco recorta con la distancia real, sin deshilachar                  // y los dos colores se pisan un pelo (sin él, cada uno se funde a media tinta en la frontera)
      float rc=wk*.12; vec2 q=vec2(rc-eE, rc-eA);
      float sd=length(max(q,0.))+min(max(q.x,q.y),0.)-rc;                       // rectángulo de esquinas romas
      float cov=(1.-smoothstep(-.5,.22,sd+(vnoise(p/.5+fi)-.5)*.12))*fz;        // borde húmedo: se funde ~0,7 mm con la tinta de al lado
      cov*=clamp(.5+eC*uPxMm,0.,1.)*cutF*lw;                                     // v23.18: fuera de la zona, fuera — con un píxel de rampa (antes ×50: escalón)
      if(cov<=0.) continue;
      float x=clamp(abs(dv)/hw,0.,1.);
      float rim=1.+.1*smoothstep(.6,1.,x);                                      // filo oscuro en los bordes largos, muy suave
      float endP=1.+.38*(.6+.4*hj)*exp(-max(eb,0.)/1.3);                        // banda oscura al final: la punta se para
      if(frB>0.) endP=1.;                                                       // v23.31: …salvo si se quedó sin tinta (hueco deshilachado)
      float stP=1.+.2*(1.-fast)*exp(-max(ea,0.)/.35);                           // filo fino al empezar (no en la salida rápida)
      float t=clamp(ea/max(ea+eb,1.),0.,1.);
      float dryk=uDry*(.3+.7*hj);
      float dry=1.-.18*dryk*smoothstep(.35,1.,t);
      float stt=vnoise(vec2(u/5.+j*7., dv/(wk*.045)+k));
      float streak=1.-.32*dryk*smoothstep(.55,.85,stt);                         // estrías claras del fieltro seco
      float grain=.93+.1*vnoise(p/.07+fi)+.05*vnoise(p/.6+fi*3.);               // grano fino de la tinta en el papel
      D+=cov*rim*endP*stP*dry*streak*grain*(.95+.1*hk);
    } }
  return D; }
// La hoja se gira para colorear cómodo: zonas grandes (Voronoi) con su propia orientación; dentro de una zona, todos
// los trazos van igual. En la frontera, las dos direcciones se cruzan (se retomó la zona con la hoja girada).
float markerO(int i, vec2 p, float fi, float ct, vec3 ori){
  vec2 z=p/62.; vec2 zc=floor(z); float d1=9., d2=9.; vec2 b1=vec2(0), b2=vec2(0), q1=vec2(0), q2=vec2(0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=zc+vec2(x,y); vec2 q=c+vec2(h12(c+fi*.3),h12(c+fi*.7+3.1)); float d=length(z-q);
    if(d<d1){ d2=d1; b2=b1; q2=q1; d1=d; b1=c; q1=q; } else if(d<d2){ d2=d; b2=c; q2=q; } }
  // forma de cada mancha de color (analizada una vez, en CPU): si es alargada, se colorea a lo largo de su eje
  float aSh=.5*atan(ori.g*2.-1., ori.r*2.-1.); float wAl=ori.b;
  float rot[4]=float[4](0.,1.5708,-.785,.9);
  float a1=uAng+rot[int(floor(h12(b1+fi*1.9)*3.999))]*step(.35,h12(b1+fi*2.3))+(h12(b1+fi*5.1)-.5)*.3;
  float a2=uAng+rot[int(floor(h12(b2+fi*1.9)*3.999))]*step(.35,h12(b2+fi*2.3))+(h12(b2+fi*5.1)-.5)*.3;
  // mezcla de ángulos en doble ángulo (sin saltos de 180°)
  vec2 v1=mix(vec2(cos(2.*a1),sin(2.*a1)), vec2(cos(2.*aSh),sin(2.*aSh)), wAl); a1=.5*atan(v1.y,v1.x);
  vec2 v2=mix(vec2(cos(2.*a2),sin(2.*a2)), vec2(cos(2.*aSh),sin(2.*aSh)), wAl); a2=.5*atan(v2.y,v2.x);
  float k1=tan(radians(30.*(h12(b1+fi*6.6)-.5)*2.*pow(h12(b1+fi*7.1),.7))); float z1=h12(b1+fi*8.2)<.5?-1.:1.;   // bisel y sentido por zona
  float band=(d2-d1)*62., gb=length((z-q2)/max(d2,1e-5)-(z-q1)/max(d1,1e-5));     // mm hasta la frontera de zona, y su pendiente
  float k2=tan(radians(30.*(h12(b2+fi*6.6)-.5)*2.*pow(h12(b2+fi*7.1),.7))); float z2=h12(b2+fi*8.2)<.5?-1.:1.;
  // la zona vecina invade con trazos sueltos, no con una franja. Una sola llamada a strokes() (compilación): zona 0 = la mía, 1 = la vecina
  float D=0.; int nz=band<6.+2./uPxMm ? 2 : 1;
  for(int zz=0; zz<nz; zz++){ bool nb=zz==1; D+=strokes(i,p,fi,nb?a2:a1,h12(nb?b2:b1)*91.,nb?k2:k1,nb?z2:z1,nb?band:0.,nb?gb:1.,wAl,ct); }
  // tinta con alcohol húmeda sobre húmeda: la segunda pasada redisuelve la primera; el solape oscurece, pero se satura (no dobla)
  return D<=1. ? D : 1.+.3*(1.-exp(-(D-1.)/.5)); }
// v23.18: orientación de la mancha de MI color más cercana (fila i del mapa: A = la mía, B = la otra más cercana, δ = distancia a la
// bisectriz entre las dos, en texels). La costura entre dos manchas se decide con δ interpolado (+ hacia A del texel más cercano),
// no con la celda del mapa: sin mosaico de bloques ni orientaciones de otro color.
float oriSeam(int i, vec2 p, out vec3 oA, out vec3 oB){
  ivec2 sz=textureSize(uOri,0); int W=sz.x/3, H=sz.y/max(uOriRows,1); ivec2 o=ivec2(0,i*H), mx=ivec2(W-1,H-1);
  vec2 t=clamp(p/uSheetMm,0.,1.)*vec2(W,H);
  ivec2 q=clamp(ivec2(t),ivec2(0),mx); oA=texelFetch(uOri,q+o,0).rgb; oB=texelFetch(uOri,q+o+ivec2(W,0),0).rgb;
  vec2 tc=t-.5; ivec2 b=ivec2(floor(tc)); vec2 f=tc-vec2(b); float s[4];
  for(int n=0;n<4;n++){ ivec2 qn=clamp(b+ivec2(n&1,n>>1),ivec2(0),mx)+o; float d=texelFetch(uOri,qn+ivec2(2*W,0),0).r*255./60.;
    s[n]=all(equal(texelFetch(uOri,qn,0).rgb,oA)) ? d : -d; }
  return mix(mix(s[0],s[1],f.x),mix(s[2],s[3],f.x),f.y)*uSheetMm.x/float(W); }   // mm con signo: + del lado de A
float marker(int i, vec2 p, float fi, float ct){                               // una sola llamada a markerO (compilación)
  // v23.31: ZONAS SIN COLOREAR (Descuido 65–100 %): grupos de pasadas vecinas que paran antes o no llegan al contorno. Discos en una
  // rejilla de 50 mm girada por color; solo cuentan los que tienen el centro en la zona y TOCAN su contorno (borde o esquina: 1–4 de
  // 6 muestras fuera), sin tragarse la zona entera. Se eligen una vez por píxel; strokes() corta la cuerda de cada pasada.
  gNd=0; float ga=(1.-uCover)*4., r4=clamp((ga-.65)/.35,0.,1.);
  if(r4>0. && uGapP.w>0.){ float th=fi*1.3+.4; mat2 Rt=mat2(cos(th),sin(th),-sin(th),cos(th)); vec2 cc=floor((Rt*p)/50.);
    float pd=clamp(uGapP.w*r4*max(ga,1.),0.,.95);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=cc+vec2(x,y), hs=c+vec2(fi*3.1+uSeed*.13,fi*1.7);
      float hd=h12(hs); if(hd>=pd) continue;                                    // al subir el Descuido cada zona NACE pequeña y crece (sin saltos)
      vec2 ctr=transpose(Rt)*((c+.15+.7*vec2(h12(hs+1.3),h12(hs+2.9)))*50.); float rT=uGapL.w*(.45+.55*h12(hs+4.4)), rho=rT*sqrt(clamp((pd-hd)/max(uGapP.w*.2/.35,1e-3),0.,1.));   // crece a lo largo de ~20 % del Descuido, con el área en línea
      if(rho<.5) continue;                                                      // ¿toca el contorno? con el radio FINAL: qué zonas hay no cambia con el Descuido
      if(mkF(i,ctr)<.5) continue;
      int no=0; float a0=h12(hs+5.)*6.2832; for(int a=0;a<6;a++){ float an=a0+float(a)*1.0472; if(mkF(i,ctr+vec2(cos(an),sin(an))*rT*.9)<.5) no++; }
      if(no==0 || no>4) continue;
      gDisk[gNd]=vec4(ctr,rho,fract(dot(c,vec2(.1717,.3137)))*500.+fi*7.); gNd++; } }
  vec3 oA, oB; float w=1.;
  if(uOriRows>0){ float sg=oriSeam(i,p,oA,oB); w=clamp(.5+sg*uPxMm,0.,1.); }    // costura entre manchas: un píxel de rampa
  else { oA=texture(uOri, p/uSheetMm).rgb; oB=oA; }
  int s0=w>=1.?0:(w<=0.?1:0), s1=w<=0.?1:(w>=1.?0:1); float D=0.;           // junto a la costura, las dos orientaciones; si no, una
  for(int s=s0;s<=s1;s++) D+=(s==0?w:1.-w)*markerO(i,p,fi,ct,s==0?oA:oB);
  return D; }
float water(int i, vec2 p, vec2 pm, float fi, out float cov){
  vec2 w=vec2(fbm(p/6.+fi),fbm(p/6.+fi+7.7))-.5;
  w+=(vec2(vnoise(p/1.3+fi*3.),vnoise(p/1.3+fi*5.))-.5)*.45+(vec2(vnoise(p/.35+fi),vnoise(p/.35+fi+2.))-.5)*.12;
  vec2 q=p+w*uWobMm;                                                            // borde orgánico: el agua no sigue la línea
  float m=mkA(i,q);
  float avg=0., avgS=0.;
  for(int a=0;a<8;a++){ float an=float(a)*.7853982+fi; vec2 o=vec2(cos(an),sin(an)); avg+=mkA(i,q+o*1.1); avgS+=mkA(i,q+o*.35); }
  avg/=8.; avgS/=8.;
  cov=smoothstep(.47,.53,m);
  float rim=clamp((m-avg)*2.2,0.,1.)*cov;                                       // cerco ancho: el pigmento migra al borde al secar
  float line=clamp((m-avgS)*5.,0.,1.)*cov;                                      // línea dura del borde seco
  float gy=mkA(i,q+vec2(0.,1.))-mkA(i,q-vec2(0.,1.)); float pool=clamp(-gy*1.4,0.,1.);   // el agua baja: más carga abajo
  // la aguada se da en pinceladas anchas: variación direccional + gradiente grande (más carga donde se empezó)
  float ang=uAng*.5+(h12(vec2(fi,4.))-.5)*1.2; vec2 dr=vec2(cos(ang),sin(ang)); float acr=dot(p,vec2(-dr.y,dr.x));
  float brush=.9+.16*(vnoise(vec2(acr/9., dot(p,dr)/45.)+fi)-.5)*2.;
  float flow=.62+.55*fbm(p/32.+fi)+.16*(vnoise(p/5.+fi)-.5);
  // floraciones: pocas y grandes, borde de coliflor (fractal) más oscuro y centro lavado
  float bn=fbm(p/13.+fi*4.1)+.22*(fbm(p/1.6+fi)-.5)+.06*(vnoise(p/.3)-.5);
  float bt=.78-.1*uBloom; float bIn=smoothstep(bt,bt+.025,bn)*uBloom; float bEdge=exp(-pow((bn-bt)/.01,2.))*uBloom;
  // granulación: el pigmento flocula y cae a los valles del papel (misma textura que el papel)
  float ph=fbm(pm/.2);
  float floc=smoothstep(.45,.75,vnoise(pm/.16+fi)*.6+vnoise(pm/.5)*.4);
  float gran=1.+uGran*((.5-ph)*1.1+.35*(floc-.4));
  float dryb=1.-uDryB*smoothstep(.6,.78,ph)*smoothstep(.45,.75,vnoise(vec2(dot(p,dr)/16., acr/1.4)+fi));   // pincel seco
  return .8*flow*brush*gran*dryb*(1.-.45*bIn)*(1.+1.4*bEdge*cov)*(1.+1.3*rim*rim+1.6*line+1.*rim*pool); }
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec2 mm=gpx()/uPxMm; vec3 T=vec3(1.);
  for(int i=0;i<6;i++){ if(i>=uNk) break; float fi=float(i)+uSeed*.371;
    vec2 p=mm-uCOff[i];
    float zone=smoothstep(.1,.25, vnoise(mm/40.+fi*13.7)-(1.-uCover)*.9+.2);  // zonas que se quedan sin pintar
    if(uMed==1) zone=1.;                                                        // v23.31: solo acuarela; el rotulador corta por pasada (strokes)
    if(zone<=0.) continue;
    float D, cov=1.;
    // v23.18: lejos de la zona de este rotulador (campo < 0,003, ≥ 2 mm fuera) ningún trazo puede pintar (eP ≈ −20 mm): no se evalúa
    if(uMed==1 && mkF(i,p)<.003) continue;
    if(uMed==1) D=marker(i,p,fi,smoothstep(.15,.4,othF(i,p))*(1.-min(uSlop,1.)));   // ¿hay OTRO rotulador al otro lado del borde? Con Descuido, los huecos vuelven: son suyos
    else D=water(i,p,mm,fi,cov);
    D*=zone*cov; if(D<=0.) continue;
    T*=pow(max(uMk[i],vec3(1e-3)), vec3(D*uStrength)); }
  o=vec4(T,1.); }`,xn=ot+`
out vec4 o;
uniform sampler2D uPrep; uniform float uDark, uSoft, uMotion, uPhoto, uLpi, uLid, uTexPx, uAngOn; uniform vec2 uScrAxis;
float lumP(vec3 c){ vec3 l=s2l(c); return pow(dot(l,vec3(.2126,.7152,.0722)),1./2.2); }
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec2 mm=gpx()/uPxMm;
  float L=lumP(texture(uPrep,uv).rgb);
  // v23.15 — textura de tinta de Diorame. Un .dior trae en sus tintas un ruido de celdas CUADRADAS de contraste mínimo (±1 %),
  // y su celda crece con el zoom del encuadre. En un tono medio el umbral lo amplificaba ×20: un damero. Antes de umbralizar,
  // el tono de cada píxel es la media de los 7×7 vecinos, a 1,3 celdas de distancia, que se le parecen (±0,03): con 49 celdas
  // el residuo queda muy por debajo del grano de la copiadora (con 25 aún dejaba un moteado con el ritmo de las celdas), y decide
  // el tóner. Un contorno o una línea no se parecen a sus vecinos y quedan como estaban. uTexPx = px por celda (0 en una imagen
  // normal: no hace nada). Descartado: quedarse con el vecino más claro (la textura es ruido continuo: aclaraba toda la zona).
  if(uTexPx>.75){ float a=0., ws=0.;
    for(int j=-3;j<=3;j++) for(int i=-3;i<=3;i++){ float l=lumP(texture(uPrep,uv+vec2(i,j)*1.3*uTexPx/uRes).rgb), w=exp(-(l-L)*(l-L)/.0012); a+=l*w; ws+=w; }
    L=a/ws; }
  if(uMotion>0.){ for(int k=1;k<=14;k++){ float t=float(k)/14.; vec2 off=vec2(0.,-t*uMotion*uPxMm)/uRes;
      L=min(L, mix(lumP(texture(uPrep,uv+off).rgb),1.,t*t*.8)); } }               // estela oscura en la dirección del barrido
  float scr=0.;
  // v23.20 — el ángulo se elige. El giro va en mm de HOJA (vista, lupa, encuadre y exportación dan la misma trama) y uScrAxis
  // (la normal de las líneas, calculada en JS) es unitario: el periodo en mm no cambia. A 45°, el texto exacto de v23.19.
  if(uPhoto>0.){ if(uAngOn>.5){ float rx=dot(uScrAxis,mm)*(uLpi/25.4);
      scr=(abs(fract(rx)-.5)*2.-.5)*.55*uPhoto*smoothstep(.04,.25,L)*smoothstep(.98,.75,L); }
    else { vec2 r=mat2(.7071,.7071,-.7071,.7071)*mm*(uLpi/25.4);                    // modo foto: trama de líneas gruesa a 45°
    scr=(abs(fract(r.x)-.5)*2.-.5)*.55*uPhoto*smoothstep(.04,.25,L)*smoothstep(.98,.75,L); } }
  float t=mix(.26,.74,uDark);
  // v23.15 — el umbral nunca es más brusco que UN píxel de la señal. Antes dividía por uSoft fijo (0,05): una rampa de
  // antialiasing de 1 px del original quedaba en ~0,05 px, o sea, cada píxel decidía negro o blanco y las curvas salían en
  // escalera a cualquier resolución. Ahora el ancho es el mayor entre uSoft y lo que la señal cambia en un píxel: el contorno
  // conserva su posición sub-píxel (cobertura), y en zonas planas o degradados nada cambia. Pendiente por diferencias de 4
  // lecturas (sin dFdx/fwidth: no valen en ANGLE/D3D dentro de estos shaders).
  vec2 p1=1./uRes;
  vec2 gL=vec2(lumP(texture(uPrep,uv+vec2(p1.x,0.)).rgb)-lumP(texture(uPrep,uv-vec2(p1.x,0.)).rgb), lumP(texture(uPrep,uv+vec2(0.,p1.y)).rgb)-lumP(texture(uPrep,uv-vec2(0.,p1.y)).rgb))*.5;
  float gS=uPhoto>0. ? 1.1*uPhoto*(uLpi/25.4)/uPxMm : 0.;                            // lo que cambia la trama del modo foto en un píxel
  float v=(t-L+scr)/max(max(uSoft,.004), length(gL)*2.2+gS*.9);
  float d=clamp(.5+v,0.,1.);
  if(uLid>0.){ vec2 g=gpx(); float m=uLid*.07*min(uImg.x,uImg.y);                 // tapa abierta: marco negro fuera del original
    vec2 e=min(g, uImg-g); float out_=m-min(e.x,e.y);
    float sh=smoothstep(-1.2*uPxMm, .4*uPxMm, out_);
    d=max(d, sh*(.82+.18*vnoise(mm/1.7))); }
  o=vec4(d,0.,0.,1.); }`,gn=ot+`
out vec4 o;
uniform sampler2D uD, uGreen; uniform float uThr, uGrain, uDust, uFog, uStreak, uGen, uTDry;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
// v23.15 — grano del tóner (racimos + grano fino) como campo continuo. Antes el ruido en racimos se leía alineado con la
// rejilla de su textura y el fino iba por debajo del píxel: al umbralizarlo, un tono medio salía como un damero de cuadraditos.
// Ahora los racimos son dos lecturas giradas (sin ejes) y el grano fino solo cuenta en la medida en que un píxel puede verlo.
// El racimo nunca es más fino que lo que la rejilla puede enseñar (1 px; 1,25 hasta v23.15): a pocos px/mm (hoja grande en la vista previa) la
// textura se leía por debajo del píxel y salía una trama. Y un moteado a dos escalas: el tóner no se deposita parejo, así que
// un tono medio rompe en manchas irregulares y no en un punteado uniforme. v23.16: el moteado sigue al tamaño de trama (15 y
// 6 veces uGrain: ≈1 y ≈0,45 mm con la trama por defecto, la mitad con la trama al mínimo) y pesa menos (0,09; era 0,12 a
// escala fija, y con la trama al mínimo quedaba una mancha gruesa que el deslizador no movía).
// v23.17 — tóner SECO con color a mano (uTDry = 1: rotulador o acuarela; 0: B/N, idéntico a v23.16). Con color debajo, una mota
// gris y blanda deja ver el color a medias y lo ensucia; el tóner es polvo fundido: tapa o no tapa. Con uTDry: el grano fino de
// 0,03 mm solo entra cuando un píxel puede verlo (≥ 33 px/mm; por debajo era ruido por píxel que inflaba la rampa → grises) y el
// moteado de baja frecuencia pesa un 70 % menos (0,027; las manchas de varios mm eran la «nube»). Decisión de Moisés con tablero
// de variantes (tóner seco en todo, V1, frente a v23.16): en B/N prefiere el de siempre; con color, el seco.
float grainF(vec2 mm, float g, float pm){ vec2 q=mm/max(uGrain*3.,pm)/1024.;
  float n=(texture(uGreen, mat2(.891,.454,-.454,.891)*q+vec2(g*.31,g*.17)).r+texture(uGreen, mat2(.454,.891,-.891,.454)*q+vec2(g*.17+.37,g*.31+.61)).r-1.)*.7071;
  float mo=(vnoise(mat2(.8,.6,-.6,.8)*mm/max(uGrain*15.,3.*pm)+g*5.1)-.5)+.5*(vnoise(mat2(.6,-.8,.8,.6)*mm/max(uGrain*6.,1.5*pm)+g*2.3)-.5);
  if(uTDry>.5){ float w2=clamp(.06/pm-1.,0.,1.); float n2=w2>0. ? (vnoise(mat2(.8,.6,-.6,.8)*mm/.03+g*3.7)-.5)*1.7*w2 : 0.;
    return n*.13+n2*.11+mo*.027; }
  // sin color: el texto exacto de v23.16 (el camino B/N no debe cambiar ni un bit)
  float n2=(vnoise(mat2(.8,.6,-.6,.8)*mm/.03+g*3.7)-.5)*1.7*min(1.,.06/pm);
  return n*.13+n2*.11+mo*.09; }
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec2 mm=gpx()/uPxMm; float g=uGen+uSeed*.137;
  float d=texture(uD,uv).r;
  // v23.15 — mismo criterio que en XLUM, aplicado a densidad + grano: el umbral de cada generación abarca al menos un píxel de
  // lo que umbraliza. Un contorno da cobertura (no escalera) y cada grano sale con su borde, no como un píxel entero.
  float pm=1./uPxMm; vec2 p1=1./uRes;                                                // pm: mm que mide un píxel
  float F=d+grainF(mm,g,pm);
  // v23.16: la pendiente de la densidad (los contornos de las formas) cuenta entera; la del grano, la mitad. Con el grano a
  // rampa completa cada mota salía blanda y, a pocos px/mm, el tono medio parecía una trama gruesa en vez de tóner.
  vec2 gD=vec2(texture(uD,uv+vec2(p1.x,0.)).r-texture(uD,uv-vec2(p1.x,0.)).r, texture(uD,uv+vec2(0.,p1.y)).r-texture(uD,uv-vec2(0.,p1.y)).r)*.5;
  vec2 gN=vec2(grainF(mm+vec2(pm,0.),g,pm)-grainF(mm-vec2(pm,0.),g,pm), grainF(mm+vec2(0.,pm),g,pm)-grainF(mm-vec2(0.,pm),g,pm))*.5;
  // v23.17, tóner seco: sin el suelo de 0,06 cada partícula tiene el borde de un píxel (donde el grano cambia despacio, el suelo
  // alargaba la transición varios píxeles: grises de aerógrafo). Los contornos conservan su rampa (G1).
  float wT=uTDry>.5 ? max(.012, length(gD)*1.4+length(gN)*.5) : max(.06, length(gD)*1.4+length(gN)*.5);
  float on=smoothstep(uThr-wT,uThr+wT, F);
  // motas del cristal (fijas en la hoja para toda la tirada; cada generación añade su cristal)
  vec2 c=floor(mm/1.6); float hs=h12(c+g*11.3);
  if(hs<uDust*.05){ vec2 ctr=(c+vec2(h12(c+1.7+g),h12(c+5.3+g)))*1.6; float r=max(.07,.035+.16*pow(h12(c+9.1+g),3.));   // v23.15: radio mínimo 0,07 mm
    on=max(on, smoothstep(r+.35*pm, r*.55-.35*pm, length(mm-ctr)+(vnoise(mm*9.)-.5)*.03)*min(1.,2.*r*r/(pm*pm))); }   // v23.15: lo que no llena un píxel lo cubre en proporción (antes: un píxel negro entero o nada)
  // velo de fondo: tóner suelto sobre el blanco
  // v23.29: sin velo no hay NINGUNA partícula. step(h,0.) vale 1 si el azar de la celda sale exactamente 0, y salía en ~1 de cada 4000:
  // con el velo a 0 quedaban cientos de motas. Con velo, el texto de siempre.
  if(uFog>0.){ vec2 q=mat2(.83,.56,-.56,.83)*mm/.25+g*2.3; vec2 c=floor(q), f=fract(q); float r=mix(.27,.38,h12(c+3.1));   // v23.15: 0,07–0,095 mm (antes 0,02–0,045: menos que un píxel, salían como píxeles sueltos)
    vec2 ctr=vec2(r)+(1.-2.*r)*vec2(h12(c+1.7),h12(c+4.9));
    float pc=4.*pm; on=max(on, step(h12(c), uFog*.15)*.85*(1.-smoothstep(r*.6,r,length(f-ctr)))*min(1.,2.*r*r/(pc*pc))); }   // v23.15: ídem (pc: un píxel en unidades de celda)
  // rayas del tambor: líneas finas en la dirección de avance (vertical), con intensidad que va y viene
  float col=floor(mm.x/.09); float hr=h12(vec2(col,7.7));
  if(hr<uStreak*.006){ float inten=smoothstep(.35,.7,vnoise(vec2(col*3.1, mm.y/35.))); on=max(on, inten*(.6+.4*h12(vec2(col,mm.y*3.)))*min(1.,.09/pm)); }   // v23.15: la raya mide 0,09 mm; en un píxel más ancho ocupa esa fracción
  o=vec4(on,0.,0.,1.); }`,bn=ot+Ao+He+`
uniform sampler2D uPS, uIdMap; uniform vec3 uKey[6]; uniform int uNk, uUseMap; uniform vec3 uSrcPaperL; uniform float uMinL, uVoteMm;
int idAt(vec2 uv){
  if(uUseMap==1){ vec2 g=(uv*uRes*4.+uOff)/uImg; ivec2 sz=textureSize(uIdMap,0);           // huecos blancos: zonas decididas en CPU
    ivec2 q=clamp(ivec2(g*vec2(sz)),ivec2(0),sz-1); int v=int(floor(texelFetch(uIdMap,q,0).r*255./36.+.5))-1; return v<uNk?v:-1; }
  vec3 c=s2l(clamp(texture(uPS,uv).rgb,0.,1.)); vec3 L=oklabL(c);
  float dp=length(L-oklabL(uSrcPaperL)); float chroma=length(L.yz);
  if(!(dp>.08 && (L.x>uMinL || chroma>.12))) return -1;
  int bi=-1; float bd=1e9;
  for(int i=0;i<6;i++){ if(i>=uNk) break; vec3 K=oklabL(uKey[i]); vec3 e=K-L; e.x*=.6; float d=dot(e,e); if(d<bd){bd=d;bi=i;} }
  return bd<.045 ? bi : -1; }                                                   // zona = color del original parecido a la clave del rotulador
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec2 st=vec2(uVoteMm*uPxMm*.25)/uRes;   // uPxMm de la rejilla a ¼
  float cnt[6]; for(int i=0;i<6;i++) cnt[i]=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ int id=idAt(uv+vec2(x,y)*st); if(id>=0) cnt[id]+=1.; }
  int bi=-1; float bc=4.5; for(int i=0;i<6;i++){ if(i>=uNk) break; if(cnt[i]>bc){ bc=cnt[i]; bi=i; } }
  vec4 A=vec4(0), B=vec4(0); if(bi>=0) put(A,B,bi,1.);                              // mayoría: el color de la zona, no el del borde
  oA=A; oB=B; }`,yn=ot+Ao+He+`
uniform sampler2D uPrep, uPS, uLA, uLB, uIdMap; uniform int uNk, uUseMap; uniform vec3 uSrcPaperL; uniform float uMinL;
void main(){ vec2 uv=gl_FragCoord.xy/uRes;
  vec3 L=oklabL(s2l(clamp(texture(uPrep,uv).rgb,0.,1.)));
  float lit=max(smoothstep(uMinL-.04,uMinL+.04,L.x), smoothstep(.09,.15,length(L.yz)));   // 0 = negro: tóner
  vec4 A=vec4(0), B=vec4(0);
  if(uUseMap==1){ vec2 g=gpx()/uImg; ivec2 sz=textureSize(uIdMap,0);                    // huecos blancos: zonas decididas en CPU
    ivec2 q=clamp(ivec2(g*vec2(sz)),ivec2(0),sz-1); int v=int(floor(texelFetch(uIdMap,q,0).r*255./36.+.5))-1;
    for(int i=0;i<6;i++){ if(i<uNk && i==v) put(A,B,i,1.); } }
  else { ivec2 qs=textureSize(uLA,0); vec2 t=gl_FragCoord.xy*.25-.5; ivec2 c0=ivec2(floor(t+.5)); float ws=0.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 q=c0+ivec2(x,y); vec2 d=t-vec2(q); q=clamp(q,ivec2(0),qs-1);
      vec3 e=oklabL(s2l(clamp(texelFetch(uPS,q,0).rgb,0.,1.)))-L; e.x*=.6;
      float w=exp(-dot(d,d)/1.3)*(exp(-dot(e,e)/.0025)+.02);                             // cerca Y del mismo color
      A+=texelFetch(uLA,q,0)*w; B+=texelFetch(uLB,q,0)*w; ws+=w; }
    float np=smoothstep(.025,.055,length(L-oklabL(uSrcPaperL)));                        // el papel no se pinta, píxel a píxel (holgado: el grano del relleno no abre huecos)
    A*=np/ws; B*=np/ws; }
  A*=lit; B.rg*=lit; B.b=lit; B.a=1.;
  oA=A; oB=B; }`,kn=ot+`
out vec4 o;
uniform sampler2D uD; uniform float uHair, uScratch, uPrint, uSmear;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
// curva libre: N tramos con giro que va cambiando (pelo, pelusa). Devuelve cobertura con grosor que se afina en las puntas
float curve(vec2 p, vec2 a, float th, float L, float turn, float wig, float w0, float sd, int N){
  float best=0.; vec2 q=a; float ang=th; float l=L/float(N);
  for(int s=0;s<12;s++){ if(s>=N) break; float t=(float(s)+.5)/float(N);
    ang+=turn+(h12(vec2(sd,float(s)))-.5)*wig; vec2 n=q+vec2(cos(ang),sin(ang))*l;
    float w=w0*(.35+.65*sin(3.14159*t));
    float pm=1./uPxMm; best=max(best, (1.-smoothstep(w*.5-.35*pm, w*.5+.02+.35*pm, seg(p,q,n)))*min(1.,(w+.02)/pm)); q=n; }   // v23.15: borde de un píxel y, si el pelo es más fino que el píxel, cubre su fracción
  return best; }
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec2 mm=gpx()/uPxMm; float sd=uSeed*.731, pm=1./uPxMm;
  float d=texture(uD,uv).r; float dirt=0.;
  // pelos: largos, curvados, negros (están sobre el cristal: salen nítidos)
  vec2 c0=floor(mm/34.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=c0+vec2(x,y); float h=h12(c+sd);
    if(h<uHair*.32){ vec2 a=(c+vec2(h12(c+1.3),h12(c+2.7)))*34.; float L=8.+30.*h12(c+3.9);
      dirt=max(dirt, curve(mm,a,h12(c+4.1)*6.283,L,(h12(c+5.2)-.5)*.35,.5,.07+.09*h12(c+6.3),h12(c+7.7)*50.+sd,10)); } }
  // pelusas: cortas y rizadas, algo más grises
  vec2 c1=floor(mm/9.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=c1+vec2(x,y); float h=h12(c+sd+9.1);
    if(h<uHair*.12){ vec2 a=(c+vec2(h12(c+1.9),h12(c+2.1)))*9.; float L=1.5+4.*h12(c+3.3);
      dirt=max(dirt, .85*curve(mm,a,h12(c+4.4)*6.283,L,(h12(c+5.5)-.5)*1.4,1.2,.045+.04*h12(c+6.6),h12(c+8.8)*40.,6)); } }
  // racimos de polvo
  vec2 c2=floor(mm/14.); float hc=h12(c2+sd+3.3);
  if(hc<uHair*.25){ vec2 ctr=(c2+vec2(h12(c2+.7),h12(c2+.9)))*14.; float r=length(mm-ctr);
    if(r<3.){ vec2 q=mat2(.6,.8,-.8,.6)*mm/.2; vec2 g=floor(q), f=fract(q); float rr=mix(.35,.47,h12(g+c2+2.2));   // v23.15: 0,07–0,094 mm
      vec2 ce=vec2(rr)+(1.-2.*rr)*vec2(h12(g+c2+.4),h12(g+c2+6.1));
      float pc=5.*pm; dirt=max(dirt, step(h12(g+c2), .45*(1.-r/3.))*.95*(1.-smoothstep(rr*.6,rr,length(f-ce)))*min(1.,2.*rr*rr/(pc*pc))); } }   // v23.15
  // arañazos del cristal: rectos, largos y finos, grises
  vec2 c3=floor(mm/70.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=c3+vec2(x,y); float h=h12(c+sd*.3+11.);
    if(h<uScratch*.5){ vec2 a=(c+vec2(h12(c+1.),h12(c+2.)))*70.; float an=h12(c+3.)*3.1416; vec2 b=a+vec2(cos(an),sin(an))*(30.+80.*h12(c+4.));
      float dd=seg(mm,a,b); float dash=step(.25,vnoise(vec2(dot(mm-a,normalize(b-a))/6.,h*9.)));
      dirt=max(dirt, (1.-smoothstep(.012-.35*pm,.035+.35*pm,dd))*min(1.,.047/pm)*(.35+.3*h12(c+5.))*dash); } }   // v23.15
  // huellas: crestas de tóner en un óvalo, débiles
  vec2 c4=floor(mm/90.); float hf=h12(c4+sd+17.);
  if(hf<uPrint*.45){ vec2 ctr=(c4+vec2(.2+.6*h12(c4+1.),.2+.6*h12(c4+2.)))*90.; float an=h12(c4+3.)*3.14;
    vec2 q=mat2(cos(an),sin(an),-sin(an),cos(an))*(mm-ctr); q.y*=.78; float r=length(q);
    if(r<9.){ float ridge=sin(r*13.96+atan(q.y,q.x)*1.5+vnoise(q*.9)*3.)*.5+.5;
      dirt=max(dirt, smoothstep(.55,.9,ridge)*(1.-smoothstep(5.,9.,r))*(.28+.15*vnoise(q))); } }
  // arrastre del fusor: cola gris por debajo del negro (avance = +y)
  if(uSmear>0.){ float tr=0.; for(int k=1;k<=8;k++){ float t=float(k); tr=max(tr, texture(uD,uv-vec2(0.,t*.6*uPxMm)/uRes).r*exp(-t*.32)); }
    float col=vnoise(vec2(mm.x/.8, 3.3));                                        // por columnas, no uniforme
    dirt=max(dirt, tr*uSmear*.22*smoothstep(.3,.8,col)); }
  o=vec4(max(d,dirt),0.,0.,1.); }`,Mn=ot+`
out vec4 o;
uniform sampler2D uD, uSolX, uC, uFib; uniform vec3 uPaper; uniform float uHollow, uBand, uPaperTex, uFibers, uHasColor, uTonerK, uTDry;
float fbm3(vec2 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*vnoise(p); p=p*2.03+17.1; a*=.5; } return s/.875; }
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec2 mm=gpx()/uPxMm;
  vec4 F=texture(uFib, mm/12.);
  vec3 c=uPaper*(1.+uPaperTex*(.02*(fbm3(mm/.2)-.5)*2.))*(1.+uFibers*.03*F.r);
  vec3 T=uHasColor>.5 ? texture(uC,uv).rgb : vec3(1.);
  vec3 cp=c*T;                                                                     // color sobre el papel (transparente)
  float d=texture(uD,uv).r, S=texture(uSolX,uv).r;
  float inner=smoothstep(.62,.95,S);                                               // dentro de un sólido grande
  float mot=.55*vnoise(mm/.45)+.3*vnoise(mm/.13)+.15*vnoise(mat2(.8,.6,-.6,.8)*mm/.035);
  // v23.17, tóner seco (uTDry): el sólido no se vela de gris. Hueco y bandas restan cobertura de forma CONTINUA y, como la mezcla es
  // lineal, un 2–3 % de papel (o de color) ya convierte el negro en gris con bandas: pesan un 65 % menos y el tóner tapa del todo.
  float dT;
  if(uTDry>.5){ dT=d*(1.-uHollow*(1.-.75*uTonerK)*inner*(.006+.08*mot)*.35);
    dT*=1.-uBand*.05*.35*smoothstep(.4,.9,vnoise(vec2(mm.x/9.,.5))); }
  else{ dT=d*(1.-uHollow*(1.-.75*uTonerK)*inner*(.006+.08*mot));
    dT*=1.-uBand*.05*smoothstep(.4,.9,vnoise(vec2(mm.x/9.,.5))); }                     // bandas claras en la dirección de avance
  vec3 toner=vec3(1.,1.,1.08)*mix(.045,.0018,uTonerK)*(1.+.6*vnoise(mat2(.6,.8,-.8,.6)*mm/.028));    // negro del tóner: de gris gastado a negro profundo
  c=uTDry>.5 ? mix(cp, toner*mix(vec3(1.),T,.04), clamp(dT,0.,1.)) : mix(cp, toner*mix(vec3(1.),T,.04), clamp(dT,0.,1.)*.995);   // el tóner tapa; el color encima apenas lo tiñe
  o=vec4(l2s(min(c,vec3(1.))),1.); }`,wn={tech:"xerox",printW:240,pxmm:11.8,seed:1,tex:0,smooth:.12,dark:.5,soft:.05,motion:0,photo:0,lpi:40,photoAng:45,lid:0,gens:2,genSpread:.05,thr:.44,grain:.06,dust:.4,fog:.4,streak:.3,hollow:.35,band:.3,hand:0,markers:[],keys:null,colorSmooth:.6,sloppy:.5,offset:.8,wobble:.5,cover:1,stroke:5,strokeAng:35,overlap:.34,strength:1,paper:"#f6f6f2",paperTex:.12,fibers:.1,scanBlur:.6,scanNoise:.3,srcPaper:[1,1,1],tonerK:.75,tonerDry:0,fast:.35,hairs:.4,scratch:.3,prints:.15,smear:.2,slop:.5,dry:.5,wobMm:.6,gran:.6,dryB:.3,bloom:.5,regionMap:null,orientMap:null},Re=(e,o,a)=>e+(o-e)*a;function Sn(e){const o=e.dirt,a=e.sloppy,t=r=>o>=.1?r(o):r(.1)*(o/.1),n=e.paper==="custom"?{paper:e.paperHex,fibers:.15,paperTex:.12}:_a[e.paper];return{dark:e.dark,tonerK:e.toner,tonerDry:e.hand!=="none"?1:0,soft:.05,hairs:t(r=>Re(.1,1,r)),scratch:Re(0,.7,o),prints:Re(0,.45,o),smear:Re(0,.5,o),slop:a,dry:.5,fast:.35,wobMm:Re(.3,1.2,a),gran:.6,dryB:.3,bloom:.5,gens:e.gens,photo:e.mode==="photo"?1:0,lpi:qa(e),photoAng:e.photoAng,motion:0,lid:0,dust:t(r=>Re(.05,1,r)),fog:t(r=>Re(.05,1,r)),streak:Re(0,.8,o),band:t(r=>Re(.1,.8,r)),hollow:t(r=>Re(.2,.7,r)),grain:Re(.035,.14,e.screenSize),thr:.44,genSpread:.05,hand:e.hand==="marker"?1:e.hand==="water"?2:0,offset:Re(.1,2.2,a),sloppy:Re(.25,1.2,a),wobble:Re(.2,.9,a),cover:Re(1,.75,a),stroke:5,strokeAng:35,overlap:.28,strength:1,colorSmooth:.25,paper:n.paper,fibers:n.fibers,paperTex:n.paperTex,smooth:.12}}function Pn(e,o,a){const t=Lo(a,o);return{...t,scanBlur:Math.max(.05,.06*t.pxmm),...Object.assign(Sn(e),e.fine),tech:"xerox"}}function $o(e){const{gl:o}=e;let a=null,t=null,n=0,r=0,u=null;const c=o.createTexture();let i;const h=o.createTexture();let s,f=null;const g=()=>{if(!f){f=document.createElement("canvas"),f.width=f.height=1;const N=f.getContext("2d");N.fillStyle="rgb(255,128,0)",N.fillRect(0,0,1,1)}return f};function E(){return a||(a={xlum:e.compile(xn),xgen:e.compile(gn),xid:e.compile(bn),xedge:e.compile(yn),xcolor:e.compile(vn),xcomp:e.compile(Mn),xdirt:e.compile(kn)}),Object.values(a)}function R(N,T){if(E(),t&&N===n&&T===r)return;t&&Object.values(t).forEach(e.freeTarget),u&&(Object.values(u).forEach(e.freeTarget),u=null),n=N,r=T;const z=Math.max(1,N>>2),Y=Math.max(1,T>>2);t={xa:e.target(N,T),xb:e.target(N,T),xc:e.target(N,T),xq1:e.target(z,Y,2),xq2:e.target(z,Y,2),xs:e.target(z,Y)}}function B(N,T,z,Y,P,D,O,$,re=!1){R(D,O);const w=Object.assign({},wn,N),q=t,X=a,ae=D/w.printW,W=(w.markers||[]).slice(0,6),te=w.hand>0?W.length:0,pe=[];for(let m=0;m<6;m++)pe.push(...qe(J(W[m]||"#ffffff")));const he=(w.keys&&w.keys.length?w.keys:W).slice(0,6),be=[];for(let m=0;m<6;m++)be.push(...qe(J(he[m]||W[m]||"#ffffff")));w.regionMap&&w.regionMap!==s&&(e.texFrom(w.regionMap,{filter:o.NEAREST},h),s=w.regionMap),!w.regionMap&&s!==null&&(e.texFrom(g(),{filter:o.NEAREST},h),s=null);const Z=mt(w.seed*4241+7),xe=[];for(let m=0;m<6;m++){const v=Z()*Math.PI*2,b=w.offset*(.35+.65*Z());xe.push(Math.cos(v)*b,Math.sin(v)*b)}w.orientMap&&w.orientMap!==i&&(e.texFrom(w.orientMap,{filter:o.NEAREST},c),i=w.orientMap),!w.orientMap&&i!==null&&(e.texFrom(g(),{filter:o.NEAREST},c),i=null);const Ae=w.regionMap?1:0,ye=qe(J(w.paper)),De=qe(w.srcPaper||[1,1,1]),le=(m,v,b,x)=>e.run(m,v,b,A=>{A.f("uOff",0,0),A.f("uImg",D,O),x(A)});le("PREP",e.PR.prep,T.prep,m=>{m.t("uSrc",z),m.f("uSrcRes",Y,P),m.f("uSmoothPx",w.smooth*Y/w.printW),m.f("uSrcPaper",...w.srcPaper||[1,1,1]),m.f("uPaper",1,1,1)}),le("XLUM",X.xlum,q.xa,m=>{m.f("uPxMm",ae),m.t("uPrep",T.prep.t[0]),m.f("uDark",w.dark),m.f("uSoft",w.soft),m.f("uMotion",w.motion),m.f("uPhoto",w.photo),m.f("uLpi",w.lpi),m.f("uLid",w.lid),m.f("uTexPx",w.tex);const v=w.photoAng*Math.PI/180;m.f("uAngOn",w.photoAng===45?0:1),m.f("uScrAxis",Math.sin(v),-Math.cos(v))});const oe=(m,v,b,x,A,S)=>le(`BLUR ${m}`,e.PR.blur,b,L=>{L.t("uTexA",v.t[0]),L.t("uTexB",v.t[v.t.length>1?1:0]),L.f("uDir",x,A),L.f("uSig",S)}),Ee=re?1:Math.max(1,Math.round(w.gens));for(let m=1;m<=Ee;m++){const v=Math.max(.05,w.genSpread*ae*(m===1?.6:1));oe(`gen${m} H`,q.xa,q.xb,1,0,v),oe(`gen${m} V`,q.xb,q.xc,0,1,v),le(`XGEN ${m}`,X.xgen,q.xa,b=>{b.f("uPxMm",ae),b.f("uSeed",w.seed),b.t("uD",q.xc.t[0]),b.t("uGreen",e.greenTex),b.f("uThr",w.thr),b.f("uGrain",w.grain),b.f("uDust",w.dust),b.f("uFog",w.fog),b.f("uStreak",w.streak),b.f("uGen",m),b.f("uTDry",w.tonerDry?1:0)})}le("XDIRT",X.xdirt,q.xb,m=>{m.f("uPxMm",ae),m.f("uSeed",w.seed),m.t("uD",q.xa.t[0]),m.f("uHair",w.hairs),m.f("uScratch",w.scratch),m.f("uPrint",w.prints),m.f("uSmear",w.smear)});const F=q.xb;oe("sol ¼ H",F,T.qtmp,1,0,1.1*ae/4),oe("sol ¼ V",T.qtmp,q.xs,0,1,1.1*ae/4);const y=te>0;if(y){oe("ps ¼ H",T.prep,T.qtmp,1,0,Math.max(.3,.12*ae/4)),oe("ps ¼ V",T.qtmp,q.xq1,0,1,Math.max(.3,.12*ae/4)),le("XID",X.xid,q.xq2,x=>{x.t("uPS",q.xq1.t[0]),x.fv("uKey",be,3),x.t("uIdMap",h),x.i("uUseMap",Ae),x.i("uNk",te),x.f("uSrcPaperL",...De),x.f("uMinL",.32),x.f("uPxMm",ae),x.f("uVoteMm",w.colorSmooth)});let m=null;if(w.hand===1){u||(u={e1:e.target(D,O,2),e2:e.target(D,O,2),e3:e.target(D,O,2)});const x=u;le("XEDGE",X.xedge,x.e1,p=>{p.t("uPrep",T.prep.t[0]),p.t("uPS",q.xq1.t[0]),p.t("uLA",q.xq2.t[0]),p.t("uLB",q.xq2.t[1]),p.t("uIdMap",h),p.i("uUseMap",Ae),p.i("uNk",te),p.f("uSrcPaperL",...De),p.f("uMinL",.32),p.f("uPxMm",ae)});const A=Math.max(1,.8*ae);let S=x.e1,L=0,j=A*A,_=0;for(;j>.001;){const p=Math.min(Math.sqrt(j),L>0?3*L:3),l=S===x.e3?x.e1:x.e3;_++,oe(`edge${_} H`,S,x.e2,1,0,p),oe(`edge${_} V`,x.e2,l,0,1,p),S=l,j-=p*p,L=Math.sqrt(L*L+p*p)}m=S}const v=w.hand===1?Math.max(1.5,.8*ae/4):Math.max(.3,w.sloppy*ae/4);oe("mask H",q.xq2,T.qtmp,1,0,v),oe("mask V",T.qtmp,q.xq1,0,1,v);const b=m||q.xq1;le("XCOLOR",X.xcolor,q.xc,x=>{x.f("uPxMm",ae),x.f("uSeed",w.seed),x.t("uMA",q.xq1.t[0]),x.t("uMB",q.xq1.t[1]),x.t("uFA",b.t[0]),x.t("uFB",b.t[1]),x.fv("uMk",pe,3),x.i("uNk",te),x.i("uMed",w.hand),x.fv("uCOff",xe,2),x.f("uWobble",w.wobble),x.f("uCover",w.cover),x.f("uStroke",w.stroke),x.f("uAng",w.strokeAng*Math.PI/180),x.f("uOverlap",w.overlap),x.f("uStrength",w.strength),x.f("uSlop",w.slop),x.f("uDry",w.dry),x.f("uFast",w.fast),x.f("uGapP",...w.gapP??[.18,.45,.4,.9]),x.f("uGapL",...w.gapL??[1,1.25,1.25,21]),i===void 0&&(e.texFrom(g(),{filter:o.NEAREST},c),i=null),x.t("uOri",c),x.i("uOriRows",(i?.__srOriRows??0)|0),x.f("uSheetMm",D/ae,O/ae),x.f("uWobMm",w.wobMm),x.f("uGran",w.gran),x.f("uDryB",w.dryB),x.f("uBloom",w.bloom)})}le("XCOMP",X.xcomp,T.comp,m=>{m.f("uPxMm",ae),m.t("uD",F.t[0]),m.t("uSolX",q.xs.t[0]),m.f("uTonerK",w.tonerK),m.t("uC",q.xc.t[0]),m.t("uFib",e.fibTex),m.f("uPaper",...ye),m.f("uHollow",w.hollow),m.f("uBand",w.band),m.f("uPaperTex",w.paperTex),m.f("uFibers",w.fibers),m.f("uHasColor",y?1:0),m.f("uTDry",w.tonerDry?1:0)}),le("SCAN",e.PR.scan,$?T.out:null,m=>{m.f("uSeed",w.seed),m.t("uComp",T.comp.t[0]),m.f("uBlurPx",w.scanBlur),m.f("uNoise",w.scanNoise),m.i("uNorm",0),m.f("uPaper",...ye)})}function I(){t&&Object.values(t).forEach(e.freeTarget),u&&Object.values(u).forEach(e.freeTarget),t=null,u=null,n=r=0}return{render:B,programs:E,trim:I}}const An=ot+Ao+He+`
uniform sampler2D uSimp, uBr; uniform int uNL, uNK, uAccOn; uniform int uKind[5]; uniform int uCh[5]; uniform float uThr[5];
uniform vec3 uKey[5]; uniform vec3 uAccK; uniform vec2 uOffs[5]; uniform float uFacet, uAA;
float keyD(vec3 L, vec3 K){ vec3 e=oklabL(K)-L; e.x*=.6; return dot(e,e); }
void main(){ vec2 mm=gpx()/uPxMm; vec2 g=gpx()/uImg; vec4 A=vec4(0), B=vec4(0); vec4 br=texture(uBr,g);
  for(int k=0;k<5;k++){ if(k<uNL){                                                     // sin break ni derivadas: Direct3D (ANGLE) las deja indefinidas en bucles
    vec2 uv=(gl_FragCoord.xy-uOffs[k]*uPxMm)/uRes;
    vec3 L=oklabL(s2l(clamp(texture(uSimp,uv).rgb,0.,1.))); float ch=length(L.yz), d=clamp(1.-L.x+.3*ch,0.,1.);              // «tinta»: oscuridad + saturación (un rojo vivo cuenta como mancha)
    int kind=uKind[k]; float f;
    if(kind==3){ f=min((.045-keyD(L,uAccK))*4., (ch-.06)*2.); }
    else if(kind==1){ float dk=keyD(L,uKey[k]), best=1e9;
      for(int j=0;j<5;j++){ if(j<uNK && j!=k) best=min(best,keyD(L,uKey[j])); }
      float kc=length(oklabL(uKey[k]).yz); f=min(min(best-dk, .06-dk), kc>.06 ? (ch-.5*kc)*3. : 1.); }   // un color vivo no se queda los grises del borde
    else { f=d-uThr[k]; if(uAccOn==1) f=min(f,(keyD(L,uAccK)-.045)*4.+(.06-ch)*2.); }   // el acento no entra en las capas de tono
    f+=(vnoise(mm*1.7+float(k)*13.1)-.5)*uFacet*.05 + (vnoise(mm*5.3+float(k)*7.7)-.5)*uFacet*.02;   // filo de cuchilla
    float m=clamp(f/uAA+.5,0.,1.);                                                     // antialias: pendiente de un borde desenfocado al tamaño de corte
    int c=uCh[k]; if(c>=0) m*=1.-br[c];
    put(A,B,k,m); } }
  oA=A; oB=B; }`,En=ot+`
out vec4 o;
uniform sampler2D uMA, uMB, uQA, uQB, uWA, uWB, uDr, uCl, uSpT;
uniform int uNL, uSup; uniform int uCh[5]; uniform vec3 uLc[5]; uniform float uOp[5];
uniform vec3 uSupLin, uCloudLin; uniform float uTp, uSupTex, uLift, uOver, uLoad, uMist, uDrop, uCloud, uSpN, uDrTp, uLiftScale;
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.07+11.3; a*=.5; } return s/.9375; }
float sprayCov(float c, vec2 mm, float k){
  float a=k*1.7+uSeed*.37; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
  vec2 uv=R*(mm/(143.36*uDrop))+vec2(h12(vec2(k,mod(uSeed,97.))),h12(vec2(mod(uSeed,89.),k+3.)));
  float tp=uTp;                                                                         // texels de gota por píxel (constante del render)
  float T=textureLod(uSpT,uv,0.).r;                                                    // sin promediar: el grano del spray se ve también en la vista
  float fine=smoothstep(T,T+.02,c*1.02);                                                // carga 0 = nada; carga 1 = todo
  return mix(fine, clamp(c,0.,1.), smoothstep(5.,9.,tp)); }
// poros: motas redondas repartidas al azar en 3 rejillas giradas de escalas distintas y agrupadas por manchas (sin rejilla visible)
float pores(vec2 mm, float t){ float p=0., cl=smoothstep(.25,.75,fbm(mm/14.+7.3));
  for(int i=0;i<3;i++){ float fi=float(i), s=fi==0.?.55:fi==1.?.95:1.7, a=fi*1.13+.41;
    vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*mm/s+fi*17.3; vec2 c=floor(q), f=fract(q);
    float r=mix(.07,.3,pow(h12(c+9.1),2.)); vec2 ctr=vec2(r)+(1.-2.*r)*vec2(h12(c+1.3),h12(c+5.7));
    float on=step(1.-(.05+.16*t)*(.35+1.3*cl), h12(c+13.+fi));
    p=max(p, on*(1.-smoothstep(r*.55,r,length(f-ctr)+(vnoise(q*5.)-.5)*.12*r))); }
  return p; }
void support(vec2 mm, out vec3 C, out float m, out float pore){
  C=uSupLin; m=1.; pore=0.; float t=uSupTex; float n1=fbm(mm/40.), n2=fbm(mm/6.);
  if(uSup==0){                                                                         // papel
    C*=1.+t*(.03*(n2-.5)+.025*(vnoise(mm/.25)-.5)); }
  else if(uSup==1){                                                                    // pared: manchas, grano y poros
    C*=1.+t*(.18*(n1-.5)+.08*(n2-.5)+.06*(vnoise(mm*9.+3.)-.5));
    pore=pores(mm,t)*smoothstep(1.5,3.,.2*uPxMm);
    C*=1.-.3*pore; }
  else if(uSup==2){                                                                    // cartón ondulado
    float a=smoothstep(2.,5.,4.6*uPxMm), s=sin(mm.x*6.2832/4.6);
    float fl=smoothstep(-1.,1.,s)*2.-1.;
    C*=1.+t*(.014*fl*a+.08*(n1-.5)+.03*(vnoise(mm*vec2(.9,.45))-.5)+.03*(vnoise(mm/.25)-.5));
    m=1.+.1*t*fl*a; }
  else if(uSup==3){                                                                    // lienzo: trama
    float p=.62, a=smoothstep(2.,4.,p*uPxMm); float sx=sin(mm.x*6.2832/p), sy=sin(mm.y*6.2832/p);
    float h=mix(.5,.5+.25*sx*(.5+.5*sy)+.25*sy*(.5-.5*sx),a);
    C*=1.+t*(.13*(h-.5)+.03*(n2-.5)); m=mix(1.,.72+.56*h,t*.8); }
  else {                                                                               // madera: veta
    float w=sin((mm.y+4.*fbm(mm*vec2(.03,.2)))*6.2832/2.2);
    C*=1.+t*(.07*w+.12*(fbm(mm*vec2(.04,.6))-.5)); m=1.+t*.1*w; } }
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec2 mm=gpx()/uPxMm; vec2 g=gpx()/uImg;
  vec3 C; float sm, pore; support(mm,C,sm,pore);
  if(uCloud>0.){ float cd=texture(uCl,g).r*uCloud*(.45+1.1*fbm(mm/16.+3.)); cd*=1.+(sm-1.)*(1.-min(cd*cd,1.));               // nube a mano alzada detrás del motivo
    C=mix(C,uCloudLin,sprayCov(cd*1.1,mm,9.)*(1.-pore*.9)*.97); }
  vec4 dr=texture(uDr,g);
  for(int k=0;k<5;k++){ if(k<uNL){ float fk=float(k);
    float hard=pick(texture(uMA,uv),texture(uMB,uv),k);
    float soft=pick(texture(uQA,uv),texture(uQB,uv),k), wide=pick(texture(uWA,uv),texture(uWB,uv),k);
    float lf=fbm(mm/uLiftScale+vec2(fk*7.3,fk*3.1)+mod(uSeed,50.)*.13);
    float lift=smoothstep(.78-.5*uLift,.92-.5*uLift,lf)*step(.01,uLift);              // tramos donde la plantilla no pisa
    float under=clamp(soft*1.8,0.,1.)*lift;
    float over=wide*uOver*.42*(.55+.9*fbm(mm/9.+fk));
    float load=uLoad*(1.+uMist*(fbm(mm/30.+fk*5.)-.5)*.9);
    float dens=hard*load+(1.-hard)*max(under*load,over);
    int c=uCh[k]; float drip=0.;
    if(c>=0){ drip=c==0?dr.r:c==1?dr.g:dr.b; drip=smoothstep(.5-uDrTp,.5+uDrTp,drip+(vnoise(mm*3.)-.5)*.12); }
    dens=max(dens*(1.+(sm-1.)*(1.-min(dens*dens,1.))), drip*1.4);                    // la textura del soporte solo se nota con poca carga
    float cv=sprayCov(dens,mm,fk)*(1.-pore*.9*(1.-smoothstep(.45,.9,dens))*(1.-drip));   // la pintura cargada rellena los poros; solo asoman con poca carga (niebla, bordes)
    C=mix(C, uLc[k]*mix(1.,.85,drip), cv*uOp[k]); } }
  o=vec4(l2s(min(C,vec3(1.))),1.); }`,Ln={tech:"stencil",printW:240,pxmm:11.8,seed:1,smooth:.12,cut:1,facet:.6,misreg:.5,layers:[],accKey:null,lift:.35,liftMm:2.2,liftScale:22,over:.3,load:1,mist:.4,drop:1,cloud:0,cloudHex:"#f4f4f0",support:"#cfccc5",supType:1,supTex:.7,scanBlur:.6,scanNoise:.3,srcPaper:[1,1,1],maps:null,drips:0,dripLen:8,dripW:.9,splat:0,splatSize:.8,cloudMm:18,bridges:!1,bridgeMm:.9},Ye=(e,o,a)=>e+(o-e)*a;function Tn(e){const o=e.sloppy,a=e.sup==="custom"?{type:e.supType,hex:e.supHex}:Na[e.sup];return{cut:Ye(.3,4,Math.pow(e.cut,1.5)),facet:Ye(.3,1.1,o),misreg:Ye(0,2.2,o),lift:e.lift,liftMm:Ye(1.2,3.2,e.lift),liftScale:22,over:e.over,load:Ye(.72,1.25,e.load),mist:Ye(.2,.85,o),drop:Ye(.4,3,e.dropSize),drips:e.drips,dripLen:Ye(3,26,e.drips),dripW:.9,splat:e.splat,splatSize:.8,cloud:e.cloud==="none"?0:1,cloudHex:e.cloud==="white"?"#f4f4f0":e.cloudHex,cloudMm:18,bridges:e.bridges,bridgeMm:.9,support:e.sup==="custom"?e.supHex:a.hex,supType:a.type,supTex:Ye(0,1.5,e.supTex),smooth:.12}}function Rn(e,o,a){return{...Lo(a,o),...Tn(e),tech:"stencil"}}const ma=e=>e<=.04045?e/12.92:Math.pow((e+.055)/1.055,2.4),pa=e=>e<=.0031308?e*12.92:1.055*Math.pow(e,1/2.4)-.055;let Qt=null;const uo=2048;function Bn(){if(Qt)return Qt;const e=uo,o=new Float32Array(e*e).fill(2),a=mt(7),t=()=>{let R=0;for(;!R;)R=a();return Math.sqrt(-2*Math.log(R))*Math.cos(6.2832*a())};let n=0;const r=4.6*e*e;for(;n<r;){const R=a()<.07,B=Math.min(16,Math.max(.6,(R?5.5:2.6)*Math.exp(.45*t()))),I=a(),N=a()*e,T=a()*e,z=Math.floor(N),Y=Math.floor(T),P=Math.ceil(B),D=B*B;for(let O=-P;O<=P;O++){const $=Y+O+.5-T;if($*$>D)continue;const re=((Y+O)%e+e)%e*e;for(let w=-P;w<=P;w++){const q=z+w+.5-N;if(q*q+$*$>D)continue;const X=re+((z+w)%e+e)%e;I<o[X]&&(o[X]=I)}}n+=Math.PI*D}const u=4096,c=new Uint32Array(u);let i=0;for(let R=0;R<e*e;R++)o[R]<2&&(c[Math.min(u-1,o[R]*u|0)]++,i++);const h=new Float32Array(u);let s=0;for(let R=0;R<u;R++)s+=c[R],h[R]=s/i;const f=document.createElement("canvas");f.width=f.height=e;const g=f.getContext("2d"),E=g.createImageData(e,e);for(let R=0;R<e*e;R++){const B=o[R]<2?h[Math.min(u-1,o[R]*u|0)]*.985:1,I=Math.round(B*255);E.data[R*4]=E.data[R*4+1]=E.data[R*4+2]=I,E.data[R*4+3]=255}return g.putImageData(E,0,0),Qt=f,f}function qt(e,o,a,t){if(t<.5)return e;const n=Math.max(1,Math.round((Math.sqrt(4*t*t+1)-1)/2));let r=e;const u=new Float32Array(e.length);for(let c=0;c<3;c++){for(let i=0;i<a;i++){let h=0;const s=i*o;for(let f=-n;f<=n;f++)h+=r[s+Math.min(o-1,Math.max(0,f))];for(let f=0;f<o;f++)u[s+f]=h/(2*n+1),h+=r[s+Math.min(o-1,f+n+1)]-r[s+Math.max(0,f-n)]}for(let i=0;i<o;i++){let h=0;for(let s=-n;s<=n;s++)h+=u[Math.min(a-1,Math.max(0,s))*o+i];for(let s=0;s<a;s++)r=r===e?new Float32Array(e.length):r,r[s*o+i]=h/(2*n+1),h+=u[Math.min(a-1,s+n+1)*o+i]-u[Math.max(0,s-n)*o+i]}}return r}function Dn(e,o,a){const t=(s,f)=>{let g=s*374761393+f*668265263+a*982451653|0;return g=(g^g>>>13)*1274126177|0,((g^g>>>16)>>>0)/4294967296},n=Math.floor(e),r=Math.floor(o),u=e-n,c=o-r,i=u*u*(3-2*u),h=c*c*(3-2*c);return(t(n,r)*(1-i)+t(n+1,r)*i)*(1-h)+(t(n,r+1)*(1-i)+t(n+1,r+1)*i)*h}function Fn(e,o){const a=Math.min(1,256/Math.max(e.width,e.height)),t=Math.max(4,Math.round(e.width*a)),n=Math.max(4,Math.round(e.height*a)),r=document.createElement("canvas");r.width=t,r.height=n;const u=r.getContext("2d",{willReadFrequently:!0});return u.fillStyle="#fff",u.fillRect(0,0,t,n),u.drawImage(e,0,0,t,n),{D:u.getImageData(0,0,t,n).data,w:t,h:n,sp:qe(o).map(c=>Math.max(c,.02))}}const Cn=.04;function _n(e,o,a,t=null){const{D:n,w:r,h:u,sp:c}=Fn(e,o),i=new Float64Array(256),h=new Float64Array(256),s=t?ee(t):null;let f=0;for(let P=0;P<r*u;P++){const D=ee([0,1,2].map(re=>pa(Math.min(1,ma(n[P*4+re]/255)/c[re])))),O=Math.max(0,Math.min(1,1-D[0]+.3*Math.hypot(D[1],D[2]))),$=Math.min(255,O*256|0);if(h[$]++,s){const re=ee([n[P*4]/255,n[P*4+1]/255,n[P*4+2]/255]);if(Math.hypot(re[0]-s[0],re[1]-s[1],re[2]-s[2])<Cn)continue}i[$]++,f++}f<r*u*.05&&i.set(h);{let P=0,D=0;for(let O=0;O<256;O++)P+=i[O],O>=20&&(D+=i[O]);if(D>P*.05)for(let O=0;O<20;O++)i[O]=0}const g=64,E=new Float64Array(g);for(let P=0;P<256;P++)E[P>>2]+=i[P];const R=new Float64Array(g+1),B=new Float64Array(g+1);for(let P=0;P<g;P++)R[P+1]=R[P]+E[P],B[P+1]=B[P]+E[P]*(P+.5)/g;const I=(P,D)=>{const O=R[D]-R[P];return O>0?(B[D]-B[P])*(B[D]-B[P])/O:0};let N=-1,T=[];const z=new Array(a).fill(0),Y=(P,D,O)=>{if(P===a){const $=O+I(D,g);$>N&&(N=$,T=z.slice());return}for(let $=D+1;$<=g-(a-P);$++)z[P]=$,Y(P+1,$,O+I(D,$))};return Y(0,0,0),T.map(P=>Math.max(.04,Math.min(.95,P/g)))}function Uo(e,o){const a=o.printW||210,t=o.seed|0,n=mt(t*7919+5),r=o.layers||[],u=()=>{let F=0;for(;!F;)F=n();return Math.sqrt(-2*Math.log(F))*Math.cos(6.2832*n())},c=e.width,i=e.height,h=Math.min(1,1024/Math.max(c,i)),s=Math.max(8,Math.round(c*h)),f=Math.max(8,Math.round(i*h)),g=s*f,E=a/s,R=document.createElement("canvas");R.width=s,R.height=f;const B=R.getContext("2d",{willReadFrequently:!0});B.fillStyle="#fff",B.fillRect(0,0,s,f),B.drawImage(e,0,0,s,f);const I=B.getImageData(0,0,s,f).data,N=qe(o.srcPaper||[1,1,1]).map(F=>Math.max(F,.02)),T=new Float32Array(g*3);for(let F=0;F<g;F++){const y=[0,1,2].map(v=>pa(Math.min(1,ma(I[F*4+v]/255)/N[v]))),m=ee(y);T[F*3]=m[0],T[F*3+1]=m[1],T[F*3+2]=m[2]}const z=(F,y)=>{const m=(y[0]-T[F*3])*.6,v=y[1]-T[F*3+1],b=y[2]-T[F*3+2];return m*m+v*v+b*b},Y=Math.max(.3,(o.cut||1)*.5/E),P=new Float32Array(g);for(let F=0;F<g;F++)P[F]=Math.max(0,Math.min(1,1-T[F*3]+.3*Math.hypot(T[F*3+1],T[F*3+2])));const D=qt(P,s,f,Y),O=o.accKey?ee(J(o.accKey)):null;let $=null;if(O){const F=new Float32Array(g);for(let y=0;y<g;y++)F[y]=z(y,O)<.045&&Math.hypot(T[y*3+1],T[y*3+2])>.06?1:0;$=qt(F,s,f,Y)}const re=r.map(F=>F.kind===1&&F.key?ee(J(F.key)):null),w=r.map((F,y)=>{const m=new Uint8Array(g);if(F.kind===3){if($)for(let v=0;v<g;v++)m[v]=$[v]>.5?1:0;return m}if(F.kind===1){const v=new Float32Array(g),b=re[y],x=Math.hypot(b[1],b[2]);for(let S=0;S<g;S++){const L=z(S,b);if(L>.06||x>.06&&Math.hypot(T[S*3+1],T[S*3+2])<.5*x)continue;let j=!0;for(let _=0;_<re.length;_++)if(_!==y&&re[_]&&z(S,re[_])<L){j=!1;break}v[S]=j?1:0}const A=qt(v,s,f,Y);for(let S=0;S<g;S++)m[S]=A[S]>.5?1:0;return m}for(let v=0;v<g;v++)m[v]=D[v]>F.thr&&!($&&$[v]>.5)?1:0;return m}),q=3072/Math.max(s,f),X=Math.round(s*q),ae=Math.round(f*q),W=X/a,te=()=>{const F=document.createElement("canvas");F.width=X,F.height=ae;const y=F.getContext("2d");return y.fillStyle="#000",y.fillRect(0,0,X,ae),y.globalCompositeOperation="lighter",[F,y]},pe=["#ff0000","#00ff00","#0000ff"];let he=null;if(o.bridges){const[F,y]=te();he=F;const m=(o.bridgeMm||.9)*W;y.lineCap="butt";const v=new Int32Array(g),b=new Int32Array(g),x=new Int32Array(g).fill(-1),A=new Int32Array(g),S=new Int32Array(g);r.forEach((L,j)=>{if(L.ch==null||L.ch<0)return;const _=w[j];v.fill(-1);let p=0;const l=[];for(let C=0;C<g;C++){if(_[C]||v[C]>=0)continue;let U=0;b[U++]=C,v[C]=p;const V=[];let G=!1;for(;U;){const H=b[--U];V.push(H);const se=H%s,ve=H/s|0;(se===0||ve===0||se===s-1||ve===f-1)&&(G=!0),se>0&&!_[H-1]&&v[H-1]<0&&(v[H-1]=p,b[U++]=H-1),se<s-1&&!_[H+1]&&v[H+1]<0&&(v[H+1]=p,b[U++]=H+1),ve>0&&!_[H-s]&&v[H-s]<0&&(v[H-s]=p,b[U++]=H-s),ve<f-1&&!_[H+s]&&v[H+s]<0&&(v[H+s]=p,b[U++]=H+s)}!G&&V.length*E*E>=.6&&l.push([p,V]),p++}y.strokeStyle=pe[L.ch],y.lineWidth=m;const k=Math.round(12/E);let M=0;for(const[C,U]of l.slice(0,600)){const V=U.length*E*E,G=V<40?1:V<400?2:3,H=[],se=U.filter(ce=>{const ie=ce%s;return ie>0&&_[ce-1]||ie<s-1&&_[ce+1]||_[ce-s]||_[ce+s]}),ve=Math.sqrt(U.length)*.75;for(let ce=0;ce<G;ce++){M++;const ie=[];let Te=0;for(const ne of se)H.some(nt=>Math.hypot(nt%s-ne%s,(nt/s|0)-(ne/s|0))<ve)||(x[ne]=M,A[ne]=-1,S[ne]=0,ie.push(ne));let de=-1;for(;Te<ie.length;){const ne=ie[Te++],nt=ne%s,qo=ne/s|0;if(S[ne]>k)break;for(const Ke of[nt>0?ne-1:-1,nt<s-1?ne+1:-1,qo>0?ne-s:-1,qo<f-1?ne+s:-1])if(!(Ke<0||x[Ke]===M)){if(!_[Ke]){if(v[Ke]!==C){A[Ke]=ne,de=Ke;break}continue}x[Ke]=M,A[Ke]=ne,S[Ke]=S[ne]+1,ie.push(Ke)}if(de>=0)break}if(de<0)break;let we=de;for(;A[we]>=0&&_[A[we]];)we=A[we];const $e=A[we]>=0?A[we]:we;H.push($e);const Ue=($e%s+.5)/s*X,je=(($e/s|0)+.5)/f*ae,d=(de%s+.5)/s*X,ke=((de/s|0)+.5)/f*ae,Le=Math.hypot(d-Ue,ke-je)||1,dt=(d-Ue)/Le*.5*W,at=(ke-je)/Le*.5*W;y.beginPath(),y.moveTo(Ue-dt,je-at),y.lineTo(d+dt,ke+at),y.stroke()}}})}const[be,Z]=te(),xe=a*a*f/s,Ae=o.dripLen||8,ye=o.dripW||.9,De=o.drips||0,le=o.splat||0,oe=r.map((F,y)=>[F,y]).filter(([F])=>F.ch!=null&&F.ch>=0);if(oe.forEach(([F,y],m)=>{if(De<=0)return;const v=w[y],b=[];for(let j=0;j<g-s;j++)v[j]&&!v[j+s]&&b.push(j);const x=.35+.65*(m+1)/oe.length,A=Math.min(260,Math.round(De*b.length*E*.06*x));if(!b.length)return;Z.fillStyle=pe[F.ch];let S=0,L=0;for(;S<A&&L<A*8;){L++;const j=b[n()*b.length|0],_=j%s,p=j/s|0;if(n()>.15+Dn(_*E/14,p*E/14,t+y*31))continue;S++;let l=Ae*Math.exp(.75*u());n()<.25&&(l*=.25),l=Math.max(.8,Math.min(150,l));const k=ye*(.55+.9*n())*(.7+.3*Math.min(1,l/10)),M=(_+n())*E,C=(p+1)*E-(.3+n()*1.2),U=(n()-.5)*.8,V=.06+n()*.12,G=2+n()*4,H=n()*6.28;Z.beginPath();const se=Math.max(.04,k*.18);let ve=M,ce=C,ie=k/2;for(let de=0;de<=1.0001;de+=se/l){ce=C+de*l,ve=M+U*de+V*Math.sin(de*l/G+H),ie=k/2*(1-.45*de)*(de<.08?1+(.08-de)/.08*.6:1);const we=Math.max(.6,ie*W);Z.moveTo(ve*W+we,ce*W),Z.arc(ve*W,ce*W,we,0,6.2832)}const Te=ie*(1.45+.6*n());Z.moveTo(ve*W+Te*W,(ce+Te*.4)*W),Z.arc(ve*W,(ce+Te*.4)*W,Math.max(.7,Te*W),0,6.2832),Z.fill()}}),le>0&&oe.length){const F=oe[oe.length-1],y=w[F[1]],m=[];for(let x=0;x<g;x+=3)y[x]&&m.push(x);const v=Math.min(900,Math.round(le*220*xe/62370)),b=o.splatSize||.8;for(let x=0;x<v;x++){const A=n()<.75?F:oe[n()*oe.length|0];Z.fillStyle=pe[A[0].ch];let S,L;if(m.length&&n()<.65){const _=m[n()*m.length|0];S=(_%s+.5)*E+u()*22,L=((_/s|0)+.5)*E+u()*22}else S=n()*a,L=n()*a*f/s;const j=Math.max(.06,Math.min(4.5,b*.5*Math.exp(.8*u())));if(Z.beginPath(),n()<.12){const _=n()*6.28;Z.ellipse(S*W,L*W,j*W*2.4,j*W*.8,_,0,6.2832)}else Z.arc(S*W,L*W,Math.max(.6,j*W),0,6.2832);if(n()<.45){const _=2+(n()*6|0),p=n()*6.28;for(let l=0;l<_;l++){const k=j*(1.3+n()*2.6),M=p+(n()-.5)*1.3,C=Math.max(.04,j*(.1+n()*.3)),U=(S+Math.cos(M)*k)*W,V=(L+Math.sin(M)*k)*W;Z.moveTo(U+C*W,V),Z.arc(U,V,Math.max(.5,C*W),0,6.2832)}}Z.fill()}}let Ee=null;if(o.cloud){const y=Math.ceil(s/4),m=Math.ceil(f/4),v=new Float32Array(y*m);for(let L=0;L<g;L++){let j=0;for(const _ of w)if(_[L]){j=1;break}if(j){const _=((L/s|0)/4|0)*y+(L%s/4|0);v[_]=1}}const b=qt(v,y,m,(o.cloudMm||18)/(E*4));let x=0;for(const L of b)x=Math.max(x,L);Ee=document.createElement("canvas"),Ee.width=y,Ee.height=m;const A=Ee.getContext("2d"),S=A.createImageData(y,m);for(let L=0;L<y*m;L++){const j=Math.min(1,b[L]/(x*.55+1e-6));S.data[L*4]=Math.round(255*Math.pow(j,.8)),S.data[L*4+3]=255}A.putImageData(S,0,0)}return{drip:be,bridge:he,cloud:Ee}}function Go(e){const{gl:o}=e;let a=null,t=null,n=0,r=0,u=null,c=null;const i=o.createTexture(),h=o.createTexture(),s=o.createTexture();let f,g=null;const E=()=>{if(!g){g=document.createElement("canvas"),g.width=g.height=1;const T=g.getContext("2d");T.fillStyle="#000",T.fillRect(0,0,1,1)}return g};function R(){return a||(a={scut:e.compile(An),spray:e.compile(En)}),[a.scut,a.spray]}function B(T,z){if(R(),u||(u=e.texFrom(Bn(),{wrap:o.REPEAT,mip:!0})),t&&T===n&&z===r)return;t&&Object.values(t).forEach(e.freeTarget),n=T,r=z;const Y=Math.max(1,T>>2),P=Math.max(1,z>>2);t={b1:e.target(T,z),b2:e.target(T,z),sm:e.target(T,z,2),sq:e.target(Y,P,2),sw:e.target(Y,P,2)}}function I(T,z,Y,P,D,O,$,re,w=!1){B(O,$);const q=Object.assign({},Ln,T),X=t,ae=a,W=O/q.printW,te=(q.layers||[]).slice(0,5),pe=te.length,he=mt(q.seed*6151+3),be=qe(q.srcPaper||[1,1,1]).map(l=>Math.max(l,.02)),Z=l=>qe(J(l)).map((k,M)=>Math.min(1,k/be[M])),xe=[],Ae=[],ye=[],De=[],le=[],oe=[],Ee=[];let F=0;for(let l=0;l<5;l++){const k=te[l]||{kind:0,thr:2,hex:"#000000"};xe.push(k.kind|0),Ae.push(k.thr==null?.5:k.thr),ye.push(k.ch==null?-1:k.ch),le.push(k.op==null?.97:k.op),De.push(...qe(J(k.hex))),oe.push(...k.key?Z(k.key):[1,1,1]),l<pe&&k.kind===1&&(F=l+1);const M=he()*Math.PI*2,C=q.misreg*Math.sqrt(he());Ee.push(Math.cos(M)*C,Math.sin(M)*C)}const y=q.maps||{drip:null,bridge:null,cloud:null};y!==f&&(e.texFrom(y.drip||E(),{},i),e.texFrom(y.bridge||E(),{},h),e.texFrom(y.cloud||E(),{},s),f=y);const m=y.drip?Math.max(.03,Math.min(.5,.5*y.drip.width/O)):.5,v=q.accKey?Z(q.accKey):[1,1,1],b=te.some(l=>l.kind===3)?1:0,x=qe(J(q.support)),A=qe(J(q.cloudHex||"#f4f4f0")),S=(l,k,M,C)=>e.run(l,k,M,U=>{U.f("uOff",0,0),U.f("uImg",O,$),C(U)});S("PREP",e.PR.prep,z.prep,l=>{l.t("uSrc",Y),l.f("uSrcRes",P,D),l.f("uSmoothPx",q.smooth*P/q.printW),l.f("uSrcPaper",...q.srcPaper||[1,1,1]),l.f("uPaper",1,1,1)});const L=(l,k,M,C,U,V)=>S(`BLUR ${l}`,e.PR.blur,M,G=>{G.t("uTexA",k.t[0]),G.t("uTexB",k.t[k.t.length>1?1:0]),G.f("uDir",C,U),G.f("uSig",V)}),j=Math.max(.05,q.cut*.5*W);L("cut H",z.prep,X.b1,1,0,j),L("cut V",X.b1,X.b2,0,1,j),S("SCUT",ae.scut,X.sm,l=>{l.f("uPxMm",W),l.f("uSeed",q.seed),l.t("uSimp",X.b2.t[0]),l.t("uBr",h),l.i("uNL",pe),l.i("uNK",F),l.i("uAccOn",b),l.iv("uKind",xe),l.iv("uCh",ye),l.fv("uThr",Ae,1),l.fv("uKey",oe,3),l.f("uAccK",v[0],v[1],v[2]),l.fv("uOffs",Ee,2),l.f("uFacet",q.facet),l.f("uAA",Math.max(.008,Math.min(.05,.1/Math.max(.7,j))))});const _=Math.max(.3,q.liftMm*W/4);w||(L("lift ¼ H",X.sm,z.qtmp,1,0,_),L("lift ¼ V",z.qtmp,X.sq,0,1,_),L("wide ¼ H",X.sq,z.qtmp,1,0,_*2),L("wide ¼ V",z.qtmp,X.sw,0,1,_*2));const p=w?c??=e.texFrom(E()):null;S("SPRAY",ae.spray,z.comp,l=>{l.f("uPxMm",W),l.f("uSeed",q.seed),l.t("uMA",X.sm.t[0]),l.t("uMB",X.sm.t[1]),l.t("uQA",p??X.sq.t[0]),l.t("uQB",p??X.sq.t[1]),l.t("uWA",p??X.sw.t[0]),l.t("uWB",p??X.sw.t[1]),l.t("uDr",i),l.t("uCl",s),l.t("uSpT",u),l.i("uNL",pe),l.i("uSup",q.supType|0),l.iv("uCh",ye),l.fv("uLc",De,3),l.fv("uOp",le,1),l.f("uSupLin",...x),l.f("uCloudLin",...A),l.f("uSupTex",q.supTex),l.f("uLift",q.lift),l.f("uOver",q.over),l.f("uLoad",q.load),l.f("uMist",q.mist),l.f("uDrop",q.drop),l.f("uCloud",y.cloud?q.cloud:0),l.f("uSpN",uo),l.f("uTp",uo/(143.36*q.drop*W)),l.f("uDrTp",m),l.f("uLiftScale",q.liftScale)}),S("SCAN",e.PR.scan,re?z.out:null,l=>{l.f("uSeed",q.seed),l.t("uComp",z.comp.t[0]),l.f("uBlurPx",q.scanBlur),l.f("uNoise",q.scanNoise),l.i("uNorm",0),l.f("uPaper",...x)})}function N(){t&&Object.values(t).forEach(e.freeTarget),t=null,n=r=0}return{render:I,programs:R,trim:N}}function tt(e,o,a){const t=e.indexOf(o);if(t<0||e.indexOf(o,t+1)>=0)throw new Error(`[SuperRiso] shader patch does not match exactly once: ${o.slice(0,60)}`);return e.slice(0,t)+a+e.slice(t+o.length)}const Wo=`    float v=pick(a,b,i); float d=pick(sA,sB,i);
`,da=tt(ua,Wo,Wo+`    if(v<=0. && d<=0. && pick(lA,lB,i)<=0.) continue;
`),Xo=2,Ko=4,Vo=8,qn=15,fo=16,Nn=tt(da,"for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ float k=exp(-float(i*i+j*j)/2.); vec2 o2=vec2(i,j)*r*.5/uRes; a+=texture(uScrA","for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ float k=exp(-float(i*i+j*j)/2.); vec2 o2=vec2(i,j)*r*.5/uRes; a+=texture(uScrA"),In=tt(fa,"for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ float k=exp(-float(i*i+j*j)/(2.*r*r)); a+=s2l","for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ float k=exp(-float(i*i+j*j)/(2.*r*r)); a+=s2l"),jn=tt(tt(tt(Eo,`for(int j=0;j<3;j++) for(int i=0;i<3;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+(vec2(i,j)-1.)/3.*px;`,`for(int j=0;j<2;j++) for(int i=0;i<2;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+(vec2(i,j)-.5)/2.*px;`),"return cov/9.; }","return cov/4.; }"),"// El campo está ecualizado: umbral x → cobertura x. Se integra con 9 submuestras por píxel, como el sensor del escáner.","// [preview C2a] 4 submuestras por píxel en lugar de 9."),zn=tt(tt(tt(Eo,`for(int j=0;j<3;j++) for(int i=0;i<3;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+(vec2(i,j)-1.)/3.*px;`,`for(int j=0;j<1;j++) for(int i=0;i<1;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+vec2(i,j)*px;`),"return cov/9.; }","return cov; }"),"// El campo está ecualizado: umbral x → cobertura x. Se integra con 9 submuestras por píxel, como el sensor del escáner.","// [ligero] 1 submuestra por píxel en lugar de 9."),On=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uT; out vec4 o;
void main(){ o=texelFetch(uT, ivec2(gl_FragCoord.xy), 0); }`,Ho=new Map,Yo=(e,o)=>{let a=Ho.get(e);return a||(a=o(),Ho.set(e,a)),a};function $n(e){const a=document.createElement("canvas");a.width=a.height=1024;const t=a.getContext("2d");t.fillStyle="#000",t.fillRect(0,0,1024,1024);const n=mt(e);t.lineCap="round";for(let r=0;r<2600;r++){const u=(.25+n()*n()*1.6)*85,c=n()*Math.PI*2,i=n()*1024,h=n()*1024,s=(n()-.5)*.9,f=(.012+n()*.03)*85;t.strokeStyle=`rgba(255,255,255,${.15+n()*.55})`,t.lineWidth=f;for(const g of[-1024,0,1024])for(const E of[-1024,0,1024]){const R=i+g,B=h+E;R<-u-10||R>1024+u+10||B<-u-10||B>1024+u+10||(t.beginPath(),t.moveTo(R,B),t.quadraticCurveTo(R+Math.cos(c+s)*u*.5,B+Math.sin(c+s)*u*.5,R+Math.cos(c)*u,B+Math.sin(c)*u),t.stroke())}}return a}function Un(e){const a=document.createElement("canvas");a.width=a.height=1024;const t=a.getContext("2d");t.fillStyle="#000",t.fillRect(0,0,1024,1024);const n=mt(e);t.lineCap="round",t.globalCompositeOperation="lighter";const r=1024/61;for(let u=0;u<70;u++){const c=n()<.7?"255,0,0":"0,255,0",i=(.4+n()*n()*3.5)*r,h=n()*Math.PI*2,s=n()*1024,f=n()*1024,g=(n()-.5)*1.6,E=(.015+n()*.03)*r;t.strokeStyle=`rgba(${c},${.35+n()*.5})`,t.lineWidth=Math.max(.6,E);for(const R of[-1024,0,1024])for(const B of[-1024,0,1024]){const I=s+R,N=f+B;I<-i||I>1024+i||N<-i||N>1024+i||(t.beginPath(),t.moveTo(I,N),t.bezierCurveTo(I+Math.cos(h+g)*i*.35,N+Math.sin(h+g)*i*.35,I+Math.cos(h-g)*i*.7,N+Math.sin(h-g)*i*.7,I+Math.cos(h)*i,N+Math.sin(h)*i),t.stroke())}}for(let u=0;u<160;u++){t.fillStyle=`rgba(255,0,0,${.2+n()*.6})`;const c=(.02+n()*n()*.12)*r;t.beginPath(),t.arc(n()*1024,n()*1024,Math.max(.5,c),0,7),t.fill()}return a}function ha(e,o,a={}){const t=e.getContext("webgl2",{preserveDrawingBuffer:a.preserveDrawingBuffer??!0,antialias:!1,premultipliedAlpha:!1});if(!t)throw new Error("WebGL2 no disponible");const n=t.getParameter(t.MAX_TEXTURE_SIZE),r=t.getExtension("KHR_parallel_shader_compile");function u(y){const m=t.createProgram(),v=[];for(const[x,A]of[[t.VERTEX_SHADER,jo],[t.FRAGMENT_SHADER,y]]){const S=t.createShader(x);t.shaderSource(S,A),t.compileShader(S),t.attachShader(m,S),v.push(S)}t.bindAttribLocation(m,0,"p"),t.linkProgram(m),h++,s.push(y);let b=null;return{p:m,done:()=>!!b||!r||!!t.getProgramParameter(m,r.COMPLETION_STATUS_KHR),get u(){if(b)return b;if(!t.getProgramParameter(m,t.LINK_STATUS)){const S=v.find(L=>!t.getShaderParameter(L,t.COMPILE_STATUS));throw new Error(S?t.getShaderInfoLog(S)??"shader compile error":t.getProgramInfoLog(m)??"program link error")}const x={},A=t.getProgramParameter(m,t.ACTIVE_UNIFORMS);for(let S=0;S<A;S++){const L=t.getActiveUniform(m,S);x[L.name.replace(/\[0\]$/,"")]=t.getUniformLocation(m,L.name)}return b=x}}}const c=new Map,i=y=>{let m=c.get(y);return m||(m=u(y),c.set(y,m)),m};let h=0;const s=[];let f=0;const g={fill:u(Qa),sep0:u(Ya),lut:u(Va),prep:u(Ha),sep:u(Za),blur:u(Ja),screen:u(Eo),spread:u(ua),compose:u(en),scan:u(fa)};let E=null;const R=y=>{const m=y.preview??0,v=!!y.lossless||m!==0;return{screen:!!(m&fo)?i(zn):m&Vo?i(jn):g.screen,spread:m&Xo?i(Nn):v?i(da):g.spread,scan:m&Ko?i(In):g.scan}},B=()=>{r&&(E&&t.deleteSync(E),E=t.fenceSync(t.SYNC_GPU_COMMANDS_COMPLETE,0),t.flush())};B();const I=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,I),t.bufferData(t.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),t.STATIC_DRAW),t.enableVertexAttribArray(0),t.vertexAttribPointer(0,2,t.FLOAT,!1,0,0);function N(y,m,{filter:v=t.LINEAR,wrap:b=t.CLAMP_TO_EDGE}={}){const x=t.createTexture();return t.bindTexture(t.TEXTURE_2D,x),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,y,m,0,t.RGBA,t.UNSIGNED_BYTE,null),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,v),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,v),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,b),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,b),x}function T(y,{filter:m=t.LINEAR,wrap:v=t.CLAMP_TO_EDGE,mip:b=!1}={},x=t.createTexture()){return t.bindTexture(t.TEXTURE_2D,x),t.pixelStorei(t.UNPACK_FLIP_Y_WEBGL,!1),t.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,t.RGBA,t.UNSIGNED_BYTE,y),b&&t.generateMipmap(t.TEXTURE_2D),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,b?t.LINEAR_MIPMAP_LINEAR:m),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,m),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,v),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,v),x}function z(y,m,v=1){const b=t.createFramebuffer();t.bindFramebuffer(t.FRAMEBUFFER,b);const x=[];for(let A=0;A<v;A++){const S=N(y,m);t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0+A,t.TEXTURE_2D,S,0),x.push(S)}return t.drawBuffers(x.map((A,S)=>t.COLOR_ATTACHMENT0+S)),{f:b,t:x,w:y,h:m}}function Y(y){y.t.forEach(m=>t.deleteTexture(m)),t.deleteFramebuffer(y.f)}const P=mn(t);function D(y,m,v,b){const x=v?v.w:e.width,A=v?v.h:e.height,S=m.u;t.useProgram(m.p),t.bindFramebuffer(t.FRAMEBUFFER,v?v.f:null),t.viewport(0,0,x,A);let L=0;const j={t(p,l){S[p]!=null&&(t.activeTexture(t.TEXTURE0+L),t.bindTexture(t.TEXTURE_2D,l),t.uniform1i(S[p],L),L++)},f(p,...l){const k=S[p];k!=null&&(l.length===1?t.uniform1f(k,l[0]):l.length===2?t.uniform2f(k,l[0],l[1]):l.length===3?t.uniform3f(k,l[0],l[1],l[2]):t.uniform4f(k,l[0],l[1],l[2],l[3]))},i(p,l){S[p]!=null&&t.uniform1i(S[p],l)},fv(p,l,k){const M=S[p];if(M==null)return;const C=new Float32Array(l);k===1?t.uniform1fv(M,C):k===2?t.uniform2fv(M,C):t.uniform3fv(M,C)},m2(p,l){S[p]!=null&&t.uniformMatrix2fv(S[p],!1,new Float32Array(l))},iv(p,l){S[p]!=null&&t.uniform1iv(S[p],new Int32Array(l))}};j.f("uRes",x,A),b&&b(j);const _=P.mode==="off"?null:P.before(y,{w:x,h:A,att:v?v.t.length:1});t.drawArrays(t.TRIANGLES,0,3),P.mode!=="off"&&P.after(y,_)}const O=T(o.green,{wrap:t.REPEAT}),$={b:T(o.exBlack,{wrap:t.REPEAT,mip:!0}),bs:[o.exBlack.width,o.exBlack.height],r:T(o.exRed,{wrap:t.REPEAT,mip:!0}),rs:[o.exRed.width,o.exRed.height],lut:T(o.exLut)},re=T(Yo("fib11",()=>$n(11)),{wrap:t.REPEAT,mip:!0}),w=T(Yo("inc23",()=>Un(23)),{wrap:t.REPEAT,mip:!0}),q=y=>{y.t("uExB",$.b),y.t("uExR",$.r),y.t("uExLut",$.lut),y.f("uExBSize",$.bs[0],$.bs[1]),y.f("uExRSize",$.rs[0],$.rs[1]),y.f("uExPxMm",Ka)};let X=null,ae=null;const W=()=>({gl:t,compile:u,run:D,target:z,freeTarget:Y,texFrom:T,greenTex:O,fibTex:re,PR:{prep:g.prep,blur:g.blur,scan:g.scan}}),te=z(1089,33,2);let pe="";const he=t.createTexture();let be=0,Z=0,xe=null,Ae=0,ye=0;function De(y,m){if(y===Ae&&m===ye)return;Ae=y,ye=m,xe&&Object.values(xe).forEach(Y);const v=Math.max(1,y>>2),b=Math.max(1,m>>2);xe={prep:z(y,m),sep:z(y,m,2),tmp:z(y,m,2),loc:z(y,m,2),qtmp:z(v,b,2),sol:z(v,b,2),scr:z(y,m,2),cov:z(y,m,2),comp:z(y,m),out:z(y,m)},e.width=y,e.height=m}const le=t.getExtension("EXT_disjoint_timer_query_webgl2");let oe=null;function Ee(){if(!le||!oe||!t.getQueryParameter(oe,t.QUERY_RESULT_AVAILABLE))return;t.getParameter(le.GPU_DISJOINT_EXT)||(F.gpuMs=t.getQueryParameter(oe,t.QUERY_RESULT)/1e6),t.deleteQuery(oe),oe=null}const F={canvas:e,gl:t,lastMs:0,width:0,height:0,gpuMs:null,lastUploadMs:0,lastMipMs:0,profiler:P,lastVariants:"",setSource(y,m=!0){be=y.width,Z=y.height;const v=performance.now();T(y,{},he);const b=performance.now();m&&(t.bindTexture(t.TEXTURE_2D,he),t.generateMipmap(t.TEXTURE_2D),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR_MIPMAP_LINEAR)),F.lastUploadMs=b-v,F.lastMipMs=performance.now()-b},invalidateLut(){pe=""},trim(){xe&&Object.values(xe).forEach(Y),xe=null,Ae=ye=0,X?.trim(),ae?.trim(),e.width=e.height=1},present(){if(!xe)return;const y=xe;D("PRESENT",i(On),null,m=>{m.t("uT",y.out.t[0])})},finish(){t.bindFramebuffer(t.FRAMEBUFFER,null),t.readPixels(0,0,1,1,t.RGBA,t.UNSIGNED_BYTE,new Uint8Array(4))},destroy(){t.getExtension("WEBGL_lose_context")?.loseContext()},ready(y="riso",...m){if(!r||!dn())return!0;const v=h,b=y==="xerox"?(X??=$o(W())).programs():y==="stencil"?(ae??=Go(W())).programs():m.flatMap(A=>Object.values(R(A)));if(h!==v&&B(),s.length&&(f++,hn(jo,s.splice(0)).then(()=>{f--})),f)return!1;if(E){if(t.getSyncParameter(E,t.SYNC_STATUS)!==t.SIGNALED)return!1;t.deleteSync(E),E=null}return(y==="riso"?Object.values(g):[g.prep,g.blur,g.scan]).every(A=>A.done())&&b.every(A=>A.done())},render(y,m={}){const v=Object.assign({},cn,y),b=m.preview??0,x=!!m.lossless||b!==0,A=!!(b&fo),S=(d,ke)=>b&d?"preview":x&&ke?"lossless":"lab";F.lastVariants=`screen:${A?"light":S(Vo,!1)} spread:${S(Xo,!0)} scan:${S(Ko,!1)}`;const L=performance.now();Ee(),P.mode!=="off"&&P.frameStart();const j=le&&!oe&&P.mode!=="timer"?t.createQuery():null;j&&t.beginQuery(le.TIME_ELAPSED_EXT,j);let _=Math.round(v.printW*v.pxmm),p=Math.round(_*Z/be);const l=Math.min(n,6144);if(Math.max(_,p)>l){const d=l/Math.max(_,p);_=Math.round(_*d),p=Math.round(p*d)}const k=y.tech==="xerox"||y.tech==="stencil";k&&(_=Math.max(4,_&-4),p=Math.max(4,p&-4)),De(_,p),F.width=_,F.height=p;const M=xe;if(k){const d={prep:M.prep,qtmp:M.qtmp,comp:M.comp,out:M.out};return y.tech==="stencil"?(ae??=Go(W())).render(y,d,he,be,Z,_,p,!!m.toTexture,A):(X??=$o(W())).render(y,d,he,be,Z,_,p,!!m.toTexture,A),F.lastVariants=(y.tech??"xerox")+(A?" light":""),j&&(t.endQuery(le.TIME_ELAPSED_EXT),oe=j),t.flush(),F.lastMs=performance.now()-L,F}const C=_/v.printW,U=qe(J(v.paper)),V=Math.min(rt,v.inks.length),G=v.inks.concat(Array(rt).fill("#000000")).slice(0,rt),H=v.opac.concat(Array(rt).fill(.15)).slice(0,rt),se=[];for(let d=0;d<rt;d++)se.push(...qe(J($t(G[d]))));const ve=G.map(d=>ee(J($t(d)))[0]<.42?0:1),ce=JSON.stringify([G,H,V,v.paper,v.inkCost,v.pair]);ce!==pe&&(D("LUT",g.lut,te,d=>{d.fv("uInk",se,3),d.i("uN",V),d.f("uPaper",...U),d.f("uMu",v.inkCost*.25)}),pe=ce),D("PREP",g.prep,M.prep,d=>{d.t("uSrc",he),d.f("uSrcRes",be,Z),d.f("uSmoothPx",v.smooth*be/v.printW),d.f("uSrcPaper",...v.srcPaper),d.f("uPaper",...U)});const ie=mt(v.seed*7919+13),Te=[],de=[];for(let d=0;d<rt;d++){const ke=(ie()*2-1)*v.rot*Math.PI/180,Le=1+(ie()*2-1)*v.scl/1e3,dt=Math.cos(ke)*Le,at=Math.sin(ke)*Le;Te.push(dt,at,-at,dt);const ne=ie()*Math.PI*2,nt=v.misreg*Math.sqrt(ie());de.push(Math.cos(ne)*nt,Math.sin(ne)*nt)}D("SEP0",g.sep0,M.tmp,d=>{d.t("uPrep",M.prep.t[0]),d.t("uSetA",te.t[0]),d.t("uSetB",te.t[1]),d.i("uN",V),d.f("uMinDot",v.minDot)});const we=Math.max(.2,v.misreg*.9+.12),$e=Math.max(.3,we*C/4);D("BLUR fill ¼ H",g.blur,M.qtmp,d=>{d.t("uTexA",M.tmp.t[0]),d.t("uTexB",M.tmp.t[1]),d.f("uDir",1,0),d.f("uSig",$e)}),D("BLUR fill ¼ V",g.blur,M.sol,d=>{d.t("uTexA",M.qtmp.t[0]),d.t("uTexB",M.qtmp.t[1]),d.f("uDir",0,1),d.f("uSig",$e)}),D("FILL",g.fill,M.loc,d=>{d.t("uRawA",M.tmp.t[0]),d.t("uRawB",M.tmp.t[1]),d.t("uWA",M.sol.t[0]),d.t("uWB",M.sol.t[1]),d.i("uN",V),d.f("uFill",v.fill)}),D("WARP",g.sep,M.sep,d=>{d.f("uPxMm",C),d.t("uSA",M.loc.t[0]),d.t("uSB",M.loc.t[1]),d.i("uN",V),d.f("uCtr",v.printW/2,p/C/2),d.m2("uM",Te),d.fv("uT",de,2)});const Ue=(d,ke,Le,dt,at)=>{D(`BLUR ${d} H`,g.blur,Le,ne=>{ne.t("uTexA",ke.t[0]),ne.t("uTexB",ke.t[1]),ne.f("uDir",1,0),ne.f("uSig",at)}),D(`BLUR ${d} V`,g.blur,dt,ne=>{ne.t("uTexA",Le.t[0]),ne.t("uTexB",Le.t[1]),ne.f("uDir",0,1),ne.f("uSig",at)})};Ue("loc",M.sep,M.tmp,M.loc,.22*C),Ue("sol ¼",M.sep,M.qtmp,M.sol,1.5*C/4);const je=R(m);return D("SCREEN",je.screen,M.scr,d=>{q(d),d.f("uPxMm",C),d.f("uSeed",v.seed),d.t("uSepA",M.sep.t[0]),d.t("uSepB",M.sep.t[1]),d.t("uSolA",M.sol.t[0]),d.t("uSolB",M.sol.t[1]),d.t("uLocA",M.loc.t[0]),d.t("uLocB",M.loc.t[1]),d.t("uGreen",O),d.i("uN",V),d.i("uMode",+v.screen),d.f("uGrain",v.grain),d.f("uLoad",v.inkLoad),d.f("uLpi",v.lpi),d.f("uMottle",v.mottle),d.f("uStarve",v.starve),d.f("uTexAmp",v.texAmp),d.f("uStreak",v.streak),d.f("uSolidLv",v.solidLv),d.fv("uExSel",ve,1),d.f("uTrap",v.trap)}),D("SPREAD",je.spread,M.cov,d=>{q(d),d.f("uPxMm",C),d.f("uSeed",v.seed),d.t("uScrA",M.scr.t[0]),d.t("uScrB",M.scr.t[1]),d.t("uSepA",M.sep.t[0]),d.t("uSepB",M.sep.t[1]),d.t("uLocA",M.loc.t[0]),d.t("uLocB",M.loc.t[1]),d.i("uN",V),d.f("uBleedPx",v.bleed*C),d.f("uGain",v.gain),d.f("uEdge",v.edge),d.f("uSolidLv",v.solidLv),d.fv("uExSel",ve,1)}),D("COMPOSE",g.compose,M.comp,d=>{q(d),d.f("uPxMm",C),d.f("uSeed",v.seed),d.t("uCovA",M.cov.t[0]),d.t("uCovB",M.cov.t[1]),d.t("uSolA",M.sol.t[0]),d.t("uSolB",M.sol.t[1]),d.f("uStarve",v.starve),d.t("uFib",re),d.t("uInc",w),d.i("uN",V),d.fv("uInk",se,3),d.fv("uOp",H,1),d.f("uPaper",...U),d.f("uPaperTex",v.paperTex),d.f("uFibers",v.fibers),d.f("uIncl",v.incl),d.f("uVoids",v.voids),d.f("uMottle",v.mottle),d.f("uTexAmp",v.texAmp),d.fv("uExSel",ve,1)}),D("SCAN",je.scan,m.toTexture?M.out:null,d=>{d.f("uSeed",v.seed),d.t("uComp",M.comp.t[0]),d.f("uBlurPx",v.scanBlur),d.f("uNoise",v.scanNoise),d.i("uNorm",+v.normWhite),d.f("uPaper",...U)}),j&&(t.endQuery(le.TIME_ELAPSED_EXT),oe=j),t.flush(),F.lastMs=performance.now()-L,F}};return F}const va=new URLSearchParams(window.location.search),ut=va.get("srdebug")==="1",Se=ut?va:new URLSearchParams,Gn=["srres","srpipe","srhold","srpreview","srprevmask"],K={preserveDrawingBuffer:Se.get("srpdb")!=="0",resScale:Math.min(1,Math.max(.25,Number(Se.get("srres"))||1)),mip:Se.get("srmip")!=="0",bypass:Se.get("srbypass")==="1",darkPaperFromBase:Se.get("srdarkpaper")==="bg",simUpload:Se.get("srsim")==="1",offscreenBack:Se.get("sroff")==="1",bitmapUpload:Se.get("srbitmap")==="1",pipe:Se.get("srpipe")==="2"?2:Se.get("srpipe")==="1"?1:0,hold:Se.get("srhold")==="1",lossless:Se.get("srlossless")!=="0",preview:Se.get("srpreview")==="1"?15:Math.max(0,Math.min(15,Number(Se.get("srprevmask"))||0)),auto:!Gn.some(e=>Se.has(e)),forceLevel:Se.get("srlevel")==="preview"?"preview":Se.get("srlevel")==="full"?"full":null},xa={preserveDrawingBuffer:!0,resScale:1,mip:!0,bypass:!1,darkPaperFromBase:!1,simUpload:!1,offscreenBack:!1,bitmapUpload:!1,pipe:0,hold:!1,lossless:!0,preview:0,auto:!0,forceLevel:null},Q={lastCallAt:0,isDark:!1,canvasW:0,canvasH:0,preset:"",speed:0,offscreenFallback:!1,bitmapLagFrames:0,pipeSyncFrames:0,pipeFrames:0,heldFrames:0,animRefines:0,lastPath:"",level:""},pt={engineInfo:()=>null,profiler:()=>null,recreateEngine:()=>{}},Zt=e=>{const o=e.preserveDrawingBuffer!==void 0&&e.preserveDrawingBuffer!==K.preserveDrawingBuffer,a=e.offscreenBack!==void 0&&e.offscreenBack!==K.offscreenBack;Object.assign(K,e),(o||a)&&pt.recreateEngine()},Qo=5,Zo=30,Wn=12,Xn=300,Kn=125,mo=new Map;let Ge=null,zt="";const ga=(e,o)=>`${e}×${o}`;function Vn(e,o){if(K.forceLevel)return co(K.forceLevel==="preview"),K.forceLevel;const a=mo.get(ga(e,o));return a?(co(a==="preview"),a):"detect"}function Jo(e,o,a,t){const n=ga(e,o);if((!Ge||Ge.size!==n)&&(Ge={size:n,seen:0,samples:[]}),++Ge.seen>Qo+3*Zo&&!Ge.samples.length){mo.set(n,"full"),Ge=null,zt=`${n}: sin medida (${t}) → full`;return}if(Ge.seen<=Qo||a===null||(Ge.samples.push(a),Ge.samples.length<Zo))return;const r=[...Ge.samples].sort((i,h)=>i-h),u=r[r.length>>1],c=u>Wn?"preview":"full";mo.set(n,c),Ge=null,zt=`${n}: coste p50 ${u.toFixed(1)} ms (${t}) → ${c}`,co(c==="preview"),ut&&console.info(`[SuperRiso] quality level ${zt}`)}const Hn=()=>zt;let Lt=null,Jt=null,ea=0,To="";function Yn(e,o,a){return!!e&&!!Lt&&o===Jt&&e.length===Lt.length&&e.every((n,r)=>n===Lt[r])||(ea=a,To=o!==Jt?"scene":(e??[]).map((n,r)=>n===Lt?.[r]?"":r).filter(n=>n!=="").join(",")),Lt=e??null,Jt=o,a-ea}let ta=null,oa=0;function Qn(e,o,a){return a&&o!==ta&&(ta=o,oa++),`${(e??[]).join(",")}|${a?oa:0}`}const Zn=.06,Jn=e=>{if(e.type==="text")return Math.pow(e.fontSize??40,2)*Math.max(1,e.text?.length??1)*.5;let o=1/0,a=1/0,t=-1/0,n=-1/0;for(const r of e.points)r.x<o&&(o=r.x),r.x>t&&(t=r.x),r.y<a&&(a=r.y),r.y>n&&(n=r.y);return Number.isFinite(o)?(t-o)*(n-a)+1:1},er=(e,o)=>{const a=Math.min(e[0],o[0]);return Dt(e,o)<.12+.055*Math.max(0,Math.min(1,(.4-a)/.2))};function tr(e,o,a,t,n,r){const u=new Map,c=new Set(o.map(s=>s*-Ia));for(const s of e){if(s.isEraser||!s.color||s.points.length===0||c.has(s.zIndex))continue;const f=s.color.toLowerCase();u.set(f,(u.get(f)??0)+Jn(s))}const i=ee(a),h=[];for(const[s,f]of u){if(!/^#[0-9a-f]{6}$/.test(s))continue;const g=ee(J(s));Dt(g,i)>=Zn&&h.push({hex:s,L:g,w:f})}if(t&&h.push({hex:t,L:ee(J(t)),w:1/0}),r){const s=[];for(const f of h.sort((g,E)=>E.w-g.w)){const g=s.find(E=>er(E.L,f.L));g?g.w+=f.w:s.push(f)}h.splice(0,h.length,...s)}for(;h.length>n;){let s=0,f=1,g=1/0;for(let B=0;B<h.length;B++)for(let I=B+1;I<h.length;I++){const N=Dt(h[B].L,h[I].L);N<g&&(g=N,s=B,f=I)}const[E,R]=h[s].w>=h[f].w?[s,f]:[f,s];h[E].w+=h[R].w,h.splice(R,1)}return h.sort((s,f)=>f.w-s.w)}function or(e,o,a,t,n,r,u){let c;if(a==="cmyk")c=nn.slice();else{const i=tr(e,o,n,r,Math.min(rt,t),u&&a==="own");if(a==="own")c=i.map(h=>["",h.hex]);else{const h=an.filter(f=>f[0]!=="White"),s=new Set;c=[];for(const f of i){const g=ln(h,J(f.hex),s);g&&(s.add(g[0]),c.push(g))}}}return c.length||(c=[["Black","#000000"]]),c.sort((i,h)=>ee(J($t(h[1])))[0]-ee(J($t(i[1])))[0]),{inks:c.map(i=>i[1]),names:c.map(i=>i[0]),opac:c.map(i=>sn(i[0],i[1])),srcPaper:n}}let gt=null;function ba(e,o,a,t,n,r=!1){const u=`${a.inkSet}|${a.maxInks}|${t.join(",")}|${n}|${+r}`;if(gt&&gt.shapes===e&&gt.hidden===o&&gt.key===u)return gt.inks;const c=or(e,o,a.inkSet,a.maxInks,t,n,r);return gt={shapes:e,hidden:o,key:u,inks:c},c}const ar=(e,o)=>{const a=(e[0]-o[0])*.6,t=e[1]-o[1],n=e[2]-o[2];return a*a+t*t+n*n};function ya(e,o,a,t,n){const r=ee(t);return ba(o,a,{...e,inkSet:"own",maxInks:8},t,n).inks.filter(u=>{const c=ee(J(u));return c[0]>.36&&Math.hypot(c[0]-r[0],c[1]-r[1],c[2]-r[2])>.08}).sort((u,c)=>{const i=ee(J(u)),h=ee(J(c));return Math.hypot(h[1],h[2])-Math.hypot(i[1],i[2])}).slice(0,6)}function nr(e,o){const a=o.map(u=>ee(J(u))),t=[];for(const u of Object.keys(e)){const c=ee(J(u));a.forEach((i,h)=>{const s=ar(c,i);s<.012&&t.push([s,u,h])})}t.sort((u,c)=>u[0]-c[0]);const n=o.map(()=>null),r=new Set;for(const[,u,c]of t)n[c]!==null||r.has(u)||(n[c]=u,r.add(u));return n}function rr(e,o,a,t,n){const r=e.xerox,u=ya(e,o,a,t,n),c=r.what==="auto"?u.length?"color":"fill":r.what;let i,h=null;if(c==="fill")i=(r.box.length?r.box:ja(r).slice(0,3)).slice(0,6).map((s,f)=>({hex:s,id:Yt(s),box:f}));else{const s=u.slice(0,Math.max(1,Math.min(r.n,u.length))),f=new Set,g=nr(r.over,s);i=s.map((E,R)=>{const B=g[R];let I=B?r.over[B]:null;if(!I)if(r.pal==="own")I=E;else{const N=ee(J(E));let T=1e9;for(const z of No(r)){if(f.has(z[1]))continue;const Y=Dt(N,ee(J(z[1])));Y<T&&(T=Y,I=z[1])}}return f.add(I),{hex:I,id:r.pal==="own"&&!B?void 0:Yt(I),zone:E,over:B??void 0}}),h=s.slice()}if(!i.length){const s=No(r)[0][1];i=[{hex:s,id:Yt(s)}]}return{rows:i,paint:i.map(s=>s.hex),keys:h,what:c,zones:u.length}}let bt=null;function sr(e,o,a,t,n){const r=e.xerox,u=JSON.stringify([r.what,r.pal,r.n,r.over,r.box,r.gv,r.hand,t,n]);if(bt&&bt.shapes===o&&bt.hidden===a&&bt.key===u)return bt.mk;const c=rr(e,o,a,t,n);return bt={shapes:o,hidden:a,key:u,mk:c},c}const ka=(e,o,a)=>{const t=a?1024:560,n=Math.min(1,t/Math.max(e,o));return[Math.max(8,Math.round(e*n)),Math.max(8,Math.round(o*n))]};function eo(e,{keys:o,srcPaper:a,fill:t,nk:n,cover:r,seed:u}){const[c,i]=ka(e.width,e.height,t),h=document.createElement("canvas");h.width=c,h.height=i;const s=h.getContext("2d",{willReadFrequently:!0});s.fillStyle="#fff",s.fillRect(0,0,c,i),s.drawImage(e,0,0,c,i);const f=s.getImageData(0,0,c,i).data,g=ee(a),E=new Int8Array(c*i).fill(-1),R=c*i;if(t){const b=new Uint8Array(R);for(let p=0;p<R;p++){const l=ee([f[p*4]/255,f[p*4+1]/255,f[p*4+2]/255]);b[p]=g[0]-l[0]>.14?1:0}const x=new Uint8Array(b);for(let p=0;p<i;p++)for(let l=0;l<c;l++){if(!b[p*c+l])continue;const k=p*c+l;l>0&&(x[k-1]=1),l<c-1&&(x[k+1]=1),p>0&&(x[k-c]=1),p<i-1&&(x[k+c]=1)}const A=new Int32Array(R).fill(-1),S=new Int32Array(R),L=mt((u|0)*977+13);let j=0;const _=Math.max(6,R*12e-5);for(let p=0;p<R;p++){if(x[p]||A[p]>=0)continue;let l=0;S[l++]=p,A[p]=j;const k=[];let M=!1;for(;l;){const G=S[--l];k.push(G);const H=G%c,se=G/c|0;(H===0||se===0||H===c-1||se===i-1)&&(M=!0),H>0&&!x[G-1]&&A[G-1]<0&&(A[G-1]=j,S[l++]=G-1),H<c-1&&!x[G+1]&&A[G+1]<0&&(A[G+1]=j,S[l++]=G+1),se>0&&!x[G-c]&&A[G-c]<0&&(A[G-c]=j,S[l++]=G-c),se<i-1&&!x[G+c]&&A[G+c]<0&&(A[G+c]=j,S[l++]=G+c)}j++;const C=L(),U=L();if(k.length<_||M&&k.length>R*.05||C>r)continue;const V=Math.min(n-1,Math.floor(U*n));for(const G of k)E[G]=V}for(let p=0;p<3;p++){const l=new Int8Array(E);for(let k=0;k<i;k++)for(let M=0;M<c;M++){const C=k*c+M;if(l[C]>=0||!x[C])continue;const U=M>0&&l[C-1]>=0?l[C-1]:M<c-1&&l[C+1]>=0?l[C+1]:k>0&&l[C-c]>=0?l[C-c]:k<i-1&&l[C+c]>=0?l[C+c]:-1;U>=0&&(E[C]=U)}}}else{const b=o.map(x=>ee(J(x)));for(let x=0;x<R;x++){const A=ee([f[x*4]/255,f[x*4+1]/255,f[x*4+2]/255]),S=Math.hypot(A[0]-g[0],A[1]-g[1],A[2]-g[2]),L=Math.hypot(A[1],A[2]);if(!(S>.08&&(A[0]>.32||L>.12)))continue;let j=-1,_=1e9;for(let p=0;p<b.length;p++){const l=(b[p][0]-A[0])*.6,k=b[p][1]-A[1],M=b[p][2]-A[2],C=l*l+k*k+M*M;C<_&&(_=C,j=p)}_<.045&&(E[x]=j)}}let B=null;if(t){B=document.createElement("canvas"),B.width=c,B.height=i;const b=B.getContext("2d"),x=b.createImageData(c,i);for(let A=0;A<R;A++)x.data[A*4]=(E[A]+1)*36,x.data[A*4+3]=255;b.putImageData(x,0,0)}const I=new Int32Array(R).fill(-1),N=s.createImageData(c,i),T=new Int32Array(R);for(let b=0;b<R;b++)N.data[b*4]=255,N.data[b*4+1]=128,N.data[b*4+2]=0,N.data[b*4+3]=255;let z=0;const Y=[];for(let b=0;b<R;b++){if(E[b]<0||I[b]>=0)continue;const x=E[b];let A=0;T[A++]=b,I[b]=z;const S=[];let L=0,j=0,_=0,p=0,l=0,k=0;for(;A;){const d=T[--A];S.push(d);const ke=d%c,Le=d/c|0;L++,j+=ke,_+=Le,p+=ke*ke,l+=Le*Le,k+=ke*Le,ke>0&&E[d-1]===x&&I[d-1]<0&&(I[d-1]=z,T[A++]=d-1),ke<c-1&&E[d+1]===x&&I[d+1]<0&&(I[d+1]=z,T[A++]=d+1),Le>0&&E[d-c]===x&&I[d-c]<0&&(I[d-c]=z,T[A++]=d-c),Le<i-1&&E[d+c]===x&&I[d+c]<0&&(I[d+c]=z,T[A++]=d+c)}if(z++,Y.push(L),L<6)continue;const M=j/L,C=_/L,U=p/L-M*M,V=l/L-C*C,G=k/L-M*C,H=.5*Math.atan2(2*G,U-V),se=U+V,ve=U*V-G*G,ce=Math.sqrt(Math.max(0,se*se/4-ve)),ie=se/2+ce,Te=Math.max(1e-6,se/2-ce),de=Math.sqrt(Te/ie),we=Math.max(0,Math.min(1,(.62-de)/.3)),$e=Math.round(127.5+127.5*Math.cos(2*H)),Ue=Math.round(127.5+127.5*Math.sin(2*H)),je=Math.round(255*we);for(const d of S)N.data[d*4]=$e,N.data[d*4+1]=Ue,N.data[d*4+2]=je}const P=c+1>>1,D=i+1>>1,O=P*D,$=Math.max(1,Math.min(6,t?n:o.length)),re=Math.max(6,Math.round(R*4e-4)),w=document.createElement("canvas");w.width=3*P,w.height=$*D;const q=w.getContext("2d"),X=q.createImageData(3*P,$*D),ae=X.data,W=255<<16|32768,te=new Int32Array(O),pe=new Int16Array(O),he=new Int16Array(O),be=new Float32Array(O),Z=new Uint8Array(O),xe=new Uint8Array(O),Ae=8,ye=new Uint32Array(ae.buffer),De=b=>(255<<24|(b&255)<<16|(b>>8&255)<<8|b>>16)>>>0,le=De(W),oe=(255<<24|240)>>>0,Ee=new Array($).fill(P),F=new Array($).fill(-1),y=new Array($).fill(D),m=new Array($).fill(-1);for(let b=0,x=0;b<i;b++)for(let A=0;A<c;A++,x++){const S=E[x];if(S<0||S>=$)continue;const L=A>>1,j=b>>1;L<Ee[S]&&(Ee[S]=L),L>F[S]&&(F[S]=L),j<y[S]&&(y[S]=j),j>m[S]&&(m[S]=j)}const v=b=>N.data[b*4]<<16|N.data[b*4+1]<<8|N.data[b*4+2];for(let b=0;b<$;b++){for(let p=0;p<D;p++){const l=(b*D+p)*3*P;ye.fill(le,l,l+2*P),ye.fill(oe,l+2*P,l+3*P)}if(F[b]<0)continue;const x=Math.max(0,Ee[b]-Ae),A=Math.min(P-1,F[b]+Ae),S=Math.max(0,y[b]-Ae),L=Math.min(D-1,m[b]+Ae);let j=!1;for(let p=S;p<=L;p++)for(let l=x;l<=A;l++){const k=p*P+l;te[k]=-1,be[k]=1e9,Z[k]=0;for(let M=0;M<4&&te[k]<0;M++){const C=2*l+(M&1),U=2*p+(M>>1);if(C>=c||U>=i)continue;const V=U*c+C;E[V]===b&&Y[I[V]]>=re&&(te[k]=v(V),pe[k]=l,he[k]=p,be[k]=0,j=!0)}}if(!j)continue;const _=(p,l,k,M)=>{if(te[M]<0)return;const C=l-pe[M],U=k-he[M],V=C*C+U*U;V<be[p]&&(be[p]=V,te[p]=te[M],pe[p]=pe[M],he[p]=he[M])};for(let p=S;p<=L;p++)for(let l=x;l<=A;l++){const k=p*P+l;l>x&&(_(k,l,p,k-1),p>S&&_(k,l,p,k-P-1)),p>S&&(_(k,l,p,k-P),l<A&&_(k,l,p,k-P+1))}for(let p=L;p>=S;p--)for(let l=A;l>=x;l--){const k=p*P+l;l<A&&(_(k,l,p,k+1),p<L&&_(k,l,p,k+P+1)),p<L&&(_(k,l,p,k+P),l>x&&_(k,l,p,k+P-1))}for(let p=S;p<=L;p++)for(let l=x;l<=A;l++){const k=p*P+l;(l<A&&te[k+1]!==te[k]||p<L&&te[k+P]!==te[k])&&(Z[k]=1,l<A&&(Z[k+1]=1),p<L&&(Z[k+P]=1))}for(let p=S;p<=L;p++)for(let l=x;l<=A;l++){let k=0;for(let M=-3;M<=3&&!k;M++){const C=l+M;C>=x&&C<=A&&(k=Z[p*P+C])}xe[p*P+l]=k}for(let p=S;p<=L;p++)for(let l=x;l<=A;l++){let k=0;for(let M=-3;M<=3&&!k;M++){const C=p+M;C>=S&&C<=L&&(k=xe[C*P+l])}Z[p*P+l]=k}for(let p=S;p<=L;p++)for(let l=x;l<=A;l++){const k=p*P+l,M=te[k]>=0?te[k]:W;let C=M,U=4;if(Z[k]&&te[k]>=0){let G=1e9;for(let H=-3;H<=3;H++)for(let se=-3;se<=3;se++){const ve=l+se,ce=p+H;if(ve<x||ce<S||ve>A||ce>L)continue;const ie=ce*P+ve;if(te[ie]===M||te[ie]<0)continue;const Te=pe[k]-l,de=he[k]-p,we=pe[ie]-l,$e=he[ie]-p,Ue=Math.hypot(pe[ie]-pe[k],he[ie]-he[k]);if(Ue<.001)continue;const je=(we*we+$e*$e-Te*Te-de*de)/(2*Ue);je<G&&(G=je,C=te[ie])}C!==M&&(U=Math.min(4,Math.max(0,G)))}const V=l+(b*D+p)*3*P;ye[V]=De(M),ye[V+P]=De(C),ye[V+2*P]=(255<<24|Math.round(U*60))>>>0}}return q.putImageData(X,0,0),w.__srOriRows=$,{ori:w,ids:B}}const Ma=300;let ze=null,po=0,to=!1;const yt=document.createElement("canvas"),ir=e=>{typeof requestIdleCallback=="function"?requestIdleCallback(e,{timeout:Ma}):setTimeout(e,0)},lr=(e,o)=>!!e.motion&&!!o.motion&&e.scene===o.scene&&e.motion.length===o.motion.length&&e.motion.every((a,t)=>a===o.motion[t]),cr=()=>po;function ur(e,o,a,t,n,r,u){const c=o.what==="fill",i={keys:c?[]:o.keys??o.paint,srcPaper:t,fill:c,nk:o.paint.length,cover:a.fillCover,seed:a.fillSeed};if(!n)return eo(e,i);const h=JSON.stringify([c,i.keys,i.nk,c?i.cover:0,c?i.seed:0,t]),s=performance.now(),f={motion:r&&[...r],scene:u};if(!ze||ze.key!==h)return ze={key:h,maps:eo(e,i),at:s,sig:f},po++,ze.maps;if(!to&&s-ze.at>=Ma&&!lr(f,ze.sig)){const[g,E]=ka(e.width,e.height,c);(yt.width!==g||yt.height!==E)&&(yt.width=g,yt.height=E),yt.getContext("2d").drawImage(e,0,0,g,E),to=!0,ze.at=s,ze.sig=f,ir(()=>{to=!1,!(!ze||ze.key!==h)&&(ze.maps=eo(yt,i),po++)})}return ze.maps}const ho=300,fr=200,mr=e=>ee(J(e))[0]<.3?.995:.97;function aa(e,o){const a=ee(J(e));let t=Io(o)[0][1],n=1e9;for(const[,r]of Io(o)){const u=ee(J(r)),c=Math.hypot(a[0]-u[0],2*(a[1]-u[1]),2*(a[2]-u[2]));c<n&&(n=c,t=r)}return t}const pr=e=>ee(e)[0]>.8?e:[1,1,1];function dr(e,o,a){const t=(e.dark-.5)*.5,n=i=>Math.max(.03,Math.min(.95,i));let r=[],u=null;if(e.mode==="tone"){const i=e.n;r=a(i).map((s,f)=>({kind:0,thr:n(s-t),hex:za[i][f]})),e.accent&&o.length&&(u=o[0],r.push({kind:3,hex:e.colors==="own"?o[0]:aa(o[0],e.sg)}))}else r=o.slice(0,e.n).sort((h,s)=>ee(J(s))[0]-ee(J(h))[0]).map(h=>({kind:1,key:h,hex:e.colors==="own"?h:aa(h,e.sg)})),r.push({kind:2,thr:n(Math.max(.5,a(2)[1])-t),hex:"#161616"});return e.manual.length===r.length&&r.forEach((i,h)=>{i.hex=e.manual[h]}),r.forEach(i=>{i.op=mr(i.hex)}),r.map((i,h)=>h).filter(i=>r[i].kind!==3).slice(-3).forEach((i,h)=>{r[i].ch=h}),{layers:r,accKey:u}}const oo=new Map;let ht=null,Nt=null,na=0;const vo=e=>e?[...e]:null;function hr(e,o){const a=vo(e);return(!a||!Nt||a.length!==Nt.length||a.some((t,n)=>t!==Nt[n]))&&(Nt=a,na=o),!!a&&o-na>=fr}let Pe=null,It=null,ao=!1,xo=0;const kt=document.createElement("canvas"),vr=e=>{typeof requestIdleCallback=="function"?requestIdleCallback(e,{timeout:ho}):setTimeout(e,0)},xr=()=>xo;function gr(e,o,a,t){const n=pr(e.srcPaper),r=performance.now(),u=e.isLive?hr(e.motion,r):!0,c=ya(e.settings,e.shapes,e.hidden,e.srcPaper,e.darkBase);if(e.isLive&&u){const B=vo(e.motion);(!ht||ht.scene!==e.scene||!B||!ht.cam||B.some((N,T)=>N!==ht.cam[T]))&&(!ht||r-ht.at>=ho)&&(oo.clear(),ht={scene:e.scene,cam:B,at:r})}const i=B=>{const I=`${B}|${n.join(",")}|${e.bg.join(",")}`;let N=oo.get(I);return N||(N=_n(o,n,B,e.bg),oo.set(I,N)),N},{layers:h,accKey:s}=dr(e.s,c,i),f={layers:h,accKey:s,cut:a.cut,bridges:!!a.bridges,bridgeMm:a.bridgeMm,drips:a.drips,dripLen:a.dripLen,dripW:a.dripW,splat:a.splat,splatSize:a.splatSize,cloud:a.cloud,cloudMm:a.cloudMm,seed:t,printW:a.printW,srcPaper:n};if(!e.isLive)return{layers:h,accKey:s,maps:Uo(o,f),srcPaper:n};const g=JSON.stringify([h.map(B=>[B.kind,B.thr,B.key,B.ch]),s,f.cut,f.bridges,f.drips,f.splat,f.cloud,t,f.printW,n]),E=vo(e.motion),R=!Pe||Pe.key!==g||Pe.scene!==e.scene||!E||!Pe.cam||E.some((B,I)=>B!==Pe.cam[I]);if(R&&(u||!Pe||Pe.key!==g)&&!ao&&(!Pe||r-Pe.at>=ho)){const B=Math.min(1,1024/Math.max(o.width,o.height)),I=Math.max(8,Math.round(o.width*B)),N=Math.max(8,Math.round(o.height*B));(kt.width!==I||kt.height!==N)&&(kt.width=I,kt.height=N),kt.getContext("2d").drawImage(o,0,0,I,N),ao=!0;const T=e.scene;Pe&&(Pe.at=r),vr(()=>{ao=!1,Pe={key:g,maps:Uo(kt,f),at:performance.now(),cam:E,scene:T},xo++})}return Pe?u&&!R?{layers:h,accKey:s,maps:Pe.maps,srcPaper:n}:((!It||It.src!==Pe.maps)&&(It={src:Pe.maps,maps:{drip:null,bridge:null,cloud:Pe.maps.cloud}},xo++),{layers:h,accKey:s,maps:It.maps,srcPaper:n}):{layers:h,accKey:s,maps:null,srcPaper:n}}const br=2400,yr=240,Ft={interval:[],total:[],flat:[],upload:[],mip:[],render:[],back:[],gpu:[],bitmapWait:[]};function Qe(e,o){const a=Ft[e];a.push(o),a.length>br&&a.shift()}function Ne(e,o,a){const t=Ft[e].slice(-a);if(t.length===0)return null;const n=[...t].sort((r,u)=>r-u);return n[Math.min(n.length-1,Math.floor(o*n.length))]}function Ro(e=yr){const o=Ft.interval.slice(-e),a=o.length?o.reduce((t,n)=>t+n,0)/o.length:null;return{samples:o.length,fps:a?1e3/a:null,frameP50:Ne("interval",.5,e),frameP95:Ne("interval",.95,e),totalP50:Ne("total",.5,e),totalP95:Ne("total",.95,e),flatP50:Ne("flat",.5,e),uploadP50:Ne("upload",.5,e),uploadP95:Ne("upload",.95,e),mipP50:Ne("mip",.5,e),renderP50:Ne("render",.5,e),backP50:Ne("back",.5,e),bitmapWaitP50:Ne("bitmapWait",.5,e),gpuP50:Ne("gpu",.5,e),gpuP95:Ne("gpu",.95,e)}}function wa(){for(const e of Object.keys(Ft))Ft[e].length=0}let Mt=null,Tt=null,it=null,lt=null,Je=null,Sa="",go="";function Pa(e){Sa=e}function no(e){go=e,it&&(it.textContent=e,it.style.display=e?"block":"none")}function ra(e){Je&&(Je.disabled=e,Je.style.opacity=e?".5":"1")}const Oe=(e,o=1)=>e===null?"–":e.toFixed(o),bo=e=>{Object.assign(e.style,{minHeight:"44px",minWidth:"88px",padding:"0 14px",border:"1px solid rgba(255,255,255,.5)",borderRadius:"8px",background:"rgba(80,80,80,.9)",color:"#fff",font:"600 13px system-ui, sans-serif",cursor:"pointer",touchAction:"manipulation"})};function kr(e){if(!lt)return;lt.textContent="";const o=document.createElement("textarea");o.value=e,o.readOnly=!0,o.rows=22,o.wrap="off",Object.assign(o.style,{width:"min(560px, 90vw)",font:"10px/1.3 ui-monospace, Menlo, Consolas, monospace",background:"rgba(0,0,0,.8)",color:"#fff",border:"1px solid #888",borderRadius:"6px",padding:"6px"});const a=document.createElement("div");a.style.display="flex",a.style.gap="8px",a.style.marginTop="6px";const t=document.createElement("div");t.style.cssText="font:11px system-ui;color:#ccc;align-self:center";const n=document.createElement("button");n.textContent="Copiar",bo(n),n.onclick=async()=>{try{await Promise.race([navigator.clipboard.writeText(e),new Promise((u,c)=>setTimeout(()=>c(new Error("timeout")),1500))]),t.textContent="Copiado ✓"}catch{o.focus(),o.select(),t.textContent="No se pudo copiar: texto seleccionado, copia a mano"}};const r=document.createElement("button");r.textContent="Cerrar",bo(r),r.onclick=()=>{lt&&(lt.textContent="")},a.append(n,r,t),lt.append(o,a)}function Mr(e){Mt||typeof document>"u"||(Mt=document.createElement("div"),Mt.setAttribute("data-superriso-overlay",""),Object.assign(Mt.style,{position:"fixed",left:"8px",bottom:"8px",zIndex:"9999",pointerEvents:"none",display:"flex",flexDirection:"column",gap:"6px",alignItems:"flex-start"}),lt=document.createElement("div"),lt.style.pointerEvents="auto",it=document.createElement("div"),Object.assign(it.style,{display:"none",font:"600 12px system-ui, sans-serif",color:"#fff",background:"rgba(160,0,200,.85)",padding:"4px 8px",borderRadius:"4px"}),Je=document.createElement("button"),Je.textContent="Medir",bo(Je),Je.style.pointerEvents="auto",Je.onclick=e,Tt=document.createElement("div"),Object.assign(Tt.style,{font:"10px/1.35 ui-monospace, Menlo, Consolas, monospace",color:"#fff",background:"rgba(0,0,0,0.55)",padding:"4px 6px",borderRadius:"4px",whiteSpace:"pre"}),Mt.append(lt,it,Je,Tt),document.body.appendChild(Mt),setInterval(()=>{if(!Tt)return;const o=Ro();Tt.textContent=`${Sa}
fps ${Oe(o.fps)} · frame p50 ${Oe(o.frameP50)} p95 ${Oe(o.frameP95)} ms
SR p50 ${Oe(o.totalP50)} p95 ${Oe(o.totalP95)} ms (aplanado ${Oe(o.flatP50)} · subida ${Oe(o.uploadP50)} · mip ${Oe(o.mipP50)} · motor ${Oe(o.renderP50)} · vuelta ${Oe(o.backP50)})
GPU motor p50 ${Oe(o.gpuP50)} p95 ${Oe(o.gpuP95)} ms`,go&&it&&(it.textContent=go)},500))}const _t=(()=>{try{if(typeof OffscreenCanvas>"u")return!1;const o=new OffscreenCanvas(1,1).getContext("webgl2");return o?(o.getExtension("WEBGL_lose_context")?.loseContext(),!0):!1}catch{return!1}})();function Aa(e){return e&&_t?new OffscreenCanvas(1,1):document.createElement("canvas")}const Bo=e=>typeof OffscreenCanvas<"u"&&e instanceof OffscreenCanvas,Do=()=>{const e=document.createElement("canvas");return{canvas:e,ctx:e.getContext("2d")}},Ve=Do(),yo=Do();function wt(e,o,a,t,n,r){const{canvas:u,ctx:c}=e;return(u.width!==a||u.height!==t)&&(u.width=a,u.height=t),c.setTransform(1,0,0,1,0,0),c.globalAlpha=1,c.globalCompositeOperation="source-over",c.fillStyle=n,c.fillRect(0,0,a,t),c.globalCompositeOperation=r?"source-over":"multiply",c.imageSmoothingEnabled=!0,c.imageSmoothingQuality="medium",c.drawImage(o,0,0,a,t),c.globalCompositeOperation="source-over",u}let Ce=null,ro=!1,sa=0;function wr(e,o,a){sa++;const t=sa;let n=null;if(Ce&&Ce.bmp.width===o&&Ce.bmp.height===a?n={bmp:Ce.bmp,lag:t-Ce.frame}:Ce&&Ce.bmp.close(),Ce=null,!ro){ro=!0;const r=performance.now();createImageBitmap(e).then(u=>{Qe("bitmapWait",performance.now()-r),Ce&&Ce.bmp.close(),Ce={bmp:u,frame:t}}).catch(()=>{}).finally(()=>{ro=!1})}return n}function Sr(){Ce&&Ce.bmp.close(),Ce=null}function xt(e,o,a,t,n,r,u){e.save();try{e.setTransform(1,0,0,1,0,0),e.globalAlpha=1,e.globalCompositeOperation="copy",e.imageSmoothingEnabled=!u,a>n&&(e.imageSmoothingQuality="high"),e.drawImage(o,0,0,a,t,0,0,n,r)}finally{e.restore()}}function Ut(e,o,a,t,n,r,u){const c=Bo(o)?o.transferToImageBitmap():null;try{xt(e,c??o,a,t,n,r,u)}finally{c?.close()}}const st=Do();let Fo=!1;function Co(e,o,a){const t=Bo(e)?e.transferToImageBitmap():null;try{return(st.canvas.width!==o||st.canvas.height!==a)&&(st.canvas.width=o,st.canvas.height=a),st.ctx.globalCompositeOperation="copy",st.ctx.drawImage(t??e,0,0),Fo=!0,st.canvas}finally{t?.close()}}const Ot=()=>Fo?st.canvas:null,ko=()=>{Fo=!1},Et=()=>({res:1,sim:!1,preview:0,lossless:K.lossless,pipe:0,hold:!1,holdFps:12});function Ea(e,o,a){if(!K.auto)return{m:{res:K.resScale,sim:K.simUpload,preview:K.preview,lossless:K.lossless,pipe:K.pipe,hold:K.hold,holdFps:12},level:"manual"};const t=Vn(e,o);return t!=="preview"?{m:Et(),level:t}:a.fullQuality?{m:{...Et(),hold:!0,holdFps:a.reprintFps||12},level:"preview·full"}:{m:{res:.5,sim:K.simUpload,preview:qn|fo,lossless:!0,pipe:1,hold:!0,holdFps:12},level:t}}const Pr=e=>[`res ${e.res}`,e.sim?"sim-upload":"",e.pipe?`PIPE${e.pipe}`:"",e.hold?`HOLD ${e.holdFps}`:"",e.lossless?"LOSSLESS":"",e.preview?`PREVIEW ${e.preview}`:""].filter(Boolean).join(" · "),La=()=>[`pdb ${K.preserveDrawingBuffer?"on":"off"}`,`mip ${K.mip?"on":"off"}`,K.bitmapUpload?"bitmap":"",K.offscreenBack?_t?"offscreen":"offscreen→DOM":"",K.bypass?"BYPASS":""].filter(Boolean).join(" · "),Pt={inks:null,params:null},Ta=typeof navigator<"u"&&(/iPad|iPhone|Android/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1||(navigator.deviceMemory??8)<=4),Ar=Ta?2048:4096,Er=2,Lr=Ta?1:1.5,Tr=(e,o=1,a=!0)=>Math.max(1,Math.min(Ar,e/o*(a?Math.max(Lr,typeof window<"u"&&window.devicePixelRatio||1):Er))/e);function Gt(e,o,a,t){const{settings:n,isDarkMode:r,isPixelArt:u}=a,c=n.technique==="xerox",i=n.technique==="stencil",h=c?Tr(e,a.renderScale,a.isLive):1,s=c?Pn(n.xerox,e*t.res*h,n.resolution):i?Rn(n.stencil,e*t.res,n.resolution):fn(n,e*t.res),f=Math.round(240*s.pxmm);c&&(s.tex=(a.renderScale??1)*f/e);const g=Math.round(f*o/e),E=t.sim?Math.min(e,f):e,R=t.sim?Math.min(o,g):o,B=Ua(r,u),I=r&&!K.darkPaperFromBase,N=I?[1,1,1]:J(B),T=c?sr(n,a.shapes,a.hiddenLayers,N,I?B:null):null;T&&a.isLive&&Oa({rows:T.rows,what:T.what,zones:T.zones});const z=T?{inks:T.paint,names:T.rows.map($=>$.id??""),opac:[],srcPaper:N}:i?{inks:[],names:[],opac:[],srcPaper:N}:ba(a.shapes,a.hiddenLayers,n,N,I?B:null,!0);a.isLive&&(Pt.inks=z);const Y=[e,o,+r,+u,t.res,+t.sim,t.preview,+t.lossless,t.pipe,+K.mip,+K.offscreenBack,+K.preserveDrawingBuffer,+K.darkPaperFromBase,n.technique,h,...T?[n.resolution,JSON.stringify(n.xerox),(T.keys??[]).join(",")]:i?[n.resolution,JSON.stringify(n.stencil)]:[n.paper,n.screen,n.screenSize,n.imperfection,n.resolution],z.inks.join(",")].join("|"),P=`${Y}|${T?cr():i?xr():0}`,D=T?{x:n.xerox,mk:T,isLive:a.isLive,motion:a.motion&&[...a.motion,...a.anim??[]],scene:a.scene}:void 0,O=i?{s:n.stencil,settings:n,shapes:a.shapes,hidden:a.hiddenLayers,srcPaper:N,darkBase:I?B:null,bg:J(B),isLive:a.isLive,motion:a.motion,scene:a.scene}:void 0;return{style:s,fw:E,fh:R,base:B,srcPaper:N,inks:z,key:P,hk:Y,xerox:D,stencil:O}}function St(e){const o=e.stencil;if(o){const n=gr(o,(o.isLive?Ve:yo).canvas,e.style,1);return o.isLive&&$a(n.layers.map(r=>({hex:r.hex,kind:r.kind}))),Pt.params={...e.style,layers:n.layers,accKey:n.accKey,maps:n.maps,srcPaper:n.srcPaper}}const a=e.xerox;if(!a)return Pt.params={...e.style,inks:e.inks.inks,names:e.inks.names,opac:e.inks.opac,srcPaper:e.srcPaper};const t=a.x.hand==="none"?null:ur((a.isLive?Ve:yo).canvas,a.mk,a.x,e.srcPaper,a.isLive,a.motion,a.scene);return Pt.params={...e.style,markers:a.mk.paint,keys:a.mk.keys,regionMap:t?.ids??null,orientMap:t?.ori??null,srcPaper:e.srcPaper}}const Vt=e=>e%9999+1,At=e=>Math.floor(performance.now()*e/1e3);function Wt(e){const o=e.settings.reprintFps;if(!o)return 0;const a=e.exportFrame;return a?Math.floor(a.index*o/a.fps):At(o)}const We=(e,o=!1)=>({lossless:e.lossless,preview:e.preview,toTexture:o});let ft=null;const Xt=new Set;function Ra(e){return ft&&ft.gl.isContextLost()&&(ft=null,Xt.clear()),ft??=ha(document.createElement("canvas"),e,{preserveDrawingBuffer:!0})}function Rr(e,o){if(!(Xt.has(e)&&ft&&!ft.gl.isContextLost())){Xt.add(e);try{Ra(o).ready(e,We(Et()))}catch(a){console.warn("[SuperRiso] export engine prewarm failed",a)}}}function Br(e,o,a,t,n){const r=performance.now(),u=t.exportFrame,c=!u||u.index>=u.count-1;let i=null;try{i=Ra(n);const h=Et(),s=Gt(o,a,t,h),f=wt(yo,e.canvas,s.fw,s.fh,s.base,t.isDarkMode);return i.setSource(f,!0),i.render({...St(s),seed:Vt(Wt(t))},We(h)),i.gl.isContextLost()?!1:(Ut(e,i.canvas,i.width,i.height,o,a,!!s.style.crisp),ut&&console.info(`[SuperRiso] export frame ${u?`${u.index+1}/${u.count}`:"single"} ${o}×${a} → sim ${i.width}×${i.height}: ${(performance.now()-r).toFixed(1)} ms · ${i.lastVariants}`),!0)}catch(h){throw ft?.destroy(),ft=null,Xt.clear(),i=null,h}finally{c&&i&&!i.gl.isContextLost()&&i.trim()}}const Mo=2e3,Ba=8e3,wo=60,ia=8,vt={...xa,simUpload:!0,auto:!1,lossless:!1},Bt=e=>new Promise(o=>setTimeout(o,e)),et=(e,o=1)=>e===null?"–":e.toFixed(o);let so=!1;function Dr(){let o=pt.engineInfo()?.gl??null,a=null;if(o||(a=document.createElement("canvas"),o=a.getContext("webgl2")),!o)return{renderer:"sin WebGL2",maxTex:"–"};const t=o.getExtension("WEBGL_debug_renderer_info"),n=String(t?o.getParameter(t.UNMASKED_RENDERER_WEBGL):o.getParameter(o.RENDERER)),r=String(o.getParameter(o.MAX_TEXTURE_SIZE));return a&&o.getExtension("WEBGL_lose_context")?.loseContext(),{renderer:n,maxTex:r}}function Fr(e,o){const a=e.s,t=a.frameP50!==null&&o!==null&&a.totalP50!==null?a.frameP50-o-a.totalP50:null,r=[[e.patch.pipe?"subida al inicio":"subida",a.uploadP50],["aplanado",a.flatP50],["mip",a.mipP50],["motor (CPU)",a.renderP50],[e.patch.pipe===2?"vuelta (al inicio, del frame anterior)":"vuelta",a.backP50]].filter(([,c])=>c!==null).sort((c,i)=>i[1]-c[1])[0],u=[];return r&&r[1]>=3&&u.push(`${r[0]} ${et(r[1])} ms`),t!==null&&t>=3&&u.push(`fuera de nuestras etapas ${et(t)} ms`),u.length?u.join(" + "):"sin espera apreciable"}async function la(e){const o=pt.profiler();if(!o||e==="timer"&&!o.timerAvailable)return null;o.setMode(e);const a=performance.now();for(;performance.now()-a<8e3;){const r=o.report().find(u=>u.name==="SCAN");if(r&&r.n>=wo)break;await Bt(100)}e==="timer"&&(await Bt(300),o.poll());const t=o.report();o.setMode("off");const n=[...t].filter(r=>r.p50!==null).sort((r,u)=>u.p50-r.p50).map(r=>r.name);return{mode:e,lines:t.map(r=>`  ${r.name.padEnd(13)} ${`${r.info.w}×${r.info.h}`.padEnd(10)} att ${r.info.att}  p50 ${et(r.p50,3).padStart(7)} ms  #${n.indexOf(r.name)+1}  (n=${r.n})`)}}function Cr(e,o,a,t,n){const r=Dr(),u=e.find(h=>h.id==="A")?.s.frameP50??null,c=pt.engineInfo(),i=[];i.push(`SUPER RISO · medición automática C2a · Diorame ${Ga} · ${new Date().toISOString()}`),i.push(`UA: ${navigator.userAgent}`),i.push(`DPR ${window.devicePixelRatio} · canvas vivo ${Q.canvasW}×${Q.canvasH} · simulación (última) ${c?`${c.width}×${c.height}`:"–"}`),i.push(`GPU: ${r.renderer} · MAX_TEXTURE_SIZE ${r.maxTex} · temporizador GPU: ${o?"sí":"no"} · OffscreenCanvas+WebGL2: ${_t?"sí":"no"}`),i.push(`Modo ${Q.isDark?"oscuro":"claro"} · preset de cámara: ${Q.preset||"–"} (velocidad ${Q.speed||"–"})`),i.push(`Mejor canalización (menor frame p50 entre B y C), usada en D–G: ${t}`);for(const h of a)i.push(`AVISO: ${h}`);i.push(`Cada fila: ${Mo/1e3} s de calentamiento descartados + ${Ba/1e3} s medidos. Etapas = CPU p50 en ms por frame.`),i.push("pipe1: resultado 1 frame tarde · pipe2: el motor tiene un frame entero de GPU, resultado 2 frames tarde."),i.push("lossless: variantes verificadas idénticas al laboratorio · preview: variantes con pérdida, solo en vivo."),i.push('"sin expl." = frame p50 − frame p50 de A − SR p50: espera que cae fuera de nuestras etapas.'),i.push(""),i.push("cfg                  fps   frame p50/p95 | SR    aplan  subida sub95  mip   motor  vuelta | sin expl. | GPU   sim         pipe/sync/held");for(const h of e){const s=h.s,f=E=>et(E,2).padStart(6),g=!h.patch.bypass&&s.frameP50!==null&&u!==null&&s.totalP50!==null?s.frameP50-u-s.totalP50:null;i.push(`${(h.id+" "+h.label).padEnd(20)}${et(s.fps).padStart(5)}  ${(et(s.frameP50)+"/"+et(s.frameP95)).padEnd(11)} |${f(s.totalP50)}${f(s.flatP50)} ${f(s.uploadP50)}${f(s.uploadP95)}${f(s.mipP50)}${f(s.renderP50)}${f(s.backP50)} |${f(g)}    |${f(s.gpuP50)}  ${h.res.padEnd(10)}  ${h.n.pipe}/${h.n.sync}/${h.n.held}  (n=${s.samples})`)}i.push(""),i.push("Dónde cae la espera:");for(const h of e)h.patch.bypass||i.push(`  ${h.id} ${h.label}: ${Fr(h,u)}`);for(const h of n)h&&(i.push(""),i.push(h.mode==="sync"?`P · perfilado por pasada a .75, pipe1, nivel completo, ${wo} frames, SINCRONIZACIÓN FORZADA (readPixels 1×1 tras cada pasada):`:`P · perfilado por pasada a .75, pipe1, nivel completo, ${wo} frames, temporizador de GPU por pasada:`),h.mode==="sync"&&i.push("  AVISO: la sincronización forzada infla el total; sirve para ORDENAR las pasadas, no para sumarlas."),i.push(...h.lines),i.push("  (LUT solo aparece si se recalcula: está cacheada mientras no cambien tintas ni papel.)"));return i.join(`
`)}async function _r(){if(so)return;const e=[],o=performance.now()-Q.lastCallAt;if(Q.lastCallAt===0||o>1e3?e.push("no se está en CINEMA con FX activos (Super Riso no se llama): los números no son representativos"):Q.speed>0||e.push("la cámara no se mueve (velocidad 0): el frame cambia poco"),e.length&&!window.confirm(`${e[0]}.

¿Medir igualmente?`))return;so=!0,ra(!0);const a={...K},t=[],n=[];let r=!1,u="–",c=0;const i=async h=>{no(`Midiendo ${h.id} (${++c}/${ia})…`),Zt(h.patch),await Bt(Mo),wa();const s={pipe:Q.pipeFrames,sync:Q.pipeSyncFrames,held:Q.heldFrames};await Bt(Ba);const f=Ro(1/0);f.gpuP50!==null&&(r=!0);const g={pipe:Q.pipeFrames-s.pipe,sync:Q.pipeSyncFrames-s.sync,held:Q.heldFrames-s.held},E=pt.engineInfo(),R={id:h.id,label:h.label,res:h.patch.bypass||!E?"–":`${E.width}×${E.height}`,s:f,patch:h.patch,n:g};return t.push(R),R};try{await i({id:"A",label:"bypass",patch:{...xa,bypass:!0,auto:!1}});const h=await i({id:"B",label:".75 pipe1",patch:{...vt,resScale:.75,pipe:1}}),s=await i({id:"C",label:".75 pipe2",patch:{...vt,resScale:.75,pipe:2}}),f=(s.s.frameP50??1e9)<(h.s.frameP50??1e9)?2:1;u=`pipe${f} (${f===2?"C":"B"}: frame p50 ${et(f===2?s.s.frameP50:h.s.frameP50)} ms frente a ${et(f===2?h.s.frameP50:s.s.frameP50)})`,await i({id:"D",label:`.75 pipe${f} lossless`,patch:{...vt,resScale:.75,pipe:f,lossless:!0}}),await i({id:"E",label:`.75 pipe${f} preview`,patch:{...vt,resScale:.75,pipe:f,lossless:!0,preview:15}}),await i({id:"F",label:`1.0 pipe${f} preview`,patch:{...vt,resScale:1,pipe:f,lossless:!0,preview:15}}),await i({id:"G",label:`.75 pipe${f} hold`,patch:{...vt,resScale:.75,pipe:f,hold:!0}}),no(`Midiendo P (${++c}/${ia})… perfilado por pasada`),Zt({...vt,resScale:.75,pipe:1}),await Bt(Mo),n.push(await la("sync")),n.push(await la("timer"))}finally{Zt(a),no(""),ra(!1),so=!1}kr(Cr(t,r,e,u,n))}const qr=["greennoise1024","ink_black","ink_red","ink_lut"],Nr=e=>new Promise((o,a)=>{const t=new Image;t.onload=()=>o(t),t.onerror=()=>a(new Error(`texture ${e} failed to load`)),t.src=`/textures/superRiso/${e}.png`}),Ir=()=>Promise.all(qr.map(Nr)).then(([e,o,a,t])=>({green:e,exBlack:o,exRed:a,exLut:t}));let Ct=null,Kt=!1,So=!1,me=null,Be=Aa(K.offscreenBack),ca=K.preserveDrawingBuffer,io=0;const _o=(e,o)=>{Kt||(Kt=!0,console.warn(`[SuperRiso] disabled for this session: ${e}`,o??""))};Ir().then(e=>{Ct=e}).catch(e=>_o("textures",e));const Da=e=>{e.addEventListener("webglcontextlost",o=>{o.preventDefault(),e===Be&&(So=!0,me=null,console.warn("[SuperRiso] WebGL context lost — frames go out without Super Riso"))}),e.addEventListener("webglcontextrestored",()=>{e===Be&&(So=!1,console.warn("[SuperRiso] WebGL context restored — engine will be recreated"))})};Da(Be);const Fa=()=>{const e=Be;me=null,Sr(),Me=null,ct=null,ue=null,ge=null,Ze=null,_e=null,ko(),Be=Aa(K.offscreenBack),Da(Be),e.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext()};pt.recreateEngine=Fa;pt.engineInfo=()=>me?{gl:me.gl,width:me.width,height:me.height}:null;pt.profiler=()=>me?me.profiler:null;ut&&(Mr(()=>{_r()}),Pa(`SUPER RISO · ${La()}`),window.__superRiso={KNOBS:K,snapshot:Ro,reset:wa,live:Q,qualityReport:Hn,isSuperRisoPreviewDevice:Wa,get lastChange(){return To},get inks(){return Pt.inks},get params(){return Pt.params},get engine(){return me},get disabled(){return Kt},get glCanvas(){return Be},get flat(){return Ve.canvas}});function Ht(){return me&&(ca!==K.preserveDrawingBuffer||Bo(Be)!==(K.offscreenBack&&_t))&&Fa(),me||(me=ha(Be,Ct,{preserveDrawingBuffer:K.preserveDrawingBuffer}),ca=K.preserveDrawingBuffer),me}let Ie=0,Me=null,ct=null,ue=null,ge=null;const fe={begin:0,upload:0,mip:0,render:0,backBegin:0};let Ze=null,_e=null;const Ca=()=>Kt||So||!Ct||K.bypass;function Or(e,o,a){if(!a.isLive||(Ie++,ct=null,fe.begin=0,fe.upload=0,fe.mip=0,fe.render=0,fe.backBegin=0,Ca()))return;const{m:t}=Ea(e,o,a.settings);if(!t.pipe||ge||!me?.ready(a.settings.technique))return;const n=performance.now();try{const r=Gt(e,o,a,t);if(t.pipe===2){jr(r,t,Wt(a),n);return}if(!Me||Me.key!==r.key||Me.frame!==Ie-1){Me=null;return}const u=At(t.holdFps);if(t.hold&&ue&&ue.key===r.hk&&ue.tick===u&&Ot())return;const c=Ht();c.setSource(Ve.canvas,K.mip);const i=performance.now(),h=Wt(a),s=Me.at;c.render({...Me.params,seed:Vt(h)},We(t));const f=performance.now();if(Me=null,c.gl.isContextLost())return;ct={key:r.key,frame:Ie,ew:c.width,eh:c.height,crisp:!!r.style.crisp,tick:u,at:s,seed:h},fe.upload=c.lastUploadMs,fe.mip=c.lastMipMs,fe.render=f-i,fe.begin=f-n}catch(r){me=null,_o("exception in beginSuperRisoFrame",r)}}function jr(e,o,a,t){const n=At(o.holdFps);if(Ze&&Ze.frame===Ie-1&&Ze.key===e.key&&me){const i=performance.now();me.present(),Co(Be,Ze.ew,Ze.eh),fe.backBegin=performance.now()-i,_e={...Ze,frame:Ie}}if(Ze=null,!Me||Me.key!==e.key||Me.frame!==Ie-1){Me=null,fe.begin=performance.now()-t;return}if(o.hold&&_e&&_e.key===e.key&&_e.tick===n){fe.begin=performance.now()-t;return}const r=Ht();r.setSource(Ve.canvas,K.mip);const u=performance.now();r.render({...Me.params,seed:Vt(a)},We(o,!0));const c=performance.now();Me=null,!r.gl.isContextLost()&&(Ze={key:e.key,frame:Ie,tick:n,ew:r.width,eh:r.height,crisp:!!e.style.crisp},fe.upload=r.lastUploadMs,fe.mip=r.lastMipMs,fe.render=c-u,fe.begin=c-t)}function lo(e,o,a,t,n,r){if(t.hold){const u=Co(Be,n.ew,n.eh);ue={key:r,tick:n.tick,ew:n.ew,eh:n.eh,crisp:n.crisp,at:n.at,seed:n.seed},xt(e,u,n.ew,n.eh,o,a,n.crisp)}else Ut(e,Be,n.ew,n.eh,o,a,n.crisp)}function Rt(e,o,a,t,n,r=!1){const u=Ht(),c=performance.now(),i=K.bitmapUpload?wr(o,e.fw,e.fh):null,h=performance.now()-c;i?(u.setSource(i.bmp,K.mip),i.bmp.close(),Q.bitmapLagFrames=i.lag):u.setSource(o,K.mip);const s=performance.now();return u.render({...a,seed:Vt(t)},n),r&&u.profiler.timerAvailable?Jo(Q.canvasW,Q.canvasH,u.gpuMs===null?null:u.gpuMs+performance.now()-c,"GPU"):r&&(u.finish(),Jo(Q.canvasW,Q.canvasH,performance.now()-c,"readback")),fe.upload+=u.lastUploadMs+h,fe.mip+=u.lastMipMs,fe.render+=performance.now()-s,u}function $r(e,o,a,t){const n=performance.now(),{isDarkMode:r,isLive:u,info:c}=t;if(u&&(ut&&io>0&&Qe("interval",n-io),io=n,Q.lastCallAt=n,Q.isDark=r,Q.canvasW=o,Q.canvasH=a,Q.preset=c.preset,Q.speed=c.speed,Q.offscreenFallback=K.offscreenBack&&!_t),Ca())return!1;try{if(!u)return Br(e,o,a,t,Ct);const{m:i,level:h}=Ea(o,a,t.settings);if(!Xa(Ht(),t.settings,We(i),We(Et())))return Me=null,!1;Rr(t.settings.technique,Ct);const s=Wt(t),f=Gt(o,a,t,i);Q.level=h,ue&&(ue.key!==f.hk||!i.hold)&&(ue=null,ge||ko());const g=Yn(t.motion,t.playing?null:t.scene,n);let E=n,R=n;const B=(P,D=i)=>{if(Q.lastPath=P,!ut)return!0;const O=performance.now();return Qe("flat",E-n),Qe("upload",fe.upload),Qe("mip",fe.mip),Qe("render",fe.render),Qe("back",fe.backBegin+(O-R)),Qe("total",fe.begin+(O-n)),me&&me.gpuMs!==null&&Qe("gpu",me.gpuMs),Pa(`SUPER RISO · ${h} · ${o}×${a} → sim ${me?`${me.width}×${me.height}`:"–"} · src ${f.fw}×${f.fh} · ${Pr(D)} · ${La()} · ${P}`),!0};if(h==="detect"){const P=wt(Ve,e.canvas,f.fw,f.fh,f.base,r);E=performance.now();const D=Rt(f,P,St(f),s,We(i),!0);return D.gl.isContextLost()?!1:(R=performance.now(),Ut(e,Be,D.width,D.height,o,a,!!f.style.crisp),B("detect"))}if(h==="preview"&&g>=Xn){const P=Et(),D=Gt(o,a,t,P);Me=null,ct=null,ue=null;const O=Ot(),$=Qn(t.anim,t.scene,!!t.playing);if(ge&&ge.key===D.key&&ge.tick===s&&O&&(ge.anim===$||n-ge.at<Kn))return R=performance.now(),xt(e,O,ge.ew,ge.eh,o,a,ge.crisp),Q.heldFrames++,B("refined",P);const re=wt(Ve,e.canvas,D.fw,D.fh,D.base,r);E=performance.now();const w=Rt(D,re,St(D),s,We(P));if(w.gl.isContextLost())return!1;R=performance.now();const q=!!ge&&ge.key===D.key&&ge.tick===s&&ge.anim!==$;ut&&q?Q.animRefines++:ut&&console.info(`[SuperRiso] refine (last change: ${To})`);const X=Co(Be,w.width,w.height);return ge={key:D.key,tick:s,ew:w.width,eh:w.height,crisp:!!D.style.crisp,anim:$,at:n},xt(e,X,w.width,w.height,o,a,ge.crisp),B("refine",P)}ge&&(ge=null,ko());const I=()=>i.hold&&ue&&ue.key===f.hk?Ot():null;if(i.pipe===2){const P=wt(Ve,e.canvas,f.fw,f.fh,f.base,r);E=performance.now();const D=St(f);Me={key:f.key,frame:Ie,params:D,at:E},R=performance.now();const O=Ot();if(_e&&_e.key===f.key&&O&&(_e.frame===Ie||i.hold))return xt(e,O,_e.ew,_e.eh,o,a,_e.crisp),_e.frame===Ie?Q.pipeFrames++:Q.heldFrames++,B(_e.frame===Ie?"pipe2":"held");_e=null;const $=Rt(f,P,D,s,We(i));return $.gl.isContextLost()?!1:(R=performance.now(),Ut(e,Be,$.width,$.height,o,a,!!f.style.crisp),Q.pipeSyncFrames++,B("sync"))}if(i.pipe){const P=!!ct&&ct.key===f.key&&ct.frame===Ie,D=I(),O=i.hold&&(P||!!D&&!!ue&&(ue.tick===At(i.holdFps)||ue.at>=n-g&&ue.seed===s)),$=O?null:wt(Ve,e.canvas,f.fw,f.fh,f.base,r);E=performance.now();const re=O?null:St(f);if(Me=re?{key:f.key,frame:Ie,params:re,at:E}:null,R=performance.now(),P)return lo(e,o,a,i,ct,f.hk),Q.pipeFrames++,B("pipe");if(D&&ue)return xt(e,D,ue.ew,ue.eh,o,a,ue.crisp),Q.heldFrames++,B("held");const w=Rt(f,$,re,s,We(i));return w.gl.isContextLost()?!1:(R=performance.now(),lo(e,o,a,i,{key:f.key,tick:At(i.holdFps),ew:w.width,eh:w.height,crisp:!!f.style.crisp,at:E,seed:s},f.hk),Q.pipeSyncFrames++,B("sync"))}const N=At(i.holdFps),T=I();if(T&&ue&&ue.tick===N)return xt(e,T,ue.ew,ue.eh,o,a,ue.crisp),Q.heldFrames++,B("held");const z=wt(Ve,e.canvas,f.fw,f.fh,f.base,r);E=performance.now();const Y=Rt(f,z,St(f),s,We(i));return Y.gl.isContextLost()?!1:(R=performance.now(),lo(e,o,a,i,{key:f.key,tick:N,ew:Y.width,eh:Y.height,crisp:!!f.style.crisp,at:E,seed:s},f.hk),B("sync"))}catch(i){return me=null,_o("exception in applySuperRiso",i),!1}}export{$r as applySuperRiso,Or as beginSuperRisoFrame};
