#version 330
// The XT sculptor's tools: shapes as distances, and the light on dark olive armour, black cast steel, silver, gun barrels, steel teeth and red lamps. One unit is one
// of the game's interface pixels; x goes right, y down, z towards the eye. A part gives `vec3 map(vec3 p)`: how far its nearest thing is, what
// that is made of, and one more number for that (how far along a pipe, which light a lamp has).
uniform vec2 size;      // of the part, in units
uniform vec2 from;      // this tile's corner, in units
uniform float unit;     // one sample, in units
uniform float awake;    // 1: the engine runs
uniform vec3 tint;      // the colour of a sign
uniform vec3 paint;     // of the armour
uniform sampler2D pic;  // how far each place is from a drawn outline (signs, letters)
layout(location=0) out vec4 colour;
layout(location=1) out vec4 light;
const float STEEL=1.,CHROME=2.,PAINT=3.,BLACK=4.,PIT=5.,HEAT=6.,GOLD=7.,LAMP=8.,PLASMA=9.,TINT=10.,CREAM=11.,GUARD=12.,CAST=13.,IRON=14.;
const vec3 FAR=vec3(1e3,1.,0.);
#define sat(x) clamp(x,0.,1.)
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s/.9375;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
vec3 U(vec3 a,vec3 b){return a.x<b.x?a:b;}
vec3 U(vec3 a,float d,float m){return a.x<d?a:vec3(d,m,0.);}
vec3 U(vec3 a,float d,float m,float w){return a.x<d?a:vec3(d,m,w);}
#ifdef NOPIT
vec3 hollow(float d){return vec3(1e3,PIT,0.);}
#else
vec3 hollow(float d){return vec3(d,PIT,0.);}
#endif
float ball(vec3 p,float r){return length(p)-r;}
float egg(vec3 p,vec3 r){float k=length(p/r),q=length(p/(r*r));return k*(k-1.)/max(q,1e-4);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float rect(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float bar(vec3 p,vec3 a,vec3 b,float ra,float rb){vec3 ba=b-a,pa=p-a;float t=sat(dot(pa,ba)/dot(ba,ba));return length(pa-ba*t)-mix(ra,rb,t);}
// a round rod from a to b with straight ends: how far, and where along it (0 to 1, more or less beyond)
vec2 rod(vec3 p,vec3 a,vec3 b,float ra,float rb,float soft){vec3 w=b-a;float l=length(w);w/=l;float t=dot(p-a,w),r=length(p-a-w*t);vec2 q=vec2(r-mix(ra,rb,sat(t/l)),max(-t,t-l))+soft;return vec2(length(max(q,0.))+min(max(q.x,q.y),0.)-soft,t/l);}
// a curve a, b, c: how far it is, and where on it
vec2 curve(vec3 pos,vec3 A,vec3 B,vec3 C){vec3 a=B-A,b=A-2.*B+C,c=a*2.,d=A-pos;if(dot(b,b)<1e-4)b+=vec3(.02,.01,0.);float kk=1./dot(b,b),kx=kk*dot(a,b),ky=kk*(2.*dot(a,a)+dot(d,b))/3.,kz=kk*dot(d,a),p=ky-kx*kx,q=kx*(2.*kx*kx-3.*ky)+kz,h=q*q+4.*p*p*p;vec2 res;
 if(h>=0.){h=sqrt(h);vec2 x=(vec2(h,-h)-q)/2.;vec2 uv=sign(x)*pow(abs(x),vec2(1./3.));float t=sat(uv.x+uv.y-kx);vec3 w=d+(c+b*t)*t;res=vec2(dot(w,w),t);}
 else{float z=sqrt(-p),v=acos(clamp(q/(p*z*2.),-1.,1.))/3.,m=cos(v),n=sin(v)*1.732050808;vec2 t=clamp(vec2(m+m,-n-m)*z-kx,0.,1.);vec3 w0=d+(c+b*t.x)*t.x,w1=d+(c+b*t.y)*t.y;float d0=dot(w0,w0),d1=dot(w1,w1);res=d0<d1?vec2(d0,t.x):vec2(d1,t.y);}
 return vec2(sqrt(res.x),res.y);}
// an outline made thick: how high, how round its shoulders
float thick(float d,float z,float high,float r){vec2 q=vec2(d,abs(z)-high)+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
// a groove along the line where d is 0
float groove(float shape,float d,float top,float w,float deep){return smax(shape,-(length(vec2(d,top/deep*w))-w),w*.7);}
void edge(vec2 p,vec2 a,vec2 b,inout float d,inout float s){vec2 e=b-a,w=p-a,k=w-e*sat(dot(w,e)/dot(e,e));d=min(d,dot(k,k));bvec3 c=bvec3(p.y>=a.y,p.y<b.y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;}
float quad(vec2 p,vec2 a,vec2 b,vec2 c,vec2 e){float d=1e9,s=1.;edge(p,a,b,d,s);edge(p,b,c,d,s);edge(p,c,e,d,s);edge(p,e,a,d,s);return s*sqrt(d);}
float five(vec2 p,vec2 a,vec2 b,vec2 c,vec2 e,vec2 f){float d=1e9,s=1.;edge(p,a,b,d,s);edge(p,b,c,d,s);edge(p,c,e,d,s);edge(p,e,f,d,s);edge(p,f,a,d,s);return s*sqrt(d);}
float six(vec2 p,vec2 a,vec2 b,vec2 c,vec2 e,vec2 f,vec2 g){float d=1e9,s=1.;edge(p,a,b,d,s);edge(p,b,c,d,s);edge(p,c,e,d,s);edge(p,e,f,d,s);edge(p,f,g,d,s);edge(p,g,a,d,s);return s*sqrt(d);}
// a box with its corners cut off; a regular hexagon standing on a point
float cut(vec2 p,vec2 b,float c){p=abs(p)-b;return max(max(p.x,p.y),(p.x+p.y+c)*.7071);}
float hexa(vec2 p,float r){p=abs(p);return max(p.x,p.x*.5+p.y*.866)-r*.866;}
// an outline as an armour plate, a little domed: how high, how wide its slanted edge
float plate(float d,float z,float high,float edge){z=abs(z);z+=.34*high*exp(min(d+edge,0.)*.42);return smax(smax(d,z-high,.15),(d+z-high+edge)*.7071,.32);}
// an outline as a cast plate with a soft round shoulder, `r` wide
float pad(float d,float z,float high,float r){float t=1.-sat(-d/r);return smax(d,(abs(z)-high+high*.55*t*t)*.8,.5);}
// an outline as a domed cast plate: the faces of `plate`, never higher than it, its slanted edge worn round
float dome(float d,float z,float high,float edge){z=abs(z);z+=.34*high*exp(min(d+edge,0.)*.34);float t=1.-sat(-d/(edge*1.5));return smax(smax(d,z-high,.15),(z-high+edge*1.02*t*t*(1.6-.6*t))*.74,.7);}
// a domed screw, with its slot
vec3 screw(vec3 o,vec3 p,vec3 at,float r,float turn){vec3 q=p-at;if(length(q)>r*3.)return o;float d=egg(q,vec3(r,r,r*.75));q.xy=rot(turn)*q.xy;d=max(d,-box(q-vec3(0,0,r*.8),vec3(r*.8,r*.16,r*.35),.02));return U(o,d,CHROME);}
// The iris of the XT hulls: `n` green blades that lie over each other, red light in the gaps, a red ring in the middle. `R` wide, the ring `core` wide.
vec3 iris(vec3 o,vec3 p,float R,float n,float core){float l=length(p.xy);if(l>R+3.||p.z>6.)return U(o,max(l-R,p.z-4.)+.4,GUARD);
 float s=6.28318/n,a=atan(p.y,p.x)-1.15*pow(l/R,.75),k=fract(a/s),h=-1.9+2.3*k;float gap=(k<.5?k:1.-k)*s*l;
 o=U(o,max(max((p.z-h)*.55,l-R),.42+R*.008-gap),PAINT);
 float x=hexa(p.xy,core);o=U(o,smax(plate(x,p.z,2.2,.9),-(x+core*.30),.3),STEEL,.35);o=U(o,plate(x+core*.38,p.z,1.6,.5),LAMP,1.);o=U(o,plate(x+core*.62,p.z,2.3,.6),STEEL,.75);
 return U(o,max(p.z+2.6,l-R),PLASMA,l/R);}
// an eye: a red lamp in a dark hollow
vec3 eye(vec3 o,vec3 p,vec3 at,float r){vec3 q=p-at;if(length(q)>r*3.+1.)return o;o=U(o,egg(q,vec3(r,r,r*.8)),LAMP,1.);return U(o,length(vec2(length(q.xy)-r*1.12,q.z*.8))-r*.22,BLACK);}
// a red lamp in a steel hood, as on every XT hull; b: half as wide and high
vec3 slit(vec3 o,vec3 p,vec3 at,vec2 b){vec3 q=p-at;if(length(q.xy)>b.x+b.y+5.)return o;float d=cut(q.xy,b+vec2(1.2,1.1),1.4);o=U(o,smax(plate(d,q.z,2.2,.8),-cut(q.xy,b,.6),.2),STEEL,.35);return U(o,plate(cut(q.xy,b,.6),q.z,1.3,.4),LAMP,1.);}
// The golden head of Tsunami XT from its side, looking left: 48 wide and 36 high, its forehead at the top. `s` times that size.
vec3 beast(vec3 o,vec3 w,float s){vec3 p=w/s;float far=rect(p.xy-vec2(24.,18.),vec2(25.,19.),2.);if(far>8.)return U(o,far*s,GUARD);vec2 q=p.xy;vec3 h=FAR;
 h=U(h,plate(six(q,vec2(9.,28.6),vec2(21.,24.6),vec2(30.,24.),vec2(39.,19.),vec2(33.,33.4),vec2(12.,35.4)),p.z,3.,1.2),STEEL,.6);
 float g=dot(q-vec2(19.6,28.),normalize(vec2(1.,-.28)));h.x=groove(h.x,g,p.z-3.,.35,1.);
 float sn=six(q,vec2(.6,17.),vec2(12.6,9.2),vec2(18.6,12.4),vec2(20.,22.6),vec2(9.,28.),vec2(3.,24.));float b=plate(sn,p.z-1.6,4.4,2.);
 float no=length((q-vec2(8.2,20.8))*mat2(.90,.42,-.42,.90)*vec2(.50,1.))-1.05;b=smax(b,-max(no,4.6-p.z),.3);h=U(h,b,GOLD);h=U(h,max(no,abs(p.z-3.6)-.6),BLACK);
 float ch=six(q,vec2(19.6,12.6),vec2(37.,11.6),vec2(41.,16.),vec2(34.,23.),vec2(26.,27.4),vec2(21.,23.4));float so=six(q,vec2(21.8,19.6),vec2(27.,15.2),vec2(38.,13.8),vec2(36.6,16.4),vec2(31.,20.4),vec2(25.6,23.));
 h=U(h,smax(plate(ch,p.z-1.2,3.8,1.4),-max(so,1.2-p.z),.5),GOLD);h=U(h,max(so-.3,abs(p.z-.6)-1.),BLACK);h=eye(h,p,vec3(27.6,18.9,2.8),2.9);
 h=U(h,plate(quad(q,vec2(10.4,11.4),vec2(19.6,5.6),vec2(25.,8.),vec2(14.,14.6)),p.z-3.4,3.8,1.),STEEL,.4);
 float br=six(q,vec2(17.4,8.4),vec2(26.,1.),vec2(46.6,2.6),vec2(47.6,6.),vec2(35.,13.4),vec2(21.,14.2));float w2=plate(br,p.z-3.2,4.6,2.2);float ho=length((q-vec2(41.6,5.2))*vec2(.55,1.))-.9;w2=smax(w2,-max(ho,6.6-p.z),.3);h=U(h,w2,GOLD);h=U(h,max(ho,abs(p.z-6.)-.5),BLACK);
 return U(o,vec3(h.x*s,h.yz).x,h.y,h.z);}
// The jaws of Striker XT, open, looking right; the mouth's corner at 0, 0. `l` long, `g` half the open mouth at its end, `k` teeth on each side
vec3 jaws(vec3 o,vec3 p,float l,float g,float k){vec2 q=vec2(p.x,abs(p.y));float back=g*.55;
 float e=six(q,vec2(-14.,0.),vec2(-10.,back+7.),vec2(3.,g+9.),vec2(l*.62,g+9.4),vec2(l,g+3.),vec2(l-1.,g));e=max(e,-quad(q,vec2(0.,-1.),vec2(3.,back+2.),vec2(l+3.,g),vec2(l+3.,-1.)));
 float b=dome(e,p.z,4.2,2.);b=groove(b,q.x-(q.y-g)*.5-1.5,p.z-4.,.34,1.);b=groove(b,q.x-l*.66+(q.y-g)*.4,p.z-4.,.3,.9);o=U(o,b,CAST);
 float s=(l-5.)/k,i=clamp(floor((q.x-3.5)/s),0.,k-1.),x=q.x-3.5-(i+.5)*s,y=mix(back+2.,g,sat(q.x/l)),t=y-q.y;float c=max((abs(x+t*.12)-s*.46*sat(1.-t/(s*.80)))*.7,max(-2.-t,t-s*.80));return U(o,smax(c,abs(p.z-.8)-2.*sat(1.-t/(s*.9)),.4)*.8,CREAM);}
// a piece of track along x, its pads `s` long, `h` half as high: a ridge across each pad with a corner in it
vec3 track(vec3 o,vec2 q,float z,float h,float s){float k=floor(q.x/s),x=q.x-(k+.5)*s;float d=cut(vec2(x,q.y),vec2(s*.46,h),.9);if(abs(q.y)>h+4.)return U(o,abs(q.y)-h,GUARD);o=U(o,plate(d,z,1.8,.5),STEEL,.80);float r=max(abs(x+abs(q.y)*.55-h*.28)-s*.13,abs(q.y)-h*.86);o=U(o,plate(r,z-1.,2.2,.5),STEEL,.25);return U(o,max(abs(q.y)-h*.7,abs(z+.8)-1.),BLACK);}
// golden plates that lie over each other like feathers, along x from 0 to l, y from 0 (straight) to the other edge, which goes from h0 to h1
vec3 scales(vec3 o,vec3 p,float l,float h0,float h1,float n,float lean){if(p.y>max(h0,h1)+4.||p.x<-4.||p.x>l+8.)return U(o,max(max(p.y-max(h0,h1),-p.x),p.x-l-4.),GUARD);float s=l/n,u=p.x-p.y*lean,k=clamp(floor(u/s),0.,n-1.);for(int i=-1;i<=0;i++){float j=k+float(i);if(j<0.)continue;float x=u-j*s,h=mix(h0,h1,(j+.5)/n);float d=max(max(-x-.4,x-s*1.10),max(-p.y,p.y-h+max(x-s*.55,0.)*.45));o=U(o,plate(d,p.z-1.5*(1.-x/s)+.6,2.,.8)*.85,GOLD);}return o;}
vec3 map(vec3 p);
#ifdef SPILL
vec3 spill(vec3 p,vec3 n);
#endif
float drawn(vec2 p,vec2 mid,float side){vec2 q=(p-mid)/side*24.;return texture(pic,clamp((q+14.)/28.,vec2(.002),vec2(.998))).r*side/24.;}

vec3 normalAt(vec3 p,float e){vec2 h=vec2(e,-e);return normalize(h.xyy*map(p+h.xyy).x+h.yyx*map(p+h.yyx).x+h.yxy*map(p+h.yxy).x+h.xxx*map(p+h.xxx).x+vec3(0,0,1e-5));}
float shade(vec3 p,vec3 l){float t=.35,s=1.;for(int i=0;i<18;i++){float d=map(p+l*t).x;s=min(s,8.*d/t);t+=clamp(d,.25,1.6);if(s<.01||t>16.)break;}return sat(s);}
float open(vec3 p,vec3 n){float o=0.,k=1.;for(int i=1;i<=5;i++){float h=.20*float(i*i)+.08;o+=(h-map(p+n*h).x)*k;k*=.62;}return sat(1.-.42*o);}
float bulge(vec3 p,vec3 n,float e){vec3 u=normalize(abs(n.z)<.95?cross(n,vec3(0,0,1)):vec3(1,0,0)),v=cross(n,u);float c=map(p).x;return (map(p+u*e).x+map(p-u*e).x+map(p+v*e).x+map(p-v*e).x-4.*c)/(e*e);}
// what the chrome mirrors: a bright sky over a dark road; and the same out of focus, for steel
vec3 sky(vec3 r){float u=-r.y+.10*r.x;vec3 top=mix(vec3(.97,.985,1.),vec3(.34,.41,.52),smoothstep(.14,.95,u)),low=mix(vec3(.050,.052,.070),vec3(.56,.52,.50),smoothstep(.04,.90,-u));vec3 c=mix(low,top,smoothstep(-.04,.10,u));c+=vec3(.9,.95,1.)*.5*smoothstep(.14,.06,abs(r.x+.62))*smoothstep(-.2,.1,u);return c;}
vec3 haze(vec3 r){float u=-r.y-.18*r.x;return mix(vec3(.105,.105,.112),vec3(.86,.89,.94),smoothstep(-.75,.85,u));}
// the black of a gun barrel, darker toward its mouth
vec3 blued(float t){return mix(vec3(.46,.47,.50),vec3(.17,.172,.185),smoothstep(.0,.45,sat(t)));}
vec3 bare(vec3 m){if(m.y>12.5)return m.y==CAST&&m.z>.5?vec3(.36,.37,.39):vec3(.085,.087,.098);return m.y==PAINT?paint*.62:(m.y==GOLD?vec3(.62,.38,.08):(m.y==CREAM?vec3(.50,.52,.55):(m.y==LAMP?vec3(1.,.16,.05):(m.y==PLASMA?vec3(.95,.14,.03)*awake:(m.y==TINT?tint*.6:(m.y==PIT||m.y==BLACK?vec3(.02):vec3(.24,.26,.30)))))));}
const vec3 L=vec3(-.47,-.70,.54),V=vec3(0,0,1);
vec4 lit(vec3 p,vec3 what,out vec3 glow){
 float m=what.y,w=what.z;glow=vec3(0);vec3 l=normalize(L),n=normalAt(p,.045);
 if(m==PLASMA){float r=w;vec3 c=mix(vec3(1.,.86,.50),vec3(1.,.30,.06),smoothstep(.15,.55,r));c=mix(c,vec3(.72,.03,.02),smoothstep(.55,1.,r)*.85);glow=mix(vec3(1.,.34,.08),vec3(.8,.05,.02),r);return vec4(mix(vec3(.018,.020,.028),c,awake),1.);}
 float sh=shade(p+n*.08,l),ao=open(p,n),d=dot(n,l),up=sat(-n.y*.8+.35),fr=pow(1.-sat(n.z),3.);vec3 r=reflect(-V,n),h=normalize(l+V);
 if(m==PIT)return vec4(vec3(.040,.043,.052)*(.30+.70*ao)*(.5+.5*sh),.92);
 if(m==BLACK){vec3 c=vec3(.045,.047,.056)*(.4+.9*sat(d)*sh)*ao+sky(r)*(.035+.25*fr)*ao;c+=vec3(.7,.75,.8)*pow(sat(dot(n,h)),30.)*.35*sh;return vec4(c,1.);}
 if(m==LAMP){float f=sat(n.z),ridge=bulge(p,n,.2);vec3 deep=w>1.5?vec3(.02,.20,.55):(w>.5?vec3(.30,.0,.0):vec3(.62,.16,.0)),mid=w>1.5?vec3(.05,.66,1.):(w>.5?vec3(.93,.055,.03):vec3(1.,.55,.05)),hot=w>1.5?vec3(.85,.98,1.):(w>.5?vec3(1.,.36,.22):vec3(1.,.93,.62));vec3 c=mix(deep,mid,smoothstep(.05,.62,f*.75+.35*sat(d)));c=mix(c,hot,smoothstep(.55,1.,f*.55+.5*sat(d)));c=mix(c,hot,sat(ridge*.10)*.35);c+=vec3(1.)*pow(sat(dot(n,h)),70.)*.9;glow=mid*.55;return vec4(mix(c*.42,c,max(awake,.55)),1.);}
 if(m>12.5){
  // cast metal, worn: soft faces under one big lamp, scuffs, bare silver edges, soot in the joints. CAST is black steel, with w 1 silver
  float g=fbm(p*.30+11.),f=fbm(p*vec3(1.3,1.3,.8)+3.),sc=n3(p*vec3(.9,5.,.9)+g*4.),be=bulge(p,n,.30)*1.5,b2=bulge(p,n,.8)*1.2;float scuff=.55*smoothstep(.40,.95,g)+.45*smoothstep(.62,.74,f*.72+.28*n3(p*5.));
  float t=.30,hit=0.;vec3 near=vec3(0);for(int i=0;i<18;i++){vec3 q=map(p+n*.06+r*t);if(q.x<.03){hit=1.-smoothstep(4.,11.,t);near=bare(q);break;}t+=max(q.x,.07);if(t>11.)break;}
  float u=-r.y-.30*r.x+.18*r.z;vec3 room=mix(vec3(.055,.050,.050),vec3(.62,.64,.68),smoothstep(-.45,.95,u));float soft=dot(r,normalize(vec3(-.42,-.72,.56)));room+=vec3(1.22,1.25,1.30)*smoothstep(.50+.1*scuff,1.10,soft);room+=vec3(.24,.030,.022)*smoothstep(.62,1.05,dot(r,normalize(vec3(.55,.62,.50))));
  vec3 e=mix(room,near,hit*.85);float key=sat(d*.80+.20)*mix(.22,1.,sh),dirt=mix(.16,1.,ao*ao);vec3 c;
  if(m==CAST&&w<.5){vec3 al=mix(vec3(.150,.153,.164),vec3(.095,.097,.105),scuff*.8)*(.93+.12*sc);c=al*(vec3(.16)+vec3(1.,.99,.97)*key*.86+vec3(.20,.22,.27)*up)+e*(.115-.04*scuff);c+=vec3(.90,.94,1.)*(pow(sat(dot(n,h)),30.)*.26+pow(sat(dot(n,h)),7.)*.075)*sh*(1.-.35*scuff);c*=mix(vec3(.30),vec3(1.),dirt);c=mix(c,vec3(.008,.008,.010),sat(-b2*.45)*.88);c=mix(c,vec3(.80,.835,.88),sat(be*.095)*(.20+.80*sat(d*.8+.45))*(.55+.45*sc)*.86);}
  else if(m==CAST){vec3 al=mix(vec3(.80,.82,.86),vec3(.56,.575,.61),scuff*.7)*(.93+.12*sc);c=al*(vec3(.10)+vec3(1.,.99,.97)*key*.74+vec3(.13,.15,.19)*up)+al*e*(.62-.25*scuff);c+=vec3(.95,.97,1.)*(pow(sat(dot(n,h)),34.)*.42+pow(sat(dot(n,h)),8.)*.09)*sh*(1.-.3*scuff);c*=mix(vec3(.30,.30,.32),vec3(1.),dirt);c=mix(c,vec3(.012,.012,.016),sat(-b2*.45)*.88);c=mix(c,vec3(.97,.985,1.),sat(be*.085)*(.18+.82*sat(d*.8+.4))*(.5+.5*sc)*.8);}
  else{vec3 al=mix(vec3(.60,.63,.68),vec3(.42,.435,.47),scuff*.7)*(1.-w*.60)*(.92+.14*sc);c=al*(vec3(.12)+vec3(1.,.99,.96)*key*.80+vec3(.15,.17,.21)*up)+al*e*(.95-.35*scuff);c+=vec3(.92,.95,1.)*(pow(sat(dot(n,h)),30.)*.34+pow(sat(dot(n,h)),8.)*.07)*sh*(1.-w*.6);c*=mix(vec3(.30,.27,.27),vec3(1.),dirt);c=mix(c,vec3(.012,.012,.016),sat(-b2*.45)*.85);c=mix(c,vec3(.86,.90,.96),sat(be*.080)*(.18+.82*sat(d*.8+.4))*(.4+.6*sc)*(.72-.4*w));}
  c=mix(c,vec3(1.)-exp(-(c-.74)/.26)*.26,step(vec3(.74),c));
#ifdef SPILL
  c+=spill(p,n)*(m==CAST?vec3(.30):vec3(.36))*mix(.4,1.,ao)*max(awake,.4);
#endif
  return vec4(c,1.);}
 // what stands beside it, seen in it
 vec3 near=vec3(0);float hit=0.;if(m==CHROME||m==PAINT||m==HEAT||m==GOLD){float t=.30;for(int i=0;i<20;i++){vec3 q=map(p+n*.06+r*t);if(q.x<.03){hit=1.-smoothstep(7.,13.,t);near=bare(q);break;}t+=max(q.x,.06);if(t>13.)break;}}
 float be=bulge(p,n,.26)*1.7,b2=bulge(p,n,.6)*1.3;vec3 hi=vec3(1.)*(pow(sat(dot(n,h)),90.)*1.0+pow(sat(dot(n,h)),14.)*.13)*sh;
 if(m==CREAM){vec3 c=vec3(.83,.86,.91)*(.40+.60*sat(d*.85+.15)*mix(.5,1.,sh))*mix(.42,1.,ao);c=mix(c,vec3(.98,.99,1.),sat(be*.08)*.7);return vec4(c+hi*.6+haze(r)*(.10+.25*fr)*ao,1.);}
 if(m==PAINT&&w>.5){
  // black carbon in fine ribs, as on Hopper DK: every second row stands half a rib to the side
  float row=floor(p.y/4.5),rib=.5+.5*cos((p.x+row*1.2)*2.618),f=fract(p.y/4.5);vec3 c=mix(vec3(.022,.023,.027),vec3(.200,.206,.224),rib*smoothstep(0.,.22,min(f,1.-f)*2.))*(.30+.95*sat(d*.86+.14)*mix(.40,1.,sh)+.25*up)*mix(.42,1.,ao);
  c+=vec3(.85,.90,1.)*pow(sat(dot(n,h)),12.)*(.05+.13*rib)*sh+sky(r)*(.02+.25*fr)*ao;c=mix(c,vec3(.008),sat(-b2*.42)*.85);c=mix(c,vec3(.72,.76,.81),sat(be*.085)*(.25+.75*sat(d+.4))*.8);return vec4(c,1.);}
 if(m==PAINT){
  // matt dark olive with a little dust, its edges worn bright
  float g=fbm(p*.5+5.),k=n3(p*vec3(3.1));float q=.26+.92*sat(d*.86+.14)*mix(.36,1.,sh)+.26*up*ao;vec3 c=paint*(.86+.22*g+.10*k)*q*mix(.38,1.,ao);c=mix(c,c*vec3(.72,.86,1.05),.35*(1.-sat(d+.35)));
  c+=mix(sky(r),near,hit)*(.030+.34*fr)*ao;c+=mix(paint,vec3(1.),.45)*pow(sat(dot(n,h)),12.)*.30*sh;
  c=mix(c,paint*.12,sat(-b2*.42)*.85);c=mix(c,mix(paint,vec3(.88,.94,.74),.52),sat(be*.080)*(.25+.75*sat(d+.4))*.78);return vec4(c,1.);}
 if(m==GOLD){
  // brushed gold: bright where the light falls, orange brown in the shade, dark in the joints
  float g=fbm(p*.45+9.),br=n3(p*vec3(.7,6.,.7)),q=sat(.10+.95*sat(d*.9+.1)*mix(.30,1.,sh)+.22*up);q=pow(q,1.25);vec3 c=mix(vec3(.24,.105,.030),vec3(.70,.41,.115),smoothstep(.03,.56,q));c=mix(c,vec3(1.,.80,.42),smoothstep(.50,1.02,q));
  c*=(.86+.20*g+.10*br)*mix(.42,1.,ao);c+=mix(haze(r),near,hit*.7)*vec3(1.,.74,.36)*.24*ao;c+=vec3(1.,.93,.70)*(pow(sat(dot(n,h)),60.)*.75+pow(sat(dot(n,h)),10.)*.16)*sh;
  c=mix(c,vec3(.10,.035,.008),sat(-b2*.42)*.85);c=mix(c,vec3(1.,.95,.72),sat(be*.080)*(.25+.75*sat(d*.8+.45))*.80);return vec4(c,1.);}
 if(m==STEEL){
  // grey gun steel, brushed; w: darker
  float g=fbm(p*.42+3.),br=n3(p*vec3(.6,7.,.6));vec3 base=mix(vec3(.46,.48,.52),vec3(.76,.78,.82),g*.7+.3*br);vec3 c=base*haze(r)*(.62+.38*sh)*mix(.35,1.,ao);c+=base*sat(d)*sh*.30;c+=sky(r)*.12*ao;c+=hi*.75;
  c=mix(c,vec3(.17,.12,.085)*(.4+up),smoothstep(.52,.80,fbm(p*.30+17.)*.72+.34*(1.-ao))*.25);
  c=mix(c,vec3(.02,.02,.026),sat(-b2*.40)*.80);c=mix(c,vec3(.93,.96,1.),sat(be*.085)*(.25+.75*sat(d*.7+.5))*.80);return vec4(c*(1.-w*.45),1.);}
 vec3 metal=m==GOLD?vec3(1.,.70,.21):(m==HEAT?blued(w):vec3(.96,.975,1.));
 vec3 e=mix(mix(haze(r),sky(r),m==GOLD?.45:.72),near*1.15,hit*.75);vec3 c=e*metal*mix(.40,1.,ao)*(.72+.28*sh);if(m==GOLD)c+=vec3(.95,.52,.06)*(.14+.50*sat(d)*sh)*ao;if(m==HEAT)c+=metal*(.15+.30*sat(d)*sh+.08*up)*ao;
 c+=hi*(m==GOLD?1.1:.9);c=mix(c,vec3(.015,.016,.024),sat(-b2*.36)*.75);c=mix(c,mix(metal,vec3(1.),.6),sat(be*.075)*(.25+.75*sat(d*.7+.5))*.75);return vec4(c,1.);
}
// a sign: enamel in its colour, lit from behind, its edge cut as the XT letters are
vec4 enamel(vec3 p,out vec3 glow){vec3 l=normalize(L),n=normalAt(p,.045),h=normalize(l+V),r=reflect(-V,n);float d=dot(n,l),be=bulge(p,n,.26)*1.7,q=sat(.5+.62*d-.10*(1.-n.z)),y=n.z>.93?1.:0.;vec3 c=mix(tint*.26,tint,smoothstep(.15,.80,q));c=mix(c,mix(tint,vec3(1),.70),smoothstep(.80,1.08,q)*.9);c=mix(c,mix(tint,vec3(1),.80),sat(be*.09)*sat(d+.5)*.8);c+=vec3(1.)*pow(sat(dot(n,h)),60.)*.5;glow=tint*.42;return vec4(c,1.);}
void main(){
 vec2 at=from+gl_FragCoord.xy*unit;vec3 p=vec3(at,34.);vec3 q;bool hit=false;
 for(int i=0;i<170;i++){q=map(p);if(q.x<.012){if(q.y!=GUARD){hit=true;break;}}p.z-=max(q.x*.8,.012);if(p.z<-26.)break;}
 if(!hit){colour=vec4(0);light=vec4(0);return;}
 vec3 g;vec4 c=q.y==TINT?enamel(p,g):lit(p,q,g);colour=vec4(sat(c.rgb)*c.a,c.a);light=vec4(g*(q.y==LAMP?max(awake,.5):awake),q.y==PLASMA||q.y==LAMP?1.:0.);
}
