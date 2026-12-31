#version 330
// The VT (Veteran) sculptor's tools: shapes as distances, and the light on old olive paint, chipped to the steel at its edges (PAINT; w 0 olive, 1 a white stencil, worn, 2 dark, 3 sand), bare steel (STEEL, CAST
// the dark one), polished steel (CHROME), brass (GOLD), canvas (CANVAS), leather (LEATHER), rubber and lamps. One unit is one of the game's interface pixels; x goes right, y down, z towards the eye.
// A part gives `vec3 map(vec3 p)`: how far its nearest thing is, what that is made of, and one more number for that.
uniform vec2 size;      // of the part, in units
uniform vec2 from;      // this tile's corner, in units
uniform float unit;     // one sample, in units
uniform float awake;    // 1: the engine runs
uniform vec3 tint;      // the colour of a sign
uniform vec3 paint;     // of the car
uniform sampler2D pic;  // how far each place is from a drawn outline (signs, letters)
layout(location=0) out vec4 colour;
layout(location=1) out vec4 light;
const float STEEL=1.,CHROME=2.,PAINT=3.,BLACK=4.,PIT=5.,HEAT=6.,GOLD=7.,LAMP=8.,PLASMA=9.,TINT=10.,CREAM=11.,GUARD=12.,CAST=13.,RUBBER=14.,CANVAS=16.,LEATHER=17.;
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
// a white stencilled stripe, x from its middle (0 olive, 1 white)
float livery(float x,float w){return abs(x)<w?1.:0.;}
// a painted panel with a stripe on it
vec3 panel(vec3 o,float d,float z,float high,float edge_,float stripe){return U(o,plate(d,z,high,edge_),PAINT,stripe);}
// a round bolt with a slot
vec3 bolt(vec3 o,vec3 p,vec3 at,float r){vec3 q=p-at;if(length(q)>r*3.+1.)return o;float l=length(q.xy);o=U(o,plate(l-r,q.z,r*.55,r*.35),STEEL);return U(o,max(max(l-r*.72,abs(q.x*.6+q.y*.8)-r*.17),abs(q.z-r*.5)-.25),BLACK);}
// a road wheel in its track: links with a steel ridge, a rubber band, an olive dish with holes, a hub. R: to the ends of the links
vec3 tread(vec3 o,vec3 p,float R,float turn){float l=length(p.xy);if(l>R+2.5||abs(p.z)>10.)return U(o,max(l-R-.4,abs(p.z)-8.),GUARD);
 p.xy=rot(turn)*p.xy;float B=R*.76,h=1.5+R*.085,a=atan(p.y,p.x),s=6.28318/floor(R*.72+5.),k=abs(fract(a/s+.5)-.5)*s*l;
 o=U(o,plate(max(abs(l-R*.875)-R*.085,k-s*R*.44+.12),p.z,h*.72,.5),CAST);o=U(o,box(vec3(l-R*.915,k,p.z-h*.5),vec3(R*.055,s*R*.26,h*.62),.35),STEEL,.35);o=U(o,box(vec3(l-R*.985,k,p.z),vec3(R*.035,s*R*.13,h*.7),.3),CAST);o=U(o,max(l-R*.90,abs(p.z+1.6)-.6),BLACK);
 o=U(o,dome(abs(l-B*.93)-B*.075,p.z-.4,h*.9,B*.06+.2),RUBBER);o=U(o,bead(abs(l-B*.80)-B*.055,B*.055+.05,p.z-h*.75),STEEL);
 {float e=6.28318/6.,b=(fract(a/e+.5)-.5)*e;vec2 u=vec2(sin(b)*l,cos(b)*l);float hole=length(u-vec2(0.,B*.52))-B*.125;o=U(o,smax(plate(l-B*.77,p.z,h*.66,B*.10),-hole,.3),PAINT);o=U(o,max(l-B*.7,abs(p.z)-.4),BLACK);
  if(R>12.){float b2=(fract(a/e)-.5)*e;vec2 v=vec2(sin(b2)*l,cos(b2)*l);o=U(o,egg(vec3(v-vec2(0.,B*.30),p.z-h*1.05),vec3(B*.055,B*.055,.8)),STEEL,.2);}}
 o=U(o,plate(l-B*.36,p.z-h*.2,h*.78,B*.10),STEEL,.2);return U(o,egg(p-vec3(0,0,h*.95),vec3(B*.17,B*.17,1.2)),CAST);}
// a straight run of a track along x, from x0 to x1: links s apart, their ridges down at y+1.9
vec3 run(vec3 o,vec3 p,float y,float x0,float x1,float s){if(abs(p.y-y)>8.)return o;float k=abs(fract(p.x/s+.5)-.5)*s,e=max(x0-p.x,p.x-x1);o=U(o,plate(max(max(abs(p.y-y)-1.7,k-s*.5+.32),e),p.z,2.6,.5),CAST);o=U(o,max(box(vec3(k,p.y-y+.3,p.z-1.6),vec3(s*.26,1.,1.7),.35),e),STEEL,.35);o=U(o,max(box(vec3(k,p.y-y-2.4,p.z-.3),vec3(s*.14,1.1,1.9),.3),e),CAST);return U(o,max(max(abs(p.y-y)-1.2,e),abs(p.z)-1.),BLACK);}
// a small road wheel
vec3 roller(vec3 o,vec3 p,float r){float l=length(p.xy);if(l>r+4.)return o;o=U(o,dome(l-r,p.z,2.2,.8),RUBBER);o=U(o,plate(l-r*.70,p.z-.8,2.,.6),PAINT);o=U(o,bead(abs(l-r*.72)-.3,.42,p.z-2.6),STEEL);return U(o,plate(l-r*.26,p.z-1.4,2.2,.4),STEEL);}
// a rolled canvas from a to b, two leather straps with a buckle round it (at t and 1-t of its length)
vec3 roll(vec3 o,vec3 p,vec3 a,vec3 b,float r,float t0){vec3 u=b-a;float L_=length(u);u/=L_;vec3 q=p-a;float t=dot(q,u);vec3 w=q-u*t;float R=length(w);if(R>r+3.||t<-3.||t>L_+3.)return U(o,max(R-r-1.2,max(-t,t-L_)-1.2),GUARD);
 vec3 v=normalize(cross(vec3(0,0,1),u));float g=atan(dot(w,v),w.z),s=min(abs(t-t0*L_),abs(t-(1.-t0)*L_));
 float rr=r*(1.-.17*exp(-s*s/(r*r*.20)))+r*.15*(n3(vec3(t*1.5/r+4.,g*1.7,2.))-.5)+r*.07*sin(g*3.+t*2.2/r+2.*n3(vec3(t*.6,g,7.)));
 o=U(o,smax(R-rr,max(-t,t-L_),r*.35)*.8,CANVAS);o=U(o,max(R-r*.93-.25,s-r*.20-.25)*.9,LEATHER);
 float si=t<L_*.5?t-t0*L_:t-(1.-t0)*L_,y=dot(w,v);float d=rect(vec2(si,y+r*.1),vec2(r*.30+.35,r*.28+.3),.2);return U(o,max(max(d,-(d+.55)),abs(w.z-r*.98)-.5),STEEL);}
// a round hatch lid: a steel ring, an olive lid with a raised cross, a latch over its edge. turn: of the cross
vec3 hatch(vec3 o,vec3 p,float R,float turn){float l=length(p.xy);if(l>R+3.)return o;o=U(o,dome(abs(l-R*.90)-R*.10,p.z,2.4,R*.05+.2),STEEL,.1);o=U(o,plate(l-R*.80,p.z,2.,R*.08),PAINT);vec2 q=rot(turn)*p.xy;q=abs(q);if(q.y>q.x)q=q.yx;float d=max(q.y-R*(.17-.07*q.x/R*1.4),q.x-R*.60);o=U(o,plate(d,p.z-1.2,2.4,.6),PAINT);o=U(o,plate(l-R*.17,p.z-1.8,2.6,.5),STEEL);
 vec2 e=rot(.7+turn)*p.xy-vec2(0.,R*.80);return U(o,plate(rect(e,vec2(R*.17,R*.24),.6),p.z-1.6,2.6,.7),STEEL,.2);}
// a steel plate with an X pressed into it
vec3 xplate(vec3 o,vec3 p,vec2 b,float r){float d=rect(p.xy,b,r);if(d>3.)return o;o=U(o,plate(d,p.z,1.6,.7),STEEL,.25);vec2 n=normalize(vec2(b.y,b.x)),q=abs(p.xy);float x=max(abs(dot(q,vec2(n.x,-n.y)))-.32,rect(p.xy,b*.80,.3));return U(o,bead(x-.35,.75,p.z-1.5)*.9,STEEL);}
// a small lamp under an armoured hood. b: half as wide and high; w: which light
vec3 eye(vec3 o,vec3 p,vec3 at,float turn,vec2 b,float w){vec3 q=p-at;if(length(q.xy)>b.x+b.y+7.)return o;q.xy=rot(turn)*q.xy;float d=rect(q.xy,b,b.y*.8);o=U(o,plate(d-1.3,q.z,1.8,.7),CAST);o=U(o,max(d-.3,abs(q.z-1.6)-.5),BLACK);o=U(o,egg(vec3(max(abs(q.x)-b.x+b.y,0.),q.y-.2,q.z-1.9),vec3(b.y,b.y,1.2)),LAMP,w);
 float h=quad(vec2(abs(q.x),q.y),vec2(-9.,-b.y-2.4),vec2(b.x+1.,-b.y-2.4),vec2(b.x+2.2,-b.y*.30),vec2(-9.,-b.y*.30));return U(o,plate(h,q.z-2.2,2.4,.9),STEEL,.05);}
// black slits in a panel, n of them on each side of the middle; ridges pressed out of a panel, m their paint
vec3 vent(vec3 o,vec3 p,vec3 at,float step_,float high,float n){vec3 q=p-at;float x=q.x-clamp(floor(q.x/step_+.5),-n,n)*step_;return U(o,box(vec3(x,q.y,q.z),vec3(step_*.24,high,.7),.3),BLACK);}
vec3 ribs(vec3 o,vec3 p,vec3 at,float step_,float high,float n,float lean){vec3 q=p-at;q.x+=q.y*lean;float x=q.x-clamp(floor(q.x/step_+.5),-n,n)*step_;return U(o,(bar(vec3(x,q.y,q.z),vec3(0.,-high,0.),vec3(0.,high,-.3),step_*.27,step_*.27))*.9,PAINT);}
// a gun from a to b: an olive sleeve with a white ring, a bare tube, a muzzle brake with two slots
vec3 gun(vec3 o,vec3 p,vec3 a,vec3 b,float r){vec3 u=normalize(b-a);float L_=length(b-a);vec3 q=p-a;float t=dot(q,u);vec3 w=q-u*t;if(length(w)>r*3.+2.)return U(o,max(length(w)-r*2.2,max(-t,t-L_)-1.),GUARD);o=U(o,rod(p,a,b,r,r*.92,.3).x,STEEL,.15);
 o=U(o,rod(p,a,a+u*L_*.46,r*1.42,r*1.22,.5).x,PAINT,livery(t-L_*.38,r*.45));o=U(o,rod(p,a+u*(L_*.46-.4),a+u*(L_*.46+r*.7),r*1.32,r*1.32,.4).x,CAST);
 vec3 m=b-u*r*4.4;o=U(o,smax(rod(p,m,b,r*1.62,r*1.72,.5).x,-max(abs(abs(t-L_+r*2.4)-r*.95)-r*.42,r*.55-w.z),.3),STEEL);o=U(o,rod(p,m+u*.4,b-u*.4,r*1.2,r*1.2,.2).x,BLACK);return U(o,rod(p,b,b+u*.35,r*1.1,r*1.1,.1).x,BLACK);}
// a twisted steel rope along the curve a, b, c
vec3 rope(vec3 o,vec3 p,vec3 a,vec3 b,vec3 c,float r){vec2 k=curve(p,a,b,c);if(k.x>r+3.)return U(o,k.x-r-.6,GUARD);float L_=length(b-a)+length(c-b);return U(o,(k.x-r-r*.16*sin(k.y*L_*2.4/r+(p.y-p.z)*1.5/r))*.8,CAST);}
// a shell along y, its nose at y0, its case ends at y1 (y1 > y0)
vec3 shot(vec3 o,vec3 q,float y0,float y1,float r){float H=y1-y0,n=y0+H*.42;if(abs(q.x)>r+4.)return o;float t=sat((q.y-y0)/(n-y0));float rr=r*.92*sqrt(max(1.-(1.-t)*(1.-t),0.));o=U(o,max(length(q.xz)-rr,max(y0-q.y,q.y-n))*.7,PAINT,livery(q.y-n+r*.55,r*.22));o=U(o,rod(q,vec3(0.,n-.2,0.),vec3(0.,n+r*.4,0.),r*1.02,r*1.02,.2).x,CAST);o=U(o,rod(q,vec3(0.,n+r*.4,0.),vec3(0.,y1,0.),r*.96,r*1.02,.4).x,GOLD);return U(o,rod(q,vec3(0.,y1-r*.4,0.),vec3(0.,y1,0.),r*1.18,r*1.18,.3).x,GOLD);}
// what stands round every overdrive: a track laid in a ring, the groove for the game's own ring at 36.2, an armour plate with a stripe in each corner. c: from the middle
vec3 surround(vec3 o,vec3 c){float l=length(c.xy),a=atan(c.x,-c.y);vec2 k=abs(c.xy);
 {float s=6.28318/36.,e=abs(fract(a/s+.5)-.5)*s*l;o=U(o,plate(max(abs(l-41.2)-2.3,e-s*41.2*.5+.32),c.z,2.,.6),CAST);o=U(o,box(vec3(l-41.4,e,c.z-1.),vec3(1.3,2.,1.7),.35),STEEL,.35);}
 {vec2 u=vec2((k.x+k.y)*.7071,(k.y-k.x)*.7071);float d=max(rect(k-vec2(31.6),vec2(11.6),3.6),max(41.6-l,abs(u.y)-12.+(u.x-42.)*.30));o=U(o,plate(d,c.z-1.7,2.4,1.),PAINT,livery(u.x-47.2,1.1));o=bolt(o,vec3(u,c.z),vec3(53.2,0.,3.6),1.9);}
 o=U(o,max(abs(l-36.2)-3.3,abs(c.z+1.6)-1.),BLACK);o=U(o,bead(abs(l-39.5)-.7,.7,c.z-1.7),STEEL);return U(o,bead(abs(l-32.7)-1.1,1.1,c.z-.6),STEEL);}
#define LIT (awake>.5?LAMP:BLACK)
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
vec3 sky(vec3 r){float u=-r.y+.10*r.x;vec3 top=mix(vec3(1.,1.,1.),vec3(.40,.44,.50),smoothstep(.14,.95,u)),low=mix(vec3(.045,.048,.052),vec3(.38,.38,.38),smoothstep(.04,.90,-u));vec3 c=mix(low,top,smoothstep(-.04,.10,u));c+=vec3(.95,.98,1.)*.45*smoothstep(.14,.06,abs(r.x+.62))*smoothstep(-.2,.1,u);return c;}
vec3 haze(vec3 r){float u=-r.y-.18*r.x;return mix(vec3(.095,.100,.108),vec3(.86,.89,.92),smoothstep(-.75,.85,u));}
vec3 lampOf(float w){return w>4.5?vec3(1.,.10,.04):(w>3.5?vec3(.55,1.,.08):(w>2.5?vec3(1.,.30,.03):(w>1.5?vec3(.06,.80,1.):vec3(1.,.42,.04))));}
vec3 coat(float w){return w<.5?paint:(w<1.5?vec3(.80,.78,.70):(w<2.5?paint*.45:vec3(.62,.50,.28)));}
vec3 bare(vec3 m){return m.y==PAINT?coat(m.z)*.7:(m.y==CHROME?vec3(.50,.50,.48):(m.y==CREAM?vec3(.70):(m.y==LAMP?lampOf(m.z):(m.y==PLASMA?vec3(1.,.42,.06)*awake:(m.y==TINT?tint*.6:(m.y==CANVAS?vec3(.34,.27,.16):(m.y==GOLD?vec3(.42,.31,.13):(m.y==PIT||m.y==BLACK||m.y==RUBBER||m.y==LEATHER?vec3(.03):vec3(.20,.195,.185)))))))));}
vec3 ramp(vec3 a,vec3 b,vec3 c,float q){return mix(mix(a,b,smoothstep(.03,.56,q)),c,smoothstep(.50,1.04,q));}
const vec3 L=vec3(-.47,-.70,.54),V=vec3(0,0,1);
vec4 lit(vec3 p,vec3 what,out vec3 glow){
 float m=what.y,w=what.z;glow=vec3(0);vec3 l=normalize(L),n=normalAt(p,.045);
 if(m==PLASMA&&w>5.){float f=fbm(vec3(p.xy*.22,3.)),r=sat(w-10.+(f-.5)*.5);return vec4(mix(vec3(.030,.032,.034),mix(vec3(.50,.10,.015),vec3(.040,.018,.012),smoothstep(0.,.85,r)),awake),1.);} // embers far behind, w from 10 (glowing) to 11 (out)
 if(m==PLASMA){ // the fire of a furnace
  float f=fbm(vec3(p.xy*.22,3.)),r=sat(w+(f-.5)*.16);vec3 c=mix(vec3(1.,.86,.46),vec3(1.,.56,.09),smoothstep(.0,.45,r));c=mix(c,vec3(.70,.20,.025),smoothstep(.46,.92,r));c=mix(c,vec3(.16,.035,.008),smoothstep(.84,1.05,r)*.9);glow=mix(vec3(.80,.38,.07),vec3(.30,.05,.01),sat(r*1.2));return vec4(mix(vec3(.030,.032,.034),c,awake),1.);}
 float sh=shade(p+n*.08,l),ao=open(p,n),d=dot(n,l),up=sat(-n.y*.8+.35),fr=pow(1.-sat(n.z),3.);vec3 r=reflect(-V,n),h=normalize(l+V);
 if(m==PIT)return vec4(vec3(.040,.044,.047)*(.30+.70*ao)*(.5+.5*sh),.92);
 if(m==BLACK){vec3 c=vec3(.044,.046,.048)*(.4+.9*sat(d)*sh)*ao+sky(r)*(.045+.25*fr)*ao;c+=vec3(1.,.97,.9)*pow(sat(dot(n,h)),34.)*.42*sh;return vec4(c,1.);}
 if(m==LAMP){float f=sat(n.z);vec3 mid=lampOf(w),deep=mid*vec3(.52,.28,.45),hot=mix(mid,vec3(1.,.98,.86),.72);vec3 c=mix(deep,mid,smoothstep(.05,.62,f*.75+.35*sat(d)));c=mix(c,hot,smoothstep(.55,1.,f*.60+.5*sat(d)));c+=vec3(1.)*pow(sat(dot(n,h)),70.)*.9;glow=mid*.55;return vec4(mix(c*.42,c,max(awake,.55)),1.);}
 float be=bulge(p,n,.26)*1.7,b2=bulge(p,n,.6)*1.3;vec3 hi=vec3(1.)*(pow(sat(dot(n,h)),90.)*1.0+pow(sat(dot(n,h)),14.)*.13)*sh;
 if(m==CREAM){bool bone=w<0.;if(bone)w=-1.-w; /* below 0: old bone, -1 clean, -2 dark */ vec3 c=mix(bone?vec3(1.02,.89,.60):vec3(.90,.92,.93),vec3(.035,.038,.042),w)*(.42+.60*sat(d*.85+.15)*mix(.5,1.,sh))*mix(.42,1.,ao);c=mix(c,vec3(1.,.97,.87),sat(be*.08)*.6);return vec4(c+hi*.6+haze(r)*(.05+.25*fr)*ao,1.);}
 if(m==RUBBER){float q=.30+.95*sat(d*.85+.15)*mix(.35,1.,sh)+.25*up*ao;vec3 c=(w>.5?vec3(.62,.63,.62):vec3(.066,.068,.072)*(.85+.3*n3(p*2.6)))*q*mix(.35,1.,ao);c+=vec3(.9,.95,1.)*(pow(sat(dot(n,h)),7.)*.085*sh+.10*fr*ao)*(w>.5?.4:1.);c=mix(c,vec3(.012),sat(-b2*.42)*.8);c+=vec3(.10)*sat(be*.08)*sat(d+.4);return vec4(c,1.);}
 vec3 near=vec3(0);float hit=0.;{float t=.30;for(int i=0;i<20;i++){vec3 q=map(p+n*.06+r*t);if(q.x<.03){hit=1.-smoothstep(6.,12.,t);near=bare(q);break;}t+=max(q.x,.06);if(t>12.)break;}}
 float seam=sat(-b2*.42),worn=sat(be*.080);
 if(m==CANVAS||m==LEATHER){float g=n3(p*vec3(1.6,1.6,1.6)),q=.16+1.02*sat(d*.85+.15)*mix(.34,1.,sh)+.20*up*ao;vec3 k=m==CANVAS?mix(vec3(.56,.44,.26),vec3(.78,.64,.41),g):mix(vec3(.17,.095,.05),vec3(.27,.155,.085),g);vec3 c=k*q*mix(.28,1.,ao);
  c+=vec3(1.,.95,.85)*pow(sat(dot(n,h)),m==CANVAS?8.:22.)*(m==CANVAS?.06:.16)*sh;c=mix(c,k*vec3(.16,.13,.10),seam*.9);c=mix(c,k*1.65,worn*sat(d+.35)*.55);return vec4(c,1.);}
 if(m==PAINT){
  // old olive paint: dull, darker and brown in its corners, gone to the bare steel on its edges and in a few scratches
  float f1=fbm(p*.33+11.),f2=n3(p*1.7+5.),f3=n3(p*.75+31.);if(w>3.5){f1=.5;f2=.35;f3=.35;}vec3 k=coat(w>3.5?0.:w); /* w 4: even, for a piece the game stretches */
  if(w>.5&&w<1.5)k=mix(k,paint*1.05,smoothstep(.56,.66,f2*.55+f3*.45)*.9);
  k*=.80+.42*f1;
  vec2 u=vec2(dot(p.xy,vec2(.80,.60)),dot(p.xy,vec2(-.60,.80)));float line_=smoothstep(.035,.0,abs(n3(vec3(u.x*.9,u.y*.10,2.))-.5))*smoothstep(.56,.66,n3(p*.22+3.))*step(w,3.5);
  float chip=sat(smoothstep(.26,.50,worn*(.42+.95*f2))+smoothstep(.80,.84,f2*.6+f3*.4)*.8+line_*.55);
  float q=.17+.98*sat(d*.88+.12)*mix(.30,1.,sh)+.24*up*ao;vec3 c=k*q*mix(.32,1.,ao)+k*k*.25*sat(n.z)*ao;c+=mix(haze(r),near,hit*.7)*(.030+.22*fr)*ao;c+=vec3(1.,.98,.92)*pow(sat(dot(n,h)),18.)*.13*sh;
  vec3 iron=vec3(.60,.59,.56)*(.20+.95*sat(d*.8+.25)*mix(.4,1.,sh))+vec3(1.)*pow(sat(dot(n,h)),30.)*.35*sh;
#ifdef SPILL
  c+=spill(p,n)*(k*.9+.10)*mix(.4,1.,ao)*awake;
#endif
  c=mix(c,vec3(.050,.034,.020)*(.4+q),sat(smoothstep(.55,.80,f1)*(1.-ao*.8))*.5);c=mix(c,iron,chip*.92);c=mix(c,vec3(.022,.017,.011),seam*.90);return vec4(c,1.);}
 if(m==CHROME){vec3 c=mix(sky(r),near,hit*.8)*(w>.5?vec3(.60,.59,.56):vec3(.90,.89,.86))*mix(.40,1.,ao)*(.72+.28*sh);c+=hi*.8;
#ifdef SPILL
  c+=spill(p,n)*.8*mix(.4,1.,ao)*awake;
#endif
  c=mix(c,vec3(.02),seam*.8);c=mix(c,vec3(1.),worn*sat(d+.4)*.7);return vec4(c,1.);}
 // old steel, a little brown; CAST is the dark one, GOLD brass; w: darker
 float g=fbm(p*.42+3.),br=n3(p*vec3(1.1,2.6,1.1));vec3 base=m==GOLD?mix(vec3(.60,.42,.16),vec3(.86,.66,.30),g*.5+.5*br):mix(vec3(.40,.385,.36),vec3(.64,.625,.60),g*.55+.45*br)*(m==CAST?.44:1.);vec3 e=mix(haze(r),near,hit*.7);
 vec3 c=base*e*(.58+.42*sh)*mix(.32,1.,ao);c+=base*sat(d)*sh*.34;c+=sky(r)*.10*ao;c+=hi*.62;
#ifdef SPILL
 c+=spill(p,n)*vec3(.55,.52,.50)*mix(.4,1.,ao)*awake;
#endif

 c=mix(c,vec3(.070,.046,.026)*(.3+sat(d)),smoothstep(.50,.72,g)*(1.-ao*.7)*.55);c=mix(c,vec3(.024,.017,.011),sat(-b2*.40)*.86);c=mix(c,vec3(.93,.92,.90),sat(be*.085)*(.25+.75*sat(d*.7+.5))*.80);return vec4(c*(1.-w*.45),1.);
}
// a sign: a drop of coloured glass, lit from behind
vec4 enamel(vec3 p,out vec3 glow){vec3 l=normalize(L),n=normalAt(p,.045),h=normalize(l+V);float d=dot(n,l),be=bulge(p,n,.26)*1.7,q=sat(.52+.60*d-.10*(1.-n.z));vec3 c=mix(tint*.30,tint,smoothstep(.12,.78,q));c=mix(c,mix(tint,vec3(1),.62),smoothstep(.82,1.10,q)*.85);c=mix(c,mix(tint,vec3(1),.72),sat(be*.07)*sat(d+.5)*.6);c+=vec3(1.)*pow(sat(dot(n,h)),50.)*.45;glow=tint*.42;return vec4(c,1.);}
void main(){
 vec2 at=from+gl_FragCoord.xy*unit;vec3 p=vec3(at,34.);vec3 q;bool hit=false;
 for(int i=0;i<170;i++){q=map(p);if(q.x<.012){if(q.y!=GUARD){hit=true;break;}}p.z-=max(q.x*.8,.012);if(p.z<-26.)break;}
 if(!hit){colour=vec4(0);light=vec4(0);return;}
 vec3 g;vec4 c=q.y==TINT?enamel(p,g):lit(p,q,g);colour=vec4(sat(c.rgb)*c.a,c.a);light=vec4(g*(q.y==LAMP?max(awake,.5):awake),q.y==PLASMA||q.y==LAMP?1.:0.);
}
