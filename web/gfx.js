// The picture. Both brains feed this same renderer, so any difference you measure is the language.
'use strict';
const COMMON = `#version 300 es
precision highp float;precision highp sampler2D;
uniform mat4 uVP;uniform vec3 uCam,uBx[3],uBy[2],uSun;uniform vec4 uW;// night time speed roadS
uniform vec4 uPl;// player x, yaw, mirror, boost
uniform vec4 uCop[2];uniform vec2 uRes;
#ifndef ROWS
#define ROWS 2
#endif
#define NIGHT uW.x
#define SPEED uW.z
#define ROAD uW.w
vec3 bend(vec3 p){for(int i=0;i<3;i++){vec3 b=uBx[i];p.x+=b.x*(sin(b.z+b.y*p.z)-sin(b.z)-b.y*p.z*cos(b.z));}for(int i=0;i<2;i++){vec3 b=uBy[i];p.y+=b.x*(sin(b.z+b.y*p.z)-sin(b.z)-b.y*p.z*cos(b.z));}return p;}
float h21(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 sunCol(){return mix(vec3(1.,.52,.2),vec3(.9,.16,.06),smoothstep(.1,.6,NIGHT));}
float dark(){return smoothstep(.45,.98,NIGHT);}
vec3 skyBase(vec3 d){
 float h=max(d.y,0.),sd=max(dot(d,uSun),0.),n=dark();
 vec3 hz=mix(vec3(.62,.26,.15),vec3(.034,.04,.062),n),md=mix(vec3(.13,.13,.25),vec3(.0075,.013,.03),n),zn=mix(vec3(.022,.045,.12),vec3(.0018,.0035,.0095),n);
 float side=.5+.5*dot(normalize(d.xz+1e-4),normalize(uSun.xz));
 hz=mix(mix(vec3(.12,.12,.2),vec3(.024,.03,.05),n),hz,side*side);
 vec3 c=mix(hz,md,smoothstep(0.,.17,h));c=mix(c,zn,smoothstep(.1,.62,h));
 c+=sunCol()*(pow(sd,5.)*.13+pow(sd,40.)*.24)*(1.-n);
 c+=vec3(.16,.085,.045)*exp(-h*11.)*mix(.35,1.,n)*.8;return c;}
vec3 lampCol(){return vec3(1.,.66,.33);}
// Two rows of lamps every 40 m: any point can work out its own light.
vec3 lampAt(vec3 p,int i,int k){float z=mod(ROAD+p.z+20.,40.)-20.;return vec3(k==0?-8.05:-13.95,10.8,p.z-z+float(i)*40.);}
vec3 lamps(vec3 p,vec3 n){float a=0.;for(int i=-1;i<2;i++)for(int k=0;k<ROWS;k++){vec3 l=lampAt(p,i,k)-p;float q=dot(l,l);a+=max(dot(n,l),0.)*max(l.y,0.)/(q*q);}return a*lampCol()*(40.+NIGHT*135.);}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return a/(3.1416*d*d);}
vec3 lampSpec(vec3 p,vec3 n,vec3 v,float r){float a=0.;for(int i=-1;i<2;i++)for(int k=0;k<ROWS;k++){vec3 l=lampAt(p,i,k)-p;float q=dot(l,l);l/=sqrt(q);vec3 h=normalize(l+v);float nl=max(dot(n,l),0.);a+=ggx(max(dot(n,h),0.),max(r,.07))*nl*max(l.y,0.)/q/max(4.*max(dot(n,v),nl),.2);}return min(a,3.)*lampCol()*(40.+NIGHT*135.);}
vec3 beams(vec3 p,vec3 n){vec3 a=vec3(0);for(int k=0;k<2;k++){vec3 o=vec3(uPl.x+(k==0?-.56:.56),.6,1.9),l=p-o;float z=l.z*cos(uPl.y)+l.x*sin(uPl.y),x=l.x*cos(uPl.y)-l.z*sin(uPl.y);if(z<.1)continue;float r=x/z,v=l.y/z;float c=exp(-r*r*11.)*smoothstep(.07,-.015,v-.01-.03*max(r,0.))+.1*exp(-r*r*3.);a+=c*(.35+.65*max(dot(n,-normalize(l)),0.))*exp(-z*.011)/(1.+z*z*.003)*smoothstep(.1,5.,z);}
 return a*vec3(.9,.96,1.)*(.25+NIGHT*1.35);}
vec3 siren(vec3 p){vec3 a=vec3(0);for(int i=0;i<2;i++)if(uCop[i].z>.5){vec3 l=p-vec3(uCop[i].x,1.2,uCop[i].y);a+=mix(vec3(.02,.09,1.1),vec3(1.1,.02,.02),uCop[i].w)/(1.+dot(l,l)*.07);}return a;}
vec3 fog(vec3 c,vec3 v,float d){vec3 r=normalize(vec3(v.x,max(v.y,.012),v.z));float f=1.-exp(-d*mix(.0011,.0019,NIGHT)-d*d*1.4e-6);return mix(c,skyBase(r)*.95,clamp(f,0.,1.));}
float blurAt(float d,float rel){return clamp(rel*.55/max(d,1.),0.,1.);}
vec3 neon(float h){return h<.22?vec3(1.,.09,.32):h<.4?vec3(.06,.75,1.):h<.56?vec3(1.,.42,.05):h<.7?vec3(.2,1.,.5):h<.86?vec3(.62,.2,1.):vec3(1.,.95,.85);}
`;
const SKY_F = COMMON + `in vec2 vP;out vec4 o;uniform vec3 uR,uU,uF;uniform vec2 uT;
void main(){vec3 d=normalize(uF+uR*vP.x+uU*vP.y);if(uPl.z<0.)d.y=-d.y;float n=dark();vec3 c=skyBase(d);
 if(d.y>.004){vec2 q=d.xz/(d.y+.1);float t=uW.y*.004;float f=fbm(q*vec2(.5,1.)+t),g=fbm(q*vec2(1.4,2.7)-t*2.+7.);float k=smoothstep(.36,.78,f*.72+g*.36)*smoothstep(.004,.09,d.y);
  float s=pow(max(dot(d,uSun),0.),3.);vec3 lit=mix(vec3(.05,.055,.095),vec3(.75,.24,.12),s*.9)*(1.-n)+vec3(.012,.014,.022)*n+vec3(.13,.075,.045)*mix(.3,1.,n)*exp(-d.y*5.);c=mix(c,lit*(1.25-.75*g),k*.88);
  vec2 st=d.xz/(d.y+.4)*300.;float r=h21(floor(st));c+=step(.9982,r)*n*(1.-k)*smoothstep(.1,.5,d.y)*smoothstep(.5,.1,length(fract(st)-.5))*.25;}
 // The city on the horizon.
 float a=atan(d.x,d.z)*70.;for(int i=0;i<2;i++){float w=i==0?1.:2.3,id=floor(a*w),hh=(i==0?.034:.02)*pow(h21(vec2(id,float(i)*7.+3.)),2.)+.004+.02*smoothstep(.6,.8,ns(vec2(id*.045,2.)))*h21(vec2(id,5.));
  if(d.y<hh&&d.y>-.03){vec3 b=mix(skyBase(normalize(vec3(d.x,.02,d.z)))*(i==0?.3:.5),vec3(.012,.014,.022),n*.5);vec2 g=vec2(fract(a*w)*6.,d.y*1100.);float l=step(.6,h21(floor(g)+id*13.));b+=l*step(.25,fract(g.x))*step(.3,fract(g.y))*(.1+n*.5)*mix(vec3(1.,.7,.36),vec3(.7,.85,1.),step(.66,h21(vec2(id,9.))));
   if(h21(vec2(id,31.))>.86&&d.y>hh-.004)b+=neon(h21(vec2(id,8.)))*1.3;c=b;}}
 o=vec4(c,.0);}`;
const QUAD_V = `#version 300 es
out vec2 vP;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vP=p;gl_Position=vec4(p,.99999,1);}`;
const OBJ_V = COMMON + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aM;layout(location=3)in vec4 iA;layout(location=4)in vec4 iB;layout(location=5)in vec4 iC;layout(location=6)in vec4 iD;
out vec3 vW,vN,vL,vLN;flat out float vMat;out float vT;flat out vec4 vC;flat out float vSeed;flat out float vRel;out vec2 vUV;uniform float uKind;
void main(){vec3 s=iB.xyz,p=aP*s,n=aN/s;float c,q;vUV=vec2(0);
 if(uKind==10.){int k=int(aM.y+.5)&3;vUV=vec2(k==1||k==2?1.:0.,k>1?1.:0.);p.xz+=sin(uW.y*1.7+p.y*1.3+iA.z*.1+p.zx)*.035*max(p.y-2.,0.)*.4;}
 // The four cars share one body: ride height, cabin, nose and hips are reshaped here.
 if(uKind==0.&&iB.w>9.){float k=floor(iB.w)-10.;if(k==1.){p.y+=.05+max(p.y-.82,0.)*.3;p.z-=max(p.z-1.5,0.)*.22;}
  else if(k==2.){p.x*=1.+.045*smoothstep(-.5,-1.5,p.z);p.y-=.03+.05*smoothstep(.9,2.,p.z);}
  else if(k==3.){p.y-=.02+max(p.y-.78,0.)*.2;p.z+=max(p.z-1.55,0.)*.6;}}
 if(uKind==5.){c=cos(iB.w);q=sin(iB.w);if(aM.x!=44.){p.yz=mat2(c,q,-q,c)*p.yz;n.yz=mat2(c,q,-q,c)*n.yz;}}
 c=cos(iD.x);q=sin(iD.x);p.yz=mat2(c,-q,q,c)*p.yz;n.yz=mat2(c,-q,q,c)*n.yz;
 c=cos(iD.y);q=sin(iD.y);p.xy=mat2(c,q,-q,c)*p.xy;n.xy=mat2(c,q,-q,c)*n.xy;
 c=cos(iA.w);q=sin(iA.w);p.xz=mat2(c,-q,q,c)*p.xz;n.xz=mat2(c,-q,q,c)*n.xz;
 vec3 w=p+iA.xyz;vW=w;vN=normalize(n);vL=aP;vLN=aN;vMat=aM.x;vT=aM.y;vC=iC;vSeed=iB.w;vRel=(uKind<6.)?.22:1.;if(uKind<6.&&iA.z>-3.&&iA.z<3.&&abs(iA.x-uPl.x)<2.2)vRel=0.;
 w.y*=uPl.z;gl_Position=uVP*vec4(bend(w),1);}`;
const OBJ_F = COMMON + `in vec3 vW,vN,vL,vLN;flat in float vMat;in float vT;flat in vec4 vC;flat in float vSeed;flat in float vRel;in vec2 vUV;out vec4 o;uniform sampler2D uSign,uLeaf;uniform float uKind,uGlass,uNit;
float box(float x,float a,float b){float w=fwidth(x)*.8+1e-4;return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
// What a shiny surface sees: sky, passing lamps, a band of lit city and the wet road.
vec3 env(vec3 r,float ro){
 vec3 road=mix(vec3(.012,.013,.017),skyBase(vec3(r.x,.05,r.z))*.55,.35+.5*exp(r.y*5.));vec3 up=skyBase(vec3(r.x,abs(r.y),r.z));vec3 c=mix(road,up,smoothstep(-.06-ro*.4,.06+ro*.4,r.y));
 float a=atan(r.x,r.z)*9.,w=.03+ro*.25;float ct=smoothstep(-.03-w,.02,r.y)*(1.-smoothstep(.1,.24+w,r.y));float cell=floor(a+uW.y*0.);float l=h21(vec2(cell,3.));vec3 cc=mix(vec3(1.,.66,.35),neon(h21(vec2(cell,7.))),step(.62,l));c+=ct*cc*(.02+NIGHT*.34)*smoothstep(.35,.95,l)*(.35+.65*smoothstep(.5,.2+ro*.3,abs(fract(a)-.5)));
 float ur=max(r.y,.03);for(int k=0;k<2;k++){float lx=(k==0?-8.05:-13.95)-vW.x,t=(10.8-vW.y)/ur;vec2 q=vec2(r.x*t-lx,mod(ROAD+vW.z+r.z*t+20.,40.)-20.);float s=.55+ro*7.;c+=lampCol()*exp(-(q.x*q.x+q.y*q.y*.35)/(s*s))*(2.+NIGHT*9.)/(1.+ro*ro*60.)*smoothstep(.02,.12,r.y);}
 return c;}
void main(){
 vec3 V=uCam-vW;float D=length(V);V/=D;vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;
 if(uPl.z<0.&&vW.y<.02)discard;
 float s=ROAD+vW.z,mat=floor(vMat+.5);vec3 al=vec3(.3),em=vec3(0);float ro=.6,me=0.,cc=0.,ao=1.,wet=.25;vec3 L=vL,Nb=N;float cop=step(1.5,vSeed)*step(vSeed,3.5)*step(uKind,.5),st=uKind<.5&&vSeed>9.?floor(vSeed)-10.:0.;
 if(mat>=30.){ao=mix(.25,1.,vT);
  if(mat==30.){al=vC.rgb;if(cop>.5){float dr=box(L.z,-.62,.94)*step(.2,abs(L.x));al=mix(vec3(.012,.013,.016),vec3(.62,.64,.66),dr);float bl=box(L.y,.6,.68)*dr*step(.7,abs(L.x));al=mix(al,vec3(.02,.05,.35),bl);}me=.72;ro=.36;cc=1.;
   if(st==1.){float w=box(L.y-.07*L.z,.5,.6)*step(.5,abs(vLN.x)),q=box(L.y-.07*L.z,.62,.645)*step(.5,abs(vLN.x)),t=box(abs(L.x),0.,.16)*step(.35,vLN.y);al=mix(al,vec3(.72),max(w,t));al=mix(al,vec3(.7,.13,.01),q);}
   else if(st==2.){float t=box(abs(L.x),.07,.25)*step(.25,vLN.y);al=mix(al,vec3(.008),t);}
   else if(st==3.){float q=box(L.y-.05*L.z,.6,.612)*step(.5,abs(vLN.x));al=mix(al,vec3(.5,.3,.09),q);ro=.42;cc=.55;}
   // The dashboard is on the car: a row of lights across the tail shows how much nitro is left.
   if(uKind<.5&&vSeed>9.&&L.z<-1.6&&vLN.z<-.35&&abs(L.x)<.6){float y=L.y-(st==1.?.05:st==3.?-.02:0.),i=floor((L.x+.6)*13.34),b=box(y,.665,.7)*step(.16,fract((L.x+.6)*13.34));al=mix(al,vec3(.004),box(y,.65,.715));if(b>.5){float on=step(i+.5,uNit*16.);em=mix(vec3(.01,.02,.03),vec3(.05,.62,1.)*(2.2+uPl.w*5.),on);cc=0.;}}}
  else if(mat==31.){al=vec3(.016,.017,.019);me=.5;ro=.32;cc=.9;if(D<9.){vec2 g=vec2(L.x+L.y,L.z)*160.;float k=step(.5,fract(g.x*.5+floor(g.y)*.25));al*=mix(1.,.55+.9*k,smoothstep(9.,3.,D));}}
  else if(mat==32.){al=vec3(.004,.006,.008);ro=.04;cc=1.;}
  else if(mat==33.){al=vec3(.007);ro=.42;}
  else if(mat==34.){al=vec3(.05,.002,.002);ro=.2;cc=1.;em=vec3(1.,.02,.018)*(4.+vC.a*12.);}
  else if(mat==35.){al=vec3(.4);ro=.1;cc=1.;em=vec3(.86,.94,1.)*(3.+NIGHT*9.);}
  else if(mat==36.){al=vec3(.12,.04,.004);ro=.2;cc=1.;em=vec3(1.,.3,.02)*.25;}
  else if(mat==37.){al=vec3(.12,.008,.01);ro=.5;em=al*.12*NIGHT;}
  else if(mat==38.){al=vec3(.012,.012,.014);ro=.55;}
  else if(mat==39.){al=vec3(.8);me=1.;ro=.05;}
  else if(mat==40.){al=vC.r>.001?vC.rgb:vec3(.62,.63,.66);me=1.;ro=.16;}
  else if(mat==41.){al=vec3(.016);me=.6;ro=.3;cc=.6;if(vC.r>.001){al=vC.rgb;me=.9;ro=.28;}}
  else if(mat==42.){al=vec3(.011);ro=.62;float r=length(L.yz);al*=.7+.6*step(.5,fract(r*70.));wet=.6;}
  else if(mat==43.){al=vec3(.009);ro=.5;float a=atan(L.y,L.z)*22.;al*=.45+.8*step(.32,abs(fract(a+abs(L.x)*9.)-.5));wet=.8;}
  else if(mat==44.){al=vec3(.45,.02,.02);ro=.3;cc=.8;}
  else if(mat==45.){al=vec3(.34);me=1.;ro=.36;}
  else if(mat==47.){al=vec3(.3);me=1.;ro=.4;}
  else if(mat==48.){al=vec3(.004);em=vec3(1.,.28,.05)*.35;}
  else if(mat==49.){float r=step(0.,-L.x);float on=mod(vSeed,2.)>.5?r:1.-r;al=mix(vec3(.02,.05,.4),vec3(.4,.02,.02),r);ro=.12;cc=1.;em=mix(vec3(.05,.2,9.),vec3(9.,.06,.04),r)*on*step(.06,abs(L.x));}
  else if(mat==46.){al=texture(uSign,vec2(.5+(L.x+.2)*1.25,(L.y-.262)/.103*.25)).rgb*.75;ro=.4;em=al*.3*NIGHT;}
  if(mat<31.5){float fl=smoothstep(7.,1.5,D);vec3 q=floor(L*420.);vec3 fv=vec3(h21(q.xy+q.z),h21(q.yz+q.x*1.3),h21(q.zx+q.y*1.7))-.5;Nb=normalize(N+fv*.045*fl);}
 }else if(mat>=20.){float k=mat-20.;al=vC.rgb;ro=.35;me=.35;cc=1.;ao=smoothstep(.05,.8,L.y)*.8+.2;bool rear=vLN.z<-.35,front=vLN.z>.35;float ax=abs(L.x);
  vec4 z=k<1.5?vec4(-1.4,1.,.5,1.2):k<2.5?vec4(-1.98,1.,.5,1.16):vec4(.25,1.75,1.3,2.);vec2 rw=k<1.5?vec2(-1.8,-.95):k<2.5?vec2(-2.27,-2.03):vec2(-2.58,-2.45);
  float gl=box(vT,2.13,2.86)*box(L.z,z.x+(vT-2.)*-.12,z.y+(vT-2.)*.3);gl*=1.-box(L.z,-.36,-.28);
  gl=max(gl,box(vT,-1.,1.93)*box(L.z,z.z,z.w));gl=max(gl,box(vT,-1.,1.86)*box(L.z,rw.x,rw.y));
  float gap=0.;if(k<3.5){float px=length(fwidth(L.yz))*.7;gap=max(gap,box(vT,2.95,5.6)*(1.-smoothstep(.005,.005+px,abs(L.z-1.02))));gap=max(gap,box(vT,2.95,5.6)*(1.-smoothstep(.005,.005+px,abs(L.z+.33))));gap=max(gap,box(vT,-1.,2.6)*step(z.w,L.z)*(1.-smoothstep(.006,.006+px,abs(ax-.74))));gap=max(gap,step(k,1.5)*box(vT,-1.,3.)*step(L.z,rw.x)*(1.-smoothstep(.006,.006+px,abs(ax-.7))));
   float trim=box(vT,2.02,2.13)*box(L.z,z.x-.05,z.y+.05)+box(vT,2.86,2.95)*box(L.z,z.x-.08,z.y+.3);al=mix(al,vec3(.02),trim*.9);cc*=1.-trim*.5;
   float hd=box(vT,3.22,3.36)*(box(L.z,-.28,-.12)+box(L.z,-1.12,-.96)*step(k,2.5));al=mix(al,al*.45+.02,hd);}
  al=mix(al,vec3(.003),gap);cc*=1.-gap;
  if(L.y<.32&&k<3.5){al=vec3(.01);cc=0.;me=0.;ro=.5;}
  if(gl>.01){al=mix(al,vec3(.005,.006,.008),gl);ro=mix(ro,.05,gl);me*=1.-gl;cc=1.;}
  float br=vC.a;
  if(rear&&k<3.5){
   float t=k<1.5?box(L.y,.79,.93)*box(ax,.4,.8):box(L.y,.92,1.34)*box(ax,.68,.86);float ln=k<1.5?box(L.y,.81,.835)+box(L.y,.885,.91)+box(ax,.77,.79):box(ax,.7,.725)+box(ax,.815,.84)+box(L.y,1.3,1.33);ln=clamp(ln,0.,1.);al=mix(al,vec3(.07,.003,.003),t);cc=mix(cc,1.,t);ro=mix(ro,.12,t);em+=t*vec3(1.,.02,.015)*(.12+ln*(2.4+br*2.)+br*(1.6-ln));
   float pl=box(L.y,.6,.72)*box(ax,0.,.26);al=mix(al,vec3(.5),pl);al*=1.-pl*.8*step(.45,h21(floor(vec2(L.x*34.+vSeed*50.,3.))))*box(L.y,.63,.69);me*=1.-pl;em+=pl*al*.3*NIGHT;al=mix(al,vec3(.012),box(L.y,.2,.45));if(k>2.5){float w2=box(L.y,1.3,1.82)*box(ax,.06,.7);al=mix(al,vec3(.004),w2);ro=mix(ro,.06,w2);me*=1.-w2;}
  }
  if(front&&k<3.5){float hy=k<1.5?.62:.72;float t=box(L.y,hy,hy+.15)*box(ax,.42,.8);al=mix(al,vec3(.25),t);em+=t*vec3(1.,.96,.9)*(1.5+NIGHT*5.);float gr=box(L.y,.28,.55)*box(ax,0.,.5);al=mix(al,vec3(.008),gr);cc*=1.-gr;me*=1.-gr;}
 }else if(mat==1.){al=vec3(.01);ro=.5;ao=smoothstep(-.1,1.,L.y+.35);}
 else if(mat==2.){al=vec3(.55);me=1.;ro=.22;}
 else if(mat==8.){float n=fbm(vec2(s*.6,vW.y*2.+vW.x));al=vec3(.16,.155,.15)*(.55+.6*n)*(1.-.45*smoothstep(.55,.9,ns(vec2(s*3.,vW.y*.6))));ro=.45;wet=.7;if(uKind>12.){float z=mod(s,12.);float t=box(z,0.,.3)*box(vW.y,.55,.72);em+=t*vec3(1.,.55,.05)*beams(vW,N)*5.;al*=1.-.5*box(mod(s,6.),0.,.05);}}
 else if(mat==9.){al=vec3(.34,.35,.36)*(.7+.4*ns(vec2(s*2.,vW.y*9.)));me=.85;ro=.34;if(uKind>12.){float z=mod(s,4.);al*=1.-.6*box(z,0.,.12);float t=box(mod(s,16.),0.,.12)*box(vW.y,.58,.68);em+=t*vec3(1.,.9,.7)*beams(vW,N)*8.;}}
 else if(mat==10.){vec2 u=vec2((L.x-(vT>.5?.4:-8.4))/7.8,(L.y-5.9)/2.8);if(vLN.z>0.)al=vec3(.2);else{float p=floor(vSeed*3.99);u=vec2((u.x+vT)*.5,1.-(p+1.-u.y)/8.);al=texture(uSign,vec2(u.x,u.y)).rgb;em+=al*(.1+NIGHT*.34+beams(vW,-N).r*2.);}ro=.5;}
 else if(mat==17.){vec2 u=vec2((L.x+4.8)/9.6,(L.y-5.)/4.7);float p=floor(vSeed*2.99);al=texture(uSign,vec2((mod(p,2.)+u.x)*.5,.5-(floor(p*.5)+1.-u.y)*.25)).rgb;em+=al*(.25+NIGHT*1.25);ro=.6;}
 else if(mat==11.){bool sd=abs(vLN.x)>.5;float seed=vSeed*97.;float u=sd?vW.z+ROAD-floor(ROAD/1000.)*1000.:vW.x,v=vW.y;float top=vC.x;
  al=mix(vec3(.045,.05,.06),vec3(.12,.1,.09),h21(vec2(seed,1.)))*.9;vec2 g=vec2(u/(1.7+h21(vec2(seed,4.))*1.8),v/3.3);vec2 f=fract(g),i=floor(g+.001);float w=box(f.x,.1,.9)*box(f.y,.24,.9);w*=1.-box(f.x,.48,.52)*.8;if(vLN.y>.5)w=0.;float far=smoothstep(.95,.25,max(fwidth(g.x),fwidth(g.y)));float wm=mix(.5,w,far);
  float r=h21(i+seed),on=mix(.3,step(.7-NIGHT*.14,r),far);float cur=mix(1.,.35+.65*step(h21(i+9.)*.8,f.y),far);al=mix(al,vec3(.01,.013,.018),wm);ro=mix(.8,.1,wm);cc=wm;vec3 lc=mix(vec3(1.,.66,.33),vec3(.75,.88,1.),step(.62,h21(vec2(i.y,seed))));em+=wm*on*lc*cur*(.06+NIGHT*.85)*(.25+.75*r)*mix(.55,1.25,f.y);
  if(sd&&v<4.6&&h21(vec2(seed,12.))>.35){vec2 q=vec2(u/7.,v);float id=floor(q.x);float sh=box(q.y,.5,3.2)*box(fract(q.x),.05,.95);em+=sh*mix(vec3(1.,.8,.55),neon(h21(vec2(id,seed))),.45)*(.2+NIGHT*1.1)*(.5+.5*ns(vec2(u*2.,v)));em+=box(q.y,3.4,4.2)*box(fract(q.x),.12,.88)*neon(h21(vec2(id,seed+3.)))*(.4+NIGHT*2.6)*step(.4,ns(vec2(u*3.,id)));}
  if(sd&&h21(vec2(seed,14.))>.52){float e=.5-abs(L.z);float t=box(L.z,-.5+.02,-.5+.045)*box(L.y,.12,.985);em+=t*neon(h21(vec2(seed,15.)))*(.5+NIGHT*3.4);}
  if(h21(vec2(seed,16.))>.62&&vLN.y<.5){em+=box(L.y,.978,.992)*neon(h21(vec2(seed,17.)))*(.5+NIGHT*3.);}}
 else if(mat==12.){vec4 q=texture(uLeaf,vUV);if(q.a<.42)discard;al=q.rgb*q.rgb*(1.15+.9*fract(vSeed*7.));em=al*lamps(vW,normalize(lampAt(vW,0,0)-vW))*.55+al*skyBase(vec3(0,.35,0))*.9;ro=.5;ao=.3+.7*smoothstep(2.2,8.,L.y);wet=.4;}
 else if(mat==13.){em=lampCol()*(5.+NIGHT*16.);}
 else if(mat==16.){al=vC.rgb*(.85+.15*step(.04,fract(L.z*.9)));ro=.42;cc=.4;if(vLN.z<-.5){al*=.9;al*=1.-.75*(1.-smoothstep(.01,.02,abs(L.x)))-.3*box(abs(L.x),.5,.53);float bn=box(L.y,1.12,1.3);al=mix(al,mix(vec3(.75),vec3(.6,.02,.02),step(.5,fract(L.x*1.6+.25))),bn);em+=bn*al*beams(vW,N)*5.;float t=box(L.y,1.34,1.5)*box(abs(L.x),1.02,1.22);em+=t*vec3(1.,.02,.015)*(1.4+vC.a*5.);}}
 // Rain leaves a film: everything outdoors gains a thin gloss.
 float nv=max(dot(N,V),0.),fr=pow(1.-nv,5.);vec3 R=reflect(-V,N);
 vec3 a=mix(vec3(.008,.009,.012),skyBase(normalize(N+vec3(0,.35,0))),.3+.5*max(N.y,0.));vec3 di=a*ao;float su=max(dot(N,uSun),0.)*(1.-dark());di+=sunCol()*su*.6;
 di+=lamps(vW,N)*ao+siren(vW)*(.12+.88*max(0.,dot(N,normalize(vec3(uCop[0].x,1.2,uCop[0].y)-vW))));if(vRel>0.)di+=beams(vW,N);

#ifdef CHEAP
 vec3 q0=al*di+skyBase(R)*(.05+.5*me*al)+em;q0=fog(q0,-V,D);o=vec4(min(q0,vec3(48)),0);return;
#endif
 vec3 F0=mix(vec3(.04),al,me);vec3 c=al*(1.-me)*di;
 if(mat>=20.&&mat<31.5){c=al*(1.-me*.6)*di*.8;vec3 Rb=reflect(-V,Nb);c+=F0*env(Rb,ro*.8)*ao*1.7*(.35+.65*nv)+F0*lampSpec(vW,Nb,V,ro)*ao*1.4;}
 else if(me>0.)c+=F0*(env(R,ro)*(1.-.4*ro)*1.3+lampSpec(vW,N,V,ro))*ao;
 float g=max(cc,wet*(1.-cc)*.5);float cr=cc>.3?.045:.22;vec3 er=env(R,cr);c+=(er*(.055+.945*fr)*1.25+lampSpec(vW,N,V,cr)*(.05+.95*fr))*g*mix(.35,1.,ao);
 c+=em;
 if(uGlass>.5){vec3 k=er*(.05+.95*fr)+lampSpec(vW,N,V,.05)*.05;float al2=.62+.38*fr;o=vec4(k,al2);return;}
 c=fog(c,-V,D);o=vec4(min(c,vec3(48)),blurAt(D,SPEED*vRel)*step(.001,vRel));}`;
// Two sheets of tarmac painted once at start: stones (2.5 m) and wear, cracks and puddles (32 m).
const TAR_F = `#version 300 es
precision highp float;in vec2 vP;out vec4 o;uniform float uK;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n(vec2 p,float w){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=mod(i,w),b=mod(i+1.,w);return mix(mix(h(a),h(vec2(b.x,a.y)),f.x),mix(h(vec2(a.x,b.y)),h(b),f.x),f.y);}
float fb(vec2 u,float w){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(u*w,w);w*=2.;a*=.5;}return s;}
vec2 wo(vec2 u,float w){vec2 p=u*w,i=floor(p),f=p-i;float d=9.,e=9.,id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),q=mod(i+g,w);vec2 r=g+vec2(h(q),h(q+57.))-f;float k=dot(r,r);if(k<d){e=d;d=k;id=h(q+9.);}else e=min(e,k);}return vec2(sqrt(e)-sqrt(d),id);}
float hgt(vec2 u){vec2 a=wo(u,120.),b=wo(u+.37,230.);return smoothstep(0.,.42,a.x)*(.45+.55*a.y)*.7+smoothstep(0.,.4,b.x)*(.4+.6*b.y)*.3;}
void main(){vec2 u=vP*.5+.5;
 if(uK<.5){float e=1./1024.,c=hgt(u),x=hgt(u+vec2(e,0)),y=hgt(u+vec2(0,e));vec2 g=(vec2(x,y)-c)*1.6;vec2 a=wo(u,120.);o=vec4(clamp(g*.5+.5,0.,1.),.35+.65*fract(a.y*7.13)*(.6+.4*n(u*24.,24.)),c);}
 else{float w=fb(u,3.),d=abs(fb(u+.31,5.)-.5),c=smoothstep(.014,.002,d)*smoothstep(.45,.6,fb(u+.7,4.));float p=step(.66,h(floor(vec2(u.x*9.,u.y*5.))+3.));vec2 q=fract(vec2(u.x*9.,u.y*5.));float ed=p*(1.-smoothstep(.0,.03,min(min(q.x,1.-q.x)*.55,min(q.y,1.-q.y))));o=vec4(w,max(c,ed*.7),fb(u+.13,8.),p);}}`;
const ROAD_V = COMMON + `layout(location=0)in vec3 aP;out vec3 vW;void main(){vW=aP;gl_Position=uVP*vec4(bend(aP),1);}`;
const ROAD_F = COMMON + `in vec3 vW;out vec4 o;uniform sampler2D uRef,uTa,uTb;
float band(float x,float c,float w){float f=fwidth(x);return smoothstep(w+f,w-f*.2,abs(x-c))*min(1.,w*2.5/max(f,1e-5));}
void main(){vec3 V=uCam-vW;float D=length(V);V/=D;float x=vW.x,s=ROAD+vW.z;
 bool ours=x>-10.&&x<10.,opp=x<-12.&&x>-32.5;vec3 al;float wet=0.,ro=1.,gr=0.;vec2 nrm=vec2(0);vec3 em=vec3(0);
 if(ours||opp){float X=opp?-x-22.:x;vec4 A=texture(uTa,vec2(x,s)/2.5),B=texture(uTb,vec2(x+3.,s)/32.);
  float wheel=exp(-pow((abs(mod(X+7.,3.5)-1.75)-.82)*2.8,2.)),mac=texture(uTb,vec2(x+11.,s)/128.).b;
  al=vec3(.03,.031,.034)*(.45+1.1*A.b)*(.65+.7*B.b)*mix(1.,.72,B.a);al*=1.-.25*wheel;al*=1.-.75*B.g;
  float wear=smoothstep(.1,.5,A.a*.55+B.b*.75-.12+.1*(1.-wheel));float ln=band(X,-7.,.1)+band(X,7.,.1);float dash=step(mod(s,12.),4.5);ln+=(band(X,-3.5,.075)+band(X,0.,.075)+band(X,3.5,.075))*dash;ln=clamp(ln,0.,1.)*wear;al=mix(al,X<-6.?vec3(.42,.27,.035):vec3(.43,.44,.45),ln*.9);
  // Cat's eyes answer the headlights.
  vec2 ce=vec2(abs(mod(X+7.,3.5)-1.75)-1.75,mod(s+4.,12.)-6.);float cat=smoothstep(.075,.04,abs(ce.x))*smoothstep(.09,.05,abs(ce.y))*step(abs(X),7.2);al=mix(al,vec3(.35),cat);em+=cat*beams(vW,vec3(0,1,0))*(X<-6.?vec3(1.,.6,.1):vec3(1.))*28.;
  // Water: low ground and wheel tracks fill first, stones poke out.
  float lvl=smoothstep(.36,.66,B.r*.75+mac*.3+wheel*.07+smoothstep(6.6,9.6,abs(X))*.2+B.g*.15);wet=mix(.5,1.,smoothstep(.0,.35,lvl*1.25-A.a*.45));float pud=smoothstep(.55,.95,lvl)*smoothstep(1.02,.55,A.a+.25-lvl*.3);wet=max(wet,pud);ro=mix(.36,.05,pud)+.12*(1.-wet)+ln*.1;al*=mix(1.,.55,wet);
  nrm=(A.rg*2.-1.)*mix(1.,.05,pud)*mix(1.,.0,smoothstep(12.,70.,D));
  if(D<30.){vec2 rp=vec2(x,s)*2.6;for(int i=0;i<2;i++){vec2 q=rp+float(i)*7.7,id=floor(q);float t=fract(uW.y*1.4+h21(id)*7.);vec2 c=q-id-.5-(vec2(h21(id+3.),h21(id+5.))-.5)*.4;float d=length(c);float w=sin((d-t*.45)*46.)*smoothstep(.05,.0,abs(d-t*.45))*(1.-t);nrm+=c/max(d,.01)*w*.9*pud*smoothstep(30.,8.,D);}}
  gr=1.;
 }else{float n=fbm(vec2(x*.35,s*.35)),g=ns(vec2(x*6.,s*6.)),ad=smoothstep(120.,8.,D);al=mix(vec3(.012,.018,.008),vec3(.03,.028,.016),n)*(.6+.7*mix(.5,g,ad));if(x<-10.&&x>-12.)al=vec3(.045);if(x>10.&&x<11.6)al=mix(vec3(.04,.037,.034),al,.4);}
 vec3 N=normalize(vec3(nrm.x*.5,1.,nrm.y*.5));
 vec3 di=skyBase(vec3(0,1,0))*.6+skyBase(normalize(vec3(uSun.x,.25,uSun.z)))*.25+lamps(vW,N)+beams(vW,N)*1.35+siren(vW)*.5;vec3 c=al*di;
 if(gr>0.){vec2 uv=gl_FragCoord.xy/uRes;vec2 of=nrm*vec2(.016,.05)*(.4+.6*smoothstep(60.,4.,D));float lod=ro*9.,sp=ro*.2+.002;vec3 r=vec3(0);float w=0.;for(int i=-TAPS;i<TAPS+1;i++){float fi=float(i)*3./float(TAPS),k=exp(-fi*fi*.18);r+=min(textureLod(uRef,uv+of+vec2(0,fi*sp*.6),lod).rgb,vec3(22))*k;w+=k;}r/=w;
  float nv=max(dot(N,V),0.),f=.025+.975*pow(1.-nv,5.);c=c*(1.-f)+r*f*mix(.55,1.25,wet);c+=lampSpec(vW,N,V,max(ro,.16))*f*.5*wet;}
 c+=em;c=fog(c,-V,D);o=vec4(c,blurAt(D,SPEED));}`;
const AO_V = COMMON + `layout(location=3)in vec4 iA;uniform vec2 uHalf;uniform float uLen;out vec2 vQ;void main(){vec2 q=vec2(gl_VertexID%2==0?-1.:1.,gl_VertexID<2?-1.:1.);vQ=q*(uHalf+.55);vec2 p=vQ;float c=cos(iA.w),s=sin(iA.w);p=mat2(c,-s,s,c)*p;if(uLen>0.){vec3 l=lampAt(iA.xyz,0,0)-iA.xyz;p-=l.xz/l.y*uLen;}gl_Position=uVP*vec4(bend(vec3(iA.x+p.x,.012,iA.z+p.y)),1);gl_Position.z-=.0004*gl_Position.w;}`;
const AO_F = `#version 300 es
precision highp float;in vec2 vQ;uniform vec2 uHalf;uniform float uLen;out vec4 o;void main(){vec2 d=abs(vQ)-uHalf+.12;float k=length(max(d,0.))+min(max(d.x,d.y),0.);float a=smoothstep(.6,-.3,k);o=vec4(vec3(1.-a*(uLen>0.?.42:.95)),1);}`;
const GLOW_V = COMMON + `layout(location=0)in vec4 gA;layout(location=1)in vec4 gB;out vec2 vQ;out vec3 vC;out float vY;flat out float vK;uniform vec2 uT;
void main(){vec2 q=vec2(gl_VertexID%2==0?-1.:1.,gl_VertexID<2?-1.:1.);vQ=q;vec3 w=gA.xyz;w.y*=uPl.z;vec4 c=uVP*vec4(bend(w),1);float D=max(c.w,.1),k=gB.w;float s=gA.w;if(k<.5)s*=1.+D*.011;else if(k<1.5)s=max(s,D*.0011);c.xy+=q*s/uT;c.z-=k<.5?.35*c.w/max(D,1.)*.02:0.;gl_Position=c;float f=exp(-D*.0016);vC=gB.rgb*f;vK=k;vY=gA.y+q.y*gA.w;if(D<(k>.5&&k<1.5?2.2:.4))gl_Position=vec4(2,2,2,1);}`;
const GLOW_F = `#version 300 es
precision highp float;in vec2 vQ;in vec3 vC;in float vY;flat in float vK;out vec4 o;void main(){float r=dot(vQ,vQ);if(r>1.)discard;float a=vK>1.5?pow(1.-r,2.)*smoothstep(0.,.75,vY):vK>.5?pow(1.-r,1.5):(pow(1.-sqrt(r),5.)*.34+exp(-r*110.)*1.2);o=vec4(vC*a,0);}`;
// Rain: streaks in a box that travels with the camera, lit by whatever lamp is close.
const RAIN_V = COMMON + `out vec2 vQ;out float vA;uniform vec2 uT;float h1(float n){return fract(sin(n*127.1)*43758.5453);}
void main(){float i=float(gl_InstanceID);vec3 sz=vec3(22.,9.,30.),v=vec3(-.8,-11.,-SPEED);vec3 p=vec3(h1(i),h1(i+.3),h1(i+.7))*sz;p+=vec3(v.x*uW.y,v.y*uW.y*(.9+.2*h1(i+.9)),0.);p.z-=mod(ROAD,3000.);p-=vec3(uCam.x,0.,uCam.z);p=mod(p,sz)-vec3(sz.x*.5,0.,0.)+vec3(uCam.x,0.,uCam.z);
 vec3 q=p-normalize(v)*(.25+min(SPEED*.008,.55));vec4 a=uVP*vec4(p,1),b=uVP*vec4(q,1);int k=gl_VertexID;vec2 d=normalize(b.xy/max(b.w,.1)-a.xy/max(a.w,.1)+1e-5);vec4 c=k<2?a:b;float sd=k%2==0?-1.:1.;c.xy+=vec2(-d.y,d.x*uRes.x/uRes.y)*sd*.0011*c.w;gl_Position=c;if(min(a.w,b.w)<.6)gl_Position=vec4(2,2,2,1);
 vQ=vec2(sd,k<2?0.:1.);vec3 l=lamps(p,vec3(0,1,0));vA=(.035+l.g*.05+(p.z>3.?beams(p,vec3(0,1,0)).g*.12:0.))*smoothstep(.6,2.5,a.w);}`;
const RAIN_F = `#version 300 es
precision highp float;in vec2 vQ;in float vA;out vec4 o;void main(){o=vec4(vec3(.75,.85,1.)*vA*(1.-abs(vQ.x))*(1.-vQ.y),0);}`;
const POST = `#version 300 es
precision highp float;in vec2 vP;out vec4 o;uniform sampler2D uA,uB,uC;uniform vec2 uPx;uniform vec4 uQ;
`;
const BLUR_F = POST + `void main(){vec2 u=vP*.5+.5;vec4 c=texture(uA,u);vec2 d=(u-uQ.xy)*min(c.a*uQ.z,.1);if(c.a<.004){o=c;return;}float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);vec3 s=c.rgb;float w=1.;for(int i=0;i<STEPS;i++){float t=(float(i)+j)/float(STEPS)-.5;vec4 q=texture(uA,u+d*t);float k=q.a<.004?0.:1.;s+=q.rgb*k;w+=k;}o=vec4(s/w,c.a);}`;
const DOWN_F = POST + `void main(){vec2 u=vP*.5+.5;vec3 s=vec3(0);float w=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec3 c=min(texture(uA,u+vec2(x,y)*uPx*1.2).rgb,vec3(30));if(uQ.x>.5){float l=max(c.r,max(c.g,c.b));c*=max(l-.6,0.)/max(l,1e-4);c/=1.+l*.05;}float k=(x==0?2.:1.)*(y==0?2.:1.);s+=c*k;w+=k;}o=vec4(s/w,1);}`;
const UP_F = POST + `void main(){vec2 u=vP*.5+.5;vec3 s=vec3(0);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)s+=texture(uA,u+vec2(x,y)*uPx*1.1).rgb*((x==0?2.:1.)*(y==0?2.:1.)/16.);o=vec4(s*uQ.x,1);}`;
const END_F = POST + `uniform vec3 uE;vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec2 u=vP*.5+.5;vec2 c=u-.5;float r=dot(c,c);float ca=.0009+uQ.y*.002;vec3 h=vec3(texture(uA,u-c*ca).r,texture(uA,u).g,texture(uA,u+c*ca).b);vec3 b=texture(uB,u).rgb;
 vec3 st=vec3(0);for(int i=-6;i<7;i++){float f=float(i);st+=texture(uC,u+vec2(f*.022,0)).rgb*exp(-f*f*.07);}h+=b*.13+st*vec3(.35,.6,1.)*.011;
 h*=uQ.x*(1.-r*.85);h=aces(h);float l=dot(h,vec3(.3,.59,.11));h+=mix(vec3(-.004,.004,.013),vec3(.012,.004,-.008),smoothstep(.05,.6,l))*(1.-l);h=pow(max(h,0.),vec3(1./2.2));h=mix(h,h*h*(3.-2.*h),.42);h=mix(vec3(dot(h,vec3(.3,.59,.11))),h,1.1-uQ.w*.75);h+=(fract(sin(dot(gl_FragCoord.xy+uQ.z*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.02;o=vec4(h,1);}`;

class Gfx {
  constructor(cv, meshes, signs, art) {
    const g = this.g = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.KEEP });
    if (!g) throw new Error('webgl2');
    this.cv = cv; this.scale = 1;
    this.hdr = !!(g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float'));
    g.getExtension('OES_texture_float_linear');
    this.p = { ao: this.prog(AO_V, AO_F), glow: this.prog(GLOW_V, GLOW_F), rain: this.prog(RAIN_V, RAIN_F), tar: this.prog(QUAD_V, TAR_F), down: this.prog(QUAD_V, DOWN_F), up: this.prog(QUAD_V, UP_F), end: this.prog(QUAD_V, END_F) };
    this.tier(2);
    this.none = g.createVertexArray();
    this.ibuf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.ibuf); g.bufferData(g.ARRAY_BUFFER, NMESH * CAP * ISZ * 4, g.DYNAMIC_DRAW);
    meshes[10] = treeMesh();
    this.m = meshes.map((m, k) => this.mesh(m, k));
    this.car = art.map((m) => this.mesh(m, 14));
    this.bar = this.mesh(barMesh(), 14); this.plate = this.mesh(plateMesh(), 14); this.kits = [null, 1, 2, 3].map((k) => k && this.mesh(kitMesh(k), 14));
    this.leaf = this.picture(paintLeaves());
    this.gbuf = g.createBuffer(); this.gv = g.createVertexArray(); g.bindVertexArray(this.gv); g.bindBuffer(g.ARRAY_BUFFER, this.gbuf); g.bufferData(g.ARRAY_BUFFER, GCAP * GSZ * 4, g.DYNAMIC_DRAW);
    for (let k = 0; k < 2; k++) { g.enableVertexAttribArray(k); g.vertexAttribPointer(k, 4, g.FLOAT, false, 32, k * 16); g.vertexAttribDivisor(k, 1); }
    this.signs = signs.map((c) => this.paintSign(c)); this.sign = this.signs[0];
    this.tar = [0, 1].map((k) => this.bake(k));
  }
  // 2 high, 1 medium, 0 low: fewer lamp rows, reflection taps and blur steps, less antialiasing.
  tier(q) {
    if (this.q === q) return; const g = this.g, d = `#define ROWS ${q ? 2 : 1}\n#define TAPS ${q + 1}\n#define STEPS ${[6, 9, 13][q]}\n`;
    for (const k of ['sky', 'obj', 'mir', 'road', 'blur']) if (this.p[k]) g.deleteProgram(this.p[k].p);
    Object.assign(this.p, { sky: this.prog(QUAD_V, SKY_F, d), obj: this.prog(OBJ_V, OBJ_F, d), mir: this.prog(OBJ_V, OBJ_F, '#define ROWS 1\n#define CHEAP\n'), road: this.prog(ROAD_V, ROAD_F, d), blur: this.prog(QUAD_V, BLUR_F, d) });
    this.q = q; this.w = 0;
  }
  prog(v, f, defs) {
    const g = this.g, p = g.createProgram(), put = (s) => defs ? s.replace('#version 300 es\n', '#version 300 es\n' + defs) : s;
    for (const [t, s] of [[g.VERTEX_SHADER, put(v)], [g.FRAGMENT_SHADER, put(f)]]) { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(q) + s.slice(-300)); g.attachShader(p, q); }
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = g.getUniformLocation(p, n); }
    return { p, u };
  }
  mesh(m, k) {
    const g = this.g, a = g.createVertexArray(), b = g.createBuffer(), e = g.createBuffer();
    g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, m.v, g.STATIC_DRAW);
    [[3, 0], [3, 12], [2, 24]].forEach(([n, o], i) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 32, o); });
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, e); g.bufferData(g.ELEMENT_ARRAY_BUFFER, m.i, g.STATIC_DRAW);
    if (k < NMESH) { g.bindBuffer(g.ARRAY_BUFFER, this.ibuf); for (let i = 0; i < 4; i++) { g.enableVertexAttribArray(3 + i); g.vertexAttribPointer(3 + i, 4, g.FLOAT, false, 64, k * CAP * 64 + i * 16); g.vertexAttribDivisor(3 + i, 1); } }
    else { g.vertexAttrib4f(3, 0, 0, 0, 0); }
    return { a, n: m.i.length, solid: m.solid === undefined ? m.i.length : m.solid };
  }
  picture(c) { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, c); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); return t; }
  bake(k) {
    const g = this.g, n = 1024, t = g.createTexture(), f = g.createFramebuffer(), p = this.p.tar;
    g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 11, g.RGBA8, n, n); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
    g.viewport(0, 0, n, n); g.disable(g.DEPTH_TEST); g.disable(g.BLEND); g.useProgram(p.p); g.uniform1f(p.u.uK, k); g.bindVertexArray(this.none); g.drawArrays(g.TRIANGLES, 0, 3); g.deleteFramebuffer(f);
    g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); const x = g.getExtension('EXT_texture_filter_anisotropic'); if (x) g.texParameterf(g.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t;
  }
  // Draws `n` copies of mesh `m` using the instances of slot `k` from `first` on.
  many(m, k, first, n, from, count) {
    const g = this.g; if (n <= 0) return; g.bindVertexArray(m.a); g.bindBuffer(g.ARRAY_BUFFER, this.ibuf);
    for (let i = 0; i < 4; i++) { g.enableVertexAttribArray(3 + i); g.vertexAttribPointer(3 + i, 4, g.FLOAT, false, 64, (k * CAP + first) * 64 + i * 16); g.vertexAttribDivisor(3 + i, 1); }
    g.drawElementsInstanced(g.TRIANGLES, count === undefined ? m.n : count, g.UNSIGNED_INT, (from || 0) * 4, n);
  }
  paintSign(c) { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.SRGB8_ALPHA8, g.RGBA, g.UNSIGNED_BYTE, c); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); const x = g.getExtension('EXT_texture_filter_anisotropic'); if (x) g.texParameterf(g.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; }
  tex(w, h, mip) {
    const g = this.g, t = g.createTexture(), f = g.createFramebuffer();
    g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, this.hdr ? g.RGBA16F : g.RGBA8, w, h);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  }
  size(W, H) {
    const g = this.g, w = Math.max(320, Math.round(W * this.scale)), h = Math.max(180, Math.round(H * this.scale));
    if (this.w === w && this.h === h) return;
    this.cv.width = w; this.cv.height = h; this.w = w; this.h = h;
    for (const x of this.all || []) { if (x.t) g.deleteTexture(x.t); g.deleteFramebuffer(x.f); if (x.c) g.deleteRenderbuffer(x.c); if (x.d) g.deleteRenderbuffer(x.d); }
    const rb = (fmt, w2, h2, n) => { const r = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, r); n ? g.renderbufferStorageMultisample(g.RENDERBUFFER, n, fmt, w2, h2) : g.renderbufferStorage(g.RENDERBUFFER, fmt, w2, h2); return r; };
    const col = this.hdr ? g.RGBA16F : g.RGBA8, top = [0, 2, 4][this.q], rd = [4, 3, 2][this.q], sm = this.hdr ? (g.getInternalformatParameter(g.RENDERBUFFER, col, g.SAMPLES) || [0])[0] : 4;
    const ms = this.ms = { f: g.createFramebuffer(), c: rb(col, w, h, Math.min(sm, top)), d: rb(g.DEPTH_COMPONENT24, w, h, Math.min(sm, top)) };
    g.bindFramebuffer(g.FRAMEBUFFER, ms.f); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, ms.c); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, ms.d);
    this.a = this.tex(w, h); this.b = this.tex(w, h);
    this.rf = this.tex(w / rd | 0, h / rd | 0, true); this.rf.d = rb(g.DEPTH_COMPONENT24, w / rd | 0, h / rd | 0, 0); g.bindFramebuffer(g.FRAMEBUFFER, this.rf.f); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, this.rf.d);
    this.bl = []; for (let k = 1; k < 7 && (h >> k) > 6; k++) this.bl.push(this.tex(w >> k, h >> k));
    this.all = [ms, this.a, this.b, this.rf, ...this.bl];
  }
  use(p, o, mir, w, h) {
    const g = this.g, u = p.u; g.useProgram(p.p);
    if (u.uVP) g.uniformMatrix4fv(u.uVP, false, o.subarray(0, 16)); if (u.uCam) g.uniform3f(u.uCam, o[16], o[17], o[18]);
    if (u.uBx) g.uniform3fv(u.uBx, o.subarray(20, 29)); if (u.uBy) g.uniform3fv(u.uBy, o.subarray(29, 35)); if (u.uSun) g.uniform3fv(u.uSun, o.subarray(36, 39));
    if (u.uW) g.uniform4f(u.uW, o[39], o[40], o[41], o[42]); if (u.uNit) g.uniform1f(u.uNit, o[49]); if (u.uPl) g.uniform4f(u.uPl, o[96], o[97], mir, o[44]); if (u.uCop) g.uniform4fv(u.uCop, o.subarray(100, 108)); if (u.uRes) g.uniform2f(u.uRes, w, h);
    return u;
  }
  tex2(unit, t, u) { const g = this.g; g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t); g.uniform1i(u, unit); }
  scene(o, mir, w, h) {
    const g = this.g, ty = Math.tan(o[19] * .00872665), tx = ty * this.w / this.h, main = mir > 0;
    g.disable(g.BLEND); g.enable(g.DEPTH_TEST); g.depthMask(true); g.clearDepth(1); g.clear(g.DEPTH_BUFFER_BIT); g.depthFunc(g.LEQUAL);
    if (main) {
      const u = this.use(this.p.road, o, 1, w, h); this.tex2(0, this.rf.t, u.uRef); this.tex2(1, this.tar[0], u.uTa); this.tex2(2, this.tar[1], u.uTb);
      g.bindVertexArray(this.m[12].a); g.drawElements(g.TRIANGLES, this.m[12].n, g.UNSIGNED_INT, 0);
      const a = this.use(this.p.ao, o, 1, w, h); g.enable(g.BLEND); g.blendFuncSeparate(g.ZERO, g.SRC_COLOR, g.ZERO, g.ONE); g.depthMask(false);
      for (const len of [.75, 0]) for (let k = 0; k < 5; k++) if (o[64 + k]) { g.uniform1f(a.uLen, len); g.uniform2f(a.uHalf, HALFW[k] - (k ? 0 : .06), HALFL[k]); g.bindVertexArray(this.m[k].a); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, o[64 + k]); }
      g.disable(g.BLEND); g.depthMask(true);
    }
    const u = this.use(main ? this.p.obj : this.p.mir, o, mir, w, h); this.tex2(0, this.sign, u.uSign); this.tex2(1, this.leaf, u.uLeaf); g.uniform1f(u.uGlass, 0);
    const n0 = o[64], n5 = o[69], fine = main ? n0 * 4 : 0, body = this.car[main ? 0 : 1];
    for (let k = 1; k < NMESH; k++) { const n = o[64 + k]; if (!n || k === 5) continue; g.uniform1f(u.uKind, k); g.bindVertexArray(this.m[k].a); g.drawElementsInstanced(g.TRIANGLES, this.m[k].n, g.UNSIGNED_INT, 0, n); }
    g.uniform1f(u.uKind, 5); this.many(this.car[3], 5, 0, n5 - fine); this.many(this.car[2], 5, n5 - fine, fine);
    g.uniform1f(u.uKind, 0); this.many(body, 0, 0, n0, 0, body.solid); this.many(this.bar, 0, 0, n0 - 1); this.many(this.plate, 0, 0, n0); const kit = this.kits[o[98] | 0]; if (kit) this.many(kit, 0, n0 - 1, 1);
    if (!main) this.many(body, 0, 0, n0, body.solid, body.n - body.solid);
    g.uniform1f(u.uKind, 13); g.bindVertexArray(this.m[13].a);
    g.vertexAttrib4f(3, 0, 0, 0, 0); g.vertexAttrib4f(4, 1, 1, 1, 0); g.vertexAttrib4f(5, 0, 0, 0, 0); g.vertexAttrib4f(6, 0, 0, 0, 0);
    g.drawElements(g.TRIANGLES, this.m[13].n, g.UNSIGNED_INT, 0);
    const s = this.use(this.p.sky, o, mir, w, h), v = o;
    g.uniform3f(s.uR, v[0] * tx * tx, v[4] * tx * tx, v[8] * tx * tx); g.uniform3f(s.uU, v[1] * ty * ty, v[5] * ty * ty, v[9] * ty * ty); g.uniform3f(s.uF, v[3], v[7], v[11]);
    g.bindVertexArray(this.none); g.drawArrays(g.TRIANGLES, 0, 3);
    g.enable(g.BLEND); g.depthMask(false);
    if (main) { const q = this.use(this.p.obj, o, 1, w, h); g.uniform1f(q.uKind, 0); g.uniform1f(q.uGlass, 1); g.blendFuncSeparate(g.ONE, g.ONE_MINUS_SRC_ALPHA, g.ZERO, g.ONE); this.many(body, 0, 0, n0, body.solid, body.n - body.solid); }
    g.blendFuncSeparate(g.ONE, g.ONE, g.ZERO, g.ONE);
    if (o[63]) { const q = this.use(this.p.glow, o, mir, w, h); g.uniform2f(q.uT, tx, ty); g.bindVertexArray(this.gv); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, o[63]); }
    if (main) { this.use(this.p.rain, o, 1, w, h); g.bindVertexArray(this.none); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, 500 + this.q * 500); }
    g.depthMask(true); g.disable(g.BLEND);
  }
  pass(p, a, out, q, b) {
    const g = this.g; g.bindFramebuffer(g.FRAMEBUFFER, out ? out.f : null); g.viewport(0, 0, out ? out.w : this.w, out ? out.h : this.h); g.useProgram(p.p);
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, a.t); g.uniform1i(p.u.uA, 0); if (b) { g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, b.t); g.uniform1i(p.u.uB, 1); }
    if (p.u.uPx) g.uniform2f(p.u.uPx, 1 / a.w, 1 / a.h); if (p.u.uQ) g.uniform4f(p.u.uQ, q[0], q[1], q[2], q[3]);
    g.bindVertexArray(this.none); g.drawArrays(g.TRIANGLES, 0, 3);
  }
  draw(o) {
    const g = this.g, w = this.w, h = this.h;
    g.bindBuffer(g.ARRAY_BUFFER, this.ibuf);
    for (let k = 0; k < NMESH; k++) if (o[64 + k]) g.bufferSubData(g.ARRAY_BUFFER, k * CAP * 64, o, IO + k * CAP * ISZ, o[64 + k] * ISZ);
    g.bindBuffer(g.ARRAY_BUFFER, this.gbuf); if (o[63]) g.bufferSubData(g.ARRAY_BUFFER, 0, o, GO, o[63] * GSZ);
    g.bindFramebuffer(g.FRAMEBUFFER, this.rf.f); g.viewport(0, 0, this.rf.w, this.rf.h); this.scene(o, -1, this.rf.w, this.rf.h);
    g.bindTexture(g.TEXTURE_2D, this.rf.t); g.generateMipmap(g.TEXTURE_2D);
    g.bindFramebuffer(g.FRAMEBUFFER, this.ms.f); g.viewport(0, 0, w, h); this.scene(o, 1, w, h);
    g.bindFramebuffer(g.READ_FRAMEBUFFER, this.ms.f); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, this.a.f); g.blitFramebuffer(0, 0, w, h, 0, 0, w, h, g.COLOR_BUFFER_BIT, g.NEAREST);
    g.disable(g.DEPTH_TEST); g.disable(g.BLEND);
    // Speed blur pulls away from the point the road runs to.
    const z = 400, cx = o[8] * z + o[12], cy = o[9] * z + o[13] + o[5] * o[17] * .6, cw = o[11] * z + o[15];
    this.pass(this.p.blur, this.a, this.b, [cx / cw * .5 + .5, cy / cw * .5 + .5, (.26 + o[44] * .18) * (o[55] === 1 ? 1 : .35), 0]);
    let src = this.b; this.bl.forEach((t, k) => { this.pass(this.p.down, src, t, [k === 0 ? 1 : 0, 0, 0, 0]); src = t; });
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); for (let k = this.bl.length - 1; k > 0; k--) this.pass(this.p.up, this.bl[k], this.bl[k - 1], [.9, 0, 0, 0]); g.disable(g.BLEND);
    const e = this.p.end; g.useProgram(e.p); g.uniform3f(e.u.uE, o[55] === 1 ? 1 : .5, o[41] / 80, 0); this.tex2(2, (this.bl[2] || this.bl[0]).t, e.u.uC);
    this.pass(e, this.b, null, [1.35 + o[39] * .75, o[44] + o[45] * 1.5, o[40] % 97, o[55] === 2 ? 1 : 0], this.bl[0]);
  }
}

// ---- Artwork that is not in the brains ----
// Unpacks art/car.bin: body, simple body, wheel, simple wheel. Columns are delta coded; see tools/car.mjs.
function unpackCar(b) {
  const dv = new DataView(b), u8 = new Uint8Array(b), n = dv.getUint32(0, true), out = []; let p = 4 + n * 12;
  for (let k = 0; k < n; k++) {
    const nv = dv.getUint32(4 + k * 12, true), ni = dv.getUint32(8 + k * 12, true), v = new Float32Array(nv * 8), i = new Uint32Array(ni);
    for (let j = 0; j < 3; j++, p += nv * 2) for (let q = 0, a = 0; q < nv; q++) { const z = u8[p + q] | u8[p + nv + q] << 8; a += (z >>> 1) ^ -(z & 1); v[q * 8 + j] = a / 6000; }
    for (let j = 3; j < 6; j++, p += nv) for (let q = 0, a = 0; q < nv; q++) { a = (a + u8[p + q]) << 24 >> 24; v[q * 8 + j] = a / 127; }
    for (let q = 0; q < nv; q++) { v[q * 8 + 6] = u8[p + q]; v[q * 8 + 7] = u8[p + nv + q] / 255; } p += nv * 2;
    for (let q = 0, top = 0; q < ni; q++) { const x = top - (u8[p + q] | u8[p + ni + q] << 8 | u8[p + ni * 2 + q] << 16); if (x === top) top++; i[q] = x; } p += ni * 3;
    out.push({ v, i, solid: dv.getUint32(12 + k * 12, true) });
  }
  return out;
}
const done = (m) => ({ v: new Float32Array(m.v), i: new Uint32Array(m.i) });
function barMesh() { const m = new Mesh(); m.box(-.62, 1.055, -.36, .62, 1.15, -.18, 49); for (let k = 7; k < m.v.length; k += 8) m.v[k] = 1; return done(m); }
// Aero parts, one set per car: a rally wing with a roof scoop, a track wing with a splitter, and a discreet lip.
function kitMesh(k) {
  const m = new Mesh(), wing = (y, z, w, d, t) => { m.face(-w, y, z - d, -w, y + t * .4, z, w, y + t * .4, z, w, y, z - d, 31, 1); m.face(w, y - t, z - d, w, y - t * .2, z, -w, y - t * .2, z, -w, y - t, z - d, 31, 1); m.face(w, y - t, z - d, -w, y - t, z - d, -w, y, z - d, w, y, z - d, 31, 1); m.face(-w, y - t * .2, z, w, y - t * .2, z, w, y + t * .4, z, -w, y + t * .4, z, 31, 1); };
  if (k === 1) { wing(1.1, -1.66, .72, .3, .035); for (const s of [-1, 1]) { m.box(s * .73 - .012, .94, -2.0, s * .73 + .012, 1.13, -1.64, 31); m.box(s * .4 - .015, .84, -1.86, s * .4 + .015, 1.08, -1.74, 31); } m.box(-.16, 1.04, -.3, .16, 1.1, .02, 31); }
  if (k === 2) { wing(1.27, -1.74, .92, .34, .04); for (const s of [-1, 1]) { m.box(s * .93 - .012, 1.08, -2.14, s * .93 + .012, 1.34, -1.7, 31); m.box(s * .5 - .014, .84, -1.98, s * .5 + .014, 1.26, -1.84, 31); m.box(s * .86 - .06, .33, 1.52, s * .86 + .06, .345, 1.74, 31); } m.box(-.86, .14, 1.55, .86, .165, 2.1, 31); m.box(-.95, .17, -.75, -.88, .23, .75, 31); m.box(.88, .17, -.75, .95, .23, .75, 31); }
  if (k === 3) { wing(.985, -1.84, .62, .16, .03); }
  for (let q = 7; q < m.v.length; q += 8) m.v[q] = 1; return done(m);
}
function plateMesh() { const m = new Mesh(); m.face(-.2, .262, -2.035, -.2, .365, -2.035, .2, .365, -2.035, .2, .262, -2.035, 46, 1); return done(m); }
// Trunk, branches and leafy cards around the crown.
function treeMesh() {
  const m = new Mesh(); let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  m.bar(0, 0, .12, 3.4, 0, 0, .17, 1, 7);
  for (let b = 0; b < 7; b++) { const a = b / 7 * 6.283 + r(), l = 1.2 + r() * 1.3, z = Math.sin(a) * l, x = Math.cos(a) * l; m.bar(.1, 2.2 + r(), x, 4 + r() * 1.6, 0, z, .055, 1, 4); }
  for (let k = 0; k < 74; k++) {
    const a = r() * 6.283, q = Math.acos(1 - r() * 1.75), l = 1.1 + Math.sqrt(r()) * 1.7, n = [Math.sin(q) * Math.cos(a), Math.cos(q), Math.sin(q) * Math.sin(a)], c = [n[0] * l, 5 + n[1] * l * .95, n[2] * l], w = .85 + r() * .75, t = r() * 6.283, y = (r() - .5) * 1.5;
    const U = [Math.cos(t) * Math.cos(y), Math.sin(y), Math.sin(t) * Math.cos(y)], V = [-Math.cos(t) * Math.sin(y), Math.cos(y), -Math.sin(t) * Math.sin(y)], f = m.v.length / 8;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j], e) => m.vert(c[0] + (U[0] * i + V[0] * j) * w, c[1] + (U[1] * i + V[1] * j) * w, c[2] + (U[2] * i + V[2] * j) * w, n[0], n[1] + .25, n[2], 12, e)); m.quad(f, f + 1, f + 2, f + 3);
  }
  return done(m);
}
function paintLeaves() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  x.strokeStyle = '#2a2218'; for (let k = 0; k < 16; k++) { const a = r() * 6.283; x.lineWidth = 1 + r() * 3; x.beginPath(); x.moveTo(256, 256); x.quadraticCurveTo(256 + Math.cos(a) * 90, 256 + Math.sin(a) * 90 - 20, 256 + Math.cos(a + .3) * 200, 256 + Math.sin(a + .3) * 200); x.stroke(); }
  for (let k = 0; k < 900; k++) { const a = r() * 6.283, l = Math.sqrt(r()) * 226 * (.78 + .22 * Math.sin(a * 5)), w = 5 + r() * 6, h = w * (2 + r()); x.save(); x.translate(256 + Math.cos(a) * l, 256 + Math.sin(a) * l); x.rotate(a + (r() - .5) * 2); const g = 60 + r() * 95; x.fillStyle = `rgb(${g * .62 | 0},${g | 0},${g * .34 | 0})`; x.beginPath(); x.ellipse(0, 0, h, w * .55, 0, 0, 6.283); x.fill(); x.restore(); }
  return c;
}
