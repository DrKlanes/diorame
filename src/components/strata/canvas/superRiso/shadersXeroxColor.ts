// Super Riso · Fotocopia — the hand-colour shader (XCOLOR: marker and watercolour), split out of shadersXerox.ts at the
// Lab v23.31 port (the file passed 400 lines). Copied VERBATIM from lab/tools/studio/shaders.xerox.js: do not reformat or
// "simplify" the GLSL; the body is checked byte for byte against the Lab's tag.
// Lab v23.41 (v3.28.1): ONE PROGRAM PER MEDIUM. XCOLOR is the text of always; uMed is no longer a uniform but a constant that
// each program puts in front (FS_XCOLOR_M, marker = 1; FS_XCOLOR_W, watercolour = 2), and the compiler drops the medium it does
// not use. Cold on Direct3D the single program took ~10 s to compile; the marker's ~5.7 s, the watercolour's ~0.6 s, and the
// engine compiles only the one of the medium in use (xeroxEngine.ts, programs()). Same pixels (Lab regress-px).
import { HEADX } from './shadersCommon';

// XCOLOR: el color a mano.
//  ROTULADOR: trazos individuales (no bandas): cada pasada tiene ancho, ángulo y curva propios; cada trazo empieza y acaba
//  (extremos redondos), se pasa o se queda corto del contorno, acumula tinta en sus bordes, carga al arrancar y se seca al final.
//  Donde dos trazos se pisan, la tinta se suma (Beer-Lambert). Entre pasadas pueden quedar rendijas de papel.
//  ACUARELA: borde orgánico (deformación fractal), cerco oscuro donde se seca, floraciones de borde coliflor, granulación
//  que sigue la textura del papel, el pigmento se acumula abajo y pincel seco en las crestas del papel.
export const XCOLOR = `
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
  float px=1./uPxMm; vec2 gm=vec2(mkW(i,q+vec2(px,0.))-mkW(i,q-vec2(px,0.)), mkW(i,q+vec2(0.,px))-mkW(i,q-vec2(0.,px)))*.5;   // cambio del campo por píxel
  cov=mix(smoothstep(.47,.53,m), clamp(.5+(m-.5)/max(length(gm),1e-3),0.,1.), uFull);   // un píxel de rampa, a cualquier resolución
  if(cov<=0.) return 0.;   // v23.45: sin cobertura no pinta (D*=cov) y no se leen las 18 muestras del cerco: mismos píxeles, XCOLOR −23 % de GPU
  float avg=0., avgS=0.;
  for(int a=0;a<8;a++){ float an=float(a)*.7853982+fi; vec2 o=vec2(cos(an),sin(an)); avg+=mkW(i,q+o*1.1); avgS+=mkW(i,q+o*.35); }
  avg/=8.; avgS/=8.;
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
  o=vec4(T,1.); }`;
export const FS_XCOLOR_M = HEADX+`const int uMed=1;`+XCOLOR;   // rotulador
export const FS_XCOLOR_W = HEADX+`const int uMed=2;`+XCOLOR;   // acuarela
