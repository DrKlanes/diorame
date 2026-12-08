import{X as Za,x as Ja,b as ct,S as en,c as tn,s as xo,B as on,d as an,e as oo,f as Ko,h as nn,i as Ho,j as rn,k as sn,l as ln,r as qt,m as Nt,n as Do,o as Ma,A as cn,p as un,q as fn,t as mn,u as bo,v as pn,w as dn,y as hn}from"./index-BhkOSbYw.js";const vn=17.2,Vo=`#version 300 es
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
`,qo=`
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
  oA=a/w; oB=b/w; }`,_o=Ke+Co+Je+`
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
  o=vec4(clamp(s,0.,1.),1.); }`,it=8,Sn={Black:.32,Cornflower:.35,"Light Gray":.4,Gray:.35,Granite:.35,"Metallic Gold":.4,Charcoal:.25,Midnight:.2},Pn={"#000000":"#25222a"},An=[["Black","#000000"],["Midnight","#435060"],["Mist","#d5e4c0"],["White","#ffffff"],["Hunter Green","#407060"],["Teal","#00838a"],["Green","#00a95c"],["Kelly Green","#67b346"],["Light Lime","#e3ed55"],["RisoFederal Blue","#3d5588"],["Medium Blue","#3255a4"],["Blue","#0078bf"],["Cornflower","#62a8e5"],["Aqua","#5ec8e5"],["Burgundy","#914e72"],["Violet","#9d7ad2"],["Brick","#a75154"],["Bright Red","#f15060"],["Fluorescent Pink","#ff48b0"],["Light Mauve","#e6b5c9"],["Flat Gold","#bb8b41"],["Orange","#ff6c2f"],["Yellow","#ffe800"],["Sunflower","#ffb511"]],En=[["Fluorescent Pink","#ff48b0"],["Yellow","#ffe800"],["Medium Blue","#3255a4"],["Black","#000000"]],te=e=>(e=e.replace("#",""),[0,2,4].map(o=>parseInt(e.substr(o,2),16)/255)),Ln=e=>e<=.04045?e/12.92:Math.pow((e+.055)/1.055,2.4),qe=e=>e.map(Ln);function oe(e){const[o,a,t]=qe(e),n=Math.cbrt(.4122214708*o+.5363325363*a+.0514459929*t),r=Math.cbrt(.2119034982*o+.6806995451*a+.1073969566*t),m=Math.cbrt(.0883024619*o+.2817188376*a+.6299787005*t);return[.2104542553*n+.793617785*r-.0040720468*m,1.9779984951*n-2.428592205*r+.4505937099*m,.0259040371*n+.7827717662*r-.808675766*m]}const jt=(e,o)=>Math.hypot(e[0]-o[0],2*(e[1]-o[1]),2*(e[2]-o[2])),Ht=e=>Pn[e.toLowerCase()]||e,Tn=(e,o)=>Sn[e]??(oe(te(o))[0]<.3?.3:.15);function vt(e){let o=e>>>0||1;return()=>(o^=o<<13,o>>>=0,o^=o>>17,o^=o<<5,o>>>=0,o/4294967296)}function Rn(e,o,a){let t=null,n=1e9;const r=oe(o);for(const[m,c]of e){if(a.has(m))continue;const s=jt(oe(te(c)),r);s<n&&(n=s,t=[m,c])}return t}const Bn={inks:["#000000"],names:["Black"],opac:[.32],printW:240,pxmm:11.8,srcPaper:[1,1,1],smooth:.25,inkCost:.03,pair:.01,trap:1,minDot:.06,solidLv:.8,fill:1,single:.035,misreg:.3,rot:.04,scl:.6,screen:0,grain:.16,inkLoad:.6,lpi:85,gain:.5,bleed:.045,edge:.5,texAmp:.85,mottle:.5,streak:0,voids:.15,starve:.15,paperTex:.2,fibers:.25,incl:.15,paper:"#f3efe6",scanBlur:.7,scanNoise:.35,normWhite:1,seed:1},Yo={white:{paper:"#f8f7f3",fibers:.15,incl:0,paperTex:.15},natural:{paper:"#f3efe6",fibers:.25,incl:.12,paperTex:.2},recycled:{paper:"#ebe5d6",fibers:.5,incl:.6,paperTex:.35},cream:{paper:"#f4e9d0",fibers:.3,incl:.15,paperTex:.22}},Fn={inkSet:"own",maxInks:6,paper:"natural",screen:"grain",screenSize:.5,imperfection:.4,resolution:.7,reprintFps:0},Fe=(e,o,a)=>e+(o-e)*a;function No(e,o){return{printW:240,pxmm:o*Fe(.4,1,e)/240,crisp:e<.5,scanBlur:Fe(1,.65,e),scanNoise:Fe(.6,.35,e)}}function Dn(e,o){const a=Object.assign({},Fn,e),t=a.imperfection,n=a.resolution,r=a.screenSize;return Object.assign({...No(n,o),screen:a.screen==="dots"?1:0,grain:Fe(.09,.3,r),lpi:Math.round(Fe(120,45,r)),misreg:.04+.6*Math.pow(t,1.6),rot:Fe(.01,.1,t),scl:Fe(.2,1.2,t),edge:Fe(.2,.65,t),voids:Fe(.05,.4,t),texAmp:Fe(.5,1.05,t),starve:Fe(.05,.4,t),mottle:Fe(.3,1.2,t),bleed:Fe(.04,.07,t),inkLoad:Fe(.75,.5,t)},Yo[a.paper]||Yo.natural)}function Cn(e){const o=e.getExtension("EXT_disjoint_timer_query_webgl2");let a="off";const t=new Map,n=new Map,r=[],m=[];let c=0;const s=new Uint8Array(4),d=(i,f)=>{let k=t.get(i);k||(k=[],t.set(i,k)),k.push(f)};return{get mode(){return a},timerAvailable:!!o,setMode(i){a=i==="timer"&&!o?"off":i,t.clear(),n.clear(),r.length=0},frameStart(){a==="sync"&&(e.readPixels(0,0,1,1,e.RGBA,e.UNSIGNED_BYTE,s),c=performance.now()),a==="timer"&&this.poll()},before(i,f){if(n.has(i)||(n.set(i,f),r.push(i)),a!=="timer"||!o)return null;const k=e.createQuery();return e.beginQuery(o.TIME_ELAPSED_EXT,k),k},after(i,f){if(a==="sync"){e.readPixels(0,0,1,1,e.RGBA,e.UNSIGNED_BYTE,s);const k=performance.now();d(i,k-c),c=k}else f&&o&&(e.endQuery(o.TIME_ELAPSED_EXT),m.push({name:i,q:f}))},poll(){if(o)for(;m.length&&e.getQueryParameter(m[0].q,e.QUERY_RESULT_AVAILABLE);){const{name:i,q:f}=m.shift();e.getParameter(o.GPU_DISJOINT_EXT)||d(i,e.getQueryParameter(f,e.QUERY_RESULT)/1e6),e.deleteQuery(f)}},report(){return r.map(i=>{const f=[...t.get(i)??[]].sort((k,A)=>k-A);return{name:i,p50:f.length?f[Math.floor(f.length/2)]:null,n:f.length,info:n.get(i)}})}}}const qn=`onmessage = e => {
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
};`,ao=new Map;let Wt=typeof Worker<"u"&&typeof OffscreenCanvas<"u";const Qo=()=>Wt;function _n(e,o){if(!Wt)return Promise.resolve();const a=o.filter(t=>!ao.has(t));if(a.length){const t=new Promise(n=>{try{const r=URL.createObjectURL(new Blob([qn],{type:"text/javascript"})),m=new Worker(r),c=s=>{s||(Wt=!1),m.terminate(),URL.revokeObjectURL(r),n()};m.onmessage=s=>c(s.data===1),m.onerror=()=>c(!1),m.postMessage({vs:e,list:a})}catch{Wt=!1,n()}});a.forEach(n=>ao.set(n,t))}return Promise.all(o.map(t=>ao.get(t))).then(()=>{})}const Pa=`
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
// acuarela-borde (revisión, REFERENCE §14 punto 5: «ningún borde visible sale de una máscara a ¼»). Con «Descuido» bajo la aguada no tiene
// vaivén que tape la rejilla a ¼ de mkA, y se veían sus escalones. waterF es water() con el campo mezclado: uFull = 1 a «Descuido» 0 %
// lee la forma a resolución completa (XEDGE desenfocado, como el rotulador: mkF) y baja en recta hasta 0 al 35 %; de ahí arriba se usa
// water(), el texto de siempre. El borde lleva un píxel de rampa (pendiente por diferencias de lecturas, sin derivadas); el cerco
// oscuro y la línea del borde seco (la carga de agua) se calculan igual, sobre el campo nuevo.
uniform float uFull;
float mkW(int i, vec2 pmm){ return mix(mkA(i,pmm), mkF(i,pmm), uFull); }
float waterF(int i, vec2 p, vec2 pm, float fi, out float cov){
  vec2 w=vec2(fbm(p/6.+fi),fbm(p/6.+fi+7.7))-.5;
  w+=(vec2(vnoise(p/1.3+fi*3.),vnoise(p/1.3+fi*5.))-.5)*.45+(vec2(vnoise(p/.35+fi),vnoise(p/.35+fi+2.))-.5)*.12;
  vec2 q=p+w*uWobMm;
  float m=mkW(i,q);
  float avg=0., avgS=0.;
  for(int a=0;a<8;a++){ float an=float(a)*.7853982+fi; vec2 o=vec2(cos(an),sin(an)); avg+=mkW(i,q+o*1.1); avgS+=mkW(i,q+o*.35); }
  avg/=8.; avgS/=8.;
  float px=1./uPxMm; vec2 gm=vec2(mkW(i,q+vec2(px,0.))-mkW(i,q-vec2(px,0.)), mkW(i,q+vec2(0.,px))-mkW(i,q-vec2(0.,px)))*.5;   // cambio del campo por píxel
  cov=mix(smoothstep(.47,.53,m), clamp(.5+(m-.5)/max(length(gm),1e-3),0.,1.), uFull);   // un píxel de rampa, a cualquier resolución
  float rim=clamp((m-avg)*2.2,0.,1.)*cov;
  float line=clamp((m-avgS)*5.,0.,1.)*cov;
  float gy=mkW(i,q+vec2(0.,1.))-mkW(i,q-vec2(0.,1.)); float pool=clamp(-gy*1.4,0.,1.);
  float ang=uAng*.5+(h12(vec2(fi,4.))-.5)*1.2; vec2 dr=vec2(cos(ang),sin(ang)); float acr=dot(p,vec2(-dr.y,dr.x));
  float brush=.9+.16*(vnoise(vec2(acr/9., dot(p,dr)/45.)+fi)-.5)*2.;
  float flow=.62+.55*fbm(p/32.+fi)+.16*(vnoise(p/5.+fi)-.5);
  float bn=fbm(p/13.+fi*4.1)+.22*(fbm(p/1.6+fi)-.5)+.06*(vnoise(p/.3)-.5);
  float bt=.78-.1*uBloom; float bIn=smoothstep(bt,bt+.025,bn)*uBloom; float bEdge=exp(-pow((bn-bt)/.01,2.))*uBloom;
  float ph=fbm(pm/.2);
  float floc=smoothstep(.45,.75,vnoise(pm/.16+fi)*.6+vnoise(pm/.5)*.4);
  float gran=1.+uGran*((.5-ph)*1.1+.35*(floc-.4));
  float dryb=1.-uDryB*smoothstep(.6,.78,ph)*smoothstep(.45,.75,vnoise(vec2(dot(p,dr)/16., acr/1.4)+fi));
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
    else if(uFull>0.) D=waterF(i,p,mm,fi,cov);                                  // acuarela-borde: Descuido bajo, borde a resolución completa
    else D=water(i,p,mm,fi,cov);
    D*=zone*cov; if(D<=0.) continue;
    T*=pow(max(uMk[i],vec3(1e-3)), vec3(D*uStrength)); }
  o=vec4(T,1.); }`,Nn=et+"const int uMed=1;"+Pa,jn=et+"const int uMed=2;"+Pa,In=et+`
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
  o=vec4(d,0.,0.,1.); }`,zn=et+`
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
  o=vec4(on,0.,0.,1.); }`,On=et+qo+Je+`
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
  oA=A; oB=B; }`,Un=et+qo+Je+`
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
  oA=A; oB=B; }`,$n=et+`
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
  o=vec4(l2s(min(c,vec3(1.))),1.); }`,Wn={tech:"xerox",printW:240,pxmm:11.8,seed:1,tex:0,smooth:.12,dark:.5,soft:.05,motion:0,photo:0,lpi:40,photoAng:45,lid:0,gens:2,genSpread:.05,thr:.44,grain:.06,tone:0,body:0,gfine:0,dust:.4,fog:.4,streak:.3,hollow:.35,band:.3,hand:0,markers:[],keys:null,colorSmooth:.6,sloppy:.5,offset:.8,wobble:.5,cover:1,stroke:5,strokeAng:35,overlap:.34,strength:1,paper:"#f6f6f2",paperTex:.12,fibers:.1,scanBlur:.6,scanNoise:.3,srcPaper:[1,1,1],tonerK:.75,tonerDry:0,fast:.35,hairs:.4,scratch:.3,prints:.15,smear:.2,slop:.5,dry:.5,wobMm:.6,gran:.6,dryB:.3,bloom:.5,regionMap:null,orientMap:null},Te=(e,o,a)=>e+(o-e)*a,Xn=4.5,Kn=1,Hn=.5,Aa=.035,Vn=.14,Tt=.3,Zo=.015,Ea=e=>Te(Aa,Vn,e),Yn=e=>e<Tt?Zo+(Aa-Zo)*(e/Tt):Ea((e-Tt)/(1-Tt)),Qn=e=>e<Tt?1-e/Tt:0,Zn=.35,Jn=e=>Math.max(0,1-e/Zn),er=.2,tr=.75,or=e=>e<=ct?.06:.06+(er-.06)*((e-ct)/(1-ct)),ar=(e,o)=>e===ct?o:e<ct?o*(e/ct):o+(Math.max(tr,o)-o)*((e-ct)/(1-ct));function nr(e){const o=e.dirt,a=e.sloppy,t=e.mode==="grain",n=s=>o>=.1?s(o):s(.1)*(o/.1),r=(s,d)=>a>=.1?d(a):Te(s,d(.1),a/.1),m=e.hand==="water"?Jn(a):0,c=e.paper==="custom"?{paper:e.paperHex,fibers:.15,paperTex:.12}:Za[e.paper];return{dark:e.dark,tonerK:e.toner,tonerDry:e.hand!=="none"?1:0,soft:t?Kn:.05,tone:t?Xn:0,body:t?Hn:0,hairs:n(s=>Te(.1,1,s)),scratch:Te(0,.7,o),prints:Te(0,.45,o),smear:Te(0,.5,o),slop:a,dry:.5,fast:.35,wobMm:Te(.3,1.2,a)*(e.hand==="water"?1-m:1),wFull:m,gran:.6,dryB:.3,bloom:.5,gens:e.gens,photo:e.mode==="photo"?1:0,lpi:Ja(e),photoAng:e.photoAng,motion:0,lid:0,dust:n(s=>Te(.05,1,s)),fog:n(s=>Te(.05,1,s)),streak:Te(0,.8,o),band:n(s=>Te(.1,.8,s)),hollow:n(s=>Te(.2,.7,s)),grain:t?Yn(e.screenSize):Ea(e.screenSize),gfine:t?Qn(e.screenSize):0,thr:.44,genSpread:.05,hand:e.hand==="marker"?1:e.hand==="water"?2:0,offset:r(0,s=>Te(.1,2.2,s)),sloppy:Te(.25,1.2,a),wobble:Te(.2,.9,a),cover:Te(1,.75,a),stroke:5,strokeAng:35,overlap:.28,strength:1,colorSmooth:.25,paper:c.paper,fibers:c.fibers,paperTex:c.paperTex,smooth:.12}}function rr(e,o,a){const t=No(a,o);return{...t,scanBlur:Math.max(.05,or(e.scan)*t.pxmm),scanNoise:ar(e.scan,t.scanNoise),...Object.assign(nr(e),e.fine),tech:"xerox"}}function Jo(e){const{gl:o}=e,a={xlum:In,xgen:zn,xdirt:$n,xcomp:Gn,xid:On,xedge:Un,xcolorM:Nn,xcolorW:jn},t={},n=[[],["xid","xedge","xcolorM"],["xid","xedge","xcolorW"]];let r=null,m=0,c=0,s=null;const d=o.createTexture();let i;const f=o.createTexture();let k,A=null;const S=()=>{if(!A){A=document.createElement("canvas"),A.width=A.height=1;const z=A.getContext("2d");z.fillStyle="rgb(255,128,0)",z.fillRect(0,0,1,1)}return A};function T(z){return["xlum","xgen","xdirt","xcomp",...n[z]??[...n[1],"xcolorW"]].map($=>t[$]??=e.compile(a[$]))}function C(z,$,M){if(T(M),r&&z===m&&$===c)return;r&&Object.values(r).forEach(e.freeTarget),s&&(Object.values(s).forEach(e.freeTarget),s=null),m=z,c=$;const D=Math.max(1,z>>2),I=Math.max(1,$>>2);r={xa:e.target(z,$),xb:e.target(z,$),xc:e.target(z,$),xq1:e.target(D,I,2),xq2:e.target(D,I,2),xs:e.target(D,I)}}function O(z,$,M,D,I,N,K,ee,W=!1){const y=Object.assign({},Wn,z),Ae=(y.markers||[]).slice(0,6),H=y.hand>0?Ae.length:0;C(N,K,H>0?y.hand===1?1:2:0);const G=r,se=t,J=N/y.printW,Re=[];for(let l=0;l<6;l++)Re.push(...qe(te(Ae[l]||"#ffffff")));const ae=(y.keys&&y.keys.length?y.keys:Ae).slice(0,6),Ee=[];for(let l=0;l<6;l++)Ee.push(...qe(te(ae[l]||Ae[l]||"#ffffff")));y.regionMap&&y.regionMap!==k&&(e.texFrom(y.regionMap,{filter:o.NEAREST},f),k=y.regionMap),!y.regionMap&&k!==null&&(e.texFrom(S(),{filter:o.NEAREST},f),k=null);const ye=vt(y.seed*4241+7),xe=[];for(let l=0;l<6;l++){const h=ye()*Math.PI*2,p=y.offset*(.35+.65*ye());xe.push(Math.cos(h)*p,Math.sin(h)*p)}y.orientMap&&y.orientMap!==i&&(e.texFrom(y.orientMap,{filter:o.NEAREST},d),i=y.orientMap),!y.orientMap&&i!==null&&(e.texFrom(S(),{filter:o.NEAREST},d),i=null);const ve=y.regionMap?1:0,Be=qe(te(y.paper)),ke=qe(y.srcPaper||[1,1,1]),ie=(l,h,p,w)=>e.run(l,h,p,v=>{v.f("uOff",0,0),v.f("uImg",N,K),w(v)});ie("PREP",e.PR.prep,$.prep,l=>{l.t("uSrc",M),l.f("uSrcRes",D,I),l.f("uSmoothPx",y.smooth*D/y.printW),l.f("uSrcPaper",...y.srcPaper||[1,1,1]),l.f("uPaper",1,1,1)}),ie("XLUM",se.xlum,G.xa,l=>{l.f("uPxMm",J),l.t("uPrep",$.prep.t[0]),l.f("uDark",y.dark),l.f("uSoft",y.soft),l.f("uMotion",y.motion),l.f("uPhoto",y.photo),l.f("uLpi",y.lpi),l.f("uLid",y.lid),l.f("uTexPx",y.tex);const h=y.photoAng*Math.PI/180;l.f("uAngOn",y.photoAng===45?0:1),l.f("uScrAxis",Math.sin(h),-Math.cos(h))});const F=(l,h,p,w,v,B)=>ie(`BLUR ${l}`,e.PR.blur,p,E=>{E.t("uTexA",h.t[0]),E.t("uTexB",h.t[h.t.length>1?1:0]),E.f("uDir",w,v),E.f("uSig",B)}),q=W?1:Math.max(1,Math.round(y.gens));for(let l=1;l<=q;l++){const h=Math.max(.05,y.genSpread*J*(l===1?.6:1));F(`gen${l} H`,G.xa,G.xb,1,0,h),F(`gen${l} V`,G.xb,G.xc,0,1,h),ie(`XGEN ${l}`,se.xgen,G.xa,p=>{p.f("uPxMm",J),p.f("uSeed",y.seed),p.t("uD",G.xc.t[0]),p.t("uGreen",e.greenTex),p.f("uThr",y.thr),p.f("uGrain",y.grain),p.f("uDust",y.dust),p.f("uFog",y.fog),p.f("uStreak",y.streak),p.f("uGen",l),p.f("uTDry",y.tonerDry?1:0),p.f("uTone",l===1&&y.tone||0),p.f("uBody",l===1&&y.body||0),p.f("uFine",l===1&&y.gfine||0)})}ie("XDIRT",se.xdirt,G.xb,l=>{l.f("uPxMm",J),l.f("uSeed",y.seed),l.t("uD",G.xa.t[0]),l.f("uHair",y.hairs),l.f("uScratch",y.scratch),l.f("uPrint",y.prints),l.f("uSmear",y.smear)});const Q=G.xb;F("sol ¼ H",Q,$.qtmp,1,0,1.1*J/4),F("sol ¼ V",$.qtmp,G.xs,0,1,1.1*J/4);const j=H>0;if(j){F("ps ¼ H",$.prep,$.qtmp,1,0,Math.max(.3,.12*J/4)),F("ps ¼ V",$.qtmp,G.xq1,0,1,Math.max(.3,.12*J/4)),ie("XID",se.xid,G.xq2,v=>{v.t("uPS",G.xq1.t[0]),v.fv("uKey",Ee,3),v.t("uIdMap",f),v.i("uUseMap",ve),v.i("uNk",H),v.f("uSrcPaperL",...ke),v.f("uMinL",.32),v.f("uPxMm",J),v.f("uVoteMm",y.colorSmooth)});let l=null;const h=y.hand===2&&y.wFull||0;if(y.hand===1||h>0){s||(s={e1:e.target(N,K,2),e2:e.target(N,K,2),e3:e.target(N,K,2)});const v=s;ie("XEDGE",se.xedge,v.e1,P=>{P.t("uPrep",$.prep.t[0]),P.t("uPS",G.xq1.t[0]),P.t("uLA",G.xq2.t[0]),P.t("uLB",G.xq2.t[1]),P.t("uIdMap",f),P.i("uUseMap",ve),P.i("uNk",H),P.f("uSrcPaperL",...ke),P.f("uMinL",.32),P.f("uPxMm",J)});const B=Math.max(1,(y.hand===1?.8:y.sloppy)*J);let E=v.e1,x=0,u=B*B,b=0;for(;u>.001;){const P=Math.min(Math.sqrt(u),x>0?3*x:3),L=E===v.e3?v.e1:v.e3;b++,F(`edge${b} H`,E,v.e2,1,0,P),F(`edge${b} V`,v.e2,L,0,1,P),E=L,u-=P*P,x=Math.sqrt(x*x+P*P)}l=E}const p=y.hand===1?Math.max(1.5,.8*J/4):Math.max(.3,y.sloppy*J/4);F("mask H",G.xq2,$.qtmp,1,0,p),F("mask V",$.qtmp,G.xq1,0,1,p);const w=l||G.xq1;ie("XCOLOR",y.hand===1?se.xcolorM:se.xcolorW,G.xc,v=>{v.f("uPxMm",J),v.f("uSeed",y.seed),v.t("uMA",G.xq1.t[0]),v.t("uMB",G.xq1.t[1]),v.t("uFA",w.t[0]),v.t("uFB",w.t[1]),v.fv("uMk",Re,3),v.i("uNk",H),v.fv("uCOff",xe,2),v.f("uWobble",y.wobble),v.f("uCover",y.cover),v.f("uStroke",y.stroke),v.f("uAng",y.strokeAng*Math.PI/180),v.f("uOverlap",y.overlap),v.f("uStrength",y.strength),v.f("uSlop",y.slop),v.f("uDry",y.dry),v.f("uFast",y.fast),v.f("uGapP",...y.gapP??[.18,.45,.4,.9]),v.f("uGapL",...y.gapL??[1,1.25,1.25,21]),i===void 0&&(e.texFrom(S(),{filter:o.NEAREST},d),i=null),v.t("uOri",d),v.i("uOriRows",(i?.__srOriRows??0)|0),v.f("uSheetMm",N/J,K/J),v.f("uWobMm",y.wobMm),v.f("uFull",h),v.f("uGran",y.gran),v.f("uDryB",y.dryB),v.f("uBloom",y.bloom)})}ie("XCOMP",se.xcomp,$.comp,l=>{l.f("uPxMm",J),l.t("uD",Q.t[0]),l.t("uSolX",G.xs.t[0]),l.f("uTonerK",y.tonerK),l.t("uC",G.xc.t[0]),l.t("uFib",e.fibTex),l.f("uPaper",...Be),l.f("uHollow",y.hollow),l.f("uBand",y.band),l.f("uPaperTex",y.paperTex),l.f("uFibers",y.fibers),l.f("uHasColor",j?1:0),l.f("uTDry",y.tonerDry?1:0)}),ie("SCAN",e.PR.scan,ee?$.out:null,l=>{l.f("uSeed",y.seed),l.t("uComp",$.comp.t[0]),l.f("uBlurPx",y.scanBlur),l.f("uNoise",y.scanNoise),l.i("uNorm",0),l.f("uPaper",...Be)})}function _(){r&&Object.values(r).forEach(e.freeTarget),s&&Object.values(s).forEach(e.freeTarget),r=null,s=null,m=c=0}return{render:O,programs:T,trim:_}}const sr=et+qo+Je+`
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
  oA=A; oB=B; }`,ir=et+`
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
  o=vec4(l2s(min(C,vec3(1.))),1.); }`,lr={tech:"stencil",printW:240,pxmm:11.8,seed:1,smooth:.12,cut:1,facet:.6,misreg:.5,layers:[],accKey:null,lift:.35,liftMm:2.2,liftScale:22,over:.3,load:1,mist:.4,drop:1,cloud:0,cloudHex:"#f4f4f0",support:"#cfccc5",supType:1,supTex:.7,scanBlur:.6,scanNoise:.3,srcPaper:[1,1,1],maps:null,drips:0,dripLen:8,dripW:.9,splat:0,splatSize:.8,cloudMm:18,bridges:!1,bridgeMm:.9},tt=(e,o,a)=>e+(o-e)*a;function cr(e){const o=e.sloppy,a=e.sup==="custom"?{type:e.supType,hex:e.supHex}:en[e.sup];return{cut:tt(.3,4,Math.pow(e.cut,1.5)),facet:tt(.3,1.1,o),misreg:tt(0,2.2,o),lift:e.lift,liftMm:tt(1.2,3.2,e.lift),liftScale:22,over:e.over,load:tt(.72,1.25,e.load),mist:tt(.2,.85,o),drop:tt(.4,3,e.dropSize),drips:e.drips,dripLen:tt(3,26,e.drips),dripW:.9,splat:e.splat,splatSize:.8,cloud:e.cloud==="none"?0:1,cloudHex:e.cloud==="white"?"#f4f4f0":e.cloudHex,cloudMm:18,bridges:e.bridges,bridgeMm:.9,support:e.sup==="custom"?e.supHex:a.hex,supType:a.type,supTex:tt(0,1.5,e.supTex),smooth:.12}}function ur(e,o,a){return{...No(a,o),...cr(e),tech:"stencil"}}const La=e=>e<=.04045?e/12.92:Math.pow((e+.055)/1.055,2.4),Ta=e=>e<=.0031308?e*12.92:1.055*Math.pow(e,1/2.4)-.055;let no=null;const yo=2048;function fr(){if(no)return no;const e=yo,o=new Float32Array(e*e).fill(2),a=vt(7),t=()=>{let S=0;for(;!S;)S=a();return Math.sqrt(-2*Math.log(S))*Math.cos(6.2832*a())};let n=0;const r=4.6*e*e;for(;n<r;){const S=a()<.07,T=Math.min(16,Math.max(.6,(S?5.5:2.6)*Math.exp(.45*t()))),C=a(),O=a()*e,_=a()*e,z=Math.floor(O),$=Math.floor(_),M=Math.ceil(T),D=T*T;for(let I=-M;I<=M;I++){const N=$+I+.5-_;if(N*N>D)continue;const K=(($+I)%e+e)%e*e;for(let ee=-M;ee<=M;ee++){const W=z+ee+.5-O;if(W*W+N*N>D)continue;const y=K+((z+ee)%e+e)%e;C<o[y]&&(o[y]=C)}}n+=Math.PI*D}const m=4096,c=new Uint32Array(m);let s=0;for(let S=0;S<e*e;S++)o[S]<2&&(c[Math.min(m-1,o[S]*m|0)]++,s++);const d=new Float32Array(m);let i=0;for(let S=0;S<m;S++)i+=c[S],d[S]=i/s;const f=document.createElement("canvas");f.width=f.height=e;const k=f.getContext("2d"),A=k.createImageData(e,e);for(let S=0;S<e*e;S++){const T=o[S]<2?d[Math.min(m-1,o[S]*m|0)]*.985:1,C=Math.round(T*255);A.data[S*4]=A.data[S*4+1]=A.data[S*4+2]=C,A.data[S*4+3]=255}return k.putImageData(A,0,0),no=f,f}function Ut(e,o,a,t){if(t<.5)return e;const n=Math.max(1,Math.round((Math.sqrt(4*t*t+1)-1)/2));let r=e;const m=new Float32Array(e.length);for(let c=0;c<3;c++){for(let s=0;s<a;s++){let d=0;const i=s*o;for(let f=-n;f<=n;f++)d+=r[i+Math.min(o-1,Math.max(0,f))];for(let f=0;f<o;f++)m[i+f]=d/(2*n+1),d+=r[i+Math.min(o-1,f+n+1)]-r[i+Math.max(0,f-n)]}for(let s=0;s<o;s++){let d=0;for(let i=-n;i<=n;i++)d+=m[Math.min(a-1,Math.max(0,i))*o+s];for(let i=0;i<a;i++)r=r===e?new Float32Array(e.length):r,r[i*o+s]=d/(2*n+1),d+=m[Math.min(a-1,i+n+1)*o+s]-m[Math.max(0,i-n)*o+s]}}return r}function mr(e,o,a){const t=(i,f)=>{let k=i*374761393+f*668265263+a*982451653|0;return k=(k^k>>>13)*1274126177|0,((k^k>>>16)>>>0)/4294967296},n=Math.floor(e),r=Math.floor(o),m=e-n,c=o-r,s=m*m*(3-2*m),d=c*c*(3-2*c);return(t(n,r)*(1-s)+t(n+1,r)*s)*(1-d)+(t(n,r+1)*(1-s)+t(n+1,r+1)*s)*d}function pr(e,o){const a=Math.min(1,256/Math.max(e.width,e.height)),t=Math.max(4,Math.round(e.width*a)),n=Math.max(4,Math.round(e.height*a)),r=document.createElement("canvas");r.width=t,r.height=n;const m=r.getContext("2d",{willReadFrequently:!0});return m.fillStyle="#fff",m.fillRect(0,0,t,n),m.drawImage(e,0,0,t,n),{D:m.getImageData(0,0,t,n).data,w:t,h:n,sp:qe(o).map(c=>Math.max(c,.02))}}const dr=.04;function hr(e,o,a,t=null){const{D:n,w:r,h:m,sp:c}=pr(e,o),s=new Float64Array(256),d=new Float64Array(256),i=t?oe(t):null;let f=0;for(let M=0;M<r*m;M++){const D=oe([0,1,2].map(K=>Ta(Math.min(1,La(n[M*4+K]/255)/c[K])))),I=Math.max(0,Math.min(1,1-D[0]+.3*Math.hypot(D[1],D[2]))),N=Math.min(255,I*256|0);if(d[N]++,i){const K=oe([n[M*4]/255,n[M*4+1]/255,n[M*4+2]/255]);if(Math.hypot(K[0]-i[0],K[1]-i[1],K[2]-i[2])<dr)continue}s[N]++,f++}f<r*m*.05&&s.set(d);{let M=0,D=0;for(let I=0;I<256;I++)M+=s[I],I>=20&&(D+=s[I]);if(D>M*.05)for(let I=0;I<20;I++)s[I]=0}const k=64,A=new Float64Array(k);for(let M=0;M<256;M++)A[M>>2]+=s[M];const S=new Float64Array(k+1),T=new Float64Array(k+1);for(let M=0;M<k;M++)S[M+1]=S[M]+A[M],T[M+1]=T[M]+A[M]*(M+.5)/k;const C=(M,D)=>{const I=S[D]-S[M];return I>0?(T[D]-T[M])*(T[D]-T[M])/I:0};let O=-1,_=[];const z=new Array(a).fill(0),$=(M,D,I)=>{if(M===a){const N=I+C(D,k);N>O&&(O=N,_=z.slice());return}for(let N=D+1;N<=k-(a-M);N++)z[M]=N,$(M+1,N,I+C(D,N))};return $(0,0,0),_.map(M=>Math.max(.04,Math.min(.95,M/k)))}function ea(e,o){const a=o.printW||210,t=o.seed|0,n=vt(t*7919+5),r=o.layers||[],m=()=>{let F=0;for(;!F;)F=n();return Math.sqrt(-2*Math.log(F))*Math.cos(6.2832*n())},c=e.width,s=e.height,d=Math.min(1,1024/Math.max(c,s)),i=Math.max(8,Math.round(c*d)),f=Math.max(8,Math.round(s*d)),k=i*f,A=a/i,S=document.createElement("canvas");S.width=i,S.height=f;const T=S.getContext("2d",{willReadFrequently:!0});T.fillStyle="#fff",T.fillRect(0,0,i,f),T.drawImage(e,0,0,i,f);const C=T.getImageData(0,0,i,f).data,O=qe(o.srcPaper||[1,1,1]).map(F=>Math.max(F,.02)),_=new Float32Array(k*3);for(let F=0;F<k;F++){const q=[0,1,2].map(j=>Ta(Math.min(1,La(C[F*4+j]/255)/O[j]))),Q=oe(q);_[F*3]=Q[0],_[F*3+1]=Q[1],_[F*3+2]=Q[2]}const z=(F,q)=>{const Q=(q[0]-_[F*3])*.6,j=q[1]-_[F*3+1],l=q[2]-_[F*3+2];return Q*Q+j*j+l*l},$=Math.max(.3,(o.cut||1)*.5/A),M=new Float32Array(k);for(let F=0;F<k;F++)M[F]=Math.max(0,Math.min(1,1-_[F*3]+.3*Math.hypot(_[F*3+1],_[F*3+2])));const D=Ut(M,i,f,$),I=o.accKey?oe(te(o.accKey)):null;let N=null;if(I){const F=new Float32Array(k);for(let q=0;q<k;q++)F[q]=z(q,I)<.045&&Math.hypot(_[q*3+1],_[q*3+2])>.06?1:0;N=Ut(F,i,f,$)}const K=r.map(F=>F.kind===1&&F.key?oe(te(F.key)):null),ee=r.map((F,q)=>{const Q=new Uint8Array(k);if(F.kind===3){if(N)for(let j=0;j<k;j++)Q[j]=N[j]>.5?1:0;return Q}if(F.kind===1){const j=new Float32Array(k),l=K[q],h=Math.hypot(l[1],l[2]);for(let w=0;w<k;w++){const v=z(w,l);if(v>.06||h>.06&&Math.hypot(_[w*3+1],_[w*3+2])<.5*h)continue;let B=!0;for(let E=0;E<K.length;E++)if(E!==q&&K[E]&&z(w,K[E])<v){B=!1;break}j[w]=B?1:0}const p=Ut(j,i,f,$);for(let w=0;w<k;w++)Q[w]=p[w]>.5?1:0;return Q}for(let j=0;j<k;j++)Q[j]=D[j]>F.thr&&!(N&&N[j]>.5)?1:0;return Q}),W=3072/Math.max(i,f),y=Math.round(i*W),Ae=Math.round(f*W),H=y/a,G=()=>{const F=document.createElement("canvas");F.width=y,F.height=Ae;const q=F.getContext("2d");return q.fillStyle="#000",q.fillRect(0,0,y,Ae),q.globalCompositeOperation="lighter",[F,q]},se=["#ff0000","#00ff00","#0000ff"];let J=null;if(o.bridges){const[F,q]=G();J=F;const Q=(o.bridgeMm||.9)*H;q.lineCap="butt";const j=new Int32Array(k),l=new Int32Array(k),h=new Int32Array(k).fill(-1),p=new Int32Array(k),w=new Int32Array(k);r.forEach((v,B)=>{if(v.ch==null||v.ch<0)return;const E=ee[B];j.fill(-1);let x=0;const u=[];for(let L=0;L<k;L++){if(E[L]||j[L]>=0)continue;let X=0;l[X++]=L,j[L]=x;const R=[];let U=!1;for(;X;){const Y=l[--X];R.push(Y);const ne=Y%i,ge=Y/i|0;(ne===0||ge===0||ne===i-1||ge===f-1)&&(U=!0),ne>0&&!E[Y-1]&&j[Y-1]<0&&(j[Y-1]=x,l[X++]=Y-1),ne<i-1&&!E[Y+1]&&j[Y+1]<0&&(j[Y+1]=x,l[X++]=Y+1),ge>0&&!E[Y-i]&&j[Y-i]<0&&(j[Y-i]=x,l[X++]=Y-i),ge<f-1&&!E[Y+i]&&j[Y+i]<0&&(j[Y+i]=x,l[X++]=Y+i)}!U&&R.length*A*A>=.6&&u.push([x,R]),x++}q.strokeStyle=se[v.ch],q.lineWidth=Q;const b=Math.round(12/A);let P=0;for(const[L,X]of u.slice(0,600)){const R=X.length*A*A,U=R<40?1:R<400?2:3,Y=[],ne=X.filter(ce=>{const le=ce%i;return le>0&&E[ce-1]||le<i-1&&E[ce+1]||E[ce-i]||E[ce+i]}),ge=Math.sqrt(X.length)*.75;for(let ce=0;ce<U;ce++){P++;const le=[];let Le=0;for(const ue of ne)Y.some(Ye=>Math.hypot(Ye%i-ue%i,(Ye/i|0)-(ue/i|0))<ge)||(h[ue]=P,p[ue]=-1,w[ue]=0,le.push(ue));let pe=-1;for(;Le<le.length;){const ue=le[Le++],Ye=ue%i,st=ue/i|0;if(w[ue]>b)break;for(const de of[Ye>0?ue-1:-1,Ye<i-1?ue+1:-1,st>0?ue-i:-1,st<f-1?ue+i:-1])if(!(de<0||h[de]===P)){if(!E[de]){if(j[de]!==L){p[de]=ue,pe=de;break}continue}h[de]=P,p[de]=ue,w[de]=w[ue]+1,le.push(de)}if(pe>=0)break}if(pe<0)break;let be=pe;for(;p[be]>=0&&E[p[be]];)be=p[be];const Ge=p[be]>=0?p[be]:be;Y.push(Ge);const We=(Ge%i+.5)/i*y,He=((Ge/i|0)+.5)/f*Ae,re=(pe%i+.5)/i*y,Ne=((pe/i|0)+.5)/f*Ae,je=Math.hypot(re-We,Ne-He)||1,g=(re-We)/je*.5*H,Ve=(Ne-He)/je*.5*H;q.beginPath(),q.moveTo(We-g,He-Ve),q.lineTo(re+g,Ne+Ve),q.stroke()}}})}const[Re,ae]=G(),Ee=a*a*f/i,ye=o.dripLen||8,xe=o.dripW||.9,ve=o.drips||0,Be=o.splat||0,ke=r.map((F,q)=>[F,q]).filter(([F])=>F.ch!=null&&F.ch>=0);if(ke.forEach(([F,q],Q)=>{if(ve<=0)return;const j=ee[q],l=[];for(let B=0;B<k-i;B++)j[B]&&!j[B+i]&&l.push(B);const h=.35+.65*(Q+1)/ke.length,p=Math.min(260,Math.round(ve*l.length*A*.06*h));if(!l.length)return;ae.fillStyle=se[F.ch];let w=0,v=0;for(;w<p&&v<p*8;){v++;const B=l[n()*l.length|0],E=B%i,x=B/i|0;if(n()>.15+mr(E*A/14,x*A/14,t+q*31))continue;w++;let u=ye*Math.exp(.75*m());n()<.25&&(u*=.25),u=Math.max(.8,Math.min(150,u));const b=xe*(.55+.9*n())*(.7+.3*Math.min(1,u/10)),P=(E+n())*A,L=(x+1)*A-(.3+n()*1.2),X=(n()-.5)*.8,R=.06+n()*.12,U=2+n()*4,Y=n()*6.28;ae.beginPath();const ne=Math.max(.04,b*.18);let ge=P,ce=L,le=b/2;for(let pe=0;pe<=1.0001;pe+=ne/u){ce=L+pe*u,ge=P+X*pe+R*Math.sin(pe*u/U+Y),le=b/2*(1-.45*pe)*(pe<.08?1+(.08-pe)/.08*.6:1);const be=Math.max(.6,le*H);ae.moveTo(ge*H+be,ce*H),ae.arc(ge*H,ce*H,be,0,6.2832)}const Le=le*(1.45+.6*n());ae.moveTo(ge*H+Le*H,(ce+Le*.4)*H),ae.arc(ge*H,(ce+Le*.4)*H,Math.max(.7,Le*H),0,6.2832),ae.fill()}}),Be>0&&ke.length){const F=ke[ke.length-1],q=ee[F[1]],Q=[];for(let h=0;h<k;h+=3)q[h]&&Q.push(h);const j=Math.min(900,Math.round(Be*220*Ee/62370)),l=o.splatSize||.8;for(let h=0;h<j;h++){const p=n()<.75?F:ke[n()*ke.length|0];ae.fillStyle=se[p[0].ch];let w,v;if(Q.length&&n()<.65){const E=Q[n()*Q.length|0];w=(E%i+.5)*A+m()*22,v=((E/i|0)+.5)*A+m()*22}else w=n()*a,v=n()*a*f/i;const B=Math.max(.06,Math.min(4.5,l*.5*Math.exp(.8*m())));if(ae.beginPath(),n()<.12){const E=n()*6.28;ae.ellipse(w*H,v*H,B*H*2.4,B*H*.8,E,0,6.2832)}else ae.arc(w*H,v*H,Math.max(.6,B*H),0,6.2832);if(n()<.45){const E=2+(n()*6|0),x=n()*6.28;for(let u=0;u<E;u++){const b=B*(1.3+n()*2.6),P=x+(n()-.5)*1.3,L=Math.max(.04,B*(.1+n()*.3)),X=(w+Math.cos(P)*b)*H,R=(v+Math.sin(P)*b)*H;ae.moveTo(X+L*H,R),ae.arc(X,R,Math.max(.5,L*H),0,6.2832)}}ae.fill()}}let ie=null;if(o.cloud){const q=Math.ceil(i/4),Q=Math.ceil(f/4),j=new Float32Array(q*Q);for(let v=0;v<k;v++){let B=0;for(const E of ee)if(E[v]){B=1;break}if(B){const E=((v/i|0)/4|0)*q+(v%i/4|0);j[E]=1}}const l=Ut(j,q,Q,(o.cloudMm||18)/(A*4));let h=0;for(const v of l)h=Math.max(h,v);ie=document.createElement("canvas"),ie.width=q,ie.height=Q;const p=ie.getContext("2d"),w=p.createImageData(q,Q);for(let v=0;v<q*Q;v++){const B=Math.min(1,l[v]/(h*.55+1e-6));w.data[v*4]=Math.round(255*Math.pow(B,.8)),w.data[v*4+3]=255}p.putImageData(w,0,0)}return{drip:Re,bridge:J,cloud:ie}}function ta(e){const{gl:o}=e;let a=null,t=null,n=0,r=0,m=null,c=null;const s=o.createTexture(),d=o.createTexture(),i=o.createTexture();let f,k=null;const A=()=>{if(!k){k=document.createElement("canvas"),k.width=k.height=1;const _=k.getContext("2d");_.fillStyle="#000",_.fillRect(0,0,1,1)}return k};function S(){return a||(a={scut:e.compile(sr),spray:e.compile(ir)}),[a.scut,a.spray]}function T(_,z){if(S(),m||(m=e.texFrom(fr(),{wrap:o.REPEAT,mip:!0})),t&&_===n&&z===r)return;t&&Object.values(t).forEach(e.freeTarget),n=_,r=z;const $=Math.max(1,_>>2),M=Math.max(1,z>>2);t={b1:e.target(_,z),b2:e.target(_,z),sm:e.target(_,z,2),sq:e.target($,M,2),sw:e.target($,M,2)}}function C(_,z,$,M,D,I,N,K,ee=!1){T(I,N);const W=Object.assign({},lr,_),y=t,Ae=a,H=I/W.printW,G=(W.layers||[]).slice(0,5),se=G.length,J=vt(W.seed*6151+3),Re=qe(W.srcPaper||[1,1,1]).map(u=>Math.max(u,.02)),ae=u=>qe(te(u)).map((b,P)=>Math.min(1,b/Re[P])),Ee=[],ye=[],xe=[],ve=[],Be=[],ke=[],ie=[];let F=0;for(let u=0;u<5;u++){const b=G[u]||{kind:0,thr:2,hex:"#000000"};Ee.push(b.kind|0),ye.push(b.thr==null?.5:b.thr),xe.push(b.ch==null?-1:b.ch),Be.push(b.op==null?.97:b.op),ve.push(...qe(te(b.hex))),ke.push(...b.key?ae(b.key):[1,1,1]),u<se&&b.kind===1&&(F=u+1);const P=J()*Math.PI*2,L=W.misreg*Math.sqrt(J());ie.push(Math.cos(P)*L,Math.sin(P)*L)}const q=W.maps||{drip:null,bridge:null,cloud:null};q!==f&&(e.texFrom(q.drip||A(),{},s),e.texFrom(q.bridge||A(),{},d),e.texFrom(q.cloud||A(),{},i),f=q);const Q=q.drip?Math.max(.03,Math.min(.5,.5*q.drip.width/I)):.5,j=W.accKey?ae(W.accKey):[1,1,1],l=G.some(u=>u.kind===3)?1:0,h=qe(te(W.support)),p=qe(te(W.cloudHex||"#f4f4f0")),w=(u,b,P,L)=>e.run(u,b,P,X=>{X.f("uOff",0,0),X.f("uImg",I,N),L(X)});w("PREP",e.PR.prep,z.prep,u=>{u.t("uSrc",$),u.f("uSrcRes",M,D),u.f("uSmoothPx",W.smooth*M/W.printW),u.f("uSrcPaper",...W.srcPaper||[1,1,1]),u.f("uPaper",1,1,1)});const v=(u,b,P,L,X,R)=>w(`BLUR ${u}`,e.PR.blur,P,U=>{U.t("uTexA",b.t[0]),U.t("uTexB",b.t[b.t.length>1?1:0]),U.f("uDir",L,X),U.f("uSig",R)}),B=Math.max(.05,W.cut*.5*H);v("cut H",z.prep,y.b1,1,0,B),v("cut V",y.b1,y.b2,0,1,B),w("SCUT",Ae.scut,y.sm,u=>{u.f("uPxMm",H),u.f("uSeed",W.seed),u.t("uSimp",y.b2.t[0]),u.t("uBr",d),u.i("uNL",se),u.i("uNK",F),u.i("uAccOn",l),u.iv("uKind",Ee),u.iv("uCh",xe),u.fv("uThr",ye,1),u.fv("uKey",ke,3),u.f("uAccK",j[0],j[1],j[2]),u.fv("uOffs",ie,2),u.f("uFacet",W.facet),u.f("uAA",Math.max(.008,Math.min(.05,.1/Math.max(.7,B))))});const E=Math.max(.3,W.liftMm*H/4);ee||(v("lift ¼ H",y.sm,z.qtmp,1,0,E),v("lift ¼ V",z.qtmp,y.sq,0,1,E),v("wide ¼ H",y.sq,z.qtmp,1,0,E*2),v("wide ¼ V",z.qtmp,y.sw,0,1,E*2));const x=ee?c??=e.texFrom(A()):null;w("SPRAY",Ae.spray,z.comp,u=>{u.f("uPxMm",H),u.f("uSeed",W.seed),u.t("uMA",y.sm.t[0]),u.t("uMB",y.sm.t[1]),u.t("uQA",x??y.sq.t[0]),u.t("uQB",x??y.sq.t[1]),u.t("uWA",x??y.sw.t[0]),u.t("uWB",x??y.sw.t[1]),u.t("uDr",s),u.t("uCl",i),u.t("uSpT",m),u.i("uNL",se),u.i("uSup",W.supType|0),u.iv("uCh",xe),u.fv("uLc",ve,3),u.fv("uOp",Be,1),u.f("uSupLin",...h),u.f("uCloudLin",...p),u.f("uSupTex",W.supTex),u.f("uLift",W.lift),u.f("uOver",W.over),u.f("uLoad",W.load),u.f("uMist",W.mist),u.f("uDrop",W.drop),u.f("uCloud",q.cloud?W.cloud:0),u.f("uSpN",yo),u.f("uTp",yo/(143.36*W.drop*H)),u.f("uDrTp",Q),u.f("uLiftScale",W.liftScale)}),w("SCAN",e.PR.scan,K?z.out:null,u=>{u.f("uSeed",W.seed),u.t("uComp",z.comp.t[0]),u.f("uBlurPx",W.scanBlur),u.f("uNoise",W.scanNoise),u.i("uNorm",0),u.f("uPaper",...h)})}function O(){t&&Object.values(t).forEach(e.freeTarget),t=null,n=r=0}return{render:C,programs:S,trim:O}}function Ze(e,o,a){const t=e.indexOf(o);if(t<0||e.indexOf(o,t+1)>=0)throw new Error(`[SuperRiso] shader patch does not match exactly once: ${o.slice(0,60)}`);return e.slice(0,t)+a+e.slice(t+o.length)}const oa=`    float v=pick(a,b,i); float d=pick(sA,sB,i);
`,vr=`    put(A,B,i, mix(edge, v, tone)); } }
`,Ra=Ze(Ze(wa,oa,oa+`    if(!(v<=0. && d<=0. && pick(lA,lB,i)<=0.)){
`),vr,`    put(A,B,i, mix(edge, v, tone)); } } }
`),aa=2,na=4,ra=8,gr=15,ko=16,xr=Ze(Ra,"for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ float k=exp(-float(i*i+j*j)/2.); vec2 o2=vec2(i,j)*r*.5/uRes; a+=texture(uScrA","for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ float k=exp(-float(i*i+j*j)/2.); vec2 o2=vec2(i,j)*r*.5/uRes; a+=texture(uScrA"),br=Ze(Sa,"for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ float k=exp(-float(i*i+j*j)/(2.*r*r)); a+=s2l","for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ float k=exp(-float(i*i+j*j)/(2.*r*r)); a+=s2l"),yr=Ze(Ze(Ze(_o,`for(int j=0;j<3;j++) for(int i=0;i<3;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+(vec2(i,j)-1.)/3.*px;`,`for(int j=0;j<2;j++) for(int i=0;i<2;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+(vec2(i,j)-.5)/2.*px;`),"return cov/9.; }","return cov/4.; }"),"// El campo está ecualizado: umbral x → cobertura x. Se integra con 9 submuestras por píxel, como el sensor del escáner.","// [preview C2a] 4 submuestras por píxel en lugar de 9."),kr=Ze(Ze(Ze(_o,`for(int j=0;j<3;j++) for(int i=0;i<3;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+(vec2(i,j)-1.)/3.*px;`,`for(int j=0;j<1;j++) for(int i=0;i<1;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+vec2(i,j)*px;`),"return cov/9.; }","return cov; }"),"// El campo está ecualizado: umbral x → cobertura x. Se integra con 9 submuestras por píxel, como el sensor del escáner.","// [ligero] 1 submuestra por píxel en lugar de 9."),Mr=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uT; out vec4 o;
void main(){ o=texelFetch(uT, ivec2(gl_FragCoord.xy), 0); }`,sa=new Map,ia=(e,o)=>{let a=sa.get(e);return a||(a=o(),sa.set(e,a)),a};function wr(e){const a=document.createElement("canvas");a.width=a.height=1024;const t=a.getContext("2d");t.fillStyle="#000",t.fillRect(0,0,1024,1024);const n=vt(e);t.lineCap="round";for(let r=0;r<2600;r++){const m=(.25+n()*n()*1.6)*85,c=n()*Math.PI*2,s=n()*1024,d=n()*1024,i=(n()-.5)*.9,f=(.012+n()*.03)*85;t.strokeStyle=`rgba(255,255,255,${.15+n()*.55})`,t.lineWidth=f;for(const k of[-1024,0,1024])for(const A of[-1024,0,1024]){const S=s+k,T=d+A;S<-m-10||S>1024+m+10||T<-m-10||T>1024+m+10||(t.beginPath(),t.moveTo(S,T),t.quadraticCurveTo(S+Math.cos(c+i)*m*.5,T+Math.sin(c+i)*m*.5,S+Math.cos(c)*m,T+Math.sin(c)*m),t.stroke())}}return a}function Sr(e){const a=document.createElement("canvas");a.width=a.height=1024;const t=a.getContext("2d");t.fillStyle="#000",t.fillRect(0,0,1024,1024);const n=vt(e);t.lineCap="round",t.globalCompositeOperation="lighter";const r=1024/61;for(let m=0;m<70;m++){const c=n()<.7?"255,0,0":"0,255,0",s=(.4+n()*n()*3.5)*r,d=n()*Math.PI*2,i=n()*1024,f=n()*1024,k=(n()-.5)*1.6,A=(.015+n()*.03)*r;t.strokeStyle=`rgba(${c},${.35+n()*.5})`,t.lineWidth=Math.max(.6,A);for(const S of[-1024,0,1024])for(const T of[-1024,0,1024]){const C=i+S,O=f+T;C<-s||C>1024+s||O<-s||O>1024+s||(t.beginPath(),t.moveTo(C,O),t.bezierCurveTo(C+Math.cos(d+k)*s*.35,O+Math.sin(d+k)*s*.35,C+Math.cos(d-k)*s*.7,O+Math.sin(d-k)*s*.7,C+Math.cos(d)*s,O+Math.sin(d)*s),t.stroke())}}for(let m=0;m<160;m++){t.fillStyle=`rgba(255,0,0,${.2+n()*.6})`;const c=(.02+n()*n()*.12)*r;t.beginPath(),t.arc(n()*1024,n()*1024,Math.max(.5,c),0,7),t.fill()}return a}function Ba(e,o,a={}){const t=e.getContext("webgl2",{preserveDrawingBuffer:a.preserveDrawingBuffer??!0,antialias:!1,premultipliedAlpha:!1});if(!t)throw new Error("WebGL2 no disponible");const n=t.getParameter(t.MAX_TEXTURE_SIZE),r=t.getExtension("KHR_parallel_shader_compile"),m=new Set;function c(l){const h=t.createProgram(),p=[];let w=null,v=!1;const B=()=>{if(!v){v=!0,m.delete(B);for(const[E,x]of[[t.VERTEX_SHADER,Vo],[t.FRAGMENT_SHADER,l]]){const u=t.createShader(E);t.shaderSource(u,x),t.compileShader(u),t.attachShader(h,u),p.push(u)}t.bindAttribLocation(h,0,"p"),t.linkProgram(h)}};return i.push([l,B]),r&&Qo()?m.add(B):B(),{p:h,done:()=>!!w||v&&(!r||!!t.getProgramParameter(h,r.COMPLETION_STATUS_KHR)),get u(){if(w)return w;if(m.forEach(u=>u()),!t.getProgramParameter(h,t.LINK_STATUS)){const u=p.find(b=>!t.getShaderParameter(b,t.COMPILE_STATUS));throw new tn(u?t.getShaderInfoLog(u)??"shader compile error":t.getProgramInfoLog(h)??"program link error")}const E={},x=t.getProgramParameter(h,t.ACTIVE_UNIFORMS);for(let u=0;u<x;u++){const b=t.getActiveUniform(h,u);E[b.name.replace(/\[0\]$/,"")]=t.getUniformLocation(h,b.name)}return w=E}}}const s=new Map,d=l=>{let h=s.get(l);return h||(h=c(l),s.set(l,h)),h},i=[];let f=0;const k={fill:yn,sep0:bn,lut:gn,prep:xn,sep:kn,blur:Mn,screen:_o,spread:wa,compose:wn,scan:Sa},A={},S=new Proxy({},{get:(l,h)=>A[h]??=c(k[h])}),T=()=>Object.keys(k).map(l=>S[l]);let C=null;const O=l=>{const h=l.preview??0,p=!!l.lossless||h!==0;return{screen:!!(h&ko)?d(kr):h&ra?d(yr):S.screen,spread:h&aa?d(xr):p?d(Ra):S.spread,scan:h&na?d(br):S.scan}},_=()=>{r&&(C&&t.deleteSync(C),C=t.fenceSync(t.SYNC_GPU_COMMANDS_COMPLETE,0),t.flush())},z=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,z),t.bufferData(t.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),t.STATIC_DRAW),t.enableVertexAttribArray(0),t.vertexAttribPointer(0,2,t.FLOAT,!1,0,0);function $(l,h,{filter:p=t.LINEAR,wrap:w=t.CLAMP_TO_EDGE}={}){const v=t.createTexture();return t.bindTexture(t.TEXTURE_2D,v),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,l,h,0,t.RGBA,t.UNSIGNED_BYTE,null),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,p),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,p),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,w),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,w),v}function M(l,{filter:h=t.LINEAR,wrap:p=t.CLAMP_TO_EDGE,mip:w=!1}={},v=t.createTexture()){return t.bindTexture(t.TEXTURE_2D,v),t.pixelStorei(t.UNPACK_FLIP_Y_WEBGL,!1),t.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,t.RGBA,t.UNSIGNED_BYTE,l),w&&t.generateMipmap(t.TEXTURE_2D),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,w?t.LINEAR_MIPMAP_LINEAR:h),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,h),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,p),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,p),v}function D(l,h,p=1){const w=t.createFramebuffer();t.bindFramebuffer(t.FRAMEBUFFER,w);const v=[];for(let B=0;B<p;B++){const E=$(l,h);t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0+B,t.TEXTURE_2D,E,0),v.push(E)}return t.drawBuffers(v.map((B,E)=>t.COLOR_ATTACHMENT0+E)),{f:w,t:v,w:l,h}}function I(l){l.t.forEach(h=>t.deleteTexture(h)),t.deleteFramebuffer(l.f)}const N=Cn(t);function K(l,h,p,w){const v=p?p.w:e.width,B=p?p.h:e.height,E=h.u;t.useProgram(h.p),t.bindFramebuffer(t.FRAMEBUFFER,p?p.f:null),t.viewport(0,0,v,B);let x=0;const u={t(P,L){E[P]!=null&&(t.activeTexture(t.TEXTURE0+x),t.bindTexture(t.TEXTURE_2D,L),t.uniform1i(E[P],x),x++)},f(P,...L){const X=E[P];X!=null&&(L.length===1?t.uniform1f(X,L[0]):L.length===2?t.uniform2f(X,L[0],L[1]):L.length===3?t.uniform3f(X,L[0],L[1],L[2]):t.uniform4f(X,L[0],L[1],L[2],L[3]))},i(P,L){E[P]!=null&&t.uniform1i(E[P],L)},fv(P,L,X){const R=E[P];if(R==null)return;const U=new Float32Array(L);X===1?t.uniform1fv(R,U):X===2?t.uniform2fv(R,U):t.uniform3fv(R,U)},m2(P,L){E[P]!=null&&t.uniformMatrix2fv(E[P],!1,new Float32Array(L))},iv(P,L){E[P]!=null&&t.uniform1iv(E[P],new Int32Array(L))}};u.f("uRes",v,B),w&&w(u);const b=N.mode==="off"?null:N.before(l,{w:v,h:B,att:p?p.t.length:1});t.drawArrays(t.TRIANGLES,0,3),N.mode!=="off"&&N.after(l,b)}const ee=M(o.green,{wrap:t.REPEAT}),W={b:M(o.exBlack,{wrap:t.REPEAT,mip:!0}),bs:[o.exBlack.width,o.exBlack.height],r:M(o.exRed,{wrap:t.REPEAT,mip:!0}),rs:[o.exRed.width,o.exRed.height],lut:M(o.exLut)},y=M(ia("fib11",()=>wr(11)),{wrap:t.REPEAT,mip:!0}),Ae=M(ia("inc23",()=>Sr(23)),{wrap:t.REPEAT,mip:!0}),H=l=>{l.t("uExB",W.b),l.t("uExR",W.r),l.t("uExLut",W.lut),l.f("uExBSize",W.bs[0],W.bs[1]),l.f("uExRSize",W.rs[0],W.rs[1]),l.f("uExPxMm",vn)};let G=null,se=null;const J=()=>({gl:t,compile:c,run:K,target:D,freeTarget:I,texFrom:M,greenTex:ee,fibTex:y,PR:{prep:S.prep,blur:S.blur,scan:S.scan}}),Re=D(1089,33,2);let ae="";const Ee=t.createTexture();let ye=0,xe=0,ve=null,Be=0,ke=0;function ie(l,h){if(l===Be&&h===ke)return;Be=l,ke=h,ve&&Object.values(ve).forEach(I);const p=Math.max(1,l>>2),w=Math.max(1,h>>2);ve={prep:D(l,h),sep:D(l,h,2),tmp:D(l,h,2),loc:D(l,h,2),qtmp:D(p,w,2),sol:D(p,w,2),scr:D(l,h,2),cov:D(l,h,2),comp:D(l,h),out:D(l,h)},e.width=l,e.height=h}const F=t.getExtension("EXT_disjoint_timer_query_webgl2");let q=null;function Q(){if(!F||!q||!t.getQueryParameter(q,t.QUERY_RESULT_AVAILABLE))return;t.getParameter(F.GPU_DISJOINT_EXT)||(j.gpuMs=t.getQueryParameter(q,t.QUERY_RESULT)/1e6),t.deleteQuery(q),q=null}const j={canvas:e,gl:t,lastMs:0,width:0,height:0,gpuMs:null,lastUploadMs:0,lastMipMs:0,profiler:N,lastVariants:"",setSource(l,h=!0){ye=l.width,xe=l.height;const p=performance.now();M(l,{},Ee);const w=performance.now();h&&(t.bindTexture(t.TEXTURE_2D,Ee),t.generateMipmap(t.TEXTURE_2D),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR_MIPMAP_LINEAR)),j.lastUploadMs=w-p,j.lastMipMs=performance.now()-w},invalidateLut(){ae=""},trim(){ve&&Object.values(ve).forEach(I),ve=null,Be=ke=0,G?.trim(),se?.trim(),e.width=e.height=1},present(){if(!ve)return;const l=ve;K("PRESENT",d(Mr),null,h=>{h.t("uT",l.out.t[0])})},finish(){t.bindFramebuffer(t.FRAMEBUFFER,null),t.readPixels(0,0,1,1,t.RGBA,t.UNSIGNED_BYTE,new Uint8Array(4))},destroy(){t.getExtension("WEBGL_lose_context")?.loseContext()},ready(l="riso",h=0,...p){if(!r||!Qo())return!0;const w=l==="xerox"?(G??=Jo(J())).programs(h):l==="stencil"?(se??=ta(J())).programs():p.flatMap(B=>Object.values(O(B))),v=l==="riso"?T():[S.prep,S.blur,S.scan];if(i.length){const B=i.splice(0);f++,_n(Vo,B.map(E=>E[0])).then(()=>{f--,B.forEach(E=>E[1]()),_()})}if(f)return!1;if(C){if(t.getSyncParameter(C,t.SYNC_STATUS)!==t.SIGNALED)return!1;t.deleteSync(C),C=null}return v.every(B=>B.done())&&w.every(B=>B.done())},render(l,h={}){const p=Object.assign({},Bn,l),w=h.preview??0,v=!!h.lossless||w!==0,B=!!(w&ko),E=(g,Ve)=>w&g?"preview":v&&Ve?"lossless":"lab";j.lastVariants=`screen:${B?"light":E(ra,!1)} spread:${E(aa,!0)} scan:${E(na,!1)}`;const x=performance.now();Q(),N.mode!=="off"&&N.frameStart();const u=F&&!q&&N.mode!=="timer"?t.createQuery():null;u&&t.beginQuery(F.TIME_ELAPSED_EXT,u);let b=Math.round(p.printW*p.pxmm),P=Math.round(b*xe/ye);const L=Math.min(n,6144);if(Math.max(b,P)>L){const g=L/Math.max(b,P);b=Math.round(b*g),P=Math.round(P*g)}const X=l.tech==="xerox"||l.tech==="stencil";X&&(b=Math.max(4,b&-4),P=Math.max(4,P&-4)),ie(b,P),j.width=b,j.height=P;const R=ve;if(X){const g={prep:R.prep,qtmp:R.qtmp,comp:R.comp,out:R.out};return l.tech==="stencil"?(se??=ta(J())).render(l,g,Ee,ye,xe,b,P,!!h.toTexture,B):(G??=Jo(J())).render(l,g,Ee,ye,xe,b,P,!!h.toTexture,B),j.lastVariants=(l.tech??"xerox")+(B?" light":""),u&&(t.endQuery(F.TIME_ELAPSED_EXT),q=u),t.flush(),j.lastMs=performance.now()-x,j}T();const U=b/p.printW,Y=qe(te(p.paper)),ne=Math.min(it,p.inks.length),ge=p.inks.concat(Array(it).fill("#000000")).slice(0,it),ce=p.opac.concat(Array(it).fill(.15)).slice(0,it),le=[];for(let g=0;g<it;g++)le.push(...qe(te(Ht(ge[g]))));const Le=ge.map(g=>oe(te(Ht(g)))[0]<.42?0:1),pe=JSON.stringify([ge,ce,ne,p.paper,p.inkCost,p.pair]);pe!==ae&&(K("LUT",S.lut,Re,g=>{g.fv("uInk",le,3),g.i("uN",ne),g.f("uPaper",...Y),g.f("uMu",p.inkCost*.25)}),ae=pe),K("PREP",S.prep,R.prep,g=>{g.t("uSrc",Ee),g.f("uSrcRes",ye,xe),g.f("uSmoothPx",p.smooth*ye/p.printW),g.f("uSrcPaper",...p.srcPaper),g.f("uPaper",...Y)});const be=vt(p.seed*7919+13),Ge=[],We=[];for(let g=0;g<it;g++){const Ve=(be()*2-1)*p.rot*Math.PI/180,ue=1+(be()*2-1)*p.scl/1e3,Ye=Math.cos(Ve)*ue,st=Math.sin(Ve)*ue;Ge.push(Ye,st,-st,Ye);const de=be()*Math.PI*2,Xo=p.misreg*Math.sqrt(be());We.push(Math.cos(de)*Xo,Math.sin(de)*Xo)}K("SEP0",S.sep0,R.tmp,g=>{g.t("uPrep",R.prep.t[0]),g.t("uSetA",Re.t[0]),g.t("uSetB",Re.t[1]),g.i("uN",ne),g.f("uMinDot",p.minDot)});const He=Math.max(.2,p.misreg*.9+.12),re=Math.max(.3,He*U/4);K("BLUR fill ¼ H",S.blur,R.qtmp,g=>{g.t("uTexA",R.tmp.t[0]),g.t("uTexB",R.tmp.t[1]),g.f("uDir",1,0),g.f("uSig",re)}),K("BLUR fill ¼ V",S.blur,R.sol,g=>{g.t("uTexA",R.qtmp.t[0]),g.t("uTexB",R.qtmp.t[1]),g.f("uDir",0,1),g.f("uSig",re)}),K("FILL",S.fill,R.loc,g=>{g.t("uRawA",R.tmp.t[0]),g.t("uRawB",R.tmp.t[1]),g.t("uWA",R.sol.t[0]),g.t("uWB",R.sol.t[1]),g.i("uN",ne),g.f("uFill",p.fill)}),K("WARP",S.sep,R.sep,g=>{g.f("uPxMm",U),g.t("uSA",R.loc.t[0]),g.t("uSB",R.loc.t[1]),g.i("uN",ne),g.f("uCtr",p.printW/2,P/U/2),g.m2("uM",Ge),g.fv("uT",We,2)});const Ne=(g,Ve,ue,Ye,st)=>{K(`BLUR ${g} H`,S.blur,ue,de=>{de.t("uTexA",Ve.t[0]),de.t("uTexB",Ve.t[1]),de.f("uDir",1,0),de.f("uSig",st)}),K(`BLUR ${g} V`,S.blur,Ye,de=>{de.t("uTexA",ue.t[0]),de.t("uTexB",ue.t[1]),de.f("uDir",0,1),de.f("uSig",st)})};Ne("loc",R.sep,R.tmp,R.loc,.22*U),Ne("sol ¼",R.sep,R.qtmp,R.sol,1.5*U/4);const je=O(h);return K("SCREEN",je.screen,R.scr,g=>{H(g),g.f("uPxMm",U),g.f("uSeed",p.seed),g.t("uSepA",R.sep.t[0]),g.t("uSepB",R.sep.t[1]),g.t("uSolA",R.sol.t[0]),g.t("uSolB",R.sol.t[1]),g.t("uLocA",R.loc.t[0]),g.t("uLocB",R.loc.t[1]),g.t("uGreen",ee),g.i("uN",ne),g.i("uMode",+p.screen),g.f("uGrain",p.grain),g.f("uLoad",p.inkLoad),g.f("uLpi",p.lpi),g.f("uMottle",p.mottle),g.f("uStarve",p.starve),g.f("uTexAmp",p.texAmp),g.f("uStreak",p.streak),g.f("uSolidLv",p.solidLv),g.fv("uExSel",Le,1),g.f("uTrap",p.trap)}),K("SPREAD",je.spread,R.cov,g=>{H(g),g.f("uPxMm",U),g.f("uSeed",p.seed),g.t("uScrA",R.scr.t[0]),g.t("uScrB",R.scr.t[1]),g.t("uSepA",R.sep.t[0]),g.t("uSepB",R.sep.t[1]),g.t("uLocA",R.loc.t[0]),g.t("uLocB",R.loc.t[1]),g.i("uN",ne),g.f("uBleedPx",p.bleed*U),g.f("uGain",p.gain),g.f("uEdge",p.edge),g.f("uSolidLv",p.solidLv),g.fv("uExSel",Le,1)}),K("COMPOSE",S.compose,R.comp,g=>{H(g),g.f("uPxMm",U),g.f("uSeed",p.seed),g.t("uCovA",R.cov.t[0]),g.t("uCovB",R.cov.t[1]),g.t("uSolA",R.sol.t[0]),g.t("uSolB",R.sol.t[1]),g.f("uStarve",p.starve),g.t("uFib",y),g.t("uInc",Ae),g.i("uN",ne),g.fv("uInk",le,3),g.fv("uOp",ce,1),g.f("uPaper",...Y),g.f("uPaperTex",p.paperTex),g.f("uFibers",p.fibers),g.f("uIncl",p.incl),g.f("uVoids",p.voids),g.f("uMottle",p.mottle),g.f("uTexAmp",p.texAmp),g.fv("uExSel",Le,1)}),K("SCAN",je.scan,h.toTexture?R.out:null,g=>{g.f("uSeed",p.seed),g.t("uComp",R.comp.t[0]),g.f("uBlurPx",p.scanBlur),g.f("uNoise",p.scanNoise),g.i("uNorm",+p.normWhite),g.f("uPaper",...Y)}),u&&(t.endQuery(F.TIME_ELAPSED_EXT),q=u),t.flush(),j.lastMs=performance.now()-x,j}};return j}const Fa=new URLSearchParams(window.location.search),pt=Fa.get("srdebug")==="1",Se=pt?Fa:new URLSearchParams,Pr=["srres","srpipe","srhold","srpreview","srprevmask"],V={preserveDrawingBuffer:Se.get("srpdb")!=="0",resScale:Math.min(1,Math.max(.25,Number(Se.get("srres"))||1)),mip:Se.get("srmip")!=="0",bypass:Se.get("srbypass")==="1",darkPaperFromBase:Se.get("srdarkpaper")==="bg",simUpload:Se.get("srsim")==="1",offscreenBack:Se.get("sroff")==="1",bitmapUpload:Se.get("srbitmap")==="1",pipe:Se.get("srpipe")==="2"?2:Se.get("srpipe")==="1"?1:0,hold:Se.get("srhold")==="1",lossless:Se.get("srlossless")!=="0",preview:Se.get("srpreview")==="1"?15:Math.max(0,Math.min(15,Number(Se.get("srprevmask"))||0)),auto:!Pr.some(e=>Se.has(e)),forceLevel:Se.get("srlevel")==="preview"?"preview":Se.get("srlevel")==="full"?"full":null},Da={preserveDrawingBuffer:!0,resScale:1,mip:!0,bypass:!1,darkPaperFromBase:!1,simUpload:!1,offscreenBack:!1,bitmapUpload:!1,pipe:0,hold:!1,lossless:!0,preview:0,auto:!0,forceLevel:null},Z={lastCallAt:0,isDark:!1,canvasW:0,canvasH:0,preset:"",speed:0,offscreenFallback:!1,bitmapLagFrames:0,pipeSyncFrames:0,pipeFrames:0,heldFrames:0,animRefines:0,lastPath:"",level:""},gt={engineInfo:()=>null,profiler:()=>null,recreateEngine:()=>{}},ro=e=>{const o=e.preserveDrawingBuffer!==void 0&&e.preserveDrawingBuffer!==V.preserveDrawingBuffer,a=e.offscreenBack!==void 0&&e.offscreenBack!==V.offscreenBack;Object.assign(V,e),(o||a)&&gt.recreateEngine()},la=5,ca=30,Ar=12,Er=300,Lr=125,Mo=new Map;let Xe=null,Xt="";const Ca=(e,o)=>`${e}×${o}`;function Tr(e,o){if(V.forceLevel)return xo(V.forceLevel==="preview"),V.forceLevel;const a=Mo.get(Ca(e,o));return a?(xo(a==="preview"),a):"detect"}function ua(e,o,a,t){const n=Ca(e,o);if((!Xe||Xe.size!==n)&&(Xe={size:n,seen:0,samples:[]}),++Xe.seen>la+3*ca&&!Xe.samples.length){Mo.set(n,"full"),Xe=null,Xt=`${n}: sin medida (${t}) → full`;return}if(Xe.seen<=la||a===null||(Xe.samples.push(a),Xe.samples.length<ca))return;const r=[...Xe.samples].sort((s,d)=>s-d),m=r[r.length>>1],c=m>Ar?"preview":"full";Mo.set(n,c),Xe=null,Xt=`${n}: coste p50 ${m.toFixed(1)} ms (${t}) → ${c}`,xo(c==="preview"),pt&&console.info(`[SuperRiso] quality level ${Xt}`)}const Rr=()=>Xt;let Ft=null,so=null,fa=0,jo="";function Br(e,o,a){return!!e&&!!Ft&&o===so&&e.length===Ft.length&&e.every((n,r)=>n===Ft[r])||(fa=a,jo=o!==so?"scene":(e??[]).map((n,r)=>n===Ft?.[r]?"":r).filter(n=>n!=="").join(",")),Ft=e??null,so=o,a-fa}let ma=null,pa=0;function Fr(e,o,a){return a&&o!==ma&&(ma=o,pa++),`${(e??[]).join(",")}|${a?pa:0}`}const Dr=.06,Cr=e=>{if(e.type==="text")return Math.pow(e.fontSize??40,2)*Math.max(1,e.text?.length??1)*.5;let o=1/0,a=1/0,t=-1/0,n=-1/0;for(const r of e.points)r.x<o&&(o=r.x),r.x>t&&(t=r.x),r.y<a&&(a=r.y),r.y>n&&(n=r.y);return Number.isFinite(o)?(t-o)*(n-a)+1:1},qr=(e,o)=>{const a=Math.min(e[0],o[0]);return jt(e,o)<.12+.055*Math.max(0,Math.min(1,(.4-a)/.2))};function _r(e,o,a,t,n,r){const m=new Map,c=new Set(o.map(i=>i*-on));for(const i of e){if(i.isEraser||!i.color||i.points.length===0||c.has(i.zIndex))continue;const f=i.color.toLowerCase();m.set(f,(m.get(f)??0)+Cr(i))}const s=oe(a),d=[];for(const[i,f]of m){if(!/^#[0-9a-f]{6}$/.test(i))continue;const k=oe(te(i));jt(k,s)>=Dr&&d.push({hex:i,L:k,w:f})}if(t&&d.push({hex:t,L:oe(te(t)),w:1/0}),r){const i=[];for(const f of d.sort((k,A)=>A.w-k.w)){const k=i.find(A=>qr(A.L,f.L));k?k.w+=f.w:i.push(f)}d.splice(0,d.length,...i)}for(;d.length>n;){let i=0,f=1,k=1/0;for(let T=0;T<d.length;T++)for(let C=T+1;C<d.length;C++){const O=jt(d[T].L,d[C].L);O<k&&(k=O,i=T,f=C)}const[A,S]=d[i].w>=d[f].w?[i,f]:[f,i];d[A].w+=d[S].w,d.splice(S,1)}return d.sort((i,f)=>f.w-i.w)}function Nr(e,o,a,t,n,r,m){let c;if(a==="cmyk")c=En.slice();else{const s=_r(e,o,n,r,Math.min(it,t),m&&a==="own");if(a==="own")c=s.map(d=>["",d.hex]);else{const d=An.filter(f=>f[0]!=="White"),i=new Set;c=[];for(const f of s){const k=Rn(d,te(f.hex),i);k&&(i.add(k[0]),c.push(k))}}}return c.length||(c=[["Black","#000000"]]),c.sort((s,d)=>oe(te(Ht(d[1])))[0]-oe(te(Ht(s[1])))[0]),{inks:c.map(s=>s[1]),names:c.map(s=>s[0]),opac:c.map(s=>Tn(s[0],s[1])),srcPaper:n}}let Mt=null;function qa(e,o,a,t,n,r=!1){const m=`${a.inkSet}|${a.maxInks}|${t.join(",")}|${n}|${+r}`;if(Mt&&Mt.shapes===e&&Mt.hidden===o&&Mt.key===m)return Mt.inks;const c=Nr(e,o,a.inkSet,a.maxInks,t,n,r);return Mt={shapes:e,hidden:o,key:m,inks:c},c}const jr=(e,o)=>{const a=(e[0]-o[0])*.6,t=e[1]-o[1],n=e[2]-o[2];return a*a+t*t+n*n};function _a(e,o,a,t,n){const r=oe(t);return qa(o,a,{...e,inkSet:"own",maxInks:8},t,n).inks.filter(m=>{const c=oe(te(m));return c[0]>.36&&Math.hypot(c[0]-r[0],c[1]-r[1],c[2]-r[2])>.08}).sort((m,c)=>{const s=oe(te(m)),d=oe(te(c));return Math.hypot(d[1],d[2])-Math.hypot(s[1],s[2])}).slice(0,6)}function Ir(e,o){const a=o.map(m=>oe(te(m))),t=[];for(const m of Object.keys(e)){const c=oe(te(m));a.forEach((s,d)=>{const i=jr(c,s);i<.012&&t.push([i,m,d])})}t.sort((m,c)=>m[0]-c[0]);const n=o.map(()=>null),r=new Set;for(const[,m,c]of t)n[c]!==null||r.has(m)||(n[c]=m,r.add(m));return n}function zr(e,o,a,t,n){const r=e.xerox,m=_a(e,o,a,t,n),c=r.what==="auto"?m.length?"color":"fill":r.what;let s,d=null;if(c==="fill")s=(r.box.length?r.box:an(r).slice(0,3)).slice(0,6).map((i,f)=>({hex:i,id:oo(i),box:f}));else{const i=m.slice(0,Math.max(1,Math.min(r.n,m.length))),f=new Set,k=Ir(r.over,i);s=i.map((A,S)=>{const T=k[S];let C=T?r.over[T]:null;if(!C)if(r.pal==="own")C=A;else{const O=oe(te(A));let _=1e9;for(const z of Ko(r)){if(f.has(z[1]))continue;const $=jt(O,oe(te(z[1])));$<_&&(_=$,C=z[1])}}return f.add(C),{hex:C,id:r.pal==="own"&&!T?void 0:oo(C),zone:A,over:T??void 0}}),d=i.slice()}if(!s.length){const i=Ko(r)[0][1];s=[{hex:i,id:oo(i)}]}return{rows:s,paint:s.map(i=>i.hex),keys:d,what:c,zones:m.length}}let wt=null;function Or(e,o,a,t,n){const r=e.xerox,m=JSON.stringify([r.what,r.pal,r.n,r.over,r.box,r.gv,r.hand,t,n]);if(wt&&wt.shapes===o&&wt.hidden===a&&wt.key===m)return wt.mk;const c=zr(e,o,a,t,n);return wt={shapes:o,hidden:a,key:m,mk:c},c}const Na=(e,o,a)=>{const t=a?1024:560,n=Math.min(1,t/Math.max(e,o));return[Math.max(8,Math.round(e*n)),Math.max(8,Math.round(o*n))]};function io(e,{keys:o,srcPaper:a,fill:t,nk:n,cover:r,seed:m}){const[c,s]=Na(e.width,e.height,t),d=document.createElement("canvas");d.width=c,d.height=s;const i=d.getContext("2d",{willReadFrequently:!0});i.fillStyle="#fff",i.fillRect(0,0,c,s),i.drawImage(e,0,0,c,s);const f=i.getImageData(0,0,c,s).data,k=oe(a),A=new Int8Array(c*s).fill(-1),S=c*s;if(t){const l=new Uint8Array(S);for(let x=0;x<S;x++){const u=oe([f[x*4]/255,f[x*4+1]/255,f[x*4+2]/255]);l[x]=k[0]-u[0]>.14?1:0}const h=new Uint8Array(l);for(let x=0;x<s;x++)for(let u=0;u<c;u++){if(!l[x*c+u])continue;const b=x*c+u;u>0&&(h[b-1]=1),u<c-1&&(h[b+1]=1),x>0&&(h[b-c]=1),x<s-1&&(h[b+c]=1)}const p=new Int32Array(S).fill(-1),w=new Int32Array(S),v=vt((m|0)*977+13);let B=0;const E=Math.max(6,S*12e-5);for(let x=0;x<S;x++){if(h[x]||p[x]>=0)continue;let u=0;w[u++]=x,p[x]=B;const b=[];let P=!1;for(;u;){const U=w[--u];b.push(U);const Y=U%c,ne=U/c|0;(Y===0||ne===0||Y===c-1||ne===s-1)&&(P=!0),Y>0&&!h[U-1]&&p[U-1]<0&&(p[U-1]=B,w[u++]=U-1),Y<c-1&&!h[U+1]&&p[U+1]<0&&(p[U+1]=B,w[u++]=U+1),ne>0&&!h[U-c]&&p[U-c]<0&&(p[U-c]=B,w[u++]=U-c),ne<s-1&&!h[U+c]&&p[U+c]<0&&(p[U+c]=B,w[u++]=U+c)}B++;const L=v(),X=v();if(b.length<E||P&&b.length>S*.05||L>r)continue;const R=Math.min(n-1,Math.floor(X*n));for(const U of b)A[U]=R}for(let x=0;x<3;x++){const u=new Int8Array(A);for(let b=0;b<s;b++)for(let P=0;P<c;P++){const L=b*c+P;if(u[L]>=0||!h[L])continue;const X=P>0&&u[L-1]>=0?u[L-1]:P<c-1&&u[L+1]>=0?u[L+1]:b>0&&u[L-c]>=0?u[L-c]:b<s-1&&u[L+c]>=0?u[L+c]:-1;X>=0&&(A[L]=X)}}}else{const l=o.map(h=>oe(te(h)));for(let h=0;h<S;h++){const p=oe([f[h*4]/255,f[h*4+1]/255,f[h*4+2]/255]),w=Math.hypot(p[0]-k[0],p[1]-k[1],p[2]-k[2]),v=Math.hypot(p[1],p[2]);if(!(w>.08&&(p[0]>.32||v>.12)))continue;let B=-1,E=1e9;for(let x=0;x<l.length;x++){const u=(l[x][0]-p[0])*.6,b=l[x][1]-p[1],P=l[x][2]-p[2],L=u*u+b*b+P*P;L<E&&(E=L,B=x)}E<.045&&(A[h]=B)}}let T=null;if(t){T=document.createElement("canvas"),T.width=c,T.height=s;const l=T.getContext("2d"),h=l.createImageData(c,s);for(let p=0;p<S;p++)h.data[p*4]=(A[p]+1)*36,h.data[p*4+3]=255;l.putImageData(h,0,0)}const C=new Int32Array(S).fill(-1),O=i.createImageData(c,s),_=new Int32Array(S);for(let l=0;l<S;l++)O.data[l*4]=255,O.data[l*4+1]=128,O.data[l*4+2]=0,O.data[l*4+3]=255;let z=0;const $=[];for(let l=0;l<S;l++){if(A[l]<0||C[l]>=0)continue;const h=A[l];let p=0;_[p++]=l,C[l]=z;const w=[];let v=0,B=0,E=0,x=0,u=0,b=0;for(;p;){const re=_[--p];w.push(re);const Ne=re%c,je=re/c|0;v++,B+=Ne,E+=je,x+=Ne*Ne,u+=je*je,b+=Ne*je,Ne>0&&A[re-1]===h&&C[re-1]<0&&(C[re-1]=z,_[p++]=re-1),Ne<c-1&&A[re+1]===h&&C[re+1]<0&&(C[re+1]=z,_[p++]=re+1),je>0&&A[re-c]===h&&C[re-c]<0&&(C[re-c]=z,_[p++]=re-c),je<s-1&&A[re+c]===h&&C[re+c]<0&&(C[re+c]=z,_[p++]=re+c)}if(z++,$.push(v),v<6)continue;const P=B/v,L=E/v,X=x/v-P*P,R=u/v-L*L,U=b/v-P*L,Y=.5*Math.atan2(2*U,X-R),ne=X+R,ge=X*R-U*U,ce=Math.sqrt(Math.max(0,ne*ne/4-ge)),le=ne/2+ce,Le=Math.max(1e-6,ne/2-ce),pe=Math.sqrt(Le/le),be=Math.max(0,Math.min(1,(.62-pe)/.3)),Ge=Math.round(127.5+127.5*Math.cos(2*Y)),We=Math.round(127.5+127.5*Math.sin(2*Y)),He=Math.round(255*be);for(const re of w)O.data[re*4]=Ge,O.data[re*4+1]=We,O.data[re*4+2]=He}const M=c+1>>1,D=s+1>>1,I=M*D,N=Math.max(1,Math.min(6,t?n:o.length)),K=Math.max(6,Math.round(S*4e-4)),ee=document.createElement("canvas");ee.width=3*M,ee.height=N*D;const W=ee.getContext("2d"),y=W.createImageData(3*M,N*D),Ae=y.data,H=255<<16|32768,G=new Int32Array(I),se=new Int16Array(I),J=new Int16Array(I),Re=new Float32Array(I),ae=new Uint8Array(I),Ee=new Uint8Array(I),ye=8,xe=new Uint32Array(Ae.buffer),ve=l=>(255<<24|(l&255)<<16|(l>>8&255)<<8|l>>16)>>>0,Be=ve(H),ke=(255<<24|240)>>>0,ie=new Array(N).fill(M),F=new Array(N).fill(-1),q=new Array(N).fill(D),Q=new Array(N).fill(-1);for(let l=0,h=0;l<s;l++)for(let p=0;p<c;p++,h++){const w=A[h];if(w<0||w>=N)continue;const v=p>>1,B=l>>1;v<ie[w]&&(ie[w]=v),v>F[w]&&(F[w]=v),B<q[w]&&(q[w]=B),B>Q[w]&&(Q[w]=B)}const j=l=>O.data[l*4]<<16|O.data[l*4+1]<<8|O.data[l*4+2];for(let l=0;l<N;l++){for(let x=0;x<D;x++){const u=(l*D+x)*3*M;xe.fill(Be,u,u+2*M),xe.fill(ke,u+2*M,u+3*M)}if(F[l]<0)continue;const h=Math.max(0,ie[l]-ye),p=Math.min(M-1,F[l]+ye),w=Math.max(0,q[l]-ye),v=Math.min(D-1,Q[l]+ye);let B=!1;for(let x=w;x<=v;x++)for(let u=h;u<=p;u++){const b=x*M+u;G[b]=-1,Re[b]=1e9,ae[b]=0;for(let P=0;P<4&&G[b]<0;P++){const L=2*u+(P&1),X=2*x+(P>>1);if(L>=c||X>=s)continue;const R=X*c+L;A[R]===l&&$[C[R]]>=K&&(G[b]=j(R),se[b]=u,J[b]=x,Re[b]=0,B=!0)}}if(!B)continue;const E=(x,u,b,P)=>{if(G[P]<0)return;const L=u-se[P],X=b-J[P],R=L*L+X*X;R<Re[x]&&(Re[x]=R,G[x]=G[P],se[x]=se[P],J[x]=J[P])};for(let x=w;x<=v;x++)for(let u=h;u<=p;u++){const b=x*M+u;u>h&&(E(b,u,x,b-1),x>w&&E(b,u,x,b-M-1)),x>w&&(E(b,u,x,b-M),u<p&&E(b,u,x,b-M+1))}for(let x=v;x>=w;x--)for(let u=p;u>=h;u--){const b=x*M+u;u<p&&(E(b,u,x,b+1),x<v&&E(b,u,x,b+M+1)),x<v&&(E(b,u,x,b+M),u>h&&E(b,u,x,b+M-1))}for(let x=w;x<=v;x++)for(let u=h;u<=p;u++){const b=x*M+u;(u<p&&G[b+1]!==G[b]||x<v&&G[b+M]!==G[b])&&(ae[b]=1,u<p&&(ae[b+1]=1),x<v&&(ae[b+M]=1))}for(let x=w;x<=v;x++)for(let u=h;u<=p;u++){let b=0;for(let P=-3;P<=3&&!b;P++){const L=u+P;L>=h&&L<=p&&(b=ae[x*M+L])}Ee[x*M+u]=b}for(let x=w;x<=v;x++)for(let u=h;u<=p;u++){let b=0;for(let P=-3;P<=3&&!b;P++){const L=x+P;L>=w&&L<=v&&(b=Ee[L*M+u])}ae[x*M+u]=b}for(let x=w;x<=v;x++)for(let u=h;u<=p;u++){const b=x*M+u,P=G[b]>=0?G[b]:H;let L=P,X=4;if(ae[b]&&G[b]>=0){let U=1e9;for(let Y=-3;Y<=3;Y++)for(let ne=-3;ne<=3;ne++){const ge=u+ne,ce=x+Y;if(ge<h||ce<w||ge>p||ce>v)continue;const le=ce*M+ge;if(G[le]===P||G[le]<0)continue;const Le=se[b]-u,pe=J[b]-x,be=se[le]-u,Ge=J[le]-x,We=Math.hypot(se[le]-se[b],J[le]-J[b]);if(We<.001)continue;const He=(be*be+Ge*Ge-Le*Le-pe*pe)/(2*We);He<U&&(U=He,L=G[le])}L!==P&&(X=Math.min(4,Math.max(0,U)))}const R=u+(l*D+x)*3*M;xe[R]=ve(P),xe[R+M]=ve(L),xe[R+2*M]=(255<<24|Math.round(X*60))>>>0}}return W.putImageData(y,0,0),ee.__srOriRows=N,{ori:ee,ids:T}}const ja=300;let Oe=null,wo=0,lo=!1;const St=document.createElement("canvas"),Ur=e=>{typeof requestIdleCallback=="function"?requestIdleCallback(e,{timeout:ja}):setTimeout(e,0)},$r=(e,o)=>!!e.motion&&!!o.motion&&e.scene===o.scene&&e.motion.length===o.motion.length&&e.motion.every((a,t)=>a===o.motion[t]),Gr=()=>wo;function Wr(e,o,a,t,n,r,m){const c=o.what==="fill",s={keys:c?[]:o.keys??o.paint,srcPaper:t,fill:c,nk:o.paint.length,cover:a.fillCover,seed:a.fillSeed};if(!n)return io(e,s);const d=JSON.stringify([c,s.keys,s.nk,c?s.cover:0,c?s.seed:0,t]),i=performance.now(),f={motion:r&&[...r],scene:m};if(!Oe||Oe.key!==d)return Oe={key:d,maps:io(e,s),at:i,sig:f},wo++,Oe.maps;if(!lo&&i-Oe.at>=ja&&!$r(f,Oe.sig)){const[k,A]=Na(e.width,e.height,c);(St.width!==k||St.height!==A)&&(St.width=k,St.height=A),St.getContext("2d").drawImage(e,0,0,k,A),lo=!0,Oe.at=i,Oe.sig=f,Ur(()=>{lo=!1,!(!Oe||Oe.key!==d)&&(Oe.maps=io(St,s),wo++)})}return Oe.maps}const So=300,Xr=200,Kr=e=>oe(te(e))[0]<.3?.995:.97;function da(e,o){const a=oe(te(e));let t=Ho(o)[0][1],n=1e9;for(const[,r]of Ho(o)){const m=oe(te(r)),c=Math.hypot(a[0]-m[0],2*(a[1]-m[1]),2*(a[2]-m[2]));c<n&&(n=c,t=r)}return t}const Hr=e=>oe(e)[0]>.8?e:[1,1,1];function Vr(e,o,a){const t=(e.dark-.5)*.5,n=s=>Math.max(.03,Math.min(.95,s));let r=[],m=null;if(e.mode==="tone"){const s=e.n;r=a(s).map((i,f)=>({kind:0,thr:n(i-t),hex:nn[s][f]})),e.accent&&o.length&&(m=o[0],r.push({kind:3,hex:e.colors==="own"?o[0]:da(o[0],e.sg)}))}else r=o.slice(0,e.n).sort((d,i)=>oe(te(i))[0]-oe(te(d))[0]).map(d=>({kind:1,key:d,hex:e.colors==="own"?d:da(d,e.sg)})),r.push({kind:2,thr:n(Math.max(.5,a(2)[1])-t),hex:"#161616"});return e.manual.length===r.length&&r.forEach((s,d)=>{s.hex=e.manual[d]}),r.forEach(s=>{s.op=Kr(s.hex)}),r.map((s,d)=>d).filter(s=>r[s].kind!==3).slice(-3).forEach((s,d)=>{r[s].ch=d}),{layers:r,accKey:m}}const co=new Map;let xt=null,$t=null,ha=0;const Po=e=>e?[...e]:null;function Yr(e,o){const a=Po(e);return(!a||!$t||a.length!==$t.length||a.some((t,n)=>t!==$t[n]))&&($t=a,ha=o),!!a&&o-ha>=Xr}let Pe=null,Gt=null,uo=!1,Ao=0;const Pt=document.createElement("canvas"),Qr=e=>{typeof requestIdleCallback=="function"?requestIdleCallback(e,{timeout:So}):setTimeout(e,0)},Zr=()=>Ao;function Jr(e,o,a,t){const n=Hr(e.srcPaper),r=performance.now(),m=e.isLive?Yr(e.motion,r):!0,c=_a(e.settings,e.shapes,e.hidden,e.srcPaper,e.darkBase);if(e.isLive&&m){const T=Po(e.motion);(!xt||xt.scene!==e.scene||!T||!xt.cam||T.some((O,_)=>O!==xt.cam[_]))&&(!xt||r-xt.at>=So)&&(co.clear(),xt={scene:e.scene,cam:T,at:r})}const s=T=>{const C=`${T}|${n.join(",")}|${e.bg.join(",")}`;let O=co.get(C);return O||(O=hr(o,n,T,e.bg),co.set(C,O)),O},{layers:d,accKey:i}=Vr(e.s,c,s),f={layers:d,accKey:i,cut:a.cut,bridges:!!a.bridges,bridgeMm:a.bridgeMm,drips:a.drips,dripLen:a.dripLen,dripW:a.dripW,splat:a.splat,splatSize:a.splatSize,cloud:a.cloud,cloudMm:a.cloudMm,seed:t,printW:a.printW,srcPaper:n};if(!e.isLive)return{layers:d,accKey:i,maps:ea(o,f),srcPaper:n};const k=JSON.stringify([d.map(T=>[T.kind,T.thr,T.key,T.ch]),i,f.cut,f.bridges,f.drips,f.splat,f.cloud,t,f.printW,n]),A=Po(e.motion),S=!Pe||Pe.key!==k||Pe.scene!==e.scene||!A||!Pe.cam||A.some((T,C)=>T!==Pe.cam[C]);if(S&&(m||!Pe||Pe.key!==k)&&!uo&&(!Pe||r-Pe.at>=So)){const T=Math.min(1,1024/Math.max(o.width,o.height)),C=Math.max(8,Math.round(o.width*T)),O=Math.max(8,Math.round(o.height*T));(Pt.width!==C||Pt.height!==O)&&(Pt.width=C,Pt.height=O),Pt.getContext("2d").drawImage(o,0,0,C,O),uo=!0;const _=e.scene;Pe&&(Pe.at=r),Qr(()=>{uo=!1,Pe={key:k,maps:ea(Pt,f),at:performance.now(),cam:A,scene:_},Ao++})}return Pe?m&&!S?{layers:d,accKey:i,maps:Pe.maps,srcPaper:n}:((!Gt||Gt.src!==Pe.maps)&&(Gt={src:Pe.maps,maps:{drip:null,bridge:null,cloud:Pe.maps.cloud}},Ao++),{layers:d,accKey:i,maps:Gt.maps,srcPaper:n}):{layers:d,accKey:i,maps:null,srcPaper:n}}const es=2400,ts=240,It={interval:[],total:[],flat:[],upload:[],mip:[],render:[],back:[],gpu:[],bitmapWait:[]};function ot(e,o){const a=It[e];a.push(o),a.length>es&&a.shift()}function Ie(e,o,a){const t=It[e].slice(-a);if(t.length===0)return null;const n=[...t].sort((r,m)=>r-m);return n[Math.min(n.length-1,Math.floor(o*n.length))]}function Io(e=ts){const o=It.interval.slice(-e),a=o.length?o.reduce((t,n)=>t+n,0)/o.length:null;return{samples:o.length,fps:a?1e3/a:null,frameP50:Ie("interval",.5,e),frameP95:Ie("interval",.95,e),totalP50:Ie("total",.5,e),totalP95:Ie("total",.95,e),flatP50:Ie("flat",.5,e),uploadP50:Ie("upload",.5,e),uploadP95:Ie("upload",.95,e),mipP50:Ie("mip",.5,e),renderP50:Ie("render",.5,e),backP50:Ie("back",.5,e),bitmapWaitP50:Ie("bitmapWait",.5,e),gpuP50:Ie("gpu",.5,e),gpuP95:Ie("gpu",.95,e)}}function Ia(){for(const e of Object.keys(It))It[e].length=0}let At=null,Dt=null,ut=null,ft=null,nt=null,za="",Eo="";function Oa(e){za=e}function fo(e){Eo=e,ut&&(ut.textContent=e,ut.style.display=e?"block":"none")}function va(e){nt&&(nt.disabled=e,nt.style.opacity=e?".5":"1")}const Ue=(e,o=1)=>e===null?"–":e.toFixed(o),Lo=e=>{Object.assign(e.style,{minHeight:"44px",minWidth:"88px",padding:"0 14px",border:"1px solid rgba(255,255,255,.5)",borderRadius:"8px",background:"rgba(80,80,80,.9)",color:"#fff",font:"600 13px system-ui, sans-serif",cursor:"pointer",touchAction:"manipulation"})};function os(e){if(!ft)return;ft.textContent="";const o=document.createElement("textarea");o.value=e,o.readOnly=!0,o.rows=22,o.wrap="off",Object.assign(o.style,{width:"min(560px, 90vw)",font:"10px/1.3 ui-monospace, Menlo, Consolas, monospace",background:"rgba(0,0,0,.8)",color:"#fff",border:"1px solid #888",borderRadius:"6px",padding:"6px"});const a=document.createElement("div");a.style.display="flex",a.style.gap="8px",a.style.marginTop="6px";const t=document.createElement("div");t.style.cssText="font:11px system-ui;color:#ccc;align-self:center";const n=document.createElement("button");n.textContent="Copiar",Lo(n),n.onclick=async()=>{try{await Promise.race([navigator.clipboard.writeText(e),new Promise((m,c)=>setTimeout(()=>c(new Error("timeout")),1500))]),t.textContent="Copiado ✓"}catch{o.focus(),o.select(),t.textContent="No se pudo copiar: texto seleccionado, copia a mano"}};const r=document.createElement("button");r.textContent="Cerrar",Lo(r),r.onclick=()=>{ft&&(ft.textContent="")},a.append(n,r,t),ft.append(o,a)}function as(e){At||typeof document>"u"||(At=document.createElement("div"),At.setAttribute("data-superriso-overlay",""),Object.assign(At.style,{position:"fixed",left:"8px",bottom:"8px",zIndex:"9999",pointerEvents:"none",display:"flex",flexDirection:"column",gap:"6px",alignItems:"flex-start"}),ft=document.createElement("div"),ft.style.pointerEvents="auto",ut=document.createElement("div"),Object.assign(ut.style,{display:"none",font:"600 12px system-ui, sans-serif",color:"#fff",background:"rgba(160,0,200,.85)",padding:"4px 8px",borderRadius:"4px"}),nt=document.createElement("button"),nt.textContent="Medir",Lo(nt),nt.style.pointerEvents="auto",nt.onclick=e,Dt=document.createElement("div"),Object.assign(Dt.style,{font:"10px/1.35 ui-monospace, Menlo, Consolas, monospace",color:"#fff",background:"rgba(0,0,0,0.55)",padding:"4px 6px",borderRadius:"4px",whiteSpace:"pre"}),At.append(ft,ut,nt,Dt),document.body.appendChild(At),setInterval(()=>{if(!Dt)return;const o=Io();Dt.textContent=`${za}
fps ${Ue(o.fps)} · frame p50 ${Ue(o.frameP50)} p95 ${Ue(o.frameP95)} ms
SR p50 ${Ue(o.totalP50)} p95 ${Ue(o.totalP95)} ms (aplanado ${Ue(o.flatP50)} · subida ${Ue(o.uploadP50)} · mip ${Ue(o.mipP50)} · motor ${Ue(o.renderP50)} · vuelta ${Ue(o.backP50)})
GPU motor p50 ${Ue(o.gpuP50)} p95 ${Ue(o.gpuP95)} ms`,Eo&&ut&&(ut.textContent=Eo)},500))}const Ot=(()=>{try{if(typeof OffscreenCanvas>"u")return!1;const o=new OffscreenCanvas(1,1).getContext("webgl2");return o?(o.getExtension("WEBGL_lose_context")?.loseContext(),!0):!1}catch{return!1}})();function Ua(e){return e&&Ot?new OffscreenCanvas(1,1):document.createElement("canvas")}const zo=e=>typeof OffscreenCanvas<"u"&&e instanceof OffscreenCanvas,Oo=()=>{const e=document.createElement("canvas");return{canvas:e,ctx:e.getContext("2d")}},Qe=Oo(),To=Oo();function Et(e,o,a,t,n,r){const{canvas:m,ctx:c}=e;return(m.width!==a||m.height!==t)&&(m.width=a,m.height=t),c.setTransform(1,0,0,1,0,0),c.globalAlpha=1,c.globalCompositeOperation="source-over",c.fillStyle=n,c.fillRect(0,0,a,t),c.globalCompositeOperation=r?"source-over":"multiply",c.imageSmoothingEnabled=!0,c.imageSmoothingQuality="medium",c.drawImage(o,0,0,a,t),c.globalCompositeOperation="source-over",m}let De=null,mo=!1,ga=0;function ns(e,o,a){ga++;const t=ga;let n=null;if(De&&De.bmp.width===o&&De.bmp.height===a?n={bmp:De.bmp,lag:t-De.frame}:De&&De.bmp.close(),De=null,!mo){mo=!0;const r=performance.now();createImageBitmap(e).then(m=>{ot("bitmapWait",performance.now()-r),De&&De.bmp.close(),De={bmp:m,frame:t}}).catch(()=>{}).finally(()=>{mo=!1})}return n}function rs(){De&&De.bmp.close(),De=null}function yt(e,o,a,t,n,r,m){e.save();try{e.setTransform(1,0,0,1,0,0),e.globalAlpha=1,e.globalCompositeOperation="copy",e.imageSmoothingEnabled=!m,a>n&&(e.imageSmoothingQuality="high"),e.drawImage(o,0,0,a,t,0,0,n,r)}finally{e.restore()}}function Vt(e,o,a,t,n,r,m){const c=zo(o)?o.transferToImageBitmap():null;try{yt(e,c??o,a,t,n,r,m)}finally{c?.close()}}const lt=Oo();let Uo=!1;function $o(e,o,a){const t=zo(e)?e.transferToImageBitmap():null;try{return(lt.canvas.width!==o||lt.canvas.height!==a)&&(lt.canvas.width=o,lt.canvas.height=a),lt.ctx.globalCompositeOperation="copy",lt.ctx.drawImage(t??e,0,0),Uo=!0,lt.canvas}finally{t?.close()}}const Kt=()=>Uo?lt.canvas:null,Ro=()=>{Uo=!1},kt=()=>({res:1,sim:!1,preview:0,lossless:V.lossless,pipe:0,hold:!1,holdFps:12});function $a(e,o,a){if(!V.auto)return{m:{res:V.resScale,sim:V.simUpload,preview:V.preview,lossless:V.lossless,pipe:V.pipe,hold:V.hold,holdFps:12},level:"manual"};const t=Tr(e,o);return t!=="preview"?{m:kt(),level:t}:a.fullQuality?{m:{...kt(),hold:!0,holdFps:a.reprintFps||12},level:"preview·full"}:{m:{res:.5,sim:V.simUpload,preview:gr|ko,lossless:!0,pipe:1,hold:!0,holdFps:12},level:t}}const ss=e=>[`res ${e.res}`,e.sim?"sim-upload":"",e.pipe?`PIPE${e.pipe}`:"",e.hold?`HOLD ${e.holdFps}`:"",e.lossless?"LOSSLESS":"",e.preview?`PREVIEW ${e.preview}`:""].filter(Boolean).join(" · "),Ga=()=>[`pdb ${V.preserveDrawingBuffer?"on":"off"}`,`mip ${V.mip?"on":"off"}`,V.bitmapUpload?"bitmap":"",V.offscreenBack?Ot?"offscreen":"offscreen→DOM":"",V.bypass?"BYPASS":""].filter(Boolean).join(" · "),Rt={inks:null,params:null},Wa=typeof navigator<"u"&&(/iPad|iPhone|Android/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1||(navigator.deviceMemory??8)<=4),is=Wa?2048:4096,ls=2,cs=Wa?1:1.5,us=(e,o=1,a=!0)=>Math.max(1,Math.min(is,e/o*(a?Math.max(cs,typeof window<"u"&&window.devicePixelRatio||1):ls))/e);function Yt(e,o,a,t){const{settings:n,isDarkMode:r,isPixelArt:m}=a,c=n.technique==="xerox",s=n.technique==="stencil",d=c?us(e,a.renderScale,a.isLive):1,i=c?rr(n.xerox,e*t.res*d,n.resolution):s?ur(n.stencil,e*t.res,n.resolution):Dn(n,e*t.res),f=Math.round(240*i.pxmm);c&&(i.tex=(a.renderScale??1)*f/e);const k=Math.round(f*o/e),A=t.sim?Math.min(e,f):e,S=t.sim?Math.min(o,k):o,T=ln(r,m),C=r&&!V.darkPaperFromBase,O=C?[1,1,1]:te(T),_=c?Or(n,a.shapes,a.hiddenLayers,O,C?T:null):null;_&&a.isLive&&rn({rows:_.rows,what:_.what,zones:_.zones});const z=_?{inks:_.paint,names:_.rows.map(N=>N.id??""),opac:[],srcPaper:O}:s?{inks:[],names:[],opac:[],srcPaper:O}:qa(a.shapes,a.hiddenLayers,n,O,C?T:null,!0);a.isLive&&(Rt.inks=z);const $=[e,o,+r,+m,t.res,+t.sim,t.preview,+t.lossless,t.pipe,+V.mip,+V.offscreenBack,+V.preserveDrawingBuffer,+V.darkPaperFromBase,n.technique,d,..._?[n.resolution,JSON.stringify(n.xerox),(_.keys??[]).join(",")]:s?[n.resolution,JSON.stringify(n.stencil)]:[n.paper,n.screen,n.screenSize,n.imperfection,n.resolution],z.inks.join(",")].join("|"),M=`${$}|${_?Gr():s?Zr():0}`,D=_?{x:n.xerox,mk:_,isLive:a.isLive,motion:a.motion&&[...a.motion,...a.anim??[]],scene:a.scene}:void 0,I=s?{s:n.stencil,settings:n,shapes:a.shapes,hidden:a.hiddenLayers,srcPaper:O,darkBase:C?T:null,bg:te(T),isLive:a.isLive,motion:a.motion,scene:a.scene}:void 0;return{style:i,fw:A,fh:S,base:T,srcPaper:O,inks:z,key:M,hk:$,xerox:D,stencil:I}}function Lt(e){const o=e.stencil;if(o){const n=Jr(o,(o.isLive?Qe:To).canvas,e.style,1);return o.isLive&&sn(n.layers.map(r=>({hex:r.hex,kind:r.kind}))),Rt.params={...e.style,layers:n.layers,accKey:n.accKey,maps:n.maps,srcPaper:n.srcPaper}}const a=e.xerox;if(!a)return Rt.params={...e.style,inks:e.inks.inks,names:e.inks.names,opac:e.inks.opac,srcPaper:e.srcPaper};const t=a.x.hand==="none"?null:Wr((a.isLive?Qe:To).canvas,a.mk,a.x,e.srcPaper,a.isLive,a.motion,a.scene);return Rt.params={...e.style,markers:a.mk.paint,keys:a.mk.keys,regionMap:t?.ids??null,orientMap:t?.ori??null,srcPaper:e.srcPaper}}const eo=e=>e%9999+1,Bt=e=>Math.floor(performance.now()*e/1e3);function Qt(e){const o=e.settings.reprintFps;if(!o)return 0;const a=e.exportFrame;return a?Math.floor(a.index*o/a.fps):Bt(o)}const $e=(e,o=!1)=>({lossless:e.lossless,preview:e.preview,toTexture:o});let dt=null,Zt=null;const zt=new Set,Xa=e=>Ba(document.createElement("canvas"),e,{preserveDrawingBuffer:!0});function Ka(e){return dt&&dt.gl.isContextLost()&&(dt=null,zt.clear()),dt??=Xa(e)}const po=()=>{Zt?.destroy(),Zt=null};function fs(e,o){const a=e.technique+Nt(e);if(!(zt.has(a)&&dt&&!dt.gl.isContextLost())){zt.add(a);try{Ka(o).ready(e.technique,Nt(e),$e(kt()))}catch(t){console.warn("[SuperRiso] export engine prewarm failed",t)}}}function ms(e,o){try{return zt.add(e.technique+Nt(e)),Ka(o).ready(e.technique,Nt(e),$e(kt()))}catch{return!0}}function ps(e,o,a,t,n){const r=performance.now(),m=Do();if(m)return qt(m.kind,"export frame after a failure",void 0,!0),!1;if(!n)return qt("load","export before the textures arrived",void 0,!0),!1;const c=t.exportFrame,s=!c||c.index>=c.count-1;let d=null;try{(!c||c.index===0||Zt?.gl.isContextLost())&&po(),d=Zt??=Xa(n);const i=kt(),f=Yt(o,a,t,i),k=Et(To,e.canvas,f.fw,f.fh,f.base,t.isDarkMode);return d.setSource(k,!0),d.render({...Lt(f),seed:eo(Qt(t))},$e(i)),d.gl.isContextLost()?(qt("context","the export engine lost its context",void 0,!0),!1):(Vt(e,d.canvas,d.width,d.height,o,a,!!f.style.crisp),pt&&console.info(`[SuperRiso] export frame ${c?`${c.index+1}/${c.count}`:"single"} ${o}×${a} → sim ${d.width}×${d.height}: ${(performance.now()-r).toFixed(1)} ms · ${d.lastVariants}`),!0)}catch(i){const f=!!d?.gl.isContextLost();return po(),dt?.destroy(),dt=null,zt.clear(),qt(Ma(i,f),"exception in an export frame",i,!0),!1}finally{s&&po()}}const Bo=2e3,Ha=8e3,Fo=60,xa=8,bt={...Da,simUpload:!0,auto:!1,lossless:!1},_t=e=>new Promise(o=>setTimeout(o,e)),rt=(e,o=1)=>e===null?"–":e.toFixed(o);let ho=!1;function ds(){let o=gt.engineInfo()?.gl??null,a=null;if(o||(a=document.createElement("canvas"),o=a.getContext("webgl2")),!o)return{renderer:"sin WebGL2",maxTex:"–"};const t=o.getExtension("WEBGL_debug_renderer_info"),n=String(t?o.getParameter(t.UNMASKED_RENDERER_WEBGL):o.getParameter(o.RENDERER)),r=String(o.getParameter(o.MAX_TEXTURE_SIZE));return a&&o.getExtension("WEBGL_lose_context")?.loseContext(),{renderer:n,maxTex:r}}function hs(e,o){const a=e.s,t=a.frameP50!==null&&o!==null&&a.totalP50!==null?a.frameP50-o-a.totalP50:null,r=[[e.patch.pipe?"subida al inicio":"subida",a.uploadP50],["aplanado",a.flatP50],["mip",a.mipP50],["motor (CPU)",a.renderP50],[e.patch.pipe===2?"vuelta (al inicio, del frame anterior)":"vuelta",a.backP50]].filter(([,c])=>c!==null).sort((c,s)=>s[1]-c[1])[0],m=[];return r&&r[1]>=3&&m.push(`${r[0]} ${rt(r[1])} ms`),t!==null&&t>=3&&m.push(`fuera de nuestras etapas ${rt(t)} ms`),m.length?m.join(" + "):"sin espera apreciable"}async function ba(e){const o=gt.profiler();if(!o||e==="timer"&&!o.timerAvailable)return null;o.setMode(e);const a=performance.now();for(;performance.now()-a<8e3;){const r=o.report().find(m=>m.name==="SCAN");if(r&&r.n>=Fo)break;await _t(100)}e==="timer"&&(await _t(300),o.poll());const t=o.report();o.setMode("off");const n=[...t].filter(r=>r.p50!==null).sort((r,m)=>m.p50-r.p50).map(r=>r.name);return{mode:e,lines:t.map(r=>`  ${r.name.padEnd(13)} ${`${r.info.w}×${r.info.h}`.padEnd(10)} att ${r.info.att}  p50 ${rt(r.p50,3).padStart(7)} ms  #${n.indexOf(r.name)+1}  (n=${r.n})`)}}function vs(e,o,a,t,n){const r=ds(),m=e.find(d=>d.id==="A")?.s.frameP50??null,c=gt.engineInfo(),s=[];s.push(`SUPER RISO · medición automática C2a · Diorame ${cn} · ${new Date().toISOString()}`),s.push(`UA: ${navigator.userAgent}`),s.push(`DPR ${window.devicePixelRatio} · canvas vivo ${Z.canvasW}×${Z.canvasH} · simulación (última) ${c?`${c.width}×${c.height}`:"–"}`),s.push(`GPU: ${r.renderer} · MAX_TEXTURE_SIZE ${r.maxTex} · temporizador GPU: ${o?"sí":"no"} · OffscreenCanvas+WebGL2: ${Ot?"sí":"no"}`),s.push(`Modo ${Z.isDark?"oscuro":"claro"} · preset de cámara: ${Z.preset||"–"} (velocidad ${Z.speed||"–"})`),s.push(`Mejor canalización (menor frame p50 entre B y C), usada en D–G: ${t}`);for(const d of a)s.push(`AVISO: ${d}`);s.push(`Cada fila: ${Bo/1e3} s de calentamiento descartados + ${Ha/1e3} s medidos. Etapas = CPU p50 en ms por frame.`),s.push("pipe1: resultado 1 frame tarde · pipe2: el motor tiene un frame entero de GPU, resultado 2 frames tarde."),s.push("lossless: variantes verificadas idénticas al laboratorio · preview: variantes con pérdida, solo en vivo."),s.push('"sin expl." = frame p50 − frame p50 de A − SR p50: espera que cae fuera de nuestras etapas.'),s.push(""),s.push("cfg                  fps   frame p50/p95 | SR    aplan  subida sub95  mip   motor  vuelta | sin expl. | GPU   sim         pipe/sync/held");for(const d of e){const i=d.s,f=A=>rt(A,2).padStart(6),k=!d.patch.bypass&&i.frameP50!==null&&m!==null&&i.totalP50!==null?i.frameP50-m-i.totalP50:null;s.push(`${(d.id+" "+d.label).padEnd(20)}${rt(i.fps).padStart(5)}  ${(rt(i.frameP50)+"/"+rt(i.frameP95)).padEnd(11)} |${f(i.totalP50)}${f(i.flatP50)} ${f(i.uploadP50)}${f(i.uploadP95)}${f(i.mipP50)}${f(i.renderP50)}${f(i.backP50)} |${f(k)}    |${f(i.gpuP50)}  ${d.res.padEnd(10)}  ${d.n.pipe}/${d.n.sync}/${d.n.held}  (n=${i.samples})`)}s.push(""),s.push("Dónde cae la espera:");for(const d of e)d.patch.bypass||s.push(`  ${d.id} ${d.label}: ${hs(d,m)}`);for(const d of n)d&&(s.push(""),s.push(d.mode==="sync"?`P · perfilado por pasada a .75, pipe1, nivel completo, ${Fo} frames, SINCRONIZACIÓN FORZADA (readPixels 1×1 tras cada pasada):`:`P · perfilado por pasada a .75, pipe1, nivel completo, ${Fo} frames, temporizador de GPU por pasada:`),d.mode==="sync"&&s.push("  AVISO: la sincronización forzada infla el total; sirve para ORDENAR las pasadas, no para sumarlas."),s.push(...d.lines),s.push("  (LUT solo aparece si se recalcula: está cacheada mientras no cambien tintas ni papel.)"));return s.join(`
`)}async function gs(){if(ho)return;const e=[],o=performance.now()-Z.lastCallAt;if(Z.lastCallAt===0||o>1e3?e.push("no se está en CINEMA con FX activos (Super Riso no se llama): los números no son representativos"):Z.speed>0||e.push("la cámara no se mueve (velocidad 0): el frame cambia poco"),e.length&&!window.confirm(`${e[0]}.

¿Medir igualmente?`))return;ho=!0,va(!0);const a={...V},t=[],n=[];let r=!1,m="–",c=0;const s=async d=>{fo(`Midiendo ${d.id} (${++c}/${xa})…`),ro(d.patch),await _t(Bo),Ia();const i={pipe:Z.pipeFrames,sync:Z.pipeSyncFrames,held:Z.heldFrames};await _t(Ha);const f=Io(1/0);f.gpuP50!==null&&(r=!0);const k={pipe:Z.pipeFrames-i.pipe,sync:Z.pipeSyncFrames-i.sync,held:Z.heldFrames-i.held},A=gt.engineInfo(),S={id:d.id,label:d.label,res:d.patch.bypass||!A?"–":`${A.width}×${A.height}`,s:f,patch:d.patch,n:k};return t.push(S),S};try{await s({id:"A",label:"bypass",patch:{...Da,bypass:!0,auto:!1}});const d=await s({id:"B",label:".75 pipe1",patch:{...bt,resScale:.75,pipe:1}}),i=await s({id:"C",label:".75 pipe2",patch:{...bt,resScale:.75,pipe:2}}),f=(i.s.frameP50??1e9)<(d.s.frameP50??1e9)?2:1;m=`pipe${f} (${f===2?"C":"B"}: frame p50 ${rt(f===2?i.s.frameP50:d.s.frameP50)} ms frente a ${rt(f===2?d.s.frameP50:i.s.frameP50)})`,await s({id:"D",label:`.75 pipe${f} lossless`,patch:{...bt,resScale:.75,pipe:f,lossless:!0}}),await s({id:"E",label:`.75 pipe${f} preview`,patch:{...bt,resScale:.75,pipe:f,lossless:!0,preview:15}}),await s({id:"F",label:`1.0 pipe${f} preview`,patch:{...bt,resScale:1,pipe:f,lossless:!0,preview:15}}),await s({id:"G",label:`.75 pipe${f} hold`,patch:{...bt,resScale:.75,pipe:f,hold:!0}}),fo(`Midiendo P (${++c}/${xa})… perfilado por pasada`),ro({...bt,resScale:.75,pipe:1}),await _t(Bo),n.push(await ba("sync")),n.push(await ba("timer"))}finally{ro(a),fo(""),va(!1),ho=!1}os(vs(t,r,e,m,n))}const xs=["greennoise1024","ink_black","ink_red","ink_lut"],bs=e=>new Promise((o,a)=>{const t=new Image;t.onload=()=>o(t),t.onerror=()=>a(new Error(`texture ${e} failed to load`)),t.src=`/textures/superRiso/${e}.png`}),ys=()=>Promise.all(xs.map(bs)).then(([e,o,a,t])=>({green:e,exBlack:o,exRed:a,exLut:t}));function ks(e,o,a){e.addEventListener("webglcontextlost",t=>{t.preventDefault(),e===o()&&(a(!0),console.warn("[SuperRiso] WebGL context lost — frames go out without Super Riso"),un())}),e.addEventListener("webglcontextrestored",()=>{e===o()&&(a(!1),fn(),console.warn("[SuperRiso] WebGL context restored — engine will be recreated"))})}let ht=null,Jt=!1,he=null,_e=Ua(V.offscreenBack),ya=V.preserveDrawingBuffer,vo=0;const Go=(e,o)=>{he=null,qt(Ma(o,Jt),e,o)},Va=()=>{ys().then(e=>{ht=e}).catch(e=>Go("textures",new pn(String(e))))};Va();const Ya=e=>ks(e,()=>_e,o=>{Jt=o,o&&(he=null)});Ya(_e);const Wo=()=>{const e=_e;he=null,rs(),we=null,mt=null,fe=null,Me=null,at=null,Ce=null,Ro(),_e=Ua(V.offscreenBack),Ya(_e),e.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext()};gt.recreateEngine=Wo;gt.engineInfo=()=>he?{gl:he.gl,width:he.width,height:he.height}:null;gt.profiler=()=>he?he.profiler:null;pt&&(as(()=>{gs()}),Oa(`SUPER RISO · ${Ga()}`),window.__superRiso={KNOBS:V,snapshot:Io,reset:Ia,live:Z,qualityReport:Rr,isSuperRisoPreviewDevice:dn,get lastChange(){return jo},get inks(){return Rt.inks},get params(){return Rt.params},get engine(){return he},get disabled(){return!!Do()},get glCanvas(){return _e},get flat(){return Qe.canvas}});function to(){return he&&(ya!==V.preserveDrawingBuffer||zo(_e)!==(V.offscreenBack&&Ot))&&Wo(),he||(he=Ba(_e,ht,{preserveDrawingBuffer:V.preserveDrawingBuffer}),ya=V.preserveDrawingBuffer),he}let ze=0,we=null,mt=null,fe=null,Me=null;const me={begin:0,upload:0,mip:0,render:0,backBegin:0};let at=null,Ce=null,ka=bo();const Qa=()=>Do()?!0:(ka!==bo()&&(ka=bo(),Jt=!1,Wo(),ht||Va()),Jt||!ht||V.bypass);function Ss(e,o,a){if(!a.isLive||(ze++,mt=null,me.begin=0,me.upload=0,me.mip=0,me.render=0,me.backBegin=0,Qa()))return;const{m:t}=$a(e,o,a.settings);if(!t.pipe||Me||!he?.ready(a.settings.technique,Nt(a.settings)))return;const n=performance.now();try{const r=Yt(e,o,a,t);if(t.pipe===2){Ms(r,t,Qt(a),n);return}if(!we||we.key!==r.key||we.frame!==ze-1){we=null;return}const m=Bt(t.holdFps);if(t.hold&&fe&&fe.key===r.hk&&fe.tick===m&&Kt())return;const c=to();c.setSource(Qe.canvas,V.mip);const s=performance.now(),d=Qt(a),i=we.at;c.render({...we.params,seed:eo(d)},$e(t));const f=performance.now();if(we=null,c.gl.isContextLost())return;mt={key:r.key,frame:ze,ew:c.width,eh:c.height,crisp:!!r.style.crisp,tick:m,at:i,seed:d},me.upload=c.lastUploadMs,me.mip=c.lastMipMs,me.render=f-s,me.begin=f-n}catch(r){Go("exception in beginSuperRisoFrame",r)}}function Ms(e,o,a,t){const n=Bt(o.holdFps);if(at&&at.frame===ze-1&&at.key===e.key&&he){const s=performance.now();he.present(),$o(_e,at.ew,at.eh),me.backBegin=performance.now()-s,Ce={...at,frame:ze}}if(at=null,!we||we.key!==e.key||we.frame!==ze-1){we=null,me.begin=performance.now()-t;return}if(o.hold&&Ce&&Ce.key===e.key&&Ce.tick===n){me.begin=performance.now()-t;return}const r=to();r.setSource(Qe.canvas,V.mip);const m=performance.now();r.render({...we.params,seed:eo(a)},$e(o,!0));const c=performance.now();we=null,!r.gl.isContextLost()&&(at={key:e.key,frame:ze,tick:n,ew:r.width,eh:r.height,crisp:!!e.style.crisp},me.upload=r.lastUploadMs,me.mip=r.lastMipMs,me.render=c-m,me.begin=c-t)}function go(e,o,a,t,n,r){if(t.hold){const m=$o(_e,n.ew,n.eh);fe={key:r,tick:n.tick,ew:n.ew,eh:n.eh,crisp:n.crisp,at:n.at,seed:n.seed},yt(e,m,n.ew,n.eh,o,a,n.crisp)}else Vt(e,_e,n.ew,n.eh,o,a,n.crisp)}function Ct(e,o,a,t,n,r=!1){const m=to(),c=performance.now(),s=V.bitmapUpload?ns(o,e.fw,e.fh):null,d=performance.now()-c;s?(m.setSource(s.bmp,V.mip),s.bmp.close(),Z.bitmapLagFrames=s.lag):m.setSource(o,V.mip);const i=performance.now();return m.render({...a,seed:eo(t)},n),r&&m.profiler.timerAvailable?ua(Z.canvasW,Z.canvasH,m.gpuMs===null?null:m.gpuMs+performance.now()-c,"GPU"):r&&(m.finish(),ua(Z.canvasW,Z.canvasH,performance.now()-c,"readback")),me.upload+=m.lastUploadMs+d,me.mip+=m.lastMipMs,me.render+=performance.now()-i,m}const Ps=e=>V.bypass||!!ht&&!hn()&&ms(e,ht);function As(e,o,a,t){const n=performance.now(),{isDarkMode:r,isLive:m,info:c}=t;if(m&&(pt&&vo>0&&ot("interval",n-vo),vo=n,Z.lastCallAt=n,Z.isDark=r,Z.canvasW=o,Z.canvasH=a,Z.preset=c.preset,Z.speed=c.speed,Z.offscreenFallback=V.offscreenBack&&!Ot),!m)return!V.bypass&&ps(e,o,a,t,ht);if(Qa())return!1;try{const{m:s,level:d}=$a(o,a,t.settings);if(!mn(to(),t.settings,$e(s),$e(kt())))return we=null,!1;fs(t.settings,ht);const i=Qt(t),f=Yt(o,a,t,s);Z.level=d,fe&&(fe.key!==f.hk||!s.hold)&&(fe=null,Me||Ro());const k=Br(t.motion,t.playing?null:t.scene,n);let A=n,S=n;const T=(M,D=s)=>{if(Z.lastPath=M,!pt)return!0;const I=performance.now();return ot("flat",A-n),ot("upload",me.upload),ot("mip",me.mip),ot("render",me.render),ot("back",me.backBegin+(I-S)),ot("total",me.begin+(I-n)),he&&he.gpuMs!==null&&ot("gpu",he.gpuMs),Oa(`SUPER RISO · ${d} · ${o}×${a} → sim ${he?`${he.width}×${he.height}`:"–"} · src ${f.fw}×${f.fh} · ${ss(D)} · ${Ga()} · ${M}`),!0};if(d==="detect"){const M=Et(Qe,e.canvas,f.fw,f.fh,f.base,r);A=performance.now();const D=Ct(f,M,Lt(f),i,$e(s),!0);return D.gl.isContextLost()?!1:(S=performance.now(),Vt(e,_e,D.width,D.height,o,a,!!f.style.crisp),T("detect"))}if(d==="preview"&&k>=Er){const M=kt(),D=Yt(o,a,t,M);we=null,mt=null,fe=null;const I=Kt(),N=Fr(t.anim,t.scene,!!t.playing);if(Me&&Me.key===D.key&&Me.tick===i&&I&&(Me.anim===N||n-Me.at<Lr))return S=performance.now(),yt(e,I,Me.ew,Me.eh,o,a,Me.crisp),Z.heldFrames++,T("refined",M);const K=Et(Qe,e.canvas,D.fw,D.fh,D.base,r);A=performance.now();const ee=Ct(D,K,Lt(D),i,$e(M));if(ee.gl.isContextLost())return!1;S=performance.now();const W=!!Me&&Me.key===D.key&&Me.tick===i&&Me.anim!==N;pt&&W?Z.animRefines++:pt&&console.info(`[SuperRiso] refine (last change: ${jo})`);const y=$o(_e,ee.width,ee.height);return Me={key:D.key,tick:i,ew:ee.width,eh:ee.height,crisp:!!D.style.crisp,anim:N,at:n},yt(e,y,ee.width,ee.height,o,a,Me.crisp),T("refine",M)}Me&&(Me=null,Ro());const C=()=>s.hold&&fe&&fe.key===f.hk?Kt():null;if(s.pipe===2){const M=Et(Qe,e.canvas,f.fw,f.fh,f.base,r);A=performance.now();const D=Lt(f);we={key:f.key,frame:ze,params:D,at:A},S=performance.now();const I=Kt();if(Ce&&Ce.key===f.key&&I&&(Ce.frame===ze||s.hold))return yt(e,I,Ce.ew,Ce.eh,o,a,Ce.crisp),Ce.frame===ze?Z.pipeFrames++:Z.heldFrames++,T(Ce.frame===ze?"pipe2":"held");Ce=null;const N=Ct(f,M,D,i,$e(s));return N.gl.isContextLost()?!1:(S=performance.now(),Vt(e,_e,N.width,N.height,o,a,!!f.style.crisp),Z.pipeSyncFrames++,T("sync"))}if(s.pipe){const M=!!mt&&mt.key===f.key&&mt.frame===ze,D=C(),I=s.hold&&(M||!!D&&!!fe&&(fe.tick===Bt(s.holdFps)||fe.at>=n-k&&fe.seed===i)),N=I?null:Et(Qe,e.canvas,f.fw,f.fh,f.base,r);A=performance.now();const K=I?null:Lt(f);if(we=K?{key:f.key,frame:ze,params:K,at:A}:null,S=performance.now(),M)return go(e,o,a,s,mt,f.hk),Z.pipeFrames++,T("pipe");if(D&&fe)return yt(e,D,fe.ew,fe.eh,o,a,fe.crisp),Z.heldFrames++,T("held");const ee=Ct(f,N,K,i,$e(s));return ee.gl.isContextLost()?!1:(S=performance.now(),go(e,o,a,s,{key:f.key,tick:Bt(s.holdFps),ew:ee.width,eh:ee.height,crisp:!!f.style.crisp,at:A,seed:i},f.hk),Z.pipeSyncFrames++,T("sync"))}const O=Bt(s.holdFps),_=C();if(_&&fe&&fe.tick===O)return yt(e,_,fe.ew,fe.eh,o,a,fe.crisp),Z.heldFrames++,T("held");const z=Et(Qe,e.canvas,f.fw,f.fh,f.base,r);A=performance.now();const $=Ct(f,z,Lt(f),i,$e(s));return $.gl.isContextLost()?!1:(S=performance.now(),go(e,o,a,s,{key:f.key,tick:O,ew:$.width,eh:$.height,crisp:!!f.style.crisp,at:A,seed:i},f.hk),T("sync"))}catch(s){return Go("exception in applySuperRiso",s),!1}}export{As as applySuperRiso,Ss as beginSuperRisoFrame,Ps as superRisoExportReady};
