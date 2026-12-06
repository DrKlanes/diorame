import{X as Wa,x as Ka,m as it,S as Va,n as Ha,s as po,B as Ya,o as Qa,q as Jt,t as Go,u as Za,v as Xo,w as Ja,y as en,z as tn,A as Ct,C as To,E as ba,F as on,G as an,H as nn,I as rn,J as ho,K as sn,L as ln,M as cn}from"./index-D6Q5qnOU.js";const un=17.2,Wo=`#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`,We=`#version 300 es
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
`,Ro=`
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
`,Bo=`
vec3 oklabL(vec3 c){
  float l=.4122214708*c.r+.5363325363*c.g+.0514459929*c.b, m=.2119034982*c.r+.6806995451*c.g+.1073969566*c.b, s=.0883024619*c.r+.2817188376*c.g+.6299787005*c.b;
  l=pow(max(l,1e-7),1./3.); m=pow(max(m,1e-7),1./3.); s=pow(max(s,1e-7),1./3.);
  return vec3(.2104542553*l+.7936177850*m-.0040720468*s, 1.9779984951*l-2.4285922050*m+.4505937099*s, .0259040371*l+.7827717662*m-.8086757660*s); }`,Ye=`layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
void put(inout vec4 A, inout vec4 B, int i, float v){ if(i<4) A[i]=v; else B[i-4]=v; }`,ot=We+`uniform vec2 uOff; uniform vec2 uImg;
vec2 gpx(){ return gl_FragCoord.xy+uOff; }
`,fn=We+Ye+`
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
  oA=A; oB=B; }`,mn=We+`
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
}`,pn=We+Ye+`
uniform sampler2D uPrep, uSetA, uSetB; uniform int uN; uniform float uMinDot;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; vec3 c=clamp(texture(uPrep,uv).rgb,0.,1.)*32.;
  float z0=min(floor(c.b),31.), fz=c.b-z0;
  vec2 q0=vec2(z0*33.+c.r+.5, c.g+.5)/vec2(1089.,33.), q1=vec2((z0+1.)*33.+c.r+.5, c.g+.5)/vec2(1089.,33.);
  vec4 A=mix(texture(uSetA,q0),texture(uSetA,q1),fz), B=mix(texture(uSetB,q0),texture(uSetB,q1),fz);
  // tonos muy bajos: la trama no sujeta el punto y se pierden, pero sin escalón
  A*=smoothstep(vec4(uMinDot*.25),vec4(uMinDot*1.25),A); B*=smoothstep(vec4(uMinDot*.25),vec4(uMinDot*1.25),B);
  oA=A; oB=B;
}`,dn=We+Ye+`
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
  oA=A; oB=B; }`,hn=We+Ye+`
uniform sampler2D uSA, uSB; uniform int uN; uniform vec2 uCtr; uniform mat2 uM[8]; uniform vec2 uT[8];
void main(){
  vec2 mm=gl_FragCoord.xy/uPxMm; vec4 A=vec4(0), B=vec4(0);
  for(int i=0;i<8;i++){ if(i<uN){
    vec2 q=uM[i]*(mm-uCtr)+uCtr+uT[i]; vec2 uv=q*uPxMm/uRes; float v=0.;
    if(all(greaterThanEqual(uv,vec2(0))) && all(lessThanEqual(uv,vec2(1)))) v=pick(texture(uSA,uv),texture(uSB,uv),i);
    put(A,B,i,v); } }
  oA=A; oB=B;
}`,vn=We+Ye+`
uniform sampler2D uTexA, uTexB; uniform vec2 uDir; uniform float uSig;
void main(){ vec2 uv=gl_FragCoord.xy/uRes; vec4 a=vec4(0), b=vec4(0); float w=0.;
  for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)/18.); vec2 o2=uDir*float(i)*uSig/3./uRes; a+=texture(uTexA,uv+o2)*k; b+=texture(uTexB,uv+o2)*k; w+=k; }
  oA=a/w; oB=b/w; }`,Do=We+Ro+Ye+`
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
    d=mix(d,1.,smoothstep(max(uSolidLv,.93),.99,d)*(grad?.3:1.));   // casi lleno → se cierra hacia sólido de forma continua (sin escalón)
    if(d>=.995){ put(A,B,i,1.); } else {
    float s=uSeed*7.31+float(i)*19.17;
    float t=exT(mm,s,uExSel[i]);
    float x=d*(1.+uTexAmp*(t-1.))*(1.+uMottle*.05*(vnoise(mm/28.+s)-.5)*2.);
    x+=uStreak*.05*(vnoise(vec2(mm.x/.35, mm.y/30.)+s*2.3)-.5)*2.;
    float g= uMode==0 ? fmDots(mm,x,s) : amDots(mm,x,s,ang[i]);
    // codifico en un solo valor: zona de línea → d (se umbraliza en SPREAD); zona de tono → puntos ya dibujados
    put(A,B,i, mix(d, g, tone)); } } } }
  oA=A; oB=B;
}`,ya=We+Ro+Ye+`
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
  oA=A; oB=B; }`,gn=We+Ro+`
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
  o=vec4(l2s(min(c,vec3(1.))),1.); }`,ka=We+`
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
  o=vec4(clamp(s,0.,1.),1.); }`,rt=8,xn={Black:.32,Cornflower:.35,"Light Gray":.4,Gray:.35,Granite:.35,"Metallic Gold":.4,Charcoal:.25,Midnight:.2},bn={"#000000":"#25222a"},yn=[["Black","#000000"],["Midnight","#435060"],["Mist","#d5e4c0"],["White","#ffffff"],["Hunter Green","#407060"],["Teal","#00838a"],["Green","#00a95c"],["Kelly Green","#67b346"],["Light Lime","#e3ed55"],["RisoFederal Blue","#3d5588"],["Medium Blue","#3255a4"],["Blue","#0078bf"],["Cornflower","#62a8e5"],["Aqua","#5ec8e5"],["Burgundy","#914e72"],["Violet","#9d7ad2"],["Brick","#a75154"],["Bright Red","#f15060"],["Fluorescent Pink","#ff48b0"],["Light Mauve","#e6b5c9"],["Flat Gold","#bb8b41"],["Orange","#ff6c2f"],["Yellow","#ffe800"],["Sunflower","#ffb511"]],kn=[["Fluorescent Pink","#ff48b0"],["Yellow","#ffe800"],["Medium Blue","#3255a4"],["Black","#000000"]],J=e=>(e=e.replace("#",""),[0,2,4].map(o=>parseInt(e.substr(o,2),16)/255)),Mn=e=>e<=.04045?e/12.92:Math.pow((e+.055)/1.055,2.4),_e=e=>e.map(Mn);function ee(e){const[o,a,t]=_e(e),n=Math.cbrt(.4122214708*o+.5363325363*a+.0514459929*t),r=Math.cbrt(.2119034982*o+.6806995451*a+.1073969566*t),u=Math.cbrt(.0883024619*o+.2817188376*a+.6299787005*t);return[.2104542553*n+.793617785*r-.0040720468*u,1.9779984951*n-2.428592205*r+.4505937099*u,.0259040371*n+.7827717662*r-.808675766*u]}const Nt=(e,o)=>Math.hypot(e[0]-o[0],2*(e[1]-o[1]),2*(e[2]-o[2])),Wt=e=>bn[e.toLowerCase()]||e,wn=(e,o)=>xn[e]??(ee(J(o))[0]<.3?.3:.15);function dt(e){let o=e>>>0||1;return()=>(o^=o<<13,o>>>=0,o^=o>>17,o^=o<<5,o>>>=0,o/4294967296)}function Sn(e,o,a){let t=null,n=1e9;const r=ee(o);for(const[u,i]of e){if(a.has(u))continue;const l=Nt(ee(J(i)),r);l<n&&(n=l,t=[u,i])}return t}const Pn={inks:["#000000"],names:["Black"],opac:[.32],printW:240,pxmm:11.8,srcPaper:[1,1,1],smooth:.25,inkCost:.03,pair:.01,trap:1,minDot:.06,solidLv:.8,fill:1,single:.035,misreg:.3,rot:.04,scl:.6,screen:0,grain:.16,inkLoad:.6,lpi:85,gain:.5,bleed:.045,edge:.5,texAmp:.85,mottle:.5,streak:0,voids:.15,starve:.15,paperTex:.2,fibers:.25,incl:.15,paper:"#f3efe6",scanBlur:.7,scanNoise:.35,normWhite:1,seed:1},Ko={white:{paper:"#f8f7f3",fibers:.15,incl:0,paperTex:.15},natural:{paper:"#f3efe6",fibers:.25,incl:.12,paperTex:.2},recycled:{paper:"#ebe5d6",fibers:.5,incl:.6,paperTex:.35},cream:{paper:"#f4e9d0",fibers:.3,incl:.15,paperTex:.22}},An={inkSet:"own",maxInks:6,paper:"natural",screen:"grain",screenSize:.5,imperfection:.4,resolution:.7,reprintFps:0},De=(e,o,a)=>e+(o-e)*a;function Fo(e,o){return{printW:240,pxmm:o*De(.4,1,e)/240,crisp:e<.5,scanBlur:De(1,.65,e),scanNoise:De(.6,.35,e)}}function En(e,o){const a=Object.assign({},An,e),t=a.imperfection,n=a.resolution,r=a.screenSize;return Object.assign({...Fo(n,o),screen:a.screen==="dots"?1:0,grain:De(.09,.3,r),lpi:Math.round(De(120,45,r)),misreg:.04+.6*Math.pow(t,1.6),rot:De(.01,.1,t),scl:De(.2,1.2,t),edge:De(.2,.65,t),voids:De(.05,.4,t),texAmp:De(.5,1.05,t),starve:De(.05,.4,t),mottle:De(.3,1.2,t),bleed:De(.04,.07,t),inkLoad:De(.75,.5,t)},Ko[a.paper]||Ko.natural)}function Ln(e){const o=e.getExtension("EXT_disjoint_timer_query_webgl2");let a="off";const t=new Map,n=new Map,r=[],u=[];let i=0;const l=new Uint8Array(4),p=(s,f)=>{let x=t.get(s);x||(x=[],t.set(s,x)),x.push(f)};return{get mode(){return a},timerAvailable:!!o,setMode(s){a=s==="timer"&&!o?"off":s,t.clear(),n.clear(),r.length=0},frameStart(){a==="sync"&&(e.readPixels(0,0,1,1,e.RGBA,e.UNSIGNED_BYTE,l),i=performance.now()),a==="timer"&&this.poll()},before(s,f){if(n.has(s)||(n.set(s,f),r.push(s)),a!=="timer"||!o)return null;const x=e.createQuery();return e.beginQuery(o.TIME_ELAPSED_EXT,x),x},after(s,f){if(a==="sync"){e.readPixels(0,0,1,1,e.RGBA,e.UNSIGNED_BYTE,l);const x=performance.now();p(s,x-i),i=x}else f&&o&&(e.endQuery(o.TIME_ELAPSED_EXT),u.push({name:s,q:f}))},poll(){if(o)for(;u.length&&e.getQueryParameter(u[0].q,e.QUERY_RESULT_AVAILABLE);){const{name:s,q:f}=u.shift();e.getParameter(o.GPU_DISJOINT_EXT)||p(s,e.getQueryParameter(f,e.QUERY_RESULT)/1e6),e.deleteQuery(f)}},report(){return r.map(s=>{const f=[...t.get(s)??[]].sort((x,E)=>x-E);return{name:s,p50:f.length?f[Math.floor(f.length/2)]:null,n:f.length,info:n.get(s)}})}}}const Tn=`onmessage = e => {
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
};`,eo=new Map;let Ut=typeof Worker<"u"&&typeof OffscreenCanvas<"u";const Vo=()=>Ut;function Rn(e,o){if(!Ut)return Promise.resolve();const a=o.filter(t=>!eo.has(t));if(a.length){const t=new Promise(n=>{try{const r=URL.createObjectURL(new Blob([Tn],{type:"text/javascript"})),u=new Worker(r),i=l=>{l||(Ut=!1),u.terminate(),URL.revokeObjectURL(r),n()};u.onmessage=l=>i(l.data===1),u.onerror=()=>i(!1),u.postMessage({vs:e,list:a})}catch{Ut=!1,n()}});a.forEach(n=>eo.set(n,t))}return Promise.all(o.map(t=>eo.get(t))).then(()=>{})}const Bn=ot+`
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
  o=vec4(T,1.); }`,Dn=ot+`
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
  o=vec4(d,0.,0.,1.); }`,Fn=ot+`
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
  o=vec4(on,0.,0.,1.); }`,Cn=ot+Bo+Ye+`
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
  oA=A; oB=B; }`,_n=ot+Bo+Ye+`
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
  oA=A; oB=B; }`,Nn=ot+`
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
  o=vec4(max(d,dirt),0.,0.,1.); }`,qn=ot+`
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
  o=vec4(l2s(min(c,vec3(1.))),1.); }`,jn={tech:"xerox",printW:240,pxmm:11.8,seed:1,tex:0,smooth:.12,dark:.5,soft:.05,motion:0,photo:0,lpi:40,photoAng:45,lid:0,gens:2,genSpread:.05,thr:.44,grain:.06,tone:0,body:0,gfine:0,dust:.4,fog:.4,streak:.3,hollow:.35,band:.3,hand:0,markers:[],keys:null,colorSmooth:.6,sloppy:.5,offset:.8,wobble:.5,cover:1,stroke:5,strokeAng:35,overlap:.34,strength:1,paper:"#f6f6f2",paperTex:.12,fibers:.1,scanBlur:.6,scanNoise:.3,srcPaper:[1,1,1],tonerK:.75,tonerDry:0,fast:.35,hairs:.4,scratch:.3,prints:.15,smear:.2,slop:.5,dry:.5,wobMm:.6,gran:.6,dryB:.3,bloom:.5,regionMap:null,orientMap:null},Re=(e,o,a)=>e+(o-e)*a,zn=4.5,In=1,On=.5,Ma=.035,$n=.14,Lt=.3,Ho=.015,wa=e=>Re(Ma,$n,e),Un=e=>e<Lt?Ho+(Ma-Ho)*(e/Lt):wa((e-Lt)/(1-Lt)),Gn=e=>e<Lt?1-e/Lt:0,Xn=.2,Wn=.75,Kn=e=>e<=it?.06:.06+(Xn-.06)*((e-it)/(1-it)),Vn=(e,o)=>e===it?o:e<it?o*(e/it):o+(Math.max(Wn,o)-o)*((e-it)/(1-it));function Hn(e){const o=e.dirt,a=e.sloppy,t=e.mode==="grain",n=u=>o>=.1?u(o):u(.1)*(o/.1),r=e.paper==="custom"?{paper:e.paperHex,fibers:.15,paperTex:.12}:Wa[e.paper];return{dark:e.dark,tonerK:e.toner,tonerDry:e.hand!=="none"?1:0,soft:t?In:.05,tone:t?zn:0,body:t?On:0,hairs:n(u=>Re(.1,1,u)),scratch:Re(0,.7,o),prints:Re(0,.45,o),smear:Re(0,.5,o),slop:a,dry:.5,fast:.35,wobMm:Re(.3,1.2,a),gran:.6,dryB:.3,bloom:.5,gens:e.gens,photo:e.mode==="photo"?1:0,lpi:Ka(e),photoAng:e.photoAng,motion:0,lid:0,dust:n(u=>Re(.05,1,u)),fog:n(u=>Re(.05,1,u)),streak:Re(0,.8,o),band:n(u=>Re(.1,.8,u)),hollow:n(u=>Re(.2,.7,u)),grain:t?Un(e.screenSize):wa(e.screenSize),gfine:t?Gn(e.screenSize):0,thr:.44,genSpread:.05,hand:e.hand==="marker"?1:e.hand==="water"?2:0,offset:Re(.1,2.2,a),sloppy:Re(.25,1.2,a),wobble:Re(.2,.9,a),cover:Re(1,.75,a),stroke:5,strokeAng:35,overlap:.28,strength:1,colorSmooth:.25,paper:r.paper,fibers:r.fibers,paperTex:r.paperTex,smooth:.12}}function Yn(e,o,a){const t=Fo(a,o);return{...t,scanBlur:Math.max(.05,Kn(e.scan)*t.pxmm),scanNoise:Vn(e.scan,t.scanNoise),...Object.assign(Hn(e),e.fine),tech:"xerox"}}function Yo(e){const{gl:o}=e;let a=null,t=null,n=0,r=0,u=null;const i=o.createTexture();let l;const p=o.createTexture();let s,f=null;const x=()=>{if(!f){f=document.createElement("canvas"),f.width=f.height=1;const j=f.getContext("2d");j.fillStyle="rgb(255,128,0)",j.fillRect(0,0,1,1)}return f};function E(){return a||(a={xlum:e.compile(Dn),xgen:e.compile(Fn),xid:e.compile(Cn),xedge:e.compile(_n),xcolor:e.compile(Bn),xcomp:e.compile(qn),xdirt:e.compile(Nn)}),Object.values(a)}function R(j,L){if(E(),t&&j===n&&L===r)return;t&&Object.values(t).forEach(e.freeTarget),u&&(Object.values(u).forEach(e.freeTarget),u=null),n=j,r=L;const I=Math.max(1,j>>2),Y=Math.max(1,L>>2);t={xa:e.target(j,L),xb:e.target(j,L),xc:e.target(j,L),xq1:e.target(I,Y,2),xq2:e.target(I,Y,2),xs:e.target(I,Y)}}function B(j,L,I,Y,S,D,O,$,re=!1){R(D,O);const w=Object.assign({},jn,j),q=t,K=a,ae=D/w.printW,X=(w.markers||[]).slice(0,6),te=w.hand>0?X.length:0,me=[];for(let m=0;m<6;m++)me.push(..._e(J(X[m]||"#ffffff")));const he=(w.keys&&w.keys.length?w.keys:X).slice(0,6),be=[];for(let m=0;m<6;m++)be.push(..._e(J(he[m]||X[m]||"#ffffff")));w.regionMap&&w.regionMap!==s&&(e.texFrom(w.regionMap,{filter:o.NEAREST},p),s=w.regionMap),!w.regionMap&&s!==null&&(e.texFrom(x(),{filter:o.NEAREST},p),s=null);const Z=dt(w.seed*4241+7),ge=[];for(let m=0;m<6;m++){const g=Z()*Math.PI*2,b=w.offset*(.35+.65*Z());ge.push(Math.cos(g)*b,Math.sin(g)*b)}w.orientMap&&w.orientMap!==l&&(e.texFrom(w.orientMap,{filter:o.NEAREST},i),l=w.orientMap),!w.orientMap&&l!==null&&(e.texFrom(x(),{filter:o.NEAREST},i),l=null);const Ae=w.regionMap?1:0,ye=_e(J(w.paper)),Be=_e(w.srcPaper||[1,1,1]),le=(m,g,b,v)=>e.run(m,g,b,P=>{P.f("uOff",0,0),P.f("uImg",D,O),v(P)});le("PREP",e.PR.prep,L.prep,m=>{m.t("uSrc",I),m.f("uSrcRes",Y,S),m.f("uSmoothPx",w.smooth*Y/w.printW),m.f("uSrcPaper",...w.srcPaper||[1,1,1]),m.f("uPaper",1,1,1)}),le("XLUM",K.xlum,q.xa,m=>{m.f("uPxMm",ae),m.t("uPrep",L.prep.t[0]),m.f("uDark",w.dark),m.f("uSoft",w.soft),m.f("uMotion",w.motion),m.f("uPhoto",w.photo),m.f("uLpi",w.lpi),m.f("uLid",w.lid),m.f("uTexPx",w.tex);const g=w.photoAng*Math.PI/180;m.f("uAngOn",w.photoAng===45?0:1),m.f("uScrAxis",Math.sin(g),-Math.cos(g))});const oe=(m,g,b,v,P,A)=>le(`BLUR ${m}`,e.PR.blur,b,T=>{T.t("uTexA",g.t[0]),T.t("uTexB",g.t[g.t.length>1?1:0]),T.f("uDir",v,P),T.f("uSig",A)}),Ee=re?1:Math.max(1,Math.round(w.gens));for(let m=1;m<=Ee;m++){const g=Math.max(.05,w.genSpread*ae*(m===1?.6:1));oe(`gen${m} H`,q.xa,q.xb,1,0,g),oe(`gen${m} V`,q.xb,q.xc,0,1,g),le(`XGEN ${m}`,K.xgen,q.xa,b=>{b.f("uPxMm",ae),b.f("uSeed",w.seed),b.t("uD",q.xc.t[0]),b.t("uGreen",e.greenTex),b.f("uThr",w.thr),b.f("uGrain",w.grain),b.f("uDust",w.dust),b.f("uFog",w.fog),b.f("uStreak",w.streak),b.f("uGen",m),b.f("uTDry",w.tonerDry?1:0),b.f("uTone",m===1&&w.tone||0),b.f("uBody",m===1&&w.body||0),b.f("uFine",m===1&&w.gfine||0)})}le("XDIRT",K.xdirt,q.xb,m=>{m.f("uPxMm",ae),m.f("uSeed",w.seed),m.t("uD",q.xa.t[0]),m.f("uHair",w.hairs),m.f("uScratch",w.scratch),m.f("uPrint",w.prints),m.f("uSmear",w.smear)});const _=q.xb;oe("sol ¼ H",_,L.qtmp,1,0,1.1*ae/4),oe("sol ¼ V",L.qtmp,q.xs,0,1,1.1*ae/4);const y=te>0;if(y){oe("ps ¼ H",L.prep,L.qtmp,1,0,Math.max(.3,.12*ae/4)),oe("ps ¼ V",L.qtmp,q.xq1,0,1,Math.max(.3,.12*ae/4)),le("XID",K.xid,q.xq2,v=>{v.t("uPS",q.xq1.t[0]),v.fv("uKey",be,3),v.t("uIdMap",p),v.i("uUseMap",Ae),v.i("uNk",te),v.f("uSrcPaperL",...Be),v.f("uMinL",.32),v.f("uPxMm",ae),v.f("uVoteMm",w.colorSmooth)});let m=null;if(w.hand===1){u||(u={e1:e.target(D,O,2),e2:e.target(D,O,2),e3:e.target(D,O,2)});const v=u;le("XEDGE",K.xedge,v.e1,d=>{d.t("uPrep",L.prep.t[0]),d.t("uPS",q.xq1.t[0]),d.t("uLA",q.xq2.t[0]),d.t("uLB",q.xq2.t[1]),d.t("uIdMap",p),d.i("uUseMap",Ae),d.i("uNk",te),d.f("uSrcPaperL",...Be),d.f("uMinL",.32),d.f("uPxMm",ae)});const P=Math.max(1,.8*ae);let A=v.e1,T=0,C=P*P,F=0;for(;C>.001;){const d=Math.min(Math.sqrt(C),T>0?3*T:3),c=A===v.e3?v.e1:v.e3;F++,oe(`edge${F} H`,A,v.e2,1,0,d),oe(`edge${F} V`,v.e2,c,0,1,d),A=c,C-=d*d,T=Math.sqrt(T*T+d*d)}m=A}const g=w.hand===1?Math.max(1.5,.8*ae/4):Math.max(.3,w.sloppy*ae/4);oe("mask H",q.xq2,L.qtmp,1,0,g),oe("mask V",L.qtmp,q.xq1,0,1,g);const b=m||q.xq1;le("XCOLOR",K.xcolor,q.xc,v=>{v.f("uPxMm",ae),v.f("uSeed",w.seed),v.t("uMA",q.xq1.t[0]),v.t("uMB",q.xq1.t[1]),v.t("uFA",b.t[0]),v.t("uFB",b.t[1]),v.fv("uMk",me,3),v.i("uNk",te),v.i("uMed",w.hand),v.fv("uCOff",ge,2),v.f("uWobble",w.wobble),v.f("uCover",w.cover),v.f("uStroke",w.stroke),v.f("uAng",w.strokeAng*Math.PI/180),v.f("uOverlap",w.overlap),v.f("uStrength",w.strength),v.f("uSlop",w.slop),v.f("uDry",w.dry),v.f("uFast",w.fast),v.f("uGapP",...w.gapP??[.18,.45,.4,.9]),v.f("uGapL",...w.gapL??[1,1.25,1.25,21]),l===void 0&&(e.texFrom(x(),{filter:o.NEAREST},i),l=null),v.t("uOri",i),v.i("uOriRows",(l?.__srOriRows??0)|0),v.f("uSheetMm",D/ae,O/ae),v.f("uWobMm",w.wobMm),v.f("uGran",w.gran),v.f("uDryB",w.dryB),v.f("uBloom",w.bloom)})}le("XCOMP",K.xcomp,L.comp,m=>{m.f("uPxMm",ae),m.t("uD",_.t[0]),m.t("uSolX",q.xs.t[0]),m.f("uTonerK",w.tonerK),m.t("uC",q.xc.t[0]),m.t("uFib",e.fibTex),m.f("uPaper",...ye),m.f("uHollow",w.hollow),m.f("uBand",w.band),m.f("uPaperTex",w.paperTex),m.f("uFibers",w.fibers),m.f("uHasColor",y?1:0),m.f("uTDry",w.tonerDry?1:0)}),le("SCAN",e.PR.scan,$?L.out:null,m=>{m.f("uSeed",w.seed),m.t("uComp",L.comp.t[0]),m.f("uBlurPx",w.scanBlur),m.f("uNoise",w.scanNoise),m.i("uNorm",0),m.f("uPaper",...ye)})}function z(){t&&Object.values(t).forEach(e.freeTarget),u&&Object.values(u).forEach(e.freeTarget),t=null,u=null,n=r=0}return{render:B,programs:E,trim:z}}const Qn=ot+Bo+Ye+`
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
  oA=A; oB=B; }`,Zn=ot+`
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
  o=vec4(l2s(min(C,vec3(1.))),1.); }`,Jn={tech:"stencil",printW:240,pxmm:11.8,seed:1,smooth:.12,cut:1,facet:.6,misreg:.5,layers:[],accKey:null,lift:.35,liftMm:2.2,liftScale:22,over:.3,load:1,mist:.4,drop:1,cloud:0,cloudHex:"#f4f4f0",support:"#cfccc5",supType:1,supTex:.7,scanBlur:.6,scanNoise:.3,srcPaper:[1,1,1],maps:null,drips:0,dripLen:8,dripW:.9,splat:0,splatSize:.8,cloudMm:18,bridges:!1,bridgeMm:.9},Qe=(e,o,a)=>e+(o-e)*a;function er(e){const o=e.sloppy,a=e.sup==="custom"?{type:e.supType,hex:e.supHex}:Va[e.sup];return{cut:Qe(.3,4,Math.pow(e.cut,1.5)),facet:Qe(.3,1.1,o),misreg:Qe(0,2.2,o),lift:e.lift,liftMm:Qe(1.2,3.2,e.lift),liftScale:22,over:e.over,load:Qe(.72,1.25,e.load),mist:Qe(.2,.85,o),drop:Qe(.4,3,e.dropSize),drips:e.drips,dripLen:Qe(3,26,e.drips),dripW:.9,splat:e.splat,splatSize:.8,cloud:e.cloud==="none"?0:1,cloudHex:e.cloud==="white"?"#f4f4f0":e.cloudHex,cloudMm:18,bridges:e.bridges,bridgeMm:.9,support:e.sup==="custom"?e.supHex:a.hex,supType:a.type,supTex:Qe(0,1.5,e.supTex),smooth:.12}}function tr(e,o,a){return{...Fo(a,o),...er(e),tech:"stencil"}}const Sa=e=>e<=.04045?e/12.92:Math.pow((e+.055)/1.055,2.4),Pa=e=>e<=.0031308?e*12.92:1.055*Math.pow(e,1/2.4)-.055;let to=null;const vo=2048;function or(){if(to)return to;const e=vo,o=new Float32Array(e*e).fill(2),a=dt(7),t=()=>{let R=0;for(;!R;)R=a();return Math.sqrt(-2*Math.log(R))*Math.cos(6.2832*a())};let n=0;const r=4.6*e*e;for(;n<r;){const R=a()<.07,B=Math.min(16,Math.max(.6,(R?5.5:2.6)*Math.exp(.45*t()))),z=a(),j=a()*e,L=a()*e,I=Math.floor(j),Y=Math.floor(L),S=Math.ceil(B),D=B*B;for(let O=-S;O<=S;O++){const $=Y+O+.5-L;if($*$>D)continue;const re=((Y+O)%e+e)%e*e;for(let w=-S;w<=S;w++){const q=I+w+.5-j;if(q*q+$*$>D)continue;const K=re+((I+w)%e+e)%e;z<o[K]&&(o[K]=z)}}n+=Math.PI*D}const u=4096,i=new Uint32Array(u);let l=0;for(let R=0;R<e*e;R++)o[R]<2&&(i[Math.min(u-1,o[R]*u|0)]++,l++);const p=new Float32Array(u);let s=0;for(let R=0;R<u;R++)s+=i[R],p[R]=s/l;const f=document.createElement("canvas");f.width=f.height=e;const x=f.getContext("2d"),E=x.createImageData(e,e);for(let R=0;R<e*e;R++){const B=o[R]<2?p[Math.min(u-1,o[R]*u|0)]*.985:1,z=Math.round(B*255);E.data[R*4]=E.data[R*4+1]=E.data[R*4+2]=z,E.data[R*4+3]=255}return x.putImageData(E,0,0),to=f,f}function It(e,o,a,t){if(t<.5)return e;const n=Math.max(1,Math.round((Math.sqrt(4*t*t+1)-1)/2));let r=e;const u=new Float32Array(e.length);for(let i=0;i<3;i++){for(let l=0;l<a;l++){let p=0;const s=l*o;for(let f=-n;f<=n;f++)p+=r[s+Math.min(o-1,Math.max(0,f))];for(let f=0;f<o;f++)u[s+f]=p/(2*n+1),p+=r[s+Math.min(o-1,f+n+1)]-r[s+Math.max(0,f-n)]}for(let l=0;l<o;l++){let p=0;for(let s=-n;s<=n;s++)p+=u[Math.min(a-1,Math.max(0,s))*o+l];for(let s=0;s<a;s++)r=r===e?new Float32Array(e.length):r,r[s*o+l]=p/(2*n+1),p+=u[Math.min(a-1,s+n+1)*o+l]-u[Math.max(0,s-n)*o+l]}}return r}function ar(e,o,a){const t=(s,f)=>{let x=s*374761393+f*668265263+a*982451653|0;return x=(x^x>>>13)*1274126177|0,((x^x>>>16)>>>0)/4294967296},n=Math.floor(e),r=Math.floor(o),u=e-n,i=o-r,l=u*u*(3-2*u),p=i*i*(3-2*i);return(t(n,r)*(1-l)+t(n+1,r)*l)*(1-p)+(t(n,r+1)*(1-l)+t(n+1,r+1)*l)*p}function nr(e,o){const a=Math.min(1,256/Math.max(e.width,e.height)),t=Math.max(4,Math.round(e.width*a)),n=Math.max(4,Math.round(e.height*a)),r=document.createElement("canvas");r.width=t,r.height=n;const u=r.getContext("2d",{willReadFrequently:!0});return u.fillStyle="#fff",u.fillRect(0,0,t,n),u.drawImage(e,0,0,t,n),{D:u.getImageData(0,0,t,n).data,w:t,h:n,sp:_e(o).map(i=>Math.max(i,.02))}}const rr=.04;function sr(e,o,a,t=null){const{D:n,w:r,h:u,sp:i}=nr(e,o),l=new Float64Array(256),p=new Float64Array(256),s=t?ee(t):null;let f=0;for(let S=0;S<r*u;S++){const D=ee([0,1,2].map(re=>Pa(Math.min(1,Sa(n[S*4+re]/255)/i[re])))),O=Math.max(0,Math.min(1,1-D[0]+.3*Math.hypot(D[1],D[2]))),$=Math.min(255,O*256|0);if(p[$]++,s){const re=ee([n[S*4]/255,n[S*4+1]/255,n[S*4+2]/255]);if(Math.hypot(re[0]-s[0],re[1]-s[1],re[2]-s[2])<rr)continue}l[$]++,f++}f<r*u*.05&&l.set(p);{let S=0,D=0;for(let O=0;O<256;O++)S+=l[O],O>=20&&(D+=l[O]);if(D>S*.05)for(let O=0;O<20;O++)l[O]=0}const x=64,E=new Float64Array(x);for(let S=0;S<256;S++)E[S>>2]+=l[S];const R=new Float64Array(x+1),B=new Float64Array(x+1);for(let S=0;S<x;S++)R[S+1]=R[S]+E[S],B[S+1]=B[S]+E[S]*(S+.5)/x;const z=(S,D)=>{const O=R[D]-R[S];return O>0?(B[D]-B[S])*(B[D]-B[S])/O:0};let j=-1,L=[];const I=new Array(a).fill(0),Y=(S,D,O)=>{if(S===a){const $=O+z(D,x);$>j&&(j=$,L=I.slice());return}for(let $=D+1;$<=x-(a-S);$++)I[S]=$,Y(S+1,$,O+z(D,$))};return Y(0,0,0),L.map(S=>Math.max(.04,Math.min(.95,S/x)))}function Qo(e,o){const a=o.printW||210,t=o.seed|0,n=dt(t*7919+5),r=o.layers||[],u=()=>{let _=0;for(;!_;)_=n();return Math.sqrt(-2*Math.log(_))*Math.cos(6.2832*n())},i=e.width,l=e.height,p=Math.min(1,1024/Math.max(i,l)),s=Math.max(8,Math.round(i*p)),f=Math.max(8,Math.round(l*p)),x=s*f,E=a/s,R=document.createElement("canvas");R.width=s,R.height=f;const B=R.getContext("2d",{willReadFrequently:!0});B.fillStyle="#fff",B.fillRect(0,0,s,f),B.drawImage(e,0,0,s,f);const z=B.getImageData(0,0,s,f).data,j=_e(o.srcPaper||[1,1,1]).map(_=>Math.max(_,.02)),L=new Float32Array(x*3);for(let _=0;_<x;_++){const y=[0,1,2].map(g=>Pa(Math.min(1,Sa(z[_*4+g]/255)/j[g]))),m=ee(y);L[_*3]=m[0],L[_*3+1]=m[1],L[_*3+2]=m[2]}const I=(_,y)=>{const m=(y[0]-L[_*3])*.6,g=y[1]-L[_*3+1],b=y[2]-L[_*3+2];return m*m+g*g+b*b},Y=Math.max(.3,(o.cut||1)*.5/E),S=new Float32Array(x);for(let _=0;_<x;_++)S[_]=Math.max(0,Math.min(1,1-L[_*3]+.3*Math.hypot(L[_*3+1],L[_*3+2])));const D=It(S,s,f,Y),O=o.accKey?ee(J(o.accKey)):null;let $=null;if(O){const _=new Float32Array(x);for(let y=0;y<x;y++)_[y]=I(y,O)<.045&&Math.hypot(L[y*3+1],L[y*3+2])>.06?1:0;$=It(_,s,f,Y)}const re=r.map(_=>_.kind===1&&_.key?ee(J(_.key)):null),w=r.map((_,y)=>{const m=new Uint8Array(x);if(_.kind===3){if($)for(let g=0;g<x;g++)m[g]=$[g]>.5?1:0;return m}if(_.kind===1){const g=new Float32Array(x),b=re[y],v=Math.hypot(b[1],b[2]);for(let A=0;A<x;A++){const T=I(A,b);if(T>.06||v>.06&&Math.hypot(L[A*3+1],L[A*3+2])<.5*v)continue;let C=!0;for(let F=0;F<re.length;F++)if(F!==y&&re[F]&&I(A,re[F])<T){C=!1;break}g[A]=C?1:0}const P=It(g,s,f,Y);for(let A=0;A<x;A++)m[A]=P[A]>.5?1:0;return m}for(let g=0;g<x;g++)m[g]=D[g]>_.thr&&!($&&$[g]>.5)?1:0;return m}),q=3072/Math.max(s,f),K=Math.round(s*q),ae=Math.round(f*q),X=K/a,te=()=>{const _=document.createElement("canvas");_.width=K,_.height=ae;const y=_.getContext("2d");return y.fillStyle="#000",y.fillRect(0,0,K,ae),y.globalCompositeOperation="lighter",[_,y]},me=["#ff0000","#00ff00","#0000ff"];let he=null;if(o.bridges){const[_,y]=te();he=_;const m=(o.bridgeMm||.9)*X;y.lineCap="butt";const g=new Int32Array(x),b=new Int32Array(x),v=new Int32Array(x).fill(-1),P=new Int32Array(x),A=new Int32Array(x);r.forEach((T,C)=>{if(T.ch==null||T.ch<0)return;const F=w[C];g.fill(-1);let d=0;const c=[];for(let N=0;N<x;N++){if(F[N]||g[N]>=0)continue;let U=0;b[U++]=N,g[N]=d;const V=[];let G=!1;for(;U;){const H=b[--U];V.push(H);const se=H%s,ve=H/s|0;(se===0||ve===0||se===s-1||ve===f-1)&&(G=!0),se>0&&!F[H-1]&&g[H-1]<0&&(g[H-1]=d,b[U++]=H-1),se<s-1&&!F[H+1]&&g[H+1]<0&&(g[H+1]=d,b[U++]=H+1),ve>0&&!F[H-s]&&g[H-s]<0&&(g[H-s]=d,b[U++]=H-s),ve<f-1&&!F[H+s]&&g[H+s]<0&&(g[H+s]=d,b[U++]=H+s)}!G&&V.length*E*E>=.6&&c.push([d,V]),d++}y.strokeStyle=me[T.ch],y.lineWidth=m;const k=Math.round(12/E);let M=0;for(const[N,U]of c.slice(0,600)){const V=U.length*E*E,G=V<40?1:V<400?2:3,H=[],se=U.filter(ce=>{const ie=ce%s;return ie>0&&F[ce-1]||ie<s-1&&F[ce+1]||F[ce-s]||F[ce+s]}),ve=Math.sqrt(U.length)*.75;for(let ce=0;ce<G;ce++){M++;const ie=[];let Te=0;for(const ne of se)H.some(nt=>Math.hypot(nt%s-ne%s,(nt/s|0)-(ne/s|0))<ve)||(v[ne]=M,P[ne]=-1,A[ne]=0,ie.push(ne));let pe=-1;for(;Te<ie.length;){const ne=ie[Te++],nt=ne%s,Uo=ne/s|0;if(A[ne]>k)break;for(const Ke of[nt>0?ne-1:-1,nt<s-1?ne+1:-1,Uo>0?ne-s:-1,Uo<f-1?ne+s:-1])if(!(Ke<0||v[Ke]===M)){if(!F[Ke]){if(g[Ke]!==N){P[Ke]=ne,pe=Ke;break}continue}v[Ke]=M,P[Ke]=ne,A[Ke]=A[ne]+1,ie.push(Ke)}if(pe>=0)break}if(pe<0)break;let we=pe;for(;P[we]>=0&&F[P[we]];)we=P[we];const Ue=P[we]>=0?P[we]:we;H.push(Ue);const Ge=(Ue%s+.5)/s*K,ze=((Ue/s|0)+.5)/f*ae,h=(pe%s+.5)/s*K,ke=((pe/s|0)+.5)/f*ae,Le=Math.hypot(h-Ge,ke-ze)||1,vt=(h-Ge)/Le*.5*X,at=(ke-ze)/Le*.5*X;y.beginPath(),y.moveTo(Ge-vt,ze-at),y.lineTo(h+vt,ke+at),y.stroke()}}})}const[be,Z]=te(),ge=a*a*f/s,Ae=o.dripLen||8,ye=o.dripW||.9,Be=o.drips||0,le=o.splat||0,oe=r.map((_,y)=>[_,y]).filter(([_])=>_.ch!=null&&_.ch>=0);if(oe.forEach(([_,y],m)=>{if(Be<=0)return;const g=w[y],b=[];for(let C=0;C<x-s;C++)g[C]&&!g[C+s]&&b.push(C);const v=.35+.65*(m+1)/oe.length,P=Math.min(260,Math.round(Be*b.length*E*.06*v));if(!b.length)return;Z.fillStyle=me[_.ch];let A=0,T=0;for(;A<P&&T<P*8;){T++;const C=b[n()*b.length|0],F=C%s,d=C/s|0;if(n()>.15+ar(F*E/14,d*E/14,t+y*31))continue;A++;let c=Ae*Math.exp(.75*u());n()<.25&&(c*=.25),c=Math.max(.8,Math.min(150,c));const k=ye*(.55+.9*n())*(.7+.3*Math.min(1,c/10)),M=(F+n())*E,N=(d+1)*E-(.3+n()*1.2),U=(n()-.5)*.8,V=.06+n()*.12,G=2+n()*4,H=n()*6.28;Z.beginPath();const se=Math.max(.04,k*.18);let ve=M,ce=N,ie=k/2;for(let pe=0;pe<=1.0001;pe+=se/c){ce=N+pe*c,ve=M+U*pe+V*Math.sin(pe*c/G+H),ie=k/2*(1-.45*pe)*(pe<.08?1+(.08-pe)/.08*.6:1);const we=Math.max(.6,ie*X);Z.moveTo(ve*X+we,ce*X),Z.arc(ve*X,ce*X,we,0,6.2832)}const Te=ie*(1.45+.6*n());Z.moveTo(ve*X+Te*X,(ce+Te*.4)*X),Z.arc(ve*X,(ce+Te*.4)*X,Math.max(.7,Te*X),0,6.2832),Z.fill()}}),le>0&&oe.length){const _=oe[oe.length-1],y=w[_[1]],m=[];for(let v=0;v<x;v+=3)y[v]&&m.push(v);const g=Math.min(900,Math.round(le*220*ge/62370)),b=o.splatSize||.8;for(let v=0;v<g;v++){const P=n()<.75?_:oe[n()*oe.length|0];Z.fillStyle=me[P[0].ch];let A,T;if(m.length&&n()<.65){const F=m[n()*m.length|0];A=(F%s+.5)*E+u()*22,T=((F/s|0)+.5)*E+u()*22}else A=n()*a,T=n()*a*f/s;const C=Math.max(.06,Math.min(4.5,b*.5*Math.exp(.8*u())));if(Z.beginPath(),n()<.12){const F=n()*6.28;Z.ellipse(A*X,T*X,C*X*2.4,C*X*.8,F,0,6.2832)}else Z.arc(A*X,T*X,Math.max(.6,C*X),0,6.2832);if(n()<.45){const F=2+(n()*6|0),d=n()*6.28;for(let c=0;c<F;c++){const k=C*(1.3+n()*2.6),M=d+(n()-.5)*1.3,N=Math.max(.04,C*(.1+n()*.3)),U=(A+Math.cos(M)*k)*X,V=(T+Math.sin(M)*k)*X;Z.moveTo(U+N*X,V),Z.arc(U,V,Math.max(.5,N*X),0,6.2832)}}Z.fill()}}let Ee=null;if(o.cloud){const y=Math.ceil(s/4),m=Math.ceil(f/4),g=new Float32Array(y*m);for(let T=0;T<x;T++){let C=0;for(const F of w)if(F[T]){C=1;break}if(C){const F=((T/s|0)/4|0)*y+(T%s/4|0);g[F]=1}}const b=It(g,y,m,(o.cloudMm||18)/(E*4));let v=0;for(const T of b)v=Math.max(v,T);Ee=document.createElement("canvas"),Ee.width=y,Ee.height=m;const P=Ee.getContext("2d"),A=P.createImageData(y,m);for(let T=0;T<y*m;T++){const C=Math.min(1,b[T]/(v*.55+1e-6));A.data[T*4]=Math.round(255*Math.pow(C,.8)),A.data[T*4+3]=255}P.putImageData(A,0,0)}return{drip:be,bridge:he,cloud:Ee}}function Zo(e){const{gl:o}=e;let a=null,t=null,n=0,r=0,u=null,i=null;const l=o.createTexture(),p=o.createTexture(),s=o.createTexture();let f,x=null;const E=()=>{if(!x){x=document.createElement("canvas"),x.width=x.height=1;const L=x.getContext("2d");L.fillStyle="#000",L.fillRect(0,0,1,1)}return x};function R(){return a||(a={scut:e.compile(Qn),spray:e.compile(Zn)}),[a.scut,a.spray]}function B(L,I){if(R(),u||(u=e.texFrom(or(),{wrap:o.REPEAT,mip:!0})),t&&L===n&&I===r)return;t&&Object.values(t).forEach(e.freeTarget),n=L,r=I;const Y=Math.max(1,L>>2),S=Math.max(1,I>>2);t={b1:e.target(L,I),b2:e.target(L,I),sm:e.target(L,I,2),sq:e.target(Y,S,2),sw:e.target(Y,S,2)}}function z(L,I,Y,S,D,O,$,re,w=!1){B(O,$);const q=Object.assign({},Jn,L),K=t,ae=a,X=O/q.printW,te=(q.layers||[]).slice(0,5),me=te.length,he=dt(q.seed*6151+3),be=_e(q.srcPaper||[1,1,1]).map(c=>Math.max(c,.02)),Z=c=>_e(J(c)).map((k,M)=>Math.min(1,k/be[M])),ge=[],Ae=[],ye=[],Be=[],le=[],oe=[],Ee=[];let _=0;for(let c=0;c<5;c++){const k=te[c]||{kind:0,thr:2,hex:"#000000"};ge.push(k.kind|0),Ae.push(k.thr==null?.5:k.thr),ye.push(k.ch==null?-1:k.ch),le.push(k.op==null?.97:k.op),Be.push(..._e(J(k.hex))),oe.push(...k.key?Z(k.key):[1,1,1]),c<me&&k.kind===1&&(_=c+1);const M=he()*Math.PI*2,N=q.misreg*Math.sqrt(he());Ee.push(Math.cos(M)*N,Math.sin(M)*N)}const y=q.maps||{drip:null,bridge:null,cloud:null};y!==f&&(e.texFrom(y.drip||E(),{},l),e.texFrom(y.bridge||E(),{},p),e.texFrom(y.cloud||E(),{},s),f=y);const m=y.drip?Math.max(.03,Math.min(.5,.5*y.drip.width/O)):.5,g=q.accKey?Z(q.accKey):[1,1,1],b=te.some(c=>c.kind===3)?1:0,v=_e(J(q.support)),P=_e(J(q.cloudHex||"#f4f4f0")),A=(c,k,M,N)=>e.run(c,k,M,U=>{U.f("uOff",0,0),U.f("uImg",O,$),N(U)});A("PREP",e.PR.prep,I.prep,c=>{c.t("uSrc",Y),c.f("uSrcRes",S,D),c.f("uSmoothPx",q.smooth*S/q.printW),c.f("uSrcPaper",...q.srcPaper||[1,1,1]),c.f("uPaper",1,1,1)});const T=(c,k,M,N,U,V)=>A(`BLUR ${c}`,e.PR.blur,M,G=>{G.t("uTexA",k.t[0]),G.t("uTexB",k.t[k.t.length>1?1:0]),G.f("uDir",N,U),G.f("uSig",V)}),C=Math.max(.05,q.cut*.5*X);T("cut H",I.prep,K.b1,1,0,C),T("cut V",K.b1,K.b2,0,1,C),A("SCUT",ae.scut,K.sm,c=>{c.f("uPxMm",X),c.f("uSeed",q.seed),c.t("uSimp",K.b2.t[0]),c.t("uBr",p),c.i("uNL",me),c.i("uNK",_),c.i("uAccOn",b),c.iv("uKind",ge),c.iv("uCh",ye),c.fv("uThr",Ae,1),c.fv("uKey",oe,3),c.f("uAccK",g[0],g[1],g[2]),c.fv("uOffs",Ee,2),c.f("uFacet",q.facet),c.f("uAA",Math.max(.008,Math.min(.05,.1/Math.max(.7,C))))});const F=Math.max(.3,q.liftMm*X/4);w||(T("lift ¼ H",K.sm,I.qtmp,1,0,F),T("lift ¼ V",I.qtmp,K.sq,0,1,F),T("wide ¼ H",K.sq,I.qtmp,1,0,F*2),T("wide ¼ V",I.qtmp,K.sw,0,1,F*2));const d=w?i??=e.texFrom(E()):null;A("SPRAY",ae.spray,I.comp,c=>{c.f("uPxMm",X),c.f("uSeed",q.seed),c.t("uMA",K.sm.t[0]),c.t("uMB",K.sm.t[1]),c.t("uQA",d??K.sq.t[0]),c.t("uQB",d??K.sq.t[1]),c.t("uWA",d??K.sw.t[0]),c.t("uWB",d??K.sw.t[1]),c.t("uDr",l),c.t("uCl",s),c.t("uSpT",u),c.i("uNL",me),c.i("uSup",q.supType|0),c.iv("uCh",ye),c.fv("uLc",Be,3),c.fv("uOp",le,1),c.f("uSupLin",...v),c.f("uCloudLin",...P),c.f("uSupTex",q.supTex),c.f("uLift",q.lift),c.f("uOver",q.over),c.f("uLoad",q.load),c.f("uMist",q.mist),c.f("uDrop",q.drop),c.f("uCloud",y.cloud?q.cloud:0),c.f("uSpN",vo),c.f("uTp",vo/(143.36*q.drop*X)),c.f("uDrTp",m),c.f("uLiftScale",q.liftScale)}),A("SCAN",e.PR.scan,re?I.out:null,c=>{c.f("uSeed",q.seed),c.t("uComp",I.comp.t[0]),c.f("uBlurPx",q.scanBlur),c.f("uNoise",q.scanNoise),c.i("uNorm",0),c.f("uPaper",...v)})}function j(){t&&Object.values(t).forEach(e.freeTarget),t=null,n=r=0}return{render:z,programs:R,trim:j}}function He(e,o,a){const t=e.indexOf(o);if(t<0||e.indexOf(o,t+1)>=0)throw new Error(`[SuperRiso] shader patch does not match exactly once: ${o.slice(0,60)}`);return e.slice(0,t)+a+e.slice(t+o.length)}const Jo=`    float v=pick(a,b,i); float d=pick(sA,sB,i);
`,ir=`    put(A,B,i, mix(edge, v, tone)); } }
`,Aa=He(He(ya,Jo,Jo+`    if(!(v<=0. && d<=0. && pick(lA,lB,i)<=0.)){
`),ir,`    put(A,B,i, mix(edge, v, tone)); } } }
`),ea=2,ta=4,oa=8,lr=15,go=16,cr=He(Aa,"for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ float k=exp(-float(i*i+j*j)/2.); vec2 o2=vec2(i,j)*r*.5/uRes; a+=texture(uScrA","for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ float k=exp(-float(i*i+j*j)/2.); vec2 o2=vec2(i,j)*r*.5/uRes; a+=texture(uScrA"),ur=He(ka,"for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ float k=exp(-float(i*i+j*j)/(2.*r*r)); a+=s2l","for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ float k=exp(-float(i*i+j*j)/(2.*r*r)); a+=s2l"),fr=He(He(He(Do,`for(int j=0;j<3;j++) for(int i=0;i<3;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+(vec2(i,j)-1.)/3.*px;`,`for(int j=0;j<2;j++) for(int i=0;i<2;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+(vec2(i,j)-.5)/2.*px;`),"return cov/9.; }","return cov/4.; }"),"// El campo está ecualizado: umbral x → cobertura x. Se integra con 9 submuestras por píxel, como el sensor del escáner.","// [preview C2a] 4 submuestras por píxel en lugar de 9."),mr=He(He(He(Do,`for(int j=0;j<3;j++) for(int i=0;i<3;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+(vec2(i,j)-1.)/3.*px;`,`for(int j=0;j<1;j++) for(int i=0;i<1;i++){
    vec2 p=mm/tx+mod(vec2(s*131.,s*57.),1024.)+vec2(i,j)*px;`),"return cov/9.; }","return cov; }"),"// El campo está ecualizado: umbral x → cobertura x. Se integra con 9 submuestras por píxel, como el sensor del escáner.","// [ligero] 1 submuestra por píxel en lugar de 9."),pr=`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uT; out vec4 o;
void main(){ o=texelFetch(uT, ivec2(gl_FragCoord.xy), 0); }`,aa=new Map,na=(e,o)=>{let a=aa.get(e);return a||(a=o(),aa.set(e,a)),a};function dr(e){const a=document.createElement("canvas");a.width=a.height=1024;const t=a.getContext("2d");t.fillStyle="#000",t.fillRect(0,0,1024,1024);const n=dt(e);t.lineCap="round";for(let r=0;r<2600;r++){const u=(.25+n()*n()*1.6)*85,i=n()*Math.PI*2,l=n()*1024,p=n()*1024,s=(n()-.5)*.9,f=(.012+n()*.03)*85;t.strokeStyle=`rgba(255,255,255,${.15+n()*.55})`,t.lineWidth=f;for(const x of[-1024,0,1024])for(const E of[-1024,0,1024]){const R=l+x,B=p+E;R<-u-10||R>1024+u+10||B<-u-10||B>1024+u+10||(t.beginPath(),t.moveTo(R,B),t.quadraticCurveTo(R+Math.cos(i+s)*u*.5,B+Math.sin(i+s)*u*.5,R+Math.cos(i)*u,B+Math.sin(i)*u),t.stroke())}}return a}function hr(e){const a=document.createElement("canvas");a.width=a.height=1024;const t=a.getContext("2d");t.fillStyle="#000",t.fillRect(0,0,1024,1024);const n=dt(e);t.lineCap="round",t.globalCompositeOperation="lighter";const r=1024/61;for(let u=0;u<70;u++){const i=n()<.7?"255,0,0":"0,255,0",l=(.4+n()*n()*3.5)*r,p=n()*Math.PI*2,s=n()*1024,f=n()*1024,x=(n()-.5)*1.6,E=(.015+n()*.03)*r;t.strokeStyle=`rgba(${i},${.35+n()*.5})`,t.lineWidth=Math.max(.6,E);for(const R of[-1024,0,1024])for(const B of[-1024,0,1024]){const z=s+R,j=f+B;z<-l||z>1024+l||j<-l||j>1024+l||(t.beginPath(),t.moveTo(z,j),t.bezierCurveTo(z+Math.cos(p+x)*l*.35,j+Math.sin(p+x)*l*.35,z+Math.cos(p-x)*l*.7,j+Math.sin(p-x)*l*.7,z+Math.cos(p)*l,j+Math.sin(p)*l),t.stroke())}}for(let u=0;u<160;u++){t.fillStyle=`rgba(255,0,0,${.2+n()*.6})`;const i=(.02+n()*n()*.12)*r;t.beginPath(),t.arc(n()*1024,n()*1024,Math.max(.5,i),0,7),t.fill()}return a}function Ea(e,o,a={}){const t=e.getContext("webgl2",{preserveDrawingBuffer:a.preserveDrawingBuffer??!0,antialias:!1,premultipliedAlpha:!1});if(!t)throw new Error("WebGL2 no disponible");const n=t.getParameter(t.MAX_TEXTURE_SIZE),r=t.getExtension("KHR_parallel_shader_compile"),u=new Set;function i(y){const m=t.createProgram(),g=[];let b=null,v=!1;const P=()=>{if(!v){v=!0,u.delete(P);for(const[A,T]of[[t.VERTEX_SHADER,Wo],[t.FRAGMENT_SHADER,y]]){const C=t.createShader(A);t.shaderSource(C,T),t.compileShader(C),t.attachShader(m,C),g.push(C)}t.bindAttribLocation(m,0,"p"),t.linkProgram(m)}};return s.push([y,P]),r&&Vo()?u.add(P):P(),{p:m,done:()=>!!b||v&&(!r||!!t.getProgramParameter(m,r.COMPLETION_STATUS_KHR)),get u(){if(b)return b;if(u.forEach(C=>C()),!t.getProgramParameter(m,t.LINK_STATUS)){const C=g.find(F=>!t.getShaderParameter(F,t.COMPILE_STATUS));throw new Ha(C?t.getShaderInfoLog(C)??"shader compile error":t.getProgramInfoLog(m)??"program link error")}const A={},T=t.getProgramParameter(m,t.ACTIVE_UNIFORMS);for(let C=0;C<T;C++){const F=t.getActiveUniform(m,C);A[F.name.replace(/\[0\]$/,"")]=t.getUniformLocation(m,F.name)}return b=A}}}const l=new Map,p=y=>{let m=l.get(y);return m||(m=i(y),l.set(y,m)),m},s=[];let f=0;const x={fill:i(dn),sep0:i(pn),lut:i(fn),prep:i(mn),sep:i(hn),blur:i(vn),screen:i(Do),spread:i(ya),compose:i(gn),scan:i(ka)};let E=null;const R=y=>{const m=y.preview??0,g=!!y.lossless||m!==0;return{screen:!!(m&go)?p(mr):m&oa?p(fr):x.screen,spread:m&ea?p(cr):g?p(Aa):x.spread,scan:m&ta?p(ur):x.scan}},B=()=>{r&&(E&&t.deleteSync(E),E=t.fenceSync(t.SYNC_GPU_COMMANDS_COMPLETE,0),t.flush())},z=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,z),t.bufferData(t.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),t.STATIC_DRAW),t.enableVertexAttribArray(0),t.vertexAttribPointer(0,2,t.FLOAT,!1,0,0);function j(y,m,{filter:g=t.LINEAR,wrap:b=t.CLAMP_TO_EDGE}={}){const v=t.createTexture();return t.bindTexture(t.TEXTURE_2D,v),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,y,m,0,t.RGBA,t.UNSIGNED_BYTE,null),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,g),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,g),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,b),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,b),v}function L(y,{filter:m=t.LINEAR,wrap:g=t.CLAMP_TO_EDGE,mip:b=!1}={},v=t.createTexture()){return t.bindTexture(t.TEXTURE_2D,v),t.pixelStorei(t.UNPACK_FLIP_Y_WEBGL,!1),t.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,t.RGBA,t.UNSIGNED_BYTE,y),b&&t.generateMipmap(t.TEXTURE_2D),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,b?t.LINEAR_MIPMAP_LINEAR:m),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,m),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,g),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,g),v}function I(y,m,g=1){const b=t.createFramebuffer();t.bindFramebuffer(t.FRAMEBUFFER,b);const v=[];for(let P=0;P<g;P++){const A=j(y,m);t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0+P,t.TEXTURE_2D,A,0),v.push(A)}return t.drawBuffers(v.map((P,A)=>t.COLOR_ATTACHMENT0+A)),{f:b,t:v,w:y,h:m}}function Y(y){y.t.forEach(m=>t.deleteTexture(m)),t.deleteFramebuffer(y.f)}const S=Ln(t);function D(y,m,g,b){const v=g?g.w:e.width,P=g?g.h:e.height,A=m.u;t.useProgram(m.p),t.bindFramebuffer(t.FRAMEBUFFER,g?g.f:null),t.viewport(0,0,v,P);let T=0;const C={t(d,c){A[d]!=null&&(t.activeTexture(t.TEXTURE0+T),t.bindTexture(t.TEXTURE_2D,c),t.uniform1i(A[d],T),T++)},f(d,...c){const k=A[d];k!=null&&(c.length===1?t.uniform1f(k,c[0]):c.length===2?t.uniform2f(k,c[0],c[1]):c.length===3?t.uniform3f(k,c[0],c[1],c[2]):t.uniform4f(k,c[0],c[1],c[2],c[3]))},i(d,c){A[d]!=null&&t.uniform1i(A[d],c)},fv(d,c,k){const M=A[d];if(M==null)return;const N=new Float32Array(c);k===1?t.uniform1fv(M,N):k===2?t.uniform2fv(M,N):t.uniform3fv(M,N)},m2(d,c){A[d]!=null&&t.uniformMatrix2fv(A[d],!1,new Float32Array(c))},iv(d,c){A[d]!=null&&t.uniform1iv(A[d],new Int32Array(c))}};C.f("uRes",v,P),b&&b(C);const F=S.mode==="off"?null:S.before(y,{w:v,h:P,att:g?g.t.length:1});t.drawArrays(t.TRIANGLES,0,3),S.mode!=="off"&&S.after(y,F)}const O=L(o.green,{wrap:t.REPEAT}),$={b:L(o.exBlack,{wrap:t.REPEAT,mip:!0}),bs:[o.exBlack.width,o.exBlack.height],r:L(o.exRed,{wrap:t.REPEAT,mip:!0}),rs:[o.exRed.width,o.exRed.height],lut:L(o.exLut)},re=L(na("fib11",()=>dr(11)),{wrap:t.REPEAT,mip:!0}),w=L(na("inc23",()=>hr(23)),{wrap:t.REPEAT,mip:!0}),q=y=>{y.t("uExB",$.b),y.t("uExR",$.r),y.t("uExLut",$.lut),y.f("uExBSize",$.bs[0],$.bs[1]),y.f("uExRSize",$.rs[0],$.rs[1]),y.f("uExPxMm",un)};let K=null,ae=null;const X=()=>({gl:t,compile:i,run:D,target:I,freeTarget:Y,texFrom:L,greenTex:O,fibTex:re,PR:{prep:x.prep,blur:x.blur,scan:x.scan}}),te=I(1089,33,2);let me="";const he=t.createTexture();let be=0,Z=0,ge=null,Ae=0,ye=0;function Be(y,m){if(y===Ae&&m===ye)return;Ae=y,ye=m,ge&&Object.values(ge).forEach(Y);const g=Math.max(1,y>>2),b=Math.max(1,m>>2);ge={prep:I(y,m),sep:I(y,m,2),tmp:I(y,m,2),loc:I(y,m,2),qtmp:I(g,b,2),sol:I(g,b,2),scr:I(y,m,2),cov:I(y,m,2),comp:I(y,m),out:I(y,m)},e.width=y,e.height=m}const le=t.getExtension("EXT_disjoint_timer_query_webgl2");let oe=null;function Ee(){if(!le||!oe||!t.getQueryParameter(oe,t.QUERY_RESULT_AVAILABLE))return;t.getParameter(le.GPU_DISJOINT_EXT)||(_.gpuMs=t.getQueryParameter(oe,t.QUERY_RESULT)/1e6),t.deleteQuery(oe),oe=null}const _={canvas:e,gl:t,lastMs:0,width:0,height:0,gpuMs:null,lastUploadMs:0,lastMipMs:0,profiler:S,lastVariants:"",setSource(y,m=!0){be=y.width,Z=y.height;const g=performance.now();L(y,{},he);const b=performance.now();m&&(t.bindTexture(t.TEXTURE_2D,he),t.generateMipmap(t.TEXTURE_2D),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR_MIPMAP_LINEAR)),_.lastUploadMs=b-g,_.lastMipMs=performance.now()-b},invalidateLut(){me=""},trim(){ge&&Object.values(ge).forEach(Y),ge=null,Ae=ye=0,K?.trim(),ae?.trim(),e.width=e.height=1},present(){if(!ge)return;const y=ge;D("PRESENT",p(pr),null,m=>{m.t("uT",y.out.t[0])})},finish(){t.bindFramebuffer(t.FRAMEBUFFER,null),t.readPixels(0,0,1,1,t.RGBA,t.UNSIGNED_BYTE,new Uint8Array(4))},destroy(){t.getExtension("WEBGL_lose_context")?.loseContext()},ready(y="riso",...m){if(!r||!Vo())return!0;const g=y==="xerox"?(K??=Yo(X())).programs():y==="stencil"?(ae??=Zo(X())).programs():m.flatMap(v=>Object.values(R(v)));if(s.length){const v=s.splice(0);f++,Rn(Wo,v.map(P=>P[0])).then(()=>{f--,v.forEach(P=>P[1]()),B()})}if(f)return!1;if(E){if(t.getSyncParameter(E,t.SYNC_STATUS)!==t.SIGNALED)return!1;t.deleteSync(E),E=null}return(y==="riso"?Object.values(x):[x.prep,x.blur,x.scan]).every(v=>v.done())&&g.every(v=>v.done())},render(y,m={}){const g=Object.assign({},Pn,y),b=m.preview??0,v=!!m.lossless||b!==0,P=!!(b&go),A=(h,ke)=>b&h?"preview":v&&ke?"lossless":"lab";_.lastVariants=`screen:${P?"light":A(oa,!1)} spread:${A(ea,!0)} scan:${A(ta,!1)}`;const T=performance.now();Ee(),S.mode!=="off"&&S.frameStart();const C=le&&!oe&&S.mode!=="timer"?t.createQuery():null;C&&t.beginQuery(le.TIME_ELAPSED_EXT,C);let F=Math.round(g.printW*g.pxmm),d=Math.round(F*Z/be);const c=Math.min(n,6144);if(Math.max(F,d)>c){const h=c/Math.max(F,d);F=Math.round(F*h),d=Math.round(d*h)}const k=y.tech==="xerox"||y.tech==="stencil";k&&(F=Math.max(4,F&-4),d=Math.max(4,d&-4)),Be(F,d),_.width=F,_.height=d;const M=ge;if(k){const h={prep:M.prep,qtmp:M.qtmp,comp:M.comp,out:M.out};return y.tech==="stencil"?(ae??=Zo(X())).render(y,h,he,be,Z,F,d,!!m.toTexture,P):(K??=Yo(X())).render(y,h,he,be,Z,F,d,!!m.toTexture,P),_.lastVariants=(y.tech??"xerox")+(P?" light":""),C&&(t.endQuery(le.TIME_ELAPSED_EXT),oe=C),t.flush(),_.lastMs=performance.now()-T,_}const N=F/g.printW,U=_e(J(g.paper)),V=Math.min(rt,g.inks.length),G=g.inks.concat(Array(rt).fill("#000000")).slice(0,rt),H=g.opac.concat(Array(rt).fill(.15)).slice(0,rt),se=[];for(let h=0;h<rt;h++)se.push(..._e(J(Wt(G[h]))));const ve=G.map(h=>ee(J(Wt(h)))[0]<.42?0:1),ce=JSON.stringify([G,H,V,g.paper,g.inkCost,g.pair]);ce!==me&&(D("LUT",x.lut,te,h=>{h.fv("uInk",se,3),h.i("uN",V),h.f("uPaper",...U),h.f("uMu",g.inkCost*.25)}),me=ce),D("PREP",x.prep,M.prep,h=>{h.t("uSrc",he),h.f("uSrcRes",be,Z),h.f("uSmoothPx",g.smooth*be/g.printW),h.f("uSrcPaper",...g.srcPaper),h.f("uPaper",...U)});const ie=dt(g.seed*7919+13),Te=[],pe=[];for(let h=0;h<rt;h++){const ke=(ie()*2-1)*g.rot*Math.PI/180,Le=1+(ie()*2-1)*g.scl/1e3,vt=Math.cos(ke)*Le,at=Math.sin(ke)*Le;Te.push(vt,at,-at,vt);const ne=ie()*Math.PI*2,nt=g.misreg*Math.sqrt(ie());pe.push(Math.cos(ne)*nt,Math.sin(ne)*nt)}D("SEP0",x.sep0,M.tmp,h=>{h.t("uPrep",M.prep.t[0]),h.t("uSetA",te.t[0]),h.t("uSetB",te.t[1]),h.i("uN",V),h.f("uMinDot",g.minDot)});const we=Math.max(.2,g.misreg*.9+.12),Ue=Math.max(.3,we*N/4);D("BLUR fill ¼ H",x.blur,M.qtmp,h=>{h.t("uTexA",M.tmp.t[0]),h.t("uTexB",M.tmp.t[1]),h.f("uDir",1,0),h.f("uSig",Ue)}),D("BLUR fill ¼ V",x.blur,M.sol,h=>{h.t("uTexA",M.qtmp.t[0]),h.t("uTexB",M.qtmp.t[1]),h.f("uDir",0,1),h.f("uSig",Ue)}),D("FILL",x.fill,M.loc,h=>{h.t("uRawA",M.tmp.t[0]),h.t("uRawB",M.tmp.t[1]),h.t("uWA",M.sol.t[0]),h.t("uWB",M.sol.t[1]),h.i("uN",V),h.f("uFill",g.fill)}),D("WARP",x.sep,M.sep,h=>{h.f("uPxMm",N),h.t("uSA",M.loc.t[0]),h.t("uSB",M.loc.t[1]),h.i("uN",V),h.f("uCtr",g.printW/2,d/N/2),h.m2("uM",Te),h.fv("uT",pe,2)});const Ge=(h,ke,Le,vt,at)=>{D(`BLUR ${h} H`,x.blur,Le,ne=>{ne.t("uTexA",ke.t[0]),ne.t("uTexB",ke.t[1]),ne.f("uDir",1,0),ne.f("uSig",at)}),D(`BLUR ${h} V`,x.blur,vt,ne=>{ne.t("uTexA",Le.t[0]),ne.t("uTexB",Le.t[1]),ne.f("uDir",0,1),ne.f("uSig",at)})};Ge("loc",M.sep,M.tmp,M.loc,.22*N),Ge("sol ¼",M.sep,M.qtmp,M.sol,1.5*N/4);const ze=R(m);return D("SCREEN",ze.screen,M.scr,h=>{q(h),h.f("uPxMm",N),h.f("uSeed",g.seed),h.t("uSepA",M.sep.t[0]),h.t("uSepB",M.sep.t[1]),h.t("uSolA",M.sol.t[0]),h.t("uSolB",M.sol.t[1]),h.t("uLocA",M.loc.t[0]),h.t("uLocB",M.loc.t[1]),h.t("uGreen",O),h.i("uN",V),h.i("uMode",+g.screen),h.f("uGrain",g.grain),h.f("uLoad",g.inkLoad),h.f("uLpi",g.lpi),h.f("uMottle",g.mottle),h.f("uStarve",g.starve),h.f("uTexAmp",g.texAmp),h.f("uStreak",g.streak),h.f("uSolidLv",g.solidLv),h.fv("uExSel",ve,1),h.f("uTrap",g.trap)}),D("SPREAD",ze.spread,M.cov,h=>{q(h),h.f("uPxMm",N),h.f("uSeed",g.seed),h.t("uScrA",M.scr.t[0]),h.t("uScrB",M.scr.t[1]),h.t("uSepA",M.sep.t[0]),h.t("uSepB",M.sep.t[1]),h.t("uLocA",M.loc.t[0]),h.t("uLocB",M.loc.t[1]),h.i("uN",V),h.f("uBleedPx",g.bleed*N),h.f("uGain",g.gain),h.f("uEdge",g.edge),h.f("uSolidLv",g.solidLv),h.fv("uExSel",ve,1)}),D("COMPOSE",x.compose,M.comp,h=>{q(h),h.f("uPxMm",N),h.f("uSeed",g.seed),h.t("uCovA",M.cov.t[0]),h.t("uCovB",M.cov.t[1]),h.t("uSolA",M.sol.t[0]),h.t("uSolB",M.sol.t[1]),h.f("uStarve",g.starve),h.t("uFib",re),h.t("uInc",w),h.i("uN",V),h.fv("uInk",se,3),h.fv("uOp",H,1),h.f("uPaper",...U),h.f("uPaperTex",g.paperTex),h.f("uFibers",g.fibers),h.f("uIncl",g.incl),h.f("uVoids",g.voids),h.f("uMottle",g.mottle),h.f("uTexAmp",g.texAmp),h.fv("uExSel",ve,1)}),D("SCAN",ze.scan,m.toTexture?M.out:null,h=>{h.f("uSeed",g.seed),h.t("uComp",M.comp.t[0]),h.f("uBlurPx",g.scanBlur),h.f("uNoise",g.scanNoise),h.i("uNorm",+g.normWhite),h.f("uPaper",...U)}),C&&(t.endQuery(le.TIME_ELAPSED_EXT),oe=C),t.flush(),_.lastMs=performance.now()-T,_}};return _}const La=new URLSearchParams(window.location.search),ft=La.get("srdebug")==="1",Se=ft?La:new URLSearchParams,vr=["srres","srpipe","srhold","srpreview","srprevmask"],W={preserveDrawingBuffer:Se.get("srpdb")!=="0",resScale:Math.min(1,Math.max(.25,Number(Se.get("srres"))||1)),mip:Se.get("srmip")!=="0",bypass:Se.get("srbypass")==="1",darkPaperFromBase:Se.get("srdarkpaper")==="bg",simUpload:Se.get("srsim")==="1",offscreenBack:Se.get("sroff")==="1",bitmapUpload:Se.get("srbitmap")==="1",pipe:Se.get("srpipe")==="2"?2:Se.get("srpipe")==="1"?1:0,hold:Se.get("srhold")==="1",lossless:Se.get("srlossless")!=="0",preview:Se.get("srpreview")==="1"?15:Math.max(0,Math.min(15,Number(Se.get("srprevmask"))||0)),auto:!vr.some(e=>Se.has(e)),forceLevel:Se.get("srlevel")==="preview"?"preview":Se.get("srlevel")==="full"?"full":null},Ta={preserveDrawingBuffer:!0,resScale:1,mip:!0,bypass:!1,darkPaperFromBase:!1,simUpload:!1,offscreenBack:!1,bitmapUpload:!1,pipe:0,hold:!1,lossless:!0,preview:0,auto:!0,forceLevel:null},Q={lastCallAt:0,isDark:!1,canvasW:0,canvasH:0,preset:"",speed:0,offscreenFallback:!1,bitmapLagFrames:0,pipeSyncFrames:0,pipeFrames:0,heldFrames:0,animRefines:0,lastPath:"",level:""},ht={engineInfo:()=>null,profiler:()=>null,recreateEngine:()=>{}},oo=e=>{const o=e.preserveDrawingBuffer!==void 0&&e.preserveDrawingBuffer!==W.preserveDrawingBuffer,a=e.offscreenBack!==void 0&&e.offscreenBack!==W.offscreenBack;Object.assign(W,e),(o||a)&&ht.recreateEngine()},ra=5,sa=30,gr=12,xr=300,br=125,xo=new Map;let Xe=null,Gt="";const Ra=(e,o)=>`${e}×${o}`;function yr(e,o){if(W.forceLevel)return po(W.forceLevel==="preview"),W.forceLevel;const a=xo.get(Ra(e,o));return a?(po(a==="preview"),a):"detect"}function ia(e,o,a,t){const n=Ra(e,o);if((!Xe||Xe.size!==n)&&(Xe={size:n,seen:0,samples:[]}),++Xe.seen>ra+3*sa&&!Xe.samples.length){xo.set(n,"full"),Xe=null,Gt=`${n}: sin medida (${t}) → full`;return}if(Xe.seen<=ra||a===null||(Xe.samples.push(a),Xe.samples.length<sa))return;const r=[...Xe.samples].sort((l,p)=>l-p),u=r[r.length>>1],i=u>gr?"preview":"full";xo.set(n,i),Xe=null,Gt=`${n}: coste p50 ${u.toFixed(1)} ms (${t}) → ${i}`,po(i==="preview"),ft&&console.info(`[SuperRiso] quality level ${Gt}`)}const kr=()=>Gt;let Bt=null,ao=null,la=0,Co="";function Mr(e,o,a){return!!e&&!!Bt&&o===ao&&e.length===Bt.length&&e.every((n,r)=>n===Bt[r])||(la=a,Co=o!==ao?"scene":(e??[]).map((n,r)=>n===Bt?.[r]?"":r).filter(n=>n!=="").join(",")),Bt=e??null,ao=o,a-la}let ca=null,ua=0;function wr(e,o,a){return a&&o!==ca&&(ca=o,ua++),`${(e??[]).join(",")}|${a?ua:0}`}const Sr=.06,Pr=e=>{if(e.type==="text")return Math.pow(e.fontSize??40,2)*Math.max(1,e.text?.length??1)*.5;let o=1/0,a=1/0,t=-1/0,n=-1/0;for(const r of e.points)r.x<o&&(o=r.x),r.x>t&&(t=r.x),r.y<a&&(a=r.y),r.y>n&&(n=r.y);return Number.isFinite(o)?(t-o)*(n-a)+1:1},Ar=(e,o)=>{const a=Math.min(e[0],o[0]);return Nt(e,o)<.12+.055*Math.max(0,Math.min(1,(.4-a)/.2))};function Er(e,o,a,t,n,r){const u=new Map,i=new Set(o.map(s=>s*-Ya));for(const s of e){if(s.isEraser||!s.color||s.points.length===0||i.has(s.zIndex))continue;const f=s.color.toLowerCase();u.set(f,(u.get(f)??0)+Pr(s))}const l=ee(a),p=[];for(const[s,f]of u){if(!/^#[0-9a-f]{6}$/.test(s))continue;const x=ee(J(s));Nt(x,l)>=Sr&&p.push({hex:s,L:x,w:f})}if(t&&p.push({hex:t,L:ee(J(t)),w:1/0}),r){const s=[];for(const f of p.sort((x,E)=>E.w-x.w)){const x=s.find(E=>Ar(E.L,f.L));x?x.w+=f.w:s.push(f)}p.splice(0,p.length,...s)}for(;p.length>n;){let s=0,f=1,x=1/0;for(let B=0;B<p.length;B++)for(let z=B+1;z<p.length;z++){const j=Nt(p[B].L,p[z].L);j<x&&(x=j,s=B,f=z)}const[E,R]=p[s].w>=p[f].w?[s,f]:[f,s];p[E].w+=p[R].w,p.splice(R,1)}return p.sort((s,f)=>f.w-s.w)}function Lr(e,o,a,t,n,r,u){let i;if(a==="cmyk")i=kn.slice();else{const l=Er(e,o,n,r,Math.min(rt,t),u&&a==="own");if(a==="own")i=l.map(p=>["",p.hex]);else{const p=yn.filter(f=>f[0]!=="White"),s=new Set;i=[];for(const f of l){const x=Sn(p,J(f.hex),s);x&&(s.add(x[0]),i.push(x))}}}return i.length||(i=[["Black","#000000"]]),i.sort((l,p)=>ee(J(Wt(p[1])))[0]-ee(J(Wt(l[1])))[0]),{inks:i.map(l=>l[1]),names:i.map(l=>l[0]),opac:i.map(l=>wn(l[0],l[1])),srcPaper:n}}let kt=null;function Ba(e,o,a,t,n,r=!1){const u=`${a.inkSet}|${a.maxInks}|${t.join(",")}|${n}|${+r}`;if(kt&&kt.shapes===e&&kt.hidden===o&&kt.key===u)return kt.inks;const i=Lr(e,o,a.inkSet,a.maxInks,t,n,r);return kt={shapes:e,hidden:o,key:u,inks:i},i}const Tr=(e,o)=>{const a=(e[0]-o[0])*.6,t=e[1]-o[1],n=e[2]-o[2];return a*a+t*t+n*n};function Da(e,o,a,t,n){const r=ee(t);return Ba(o,a,{...e,inkSet:"own",maxInks:8},t,n).inks.filter(u=>{const i=ee(J(u));return i[0]>.36&&Math.hypot(i[0]-r[0],i[1]-r[1],i[2]-r[2])>.08}).sort((u,i)=>{const l=ee(J(u)),p=ee(J(i));return Math.hypot(p[1],p[2])-Math.hypot(l[1],l[2])}).slice(0,6)}function Rr(e,o){const a=o.map(u=>ee(J(u))),t=[];for(const u of Object.keys(e)){const i=ee(J(u));a.forEach((l,p)=>{const s=Tr(i,l);s<.012&&t.push([s,u,p])})}t.sort((u,i)=>u[0]-i[0]);const n=o.map(()=>null),r=new Set;for(const[,u,i]of t)n[i]!==null||r.has(u)||(n[i]=u,r.add(u));return n}function Br(e,o,a,t,n){const r=e.xerox,u=Da(e,o,a,t,n),i=r.what==="auto"?u.length?"color":"fill":r.what;let l,p=null;if(i==="fill")l=(r.box.length?r.box:Qa(r).slice(0,3)).slice(0,6).map((s,f)=>({hex:s,id:Jt(s),box:f}));else{const s=u.slice(0,Math.max(1,Math.min(r.n,u.length))),f=new Set,x=Rr(r.over,s);l=s.map((E,R)=>{const B=x[R];let z=B?r.over[B]:null;if(!z)if(r.pal==="own")z=E;else{const j=ee(J(E));let L=1e9;for(const I of Go(r)){if(f.has(I[1]))continue;const Y=Nt(j,ee(J(I[1])));Y<L&&(L=Y,z=I[1])}}return f.add(z),{hex:z,id:r.pal==="own"&&!B?void 0:Jt(z),zone:E,over:B??void 0}}),p=s.slice()}if(!l.length){const s=Go(r)[0][1];l=[{hex:s,id:Jt(s)}]}return{rows:l,paint:l.map(s=>s.hex),keys:p,what:i,zones:u.length}}let Mt=null;function Dr(e,o,a,t,n){const r=e.xerox,u=JSON.stringify([r.what,r.pal,r.n,r.over,r.box,r.gv,r.hand,t,n]);if(Mt&&Mt.shapes===o&&Mt.hidden===a&&Mt.key===u)return Mt.mk;const i=Br(e,o,a,t,n);return Mt={shapes:o,hidden:a,key:u,mk:i},i}const Fa=(e,o,a)=>{const t=a?1024:560,n=Math.min(1,t/Math.max(e,o));return[Math.max(8,Math.round(e*n)),Math.max(8,Math.round(o*n))]};function no(e,{keys:o,srcPaper:a,fill:t,nk:n,cover:r,seed:u}){const[i,l]=Fa(e.width,e.height,t),p=document.createElement("canvas");p.width=i,p.height=l;const s=p.getContext("2d",{willReadFrequently:!0});s.fillStyle="#fff",s.fillRect(0,0,i,l),s.drawImage(e,0,0,i,l);const f=s.getImageData(0,0,i,l).data,x=ee(a),E=new Int8Array(i*l).fill(-1),R=i*l;if(t){const b=new Uint8Array(R);for(let d=0;d<R;d++){const c=ee([f[d*4]/255,f[d*4+1]/255,f[d*4+2]/255]);b[d]=x[0]-c[0]>.14?1:0}const v=new Uint8Array(b);for(let d=0;d<l;d++)for(let c=0;c<i;c++){if(!b[d*i+c])continue;const k=d*i+c;c>0&&(v[k-1]=1),c<i-1&&(v[k+1]=1),d>0&&(v[k-i]=1),d<l-1&&(v[k+i]=1)}const P=new Int32Array(R).fill(-1),A=new Int32Array(R),T=dt((u|0)*977+13);let C=0;const F=Math.max(6,R*12e-5);for(let d=0;d<R;d++){if(v[d]||P[d]>=0)continue;let c=0;A[c++]=d,P[d]=C;const k=[];let M=!1;for(;c;){const G=A[--c];k.push(G);const H=G%i,se=G/i|0;(H===0||se===0||H===i-1||se===l-1)&&(M=!0),H>0&&!v[G-1]&&P[G-1]<0&&(P[G-1]=C,A[c++]=G-1),H<i-1&&!v[G+1]&&P[G+1]<0&&(P[G+1]=C,A[c++]=G+1),se>0&&!v[G-i]&&P[G-i]<0&&(P[G-i]=C,A[c++]=G-i),se<l-1&&!v[G+i]&&P[G+i]<0&&(P[G+i]=C,A[c++]=G+i)}C++;const N=T(),U=T();if(k.length<F||M&&k.length>R*.05||N>r)continue;const V=Math.min(n-1,Math.floor(U*n));for(const G of k)E[G]=V}for(let d=0;d<3;d++){const c=new Int8Array(E);for(let k=0;k<l;k++)for(let M=0;M<i;M++){const N=k*i+M;if(c[N]>=0||!v[N])continue;const U=M>0&&c[N-1]>=0?c[N-1]:M<i-1&&c[N+1]>=0?c[N+1]:k>0&&c[N-i]>=0?c[N-i]:k<l-1&&c[N+i]>=0?c[N+i]:-1;U>=0&&(E[N]=U)}}}else{const b=o.map(v=>ee(J(v)));for(let v=0;v<R;v++){const P=ee([f[v*4]/255,f[v*4+1]/255,f[v*4+2]/255]),A=Math.hypot(P[0]-x[0],P[1]-x[1],P[2]-x[2]),T=Math.hypot(P[1],P[2]);if(!(A>.08&&(P[0]>.32||T>.12)))continue;let C=-1,F=1e9;for(let d=0;d<b.length;d++){const c=(b[d][0]-P[0])*.6,k=b[d][1]-P[1],M=b[d][2]-P[2],N=c*c+k*k+M*M;N<F&&(F=N,C=d)}F<.045&&(E[v]=C)}}let B=null;if(t){B=document.createElement("canvas"),B.width=i,B.height=l;const b=B.getContext("2d"),v=b.createImageData(i,l);for(let P=0;P<R;P++)v.data[P*4]=(E[P]+1)*36,v.data[P*4+3]=255;b.putImageData(v,0,0)}const z=new Int32Array(R).fill(-1),j=s.createImageData(i,l),L=new Int32Array(R);for(let b=0;b<R;b++)j.data[b*4]=255,j.data[b*4+1]=128,j.data[b*4+2]=0,j.data[b*4+3]=255;let I=0;const Y=[];for(let b=0;b<R;b++){if(E[b]<0||z[b]>=0)continue;const v=E[b];let P=0;L[P++]=b,z[b]=I;const A=[];let T=0,C=0,F=0,d=0,c=0,k=0;for(;P;){const h=L[--P];A.push(h);const ke=h%i,Le=h/i|0;T++,C+=ke,F+=Le,d+=ke*ke,c+=Le*Le,k+=ke*Le,ke>0&&E[h-1]===v&&z[h-1]<0&&(z[h-1]=I,L[P++]=h-1),ke<i-1&&E[h+1]===v&&z[h+1]<0&&(z[h+1]=I,L[P++]=h+1),Le>0&&E[h-i]===v&&z[h-i]<0&&(z[h-i]=I,L[P++]=h-i),Le<l-1&&E[h+i]===v&&z[h+i]<0&&(z[h+i]=I,L[P++]=h+i)}if(I++,Y.push(T),T<6)continue;const M=C/T,N=F/T,U=d/T-M*M,V=c/T-N*N,G=k/T-M*N,H=.5*Math.atan2(2*G,U-V),se=U+V,ve=U*V-G*G,ce=Math.sqrt(Math.max(0,se*se/4-ve)),ie=se/2+ce,Te=Math.max(1e-6,se/2-ce),pe=Math.sqrt(Te/ie),we=Math.max(0,Math.min(1,(.62-pe)/.3)),Ue=Math.round(127.5+127.5*Math.cos(2*H)),Ge=Math.round(127.5+127.5*Math.sin(2*H)),ze=Math.round(255*we);for(const h of A)j.data[h*4]=Ue,j.data[h*4+1]=Ge,j.data[h*4+2]=ze}const S=i+1>>1,D=l+1>>1,O=S*D,$=Math.max(1,Math.min(6,t?n:o.length)),re=Math.max(6,Math.round(R*4e-4)),w=document.createElement("canvas");w.width=3*S,w.height=$*D;const q=w.getContext("2d"),K=q.createImageData(3*S,$*D),ae=K.data,X=255<<16|32768,te=new Int32Array(O),me=new Int16Array(O),he=new Int16Array(O),be=new Float32Array(O),Z=new Uint8Array(O),ge=new Uint8Array(O),Ae=8,ye=new Uint32Array(ae.buffer),Be=b=>(255<<24|(b&255)<<16|(b>>8&255)<<8|b>>16)>>>0,le=Be(X),oe=(255<<24|240)>>>0,Ee=new Array($).fill(S),_=new Array($).fill(-1),y=new Array($).fill(D),m=new Array($).fill(-1);for(let b=0,v=0;b<l;b++)for(let P=0;P<i;P++,v++){const A=E[v];if(A<0||A>=$)continue;const T=P>>1,C=b>>1;T<Ee[A]&&(Ee[A]=T),T>_[A]&&(_[A]=T),C<y[A]&&(y[A]=C),C>m[A]&&(m[A]=C)}const g=b=>j.data[b*4]<<16|j.data[b*4+1]<<8|j.data[b*4+2];for(let b=0;b<$;b++){for(let d=0;d<D;d++){const c=(b*D+d)*3*S;ye.fill(le,c,c+2*S),ye.fill(oe,c+2*S,c+3*S)}if(_[b]<0)continue;const v=Math.max(0,Ee[b]-Ae),P=Math.min(S-1,_[b]+Ae),A=Math.max(0,y[b]-Ae),T=Math.min(D-1,m[b]+Ae);let C=!1;for(let d=A;d<=T;d++)for(let c=v;c<=P;c++){const k=d*S+c;te[k]=-1,be[k]=1e9,Z[k]=0;for(let M=0;M<4&&te[k]<0;M++){const N=2*c+(M&1),U=2*d+(M>>1);if(N>=i||U>=l)continue;const V=U*i+N;E[V]===b&&Y[z[V]]>=re&&(te[k]=g(V),me[k]=c,he[k]=d,be[k]=0,C=!0)}}if(!C)continue;const F=(d,c,k,M)=>{if(te[M]<0)return;const N=c-me[M],U=k-he[M],V=N*N+U*U;V<be[d]&&(be[d]=V,te[d]=te[M],me[d]=me[M],he[d]=he[M])};for(let d=A;d<=T;d++)for(let c=v;c<=P;c++){const k=d*S+c;c>v&&(F(k,c,d,k-1),d>A&&F(k,c,d,k-S-1)),d>A&&(F(k,c,d,k-S),c<P&&F(k,c,d,k-S+1))}for(let d=T;d>=A;d--)for(let c=P;c>=v;c--){const k=d*S+c;c<P&&(F(k,c,d,k+1),d<T&&F(k,c,d,k+S+1)),d<T&&(F(k,c,d,k+S),c>v&&F(k,c,d,k+S-1))}for(let d=A;d<=T;d++)for(let c=v;c<=P;c++){const k=d*S+c;(c<P&&te[k+1]!==te[k]||d<T&&te[k+S]!==te[k])&&(Z[k]=1,c<P&&(Z[k+1]=1),d<T&&(Z[k+S]=1))}for(let d=A;d<=T;d++)for(let c=v;c<=P;c++){let k=0;for(let M=-3;M<=3&&!k;M++){const N=c+M;N>=v&&N<=P&&(k=Z[d*S+N])}ge[d*S+c]=k}for(let d=A;d<=T;d++)for(let c=v;c<=P;c++){let k=0;for(let M=-3;M<=3&&!k;M++){const N=d+M;N>=A&&N<=T&&(k=ge[N*S+c])}Z[d*S+c]=k}for(let d=A;d<=T;d++)for(let c=v;c<=P;c++){const k=d*S+c,M=te[k]>=0?te[k]:X;let N=M,U=4;if(Z[k]&&te[k]>=0){let G=1e9;for(let H=-3;H<=3;H++)for(let se=-3;se<=3;se++){const ve=c+se,ce=d+H;if(ve<v||ce<A||ve>P||ce>T)continue;const ie=ce*S+ve;if(te[ie]===M||te[ie]<0)continue;const Te=me[k]-c,pe=he[k]-d,we=me[ie]-c,Ue=he[ie]-d,Ge=Math.hypot(me[ie]-me[k],he[ie]-he[k]);if(Ge<.001)continue;const ze=(we*we+Ue*Ue-Te*Te-pe*pe)/(2*Ge);ze<G&&(G=ze,N=te[ie])}N!==M&&(U=Math.min(4,Math.max(0,G)))}const V=c+(b*D+d)*3*S;ye[V]=Be(M),ye[V+S]=Be(N),ye[V+2*S]=(255<<24|Math.round(U*60))>>>0}}return q.putImageData(K,0,0),w.__srOriRows=$,{ori:w,ids:B}}const Ca=300;let Ie=null,bo=0,ro=!1;const wt=document.createElement("canvas"),Fr=e=>{typeof requestIdleCallback=="function"?requestIdleCallback(e,{timeout:Ca}):setTimeout(e,0)},Cr=(e,o)=>!!e.motion&&!!o.motion&&e.scene===o.scene&&e.motion.length===o.motion.length&&e.motion.every((a,t)=>a===o.motion[t]),_r=()=>bo;function Nr(e,o,a,t,n,r,u){const i=o.what==="fill",l={keys:i?[]:o.keys??o.paint,srcPaper:t,fill:i,nk:o.paint.length,cover:a.fillCover,seed:a.fillSeed};if(!n)return no(e,l);const p=JSON.stringify([i,l.keys,l.nk,i?l.cover:0,i?l.seed:0,t]),s=performance.now(),f={motion:r&&[...r],scene:u};if(!Ie||Ie.key!==p)return Ie={key:p,maps:no(e,l),at:s,sig:f},bo++,Ie.maps;if(!ro&&s-Ie.at>=Ca&&!Cr(f,Ie.sig)){const[x,E]=Fa(e.width,e.height,i);(wt.width!==x||wt.height!==E)&&(wt.width=x,wt.height=E),wt.getContext("2d").drawImage(e,0,0,x,E),ro=!0,Ie.at=s,Ie.sig=f,Fr(()=>{ro=!1,!(!Ie||Ie.key!==p)&&(Ie.maps=no(wt,l),bo++)})}return Ie.maps}const yo=300,qr=200,jr=e=>ee(J(e))[0]<.3?.995:.97;function fa(e,o){const a=ee(J(e));let t=Xo(o)[0][1],n=1e9;for(const[,r]of Xo(o)){const u=ee(J(r)),i=Math.hypot(a[0]-u[0],2*(a[1]-u[1]),2*(a[2]-u[2]));i<n&&(n=i,t=r)}return t}const zr=e=>ee(e)[0]>.8?e:[1,1,1];function Ir(e,o,a){const t=(e.dark-.5)*.5,n=l=>Math.max(.03,Math.min(.95,l));let r=[],u=null;if(e.mode==="tone"){const l=e.n;r=a(l).map((s,f)=>({kind:0,thr:n(s-t),hex:Za[l][f]})),e.accent&&o.length&&(u=o[0],r.push({kind:3,hex:e.colors==="own"?o[0]:fa(o[0],e.sg)}))}else r=o.slice(0,e.n).sort((p,s)=>ee(J(s))[0]-ee(J(p))[0]).map(p=>({kind:1,key:p,hex:e.colors==="own"?p:fa(p,e.sg)})),r.push({kind:2,thr:n(Math.max(.5,a(2)[1])-t),hex:"#161616"});return e.manual.length===r.length&&r.forEach((l,p)=>{l.hex=e.manual[p]}),r.forEach(l=>{l.op=jr(l.hex)}),r.map((l,p)=>p).filter(l=>r[l].kind!==3).slice(-3).forEach((l,p)=>{r[l].ch=p}),{layers:r,accKey:u}}const so=new Map;let gt=null,Ot=null,ma=0;const ko=e=>e?[...e]:null;function Or(e,o){const a=ko(e);return(!a||!Ot||a.length!==Ot.length||a.some((t,n)=>t!==Ot[n]))&&(Ot=a,ma=o),!!a&&o-ma>=qr}let Pe=null,$t=null,io=!1,Mo=0;const St=document.createElement("canvas"),$r=e=>{typeof requestIdleCallback=="function"?requestIdleCallback(e,{timeout:yo}):setTimeout(e,0)},Ur=()=>Mo;function Gr(e,o,a,t){const n=zr(e.srcPaper),r=performance.now(),u=e.isLive?Or(e.motion,r):!0,i=Da(e.settings,e.shapes,e.hidden,e.srcPaper,e.darkBase);if(e.isLive&&u){const B=ko(e.motion);(!gt||gt.scene!==e.scene||!B||!gt.cam||B.some((j,L)=>j!==gt.cam[L]))&&(!gt||r-gt.at>=yo)&&(so.clear(),gt={scene:e.scene,cam:B,at:r})}const l=B=>{const z=`${B}|${n.join(",")}|${e.bg.join(",")}`;let j=so.get(z);return j||(j=sr(o,n,B,e.bg),so.set(z,j)),j},{layers:p,accKey:s}=Ir(e.s,i,l),f={layers:p,accKey:s,cut:a.cut,bridges:!!a.bridges,bridgeMm:a.bridgeMm,drips:a.drips,dripLen:a.dripLen,dripW:a.dripW,splat:a.splat,splatSize:a.splatSize,cloud:a.cloud,cloudMm:a.cloudMm,seed:t,printW:a.printW,srcPaper:n};if(!e.isLive)return{layers:p,accKey:s,maps:Qo(o,f),srcPaper:n};const x=JSON.stringify([p.map(B=>[B.kind,B.thr,B.key,B.ch]),s,f.cut,f.bridges,f.drips,f.splat,f.cloud,t,f.printW,n]),E=ko(e.motion),R=!Pe||Pe.key!==x||Pe.scene!==e.scene||!E||!Pe.cam||E.some((B,z)=>B!==Pe.cam[z]);if(R&&(u||!Pe||Pe.key!==x)&&!io&&(!Pe||r-Pe.at>=yo)){const B=Math.min(1,1024/Math.max(o.width,o.height)),z=Math.max(8,Math.round(o.width*B)),j=Math.max(8,Math.round(o.height*B));(St.width!==z||St.height!==j)&&(St.width=z,St.height=j),St.getContext("2d").drawImage(o,0,0,z,j),io=!0;const L=e.scene;Pe&&(Pe.at=r),$r(()=>{io=!1,Pe={key:x,maps:Qo(St,f),at:performance.now(),cam:E,scene:L},Mo++})}return Pe?u&&!R?{layers:p,accKey:s,maps:Pe.maps,srcPaper:n}:((!$t||$t.src!==Pe.maps)&&($t={src:Pe.maps,maps:{drip:null,bridge:null,cloud:Pe.maps.cloud}},Mo++),{layers:p,accKey:s,maps:$t.maps,srcPaper:n}):{layers:p,accKey:s,maps:null,srcPaper:n}}const Xr=2400,Wr=240,qt={interval:[],total:[],flat:[],upload:[],mip:[],render:[],back:[],gpu:[],bitmapWait:[]};function Ze(e,o){const a=qt[e];a.push(o),a.length>Xr&&a.shift()}function qe(e,o,a){const t=qt[e].slice(-a);if(t.length===0)return null;const n=[...t].sort((r,u)=>r-u);return n[Math.min(n.length-1,Math.floor(o*n.length))]}function _o(e=Wr){const o=qt.interval.slice(-e),a=o.length?o.reduce((t,n)=>t+n,0)/o.length:null;return{samples:o.length,fps:a?1e3/a:null,frameP50:qe("interval",.5,e),frameP95:qe("interval",.95,e),totalP50:qe("total",.5,e),totalP95:qe("total",.95,e),flatP50:qe("flat",.5,e),uploadP50:qe("upload",.5,e),uploadP95:qe("upload",.95,e),mipP50:qe("mip",.5,e),renderP50:qe("render",.5,e),backP50:qe("back",.5,e),bitmapWaitP50:qe("bitmapWait",.5,e),gpuP50:qe("gpu",.5,e),gpuP95:qe("gpu",.95,e)}}function _a(){for(const e of Object.keys(qt))qt[e].length=0}let Pt=null,Dt=null,lt=null,ct=null,et=null,Na="",wo="";function qa(e){Na=e}function lo(e){wo=e,lt&&(lt.textContent=e,lt.style.display=e?"block":"none")}function pa(e){et&&(et.disabled=e,et.style.opacity=e?".5":"1")}const Oe=(e,o=1)=>e===null?"–":e.toFixed(o),So=e=>{Object.assign(e.style,{minHeight:"44px",minWidth:"88px",padding:"0 14px",border:"1px solid rgba(255,255,255,.5)",borderRadius:"8px",background:"rgba(80,80,80,.9)",color:"#fff",font:"600 13px system-ui, sans-serif",cursor:"pointer",touchAction:"manipulation"})};function Kr(e){if(!ct)return;ct.textContent="";const o=document.createElement("textarea");o.value=e,o.readOnly=!0,o.rows=22,o.wrap="off",Object.assign(o.style,{width:"min(560px, 90vw)",font:"10px/1.3 ui-monospace, Menlo, Consolas, monospace",background:"rgba(0,0,0,.8)",color:"#fff",border:"1px solid #888",borderRadius:"6px",padding:"6px"});const a=document.createElement("div");a.style.display="flex",a.style.gap="8px",a.style.marginTop="6px";const t=document.createElement("div");t.style.cssText="font:11px system-ui;color:#ccc;align-self:center";const n=document.createElement("button");n.textContent="Copiar",So(n),n.onclick=async()=>{try{await Promise.race([navigator.clipboard.writeText(e),new Promise((u,i)=>setTimeout(()=>i(new Error("timeout")),1500))]),t.textContent="Copiado ✓"}catch{o.focus(),o.select(),t.textContent="No se pudo copiar: texto seleccionado, copia a mano"}};const r=document.createElement("button");r.textContent="Cerrar",So(r),r.onclick=()=>{ct&&(ct.textContent="")},a.append(n,r,t),ct.append(o,a)}function Vr(e){Pt||typeof document>"u"||(Pt=document.createElement("div"),Pt.setAttribute("data-superriso-overlay",""),Object.assign(Pt.style,{position:"fixed",left:"8px",bottom:"8px",zIndex:"9999",pointerEvents:"none",display:"flex",flexDirection:"column",gap:"6px",alignItems:"flex-start"}),ct=document.createElement("div"),ct.style.pointerEvents="auto",lt=document.createElement("div"),Object.assign(lt.style,{display:"none",font:"600 12px system-ui, sans-serif",color:"#fff",background:"rgba(160,0,200,.85)",padding:"4px 8px",borderRadius:"4px"}),et=document.createElement("button"),et.textContent="Medir",So(et),et.style.pointerEvents="auto",et.onclick=e,Dt=document.createElement("div"),Object.assign(Dt.style,{font:"10px/1.35 ui-monospace, Menlo, Consolas, monospace",color:"#fff",background:"rgba(0,0,0,0.55)",padding:"4px 6px",borderRadius:"4px",whiteSpace:"pre"}),Pt.append(ct,lt,et,Dt),document.body.appendChild(Pt),setInterval(()=>{if(!Dt)return;const o=_o();Dt.textContent=`${Na}
fps ${Oe(o.fps)} · frame p50 ${Oe(o.frameP50)} p95 ${Oe(o.frameP95)} ms
SR p50 ${Oe(o.totalP50)} p95 ${Oe(o.totalP95)} ms (aplanado ${Oe(o.flatP50)} · subida ${Oe(o.uploadP50)} · mip ${Oe(o.mipP50)} · motor ${Oe(o.renderP50)} · vuelta ${Oe(o.backP50)})
GPU motor p50 ${Oe(o.gpuP50)} p95 ${Oe(o.gpuP95)} ms`,wo&&lt&&(lt.textContent=wo)},500))}const zt=(()=>{try{if(typeof OffscreenCanvas>"u")return!1;const o=new OffscreenCanvas(1,1).getContext("webgl2");return o?(o.getExtension("WEBGL_lose_context")?.loseContext(),!0):!1}catch{return!1}})();function ja(e){return e&&zt?new OffscreenCanvas(1,1):document.createElement("canvas")}const No=e=>typeof OffscreenCanvas<"u"&&e instanceof OffscreenCanvas,qo=()=>{const e=document.createElement("canvas");return{canvas:e,ctx:e.getContext("2d")}},Ve=qo(),Po=qo();function At(e,o,a,t,n,r){const{canvas:u,ctx:i}=e;return(u.width!==a||u.height!==t)&&(u.width=a,u.height=t),i.setTransform(1,0,0,1,0,0),i.globalAlpha=1,i.globalCompositeOperation="source-over",i.fillStyle=n,i.fillRect(0,0,a,t),i.globalCompositeOperation=r?"source-over":"multiply",i.imageSmoothingEnabled=!0,i.imageSmoothingQuality="medium",i.drawImage(o,0,0,a,t),i.globalCompositeOperation="source-over",u}let Fe=null,co=!1,da=0;function Hr(e,o,a){da++;const t=da;let n=null;if(Fe&&Fe.bmp.width===o&&Fe.bmp.height===a?n={bmp:Fe.bmp,lag:t-Fe.frame}:Fe&&Fe.bmp.close(),Fe=null,!co){co=!0;const r=performance.now();createImageBitmap(e).then(u=>{Ze("bitmapWait",performance.now()-r),Fe&&Fe.bmp.close(),Fe={bmp:u,frame:t}}).catch(()=>{}).finally(()=>{co=!1})}return n}function Yr(){Fe&&Fe.bmp.close(),Fe=null}function bt(e,o,a,t,n,r,u){e.save();try{e.setTransform(1,0,0,1,0,0),e.globalAlpha=1,e.globalCompositeOperation="copy",e.imageSmoothingEnabled=!u,a>n&&(e.imageSmoothingQuality="high"),e.drawImage(o,0,0,a,t,0,0,n,r)}finally{e.restore()}}function Kt(e,o,a,t,n,r,u){const i=No(o)?o.transferToImageBitmap():null;try{bt(e,i??o,a,t,n,r,u)}finally{i?.close()}}const st=qo();let jo=!1;function zo(e,o,a){const t=No(e)?e.transferToImageBitmap():null;try{return(st.canvas.width!==o||st.canvas.height!==a)&&(st.canvas.width=o,st.canvas.height=a),st.ctx.globalCompositeOperation="copy",st.ctx.drawImage(t??e,0,0),jo=!0,st.canvas}finally{t?.close()}}const Xt=()=>jo?st.canvas:null,Ao=()=>{jo=!1},yt=()=>({res:1,sim:!1,preview:0,lossless:W.lossless,pipe:0,hold:!1,holdFps:12});function za(e,o,a){if(!W.auto)return{m:{res:W.resScale,sim:W.simUpload,preview:W.preview,lossless:W.lossless,pipe:W.pipe,hold:W.hold,holdFps:12},level:"manual"};const t=yr(e,o);return t!=="preview"?{m:yt(),level:t}:a.fullQuality?{m:{...yt(),hold:!0,holdFps:a.reprintFps||12},level:"preview·full"}:{m:{res:.5,sim:W.simUpload,preview:lr|go,lossless:!0,pipe:1,hold:!0,holdFps:12},level:t}}const Qr=e=>[`res ${e.res}`,e.sim?"sim-upload":"",e.pipe?`PIPE${e.pipe}`:"",e.hold?`HOLD ${e.holdFps}`:"",e.lossless?"LOSSLESS":"",e.preview?`PREVIEW ${e.preview}`:""].filter(Boolean).join(" · "),Ia=()=>[`pdb ${W.preserveDrawingBuffer?"on":"off"}`,`mip ${W.mip?"on":"off"}`,W.bitmapUpload?"bitmap":"",W.offscreenBack?zt?"offscreen":"offscreen→DOM":"",W.bypass?"BYPASS":""].filter(Boolean).join(" · "),Tt={inks:null,params:null},Oa=typeof navigator<"u"&&(/iPad|iPhone|Android/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1||(navigator.deviceMemory??8)<=4),Zr=Oa?2048:4096,Jr=2,es=Oa?1:1.5,ts=(e,o=1,a=!0)=>Math.max(1,Math.min(Zr,e/o*(a?Math.max(es,typeof window<"u"&&window.devicePixelRatio||1):Jr))/e);function Vt(e,o,a,t){const{settings:n,isDarkMode:r,isPixelArt:u}=a,i=n.technique==="xerox",l=n.technique==="stencil",p=i?ts(e,a.renderScale,a.isLive):1,s=i?Yn(n.xerox,e*t.res*p,n.resolution):l?tr(n.stencil,e*t.res,n.resolution):En(n,e*t.res),f=Math.round(240*s.pxmm);i&&(s.tex=(a.renderScale??1)*f/e);const x=Math.round(f*o/e),E=t.sim?Math.min(e,f):e,R=t.sim?Math.min(o,x):o,B=tn(r,u),z=r&&!W.darkPaperFromBase,j=z?[1,1,1]:J(B),L=i?Dr(n,a.shapes,a.hiddenLayers,j,z?B:null):null;L&&a.isLive&&Ja({rows:L.rows,what:L.what,zones:L.zones});const I=L?{inks:L.paint,names:L.rows.map($=>$.id??""),opac:[],srcPaper:j}:l?{inks:[],names:[],opac:[],srcPaper:j}:Ba(a.shapes,a.hiddenLayers,n,j,z?B:null,!0);a.isLive&&(Tt.inks=I);const Y=[e,o,+r,+u,t.res,+t.sim,t.preview,+t.lossless,t.pipe,+W.mip,+W.offscreenBack,+W.preserveDrawingBuffer,+W.darkPaperFromBase,n.technique,p,...L?[n.resolution,JSON.stringify(n.xerox),(L.keys??[]).join(",")]:l?[n.resolution,JSON.stringify(n.stencil)]:[n.paper,n.screen,n.screenSize,n.imperfection,n.resolution],I.inks.join(",")].join("|"),S=`${Y}|${L?_r():l?Ur():0}`,D=L?{x:n.xerox,mk:L,isLive:a.isLive,motion:a.motion&&[...a.motion,...a.anim??[]],scene:a.scene}:void 0,O=l?{s:n.stencil,settings:n,shapes:a.shapes,hidden:a.hiddenLayers,srcPaper:j,darkBase:z?B:null,bg:J(B),isLive:a.isLive,motion:a.motion,scene:a.scene}:void 0;return{style:s,fw:E,fh:R,base:B,srcPaper:j,inks:I,key:S,hk:Y,xerox:D,stencil:O}}function Et(e){const o=e.stencil;if(o){const n=Gr(o,(o.isLive?Ve:Po).canvas,e.style,1);return o.isLive&&en(n.layers.map(r=>({hex:r.hex,kind:r.kind}))),Tt.params={...e.style,layers:n.layers,accKey:n.accKey,maps:n.maps,srcPaper:n.srcPaper}}const a=e.xerox;if(!a)return Tt.params={...e.style,inks:e.inks.inks,names:e.inks.names,opac:e.inks.opac,srcPaper:e.srcPaper};const t=a.x.hand==="none"?null:Nr((a.isLive?Ve:Po).canvas,a.mk,a.x,e.srcPaper,a.isLive,a.motion,a.scene);return Tt.params={...e.style,markers:a.mk.paint,keys:a.mk.keys,regionMap:t?.ids??null,orientMap:t?.ori??null,srcPaper:e.srcPaper}}const Qt=e=>e%9999+1,Rt=e=>Math.floor(performance.now()*e/1e3);function Ht(e){const o=e.settings.reprintFps;if(!o)return 0;const a=e.exportFrame;return a?Math.floor(a.index*o/a.fps):Rt(o)}const $e=(e,o=!1)=>({lossless:e.lossless,preview:e.preview,toTexture:o});let mt=null;const jt=new Set;function Io(e){return mt&&mt.gl.isContextLost()&&(mt=null,jt.clear()),mt??=Ea(document.createElement("canvas"),e,{preserveDrawingBuffer:!0})}function os(e,o){if(!(jt.has(e)&&mt&&!mt.gl.isContextLost())){jt.add(e);try{Io(o).ready(e,$e(yt()))}catch(a){console.warn("[SuperRiso] export engine prewarm failed",a)}}}function as(e,o){try{return jt.add(e),Io(o).ready(e,$e(yt()))}catch{return!0}}function ns(e,o,a,t,n){const r=performance.now(),u=To();if(u)return Ct(u.kind,"export frame after a failure",void 0,!0),!1;if(!n)return Ct("load","export before the textures arrived",void 0,!0),!1;const i=t.exportFrame,l=!i||i.index>=i.count-1;let p=null;try{p=Io(n);const s=yt(),f=Vt(o,a,t,s),x=At(Po,e.canvas,f.fw,f.fh,f.base,t.isDarkMode);return p.setSource(x,!0),p.render({...Et(f),seed:Qt(Ht(t))},$e(s)),p.gl.isContextLost()?(Ct("context","the export engine lost its context",void 0,!0),!1):(Kt(e,p.canvas,p.width,p.height,o,a,!!f.style.crisp),ft&&console.info(`[SuperRiso] export frame ${i?`${i.index+1}/${i.count}`:"single"} ${o}×${a} → sim ${p.width}×${p.height}: ${(performance.now()-r).toFixed(1)} ms · ${p.lastVariants}`),!0)}catch(s){const f=!!p?.gl.isContextLost();return mt?.destroy(),mt=null,jt.clear(),p=null,Ct(ba(s,f),"exception in an export frame",s,!0),!1}finally{l&&p&&!p.gl.isContextLost()&&p.trim()}}const Eo=2e3,$a=8e3,Lo=60,ha=8,xt={...Ta,simUpload:!0,auto:!1,lossless:!1},_t=e=>new Promise(o=>setTimeout(o,e)),tt=(e,o=1)=>e===null?"–":e.toFixed(o);let uo=!1;function rs(){let o=ht.engineInfo()?.gl??null,a=null;if(o||(a=document.createElement("canvas"),o=a.getContext("webgl2")),!o)return{renderer:"sin WebGL2",maxTex:"–"};const t=o.getExtension("WEBGL_debug_renderer_info"),n=String(t?o.getParameter(t.UNMASKED_RENDERER_WEBGL):o.getParameter(o.RENDERER)),r=String(o.getParameter(o.MAX_TEXTURE_SIZE));return a&&o.getExtension("WEBGL_lose_context")?.loseContext(),{renderer:n,maxTex:r}}function ss(e,o){const a=e.s,t=a.frameP50!==null&&o!==null&&a.totalP50!==null?a.frameP50-o-a.totalP50:null,r=[[e.patch.pipe?"subida al inicio":"subida",a.uploadP50],["aplanado",a.flatP50],["mip",a.mipP50],["motor (CPU)",a.renderP50],[e.patch.pipe===2?"vuelta (al inicio, del frame anterior)":"vuelta",a.backP50]].filter(([,i])=>i!==null).sort((i,l)=>l[1]-i[1])[0],u=[];return r&&r[1]>=3&&u.push(`${r[0]} ${tt(r[1])} ms`),t!==null&&t>=3&&u.push(`fuera de nuestras etapas ${tt(t)} ms`),u.length?u.join(" + "):"sin espera apreciable"}async function va(e){const o=ht.profiler();if(!o||e==="timer"&&!o.timerAvailable)return null;o.setMode(e);const a=performance.now();for(;performance.now()-a<8e3;){const r=o.report().find(u=>u.name==="SCAN");if(r&&r.n>=Lo)break;await _t(100)}e==="timer"&&(await _t(300),o.poll());const t=o.report();o.setMode("off");const n=[...t].filter(r=>r.p50!==null).sort((r,u)=>u.p50-r.p50).map(r=>r.name);return{mode:e,lines:t.map(r=>`  ${r.name.padEnd(13)} ${`${r.info.w}×${r.info.h}`.padEnd(10)} att ${r.info.att}  p50 ${tt(r.p50,3).padStart(7)} ms  #${n.indexOf(r.name)+1}  (n=${r.n})`)}}function is(e,o,a,t,n){const r=rs(),u=e.find(p=>p.id==="A")?.s.frameP50??null,i=ht.engineInfo(),l=[];l.push(`SUPER RISO · medición automática C2a · Diorame ${on} · ${new Date().toISOString()}`),l.push(`UA: ${navigator.userAgent}`),l.push(`DPR ${window.devicePixelRatio} · canvas vivo ${Q.canvasW}×${Q.canvasH} · simulación (última) ${i?`${i.width}×${i.height}`:"–"}`),l.push(`GPU: ${r.renderer} · MAX_TEXTURE_SIZE ${r.maxTex} · temporizador GPU: ${o?"sí":"no"} · OffscreenCanvas+WebGL2: ${zt?"sí":"no"}`),l.push(`Modo ${Q.isDark?"oscuro":"claro"} · preset de cámara: ${Q.preset||"–"} (velocidad ${Q.speed||"–"})`),l.push(`Mejor canalización (menor frame p50 entre B y C), usada en D–G: ${t}`);for(const p of a)l.push(`AVISO: ${p}`);l.push(`Cada fila: ${Eo/1e3} s de calentamiento descartados + ${$a/1e3} s medidos. Etapas = CPU p50 en ms por frame.`),l.push("pipe1: resultado 1 frame tarde · pipe2: el motor tiene un frame entero de GPU, resultado 2 frames tarde."),l.push("lossless: variantes verificadas idénticas al laboratorio · preview: variantes con pérdida, solo en vivo."),l.push('"sin expl." = frame p50 − frame p50 de A − SR p50: espera que cae fuera de nuestras etapas.'),l.push(""),l.push("cfg                  fps   frame p50/p95 | SR    aplan  subida sub95  mip   motor  vuelta | sin expl. | GPU   sim         pipe/sync/held");for(const p of e){const s=p.s,f=E=>tt(E,2).padStart(6),x=!p.patch.bypass&&s.frameP50!==null&&u!==null&&s.totalP50!==null?s.frameP50-u-s.totalP50:null;l.push(`${(p.id+" "+p.label).padEnd(20)}${tt(s.fps).padStart(5)}  ${(tt(s.frameP50)+"/"+tt(s.frameP95)).padEnd(11)} |${f(s.totalP50)}${f(s.flatP50)} ${f(s.uploadP50)}${f(s.uploadP95)}${f(s.mipP50)}${f(s.renderP50)}${f(s.backP50)} |${f(x)}    |${f(s.gpuP50)}  ${p.res.padEnd(10)}  ${p.n.pipe}/${p.n.sync}/${p.n.held}  (n=${s.samples})`)}l.push(""),l.push("Dónde cae la espera:");for(const p of e)p.patch.bypass||l.push(`  ${p.id} ${p.label}: ${ss(p,u)}`);for(const p of n)p&&(l.push(""),l.push(p.mode==="sync"?`P · perfilado por pasada a .75, pipe1, nivel completo, ${Lo} frames, SINCRONIZACIÓN FORZADA (readPixels 1×1 tras cada pasada):`:`P · perfilado por pasada a .75, pipe1, nivel completo, ${Lo} frames, temporizador de GPU por pasada:`),p.mode==="sync"&&l.push("  AVISO: la sincronización forzada infla el total; sirve para ORDENAR las pasadas, no para sumarlas."),l.push(...p.lines),l.push("  (LUT solo aparece si se recalcula: está cacheada mientras no cambien tintas ni papel.)"));return l.join(`
`)}async function ls(){if(uo)return;const e=[],o=performance.now()-Q.lastCallAt;if(Q.lastCallAt===0||o>1e3?e.push("no se está en CINEMA con FX activos (Super Riso no se llama): los números no son representativos"):Q.speed>0||e.push("la cámara no se mueve (velocidad 0): el frame cambia poco"),e.length&&!window.confirm(`${e[0]}.

¿Medir igualmente?`))return;uo=!0,pa(!0);const a={...W},t=[],n=[];let r=!1,u="–",i=0;const l=async p=>{lo(`Midiendo ${p.id} (${++i}/${ha})…`),oo(p.patch),await _t(Eo),_a();const s={pipe:Q.pipeFrames,sync:Q.pipeSyncFrames,held:Q.heldFrames};await _t($a);const f=_o(1/0);f.gpuP50!==null&&(r=!0);const x={pipe:Q.pipeFrames-s.pipe,sync:Q.pipeSyncFrames-s.sync,held:Q.heldFrames-s.held},E=ht.engineInfo(),R={id:p.id,label:p.label,res:p.patch.bypass||!E?"–":`${E.width}×${E.height}`,s:f,patch:p.patch,n:x};return t.push(R),R};try{await l({id:"A",label:"bypass",patch:{...Ta,bypass:!0,auto:!1}});const p=await l({id:"B",label:".75 pipe1",patch:{...xt,resScale:.75,pipe:1}}),s=await l({id:"C",label:".75 pipe2",patch:{...xt,resScale:.75,pipe:2}}),f=(s.s.frameP50??1e9)<(p.s.frameP50??1e9)?2:1;u=`pipe${f} (${f===2?"C":"B"}: frame p50 ${tt(f===2?s.s.frameP50:p.s.frameP50)} ms frente a ${tt(f===2?p.s.frameP50:s.s.frameP50)})`,await l({id:"D",label:`.75 pipe${f} lossless`,patch:{...xt,resScale:.75,pipe:f,lossless:!0}}),await l({id:"E",label:`.75 pipe${f} preview`,patch:{...xt,resScale:.75,pipe:f,lossless:!0,preview:15}}),await l({id:"F",label:`1.0 pipe${f} preview`,patch:{...xt,resScale:1,pipe:f,lossless:!0,preview:15}}),await l({id:"G",label:`.75 pipe${f} hold`,patch:{...xt,resScale:.75,pipe:f,hold:!0}}),lo(`Midiendo P (${++i}/${ha})… perfilado por pasada`),oo({...xt,resScale:.75,pipe:1}),await _t(Eo),n.push(await va("sync")),n.push(await va("timer"))}finally{oo(a),lo(""),pa(!1),uo=!1}Kr(is(t,r,e,u,n))}const cs=["greennoise1024","ink_black","ink_red","ink_lut"],us=e=>new Promise((o,a)=>{const t=new Image;t.onload=()=>o(t),t.onerror=()=>a(new Error(`texture ${e} failed to load`)),t.src=`/textures/superRiso/${e}.png`}),fs=()=>Promise.all(cs.map(us)).then(([e,o,a,t])=>({green:e,exBlack:o,exRed:a,exLut:t}));function ms(e,o,a){e.addEventListener("webglcontextlost",t=>{t.preventDefault(),e===o()&&(a(!0),console.warn("[SuperRiso] WebGL context lost — frames go out without Super Riso"),an())}),e.addEventListener("webglcontextrestored",()=>{e===o()&&(a(!1),nn(),console.warn("[SuperRiso] WebGL context restored — engine will be recreated"))})}let pt=null,Yt=!1,de=null,Ne=ja(W.offscreenBack),ga=W.preserveDrawingBuffer,fo=0;const Oo=(e,o)=>{de=null,Ct(ba(o,Yt),e,o)},Ua=()=>{fs().then(e=>{pt=e}).catch(e=>Oo("textures",new sn(String(e))))};Ua();const Ga=e=>ms(e,()=>Ne,o=>{Yt=o,o&&(de=null)});Ga(Ne);const $o=()=>{const e=Ne;de=null,Yr(),Me=null,ut=null,ue=null,xe=null,Je=null,Ce=null,Ao(),Ne=ja(W.offscreenBack),Ga(Ne),e.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext()};ht.recreateEngine=$o;ht.engineInfo=()=>de?{gl:de.gl,width:de.width,height:de.height}:null;ht.profiler=()=>de?de.profiler:null;ft&&(Vr(()=>{ls()}),qa(`SUPER RISO · ${Ia()}`),window.__superRiso={KNOBS:W,snapshot:_o,reset:_a,live:Q,qualityReport:kr,isSuperRisoPreviewDevice:ln,get lastChange(){return Co},get inks(){return Tt.inks},get params(){return Tt.params},get engine(){return de},get disabled(){return!!To()},get glCanvas(){return Ne},get flat(){return Ve.canvas}});function Zt(){return de&&(ga!==W.preserveDrawingBuffer||No(Ne)!==(W.offscreenBack&&zt))&&$o(),de||(de=Ea(Ne,pt,{preserveDrawingBuffer:W.preserveDrawingBuffer}),ga=W.preserveDrawingBuffer),de}let je=0,Me=null,ut=null,ue=null,xe=null;const fe={begin:0,upload:0,mip:0,render:0,backBegin:0};let Je=null,Ce=null,xa=ho();const Xa=()=>To()?!0:(xa!==ho()&&(xa=ho(),Yt=!1,$o(),pt||Ua()),Yt||!pt||W.bypass);function hs(e,o,a){if(!a.isLive||(je++,ut=null,fe.begin=0,fe.upload=0,fe.mip=0,fe.render=0,fe.backBegin=0,Xa()))return;const{m:t}=za(e,o,a.settings);if(!t.pipe||xe||!de?.ready(a.settings.technique))return;const n=performance.now();try{const r=Vt(e,o,a,t);if(t.pipe===2){ps(r,t,Ht(a),n);return}if(!Me||Me.key!==r.key||Me.frame!==je-1){Me=null;return}const u=Rt(t.holdFps);if(t.hold&&ue&&ue.key===r.hk&&ue.tick===u&&Xt())return;const i=Zt();i.setSource(Ve.canvas,W.mip);const l=performance.now(),p=Ht(a),s=Me.at;i.render({...Me.params,seed:Qt(p)},$e(t));const f=performance.now();if(Me=null,i.gl.isContextLost())return;ut={key:r.key,frame:je,ew:i.width,eh:i.height,crisp:!!r.style.crisp,tick:u,at:s,seed:p},fe.upload=i.lastUploadMs,fe.mip=i.lastMipMs,fe.render=f-l,fe.begin=f-n}catch(r){Oo("exception in beginSuperRisoFrame",r)}}function ps(e,o,a,t){const n=Rt(o.holdFps);if(Je&&Je.frame===je-1&&Je.key===e.key&&de){const l=performance.now();de.present(),zo(Ne,Je.ew,Je.eh),fe.backBegin=performance.now()-l,Ce={...Je,frame:je}}if(Je=null,!Me||Me.key!==e.key||Me.frame!==je-1){Me=null,fe.begin=performance.now()-t;return}if(o.hold&&Ce&&Ce.key===e.key&&Ce.tick===n){fe.begin=performance.now()-t;return}const r=Zt();r.setSource(Ve.canvas,W.mip);const u=performance.now();r.render({...Me.params,seed:Qt(a)},$e(o,!0));const i=performance.now();Me=null,!r.gl.isContextLost()&&(Je={key:e.key,frame:je,tick:n,ew:r.width,eh:r.height,crisp:!!e.style.crisp},fe.upload=r.lastUploadMs,fe.mip=r.lastMipMs,fe.render=i-u,fe.begin=i-t)}function mo(e,o,a,t,n,r){if(t.hold){const u=zo(Ne,n.ew,n.eh);ue={key:r,tick:n.tick,ew:n.ew,eh:n.eh,crisp:n.crisp,at:n.at,seed:n.seed},bt(e,u,n.ew,n.eh,o,a,n.crisp)}else Kt(e,Ne,n.ew,n.eh,o,a,n.crisp)}function Ft(e,o,a,t,n,r=!1){const u=Zt(),i=performance.now(),l=W.bitmapUpload?Hr(o,e.fw,e.fh):null,p=performance.now()-i;l?(u.setSource(l.bmp,W.mip),l.bmp.close(),Q.bitmapLagFrames=l.lag):u.setSource(o,W.mip);const s=performance.now();return u.render({...a,seed:Qt(t)},n),r&&u.profiler.timerAvailable?ia(Q.canvasW,Q.canvasH,u.gpuMs===null?null:u.gpuMs+performance.now()-i,"GPU"):r&&(u.finish(),ia(Q.canvasW,Q.canvasH,performance.now()-i,"readback")),fe.upload+=u.lastUploadMs+p,fe.mip+=u.lastMipMs,fe.render+=performance.now()-s,u}const vs=e=>W.bypass||!!pt&&!cn()&&as(e.technique,pt);function gs(e,o,a,t){const n=performance.now(),{isDarkMode:r,isLive:u,info:i}=t;if(u&&(ft&&fo>0&&Ze("interval",n-fo),fo=n,Q.lastCallAt=n,Q.isDark=r,Q.canvasW=o,Q.canvasH=a,Q.preset=i.preset,Q.speed=i.speed,Q.offscreenFallback=W.offscreenBack&&!zt),!u)return!W.bypass&&ns(e,o,a,t,pt);if(Xa())return!1;try{const{m:l,level:p}=za(o,a,t.settings);if(!rn(Zt(),t.settings,$e(l),$e(yt())))return Me=null,!1;os(t.settings.technique,pt);const s=Ht(t),f=Vt(o,a,t,l);Q.level=p,ue&&(ue.key!==f.hk||!l.hold)&&(ue=null,xe||Ao());const x=Mr(t.motion,t.playing?null:t.scene,n);let E=n,R=n;const B=(S,D=l)=>{if(Q.lastPath=S,!ft)return!0;const O=performance.now();return Ze("flat",E-n),Ze("upload",fe.upload),Ze("mip",fe.mip),Ze("render",fe.render),Ze("back",fe.backBegin+(O-R)),Ze("total",fe.begin+(O-n)),de&&de.gpuMs!==null&&Ze("gpu",de.gpuMs),qa(`SUPER RISO · ${p} · ${o}×${a} → sim ${de?`${de.width}×${de.height}`:"–"} · src ${f.fw}×${f.fh} · ${Qr(D)} · ${Ia()} · ${S}`),!0};if(p==="detect"){const S=At(Ve,e.canvas,f.fw,f.fh,f.base,r);E=performance.now();const D=Ft(f,S,Et(f),s,$e(l),!0);return D.gl.isContextLost()?!1:(R=performance.now(),Kt(e,Ne,D.width,D.height,o,a,!!f.style.crisp),B("detect"))}if(p==="preview"&&x>=xr){const S=yt(),D=Vt(o,a,t,S);Me=null,ut=null,ue=null;const O=Xt(),$=wr(t.anim,t.scene,!!t.playing);if(xe&&xe.key===D.key&&xe.tick===s&&O&&(xe.anim===$||n-xe.at<br))return R=performance.now(),bt(e,O,xe.ew,xe.eh,o,a,xe.crisp),Q.heldFrames++,B("refined",S);const re=At(Ve,e.canvas,D.fw,D.fh,D.base,r);E=performance.now();const w=Ft(D,re,Et(D),s,$e(S));if(w.gl.isContextLost())return!1;R=performance.now();const q=!!xe&&xe.key===D.key&&xe.tick===s&&xe.anim!==$;ft&&q?Q.animRefines++:ft&&console.info(`[SuperRiso] refine (last change: ${Co})`);const K=zo(Ne,w.width,w.height);return xe={key:D.key,tick:s,ew:w.width,eh:w.height,crisp:!!D.style.crisp,anim:$,at:n},bt(e,K,w.width,w.height,o,a,xe.crisp),B("refine",S)}xe&&(xe=null,Ao());const z=()=>l.hold&&ue&&ue.key===f.hk?Xt():null;if(l.pipe===2){const S=At(Ve,e.canvas,f.fw,f.fh,f.base,r);E=performance.now();const D=Et(f);Me={key:f.key,frame:je,params:D,at:E},R=performance.now();const O=Xt();if(Ce&&Ce.key===f.key&&O&&(Ce.frame===je||l.hold))return bt(e,O,Ce.ew,Ce.eh,o,a,Ce.crisp),Ce.frame===je?Q.pipeFrames++:Q.heldFrames++,B(Ce.frame===je?"pipe2":"held");Ce=null;const $=Ft(f,S,D,s,$e(l));return $.gl.isContextLost()?!1:(R=performance.now(),Kt(e,Ne,$.width,$.height,o,a,!!f.style.crisp),Q.pipeSyncFrames++,B("sync"))}if(l.pipe){const S=!!ut&&ut.key===f.key&&ut.frame===je,D=z(),O=l.hold&&(S||!!D&&!!ue&&(ue.tick===Rt(l.holdFps)||ue.at>=n-x&&ue.seed===s)),$=O?null:At(Ve,e.canvas,f.fw,f.fh,f.base,r);E=performance.now();const re=O?null:Et(f);if(Me=re?{key:f.key,frame:je,params:re,at:E}:null,R=performance.now(),S)return mo(e,o,a,l,ut,f.hk),Q.pipeFrames++,B("pipe");if(D&&ue)return bt(e,D,ue.ew,ue.eh,o,a,ue.crisp),Q.heldFrames++,B("held");const w=Ft(f,$,re,s,$e(l));return w.gl.isContextLost()?!1:(R=performance.now(),mo(e,o,a,l,{key:f.key,tick:Rt(l.holdFps),ew:w.width,eh:w.height,crisp:!!f.style.crisp,at:E,seed:s},f.hk),Q.pipeSyncFrames++,B("sync"))}const j=Rt(l.holdFps),L=z();if(L&&ue&&ue.tick===j)return bt(e,L,ue.ew,ue.eh,o,a,ue.crisp),Q.heldFrames++,B("held");const I=At(Ve,e.canvas,f.fw,f.fh,f.base,r);E=performance.now();const Y=Ft(f,I,Et(f),s,$e(l));return Y.gl.isContextLost()?!1:(R=performance.now(),mo(e,o,a,l,{key:f.key,tick:j,ew:Y.width,eh:Y.height,crisp:!!f.style.crisp,at:E,seed:s},f.hk),B("sync"))}catch(l){return Oo("exception in applySuperRiso",l),!1}}export{gs as applySuperRiso,hs as beginSuperRisoFrame,vs as superRisoExportReady};
