#version 330
// The Steampunk sculptor's tools: shapes as distances, and the light on copper (CAST), brass (GOLD), dark iron (STEEL), olive leather (PAINT), cream dials and amber lamps. One unit is one
// of the game's interface pixels; x goes right, y down, z towards the eye. A part gives `vec3 map(vec3 p)`: how far its nearest thing is, what
// that is made of, and one more number for that (how far along a pipe, which light a lamp has).
uniform vec2 size;      // of the part, in units
uniform vec2 from;      // this tile's corner, in units
uniform float unit;     // one sample, in units
uniform float awake;    // 1: the engine runs
uniform vec3 tint;      // the colour of a sign
uniform vec3 paint;     // of the leather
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
// ---- outlines ----
float cap2(vec2 p,vec2 a,vec2 b,float ra,float rb){vec2 e=b-a,w=p-a;float t=sat(dot(w,e)/dot(e,e));return length(w-e*t)-mix(ra,rb,t);}
// a leaf from a to b, `w` half as wide, pointed at both ends
float leaf(vec2 p,vec2 a,vec2 b,float w){vec2 e=b-a;float r=length(e)*.5;e/=2.*r;p-=(a+b)*.5;vec2 q=abs(vec2(dot(p,vec2(-e.y,e.x)),dot(p,e)));float d=.5*(r*r-w*w)/w;vec3 h=(r*q.x<d*(q.y-r))?vec3(0.,r,0.):vec3(-d,0.,d+w);return length(q-h.xy)-h.z;}
// a toothed wheel: `R` to the ends of its `n` teeth, which are `deep`
float cog(vec2 p,float R,float n,float deep){float l=length(p),s=6.28318/n,k=abs(fract(atan(p.y,p.x)/s+.5)-.5)*s*l,B=R-deep;float t=max(max((k-s*R*.255+(l-R+deep*.5)*.30)*.95,l-R),B-1.-l);return min(l-B,t);}
// a curl that rolls up inwards, from (R,0), y first: `turns`, how much is left of its size after a turn, how wide at its start and at its end
float curl(vec2 p,float R,float turns,float left,float w0,float w1){float T=turns*6.28318,k=-log(left)/6.28318,l=length(p),a=atan(p.y,p.x);if(a<0.)a+=6.28318;float d=length(p-vec2(R,0.))-w0;for(int i=0;i<3;i++){float t=a+6.28318*float(i);if(t>T)break;d=min(d,abs(l-R*exp(-k*t))*.985-mix(w0,w1,t/T));}float e=R*exp(-k*T);return min(d,length(p-e*vec2(cos(T),sin(T)))-w1*1.55);}
// a toothed rack along x: its body from y 0 to `h`, its teeth to -t
float rack(vec2 q,float h,float t,float s){float k=abs(fract(q.x/s+.5)-.5)*s;return min(max(-q.y,q.y-h),max(max((k-s*.27-q.y*.28)*.96,-q.y-t),q.y-.5));}
// ---- an outline made solid ----
float bead(float d,float w,float z){return length(vec2(max(d+w,0.),z))-w;}                         // round, `w` half its width
float roof(float d,float z,float high,float w){return smax(d,(abs(z)-high*sat(-d/w)-.25)*.62,.2);} // a ridge along its middle
// ---- things ----
vec3 rivet(vec3 o,vec3 p,vec3 at,float r,float m){vec3 q=p-at;if(length(q)>r*3.)return o;return U(o,egg(q,vec3(r,r,r*.8)),m);}
vec3 pipe(vec3 o,vec3 p,vec3 a,vec3 b,float r,float m,float w){return U(o,rod(p,a,b,r,r,.4).x,m,w);}
// a ring round a pipe from a to b, at t of its length
vec3 band(vec3 o,vec3 p,vec3 a,vec3 b,float t,float r,float half_,float m){vec3 u=normalize(b-a),c=mix(a,b,t);return U(o,rod(p,c-u*half_,c+u*half_,r,r,.45).x,m);}
float aged=0.; // how dark the copper of a wheel is
// a cog wheel: teeth in `m`, a copper ring and spokes, a brass hub. Between the spokes one looks through it. `light`: a lamp in the hub
vec3 wheel(vec3 o,vec3 p,float R,float n,float deep,float spokes,float turn,float m,float w,float light_){float l=length(p.xy);if(l>R+2.5||abs(p.z)>9.)return U(o,max(l-R-.4,abs(p.z)-7.),GUARD);
 p.xy=rot(turn)*p.xy;float B=R-deep,h=1.5+R*.035;
 o=U(o,smax(plate(cog(p.xy,R,n,deep),p.z,h,.55),B*.80-l,.3),m,w);
 o=U(o,plate(abs(l-B*.76)-B*.085,p.z-.5,h+.1,.5),CAST,aged*.7);
 float s=6.28318/spokes,a=atan(p.y,p.x),k=(fract(a/s+.5)-.5)*s;float t=abs(sin(k))*l;o=U(o,plate(max(t-B*(.075+.05*sat(1.-l/B)),l-B*.72),p.z,h*.9,.5),CAST,aged);
 float b=6.28318/8.,ka=(fract(a/b+.5)-.5)*b;if(R>12.)o=rivet(o,vec3(cos(ka)*l,sin(ka)*l,p.z),vec3(B*.76,0.,h+.5),B*.045+.18,GOLD);
 o=U(o,plate(l-B*.30,p.z-.7,h+.3,.7),GOLD);return light_>.5?U(o,egg(p-vec3(0,0,h+.8),vec3(B*.19,B*.19,1.3)),LAMP,light_):U(o,egg(p-vec3(0,0,h+.9),vec3(B*.15,B*.15,1.)),STEEL,.5);}
// the hand wheel of a valve
vec3 valve(vec3 o,vec3 p,float R,float spokes,float turn){float l=length(p.xy);if(l>R*1.2+2.5||abs(p.z)>8.)return U(o,max(l-R*1.2,abs(p.z)-6.),GUARD);p.xy=rot(turn)*p.xy;
 o=U(o,length(vec2(l-R,p.z))-R*.17,GOLD);float s=6.28318/spokes,a=atan(p.y,p.x),k=(fract(a/s+.5)-.5)*s;vec3 q=vec3(cos(k)*l,sin(k)*l,p.z);o=U(o,bar(q,vec3(0.,0.,.7),vec3(R,0.,0.),R*.13,R*.10),GOLD);
 o=U(o,egg(p-vec3(0,0,.8),vec3(R*.32,R*.32,R*.24)),CAST);return rivet(o,p,vec3(0,0,.8+R*.22),R*.14+.1,GOLD);}
// a pressure gauge: a cream face with marks and a needle in a brass ring
vec3 dial(vec3 o,vec3 p,float R,float turn){float l=length(p.xy);if(l>R+2.5||abs(p.z)>8.)return U(o,max(l-R-.3,abs(p.z)-6.),GUARD);
 o=U(o,length(vec2(l-R*.86,(p.z-.8)*.85))-R*.16,GOLD);float a=atan(p.x,-p.y),st=.4712,x=(fract(a/st+.5)-.5)*st*l;float ink=abs(a)<2.5?1.-smoothstep(-.06,.12,max(abs(x)-R*.035,max(R*.50-l,l-R*.66))):0.;vec2 u=vec2(sin(turn),-cos(turn));ink=max(ink,1.-smoothstep(-.05,.10,cap2(p.xy,-u*R*.2,u*R*.52,R*.085,R*.03)));
 o=U(o,max(l-R*.80,abs(p.z-.2)-.9),CREAM,ink);return rivet(o,p,vec3(0,0,1.2),R*.11+.1,CAST);}
// a leaf with a ridge
vec3 blade(vec3 o,vec3 p,vec2 a,vec2 b,float w,float high,float m){return U(o,roof(leaf(p.xy,a,b,w),p.z,high,w),m);}
// a palmette: five leaves that fan out from `at`, the middle one `s` long, looking to `turn` (0: up)
vec3 fan(vec3 o,vec3 p,vec2 at,float turn,float s,float m){vec2 q=rot(turn)*(p.xy-at);if(length(q)>s*1.15+3.)return U(o,length(q)-s*1.1,GUARD);q.x=abs(q.x);vec3 e=vec3(q,p.z);
 o=blade(o,e,vec2(0.,.05*s),vec2(.93*s,-.30*s),.13*s,s*.13,m);o=blade(o,e-vec3(0,0,.3),vec2(0.),vec2(.60*s,-.74*s),.14*s,s*.15,m);o=blade(o,e-vec3(0,0,.6),vec2(0.,.12*s),vec2(0.,-s),.17*s,s*.19,m);return U(o,egg(p-vec3(at,1.),vec3(.17*s,.17*s,.15*s+.4)),m);}
// what stands round every overdrive: an iron ring with teeth outside, a small brass wheel in each corner, the groove for the game's own ring at 36.2. c: from the middle
vec3 surround(vec3 o,vec3 c){float l=length(c.xy),a=atan(c.x,-c.y);vec2 k=abs(c.xy);
 o=U(o,smax(plate(cog(c.xy,43.7,36.,2.5),c.z,2.4,.6),39.2-l,.3),STEEL,.05);o=U(o,bead(abs(l-39.9)-.9,.9,c.z-2.),GOLD);
 {float s=6.28318/12.,b=mod(a+s*.5,s)-s*.5;o=rivet(o,vec3(sin(b)*l,cos(b)*l,c.z),vec3(0.,40.2,2.9),.9,GOLD);}
 o=wheel(o,vec3(k-36.2,c.z-1.6),7.4,12.,1.9,4.,.16,GOLD,0.,0.);
 o=U(o,max(abs(l-36.2)-3.3,abs(c.z+1.6)-1.),BLACK);return U(o,bead(abs(l-32.7)-1.1,1.1,c.z-.6),GOLD);}
// the same groove in a plain ring of `m` with `n` bolts of `mb`, for the overdrives that have something of their own in the corners
vec3 port(vec3 o,vec3 c,float m,float n,float mb){float l=length(c.xy),a=atan(c.x,-c.y);o=U(o,plate(abs(l-41.2)-2.3,c.z+.2,2.2,.8),m,.1);o=U(o,bead(abs(l-39.6)-.7,.7,c.z-1.7),GOLD);
 {float s=6.28318/n,b=mod(a+s*.5,s)-s*.5;o=rivet(o,vec3(sin(b)*l,cos(b)*l,c.z),vec3(0.,41.7,2.1),1.15,mb);}
 o=U(o,max(abs(l-36.2)-3.3,abs(c.z+1.6)-1.),BLACK);return U(o,bead(abs(l-32.7)-1.1,1.1,c.z-.6),GOLD);}
#define LIT (awake>.5?LAMP:BLACK)
// a round lamp in a brass ring; w: 1 amber, 2 blue
vec3 lantern(vec3 o,vec3 p,vec3 at,float r,float w){vec3 q=p-at;float l=length(q.xy);if(l>r*2.+3.)return o;o=U(o,length(vec2(l-r*1.12,q.z*.85))-r*.26,GOLD);return U(o,egg(q,vec3(r,r,r*.7)),LAMP,w);}
// a slit of light behind bars, as the lamps of Dictator SP. b: half as wide and high
vec3 slit(vec3 o,vec3 p,vec3 at,vec2 b,float w){vec3 q=p-at;if(length(q.xy)>b.x+b.y+5.)return o;float d=rect(q.xy,b,b.y);o=U(o,smax(plate(d-1.2,q.z,2.2,.8),-(d-.1),.3),CAST);o=U(o,plate(d-.1,q.z,1.1,.5),LAMP,w);float k=clamp(floor(q.x/2.6+.5),-1.,1.);return U(o,max(abs(q.x-k*2.6)-.34,max(abs(q.y)-b.y,abs(q.z-1.)-.7)),CAST);}
vec3 map(vec3 p);
#ifdef SPILL
vec3 spill(vec3 p,vec3 n);
#endif
float drawn(vec2 p,vec2 mid,float side){vec2 q=(p-mid)/side*24.;return texture(pic,clamp((q+14.)/28.,vec2(.002),vec2(.998))).r*side/24.;}

vec3 normalAt(vec3 p,float e){vec2 h=vec2(e,-e);return normalize(h.xyy*map(p+h.xyy).x+h.yyx*map(p+h.yyx).x+h.yxy*map(p+h.yxy).x+h.xxx*map(p+h.xxx).x+vec3(0,0,1e-5));}
float shade(vec3 p,vec3 l){float t=.35,s=1.;for(int i=0;i<18;i++){float d=map(p+l*t).x;s=min(s,8.*d/t);t+=clamp(d,.25,1.6);if(s<.01||t>16.)break;}return sat(s);}
float open(vec3 p,vec3 n){float o=0.,k=1.;for(int i=1;i<=5;i++){float h=.20*float(i*i)+.08;o+=(h-map(p+n*h).x)*k;k*=.62;}return sat(1.-.42*o);}
float bulge(vec3 p,vec3 n,float e){vec3 u=normalize(abs(n.z)<.95?cross(n,vec3(0,0,1)):vec3(1,0,0)),v=cross(n,u);float c=map(p).x;return (map(p+u*e).x+map(p-u*e).x+map(p+v*e).x+map(p-v*e).x-4.*c)/(e*e);}
// what metal mirrors: a bright sky over a dark, warm floor; and the same out of focus
vec3 sky(vec3 r){float u=-r.y+.10*r.x;vec3 top=mix(vec3(1.,.985,.95),vec3(.42,.43,.44),smoothstep(.14,.95,u)),low=mix(vec3(.065,.050,.040),vec3(.52,.42,.32),smoothstep(.04,.90,-u));vec3 c=mix(low,top,smoothstep(-.04,.10,u));c+=vec3(1.,.95,.85)*.45*smoothstep(.14,.06,abs(r.x+.62))*smoothstep(-.2,.1,u);return c;}
vec3 haze(vec3 r){float u=-r.y-.18*r.x;return mix(vec3(.115,.100,.090),vec3(.90,.88,.84),smoothstep(-.75,.85,u));}
vec3 lampOf(float w){return w>2.5?vec3(1.,.30,.03):(w>1.5?vec3(.04,.68,1.):vec3(1.,.56,.05));}
vec3 bare(vec3 m){return m.y==CAST?vec3(.44,.22,.145):(m.y==PAINT?paint*.7:(m.y==GOLD?vec3(.56,.42,.17):(m.y==CREAM?vec3(.70,.65,.52):(m.y==LAMP?lampOf(m.z):(m.y==PLASMA?vec3(1.,.42,.06)*awake:(m.y==TINT?tint*.6:(m.y==PIT||m.y==BLACK?vec3(.02):vec3(.16,.16,.165))))))));}
vec3 ramp(vec3 a,vec3 b,vec3 c,float q){return mix(mix(a,b,smoothstep(.03,.56,q)),c,smoothstep(.50,1.04,q));}
// the lines pressed into the leather of the SP skins: waves that cross each other
float tooled(vec2 p){float a=2.9*sin(p.x*.34),s=8.4;float d=min(abs(mod(p.y-a,s)-s*.5),abs(mod(p.y+a+s*.5,s)-s*.5));return d/sqrt(1.+.5*pow(cos(p.x*.34),2.));}
const vec3 L=vec3(-.47,-.70,.54),V=vec3(0,0,1);
vec4 lit(vec3 p,vec3 what,out vec3 glow){
 float m=what.y,w=what.z;glow=vec3(0);vec3 l=normalize(L),n=normalAt(p,.045);
 if(m==PLASMA&&w>5.){float f=fbm(vec3(p.xy*.22,3.)),r=sat(w-10.+(f-.5)*.5);return vec4(mix(vec3(.036,.026,.020),mix(vec3(.50,.10,.015),vec3(.040,.018,.012),smoothstep(0.,.85,r)),awake),1.);} // embers far behind, w from 10 (glowing) to 11 (out)
 if(m==PLASMA){ // the fire of a furnace
  float f=fbm(vec3(p.xy*.22,3.)),r=sat(w+(f-.5)*.16);vec3 c=mix(vec3(1.,.86,.46),vec3(1.,.56,.09),smoothstep(.0,.45,r));c=mix(c,vec3(.70,.20,.025),smoothstep(.46,.92,r));c=mix(c,vec3(.16,.035,.008),smoothstep(.84,1.05,r)*.9);glow=mix(vec3(.80,.38,.07),vec3(.30,.05,.01),sat(r*1.2));return vec4(mix(vec3(.036,.026,.020),c,awake),1.);}
 float sh=shade(p+n*.08,l),ao=open(p,n),d=dot(n,l),up=sat(-n.y*.8+.35),fr=pow(1.-sat(n.z),3.);vec3 r=reflect(-V,n),h=normalize(l+V);
 if(m==PIT)return vec4(vec3(.052,.043,.034)*(.30+.70*ao)*(.5+.5*sh),.92);
 if(m==BLACK){vec3 c=vec3(.050,.044,.040)*(.4+.9*sat(d)*sh)*ao+sky(r)*(.045+.25*fr)*ao;c+=vec3(1.,.97,.9)*pow(sat(dot(n,h)),34.)*.42*sh;return vec4(c,1.);}
 if(m==LAMP){float f=sat(n.z);vec3 mid=lampOf(w),deep=mid*vec3(.52,.28,.45),hot=mix(mid,vec3(1.,.98,.86),.72);vec3 c=mix(deep,mid,smoothstep(.05,.62,f*.75+.35*sat(d)));c=mix(c,hot,smoothstep(.55,1.,f*.60+.5*sat(d)));c+=vec3(1.)*pow(sat(dot(n,h)),70.)*.9;glow=mid*.55;return vec4(mix(c*.42,c,max(awake,.55)),1.);}
 float be=bulge(p,n,.26)*1.7,b2=bulge(p,n,.6)*1.3;vec3 hi=vec3(1.)*(pow(sat(dot(n,h)),90.)*1.0+pow(sat(dot(n,h)),14.)*.13)*sh;
 if(m==CREAM){bool bone=w<0.;if(bone)w=-1.-w; /* below 0: old bone, -1 clean, -2 dark */ vec3 c=mix(bone?vec3(1.02,.89,.60):vec3(.93,.87,.71),vec3(.13,.07,.045),w)*(.42+.60*sat(d*.85+.15)*mix(.5,1.,sh))*mix(.42,1.,ao);c=mix(c,vec3(1.,.97,.87),sat(be*.08)*.6);return vec4(c+hi*.6+haze(r)*(.05+.25*fr)*ao,1.);}
 if(m==PAINT){
  // olive leather, matt and soft, with lines pressed into it when w is 1; its edges worn a little
  float g=fbm(p*.5+5.),k=n3(p*3.1),q=.24+.94*sat(d*.86+.14)*mix(.34,1.,sh)+.26*up*ao;vec3 c=paint*(.84+.26*g+.12*k)*q*mix(.36,1.,ao);
  if(w>.5&&n.z>.75){float t=tooled(p.xy),t2=tooled(p.xy+vec2(-.30,-.42));c*=mix(.38,1.,smoothstep(.10,.55,t));c+=paint*.75*(1.-smoothstep(.05,.42,t2))*smoothstep(.25,.6,t);}
  c+=mix(paint,vec3(1.,.96,.82),.42)*(pow(sat(dot(n,h)),9.)*.20+pow(sat(dot(n,h)),30.)*.12)*sh+sky(r)*(.015+.22*fr)*ao;
  c=mix(c,paint*.12,sat(-b2*.42)*.85);c=mix(c,mix(paint,vec3(.92,.90,.68),.42),sat(be*.080)*(.25+.75*sat(d+.4))*.62);return vec4(c,1.);}
 vec3 near=vec3(0);float hit=0.;{float t=.30;for(int i=0;i<20;i++){vec3 q=map(p+n*.06+r*t);if(q.x<.03){hit=1.-smoothstep(6.,12.,t);near=bare(q);break;}t+=max(q.x,.06);if(t>12.)break;}}
 if(m==GOLD||m==CAST){
  // brass and copper: polished where it stands out, brown in the shade, soot in the joints. w: older and darker
  bool cu=m==CAST;float g=fbm(p*.42+9.),br=n3(p*vec3(.8,5.5,.8)),wear=smoothstep(.42,.80,fbm(p*.30+21.)*.75+.25*br);
  float q=pow(sat(.09+.96*sat(d*.9+.1)*mix(.26,1.,sh)+.20*up),1.18);vec3 c=cu?ramp(vec3(.115,.050,.032),vec3(.475,.225,.140),vec3(.87,.53,.365),q):ramp(vec3(.185,.120,.042),vec3(.545,.405,.160),vec3(.93,.79,.44),q);
  c*=(.80+.24*g+.12*br-.14*wear)*mix(.38,1.,ao);vec3 tone=cu?vec3(1.,.58,.41):vec3(1.,.83,.47);
  float u=-r.y-.30*r.x+.18*r.z;vec3 room=mix(vec3(.10,.075,.060),vec3(.60,.58,.54),smoothstep(-.45,.95,u));room+=vec3(1.25,1.20,1.10)*smoothstep(.52+.08*wear,1.08,dot(r,normalize(vec3(-.42,-.72,.56))));
  c+=mix(room,near,hit*.85)*tone*(.34-.12*wear)*ao;c+=mix(tone,vec3(1.),.45)*(pow(sat(dot(n,h)),54.)*.62+pow(sat(dot(n,h)),10.)*.13)*sh;
#ifdef SPILL
  c+=spill(p,n)*tone*mix(.4,1.,ao)*awake;
#endif
  c=mix(c,cu?vec3(.050,.022,.015):vec3(.080,.045,.012),sat(-b2*.42)*.86);c=mix(c,cu?vec3(1.,.77,.62):vec3(1.,.95,.70),sat(be*.080)*(.22+.78*sat(d*.8+.45))*.78);c*=1.-w*.42;
  c=mix(c,vec3(1.)-exp(-(c-.78)/.22)*.22,step(vec3(.78),c));return vec4(c,1.);}
 // dark iron, brushed; w: darker
 float g=fbm(p*.42+3.),br=n3(p*vec3(.6,7.,.6));vec3 base=mix(vec3(.30,.295,.29),vec3(.56,.555,.55),g*.65+.35*br);vec3 e=mix(haze(r),near,hit*.7);
 vec3 c=base*e*(.58+.42*sh)*mix(.32,1.,ao);c+=base*sat(d)*sh*.34;c+=sky(r)*.10*ao;c+=hi*.62;
#ifdef SPILL
 c+=spill(p,n)*vec3(.55,.52,.50)*mix(.4,1.,ao)*awake;
#endif
 c=mix(c,vec3(.20,.115,.065)*(.35+up),smoothstep(.54,.82,fbm(p*.30+17.)*.72+.34*(1.-ao))*.30);
 c=mix(c,vec3(.018,.015,.013),sat(-b2*.40)*.82);c=mix(c,vec3(.93,.92,.90),sat(be*.085)*(.25+.75*sat(d*.7+.5))*.80);return vec4(c*(1.-w*.45),1.);
}
// a sign: a drop of coloured glass, lit from behind
vec4 enamel(vec3 p,out vec3 glow){vec3 l=normalize(L),n=normalAt(p,.045),h=normalize(l+V);float d=dot(n,l),be=bulge(p,n,.26)*1.7,q=sat(.52+.60*d-.10*(1.-n.z));vec3 c=mix(tint*.30,tint,smoothstep(.12,.78,q));c=mix(c,mix(tint,vec3(1),.62),smoothstep(.82,1.10,q)*.85);c=mix(c,mix(tint,vec3(1),.72),sat(be*.07)*sat(d+.5)*.6);c+=vec3(1.)*pow(sat(dot(n,h)),50.)*.45;glow=tint*.42;return vec4(c,1.);}
void main(){
 vec2 at=from+gl_FragCoord.xy*unit;vec3 p=vec3(at,34.);vec3 q;bool hit=false;
 for(int i=0;i<170;i++){q=map(p);if(q.x<.012){if(q.y!=GUARD){hit=true;break;}}p.z-=max(q.x*.8,.012);if(p.z<-26.)break;}
 if(!hit){colour=vec4(0);light=vec4(0);return;}
 vec3 g;vec4 c=q.y==TINT?enamel(p,g):lit(p,q,g);colour=vec4(sat(c.rgb)*c.a,c.a);light=vec4(g*(q.y==LAMP?max(awake,.5):awake),q.y==PLASMA||q.y==LAMP?1.:0.);
}
