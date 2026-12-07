import{X as Za,x as Ja,m as ct,S as en,n as tn,o as xo,B as on,q as an,t as oo,u as Ko,v as nn,w as Ho,y as rn,z as sn,A as ln,C as _t,E as Nt,F as Fo,G as Ma,H as cn,I as un,J as fn,K as mn,L as bo,M as pn,N as dn,O as hn}from"./index-CwLbdl36.js";const vn=17.2,Vo=`#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`,Ke=`#version 300 es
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
`,Co=`
uniform sampler2D uExB, uExR, uExLut; uniform vec2 uExBSize, uExRSize; uniform float uExPxMm;
vec2 hash2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
float exS(sampler2D T, vec2 sz, float row, vec2 mm, float seed){
  vec2 uv=mm*uExPxMm/sz; vec2 g=uv*3.4641016;
  vec2 sk=vec2(g.x, -.57735027*g.x+1.15470054*g.y); vec2 b=floor(sk), f=fract(sk); float z=1.-f.x-f.y;
  vec2 v1,v2,v3; vec3 w;
  if(z>0.){ w=vec3(z,f.y,f.x); v1=b; v2=b+vec2(0,1); v3=b+vec2(1,0); } else { w=vec3(-z,1.-f.y,1.-f.x); v1=b+vec2(1); v2=b+vec2(1,0); v3=b+vec2(0,1); }
  w=pow(w,vec3(5.)); w/=(w.x+w.y+w.z);
  float t1=textureLod(T,uv+hash2(v1+seed),0.).r, t2=textureLod(T,uv+hash2(v2+seed),0.).r, t3=textureLod(T,uv+hash2(v3+seed),0.).r;
  float G=(dot(w,vec3(t1,t2,t3))-.5)*inversesqrt(dot(w,w))+.5;
  return texture(uExLut, vec2(clamp(G,0.,1.)*(255./256.)+.5/256., row)).r*2.;
}
float exThick(vec2 mm, float seed){ return exS(uExB, uExBSize, .25, mm, seed); }
float exThickR(vec2 mm, float seed){ return exS(uExR, uExRSize, .75, mm, seed); }
float exT(vec2 mm, float seed, float sel){ return sel<.5 ? exThick(mm,seed) : exThickR(mm,seed); }   // negro: tinta oscura; rojo: tintas claras
`,_o=`
vec3 oklabL(vec3 c){
  float l=.4122214708*c.r+.5363325363*c.g+.0514459929*c.b, m=.2119034982*c.r+.6806995451*c.g+.1073969566*c.b, s=.0883024619*c.r+.2817188376*c.g+.6299787005*c.b;
  l=pow(max(l,1e-7),1./3.); m=pow(max(m,1e-7),1./3.); s=pow(max(s,1e-7),1./3.);
  return vec3(.2104542553*l+.7936177850*m-.0040720468*s, 1.9779984951*l-2.4285922050*m+.4505937099*s, .0259040371*l+.7827717662*m-.8086757660*s); }`,Je=`layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
void put(inout vec4 A, inout vec4 B, int i, float v){ if(i<4) A[i]=v; else B[i-4]=v; }`,et=Ke+`uniform vec2 uOff; uniform vec2 uImg;
vec2 gpx(){ return gl_FragCoord.xy+uOff; }
`,gn=Ke+Je+`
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
  oA=A; oB=B; }`,xn=Ke+`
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
}`,bn=Ke+Je+`
uniform sampler2D uPrep, uSetA, uSetB; uniform int uN; uniform float uMinDot;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; vec3 c=clamp(texture(uPrep,uv).rgb,0.,1.)*32.;
  float z0=min(floor(c.b),31.), fz=c.b-z0;
  vec2 q0=vec2(z0*33.+c.r+.5, c.g+.5)/vec2(1089.,33.), q1=vec2((z0+1.)*33.+c.r+.5, c.g+.5)/vec2(1089.,33.);
  vec4 A=mix(texture(uSetA,q0),texture(uSetA,q1),fz), B=mix(texture(uSetB,q0),texture(uSetB,q1),fz);
  // tonos muy bajos: la trama no sujeta el punto y se pierden, pero sin escalón
  A*=smoothstep(vec4(uMinDot*.25),vec4(uMinDot*1.25),A); B*=smoothstep(vec4(uMinDot*.25),vec4(uMinDot*1.25),B);
  oA=A; oB=B;
}`,yn=Ke+Je+`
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
  oA=A; oB=B; }`,kn=Ke+Je+`
uniform sampler2D uSA, uSB; uniform int uN; uniform vec2 uCtr; uniform mat2 uM[8]; uniform vec2 uT[8];
void main(){
  vec2 mm=gl_FragCoord.xy/uPxMm; vec4 A=vec4(0), B=vec4(0);
  for(int i=0;i<8;i++){ if(i<uN){
    vec2 q=uM[i]*(mm-uCtr)+uCtr+uT[i]; vec2 uv=q*uPxMm/uRes; float v=0.;
    if(all(greaterThanEqual(uv,vec2(0))) && all(lessThanEqual(uv,vec2(1)))) v=pick(texture(uSA,uv),texture(uSB,uv),i);
    put(A,B,i,v); } }
  oA=A; oB=B;
}`,Mn=Ke+Je+`
uniform sampler2D uTexA, uTexB; uniform vec2 uDir; uniform float uSig;
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec4 a=vec4(0), b=vec4(0); float w=0.;
  for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)/18.); vec2 o2=uDir*float(i)*uSig/3./uRes; a+=texture(uTexA,uv+o2)*k; b+=texture(uTexB,uv+o2)*k; w+=k; }
  oA=a/w; oB=b/w; }`,qo=Ke+Co+Je+`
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
  float aa=.01;
  return smoothstep(1.-x-aa, 1.-x+aa, spot); }
void main(){
  vec2 mm=gl_FragCoord.xy/uPxMm; vec2 uv=gl_FragCoord.xy/uRes;
  vec4 sA=texture(uSepA,uv), sB=texture(uSepB,uv), qA=texture(uSolA,uv), qB=texture(uSolB,uv), lA=texture(uLocA,uv), lB=texture(uLocB,uv);
  vec4 A=vec4(0), B=vec4(0);
  float ang[8]=float[8](.2618,1.309,0.,.7854,.5236,1.0472,.1309,1.1781);
  float sumD=0.; for(int j=0;j<8;j++){ if(j<uN) sumD+=pick(sA,sB,j); }
  for(int i=0;i<8;i++){ if(i<uN){
    float d=pick(sA,sB,i);
    // trapping: donde otra tinta ocupa el sitio y esta plancha está a menos de ~0,2 mm, la tinta se solapa (como un trap real)
    if(d<.05 && sumD-d>.5) d=max(d, uTrap*smoothstep(.04,.3,pick(lA,lB,i)));
    if(d>0.){
    float tone=1.-smoothstep(.06,.18,abs(d-pick(lA,lB,i)));     // zona suave (degradado o tinte) vs. borde/línea
    bool grad= tone>.5 && slope(uLocA,uLocB,uv,i,uPxMm)>.02;
    d=mix(d,1.,smoothstep(clamp(uSolidLv,.93,.985),.99,d)*(grad?.3:1.));   // casi lleno → se cierra hacia sólido de forma continua (sin escalón). L-4: el umbral vive entre .93 y .985 (por debajo no cambiaba nada; en .99 o más la rampa se invertía)
    if(d>=.995){ put(A,B,i,1.); } else {
    float s=uSeed*7.31+float(i)*19.17;
    float t=exT(mm,s,uExSel[i]);
    float x=d*(1.+uTexAmp*(t-1.))*(1.+uMottle*.05*(vnoise(mm/28.+s)-.5)*2.);
    x+=uStreak*.05*(vnoise(vec2(mm.x/.35, mm.y/30.)+s*2.3)-.5)*2.;
    float g= uMode==0 ? fmDots(mm,x,s) : amDots(mm,x,s,ang[i]);
    // codifico en un solo valor: zona de línea → d (se umbraliza en SPREAD); zona de tono → puntos ya dibujados
    put(A,B,i, mix(d, g, tone)); } } } }
  oA=A; oB=B;
}`,wa=Ke+Co+Je+`
uniform sampler2D uScrA, uScrB, uSepA, uSepB, uLocA, uLocB; uniform int uN; uniform float uBleedPx, uGain, uEdge, uSolidLv; uniform float uExSel[8];
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec2 mm=gl_FragCoord.xy/uPxMm;
  vec4 a=vec4(0), b=vec4(0); float w=0.; float r=max(uBleedPx,.35);
  for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ float k=exp(-float(i*i+j*j)/2.); vec2 o2=vec2(i,j)*r*.5/uRes; a+=texture(uScrA,uv+o2)*k; b+=texture(uScrB,uv+o2)*k; w+=k; }
  a/=w; b/=w;
  vec4 sA=texture(uSepA,uv), sB=texture(uSepB,uv), lA=texture(uLocA,uv), lB=texture(uLocB,uv);
  vec4 A=vec4(0), B=vec4(0);
  for(int i=0;i<8;i++){ if(i<uN){
    float s=uSeed*7.31+float(i)*19.17;
    float v=pick(a,b,i); float d=pick(sA,sB,i);
    float tone=1.-smoothstep(.06,.18,abs(d-pick(lA,lB,i))); bool grad= tone>.5 && slope(uLocA,uLocB,uv,i,uPxMm)>.02;
    if(d>=.995) tone=0.;
    float t=exT(mm,s,uExSel[i])-1., t2=exThickR(mm*2.3+17.,s*1.7)-1.;
    float aa=clamp(.5/(2.*r+1.),.06,.3);
    float edge=smoothstep(uGain-aa, uGain+aa, v + uEdge*(2.2*t+1.6*t2));
    put(A,B,i, mix(edge, v, tone)); } }
  oA=A; oB=B; }`,wn=Ke+Co+`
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
  for(int i=0;i<8;i++){ if(i<uN){
    float k=pick(cA,cB,i); if(k>0.){
    float s=uSeed*7.31+float(i)*19.17;
    float t=exT(mm,s,uExSel[i]);
    float th=1.+uTexAmp*(t-1.);
    th-=uVoids*.9*smoothstep(.93,.8,t);                         // los huecos reales se abren
    th*=1.+uMottle*.05*(vnoise(mm/28.+s)-.5)*2.;
    th*=1.-uStarve*.12*smoothstep(.7,1.,pick(texture(uSolA,uv),texture(uSolB,uv),i));   // sólidos grandes: el tambor se queda corto de tinta
    k*=1.-uVoids*.5*smoothstep(.6,.9,fib*uFibers);              // fibras que rechazan tinta
    vec3 T=pow(max(uInk[i],vec3(1e-3)), vec3(max(th,0.)));
    c=mix(c, mix(c*T, uPaper*T, uOp[i]), k); } } }
  o=vec4(l2s(min(c,vec3(1.))),1.); }`,Sa=Ke+`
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
  o=vec4(clamp(s,0.,1.),1.); }`,it=8,Sn={Black:.32,Cornflower:.35,"Light Gray":.4,Gray:.35,Granite:.35,"Metallic Gold":.4,Charcoal:.25,Midnight:.2},Pn={"#000000":"#25222a"},An=[["Black","#000000"],["Midnight","#435060"],["Mist","#d5e4c0"],["White","#ffffff"],["Hunter Green","#407060"],["Teal","#00838a"],["Green","#00a95c"],["Kelly Green","#67b346"],["Light Lime","#e3ed55"],["RisoFederal Blue","#3d5588"],["Medium Blue","#3255a4"],["Blue","#0078bf"],["Cornflower","#62a8e5"],["Aqua","#5ec8e5"],["Burgundy","#914e72"],["Violet","#9d7ad2"],["Brick","#a75154"],["Bright Red","#f15060"],["Fluorescent Pink","#ff48b0"],["Light Mauve","#e6b5c9"],["Flat Gold","#bb8b41"],["Orange","#ff6c2f"],["Yellow","#ffe800"],["Sunflower","#ffb511"]],En=[["Fluorescent Pink","#ff48b0"],["Yellow","#ffe800"],["Medium Blue","#3255a4"],["Black","#000000"]],te=e=>(e=e.replace("#",""),[0,2,4].map(o=>parseInt(e.substr(o,2),16)/255)),Ln=e=>e<=.04045?e/12.92:Math.pow((e+.055)/1.055,2.4),_e=e=>e.map(Ln);function oe(e){const[o,a,t]=_e(e),n=Math.cbrt(.4122214708*o+.5363325363*a+.0514459929*t),r=Math.cbrt(.2119034982*o+.6806995451*a+.1073969566*t),m=Math.cbrt(.0883024619*o+.2817188376*a+.6299787005*t);return[.2104542553*n+.793617785*r-.0040720468*m,1.9779984951*n-2.428592205*r+.4505937099*m,.0259040371*n+.7827717662*r-.808675766*m]}const jt=(e,o)=>Math.hypot(e[0]-o[0],2*(e[1]-o[1]),2*(e[2]-o[2])),Ht=e=>Pn[e.toLowerCase()]||e,Tn=(e,o)=>Sn[e]??(oe(te(o))[0]<.3?.3:.15);function vt(e){let o=e>>>0||1;return()=>(o^=o<<13,o>>>=0,o^=o>>17,o^=o<<5,o>>>=0,o/4294967296)}function Rn(e,o,a){let t=null,n=1e9;const r=oe(o);for(const[m,i]of e){if(a.has(m))continue;const c=jt(oe(te(i)),r);c<n&&(n=c,t=[m,i])}return t}const Bn={inks:["#000000"],names:["Black"],opac:[.32],printW:240,pxmm:11.8,srcPaper:[1,1,1],smooth:.25,inkCost:.03,pair:.01,trap:1,minDot:.06,solidLv:.8,fill:1,single:.035,misreg:.3,rot:.04,scl:.6,screen:0,grain:.16,inkLoad:.6,lpi:85,gain:.5,bleed:.045,edge:.5,texAmp:.85,mottle:.5,streak:0,voids:.15,starve:.15,paperTex:.2,fibers:.25,incl:.15,paper:"#f3efe6",scanBlur:.7,scanNoise:.35,normWhite:1,seed:1},Yo={white:{paper:"#f8f7f3",fibers:.15,incl:0,paperTex:.15},natural:{paper:"#f3efe6",fibers:.25,incl:.12,paperTex:.2},recycled:{paper:"#ebe5d6",fibers:.5,incl:.6,paperTex:.35},cream:{paper:"#f4e9d0",fibers:.3,incl:.15,paperTex:.22}},Dn={inkSet:"own",maxInks:6,paper:"natural",screen:"grain",screenSize:.5,imperfection:.4,resolution:.7,reprintFps:0},De=(e,o,a)=>e+(o-e)*a;function No(e,o){return{printW:240,pxmm:o*De(.4,1,e)/240,crisp:e<.5,scanBlur:De(1,.65,e),scanNoise:De(.6,.35,e)}}function Fn(e,o){const a=Object.assign({},Dn,e),t=a.imperfection,n=a.resolution,r=a.screenSize;return Object.assign({...No(n,o),screen:a.screen==="dots"?1:0,grain:De(.09,.3,r),lpi:Math.round(De(120,45,r)),misreg:.04+.6*Math.pow(t,1.6),rot:De(.01,.1,t),scl:De(.2,1.2,t),edge:De(.2,.65,t),voids:De(.05,.4,t),texAmp:De(.5,1.05,t),starve:De(.05,.4,t),mottle:De(.3,1.2,t),bleed:De(.04,.07,t),inkLoad:De(.75,.5,t)},Yo[a.paper]||Yo.natural)}function Cn(e){const o=e.getExtension("EXT_disjoint_timer_query_webgl2");let a="off";const t=new Map,n=new Map,r=[],m=[];let i=0;const c=new Uint8Array(4),d=(s,f)=>{let y=t.get(s);y||(y=[],t.set(s,y)),y.push(f)};return{get mode(){return a},timerAvailable:!!o,setMode(s){a=s==="timer"&&!o?"off":s,t.clear(),n.clear(),r.length=0},frameStart(){a==="sync"&&(e.readPixels(0,0,1,1,e.RGBA,e.UNSIGNED_BYTE,c),i=performance.now()),a==="timer"&&this.poll()},before(s,f){if(n.has(s)||(n.set(s,f),r.push(s)),a!=="timer"||!o)return null;const y=e.createQuery();return e.beginQuery(o.TIME_ELAPSED_EXT,y),y},after(s,f){if(a==="sync"){e.readPixels(0,0,1,1,e.RGBA,e.UNSIGNED_BYTE,c);const y=performance.now();d(s,y-i),i=y}else f&&o&&(e.endQuery(o.TIME_ELAPSED_EXT),m.push({name:s,q:f}))},poll(){if(o)for(;m.length&&e.getQueryParameter(m[0].q,e.QUERY_RESULT_AVAILABLE);){const{name:s,q:f}=m.shift();e.getParameter(o.GPU_DISJOINT_EXT)||d(s,e.getQueryParameter(f,e.QUERY_RESULT)/1e6),e.deleteQuery(f)}},report(){return r.map(s=>{const f=[...t.get(s)??[]].sort((y,P)=>y-P);return{name:s,p50:f.length?f[Math.floor(f.length/2)]:null,n:f.length,info:n.get(s)}})}}}const _n=`onmessage = e => {
	const { vs, list } = e.data; let gl = null;
	try { gl = new OffscreenCanvas(1, 1).getContext('webgl2'); } catch (_) {}
	if (!gl) { postMessage(0); return; }
	const left = new Set(list.map(fs => { const p = gl.createProgram();
		for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
		gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); return p; }));
	const par = gl.getExtension('KHR_parallel_shader_compile');
	const ask = () => {
		for (const p of left) if (!par || gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR)) { gl.getProgramParameter(p, gl.LINK_STATUS); left.delete(p); }
		if (left.size) { setTimeout(ask, 50); return; }
		const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
		postMessage(1);
	};
	ask();
};`,ao=new Map;let Xt=typeof Worker<"u"&&typeof OffscreenCanvas<"u";const Qo=()=>Xt;function qn(e,o){if(!Xt)return Promise.resolve();const a=o.filter(t=>!ao.has(t));if(a.length){const t=new Promise(n=>{try{const r=URL.createObjectURL(new Blob([_n],{type:"text/javascript"})),m=new Worker(r),i=c=>{c||(Xt=!1),m.terminate(),URL.revokeObjectURL(r),n()};m.onmessage=c=>i(c.data===1),m.onerror=()=>i(!1),m.postMessage({vs:e,list:a})}catch{Xt=!1,n()}});a.forEach(n=>ao.set(n,t))}return Promise.all(o.map(t=>ao.get(t))).then(()=>{})}const Pa=`
out vec4 o;
uniform sampler2D uMA, uMB, uFA, uFB, uOri; uniform vec2 uSheetMm; uniform vec3 uMk[6]; uniform int uNk, uOriRows; uniform vec2 uCOff[6];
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
  o=vec4(T,1.); }`,Nn=et+"const int uMed=1;"+Pa,jn=et+"const int uMed=2;"+Pa,zn=et+`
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
  o=vec4(d,0.,0.,1.); }`,In=et+`
out vec4 o;
uniform sampler2D uD, uGreen; uniform float uThr, uGrain, uDust, uFog, uStreak, uGen, uTDry, uTone, uBody, uFine;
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
  // v23.40 — modo GRANO (uTone > 0: solo en la 1.ª generación de ese modo; en Línea y Trama y en las demás generaciones vale 0 y manda
  // el texto de arriba, intacto). Los grises salen de la DENSIDAD del grano, sin trama: d llega de XLUM como tono continuo (rampa ancha,
  // uSoft ≈ 1, en vez del umbral blanco/negro) y el grano de tóner de siempre (grainF: racimos + fino + moteado, a la escala de uGrain,
  // o sea, de «Tamaño de trama») hace de mapa de umbral con uTone veces su amplitud, hasta cubrir la gama entera. Curva de contraste de
  // copiadora: una S suave sobre el tono (40 % de smoothstep) más la campana del propio grano: las sombras cierran en masa negra con algún poro, los
  // medios tonos son nube de motas y el blanco no queda limpio, se rompe en grano suelto. El ancho del umbral, con el mismo criterio de
  // arriba (un píxel de lo que umbraliza). Sin derivadas, sin texturas con mipmaps y sin bucles.
  // «Más cuerpo» (uBody, ajuste de Moisés tras la primera lámina): los medios tonos y las pieles claras se quedaban sin tóner. uBody mezcla el
  // tono con su versión levantada x·(2−x) (una copiadora carga los medios: el blanco y el negro casi no se mueven, el gris medio sube).
  if(uTone>0.){ float tn=mix(d, d*d*(3.-2.*d), .4); tn=mix(tn, tn*(2.-tn), uBody);
    // «Trama más fina» (uFine, segundo ajuste de Moisés): con el deslizador en su tramo bajo, el racimo del grano (varios píxeles pegados, por
    // fino que sea) cede el sitio a una mota suelta, del tamaño de uGrain y nunca menor que un píxel: sal y pimienta. Misma amplitud total
    // (la curva de tono no se mueve). Value noise girado, sin rejilla fija, sin derivadas y sin bucles.
    float gr=F-d, sl=length(gN)*.5;
    if(uFine>0.){ float nf=(vnoise(mat2(.6,.8,-.8,.6)*mm/max(uGrain,pm)+g*7.3)-.5)*1.7; gr=mix(gr, nf*.13+gr*.3, uFine); sl*=1.-.7*uFine; }
    float wG=max(.06, length(gD)*1.4+sl*uTone);
    on=smoothstep(uThr-wG,uThr+wG, tn+gr*uTone); }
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
  o=vec4(on,0.,0.,1.); }`,On=et+_o+Je+`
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
  oA=A; oB=B; }`,$n=et+_o+Je+`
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
  oA=A; oB=B; }`,Un=et+`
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
  o=vec4(max(d,dirt),0.,0.,1.); }`,Gn=et+`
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
  o=vec4(l2s(min(c,vec3(1.))),1.); }`,Xn={tech:"xerox",printW:240,pxmm:11.8,seed:1,tex:0,smooth:.12,dark:.5,soft:.05,motion:0,photo:0,lpi:40,photoAng:45,lid:0,gens:2,genSpread:.05,thr:.44,grain:.06,tone:0,body:0,gfine:0,dust:.4,fog:.4,streak:.3,hollow:.35,band:.3,hand:0,markers:[],keys:null,colorSmooth:.6,sloppy:.5,offset:.8,wobble:.5,cover:1,stroke:5,strokeAng:35,overlap:.34,strength:1,paper:"#f6f6f2",paperTex:.12,fibers:.1,scanBlur:.6,scanNoise:.3,srcPaper:[1,1,1],tonerK:.75,tonerDry:0,fast:.35,hairs:.4,scratch:.3,prints:.15,smear:.2,slop:.5,dry:.5,wobMm:.6,gran:.6,dryB:.3,bloom:.5,regionMap:null,orientMap:null},Te=(e,o,a)=>e+(o-e)*a,Wn=4.5,Kn=1,Hn=.5,Aa=.035,Vn=.14,Tt=.3,Zo=.015,Ea=e=>Te(Aa,Vn,e),Yn=e=>e<Tt?Zo+(Aa-Zo)*(e/Tt):Ea((e-Tt)/(1-Tt)),Qn=e=>e<Tt?1-e/Tt:0,Zn=.2,Jn=.75,er=e=>e<=ct?.06:.06+(Zn-.06)*((e-ct)/(1-ct)),tr=(e,o)=>e===ct?o:e<ct?o*(e/ct):o+(Math.max(Jn,o)-o)*((e-ct)/(1-ct));function or(e){const o=e.dirt,a=e.sloppy,t=e.mode==="grain",n=i=>o>=.1?i(o):i(.1)*(o/.1),r=(i,c)=>a>=.1?c(a):Te(i,c(.1),a/.1),m=e.paper==="custom"?{paper:e.paperHex,fibers:.15,paperTex:.12}:Za[e.paper];return{dark:e.dark,tonerK:e.toner,tonerDry:e.hand!=="none"?1:0,soft:t?Kn:.05,tone:t?Wn:0,body:t?Hn:0,hairs:n(i=>Te(.1,1,i)),scratch:Te(0,.7,o),prints:Te(0,.45,o),smear:Te(0,.5,o),slop:a,dry:.5,fast:.35,wobMm:Te(.3,1.2,a),gran:.6,dryB:.3,bloom:.5,gens:e.gens,photo:e.mode==="photo"?1:0,lpi:Ja(e),photoAng:e.photoAng,motion:0,lid:0,dust:n(i=>Te(.05,1,i)),fog:n(i=>Te(.05,1,i)),streak:Te(0,.8,o),band:n(i=>Te(.1,.8,i)),hollow:n(i=>Te(.2,.7,i)),grain:t?Yn(e.screenSize):Ea(e.screenSize),gfine:t?Qn(e.screenSize):0,thr:.44,genSpread:.05,hand:e.hand==="marker"?1:e.hand==="water"?2:0,offset:r(0,i=>Te(.1,2.2,i)),sloppy:Te(.25,1.2,a),wobble:Te(.2,.9,a),cover:Te(1,.75,a),stroke:5,strokeAng:35,overlap:.28,strength:1,colorSmooth:.25,paper:m.paper,fibers:m.fibers,paperTex:m.paperTex,smooth:.12}}function ar(e,o,a){const t=No(a,o);return{...t,scanBlur:Math.max(.05,er(e.scan)*t.pxmm),scanNoise:tr(e.scan,t.scanNoise),...Object.assign(or(e),e.fine),tech:"xerox"}}function Jo(e){const{gl:o}=e,a={xlum:zn,xgen:In,xdirt:Un,xcomp:Gn,xid:On,xedge:$n,xcolorM:Nn,xcolorW:jn},t={},n=[[],["xid","xedge","xcolorM"],["xid","xcolorW"]];let r=null,m=0,i=0,c=null;const d=o.createTexture();let s;const f=o.createTexture();let y,P=null;const w=()=>{if(!P){P=document.createElement("canvas"),P.width=P.height=1;const I=P.getContext("2d");I.fillStyle="rgb(255,128,0)",I.fillRect(0,0,1,1)}return P};function T(I){return["xlum","xgen","xdirt","xcomp",...n[I]??[...n[1],"xcolorW"]].map(U=>t[U]??=e.compile(a[U]))}function C(I,U,M){if(T(M),r&&I===m&&U===i)return;r&&Object.values(r).forEach(e.freeTarget),c&&(Object.values(c).forEach(e.freeTarget),c=null),m=I,i=U;const F=Math.max(1,I>>2),z=Math.max(1,U>>2);r={xa:e.target(I,U),xb:e.target(I,U),xc:e.target(I,U),xq1:e.target(F,z,2),xq2:e.target(F,z,2),xs:e.target(F,z)}}function O(I,U,M,F,z,N,K,ee,X=!1){const k=Object.assign({},Xn,I),Ae=(k.markers||[]).slice(0,6),H=k.hand>0?Ae.length:0;C(N,K,H>0?k.hand===1?1:2:0);const G=r,se=t,J=N/k.printW,Re=[];for(let l=0;l<6;l++)Re.push(..._e(te(Ae[l]||"#ffffff")));const ae=(k.keys&&k.keys.length?k.keys:Ae).slice(0,6),Ee=[];for(let l=0;l<6;l++)Ee.push(..._e(te(ae[l]||Ae[l]||"#ffffff")));k.regionMap&&k.regionMap!==y&&(e.texFrom(k.regionMap,{filter:o.NEAREST},f),y=k.regionMap),!k.regionMap&&y!==null&&(e.texFrom(w(),{filter:o.NEAREST},f),y=null);const ye=vt(k.seed*4241+7),xe=[];for(let l=0;l<6;l++){const v=ye()*Math.PI*2,p=k.offset*(.35+.65*ye());xe.push(Math.cos(v)*p,Math.sin(v)*p)}k.orientMap&&k.orientMap!==s&&(e.texFrom(k.orientMap,{filter:o.NEAREST},d),s=k.orientMap),!k.orientMap&&s!==null&&(e.texFrom(w(),{filter:o.NEAREST},d),s=null);const ve=k.regionMap?1:0,Be=_e(te(k.paper)),ke=_e(k.srcPaper||[1,1,1]),ie=(l,v,p,h)=>e.run(l,v,p,S=>{S.f("uOff",0,0),S.f("uImg",N,K),h(S)});ie("PREP",e.PR.prep,U.prep,l=>{l.t("uSrc",M),l.f("uSrcRes",F,z),l.f("uSmoothPx",k.smooth*F/k.printW),l.f("uSrcPaper",...k.srcPaper||[1,1,1]),l.f("uPaper",1,1,1)}),ie("XLUM",se.xlum,G.xa,l=>{l.f("uPxMm",J),l.t("uPrep",U.prep.t[0]),l.f("uDark",k.dark),l.f("uSoft",k.soft),l.f("uMotion",k.motion),l.f("uPhoto",k.photo),l.f("uLpi",k.lpi),l.f("uLid",k.lid),l.f("uTexPx",k.tex);const v=k.photoAng*Math.PI/180;l.f("uAngOn",k.photoAng===45?0:1),l.f("uScrAxis",Math.sin(v),-Math.cos(v))});const D=(l,v,p,h,S,R)=>ie(`BLUR ${l}`,e.PR.blur,p,A=>{A.t("uTexA",v.t[0]),A.t("uTexB",v.t[v.t.length>1?1:0]),A.f("uDir",h,S),A.f("uSig",R)}),_=X?1:Math.max(1,Math.round(k.gens));for(let l=1;l<=_;l++){const v=Math.max(.05,k.genSpread*J*(l===1?.6:1));D(`gen${l} H`,G.xa,G.xb,1,0,v),D(`gen${l} V`,G.xb,G.xc,0,1,v),ie(`XGEN ${l}`,se.xgen,G.xa,p=>{p.f("uPxMm",J),p.f("uSeed",k.seed),p.t("uD",G.xc.t[0]),p.t("uGreen",e.greenTex),p.f("uThr",k.thr),p.f("uGrain",k.grain),p.f("uDust",k.dust),p.f("uFog",k.fog),p.f("uStreak",k.streak),p.f("uGen",l),p.f("uTDry",k.tonerDry?1:0),p.f("uTone",l===1&&k.tone||0),p.f("uBody",l===1&&k.body||0),p.f("uFine",l===1&&k.gfine||0)})}ie("XDIRT",se.xdirt,G.xb,l=>{l.f("uPxMm",J),l.f("uSeed",k.seed),l.t("uD",G.xa.t[0]),l.f("uHair",k.hairs),l.f("uScratch",k.scratch),l.f("uPrint",k.prints),l.f("uSmear",k.smear)});const Q=G.xb;D("sol ¼ H",Q,U.qtmp,1,0,1.1*J/4),D("sol ¼ V",U.qtmp,G.xs,0,1,1.1*J/4);const j=H>0;if(j){D("ps ¼ H",U.prep,U.qtmp,1,0,Math.max(.3,.12*J/4)),D("ps ¼ V",U.qtmp,G.xq1,0,1,Math.max(.3,.12*J/4)),ie("XID",se.xid,G.xq2,h=>{h.t("uPS",G.xq1.t[0]),h.fv("uKey",Ee,3),h.t("uIdMap",f),h.i("uUseMap",ve),h.i("uNk",H),h.f("uSrcPaperL",...ke),h.f("uMinL",.32),h.f("uPxMm",J),h.f("uVoteMm",k.colorSmooth)});let l=null;if(k.hand===1){c||(c={e1:e.target(N,K,2),e2:e.target(N,K,2),e3:e.target(N,K,2)});const h=c;ie("XEDGE",se.xedge,h.e1,g=>{g.t("uPrep",U.prep.t[0]),g.t("uPS",G.xq1.t[0]),g.t("uLA",G.xq2.t[0]),g.t("uLB",G.xq2.t[1]),g.t("uIdMap",f),g.i("uUseMap",ve),g.i("uNk",H),g.f("uSrcPaperL",...ke),g.f("uMinL",.32),g.f("uPxMm",J)});const S=Math.max(1,.8*J);let R=h.e1,A=0,b=S*S,u=0;for(;b>.001;){const g=Math.min(Math.sqrt(b),A>0?3*A:3),E=R===h.e3?h.e1:h.e3;u++,D(`edge${u} H`,R,h.e2,1,0,g),D(`edge${u} V`,h.e2,E,0,1,g),R=E,b-=g*g,A=Math.sqrt(A*A+g*g)}l=R}const v=k.hand===1?Math.max(1.5,.8*J/4):Math.max(.3,k.sloppy*J/4);D("mask H",G.xq2,U.qtmp,1,0,v),D("mask V",U.qtmp,G.xq1,0,1,v);const p=l||G.xq1;ie("XCOLOR",k.hand===1?se.xcolorM:se.xcolorW,G.xc,h=>{h.f("uPxMm",J),h.f("uSeed",k.seed),h.t("uMA",G.xq1.t[0]),h.t("uMB",G.xq1.t[1]),h.t("uFA",p.t[0]),h.t("uFB",p.t[1]),h.fv("uMk",Re,3),h.i("uNk",H),h.fv("uCOff",xe,2),h.f("uWobble",k.wobble),h.f("uCover",k.cover),h.f("uStroke",k.stroke),h.f("uAng",k.strokeAng*Math.PI/180),h.f("uOverlap",k.overlap),h.f("uStrength",k.strength),h.f("uSlop",k.slop),h.f("uDry",k.dry),h.f("uFast",k.fast),h.f("uGapP",...k.gapP??[.18,.45,.4,.9]),h.f("uGapL",...k.gapL??[1,1.25,1.25,21]),s===void 0&&(e.texFrom(w(),{filter:o.NEAREST},d),s=null),h.t("uOri",d),h.i("uOriRows",(s?.__srOriRows??0)|0),h.f("uSheetMm",N/J,K/J),h.f("uWobMm",k.wobMm),h.f("uGran",k.gran),h.f("uDryB",k.dryB),h.f("uBloom",k.bloom)})}ie("XCOMP",se.xcomp,U.comp,l=>{l.f("uPxMm",J),l.t("uD",Q.t[0]),l.t("uSolX",G.xs.t[0]),l.f("uTonerK",k.tonerK),l.t("uC",G.xc.t[0]),l.t("uFib",e.fibTex),l.f("uPaper",...Be),l.f("uHollow",k.hollow),l.f("uBand",k.band),l.f("uPaperTex",k.paperTex),l.f("uFibers",k.fibers),l.f("uHasColor",j?1:0),l.f("uTDry",k.tonerDry?1:0)}),ie("SCAN",e.PR.scan,ee?U.out:null,l=>{l.f("uSeed",k.seed),l.t("uComp",U.comp.t[0]),l.f("uBlurPx",k.scanBlur),l.f("uNoise",k.scanNoise),l.i("uNorm",0),l.f("uPaper",...Be)})}function q(){r&&Object.values(r).forEach(e.freeTarget),c&&Object.values(c).forEach(e.freeTarget),r=null,c=null,m=i=0}return{render:O,programs:T,trim:q}}const nr=et+_o+Je+`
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
  oA=A; oB=B; }`,rr=et+`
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
  o=vec4(l2s(min(C,vec3(1.))),1.); }`,sr={tech:"stencil",printW:240,pxmm:11.8,seed:1,smooth:.12,cut:1,facet:.6,misreg:.5,layers:[],accKey:null,lift:.35,liftMm:2.2,liftScale:22,over:.3,load:1,mist:.4,drop:1,cloud:0,cloudHex:"#f4f4f0",support:"#cfccc5",supType:1,supTex:.7,scanBlur:.6,scanNoise:.3,srcPaper:[1,1,1],maps:null,drips:0,dripLen:8,dripW:.9,splat:0,splatSize:.8,cloudMm:18,bridges:!1,bridgeMm:.9},tt=(e,o,a)=>e+(o-e)*a;function ir(e){const o=e.sloppy,a=e.sup==="custom"?{type:e.supType,hex:e.supHex}:en[e.sup];return{cut:tt(.3,4,Math.pow(e.cut,1.5)),facet:tt(.3,1.1,o),misreg:tt(0,2.2,o),lift:e.lift,liftMm:tt(1.2,3.2,e.lift),liftScale:22,over:e.over,load:tt(.72,1.25,e.load),mist:tt(.2,.85,o),drop:tt(.4,3,e.dropSize),drips:e.drips,dripLen:tt(3,26,e.drips),dripW:.9,splat:e.splat,splatSize:.8,cloud:e.cloud==="none"?0:1,cloudHex:e.cloud==="white"?"#f4f4f0":e.cloudHex,cloudMm:18,bridges:e.bridges,bridgeMm:.9,support:e.sup==="custom"?e.supHex:a.hex,supType:a.type,supTex:tt(0,1.5,e.supTex),smooth:.12}}function lr(e,o,a){return{...No(a,o),...ir(e),tech:"stencil"}}const La=e=>e<=.04045?e/12.92:Math.pow((e+.055)/1.055,2.4),Ta=e=>e<=.0031308?e*12.92:1.055*Math.pow(e,1/2.4)-.055;let no=null;const yo=2048;function cr(){if(no)return no;const e=yo,o=new Float32Array(e*e).fill(2),a=vt(7),t=()=>{let w=0;for(;!w;)w=a();return Math.sqrt(-2*Math.log(w))*Math.cos(6.2832*a())};let n=0;const r=4.6*e*e;for(;n<r;){const w=a()<.07,T=Math.min(16,Math.max(.6,(w?5.5:2.6)*Math.exp(.45*t()))),C=a(),O=a()*e,q=a()*e,I=Math.floor(O),U=Math.floor(q),M=Math.ceil(T),F=T*T;for(let z=-M;z<=M;z++){const N=U+z+.5-q;if(N*N>F)continue;const K=((U+z)%e+e)%e*e;for(let ee=-M;ee<=M;ee++){const X=I+ee+.5-O;if(X*X+N*N>F)continue;const k=K+((I+ee)%e+e)%e;C<o[k]&&(o[k]=C)}}n+=Math.PI*F}const m=4096,i=new Uint32Array(m);let c=0;for(let w=0;w<e*e;w++)o[w]<2&&(i[Math.min(m-1,o[w]*m|0)]++,c++);const d=new Float32Array(m);let s=0;for(let w=0;w<m;w++)s+=i[w],d[w]=s/c;const f=document.createElement("canvas");f.width=f.height=e;const y=f.getContext("2d"),P=y.createImageData(e,e);for(let w=0;w<e*e;w++){const T=o[w]<2?d[Math.min(m-1,o[w]*m|0)]*.985:1,C=Math.round(T*255);P.data[w*4]=P.data[w*4+1]=P.data[w*4+2]=C,P.data[w*4+3]=255}return y.putImageData(P,0,0),no=f,f}function $t(e,o,a,t){if(t<.5)return e;const n=Math.max(1,Math.round((Math.sqrt(4*t*t+1)-1)/2));let r=e;const m=new Float32Array(e.length);for(let i=0;i<3;i++){for(let c=0;c<a;c++){let d=0;const s=c*o;for(let f=-n;f<=n;f++)d+=r[s+Math.min(o-1,Math.max(0,f))];for(let f=0;f<o;f++)m[s+f]=d/(2*n+1),d+=r[s+Math.min(o-1,f+n+1)]-r[s+Math.max(0,f-n)]}for(let c=0;c<o;c++){let d=0;for(let s=-n;s<=n;s++)d+=m[Math.min(a-1,Math.max(0,s))*o+c];for(let s=0;s<a;s++)r=r===e?new Float32Array(e.length):r,r[s*o+c]=d/(2*n+1),d+=m[Math.min(a-1,s+n+1)*o+c]-m[Math.max(0,s-n)*o+c]}}return r}function ur(e,o,a){const t=(s,f)=>{let y=s*374761393+f*668265263+a*982451653|0;return y=(y^y>>>13)*1274126177|0,((y^y>>>16)>>>0)/4294967296},n=Math.floor(e),r=Math.floor(o),m=e-n,i=o-r,c=m*m*(3-2*m),d=i*i*(3-2*i);return(t(n,r)*(1-c)+t(n+1,r)*c)*(1-d)+(t(n,r+1)*(1-c)+t(n+1,r+1)*c)*d}function fr(e,o){const a=Math.min(1,256/Math.max(e.width,e.height)),t=Math.max(4,Math.round(e.width*a)),n=Math.max(4,Math.round(e.height*a)),r=document.createElement("canvas");r.width=t,r.height=n;const m=r.getContext("2d",{willReadFrequently:!0});return m.fillStyle="#fff",m.fillRect(0,0,t,n),m.drawImage(e,0,0,t,n),{D:m.getImageData(0,0,t,n).data,w:t,h:n,sp:_e(o).map(i=>Math.max(i,.02))}}const mr=.04;function pr(e,o,a,t=null){const{D:n,w:r,h:m,sp:i}=fr(e,o),c=new Float64Array(256),d=new Float64Array(256),s=t?oe(t):null;let f=0;for(let M=0;M<r*m;M++){const F=oe([0,1,2].map(K=>Ta(Math.min(1,La(n[M*4+K]/255)/i[K])))),z=Math.max(0,Math.min(1,1-F[0]+.3*Math.hypot(F[1],F[2]))),N=Math.min(255,z*256|0);if(d[N]++,s){const K=oe([n[M*4]/255,n[M*4+1]/255,n[M*4+2]/255]);if(Math.hypot(K[0]-s[0],K[1]-s[1],K[2]-s[2])<mr)continue}c[N]++,f++}f<r*m*.05&&c.set(d);{let M=0,F=0;for(let z=0;z<256;z++)M+=c[z],z>=20&&(F+=c[z]);if(F>M*.05)for(let z=0;z<20;z++)c[z]=0}const y=64,P=new Float64Array(y);for(let M=0;M<256;M++)P[M>>2]+=c[M];const w=new Float64Array(y+1),T=new Float64Array(y+1);for(let M=0;M<y;M++)w[M+1]=w[M]+P[M],T[M+1]=T[M]+P[M]*(M+.5)/y;const C=(M,F)=>{const z=w[F]-w[M];return z>0?(T[F]-T[M])*(T[F]-T[M])/z:0};let O=-1,q=[];const I=new Array(a).fill(0),U=(M,F,z)=>{if(M===a){const N=z+C(F,y);N>O&&(O=N,q=I.slice());return}for(let N=F+1;N<=y-(a-M);N++)I[M]=N,U(M+1,N,z+C(F,N))};return U(0,0,0),q.map(M=>Math.max(.04,Math.min(.95,M/y)))}function ea(e,o){const a=o.printW||210,t=o.seed|0,n=vt(t*7919+5),r=o.layers||[],m=()=>{let D=0;for(;!D;)D=n();return Math.sqrt(-2*Math.log(D))*Math.cos(6.2832*n())},i=e.width,c=e.height,d=Math.min(1,1024/Math.max(i,c)),s=Math.max(8,Math.round(i*d)),f=Math.max(8,Math.round(c*d)),y=s*f,P=a/s,w=document.createElement("canvas");w.width=s,w.height=f;const T=w.getContext("2d",{willReadFrequently:!0});T.fillStyle="#fff",T.fillRect(0,0,s,f),T.drawImage(e,0,0,s,f);const C=T.getImageData(0,0,s,f).data,O=_e(o.srcPaper||[1,1,1]).map(D=>Math.max(D,.02)),q=new Float32Array(y*3);for(let D=0;D<y;D++){const _=[0,1,2].map(j=>Ta(Math.min(1,La(C[D*4+j]/255)/O[j]))),Q=oe(_);q[D*3]=Q[0],q[D*3+1]=Q[1],q[D*3+2]=Q[2]}const I=(D,_)=>{const Q=(_[0]-q[D*3])*.6,j=_[1]-q[D*3+1],l=_[2]-q[D*3+2];return Q*Q+j*j+l*l},U=Math.max(.3,(o.cut||1)*.5/P),M=new Float32Array(y);for(let D=0;D<y;D++)M[D]=Math.max(0,Math.min(1,1-q[D*3]+.3*Math.hypot(q[D*3+1],q[D*3+2])));const F=$t(M,s,f,U),z=o.accKey?oe(te(o.accKey)):null;let N=null;if(z){const D=new Float32Array(y);for(let _=0;_<y;_++)D[_]=I(_,z)<.045&&Math.hypot(q[_*3+1],q[_*3+2])>.06?1:0;N=$t(D,s,f,U)}const K=r.map(D=>D.kind===1&&D.key?oe(te(D.key)):null),ee=r.map((D,_)=>{const Q=new Uint8Array(y);if(D.kind===3){if(N)for(let j=0;j<y;j++)Q[j]=N[j]>.5?1:0;return Q}if(D.kind===1){const j=new Float32Array(y),l=K[_],v=Math.hypot(l[1],l[2]);for(let h=0;h<y;h++){const S=I(h,l);if(S>.06||v>.06&&Math.hypot(q[h*3+1],q[h*3+2])<.5*v)continue;let R=!0;for(let A=0;A<K.length;A++)if(A!==_&&K[A]&&I(h,K[A])<S){R=!1;break}j[h]=R?1:0}const p=$t(j,s,f,U);for(let h=0;h<y;h++)Q[h]=p[h]>.5?1:0;return Q}for(let j=0;j<y;j++)Q[j]=F[j]>D.thr&&!(N&&N[j]>.5)?1:0;return Q}),X=3072/Math.max(s,f),k=Math.round(s*X),Ae=Math.round(f*X),H=k/a,G=()=>{const D=document.createElement("canvas");D.width=k,D.height=Ae;const _=D.getContext("2d");return _.fillStyle="#000",_.fillRect(0,0,k,Ae),_.globalCompositeOperation="lighter",[D,_]},se=["#ff0000","#00ff00","#0000ff"];let J=null;if(o.bridges){const[D,_]=G();J=D;const Q=(o.bridgeMm||.9)*H;_.lineCap="butt";const j=new Int32Array(y),l=new Int32Array(y),v=new Int32Array(y).fill(-1),p=new Int32Array(y),h=new Int32Array(y);r.forEach((S,R)=>{if(S.ch==null||S.ch<0)return;const A=ee[R];j.fill(-1);let b=0;const u=[];for(let L=0;L<y;L++){if(A[L]||j[L]>=0)continue;let W=0;l[W++]=L,j[L]=b;const B=[];let $=!1;for(;W;){const Y=l[--W];B.push(Y);const ne=Y%s,ge=Y/s|0;(ne===0||ge===0||ne===s-1||ge===f-1)&&($=!0),ne>0&&!A[Y-1]&&j[Y-1]<0&&(j[Y-1]=b,l[W++]=Y-1),ne<s-1&&!A[Y+1]&&j[Y+1]<0&&(j[Y+1]=b,l[W++]=Y+1),ge>0&&!A[Y-s]&&j[Y-s]<0&&(j[Y-s]=b,l[W++]=Y-s),ge<f-1&&!A[Y+s]&&j[Y+s]<0&&(j[Y+s]=b,l[W++]=Y+s)}!$&&B.length*P*P>=.6&&u.push([b,B]),b++}_.strokeStyle=se[S.ch],_.lineWidth=Q;const g=Math.round(12/P);let E=0;for(const[L,W]of u.slice(0,600)){const B=W.length*P*P,$=B<40?1:B<400?2:3,Y=[],ne=W.filter(ce=>{const le=ce%s;return le>0&&A[ce-1]||le<s-1&&A[ce+1]||A[ce-s]||A[ce+s]}),ge=Math.sqrt(W.length)*.75;for(let ce=0;ce<$;ce++){E++;const le=[];let Le=0;for(const ue of ne)Y.some(Ye=>Math.hypot(Ye%s-ue%s,(Ye/s|0)-(ue/s|0))<ge)||(v[ue]=E,p[ue]=-1,h[ue]=0,le.push(ue));let pe=-1;for(;Le<le.length;){const ue=le[Le++],Ye=ue%s,st=ue/s|0;if(h[ue]>g)break;for(const de of[Ye>0?ue-1:-1,Ye<s-1?ue+1:-1,st>0?ue-s:-1,st<f-1?ue+s:-1])if(!(de<0||v[de]===E)){if(!A[de]){if(j[de]!==L){p[de]=ue,pe=de;break}continue}v[de]=E,p[de]=ue,h[de]=h[ue]+1,le.push(de)}if(pe>=0)break}if(pe<0)break;let be=pe;for(;p[be]>=0&&A[p[be]];)be=p[be];const Ge=p[be]>=0?p[be]:be;Y.push(Ge);const Xe=(Ge%s+.5)/s*k,He=((Ge/s|0)+.5)/f*Ae,re=(pe%s+.5)/s*k,Ne=((pe/s|0)+.5)/f*Ae,je=Math.hypot(re-Xe,Ne-He)||1,x=(re-Xe)/je*.5*H,Ve=(Ne-He)/je*.5*H;_.beginPath(),_.moveTo(Xe-x,He-Ve),_.lineTo(re+x,Ne+Ve),_.stroke()}}})}const[Re,ae]=G(),Ee=a*a*f/s,ye=o.dripLen||8,xe=o.dripW||.9,ve=o.drips||0,Be=o.splat||0,ke=r.map((D,_)=>[D,_]).filter(([D])=>D.ch!=null&&D.ch>=0);if(ke.forEach(([D,_],Q)=>{if(ve<=0)return;const j=ee[_],l=[];for(let R=0;R<y-s;R++)j[R]&&!j[R+s]&&l.push(R);const v=.35+.65*(Q+1)/ke.length,p=Math.min(260,Math.round(ve*l.length*P*.06*v));if(!l.length)return;ae.fillStyle=se[D.ch];let h=0,S=0;for(;h<p&&S<p*8;){S++;const R=l[n()*l.length|0],A=R%s,b=R/s|0;if(n()>.15+ur(A*P/14,b*P/14,t+_*31))continue;h++;let u=ye*Math.exp(.75*m());n()<.25&&(u*=.25),u=Math.max(.8,Math.min(150,u));const g=xe*(.55+.9*n())*(.7+.3*Math.min(1,u/10)),E=(A+n())*P,L=(b+1)*P-(.3+n()*1.2),W=(n()-.5)*.8,B=.06+n()*.12,$=2+n()*4,Y=n()*6.28;ae.beginPath();const ne=Math.max(.04,g*.18);let ge=E,ce=L,le=g/2;for(let pe=0;pe<=1.0001;pe+=ne/u){ce=L+pe*u,ge=E+W*pe+B*Math.sin(pe*u/$+Y),le=g/2*(1-.45*pe)*(pe<.08?1+(.08-pe)/.08*.6:1);const be=Math.max(.6,le*H);ae.moveTo(ge*H+be,ce*H),ae.arc(ge*H,ce*H,be,0,6.2832)}const Le=le*(1.45+.6*n());ae.moveTo(ge*H+Le*H,(ce+Le*.4)*H),ae.arc(ge*H,(ce+Le*.4)*H,Math.max(.7,Le*H),0,6.2832),ae.fill()}}),Be>0&&ke.length){const D=ke[ke.length-1],_=ee[D[1]],Q=[];for(let v=0;v<y;v+=3)_[v]&&Q.push(v);const j=Math.min(900,Math.round(Be*220*Ee/62370)),l=o.splatSize||.8;for(let v=0;v<j;v++){const p=n()<.75?D:ke[n()*ke.length|0];ae.fillStyle=se[p[0].ch];let h,S;if(Q.length&&n()<.65){const A=Q[n()*Q.length|0];h=(A%s+.5)*P+m()*22,S=((A/s|0)+.5)*P+m()*22}else h=n()*a,S=n()*a*f/s;const R=Math.max(.06,Math.min(4.5,l*.5*Math.exp(.8*m())));if(ae.beginPath(),n()<.12){const A=n()*6.28;ae.ellipse(h*H,S*H,R*H*2.4,R*H*.8,A,0,6.2832)}else ae.arc(h*H,S*H,Math.max(.6,R*H),0,6.2832);if(n()<.45){const A=2+(n()*6|0),b=n()*6.28;for(let u=0;u<A;u++){const g=R*(1.3+n()*2.6),E=b+(n()-.5)*1.3,L=Math.max(.04,R*(.1+n()*.3)),W=(h+Math.cos(E)*g)*H,B=(S+Math.sin(E)*g)*H;ae.moveTo(W+L*H,B),ae.arc(W,B,Math.max(.5,L*H),0,6.2832)}}ae.fill()}}let ie=null;if(o.cloud){const _=Math.ceil(s/4),Q=Math.ceil(f/4),j=new Float32Array(_*Q);for(let S=0;S<y;S++){let R=0;for(const A of ee)if(A[S]){R=1;break}if(R){const A=((S/s|0)/4|0)*_+(S%s/4|0);j[A]=1}}const l=$t(j,_,Q,(o.cloudMm||18)/(P*4));let v=0;for(const S of l)v=Math.max(v,S);ie=document.createElement("canvas"),ie.width=_,ie.height=Q;const p=ie.getContext("2d"),h=p.createImageData(_,Q);for(let S=0;S<_*Q;S++){const R=Math.min(1,l[S]/(v*.55+1e-6));h.data[S*4]=Math.round(255*Math.pow(R,.8)),h.data[S*4+3]=255}p.putImageData(h,0,0)}return{drip:Re,bridge:J,cloud:ie}}function ta(e){const{gl:o}=e;let a=null,t=null,n=0,r=0,m=null,i=null;const c=o.createTexture(),d=o.createTexture(),s=o.createTexture();let f,y=null;const P=()=>{if(!y){y=document.createElement("canvas"),y.width=y.height=1;const q=y.getContext("2d");q.fillStyle="#000",q.fillRect(0,0,1,1)}return y};function w(){return a||(a={scut:e.compile(nr),spray:e.compile(rr)}),[a.scut,a.spray]}function T(q,I){if(w(),m||(m=e.texFrom(cr(),{wrap:o.REPEAT,mip:!0})),t&&q===n&&I===r)return;t&&Object.values(t).forEach(e.freeTarget),n=q,r=I;const U=Math.max(1,q>>2),M=Math.max(1,I>>2);t={b1:e.target(q,I),b2:e.target(q,I),sm:e.target(q,I,2),sq:e.target(U,M,2),sw:e.target(U,M,2)}}function C(q,I,U,M,F,z,N,K,ee=!1){T(z,N);const X=Object.assign({},sr,q),k=t,Ae=a,H=z/X.printW,G=(X.layers||[]).slice(0,5),se=G.length,J=vt(X.seed*6151+3),Re=_e(X.srcPaper||[1,1,1]).map(u=>Math.max(u,.02)),ae=u=>_e(te(u)).map((g,E)=>Math.min(1,g/Re[E])),Ee=[],ye=[],xe=[],ve=[],Be=[],ke=[],ie=[];let D=0;for(let u=0;u<5;u++){const g=G[u]||{kind:0,thr:2,hex:"#000000"};Ee.push(g.kind|0),ye.push(g.thr==null?.5:g.thr),xe.push(g.ch==null?-1:g.ch),Be.push(g.op==null?.97:g.op),ve.push(..._e(te(g.hex))),ke.push(...g.key?ae(g.key):[1,1,1]),u<se&&g.kind===1&&(D=u+1);const E=J()*Math.PI*2,L=X.misreg*Math.sqrt(J());ie.push(Math.cos(E)*L,Math.sin(E)*L)}const _=X.maps||{drip:null,bridge:null,cloud:null};_!==f&&(e.texFrom(_.drip||P(),{},c),e.texFrom(_.bridge||P(),{},d),e.texFrom(_.cloud||P(),{},s),f=_);const Q=_.drip?Math.max(.03,Math.min(.5,.5*_.drip.width/z)):.5,j=X.accKey?ae(X.accKey):[1,1,1],l=G.some(u=>u.kind===3)?1:0,v=_e(te(X.support)),p=_e(te(X.cloudHex||"#f4f4f0")),h=(u,g,E,L)=>e.run(u,g,E,W=>{W.f("uOff",0,0),W.f("uImg",z,N),L(W)});h("PREP",e.PR.prep,I.prep,u=>{u.t("uSrc",U),u.f("uSrcRes",M,F),u.f("uSmoothPx",X.smooth*M/X.printW),u.f("uSrcPaper",...X.srcPaper||[1,1,1]),u.f("uPaper",1,1,1)});const S=(u,g,E,L,W,B)=>h(`BLUR ${u}`,e.PR.blur,E,$=>{$.t("uTexA",g.t[0]),$.t("uTexB",g.t[g.t.length>1?1:0]),$.f("uDir",L,W),$.f("uSig",B)}),R=Math.max(.05,X.cut*.5*H);S("cut H",I.prep,k.b1,1,0,R),S("cut V",k.b1,k.b2,0,1,R),h("SCUT",Ae.scut,k.sm,u=>{u.f("uPxMm",H),u.f("uSeed",X.seed),u.t("uSimp",k.b2.t[0]),u.t("uBr",d),u.i("uNL",se),u.i("uNK",D),u.i("uAccOn",l),u.iv("uKind",Ee),u.iv("uCh",xe),u.fv("uThr",ye,1),u.fv("uKey",ke,3),u.f("uAccK",j[0],j[1],j[2]),u.fv("uOffs",ie,2),u.f("uFacet",X.facet),u.f("uAA",Math.max(.008,Math.min(.05,.1/Math.max(.7,R))))});const A=Math.max(.3,X.liftMm*H/4);ee||(S("lift ¼ H",k.sm,I.qtmp,1,0,A),S("lift ¼ V",I.qtmp,k.sq,0,1,A),S("wide ¼ H",k.sq,I.qtmp,1,0,A*2),S("wide ¼ V",I.qtmp,k.sw,0,1,A*2));const b=ee?i??=e.texFrom(P()):null;h("SPRAY",Ae.spray,I.comp,u=>{u.f("uPxMm",H),u.f("uSeed",X.seed),u.t("uMA",k.sm.t[0]),u.t("uMB",k.sm.t[1]),u.t("uQA",b??k.sq.t[0]),u.t("uQB",b??k.sq.t[1]),u.t("uWA",b??k.sw.t[0]),u.t("uWB",b??k.sw.t[1]),u.t("uDr",c),u.t("uCl",s),u.t("uSpT",m),u.i("uNL",se),u.i("uSup",X.supType|0),u.iv("uCh",xe),u.fv("uLc",ve,3),u.fv("uOp",Be,1),u.f("uSupLin",...v),u.f("uCloudLin",...p),u.f("uSupTex",X.supTex),u.f("uLift",X.lift),u.f("uOver",X.over),u.f("uLoad",X.load),u.f("uMist",X.mist),u.f("uDrop",X.drop),u.f("uCloud",_.cloud?X.cloud:0),u.f("uSpN",yo),u.f("uTp",yo/(143.36*X.drop*H)),u.f("uDrTp",Q),u.f("uLiftScale",X.liftScale)}),h("SCAN",e.PR.scan,K?I.out:null,u=>{u.f("uSeed",X.seed),u.t("uComp",I.comp.t[0]),u.f("uBlurPx",X.scanBlur),u.f("uNoise",X.scanNoise),u.i("uNorm",0),u.f("uPaper",...v)})}function O(){t&&Object.values(t).forEach(e.freeTarget),t=null,n=r=0}return{render:C,programs:w,trim:O}}function Ze(e,o,a){const t=e.indexOf(o);if(t<0||e.indexOf(o,t+1)>=0)throw new Error(`[SuperRiso] shader patch does not match exactly once: ${o.slice(0,60)}`);return e.slice(0,t)+a+e.slice(t+o.length)}const oa=`    float v=pick(a,b,i); float d=pick(sA,sB,i);
`,dr=`    put(A,B,i, mix(edge, v, tone)); } }
`,Ra=Ze(Ze(wa,oa,oa+`    if(!(v<=0. && d<=0. && pick(lA,lB,i)<=0.)){
`),dr,`    put(A,B,i, mix(edge, v, tone)); } } }
`),aa=2,na=4,ra=8,hr=15,ko=16,vr=Ze(Ra,"for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ float k=exp(-float(i*i+j*j)/2.); vec2 o2=vec2(i,j)*r*.5/uRes; a+=texture(uScrA","for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ float k=exp(-float(i*i+j*j)/2.); vec2 o2=vec2(i,j)*r*.5/uRes; a+=texture(uScrA"),gr=Ze(Sa,"for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ float k=exp(-float(i*i+j*j)/(2.*r*r)); a+=s2l","for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ float k=exp(-float(i*i+j*j)/(2.*r*r)); a+=s2l"),xr=Ze(Ze(Ze(qo,`for(int j=0;j<3;j++) for(int i=0;i<3;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+(vec2(i,j)-1.)/3.*px;`,`for(int j=0;j<2;j++) for(int i=0;i<2;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+(vec2(i,j)-.5)/2.*px;`),"return cov/9.; }","return cov/4.; }"),"// El campo está ecualizado: umbral x → cobertura x. Se integra con 9 submuestras por píxel, como el sensor del escáner.","// [preview C2a] 4 submuestras por píxel en lugar de 9."),br=Ze(Ze(Ze(qo,`for(int j=0;j<3;j++) for(int i=0;i<3;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+(vec2(i,j)-1.)/3.*px;`,`for(int j=0;j<1;j++) for(int i=0;i<1;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+vec2(i,j)*px;`),"return cov/9.; }","return cov; }"),"// El campo está ecualizado: umbral x → cobertura x. Se integra con 9 submuestras por píxel, como el sensor del escáner.","// [ligero] 1 submuestra por píxel en lugar de 9."),yr=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uT; out vec4 o;
void main(){ o=texelFetch(uT, ivec2(gl_FragCoord.xy), 0); }`,sa=new Map,ia=(e,o)=>{let a=sa.get(e);return a||(a=o(),sa.set(e,a)),a};function kr(e){const a=document.createElement("canvas");a.width=a.height=1024;const t=a.getContext("2d");t.fillStyle="#000",t.fillRect(0,0,1024,1024);const n=vt(e);t.lineCap="round";for(let r=0;r<2600;r++){const m=(.25+n()*n()*1.6)*85,i=n()*Math.PI*2,c=n()*1024,d=n()*1024,s=(n()-.5)*.9,f=(.012+n()*.03)*85;t.strokeStyle=`rgba(255,255,255,${.15+n()*.55})`,t.lineWidth=f;for(const y of[-1024,0,1024])for(const P of[-1024,0,1024]){const w=c+y,T=d+P;w<-m-10||w>1024+m+10||T<-m-10||T>1024+m+10||(t.beginPath(),t.moveTo(w,T),t.quadraticCurveTo(w+Math.cos(i+s)*m*.5,T+Math.sin(i+s)*m*.5,w+Math.cos(i)*m,T+Math.sin(i)*m),t.stroke())}}return a}function Mr(e){const a=document.createElement("canvas");a.width=a.height=1024;const t=a.getContext("2d");t.fillStyle="#000",t.fillRect(0,0,1024,1024);const n=vt(e);t.lineCap="round",t.globalCompositeOperation="lighter";const r=1024/61;for(let m=0;m<70;m++){const i=n()<.7?"255,0,0":"0,255,0",c=(.4+n()*n()*3.5)*r,d=n()*Math.PI*2,s=n()*1024,f=n()*1024,y=(n()-.5)*1.6,P=(.015+n()*.03)*r;t.strokeStyle=`rgba(${i},${.35+n()*.5})`,t.lineWidth=Math.max(.6,P);for(const w of[-1024,0,1024])for(const T of[-1024,0,1024]){const C=s+w,O=f+T;C<-c||C>1024+c||O<-c||O>1024+c||(t.beginPath(),t.moveTo(C,O),t.bezierCurveTo(C+Math.cos(d+y)*c*.35,O+Math.sin(d+y)*c*.35,C+Math.cos(d-y)*c*.7,O+Math.sin(d-y)*c*.7,C+Math.cos(d)*c,O+Math.sin(d)*c),t.stroke())}}for(let m=0;m<160;m++){t.fillStyle=`rgba(255,0,0,${.2+n()*.6})`;const i=(.02+n()*n()*.12)*r;t.beginPath(),t.arc(n()*1024,n()*1024,Math.max(.5,i),0,7),t.fill()}return a}function Ba(e,o,a={}){const t=e.getContext("webgl2",{preserveDrawingBuffer:a.preserveDrawingBuffer??!0,antialias:!1,premultipliedAlpha:!1});if(!t)throw new Error("WebGL2 no disponible");const n=t.getParameter(t.MAX_TEXTURE_SIZE),r=t.getExtension("KHR_parallel_shader_compile"),m=new Set;function i(l){const v=t.createProgram(),p=[];let h=null,S=!1;const R=()=>{if(!S){S=!0,m.delete(R);for(const[A,b]of[[t.VERTEX_SHADER,Vo],[t.FRAGMENT_SHADER,l]]){const u=t.createShader(A);t.shaderSource(u,b),t.compileShader(u),t.attachShader(v,u),p.push(u)}t.bindAttribLocation(v,0,"p"),t.linkProgram(v)}};return s.push([l,R]),r&&Qo()?m.add(R):R(),{p:v,done:()=>!!h||S&&(!r||!!t.getProgramParameter(v,r.COMPLETION_STATUS_KHR)),get u(){if(h)return h;if(m.forEach(u=>u()),!t.getProgramParameter(v,t.LINK_STATUS)){const u=p.find(g=>!t.getShaderParameter(g,t.COMPILE_STATUS));throw new tn(u?t.getShaderInfoLog(u)??"shader compile error":t.getProgramInfoLog(v)??"program link error")}const A={},b=t.getProgramParameter(v,t.ACTIVE_UNIFORMS);for(let u=0;u<b;u++){const g=t.getActiveUniform(v,u);A[g.name.replace(/\[0\]$/,"")]=t.getUniformLocation(v,g.name)}return h=A}}}const c=new Map,d=l=>{let v=c.get(l);return v||(v=i(l),c.set(l,v)),v},s=[];let f=0;const y={fill:yn,sep0:bn,lut:gn,prep:xn,sep:kn,blur:Mn,screen:qo,spread:wa,compose:wn,scan:Sa},P={},w=new Proxy({},{get:(l,v)=>P[v]??=i(y[v])}),T=()=>Object.keys(y).map(l=>w[l]);let C=null;const O=l=>{const v=l.preview??0,p=!!l.lossless||v!==0;return{screen:!!(v&ko)?d(br):v&ra?d(xr):w.screen,spread:v&aa?d(vr):p?d(Ra):w.spread,scan:v&na?d(gr):w.scan}},q=()=>{r&&(C&&t.deleteSync(C),C=t.fenceSync(t.SYNC_GPU_COMMANDS_COMPLETE,0),t.flush())},I=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,I),t.bufferData(t.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),t.STATIC_DRAW),t.enableVertexAttribArray(0),t.vertexAttribPointer(0,2,t.FLOAT,!1,0,0);function U(l,v,{filter:p=t.LINEAR,wrap:h=t.CLAMP_TO_EDGE}={}){const S=t.createTexture();return t.bindTexture(t.TEXTURE_2D,S),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,l,v,0,t.RGBA,t.UNSIGNED_BYTE,null),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,p),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,p),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,h),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,h),S}function M(l,{filter:v=t.LINEAR,wrap:p=t.CLAMP_TO_EDGE,mip:h=!1}={},S=t.createTexture()){return t.bindTexture(t.TEXTURE_2D,S),t.pixelStorei(t.UNPACK_FLIP_Y_WEBGL,!1),t.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,t.RGBA,t.UNSIGNED_BYTE,l),h&&t.generateMipmap(t.TEXTURE_2D),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,h?t.LINEAR_MIPMAP_LINEAR:v),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,v),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,p),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,p),S}function F(l,v,p=1){const h=t.createFramebuffer();t.bindFramebuffer(t.FRAMEBUFFER,h);const S=[];for(let R=0;R<p;R++){const A=U(l,v);t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0+R,t.TEXTURE_2D,A,0),S.push(A)}return t.drawBuffers(S.map((R,A)=>t.COLOR_ATTACHMENT0+A)),{f:h,t:S,w:l,h:v}}function z(l){l.t.forEach(v=>t.deleteTexture(v)),t.deleteFramebuffer(l.f)}const N=Cn(t);function K(l,v,p,h){const S=p?p.w:e.width,R=p?p.h:e.height,A=v.u;t.useProgram(v.p),t.bindFramebuffer(t.FRAMEBUFFER,p?p.f:null),t.viewport(0,0,S,R);let b=0;const u={t(E,L){A[E]!=null&&(t.activeTexture(t.TEXTURE0+b),t.bindTexture(t.TEXTURE_2D,L),t.uniform1i(A[E],b),b++)},f(E,...L){const W=A[E];W!=null&&(L.length===1?t.uniform1f(W,L[0]):L.length===2?t.uniform2f(W,L[0],L[1]):L.length===3?t.uniform3f(W,L[0],L[1],L[2]):t.uniform4f(W,L[0],L[1],L[2],L[3]))},i(E,L){A[E]!=null&&t.uniform1i(A[E],L)},fv(E,L,W){const B=A[E];if(B==null)return;const $=new Float32Array(L);W===1?t.uniform1fv(B,$):W===2?t.uniform2fv(B,$):t.uniform3fv(B,$)},m2(E,L){A[E]!=null&&t.uniformMatrix2fv(A[E],!1,new Float32Array(L))},iv(E,L){A[E]!=null&&t.uniform1iv(A[E],new Int32Array(L))}};u.f("uRes",S,R),h&&h(u);const g=N.mode==="off"?null:N.before(l,{w:S,h:R,att:p?p.t.length:1});t.drawArrays(t.TRIANGLES,0,3),N.mode!=="off"&&N.after(l,g)}const ee=M(o.green,{wrap:t.REPEAT}),X={b:M(o.exBlack,{wrap:t.REPEAT,mip:!0}),bs:[o.exBlack.width,o.exBlack.height],r:M(o.exRed,{wrap:t.REPEAT,mip:!0}),rs:[o.exRed.width,o.exRed.height],lut:M(o.exLut)},k=M(ia("fib11",()=>kr(11)),{wrap:t.REPEAT,mip:!0}),Ae=M(ia("inc23",()=>Mr(23)),{wrap:t.REPEAT,mip:!0}),H=l=>{l.t("uExB",X.b),l.t("uExR",X.r),l.t("uExLut",X.lut),l.f("uExBSize",X.bs[0],X.bs[1]),l.f("uExRSize",X.rs[0],X.rs[1]),l.f("uExPxMm",vn)};let G=null,se=null;const J=()=>({gl:t,compile:i,run:K,target:F,freeTarget:z,texFrom:M,greenTex:ee,fibTex:k,PR:{prep:w.prep,blur:w.blur,scan:w.scan}}),Re=F(1089,33,2);let ae="";const Ee=t.createTexture();let ye=0,xe=0,ve=null,Be=0,ke=0;function ie(l,v){if(l===Be&&v===ke)return;Be=l,ke=v,ve&&Object.values(ve).forEach(z);const p=Math.max(1,l>>2),h=Math.max(1,v>>2);ve={prep:F(l,v),sep:F(l,v,2),tmp:F(l,v,2),loc:F(l,v,2),qtmp:F(p,h,2),sol:F(p,h,2),scr:F(l,v,2),cov:F(l,v,2),comp:F(l,v),out:F(l,v)},e.width=l,e.height=v}const D=t.getExtension("EXT_disjoint_timer_query_webgl2");let _=null;function Q(){if(!D||!_||!t.getQueryParameter(_,t.QUERY_RESULT_AVAILABLE))return;t.getParameter(D.GPU_DISJOINT_EXT)||(j.gpuMs=t.getQueryParameter(_,t.QUERY_RESULT)/1e6),t.deleteQuery(_),_=null}const j={canvas:e,gl:t,lastMs:0,width:0,height:0,gpuMs:null,lastUploadMs:0,lastMipMs:0,profiler:N,lastVariants:"",setSource(l,v=!0){ye=l.width,xe=l.height;const p=performance.now();M(l,{},Ee);const h=performance.now();v&&(t.bindTexture(t.TEXTURE_2D,Ee),t.generateMipmap(t.TEXTURE_2D),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR_MIPMAP_LINEAR)),j.lastUploadMs=h-p,j.lastMipMs=performance.now()-h},invalidateLut(){ae=""},trim(){ve&&Object.values(ve).forEach(z),ve=null,Be=ke=0,G?.trim(),se?.trim(),e.width=e.height=1},present(){if(!ve)return;const l=ve;K("PRESENT",d(yr),null,v=>{v.t("uT",l.out.t[0])})},finish(){t.bindFramebuffer(t.FRAMEBUFFER,null),t.readPixels(0,0,1,1,t.RGBA,t.UNSIGNED_BYTE,new Uint8Array(4))},destroy(){t.getExtension("WEBGL_lose_context")?.loseContext()},ready(l="riso",v=0,...p){if(!r||!Qo())return!0;const h=l==="xerox"?(G??=Jo(J())).programs(v):l==="stencil"?(se??=ta(J())).programs():p.flatMap(R=>Object.values(O(R))),S=l==="riso"?T():[w.prep,w.blur,w.scan];if(s.length){const R=s.splice(0);f++,qn(Vo,R.map(A=>A[0])).then(()=>{f--,R.forEach(A=>A[1]()),q()})}if(f)return!1;if(C){if(t.getSyncParameter(C,t.SYNC_STATUS)!==t.SIGNALED)return!1;t.deleteSync(C),C=null}return S.every(R=>R.done())&&h.every(R=>R.done())},render(l,v={}){const p=Object.assign({},Bn,l),h=v.preview??0,S=!!v.lossless||h!==0,R=!!(h&ko),A=(x,Ve)=>h&x?"preview":S&&Ve?"lossless":"lab";j.lastVariants=`screen:${R?"light":A(ra,!1)} spread:${A(aa,!0)} scan:${A(na,!1)}`;const b=performance.now();Q(),N.mode!=="off"&&N.frameStart();const u=D&&!_&&N.mode!=="timer"?t.createQuery():null;u&&t.beginQuery(D.TIME_ELAPSED_EXT,u);let g=Math.round(p.printW*p.pxmm),E=Math.round(g*xe/ye);const L=Math.min(n,6144);if(Math.max(g,E)>L){const x=L/Math.max(g,E);g=Math.round(g*x),E=Math.round(E*x)}const W=l.tech==="xerox"||l.tech==="stencil";W&&(g=Math.max(4,g&-4),E=Math.max(4,E&-4)),ie(g,E),j.width=g,j.height=E;const B=ve;if(W){const x={prep:B.prep,qtmp:B.qtmp,comp:B.comp,out:B.out};return l.tech==="stencil"?(se??=ta(J())).render(l,x,Ee,ye,xe,g,E,!!v.toTexture,R):(G??=Jo(J())).render(l,x,Ee,ye,xe,g,E,!!v.toTexture,R),j.lastVariants=(l.tech??"xerox")+(R?" light":""),u&&(t.endQuery(D.TIME_ELAPSED_EXT),_=u),t.flush(),j.lastMs=performance.now()-b,j}T();const $=g/p.printW,Y=_e(te(p.paper)),ne=Math.min(it,p.inks.length),ge=p.inks.concat(Array(it).fill("#000000")).slice(0,it),ce=p.opac.concat(Array(it).fill(.15)).slice(0,it),le=[];for(let x=0;x<it;x++)le.push(..._e(te(Ht(ge[x]))));const Le=ge.map(x=>oe(te(Ht(x)))[0]<.42?0:1),pe=JSON.stringify([ge,ce,ne,p.paper,p.inkCost,p.pair]);pe!==ae&&(K("LUT",w.lut,Re,x=>{x.fv("uInk",le,3),x.i("uN",ne),x.f("uPaper",...Y),x.f("uMu",p.inkCost*.25)}),ae=pe),K("PREP",w.prep,B.prep,x=>{x.t("uSrc",Ee),x.f("uSrcRes",ye,xe),x.f("uSmoothPx",p.smooth*ye/p.printW),x.f("uSrcPaper",...p.srcPaper),x.f("uPaper",...Y)});const be=vt(p.seed*7919+13),Ge=[],Xe=[];for(let x=0;x<it;x++){const Ve=(be()*2-1)*p.rot*Math.PI/180,ue=1+(be()*2-1)*p.scl/1e3,Ye=Math.cos(Ve)*ue,st=Math.sin(Ve)*ue;Ge.push(Ye,st,-st,Ye);const de=be()*Math.PI*2,Wo=p.misreg*Math.sqrt(be());Xe.push(Math.cos(de)*Wo,Math.sin(de)*Wo)}K("SEP0",w.sep0,B.tmp,x=>{x.t("uPrep",B.prep.t[0]),x.t("uSetA",Re.t[0]),x.t("uSetB",Re.t[1]),x.i("uN",ne),x.f("uMinDot",p.minDot)});const He=Math.max(.2,p.misreg*.9+.12),re=Math.max(.3,He*$/4);K("BLUR fill ¼ H",w.blur,B.qtmp,x=>{x.t("uTexA",B.tmp.t[0]),x.t("uTexB",B.tmp.t[1]),x.f("uDir",1,0),x.f("uSig",re)}),K("BLUR fill ¼ V",w.blur,B.sol,x=>{x.t("uTexA",B.qtmp.t[0]),x.t("uTexB",B.qtmp.t[1]),x.f("uDir",0,1),x.f("uSig",re)}),K("FILL",w.fill,B.loc,x=>{x.t("uRawA",B.tmp.t[0]),x.t("uRawB",B.tmp.t[1]),x.t("uWA",B.sol.t[0]),x.t("uWB",B.sol.t[1]),x.i("uN",ne),x.f("uFill",p.fill)}),K("WARP",w.sep,B.sep,x=>{x.f("uPxMm",$),x.t("uSA",B.loc.t[0]),x.t("uSB",B.loc.t[1]),x.i("uN",ne),x.f("uCtr",p.printW/2,E/$/2),x.m2("uM",Ge),x.fv("uT",Xe,2)});const Ne=(x,Ve,ue,Ye,st)=>{K(`BLUR ${x} H`,w.blur,ue,de=>{de.t("uTexA",Ve.t[0]),de.t("uTexB",Ve.t[1]),de.f("uDir",1,0),de.f("uSig",st)}),K(`BLUR ${x} V`,w.blur,Ye,de=>{de.t("uTexA",ue.t[0]),de.t("uTexB",ue.t[1]),de.f("uDir",0,1),de.f("uSig",st)})};Ne("loc",B.sep,B.tmp,B.loc,.22*$),Ne("sol ¼",B.sep,B.qtmp,B.sol,1.5*$/4);const je=O(v);return K("SCREEN",je.screen,B.scr,x=>{H(x),x.f("uPxMm",$),x.f("uSeed",p.seed),x.t("uSepA",B.sep.t[0]),x.t("uSepB",B.sep.t[1]),x.t("uSolA",B.sol.t[0]),x.t("uSolB",B.sol.t[1]),x.t("uLocA",B.loc.t[0]),x.t("uLocB",B.loc.t[1]),x.t("uGreen",ee),x.i("uN",ne),x.i("uMode",+p.screen),x.f("uGrain",p.grain),x.f("uLoad",p.inkLoad),x.f("uLpi",p.lpi),x.f("uMottle",p.mottle),x.f("uStarve",p.starve),x.f("uTexAmp",p.texAmp),x.f("uStreak",p.streak),x.f("uSolidLv",p.solidLv),x.fv("uExSel",Le,1),x.f("uTrap",p.trap)}),K("SPREAD",je.spread,B.cov,x=>{H(x),x.f("uPxMm",$),x.f("uSeed",p.seed),x.t("uScrA",B.scr.t[0]),x.t("uScrB",B.scr.t[1]),x.t("uSepA",B.sep.t[0]),x.t("uSepB",B.sep.t[1]),x.t("uLocA",B.loc.t[0]),x.t("uLocB",B.loc.t[1]),x.i("uN",ne),x.f("uBleedPx",p.bleed*$),x.f("uGain",p.gain),x.f("uEdge",p.edge),x.f("uSolidLv",p.solidLv),x.fv("uExSel",Le,1)}),K("COMPOSE",w.compose,B.comp,x=>{H(x),x.f("uPxMm",$),x.f("uSeed",p.seed),x.t("uCovA",B.cov.t[0]),x.t("uCovB",B.cov.t[1]),x.t("uSolA",B.sol.t[0]),x.t("uSolB",B.sol.t[1]),x.f("uStarve",p.starve),x.t("uFib",k),x.t("uInc",Ae),x.i("uN",ne),x.fv("uInk",le,3),x.fv("uOp",ce,1),x.f("uPaper",...Y),x.f("uPaperTex",p.paperTex),x.f("uFibers",p.fibers),x.f("uIncl",p.incl),x.f("uVoids",p.voids),x.f("uMottle",p.mottle),x.f("uTexAmp",p.texAmp),x.fv("uExSel",Le,1)}),K("SCAN",je.scan,v.toTexture?B.out:null,x=>{x.f("uSeed",p.seed),x.t("uComp",B.comp.t[0]),x.f("uBlurPx",p.scanBlur),x.f("uNoise",p.scanNoise),x.i("uNorm",+p.normWhite),x.f("uPaper",...Y)}),u&&(t.endQuery(D.TIME_ELAPSED_EXT),_=u),t.flush(),j.lastMs=performance.now()-b,j}};return j}const Da=new URLSearchParams(window.location.search),pt=Da.get("srdebug")==="1",Se=pt?Da:new URLSearchParams,wr=["srres","srpipe","srhold","srpreview","srprevmask"],V={preserveDrawingBuffer:Se.get("srpdb")!=="0",resScale:Math.min(1,Math.max(.25,Number(Se.get("srres"))||1)),mip:Se.get("srmip")!=="0",bypass:Se.get("srbypass")==="1",darkPaperFromBase:Se.get("srdarkpaper")==="bg",simUpload:Se.get("srsim")==="1",offscreenBack:Se.get("sroff")==="1",bitmapUpload:Se.get("srbitmap")==="1",pipe:Se.get("srpipe")==="2"?2:Se.get("srpipe")==="1"?1:0,hold:Se.get("srhold")==="1",lossless:Se.get("srlossless")!=="0",preview:Se.get("srpreview")==="1"?15:Math.max(0,Math.min(15,Number(Se.get("srprevmask"))||0)),auto:!wr.some(e=>Se.has(e)),forceLevel:Se.get("srlevel")==="preview"?"preview":Se.get("srlevel")==="full"?"full":null},Fa={preserveDrawingBuffer:!0,resScale:1,mip:!0,bypass:!1,darkPaperFromBase:!1,simUpload:!1,offscreenBack:!1,bitmapUpload:!1,pipe:0,hold:!1,lossless:!0,preview:0,auto:!0,forceLevel:null},Z={lastCallAt:0,isDark:!1,canvasW:0,canvasH:0,preset:"",speed:0,offscreenFallback:!1,bitmapLagFrames:0,pipeSyncFrames:0,pipeFrames:0,heldFrames:0,animRefines:0,lastPath:"",level:""},gt={engineInfo:()=>null,profiler:()=>null,recreateEngine:()=>{}},ro=e=>{const o=e.preserveDrawingBuffer!==void 0&&e.preserveDrawingBuffer!==V.preserveDrawingBuffer,a=e.offscreenBack!==void 0&&e.offscreenBack!==V.offscreenBack;Object.assign(V,e),(o||a)&&gt.recreateEngine()},la=5,ca=30,Sr=12,Pr=300,Ar=125,Mo=new Map;let We=null,Wt="";const Ca=(e,o)=>`${e}×${o}`;function Er(e,o){if(V.forceLevel)return xo(V.forceLevel==="preview"),V.forceLevel;const a=Mo.get(Ca(e,o));return a?(xo(a==="preview"),a):"detect"}function ua(e,o,a,t){const n=Ca(e,o);if((!We||We.size!==n)&&(We={size:n,seen:0,samples:[]}),++We.seen>la+3*ca&&!We.samples.length){Mo.set(n,"full"),We=null,Wt=`${n}: sin medida (${t}) → full`;return}if(We.seen<=la||a===null||(We.samples.push(a),We.samples.length<ca))return;const r=[...We.samples].sort((c,d)=>c-d),m=r[r.length>>1],i=m>Sr?"preview":"full";Mo.set(n,i),We=null,Wt=`${n}: coste p50 ${m.toFixed(1)} ms (${t}) → ${i}`,xo(i==="preview"),pt&&console.info(`[SuperRiso] quality level ${Wt}`)}const Lr=()=>Wt;let Dt=null,so=null,fa=0,jo="";function Tr(e,o,a){return!!e&&!!Dt&&o===so&&e.length===Dt.length&&e.every((n,r)=>n===Dt[r])||(fa=a,jo=o!==so?"scene":(e??[]).map((n,r)=>n===Dt?.[r]?"":r).filter(n=>n!=="").join(",")),Dt=e??null,so=o,a-fa}let ma=null,pa=0;function Rr(e,o,a){return a&&o!==ma&&(ma=o,pa++),`${(e??[]).join(",")}|${a?pa:0}`}const Br=.06,Dr=e=>{if(e.type==="text")return Math.pow(e.fontSize??40,2)*Math.max(1,e.text?.length??1)*.5;let o=1/0,a=1/0,t=-1/0,n=-1/0;for(const r of e.points)r.x<o&&(o=r.x),r.x>t&&(t=r.x),r.y<a&&(a=r.y),r.y>n&&(n=r.y);return Number.isFinite(o)?(t-o)*(n-a)+1:1},Fr=(e,o)=>{const a=Math.min(e[0],o[0]);return jt(e,o)<.12+.055*Math.max(0,Math.min(1,(.4-a)/.2))};function Cr(e,o,a,t,n,r){const m=new Map,i=new Set(o.map(s=>s*-on));for(const s of e){if(s.isEraser||!s.color||s.points.length===0||i.has(s.zIndex))continue;const f=s.color.toLowerCase();m.set(f,(m.get(f)??0)+Dr(s))}const c=oe(a),d=[];for(const[s,f]of m){if(!/^#[0-9a-f]{6}$/.test(s))continue;const y=oe(te(s));jt(y,c)>=Br&&d.push({hex:s,L:y,w:f})}if(t&&d.push({hex:t,L:oe(te(t)),w:1/0}),r){const s=[];for(const f of d.sort((y,P)=>P.w-y.w)){const y=s.find(P=>Fr(P.L,f.L));y?y.w+=f.w:s.push(f)}d.splice(0,d.length,...s)}for(;d.length>n;){let s=0,f=1,y=1/0;for(let T=0;T<d.length;T++)for(let C=T+1;C<d.length;C++){const O=jt(d[T].L,d[C].L);O<y&&(y=O,s=T,f=C)}const[P,w]=d[s].w>=d[f].w?[s,f]:[f,s];d[P].w+=d[w].w,d.splice(w,1)}return d.sort((s,f)=>f.w-s.w)}function _r(e,o,a,t,n,r,m){let i;if(a==="cmyk")i=En.slice();else{const c=Cr(e,o,n,r,Math.min(it,t),m&&a==="own");if(a==="own")i=c.map(d=>["",d.hex]);else{const d=An.filter(f=>f[0]!=="White"),s=new Set;i=[];for(const f of c){const y=Rn(d,te(f.hex),s);y&&(s.add(y[0]),i.push(y))}}}return i.length||(i=[["Black","#000000"]]),i.sort((c,d)=>oe(te(Ht(d[1])))[0]-oe(te(Ht(c[1])))[0]),{inks:i.map(c=>c[1]),names:i.map(c=>c[0]),opac:i.map(c=>Tn(c[0],c[1])),srcPaper:n}}let Mt=null;function _a(e,o,a,t,n,r=!1){const m=`${a.inkSet}|${a.maxInks}|${t.join(",")}|${n}|${+r}`;if(Mt&&Mt.shapes===e&&Mt.hidden===o&&Mt.key===m)return Mt.inks;const i=_r(e,o,a.inkSet,a.maxInks,t,n,r);return Mt={shapes:e,hidden:o,key:m,inks:i},i}const qr=(e,o)=>{const a=(e[0]-o[0])*.6,t=e[1]-o[1],n=e[2]-o[2];return a*a+t*t+n*n};function qa(e,o,a,t,n){const r=oe(t);return _a(o,a,{...e,inkSet:"own",maxInks:8},t,n).inks.filter(m=>{const i=oe(te(m));return i[0]>.36&&Math.hypot(i[0]-r[0],i[1]-r[1],i[2]-r[2])>.08}).sort((m,i)=>{const c=oe(te(m)),d=oe(te(i));return Math.hypot(d[1],d[2])-Math.hypot(c[1],c[2])}).slice(0,6)}function Nr(e,o){const a=o.map(m=>oe(te(m))),t=[];for(const m of Object.keys(e)){const i=oe(te(m));a.forEach((c,d)=>{const s=qr(i,c);s<.012&&t.push([s,m,d])})}t.sort((m,i)=>m[0]-i[0]);const n=o.map(()=>null),r=new Set;for(const[,m,i]of t)n[i]!==null||r.has(m)||(n[i]=m,r.add(m));return n}function jr(e,o,a,t,n){const r=e.xerox,m=qa(e,o,a,t,n),i=r.what==="auto"?m.length?"color":"fill":r.what;let c,d=null;if(i==="fill")c=(r.box.length?r.box:an(r).slice(0,3)).slice(0,6).map((s,f)=>({hex:s,id:oo(s),box:f}));else{const s=m.slice(0,Math.max(1,Math.min(r.n,m.length))),f=new Set,y=Nr(r.over,s);c=s.map((P,w)=>{const T=y[w];let C=T?r.over[T]:null;if(!C)if(r.pal==="own")C=P;else{const O=oe(te(P));let q=1e9;for(const I of Ko(r)){if(f.has(I[1]))continue;const U=jt(O,oe(te(I[1])));U<q&&(q=U,C=I[1])}}return f.add(C),{hex:C,id:r.pal==="own"&&!T?void 0:oo(C),zone:P,over:T??void 0}}),d=s.slice()}if(!c.length){const s=Ko(r)[0][1];c=[{hex:s,id:oo(s)}]}return{rows:c,paint:c.map(s=>s.hex),keys:d,what:i,zones:m.length}}let wt=null;function zr(e,o,a,t,n){const r=e.xerox,m=JSON.stringify([r.what,r.pal,r.n,r.over,r.box,r.gv,r.hand,t,n]);if(wt&&wt.shapes===o&&wt.hidden===a&&wt.key===m)return wt.mk;const i=jr(e,o,a,t,n);return wt={shapes:o,hidden:a,key:m,mk:i},i}const Na=(e,o,a)=>{const t=a?1024:560,n=Math.min(1,t/Math.max(e,o));return[Math.max(8,Math.round(e*n)),Math.max(8,Math.round(o*n))]};function io(e,{keys:o,srcPaper:a,fill:t,nk:n,cover:r,seed:m}){const[i,c]=Na(e.width,e.height,t),d=document.createElement("canvas");d.width=i,d.height=c;const s=d.getContext("2d",{willReadFrequently:!0});s.fillStyle="#fff",s.fillRect(0,0,i,c),s.drawImage(e,0,0,i,c);const f=s.getImageData(0,0,i,c).data,y=oe(a),P=new Int8Array(i*c).fill(-1),w=i*c;if(t){const l=new Uint8Array(w);for(let b=0;b<w;b++){const u=oe([f[b*4]/255,f[b*4+1]/255,f[b*4+2]/255]);l[b]=y[0]-u[0]>.14?1:0}const v=new Uint8Array(l);for(let b=0;b<c;b++)for(let u=0;u<i;u++){if(!l[b*i+u])continue;const g=b*i+u;u>0&&(v[g-1]=1),u<i-1&&(v[g+1]=1),b>0&&(v[g-i]=1),b<c-1&&(v[g+i]=1)}const p=new Int32Array(w).fill(-1),h=new Int32Array(w),S=vt((m|0)*977+13);let R=0;const A=Math.max(6,w*12e-5);for(let b=0;b<w;b++){if(v[b]||p[b]>=0)continue;let u=0;h[u++]=b,p[b]=R;const g=[];let E=!1;for(;u;){const $=h[--u];g.push($);const Y=$%i,ne=$/i|0;(Y===0||ne===0||Y===i-1||ne===c-1)&&(E=!0),Y>0&&!v[$-1]&&p[$-1]<0&&(p[$-1]=R,h[u++]=$-1),Y<i-1&&!v[$+1]&&p[$+1]<0&&(p[$+1]=R,h[u++]=$+1),ne>0&&!v[$-i]&&p[$-i]<0&&(p[$-i]=R,h[u++]=$-i),ne<c-1&&!v[$+i]&&p[$+i]<0&&(p[$+i]=R,h[u++]=$+i)}R++;const L=S(),W=S();if(g.length<A||E&&g.length>w*.05||L>r)continue;const B=Math.min(n-1,Math.floor(W*n));for(const $ of g)P[$]=B}for(let b=0;b<3;b++){const u=new Int8Array(P);for(let g=0;g<c;g++)for(let E=0;E<i;E++){const L=g*i+E;if(u[L]>=0||!v[L])continue;const W=E>0&&u[L-1]>=0?u[L-1]:E<i-1&&u[L+1]>=0?u[L+1]:g>0&&u[L-i]>=0?u[L-i]:g<c-1&&u[L+i]>=0?u[L+i]:-1;W>=0&&(P[L]=W)}}}else{const l=o.map(v=>oe(te(v)));for(let v=0;v<w;v++){const p=oe([f[v*4]/255,f[v*4+1]/255,f[v*4+2]/255]),h=Math.hypot(p[0]-y[0],p[1]-y[1],p[2]-y[2]),S=Math.hypot(p[1],p[2]);if(!(h>.08&&(p[0]>.32||S>.12)))continue;let R=-1,A=1e9;for(let b=0;b<l.length;b++){const u=(l[b][0]-p[0])*.6,g=l[b][1]-p[1],E=l[b][2]-p[2],L=u*u+g*g+E*E;L<A&&(A=L,R=b)}A<.045&&(P[v]=R)}}let T=null;if(t){T=document.createElement("canvas"),T.width=i,T.height=c;const l=T.getContext("2d"),v=l.createImageData(i,c);for(let p=0;p<w;p++)v.data[p*4]=(P[p]+1)*36,v.data[p*4+3]=255;l.putImageData(v,0,0)}const C=new Int32Array(w).fill(-1),O=s.createImageData(i,c),q=new Int32Array(w);for(let l=0;l<w;l++)O.data[l*4]=255,O.data[l*4+1]=128,O.data[l*4+2]=0,O.data[l*4+3]=255;let I=0;const U=[];for(let l=0;l<w;l++){if(P[l]<0||C[l]>=0)continue;const v=P[l];let p=0;q[p++]=l,C[l]=I;const h=[];let S=0,R=0,A=0,b=0,u=0,g=0;for(;p;){const re=q[--p];h.push(re);const Ne=re%i,je=re/i|0;S++,R+=Ne,A+=je,b+=Ne*Ne,u+=je*je,g+=Ne*je,Ne>0&&P[re-1]===v&&C[re-1]<0&&(C[re-1]=I,q[p++]=re-1),Ne<i-1&&P[re+1]===v&&C[re+1]<0&&(C[re+1]=I,q[p++]=re+1),je>0&&P[re-i]===v&&C[re-i]<0&&(C[re-i]=I,q[p++]=re-i),je<c-1&&P[re+i]===v&&C[re+i]<0&&(C[re+i]=I,q[p++]=re+i)}if(I++,U.push(S),S<6)continue;const E=R/S,L=A/S,W=b/S-E*E,B=u/S-L*L,$=g/S-E*L,Y=.5*Math.atan2(2*$,W-B),ne=W+B,ge=W*B-$*$,ce=Math.sqrt(Math.max(0,ne*ne/4-ge)),le=ne/2+ce,Le=Math.max(1e-6,ne/2-ce),pe=Math.sqrt(Le/le),be=Math.max(0,Math.min(1,(.62-pe)/.3)),Ge=Math.round(127.5+127.5*Math.cos(2*Y)),Xe=Math.round(127.5+127.5*Math.sin(2*Y)),He=Math.round(255*be);for(const re of h)O.data[re*4]=Ge,O.data[re*4+1]=Xe,O.data[re*4+2]=He}const M=i+1>>1,F=c+1>>1,z=M*F,N=Math.max(1,Math.min(6,t?n:o.length)),K=Math.max(6,Math.round(w*4e-4)),ee=document.createElement("canvas");ee.width=3*M,ee.height=N*F;const X=ee.getContext("2d"),k=X.createImageData(3*M,N*F),Ae=k.data,H=255<<16|32768,G=new Int32Array(z),se=new Int16Array(z),J=new Int16Array(z),Re=new Float32Array(z),ae=new Uint8Array(z),Ee=new Uint8Array(z),ye=8,xe=new Uint32Array(Ae.buffer),ve=l=>(255<<24|(l&255)<<16|(l>>8&255)<<8|l>>16)>>>0,Be=ve(H),ke=(255<<24|240)>>>0,ie=new Array(N).fill(M),D=new Array(N).fill(-1),_=new Array(N).fill(F),Q=new Array(N).fill(-1);for(let l=0,v=0;l<c;l++)for(let p=0;p<i;p++,v++){const h=P[v];if(h<0||h>=N)continue;const S=p>>1,R=l>>1;S<ie[h]&&(ie[h]=S),S>D[h]&&(D[h]=S),R<_[h]&&(_[h]=R),R>Q[h]&&(Q[h]=R)}const j=l=>O.data[l*4]<<16|O.data[l*4+1]<<8|O.data[l*4+2];for(let l=0;l<N;l++){for(let b=0;b<F;b++){const u=(l*F+b)*3*M;xe.fill(Be,u,u+2*M),xe.fill(ke,u+2*M,u+3*M)}if(D[l]<0)continue;const v=Math.max(0,ie[l]-ye),p=Math.min(M-1,D[l]+ye),h=Math.max(0,_[l]-ye),S=Math.min(F-1,Q[l]+ye);let R=!1;for(let b=h;b<=S;b++)for(let u=v;u<=p;u++){const g=b*M+u;G[g]=-1,Re[g]=1e9,ae[g]=0;for(let E=0;E<4&&G[g]<0;E++){const L=2*u+(E&1),W=2*b+(E>>1);if(L>=i||W>=c)continue;const B=W*i+L;P[B]===l&&U[C[B]]>=K&&(G[g]=j(B),se[g]=u,J[g]=b,Re[g]=0,R=!0)}}if(!R)continue;const A=(b,u,g,E)=>{if(G[E]<0)return;const L=u-se[E],W=g-J[E],B=L*L+W*W;B<Re[b]&&(Re[b]=B,G[b]=G[E],se[b]=se[E],J[b]=J[E])};for(let b=h;b<=S;b++)for(let u=v;u<=p;u++){const g=b*M+u;u>v&&(A(g,u,b,g-1),b>h&&A(g,u,b,g-M-1)),b>h&&(A(g,u,b,g-M),u<p&&A(g,u,b,g-M+1))}for(let b=S;b>=h;b--)for(let u=p;u>=v;u--){const g=b*M+u;u<p&&(A(g,u,b,g+1),b<S&&A(g,u,b,g+M+1)),b<S&&(A(g,u,b,g+M),u>v&&A(g,u,b,g+M-1))}for(let b=h;b<=S;b++)for(let u=v;u<=p;u++){const g=b*M+u;(u<p&&G[g+1]!==G[g]||b<S&&G[g+M]!==G[g])&&(ae[g]=1,u<p&&(ae[g+1]=1),b<S&&(ae[g+M]=1))}for(let b=h;b<=S;b++)for(let u=v;u<=p;u++){let g=0;for(let E=-3;E<=3&&!g;E++){const L=u+E;L>=v&&L<=p&&(g=ae[b*M+L])}Ee[b*M+u]=g}for(let b=h;b<=S;b++)for(let u=v;u<=p;u++){let g=0;for(let E=-3;E<=3&&!g;E++){const L=b+E;L>=h&&L<=S&&(g=Ee[L*M+u])}ae[b*M+u]=g}for(let b=h;b<=S;b++)for(let u=v;u<=p;u++){const g=b*M+u,E=G[g]>=0?G[g]:H;let L=E,W=4;if(ae[g]&&G[g]>=0){let $=1e9;for(let Y=-3;Y<=3;Y++)for(let ne=-3;ne<=3;ne++){const ge=u+ne,ce=b+Y;if(ge<v||ce<h||ge>p||ce>S)continue;const le=ce*M+ge;if(G[le]===E||G[le]<0)continue;const Le=se[g]-u,pe=J[g]-b,be=se[le]-u,Ge=J[le]-b,Xe=Math.hypot(se[le]-se[g],J[le]-J[g]);if(Xe<.001)continue;const He=(be*be+Ge*Ge-Le*Le-pe*pe)/(2*Xe);He<$&&($=He,L=G[le])}L!==E&&(W=Math.min(4,Math.max(0,$)))}const B=u+(l*F+b)*3*M;xe[B]=ve(E),xe[B+M]=ve(L),xe[B+2*M]=(255<<24|Math.round(W*60))>>>0}}return X.putImageData(k,0,0),ee.__srOriRows=N,{ori:ee,ids:T}}const ja=300;let Oe=null,wo=0,lo=!1;const St=document.createElement("canvas"),Ir=e=>{typeof requestIdleCallback=="function"?requestIdleCallback(e,{timeout:ja}):setTimeout(e,0)},Or=(e,o)=>!!e.motion&&!!o.motion&&e.scene===o.scene&&e.motion.length===o.motion.length&&e.motion.every((a,t)=>a===o.motion[t]),$r=()=>wo;function Ur(e,o,a,t,n,r,m){const i=o.what==="fill",c={keys:i?[]:o.keys??o.paint,srcPaper:t,fill:i,nk:o.paint.length,cover:a.fillCover,seed:a.fillSeed};if(!n)return io(e,c);const d=JSON.stringify([i,c.keys,c.nk,i?c.cover:0,i?c.seed:0,t]),s=performance.now(),f={motion:r&&[...r],scene:m};if(!Oe||Oe.key!==d)return Oe={key:d,maps:io(e,c),at:s,sig:f},wo++,Oe.maps;if(!lo&&s-Oe.at>=ja&&!Or(f,Oe.sig)){const[y,P]=Na(e.width,e.height,i);(St.width!==y||St.height!==P)&&(St.width=y,St.height=P),St.getContext("2d").drawImage(e,0,0,y,P),lo=!0,Oe.at=s,Oe.sig=f,Ir(()=>{lo=!1,!(!Oe||Oe.key!==d)&&(Oe.maps=io(St,c),wo++)})}return Oe.maps}const So=300,Gr=200,Xr=e=>oe(te(e))[0]<.3?.995:.97;function da(e,o){const a=oe(te(e));let t=Ho(o)[0][1],n=1e9;for(const[,r]of Ho(o)){const m=oe(te(r)),i=Math.hypot(a[0]-m[0],2*(a[1]-m[1]),2*(a[2]-m[2]));i<n&&(n=i,t=r)}return t}const Wr=e=>oe(e)[0]>.8?e:[1,1,1];function Kr(e,o,a){const t=(e.dark-.5)*.5,n=c=>Math.max(.03,Math.min(.95,c));let r=[],m=null;if(e.mode==="tone"){const c=e.n;r=a(c).map((s,f)=>({kind:0,thr:n(s-t),hex:nn[c][f]})),e.accent&&o.length&&(m=o[0],r.push({kind:3,hex:e.colors==="own"?o[0]:da(o[0],e.sg)}))}else r=o.slice(0,e.n).sort((d,s)=>oe(te(s))[0]-oe(te(d))[0]).map(d=>({kind:1,key:d,hex:e.colors==="own"?d:da(d,e.sg)})),r.push({kind:2,thr:n(Math.max(.5,a(2)[1])-t),hex:"#161616"});return e.manual.length===r.length&&r.forEach((c,d)=>{c.hex=e.manual[d]}),r.forEach(c=>{c.op=Xr(c.hex)}),r.map((c,d)=>d).filter(c=>r[c].kind!==3).slice(-3).forEach((c,d)=>{r[c].ch=d}),{layers:r,accKey:m}}const co=new Map;let xt=null,Ut=null,ha=0;const Po=e=>e?[...e]:null;function Hr(e,o){const a=Po(e);return(!a||!Ut||a.length!==Ut.length||a.some((t,n)=>t!==Ut[n]))&&(Ut=a,ha=o),!!a&&o-ha>=Gr}let Pe=null,Gt=null,uo=!1,Ao=0;const Pt=document.createElement("canvas"),Vr=e=>{typeof requestIdleCallback=="function"?requestIdleCallback(e,{timeout:So}):setTimeout(e,0)},Yr=()=>Ao;function Qr(e,o,a,t){const n=Wr(e.srcPaper),r=performance.now(),m=e.isLive?Hr(e.motion,r):!0,i=qa(e.settings,e.shapes,e.hidden,e.srcPaper,e.darkBase);if(e.isLive&&m){const T=Po(e.motion);(!xt||xt.scene!==e.scene||!T||!xt.cam||T.some((O,q)=>O!==xt.cam[q]))&&(!xt||r-xt.at>=So)&&(co.clear(),xt={scene:e.scene,cam:T,at:r})}const c=T=>{const C=`${T}|${n.join(",")}|${e.bg.join(",")}`;let O=co.get(C);return O||(O=pr(o,n,T,e.bg),co.set(C,O)),O},{layers:d,accKey:s}=Kr(e.s,i,c),f={layers:d,accKey:s,cut:a.cut,bridges:!!a.bridges,bridgeMm:a.bridgeMm,drips:a.drips,dripLen:a.dripLen,dripW:a.dripW,splat:a.splat,splatSize:a.splatSize,cloud:a.cloud,cloudMm:a.cloudMm,seed:t,printW:a.printW,srcPaper:n};if(!e.isLive)return{layers:d,accKey:s,maps:ea(o,f),srcPaper:n};const y=JSON.stringify([d.map(T=>[T.kind,T.thr,T.key,T.ch]),s,f.cut,f.bridges,f.drips,f.splat,f.cloud,t,f.printW,n]),P=Po(e.motion),w=!Pe||Pe.key!==y||Pe.scene!==e.scene||!P||!Pe.cam||P.some((T,C)=>T!==Pe.cam[C]);if(w&&(m||!Pe||Pe.key!==y)&&!uo&&(!Pe||r-Pe.at>=So)){const T=Math.min(1,1024/Math.max(o.width,o.height)),C=Math.max(8,Math.round(o.width*T)),O=Math.max(8,Math.round(o.height*T));(Pt.width!==C||Pt.height!==O)&&(Pt.width=C,Pt.height=O),Pt.getContext("2d").drawImage(o,0,0,C,O),uo=!0;const q=e.scene;Pe&&(Pe.at=r),Vr(()=>{uo=!1,Pe={key:y,maps:ea(Pt,f),at:performance.now(),cam:P,scene:q},Ao++})}return Pe?m&&!w?{layers:d,accKey:s,maps:Pe.maps,srcPaper:n}:((!Gt||Gt.src!==Pe.maps)&&(Gt={src:Pe.maps,maps:{drip:null,bridge:null,cloud:Pe.maps.cloud}},Ao++),{layers:d,accKey:s,maps:Gt.maps,srcPaper:n}):{layers:d,accKey:s,maps:null,srcPaper:n}}const Zr=2400,Jr=240,zt={interval:[],total:[],flat:[],upload:[],mip:[],render:[],back:[],gpu:[],bitmapWait:[]};function ot(e,o){const a=zt[e];a.push(o),a.length>Zr&&a.shift()}function ze(e,o,a){const t=zt[e].slice(-a);if(t.length===0)return null;const n=[...t].sort((r,m)=>r-m);return n[Math.min(n.length-1,Math.floor(o*n.length))]}function zo(e=Jr){const o=zt.interval.slice(-e),a=o.length?o.reduce((t,n)=>t+n,0)/o.length:null;return{samples:o.length,fps:a?1e3/a:null,frameP50:ze("interval",.5,e),frameP95:ze("interval",.95,e),totalP50:ze("total",.5,e),totalP95:ze("total",.95,e),flatP50:ze("flat",.5,e),uploadP50:ze("upload",.5,e),uploadP95:ze("upload",.95,e),mipP50:ze("mip",.5,e),renderP50:ze("render",.5,e),backP50:ze("back",.5,e),bitmapWaitP50:ze("bitmapWait",.5,e),gpuP50:ze("gpu",.5,e),gpuP95:ze("gpu",.95,e)}}function za(){for(const e of Object.keys(zt))zt[e].length=0}let At=null,Ft=null,ut=null,ft=null,nt=null,Ia="",Eo="";function Oa(e){Ia=e}function fo(e){Eo=e,ut&&(ut.textContent=e,ut.style.display=e?"block":"none")}function va(e){nt&&(nt.disabled=e,nt.style.opacity=e?".5":"1")}const $e=(e,o=1)=>e===null?"–":e.toFixed(o),Lo=e=>{Object.assign(e.style,{minHeight:"44px",minWidth:"88px",padding:"0 14px",border:"1px solid rgba(255,255,255,.5)",borderRadius:"8px",background:"rgba(80,80,80,.9)",color:"#fff",font:"600 13px system-ui, sans-serif",cursor:"pointer",touchAction:"manipulation"})};function es(e){if(!ft)return;ft.textContent="";const o=document.createElement("textarea");o.value=e,o.readOnly=!0,o.rows=22,o.wrap="off",Object.assign(o.style,{width:"min(560px, 90vw)",font:"10px/1.3 ui-monospace, Menlo, Consolas, monospace",background:"rgba(0,0,0,.8)",color:"#fff",border:"1px solid #888",borderRadius:"6px",padding:"6px"});const a=document.createElement("div");a.style.display="flex",a.style.gap="8px",a.style.marginTop="6px";const t=document.createElement("div");t.style.cssText="font:11px system-ui;color:#ccc;align-self:center";const n=document.createElement("button");n.textContent="Copiar",Lo(n),n.onclick=async()=>{try{await Promise.race([navigator.clipboard.writeText(e),new Promise((m,i)=>setTimeout(()=>i(new Error("timeout")),1500))]),t.textContent="Copiado ✓"}catch{o.focus(),o.select(),t.textContent="No se pudo copiar: texto seleccionado, copia a mano"}};const r=document.createElement("button");r.textContent="Cerrar",Lo(r),r.onclick=()=>{ft&&(ft.textContent="")},a.append(n,r,t),ft.append(o,a)}function ts(e){At||typeof document>"u"||(At=document.createElement("div"),At.setAttribute("data-superriso-overlay",""),Object.assign(At.style,{position:"fixed",left:"8px",bottom:"8px",zIndex:"9999",pointerEvents:"none",display:"flex",flexDirection:"column",gap:"6px",alignItems:"flex-start"}),ft=document.createElement("div"),ft.style.pointerEvents="auto",ut=document.createElement("div"),Object.assign(ut.style,{display:"none",font:"600 12px system-ui, sans-serif",color:"#fff",background:"rgba(160,0,200,.85)",padding:"4px 8px",borderRadius:"4px"}),nt=document.createElement("button"),nt.textContent="Medir",Lo(nt),nt.style.pointerEvents="auto",nt.onclick=e,Ft=document.createElement("div"),Object.assign(Ft.style,{font:"10px/1.35 ui-monospace, Menlo, Consolas, monospace",color:"#fff",background:"rgba(0,0,0,0.55)",padding:"4px 6px",borderRadius:"4px",whiteSpace:"pre"}),At.append(ft,ut,nt,Ft),document.body.appendChild(At),setInterval(()=>{if(!Ft)return;const o=zo();Ft.textContent=`${Ia}
fps ${$e(o.fps)} · frame p50 ${$e(o.frameP50)} p95 ${$e(o.frameP95)} ms
SR p50 ${$e(o.totalP50)} p95 ${$e(o.totalP95)} ms (aplanado ${$e(o.flatP50)} · subida ${$e(o.uploadP50)} · mip ${$e(o.mipP50)} · motor ${$e(o.renderP50)} · vuelta ${$e(o.backP50)})
GPU motor p50 ${$e(o.gpuP50)} p95 ${$e(o.gpuP95)} ms`,Eo&&ut&&(ut.textContent=Eo)},500))}const Ot=(()=>{try{if(typeof OffscreenCanvas>"u")return!1;const o=new OffscreenCanvas(1,1).getContext("webgl2");return o?(o.getExtension("WEBGL_lose_context")?.loseContext(),!0):!1}catch{return!1}})();function $a(e){return e&&Ot?new OffscreenCanvas(1,1):document.createElement("canvas")}const Io=e=>typeof OffscreenCanvas<"u"&&e instanceof OffscreenCanvas,Oo=()=>{const e=document.createElement("canvas");return{canvas:e,ctx:e.getContext("2d")}},Qe=Oo(),To=Oo();function Et(e,o,a,t,n,r){const{canvas:m,ctx:i}=e;return(m.width!==a||m.height!==t)&&(m.width=a,m.height=t),i.setTransform(1,0,0,1,0,0),i.globalAlpha=1,i.globalCompositeOperation="source-over",i.fillStyle=n,i.fillRect(0,0,a,t),i.globalCompositeOperation=r?"source-over":"multiply",i.imageSmoothingEnabled=!0,i.imageSmoothingQuality="medium",i.drawImage(o,0,0,a,t),i.globalCompositeOperation="source-over",m}let Fe=null,mo=!1,ga=0;function os(e,o,a){ga++;const t=ga;let n=null;if(Fe&&Fe.bmp.width===o&&Fe.bmp.height===a?n={bmp:Fe.bmp,lag:t-Fe.frame}:Fe&&Fe.bmp.close(),Fe=null,!mo){mo=!0;const r=performance.now();createImageBitmap(e).then(m=>{ot("bitmapWait",performance.now()-r),Fe&&Fe.bmp.close(),Fe={bmp:m,frame:t}}).catch(()=>{}).finally(()=>{mo=!1})}return n}function as(){Fe&&Fe.bmp.close(),Fe=null}function yt(e,o,a,t,n,r,m){e.save();try{e.setTransform(1,0,0,1,0,0),e.globalAlpha=1,e.globalCompositeOperation="copy",e.imageSmoothingEnabled=!m,a>n&&(e.imageSmoothingQuality="high"),e.drawImage(o,0,0,a,t,0,0,n,r)}finally{e.restore()}}function Vt(e,o,a,t,n,r,m){const i=Io(o)?o.transferToImageBitmap():null;try{yt(e,i??o,a,t,n,r,m)}finally{i?.close()}}const lt=Oo();let $o=!1;function Uo(e,o,a){const t=Io(e)?e.transferToImageBitmap():null;try{return(lt.canvas.width!==o||lt.canvas.height!==a)&&(lt.canvas.width=o,lt.canvas.height=a),lt.ctx.globalCompositeOperation="copy",lt.ctx.drawImage(t??e,0,0),$o=!0,lt.canvas}finally{t?.close()}}const Kt=()=>$o?lt.canvas:null,Ro=()=>{$o=!1},kt=()=>({res:1,sim:!1,preview:0,lossless:V.lossless,pipe:0,hold:!1,holdFps:12});function Ua(e,o,a){if(!V.auto)return{m:{res:V.resScale,sim:V.simUpload,preview:V.preview,lossless:V.lossless,pipe:V.pipe,hold:V.hold,holdFps:12},level:"manual"};const t=Er(e,o);return t!=="preview"?{m:kt(),level:t}:a.fullQuality?{m:{...kt(),hold:!0,holdFps:a.reprintFps||12},level:"preview·full"}:{m:{res:.5,sim:V.simUpload,preview:hr|ko,lossless:!0,pipe:1,hold:!0,holdFps:12},level:t}}const ns=e=>[`res ${e.res}`,e.sim?"sim-upload":"",e.pipe?`PIPE${e.pipe}`:"",e.hold?`HOLD ${e.holdFps}`:"",e.lossless?"LOSSLESS":"",e.preview?`PREVIEW ${e.preview}`:""].filter(Boolean).join(" · "),Ga=()=>[`pdb ${V.preserveDrawingBuffer?"on":"off"}`,`mip ${V.mip?"on":"off"}`,V.bitmapUpload?"bitmap":"",V.offscreenBack?Ot?"offscreen":"offscreen→DOM":"",V.bypass?"BYPASS":""].filter(Boolean).join(" · "),Rt={inks:null,params:null},Xa=typeof navigator<"u"&&(/iPad|iPhone|Android/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1||(navigator.deviceMemory??8)<=4),rs=Xa?2048:4096,ss=2,is=Xa?1:1.5,ls=(e,o=1,a=!0)=>Math.max(1,Math.min(rs,e/o*(a?Math.max(is,typeof window<"u"&&window.devicePixelRatio||1):ss))/e);function Yt(e,o,a,t){const{settings:n,isDarkMode:r,isPixelArt:m}=a,i=n.technique==="xerox",c=n.technique==="stencil",d=i?ls(e,a.renderScale,a.isLive):1,s=i?ar(n.xerox,e*t.res*d,n.resolution):c?lr(n.stencil,e*t.res,n.resolution):Fn(n,e*t.res),f=Math.round(240*s.pxmm);i&&(s.tex=(a.renderScale??1)*f/e);const y=Math.round(f*o/e),P=t.sim?Math.min(e,f):e,w=t.sim?Math.min(o,y):o,T=ln(r,m),C=r&&!V.darkPaperFromBase,O=C?[1,1,1]:te(T),q=i?zr(n,a.shapes,a.hiddenLayers,O,C?T:null):null;q&&a.isLive&&rn({rows:q.rows,what:q.what,zones:q.zones});const I=q?{inks:q.paint,names:q.rows.map(N=>N.id??""),opac:[],srcPaper:O}:c?{inks:[],names:[],opac:[],srcPaper:O}:_a(a.shapes,a.hiddenLayers,n,O,C?T:null,!0);a.isLive&&(Rt.inks=I);const U=[e,o,+r,+m,t.res,+t.sim,t.preview,+t.lossless,t.pipe,+V.mip,+V.offscreenBack,+V.preserveDrawingBuffer,+V.darkPaperFromBase,n.technique,d,...q?[n.resolution,JSON.stringify(n.xerox),(q.keys??[]).join(",")]:c?[n.resolution,JSON.stringify(n.stencil)]:[n.paper,n.screen,n.screenSize,n.imperfection,n.resolution],I.inks.join(",")].join("|"),M=`${U}|${q?$r():c?Yr():0}`,F=q?{x:n.xerox,mk:q,isLive:a.isLive,motion:a.motion&&[...a.motion,...a.anim??[]],scene:a.scene}:void 0,z=c?{s:n.stencil,settings:n,shapes:a.shapes,hidden:a.hiddenLayers,srcPaper:O,darkBase:C?T:null,bg:te(T),isLive:a.isLive,motion:a.motion,scene:a.scene}:void 0;return{style:s,fw:P,fh:w,base:T,srcPaper:O,inks:I,key:M,hk:U,xerox:F,stencil:z}}function Lt(e){const o=e.stencil;if(o){const n=Qr(o,(o.isLive?Qe:To).canvas,e.style,1);return o.isLive&&sn(n.layers.map(r=>({hex:r.hex,kind:r.kind}))),Rt.params={...e.style,layers:n.layers,accKey:n.accKey,maps:n.maps,srcPaper:n.srcPaper}}const a=e.xerox;if(!a)return Rt.params={...e.style,inks:e.inks.inks,names:e.inks.names,opac:e.inks.opac,srcPaper:e.srcPaper};const t=a.x.hand==="none"?null:Ur((a.isLive?Qe:To).canvas,a.mk,a.x,e.srcPaper,a.isLive,a.motion,a.scene);return Rt.params={...e.style,markers:a.mk.paint,keys:a.mk.keys,regionMap:t?.ids??null,orientMap:t?.ori??null,srcPaper:e.srcPaper}}const eo=e=>e%9999+1,Bt=e=>Math.floor(performance.now()*e/1e3);function Qt(e){const o=e.settings.reprintFps;if(!o)return 0;const a=e.exportFrame;return a?Math.floor(a.index*o/a.fps):Bt(o)}const Ue=(e,o=!1)=>({lossless:e.lossless,preview:e.preview,toTexture:o});let dt=null,Zt=null;const It=new Set,Wa=e=>Ba(document.createElement("canvas"),e,{preserveDrawingBuffer:!0});function Ka(e){return dt&&dt.gl.isContextLost()&&(dt=null,It.clear()),dt??=Wa(e)}const po=()=>{Zt?.destroy(),Zt=null};function cs(e,o){const a=e.technique+Nt(e);if(!(It.has(a)&&dt&&!dt.gl.isContextLost())){It.add(a);try{Ka(o).ready(e.technique,Nt(e),Ue(kt()))}catch(t){console.warn("[SuperRiso] export engine prewarm failed",t)}}}function us(e,o){try{return It.add(e.technique+Nt(e)),Ka(o).ready(e.technique,Nt(e),Ue(kt()))}catch{return!0}}function fs(e,o,a,t,n){const r=performance.now(),m=Fo();if(m)return _t(m.kind,"export frame after a failure",void 0,!0),!1;if(!n)return _t("load","export before the textures arrived",void 0,!0),!1;const i=t.exportFrame,c=!i||i.index>=i.count-1;let d=null;try{(!i||i.index===0||Zt?.gl.isContextLost())&&po(),d=Zt??=Wa(n);const s=kt(),f=Yt(o,a,t,s),y=Et(To,e.canvas,f.fw,f.fh,f.base,t.isDarkMode);return d.setSource(y,!0),d.render({...Lt(f),seed:eo(Qt(t))},Ue(s)),d.gl.isContextLost()?(_t("context","the export engine lost its context",void 0,!0),!1):(Vt(e,d.canvas,d.width,d.height,o,a,!!f.style.crisp),pt&&console.info(`[SuperRiso] export frame ${i?`${i.index+1}/${i.count}`:"single"} ${o}×${a} → sim ${d.width}×${d.height}: ${(performance.now()-r).toFixed(1)} ms · ${d.lastVariants}`),!0)}catch(s){const f=!!d?.gl.isContextLost();return po(),dt?.destroy(),dt=null,It.clear(),_t(Ma(s,f),"exception in an export frame",s,!0),!1}finally{c&&po()}}const Bo=2e3,Ha=8e3,Do=60,xa=8,bt={...Fa,simUpload:!0,auto:!1,lossless:!1},qt=e=>new Promise(o=>setTimeout(o,e)),rt=(e,o=1)=>e===null?"–":e.toFixed(o);let ho=!1;function ms(){let o=gt.engineInfo()?.gl??null,a=null;if(o||(a=document.createElement("canvas"),o=a.getContext("webgl2")),!o)return{renderer:"sin WebGL2",maxTex:"–"};const t=o.getExtension("WEBGL_debug_renderer_info"),n=String(t?o.getParameter(t.UNMASKED_RENDERER_WEBGL):o.getParameter(o.RENDERER)),r=String(o.getParameter(o.MAX_TEXTURE_SIZE));return a&&o.getExtension("WEBGL_lose_context")?.loseContext(),{renderer:n,maxTex:r}}function ps(e,o){const a=e.s,t=a.frameP50!==null&&o!==null&&a.totalP50!==null?a.frameP50-o-a.totalP50:null,r=[[e.patch.pipe?"subida al inicio":"subida",a.uploadP50],["aplanado",a.flatP50],["mip",a.mipP50],["motor (CPU)",a.renderP50],[e.patch.pipe===2?"vuelta (al inicio, del frame anterior)":"vuelta",a.backP50]].filter(([,i])=>i!==null).sort((i,c)=>c[1]-i[1])[0],m=[];return r&&r[1]>=3&&m.push(`${r[0]} ${rt(r[1])} ms`),t!==null&&t>=3&&m.push(`fuera de nuestras etapas ${rt(t)} ms`),m.length?m.join(" + "):"sin espera apreciable"}async function ba(e){const o=gt.profiler();if(!o||e==="timer"&&!o.timerAvailable)return null;o.setMode(e);const a=performance.now();for(;performance.now()-a<8e3;){const r=o.report().find(m=>m.name==="SCAN");if(r&&r.n>=Do)break;await qt(100)}e==="timer"&&(await qt(300),o.poll());const t=o.report();o.setMode("off");const n=[...t].filter(r=>r.p50!==null).sort((r,m)=>m.p50-r.p50).map(r=>r.name);return{mode:e,lines:t.map(r=>`  ${r.name.padEnd(13)} ${`${r.info.w}×${r.info.h}`.padEnd(10)} att ${r.info.att}  p50 ${rt(r.p50,3).padStart(7)} ms  #${n.indexOf(r.name)+1}  (n=${r.n})`)}}function ds(e,o,a,t,n){const r=ms(),m=e.find(d=>d.id==="A")?.s.frameP50??null,i=gt.engineInfo(),c=[];c.push(`SUPER RISO · medición automática C2a · Diorame ${cn} · ${new Date().toISOString()}`),c.push(`UA: ${navigator.userAgent}`),c.push(`DPR ${window.devicePixelRatio} · canvas vivo ${Z.canvasW}×${Z.canvasH} · simulación (última) ${i?`${i.width}×${i.height}`:"–"}`),c.push(`GPU: ${r.renderer} · MAX_TEXTURE_SIZE ${r.maxTex} · temporizador GPU: ${o?"sí":"no"} · OffscreenCanvas+WebGL2: ${Ot?"sí":"no"}`),c.push(`Modo ${Z.isDark?"oscuro":"claro"} · preset de cámara: ${Z.preset||"–"} (velocidad ${Z.speed||"–"})`),c.push(`Mejor canalización (menor frame p50 entre B y C), usada en D–G: ${t}`);for(const d of a)c.push(`AVISO: ${d}`);c.push(`Cada fila: ${Bo/1e3} s de calentamiento descartados + ${Ha/1e3} s medidos. Etapas = CPU p50 en ms por frame.`),c.push("pipe1: resultado 1 frame tarde · pipe2: el motor tiene un frame entero de GPU, resultado 2 frames tarde."),c.push("lossless: variantes verificadas idénticas al laboratorio · preview: variantes con pérdida, solo en vivo."),c.push('"sin expl." = frame p50 − frame p50 de A − SR p50: espera que cae fuera de nuestras etapas.'),c.push(""),c.push("cfg                  fps   frame p50/p95 | SR    aplan  subida sub95  mip   motor  vuelta | sin expl. | GPU   sim         pipe/sync/held");for(const d of e){const s=d.s,f=P=>rt(P,2).padStart(6),y=!d.patch.bypass&&s.frameP50!==null&&m!==null&&s.totalP50!==null?s.frameP50-m-s.totalP50:null;c.push(`${(d.id+" "+d.label).padEnd(20)}${rt(s.fps).padStart(5)}  ${(rt(s.frameP50)+"/"+rt(s.frameP95)).padEnd(11)} |${f(s.totalP50)}${f(s.flatP50)} ${f(s.uploadP50)}${f(s.uploadP95)}${f(s.mipP50)}${f(s.renderP50)}${f(s.backP50)} |${f(y)}    |${f(s.gpuP50)}  ${d.res.padEnd(10)}  ${d.n.pipe}/${d.n.sync}/${d.n.held}  (n=${s.samples})`)}c.push(""),c.push("Dónde cae la espera:");for(const d of e)d.patch.bypass||c.push(`  ${d.id} ${d.label}: ${ps(d,m)}`);for(const d of n)d&&(c.push(""),c.push(d.mode==="sync"?`P · perfilado por pasada a .75, pipe1, nivel completo, ${Do} frames, SINCRONIZACIÓN FORZADA (readPixels 1×1 tras cada pasada):`:`P · perfilado por pasada a .75, pipe1, nivel completo, ${Do} frames, temporizador de GPU por pasada:`),d.mode==="sync"&&c.push("  AVISO: la sincronización forzada infla el total; sirve para ORDENAR las pasadas, no para sumarlas."),c.push(...d.lines),c.push("  (LUT solo aparece si se recalcula: está cacheada mientras no cambien tintas ni papel.)"));return c.join(`
`)}async function hs(){if(ho)return;const e=[],o=performance.now()-Z.lastCallAt;if(Z.lastCallAt===0||o>1e3?e.push("no se está en CINEMA con FX activos (Super Riso no se llama): los números no son representativos"):Z.speed>0||e.push("la cámara no se mueve (velocidad 0): el frame cambia poco"),e.length&&!window.confirm(`${e[0]}.

¿Medir igualmente?`))return;ho=!0,va(!0);const a={...V},t=[],n=[];let r=!1,m="–",i=0;const c=async d=>{fo(`Midiendo ${d.id} (${++i}/${xa})…`),ro(d.patch),await qt(Bo),za();const s={pipe:Z.pipeFrames,sync:Z.pipeSyncFrames,held:Z.heldFrames};await qt(Ha);const f=zo(1/0);f.gpuP50!==null&&(r=!0);const y={pipe:Z.pipeFrames-s.pipe,sync:Z.pipeSyncFrames-s.sync,held:Z.heldFrames-s.held},P=gt.engineInfo(),w={id:d.id,label:d.label,res:d.patch.bypass||!P?"–":`${P.width}×${P.height}`,s:f,patch:d.patch,n:y};return t.push(w),w};try{await c({id:"A",label:"bypass",patch:{...Fa,bypass:!0,auto:!1}});const d=await c({id:"B",label:".75 pipe1",patch:{...bt,resScale:.75,pipe:1}}),s=await c({id:"C",label:".75 pipe2",patch:{...bt,resScale:.75,pipe:2}}),f=(s.s.frameP50??1e9)<(d.s.frameP50??1e9)?2:1;m=`pipe${f} (${f===2?"C":"B"}: frame p50 ${rt(f===2?s.s.frameP50:d.s.frameP50)} ms frente a ${rt(f===2?d.s.frameP50:s.s.frameP50)})`,await c({id:"D",label:`.75 pipe${f} lossless`,patch:{...bt,resScale:.75,pipe:f,lossless:!0}}),await c({id:"E",label:`.75 pipe${f} preview`,patch:{...bt,resScale:.75,pipe:f,lossless:!0,preview:15}}),await c({id:"F",label:`1.0 pipe${f} preview`,patch:{...bt,resScale:1,pipe:f,lossless:!0,preview:15}}),await c({id:"G",label:`.75 pipe${f} hold`,patch:{...bt,resScale:.75,pipe:f,hold:!0}}),fo(`Midiendo P (${++i}/${xa})… perfilado por pasada`),ro({...bt,resScale:.75,pipe:1}),await qt(Bo),n.push(await ba("sync")),n.push(await ba("timer"))}finally{ro(a),fo(""),va(!1),ho=!1}es(ds(t,r,e,m,n))}const vs=["greennoise1024","ink_black","ink_red","ink_lut"],gs=e=>new Promise((o,a)=>{const t=new Image;t.onload=()=>o(t),t.onerror=()=>a(new Error(`texture ${e} failed to load`)),t.src=`/textures/superRiso/${e}.png`}),xs=()=>Promise.all(vs.map(gs)).then(([e,o,a,t])=>({green:e,exBlack:o,exRed:a,exLut:t}));function bs(e,o,a){e.addEventListener("webglcontextlost",t=>{t.preventDefault(),e===o()&&(a(!0),console.warn("[SuperRiso] WebGL context lost — frames go out without Super Riso"),un())}),e.addEventListener("webglcontextrestored",()=>{e===o()&&(a(!1),fn(),console.warn("[SuperRiso] WebGL context restored — engine will be recreated"))})}let ht=null,Jt=!1,he=null,qe=$a(V.offscreenBack),ya=V.preserveDrawingBuffer,vo=0;const Go=(e,o)=>{he=null,_t(Ma(o,Jt),e,o)},Va=()=>{xs().then(e=>{ht=e}).catch(e=>Go("textures",new pn(String(e))))};Va();const Ya=e=>bs(e,()=>qe,o=>{Jt=o,o&&(he=null)});Ya(qe);const Xo=()=>{const e=qe;he=null,as(),we=null,mt=null,fe=null,Me=null,at=null,Ce=null,Ro(),qe=$a(V.offscreenBack),Ya(qe),e.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext()};gt.recreateEngine=Xo;gt.engineInfo=()=>he?{gl:he.gl,width:he.width,height:he.height}:null;gt.profiler=()=>he?he.profiler:null;pt&&(ts(()=>{hs()}),Oa(`SUPER RISO · ${Ga()}`),window.__superRiso={KNOBS:V,snapshot:zo,reset:za,live:Z,qualityReport:Lr,isSuperRisoPreviewDevice:dn,get lastChange(){return jo},get inks(){return Rt.inks},get params(){return Rt.params},get engine(){return he},get disabled(){return!!Fo()},get glCanvas(){return qe},get flat(){return Qe.canvas}});function to(){return he&&(ya!==V.preserveDrawingBuffer||Io(qe)!==(V.offscreenBack&&Ot))&&Xo(),he||(he=Ba(qe,ht,{preserveDrawingBuffer:V.preserveDrawingBuffer}),ya=V.preserveDrawingBuffer),he}let Ie=0,we=null,mt=null,fe=null,Me=null;const me={begin:0,upload:0,mip:0,render:0,backBegin:0};let at=null,Ce=null,ka=bo();const Qa=()=>Fo()?!0:(ka!==bo()&&(ka=bo(),Jt=!1,Xo(),ht||Va()),Jt||!ht||V.bypass);function Ms(e,o,a){if(!a.isLive||(Ie++,mt=null,me.begin=0,me.upload=0,me.mip=0,me.render=0,me.backBegin=0,Qa()))return;const{m:t}=Ua(e,o,a.settings);if(!t.pipe||Me||!he?.ready(a.settings.technique,Nt(a.settings)))return;const n=performance.now();try{const r=Yt(e,o,a,t);if(t.pipe===2){ys(r,t,Qt(a),n);return}if(!we||we.key!==r.key||we.frame!==Ie-1){we=null;return}const m=Bt(t.holdFps);if(t.hold&&fe&&fe.key===r.hk&&fe.tick===m&&Kt())return;const i=to();i.setSource(Qe.canvas,V.mip);const c=performance.now(),d=Qt(a),s=we.at;i.render({...we.params,seed:eo(d)},Ue(t));const f=performance.now();if(we=null,i.gl.isContextLost())return;mt={key:r.key,frame:Ie,ew:i.width,eh:i.height,crisp:!!r.style.crisp,tick:m,at:s,seed:d},me.upload=i.lastUploadMs,me.mip=i.lastMipMs,me.render=f-c,me.begin=f-n}catch(r){Go("exception in beginSuperRisoFrame",r)}}function ys(e,o,a,t){const n=Bt(o.holdFps);if(at&&at.frame===Ie-1&&at.key===e.key&&he){const c=performance.now();he.present(),Uo(qe,at.ew,at.eh),me.backBegin=performance.now()-c,Ce={...at,frame:Ie}}if(at=null,!we||we.key!==e.key||we.frame!==Ie-1){we=null,me.begin=performance.now()-t;return}if(o.hold&&Ce&&Ce.key===e.key&&Ce.tick===n){me.begin=performance.now()-t;return}const r=to();r.setSource(Qe.canvas,V.mip);const m=performance.now();r.render({...we.params,seed:eo(a)},Ue(o,!0));const i=performance.now();we=null,!r.gl.isContextLost()&&(at={key:e.key,frame:Ie,tick:n,ew:r.width,eh:r.height,crisp:!!e.style.crisp},me.upload=r.lastUploadMs,me.mip=r.lastMipMs,me.render=i-m,me.begin=i-t)}function go(e,o,a,t,n,r){if(t.hold){const m=Uo(qe,n.ew,n.eh);fe={key:r,tick:n.tick,ew:n.ew,eh:n.eh,crisp:n.crisp,at:n.at,seed:n.seed},yt(e,m,n.ew,n.eh,o,a,n.crisp)}else Vt(e,qe,n.ew,n.eh,o,a,n.crisp)}function Ct(e,o,a,t,n,r=!1){const m=to(),i=performance.now(),c=V.bitmapUpload?os(o,e.fw,e.fh):null,d=performance.now()-i;c?(m.setSource(c.bmp,V.mip),c.bmp.close(),Z.bitmapLagFrames=c.lag):m.setSource(o,V.mip);const s=performance.now();return m.render({...a,seed:eo(t)},n),r&&m.profiler.timerAvailable?ua(Z.canvasW,Z.canvasH,m.gpuMs===null?null:m.gpuMs+performance.now()-i,"GPU"):r&&(m.finish(),ua(Z.canvasW,Z.canvasH,performance.now()-i,"readback")),me.upload+=m.lastUploadMs+d,me.mip+=m.lastMipMs,me.render+=performance.now()-s,m}const ws=e=>V.bypass||!!ht&&!hn()&&us(e,ht);function Ss(e,o,a,t){const n=performance.now(),{isDarkMode:r,isLive:m,info:i}=t;if(m&&(pt&&vo>0&&ot("interval",n-vo),vo=n,Z.lastCallAt=n,Z.isDark=r,Z.canvasW=o,Z.canvasH=a,Z.preset=i.preset,Z.speed=i.speed,Z.offscreenFallback=V.offscreenBack&&!Ot),!m)return!V.bypass&&fs(e,o,a,t,ht);if(Qa())return!1;try{const{m:c,level:d}=Ua(o,a,t.settings);if(!mn(to(),t.settings,Ue(c),Ue(kt())))return we=null,!1;cs(t.settings,ht);const s=Qt(t),f=Yt(o,a,t,c);Z.level=d,fe&&(fe.key!==f.hk||!c.hold)&&(fe=null,Me||Ro());const y=Tr(t.motion,t.playing?null:t.scene,n);let P=n,w=n;const T=(M,F=c)=>{if(Z.lastPath=M,!pt)return!0;const z=performance.now();return ot("flat",P-n),ot("upload",me.upload),ot("mip",me.mip),ot("render",me.render),ot("back",me.backBegin+(z-w)),ot("total",me.begin+(z-n)),he&&he.gpuMs!==null&&ot("gpu",he.gpuMs),Oa(`SUPER RISO · ${d} · ${o}×${a} → sim ${he?`${he.width}×${he.height}`:"–"} · src ${f.fw}×${f.fh} · ${ns(F)} · ${Ga()} · ${M}`),!0};if(d==="detect"){const M=Et(Qe,e.canvas,f.fw,f.fh,f.base,r);P=performance.now();const F=Ct(f,M,Lt(f),s,Ue(c),!0);return F.gl.isContextLost()?!1:(w=performance.now(),Vt(e,qe,F.width,F.height,o,a,!!f.style.crisp),T("detect"))}if(d==="preview"&&y>=Pr){const M=kt(),F=Yt(o,a,t,M);we=null,mt=null,fe=null;const z=Kt(),N=Rr(t.anim,t.scene,!!t.playing);if(Me&&Me.key===F.key&&Me.tick===s&&z&&(Me.anim===N||n-Me.at<Ar))return w=performance.now(),yt(e,z,Me.ew,Me.eh,o,a,Me.crisp),Z.heldFrames++,T("refined",M);const K=Et(Qe,e.canvas,F.fw,F.fh,F.base,r);P=performance.now();const ee=Ct(F,K,Lt(F),s,Ue(M));if(ee.gl.isContextLost())return!1;w=performance.now();const X=!!Me&&Me.key===F.key&&Me.tick===s&&Me.anim!==N;pt&&X?Z.animRefines++:pt&&console.info(`[SuperRiso] refine (last change: ${jo})`);const k=Uo(qe,ee.width,ee.height);return Me={key:F.key,tick:s,ew:ee.width,eh:ee.height,crisp:!!F.style.crisp,anim:N,at:n},yt(e,k,ee.width,ee.height,o,a,Me.crisp),T("refine",M)}Me&&(Me=null,Ro());const C=()=>c.hold&&fe&&fe.key===f.hk?Kt():null;if(c.pipe===2){const M=Et(Qe,e.canvas,f.fw,f.fh,f.base,r);P=performance.now();const F=Lt(f);we={key:f.key,frame:Ie,params:F,at:P},w=performance.now();const z=Kt();if(Ce&&Ce.key===f.key&&z&&(Ce.frame===Ie||c.hold))return yt(e,z,Ce.ew,Ce.eh,o,a,Ce.crisp),Ce.frame===Ie?Z.pipeFrames++:Z.heldFrames++,T(Ce.frame===Ie?"pipe2":"held");Ce=null;const N=Ct(f,M,F,s,Ue(c));return N.gl.isContextLost()?!1:(w=performance.now(),Vt(e,qe,N.width,N.height,o,a,!!f.style.crisp),Z.pipeSyncFrames++,T("sync"))}if(c.pipe){const M=!!mt&&mt.key===f.key&&mt.frame===Ie,F=C(),z=c.hold&&(M||!!F&&!!fe&&(fe.tick===Bt(c.holdFps)||fe.at>=n-y&&fe.seed===s)),N=z?null:Et(Qe,e.canvas,f.fw,f.fh,f.base,r);P=performance.now();const K=z?null:Lt(f);if(we=K?{key:f.key,frame:Ie,params:K,at:P}:null,w=performance.now(),M)return go(e,o,a,c,mt,f.hk),Z.pipeFrames++,T("pipe");if(F&&fe)return yt(e,F,fe.ew,fe.eh,o,a,fe.crisp),Z.heldFrames++,T("held");const ee=Ct(f,N,K,s,Ue(c));return ee.gl.isContextLost()?!1:(w=performance.now(),go(e,o,a,c,{key:f.key,tick:Bt(c.holdFps),ew:ee.width,eh:ee.height,crisp:!!f.style.crisp,at:P,seed:s},f.hk),Z.pipeSyncFrames++,T("sync"))}const O=Bt(c.holdFps),q=C();if(q&&fe&&fe.tick===O)return yt(e,q,fe.ew,fe.eh,o,a,fe.crisp),Z.heldFrames++,T("held");const I=Et(Qe,e.canvas,f.fw,f.fh,f.base,r);P=performance.now();const U=Ct(f,I,Lt(f),s,Ue(c));return U.gl.isContextLost()?!1:(w=performance.now(),go(e,o,a,c,{key:f.key,tick:O,ew:U.width,eh:U.height,crisp:!!f.style.crisp,at:P,seed:s},f.hk),T("sync"))}catch(c){return Go("exception in applySuperRiso",c),!1}}export{Ss as applySuperRiso,Ms as beginSuperRisoFrame,ws as superRisoExportReady};
