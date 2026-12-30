#version 330
// The Retrofuture sculptor's tools: shapes as distances, and the light on car paint, chrome, steel, blued pipes, gold and lamps. One unit is one
// of the game's interface pixels; x goes right, y down, z towards the eye. A part gives `vec3 map(vec3 p)`: how far its nearest thing is, what
// that is made of, and one more number for that (how far along a pipe, which light a lamp has).
uniform vec2 size;      // of the part, in units
uniform vec2 from;      // this tile's corner, in units
uniform float unit;     // one sample, in units
uniform float awake;    // 1: the engine runs
uniform vec3 tint;      // the colour of a sign
uniform vec3 paint;     // of the car
uniform sampler2D pic;  // how far each place is from a drawn outline (signs, letters)
layout(location=0) out vec4 colour;
layout(location=1) out vec4 light;
const float STEEL=1.,CHROME=2.,PAINT=3.,BLACK=4.,PIT=5.,HEAT=6.,GOLD=7.,LAMP=8.,PLASMA=9.,TINT=10.,CREAM=11.,GUARD=12.;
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
#define OUTLINE(N,V) float d=dot(p-V[0],p-V[0]),s=1.;for(int i=0,j=N-1;i<N;j=i,i++){vec2 e=V[j]-V[i],w=p-V[i],b=w-e*sat(dot(w,e)/dot(e,e));d=min(d,dot(b,b));bvec3 c=bvec3(p.y>=V[i].y,p.y<V[j].y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;}return s*sqrt(d);
float quad(vec2 p,vec2 a,vec2 b,vec2 c,vec2 e4){vec2 V[4]=vec2[4](a,b,c,e4);OUTLINE(4,V)}
float five(vec2 p,vec2 a,vec2 b,vec2 c,vec2 e4,vec2 e5){vec2 V[5]=vec2[5](a,b,c,e4,e5);OUTLINE(5,V)}
// the outline of the RF sign itself: a rounded box whose top and bottom go in a step in the middle; half its size, its corners, how deep and how wide the step
float badge(vec2 p,vec2 b,float r,float deep,float wide){float a=abs(p.x),s=deep*(1.-smoothstep(wide,wide+deep*1.6,a));return rect(p,b,r)+0.*s>0.&&s<=0.?rect(p,b,r):max(rect(p,b,r),abs(p.y)-b.y+s);}
// a domed screw, with its slot
vec3 screw(vec3 o,vec3 p,vec3 at,float r,float turn){vec3 q=p-at;if(length(q)>r*3.)return o;float d=egg(q,vec3(r,r,r*.75));q.xy=rot(turn)*q.xy;d=max(d,-box(q-vec3(0,0,r*.8),vec3(r*.8,r*.16,r*.35),.02));return U(o,d,CHROME);}
// A turbine, p from its middle: `R` wide, `n` blades, its golden hub `hub` wide. The blades are bent and tilted; behind them the dark, or the engine's light.
vec3 turbine(vec3 o,vec3 p,float R,float n,float hub,float bend){float l=length(p.xy);if(l>R+3.||p.z>hub*2.4+4.)return U(o,max(l-R,p.z-hub*2.)+.4,GUARD);
 float s=6.28318/n,a=atan(p.y,p.x),d=1e3;for(int i=-1;i<=1;i++){float k=floor(a/s+.5)+float(i),b=a-k*s-bend*pow(l/R,1.6);b=mod(b+3.14159,6.28318)-3.14159;vec2 q=vec2(b*l,p.z+.4);q=rot(.62)*q;float w=s*l*.50;d=min(d,rect(q,vec2(w,.10+R*.012),.08));}
 d=max(d,l-R*.99);o=U(o,d*.75,STEEL,.5);
 o=U(o,egg(p-vec3(0,0,-.2),vec3(hub,hub,hub*1.45)),GOLD);o=U(o,length(vec2(l-hub*1.12,p.z-.1))-hub*.17,CHROME);
 return U(o,max(p.z+R*.22+.9,l-R),PLASMA,l/R);}
// a tail fin: a flat outline with a sharp edge, thicker in the middle
float fin(float d,float z,float high){return smax(d,(abs(z)-min(high,-d*.55+.25)),.5);}
// a bullet lamp that points this way, `r` wide: its ring and its ridged glass
vec3 lamp(vec3 o,vec3 p,vec3 at,vec3 way,float r,float l,float w){vec3 q=p-at;if(length(q)>r*2.+l*1.6)return o;float t=dot(q,way),x=length(q-way*t);o=U(o,rod(p,at-way*r*1.2,at,r*1.22,r*1.22,.2).x,CHROME);float g=length(vec2(x/r,max(t,0.)/l))-1.;g*=min(r,l)*.72;g-=.055*r*sin(t*9./r);return U(o,max(g,-t-.2),LAMP,w);}
vec3 map(vec3 p);
float drawn(vec2 p,vec2 mid,float side){vec2 q=(p-mid)/side*24.;return texture(pic,clamp((q+14.)/28.,vec2(.002),vec2(.998))).r*side/24.;}

vec3 normalAt(vec3 p,float e){vec2 h=vec2(e,-e);return normalize(h.xyy*map(p+h.xyy).x+h.yyx*map(p+h.yyx).x+h.yxy*map(p+h.yxy).x+h.xxx*map(p+h.xxx).x+vec3(0,0,1e-5));}
float shade(vec3 p,vec3 l){float t=.35,s=1.;for(int i=0;i<18;i++){float d=map(p+l*t).x;s=min(s,8.*d/t);t+=clamp(d,.25,1.6);if(s<.01||t>16.)break;}return sat(s);}
float open(vec3 p,vec3 n){float o=0.,k=1.;for(int i=1;i<=5;i++){float h=.20*float(i*i)+.08;o+=(h-map(p+n*h).x)*k;k*=.62;}return sat(1.-.42*o);}
float bulge(vec3 p,vec3 n,float e){vec3 u=normalize(abs(n.z)<.95?cross(n,vec3(0,0,1)):vec3(1,0,0)),v=cross(n,u);float c=map(p).x;return (map(p+u*e).x+map(p-u*e).x+map(p+v*e).x+map(p-v*e).x-4.*c)/(e*e);}
// what the chrome mirrors: a bright sky over a dark road; and the same out of focus, for steel
vec3 sky(vec3 r){float u=-r.y+.10*r.x;vec3 top=mix(vec3(.97,.985,1.),vec3(.27,.40,.60),smoothstep(.14,.95,u)),low=mix(vec3(.050,.052,.070),vec3(.56,.52,.50),smoothstep(.04,.90,-u));vec3 c=mix(low,top,smoothstep(-.04,.10,u));c+=vec3(.9,.95,1.)*.5*smoothstep(.14,.06,abs(r.x+.62))*smoothstep(-.2,.1,u);return c;}
vec3 haze(vec3 r){float u=-r.y-.18*r.x;return mix(vec3(.115,.115,.135),vec3(.80,.87,.96),smoothstep(-.75,.85,u));}
// the colours of a pipe that was hot: steel, straw, purple, blue
vec3 blued(float t){t=sat(t);vec3 c=mix(vec3(.74,.76,.80),vec3(.93,.70,.36),smoothstep(.0,.30,t));c=mix(c,vec3(.66,.33,.52),smoothstep(.28,.52,t));c=mix(c,vec3(.32,.30,.88),smoothstep(.48,.72,t));return mix(c,vec3(.36,.68,.95),smoothstep(.76,1.,t));}
vec3 bare(vec3 m){return m.y==PAINT?paint*.62:(m.y==GOLD?vec3(.75,.47,.10):(m.y==CREAM?vec3(.78,.72,.60):(m.y==LAMP?vec3(1.,.55,.08):(m.y==PLASMA?vec3(.05,.5,.9)*awake:(m.y==TINT?tint*.6:(m.y==PIT||m.y==BLACK?vec3(.02):vec3(.24,.26,.30)))))));}
const vec3 L=vec3(-.47,-.70,.54),V=vec3(0,0,1);
vec4 lit(vec3 p,vec3 what,out vec3 glow){
 float m=what.y,w=what.z;glow=vec3(0);vec3 l=normalize(L),n=normalAt(p,.045);
 if(m==PLASMA){float r=w;vec3 c=mix(vec3(.80,.97,1.),vec3(.03,.62,1.),smoothstep(.10,.55,r));c=mix(c,vec3(.10,.12,.80),smoothstep(.55,1.,r)*.75);glow=mix(vec3(.1,.7,1.),vec3(.05,.2,.9),r);return vec4(mix(vec3(.018,.020,.028),c,awake),1.);}
 float sh=shade(p+n*.08,l),ao=open(p,n),d=dot(n,l),up=sat(-n.y*.8+.35),fr=pow(1.-sat(n.z),3.);vec3 r=reflect(-V,n),h=normalize(l+V);
 if(m==PIT)return vec4(vec3(.040,.043,.052)*(.30+.70*ao)*(.5+.5*sh),.92);
 if(m==BLACK){vec3 c=vec3(.045,.047,.056)*(.4+.9*sat(d)*sh)*ao+sky(r)*(.035+.25*fr)*ao;c+=vec3(.7,.75,.8)*pow(sat(dot(n,h)),30.)*.35*sh;return vec4(c,1.);}
 if(m==LAMP){float f=sat(n.z),ridge=bulge(p,n,.2);vec3 deep=w>1.5?vec3(.02,.20,.55):(w>.5?vec3(.42,.01,.0):vec3(.62,.16,.0)),mid=w>1.5?vec3(.05,.66,1.):(w>.5?vec3(1.,.13,.06):vec3(1.,.55,.05)),hot=w>1.5?vec3(.85,.98,1.):(w>.5?vec3(1.,.66,.52):vec3(1.,.93,.62));vec3 c=mix(deep,mid,smoothstep(.05,.62,f*.75+.35*sat(d)));c=mix(c,hot,smoothstep(.55,1.,f*.55+.5*sat(d)));c=mix(c,hot,sat(ridge*.10)*.35);c+=vec3(1.)*pow(sat(dot(n,h)),70.)*.9;glow=mid*.55;return vec4(mix(c*.42,c,max(awake,.55)),1.);}
 // what stands beside it, seen in it
 vec3 near=vec3(0);float hit=0.;if(m==CHROME||m==PAINT||m==HEAT||m==GOLD){float t=.30;for(int i=0;i<20;i++){vec3 q=map(p+n*.06+r*t);if(q.x<.03){hit=1.-smoothstep(7.,13.,t);near=bare(q);break;}t+=max(q.x,.06);if(t>13.)break;}}
 float be=bulge(p,n,.26)*1.7,b2=bulge(p,n,.6)*1.3;vec3 hi=vec3(1.)*(pow(sat(dot(n,h)),90.)*1.0+pow(sat(dot(n,h)),14.)*.13)*sh;
 if(m==CREAM){vec3 c=vec3(.98,.93,.81)*(.60+.44*sat(d*.8+.2)*mix(.55,1.,sh))*mix(.5,1.,ao);c=mix(c,vec3(1.,.985,.94),sat(be*.08)*.7);return vec4(c+hi*.5+sky(r)*(.02+.3*fr)*ao,1.);}
 if(m==PAINT){
  // a deep colour under a clear coat
  float q=.20+.86*sat(d*.86+.14)*mix(.32,1.,sh)+.20*up*ao;vec3 c=paint*q*mix(.38,1.,ao);c=mix(c,c*c*1.5,.22*(1.-sat(d+.35)));vec3 e=mix(sky(r),near,hit);
  c+=e*(.085+.60*fr)*ao;c+=mix(paint,vec3(1.),.72)*smoothstep(.70,.98,dot(r,normalize(vec3(-.42,-.80,.43))))*.42*sh;c+=hi*.95;
  c=mix(c,paint*.10,sat(-b2*.42)*.85);c=mix(c,mix(paint,vec3(1.),.62),sat(be*.075)*sat(d+.55)*.62);return vec4(c,1.);}
 if(m==STEEL){
  // satin, brushed, with brown stains where it is never wiped; w: darker
  float g=fbm(p*.42+3.),br=n3(p*vec3(.6,7.,.6));vec3 base=mix(vec3(.50,.53,.58),vec3(.80,.83,.88),g*.7+.3*br);vec3 c=base*haze(r)*(.62+.38*sh)*mix(.35,1.,ao);c+=base*sat(d)*sh*.30;c+=sky(r)*.12*ao;c+=hi*.75;
  c=mix(c,vec3(.17,.12,.085)*(.4+up),smoothstep(.52,.80,fbm(p*.30+17.)*.72+.34*(1.-ao))*.55);
  c=mix(c,vec3(.02,.02,.026),sat(-b2*.40)*.80);c=mix(c,vec3(.93,.96,1.),sat(be*.085)*(.25+.75*sat(d*.7+.5))*.80);return vec4(c*(1.-w*.45),1.);}
 vec3 metal=m==GOLD?vec3(1.,.70,.21):(m==HEAT?blued(w):vec3(.96,.975,1.));
 vec3 e=mix(mix(haze(r),sky(r),m==GOLD?.45:.72),near*1.15,hit*.75);vec3 c=e*metal*mix(.40,1.,ao)*(.72+.28*sh);if(m==GOLD)c+=vec3(.95,.52,.06)*(.14+.50*sat(d)*sh)*ao;if(m==HEAT)c+=metal*(.15+.30*sat(d)*sh+.08*up)*ao;
 c+=hi*(m==GOLD?1.1:.9);c=mix(c,vec3(.015,.016,.024),sat(-b2*.36)*.75);c=mix(c,mix(metal,vec3(1.),.6),sat(be*.075)*(.25+.75*sat(d*.7+.5))*.75);return vec4(c,1.);
}
// a sign: enamel in its colour, lit from behind, its edge cut as the RF letters are
vec4 enamel(vec3 p,out vec3 glow){vec3 l=normalize(L),n=normalAt(p,.045),h=normalize(l+V),r=reflect(-V,n);float d=dot(n,l),be=bulge(p,n,.26)*1.7,q=sat(.5+.62*d-.10*(1.-n.z)),y=n.z>.93?1.:0.;vec3 c=mix(tint*.26,tint,smoothstep(.15,.80,q));c=mix(c,mix(tint,vec3(1),.70),smoothstep(.80,1.08,q)*.9);c=mix(c,mix(tint,vec3(1),.80),sat(be*.09)*sat(d+.5)*.8);c+=vec3(1.)*pow(sat(dot(n,h)),60.)*.5;glow=tint*.42;return vec4(c,1.);}
void main(){
 vec2 at=from+gl_FragCoord.xy*unit;vec3 p=vec3(at,34.);vec3 q;bool hit=false;
 for(int i=0;i<170;i++){q=map(p);if(q.x<.012){if(q.y!=GUARD){hit=true;break;}}p.z-=max(q.x*.8,.012);if(p.z<-26.)break;}
 if(!hit){colour=vec4(0);light=vec4(0);return;}
 vec3 g;vec4 c=q.y==TINT?enamel(p,g):lit(p,q,g);colour=vec4(sat(c.rgb)*c.a,c.a);light=vec4(g*(q.y==LAMP?max(awake,.5):awake),q.y==PLASMA||q.y==LAMP?1.:0.);
}
