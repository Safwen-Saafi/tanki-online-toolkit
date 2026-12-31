#version 330
// The Legacy sculptor's tools: shapes as distances, and the light on them as it was painted by hand on the tanks of the old game: moss green with pale edges and black grooves (PAINT; w 0 moss, 1 pale, 2 dark,
// 4 even, for what the game stretches), bare silver (STEEL, CAST the dark one), brass (GOLD), the boards of a drop box (WOOD, its w from `grain`), the cloth of a parachute (CLOTH), crystal (GEM), lamps.
// One unit is one of the game's interface pixels; x goes right, y down, z towards the eye.
// A part gives `vec3 map(vec3 p)`: how far its nearest thing is, what that is made of, and one more number for that.
uniform vec2 size;      // of the part, in units
uniform vec2 from;      // this tile's corner, in units
uniform float unit;     // one sample, in units
uniform float awake;    // 1: the engine runs
uniform vec3 tint;      // the colour of a sign
uniform vec3 paint;     // of the tank
uniform vec3 wood;      // of a drop box
uniform sampler2D pic;  // how far each place is from a drawn outline (signs, letters)
layout(location=0) out vec4 colour;
layout(location=1) out vec4 light;
const float STEEL=1.,CHROME=2.,PAINT=3.,BLACK=4.,PIT=5.,HEAT=6.,GOLD=7.,LAMP=8.,PLASMA=9.,TINT=10.,CREAM=11.,GUARD=12.,CAST=13.,RUBBER=14.,WOOD=16.,CLOTH=17.,GEM=18.;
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
#define LIT_ (awake>.5?LAMP:BLACK)
#define LIT LIT_
// a rivet in its dark ring, as they were painted
vec3 nail(vec3 o,vec3 p,vec3 at,float r,float m){vec3 q=p-at;if(length(q)>r*3.+1.)return o;o=U(o,length(vec2(length(q.xy)-r*1.12,q.z+.1))-r*.36,BLACK);return U(o,egg(q,vec3(r*.92,r*.92,r*.85)),m);}
vec3 nail(vec3 o,vec3 p,vec3 at,float r){return nail(o,p,at,r,PAINT);}
// a black groove from a to b on a plate whose top is at z
vec3 seam(vec3 o,vec3 p,vec2 a,vec2 b,float z){return U(o,max(cap2(p.xy,a,b,.42,.42),abs(p.z-z)-.35),BLACK);}
// what a board is made of: kind 0 the box's own colour, 1 gold, 2 plain wood; x: the place across its grain
float grain(float kind,float x){return kind+.01+.97*fract(x/24.+.37);}
// a board: d its outline
vec3 board(vec3 o,float d,float z,float high,float kind,float across){return U(o,plate(d,z,high,.55),WOOD,grain(kind,across));}
float frame3(vec3 p,vec3 b,float e){p=abs(p)-b;vec3 q=abs(p+e)-e;return min(min(length(max(vec3(p.x,q.y,q.z),0.))+min(max(p.x,max(q.y,q.z)),0.),length(max(vec3(q.x,p.y,q.z),0.))+min(max(q.x,max(p.y,q.z)),0.)),length(max(vec3(q.x,q.y,p.z),0.))+min(max(q.x,max(q.y,p.z)),0.));}
// how a drop box is turned to you: its top and two of its sides
vec3 turned(vec3 v,float pitch,float yaw){v.yz=rot(pitch)*v.yz;v.xz=rot(yaw)*v.xz;return v;}
// a drop box, h: half its side; its boards, the frame on its edges, a crystal pressed on its sides. gap: the light between its boards (0 to 1)
vec3 crate(vec3 o,vec3 q,float h,float kind,float gap){float e=h*.15,big=max(abs(q.x),max(abs(q.y),abs(q.z)));if(big>h+4.)return U(o,big-h-1.,GUARD);vec3 a=abs(q);bool top=a.y>a.x&&a.y>a.z;float u=top?q.x:q.y,v=top?q.z:(a.x>a.z?q.z:q.x);
 float s=h*.56,k=abs(fract(u/s+.5)-.5)*s; // boards on each side
 float in_=box(q,vec3(h*.93),.1);o=U(o,max(in_,.14+.30*gap*step(.5,awake)-k),WOOD,grain(kind,u));o=U(o,box(q,vec3(h*.90),.1),gap>.01&&awake>.5?LAMP:BLACK,1.);
 float f=frame3(q,vec3(h),e)-.12;o=U(o,f,WOOD,grain(kind,(a.y>h-2.*e)?q.y*1.7+3.:v*1.7+9.));
 if(!top){vec2 g=vec2(abs(v),q.y);float d=max(dot(g,vec2(.74,.67)),dot(g,vec2(.80,-.60)))-h*.40;o=U(o,max(min(abs(d+h*.05)-h*.065,d+h*.27),abs(max(a.x,a.z)-h*.95)-.35),CREAM,.0);}
 return o;}
// the lid on an old turret: a round plate with a bar across it, a small cap beside it, both on one bracket. m: what of
vec3 lid(vec3 o,vec3 p,float R,float turn,float m){vec2 e=rot(turn)*p.xy;float l=length(e);if(l>R*2.9)return o;vec2 c=vec2(-R*1.30,-R*.86);
 float b=min(six(e,vec2(-R*1.5,-R*1.35),vec2(-R*.9,-R*1.35),vec2(-R*.1,-R*.8),vec2(R*.4,R*.1),vec2(-R*.7,R*.7),vec2(-R*1.45,-R*.2)),1e3);o=U(o,plate(b-R*.16,p.z,.9,.4),BLACK);o=U(o,plate(b,p.z,1.7,.7),m);
 o=U(o,plate(length(e-c)-R*.62,p.z-.3,1.4,.3),BLACK);o=U(o,dome(length(e-c)-R*.48,p.z-.8,2.2,R*.16),m);
 o=U(o,plate(l-R*1.13,p.z-.3,1.5,.4),BLACK);o=U(o,plate(l-R,p.z-.7,2.,R*.14),m);o=U(o,max(abs(e.y)-R*.36,max(l-R*.9,abs(p.z-2.75)-.3)),BLACK);return U(o,dome(max(abs(e.y)-R*.25,abs(e.x)-R*1.02),p.z-1.6,3.1,R*.12),m);}
// a small door with two hinges, b: half as wide and high
vec3 door(vec3 o,vec3 p,vec2 b,float m){float d=rect(p.xy,b,1.);if(d>4.)return o;o=U(o,plate(d-.55,p.z,.8,.3),BLACK);o=U(o,plate(d,p.z-.4,1.7,.7),m);o=U(o,plate(rect(vec2(p.x,p.y-b.y+.5),vec2(b.x*.34,1.1),.4),p.z-1.4,1.,.3),BLACK);
 vec3 q=vec3(abs(p.x)-b.x*.58,p.y+b.y,p.z);o=U(o,box(q-vec3(0.,0.,1.6),vec3(b.x*.17+.3,1.9,1.5),.5),m);return U(o,box(q-vec3(0.,.1,3.),vec3(.35,1.3,.4),.2),BLACK);}
// black slits with a pale lip, side by side along x: n on each side of the middle, `step_` apart; b: half as wide and high
vec3 slots(vec3 o,vec3 p,vec3 at,float step_,float n,vec2 b){vec3 q=p-at;float x=q.x-clamp(floor(q.x/step_+.5),-n,n)*step_;float d=rect(vec2(x,q.y),b,.4);if(d>3.)return o;o=U(o,length(vec2(d-.35,q.z))-.42,PAINT,1.);return U(o,max(d,abs(q.z)-.35),BLACK);}
// small round holes, n by m
vec3 holes(vec3 o,vec3 p,vec3 at,float s,float n,float m){vec3 q=p-at;vec2 k=q.xy-clamp(floor(q.xy/s+.5),vec2(-n,-m),vec2(n,m))*s;return U(o,max(length(k)-s*.33,abs(q.z)-.35),BLACK);}
// an old track seen from outside: silver links s apart, their pins; broad links have a ridge. y its middle, h half its width
vec3 pads(vec3 o,vec3 p,float y,float x0,float x1,float s,float h){float v=abs(p.y-y);if(v>h+4.)return o;float e=max(x0-p.x,p.x-x1),c=p.x/s,k=abs(fract(c+.5)-.5)*s,b=abs(fract(c)-.5)*s;
 o=U(o,plate(max(max(v-h,k-min(s*.40,s*.5-.55)),e),p.z,2.2,s>12.?1.1:.7),STEEL,s>12.?.05:.25);o=U(o,max(box(vec3(b,v-h*.56,p.z-.6),vec3(min(s*.22,1.5),h*.20,1.2),.3),e),STEEL,s>12.?.35:.62);if(s>12.)o=U(o,max(plate(max(k-s*.10,v-h*.78),p.z-1.2,2.6,.9),e),STEEL);return U(o,max(max(v-h*.9,e),abs(p.z)-1.),BLACK);}
// an old road wheel: dark, a ring in a ring, a silver hub
vec3 wheel(vec3 o,vec3 p,float r){float l=length(p.xy);if(l>r+4.)return o;o=U(o,dome(l-r,p.z,2.,.9),RUBBER);o=U(o,bead(abs(l-r*.72)-.2,.55,p.z-1.7),CAST);o=U(o,plate(l-r*.46,p.z-.8,1.8,.5),CAST);return U(o,egg(p-vec3(0,0,2.4),vec3(r*.24,r*.24,1.)),STEEL);}
// the bare silver gun of the old Smoky from a to b: a thick root, a ring, a thinner tube, a square end with two holes
vec3 barrel(vec3 o,vec3 p,vec3 a,vec3 b,float r){vec3 u=normalize(b-a);float L_=length(b-a);vec3 q=p-a;float t=dot(q,u);vec3 w=q-u*t;if(length(w)>r*3.+2.)return U(o,max(length(w)-r*2.2,max(-t,t-L_)-1.),GUARD);
 o=U(o,rod(p,a,b,r,r*.94,.3).x,STEEL,.02);o=U(o,rod(p,a,a+u*L_*.34,r*1.30,r*1.24,.6).x,STEEL,.12);o=U(o,rod(p,a+u*L_*.34,a+u*(L_*.34+.7),r*1.12,r*1.12,.1).x,BLACK);
 vec3 v=normalize(cross(vec3(0,0,1),u));float y=dot(w,v),e=t-(L_-r*1.7);o=U(o,box(vec3(e,y,w.z),vec3(r*1.7,r*1.36,r*1.36),r*.4),STEEL,.06);o=U(o,max(rect(vec2(abs(e+r*.1)-r*.62,y),vec2(r*.30,r*.42),.2),abs(w.z-r*1.36)-.35),BLACK);return U(o,rod(p,a+u*(L_-r*3.9),a+u*(L_-r*3.4),r*1.10,r*1.10,.1).x,BLACK);}
// the slotted gun of the old Railgun along x, from x0 to x1 (x1 > x0), y its middle: moss, a black slot every s
vec3 rail(vec3 o,vec3 p,float y,float z,float x0,float x1,float h,float s){vec3 q=vec3(p.x-(x0+x1)*.5,p.y-y,p.z-z);float H=(x1-x0)*.5,d=max(abs(q.x)-H,abs(q.y)-h);if(d>5.)return U(o,d-1.,GUARD);
 o=U(o,plate(cut(q.xy,vec2(H,h),h*.5),q.z,h*.95,h*.42),PAINT);float n=floor((H-s*.75)/s),x=q.x-clamp(floor(q.x/s+.5),-n,n)*s;d=rect(vec2(x,q.y),vec2(s*.33,h*.34),.3);o=U(o,length(vec2(d-.3,q.z-h*1.12))-.42,PAINT,1.);return U(o,max(d,abs(q.z-h*1.05)-.45),BLACK);}
// a small lamp in a silver ring
vec3 eye(vec3 o,vec3 p,vec3 at,vec2 b,float w){vec3 q=p-at;if(length(q.xy)>b.x+b.y+7.)return o;float d=rect(q.xy,b,min(b.x,b.y)*.8);o=U(o,plate(d-1.5,q.z,1.5,.5),STEEL,.1);o=U(o,max(d-.4,abs(q.z-1.2)-.5),BLACK);return U(o,egg(vec3(max(abs(q.x)-b.x+b.y,0.),q.y,q.z-1.5),vec3(b.y,b.y,1.1)),LAMP,w);}
// what stands round every overdrive: the stand of an old flag, eight plates: four of silver, four of moss with a lamp that burns when it is full; the groove for the game's own ring at 36.2. c: from the middle
vec3 surround(vec3 o,vec3 c){float l=length(c.xy);vec2 k=abs(c.xy);if(k.y>k.x)k=k.yx; /* the nearest of the four sides */ vec2 u=vec2((abs(c.x)+abs(c.y))*.7071,abs(abs(c.y)-abs(c.x))*.7071);
 float oct=max(k.x-43.2,u.x-46.4),ring=39.7-l;
 o=U(o,plate(max(oct,ring),c.z+1.,1.6,.5),BLACK);
 o=U(o,plate(max(oct+.4,ring),c.z-.4,2.6,1.6),PAINT);
 {float d=max(max(k.y-9.4-(k.x-40.)*-.5,k.x-43.6),ring+.2);o=U(o,plate(d-.5,c.z-.6,2.2,.3),BLACK);o=U(o,plate(d,c.z-1.6,2.6,1.1),STEEL,.05);}
 {vec3 q=vec3(u.y,u.x-43.1,c.z-2.6);float d=rect(q.xy,vec2(4.4,1.5),.7);o=U(o,plate(d-1.1,q.z,.9,.4),STEEL,.3);o=U(o,max(d,abs(q.z-.6)-.5),LIT_,4.);}
 o=nail(o,vec3(u.y,u.x,c.z),vec3(9.4,43.,2.5),1.1);
 o=U(o,max(abs(l-36.2)-3.3,abs(c.z+1.6)-1.),BLACK);o=U(o,bead(abs(l-39.7)-.6,.7,c.z-1.7),STEEL,.1);return U(o,bead(abs(l-32.7)-1.,1.1,c.z-.6),STEEL,.2);}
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
vec3 lampOf(float w){return w>4.5?vec3(1.,.10,.04):(w>3.5?vec3(.42,1.,.16):(w>2.5?vec3(1.,.30,.03):(w>1.5?vec3(.06,.80,1.):vec3(1.,.42,.04))));}
vec3 coat(float w){return w<.5?paint:(w<1.5?mix(paint,vec3(.80,.86,.55),.16):(w<2.5?paint*.46:paint));}
vec3 plank(float w){return w<1.?wood:(w<2.?vec3(.96,.66,.10):vec3(.46,.33,.17));}
vec3 bare(vec3 m){return m.y==PAINT?coat(m.z)*.7:(m.y==CHROME?vec3(.50,.50,.48):(m.y==CREAM?vec3(.70):(m.y==LAMP?lampOf(m.z):(m.y==PLASMA?vec3(1.,.42,.06)*awake:(m.y==TINT?tint*.6:(m.y==WOOD?plank(m.z)*.6:(m.y==CLOTH?vec3(.60):(m.y==GEM?tint*.5:(m.y==GOLD?vec3(.42,.31,.13):(m.y==PIT||m.y==BLACK||m.y==RUBBER?vec3(.03):vec3(.22,.225,.235)))))))))));}
vec3 ramp(vec3 a,vec3 b,vec3 c,float q){return mix(mix(a,b,smoothstep(.03,.56,q)),c,smoothstep(.50,1.04,q));}
const vec3 L=vec3(-.47,-.70,.54),V=vec3(0,0,1);
vec4 lit(vec3 p,vec3 what,out vec3 glow){
 float m=what.y,w=what.z;glow=vec3(0);vec3 l=normalize(L),n=normalAt(p,.045);
 if(m==PLASMA&&w>19.){float r=sat(w-20.+(fbm(vec3(p.xy*.16,3.))-.5)*.22);vec3 c=mix(vec3(1.,.80,.34),vec3(.86,.44,.06),smoothstep(0.,.42,r));c=mix(c,vec3(.055,.030,.010),smoothstep(.30,1.,r));return vec4(mix(vec3(.030,.032,.030),c,awake),1.);} // golden light, w from 20 (bright) to 21 (out)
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
 if(m==WOOD||m==CLOTH){float q=.15+1.02*sat(d*.85+.15)*mix(.34,1.,sh)+.22*up*ao;vec3 k;
  if(m==WOOD){float a=fract(w)*24.,g=n3(vec3(a*2.6,p.x*.10,p.y*.10)),g2=n3(vec3(a*.55+9.,(p.x+p.y)*.07,3.));k=plank(w)*(.52+.46*g+.34*g2);k=mix(k,k*.35,smoothstep(.10,.03,abs(g-.5))*smoothstep(.45,.62,g2)*.8);}
  else k=vec3(1.22,1.24,1.20)*(.88+.12*n3(p*1.3))*(w>.5?.78:1.);
  vec3 c=k*q*mix(.22,1.,ao);c+=vec3(1.,.97,.9)*pow(sat(dot(n,h)),12.)*.07*sh;
#ifdef SPILL
  c+=spill(p,n)*(k*.9+.08)*mix(.4,1.,ao)*awake;
#endif
  c=mix(c,k*vec3(.12,.10,.08),seam*.9);c=mix(c,min(k*1.9+.05,vec3(1.)),worn*sat(d+.35)*.62);return vec4(c,1.);}
 if(m==GEM){ // a crystal: each of its faces its own light, bright edges; lit from inside when it is full
  float f=sat(dot(n,normalize(vec3(-.35,-.62,.70)))),g=sat(dot(n,normalize(vec3(.62,.30,.55))));vec3 c=mix(tint*.10,tint*.92,smoothstep(.30,.98,f));c+=tint*.34*pow(g,4.);c=mix(c,vec3(1.),smoothstep(.95,1.,f)*.45);c+=sky(r)*.16;c=mix(c,mix(tint,vec3(1.),.75),sat(be*.10)*.75);c+=hi*.6;
  float deep_=.5+.5*n3(p*.35);glow=tint*.30;return vec4(mix(c*.55,c*1.05+tint*.16*deep_,awake),1.);}
 if(m==PAINT){
  // the green of the old tanks, painted by hand: blotches and thin pale scratches, a pale line on each edge, black in each groove; no real shine
  float f1=fbm(p*.30+11.),f2=n3(p*1.5+5.),f3=n3(p*.62+31.);if(w>3.5){f1=.5;f2=.4;f3=.4;}vec3 k=coat(w);
  k*=.66+.50*f1+.22*f3;k=mix(k,mix(paint,vec3(.78,.84,.50),.42),smoothstep(.58,.80,f1*.6+f2*.4)*.55*step(w,3.5));
  vec2 u=vec2(dot(p.xy,vec2(.86,-.50)),dot(p.xy,vec2(.50,.86)));float line_=smoothstep(.030,.0,abs(n3(vec3(u.x*.12,u.y*1.1,2.))-.5))*smoothstep(.52,.64,n3(p*.20+3.))*step(w,3.5);
  float q=.15+1.02*sat(d*.90+.10)*mix(.26,1.,sh)+.24*up*ao;vec3 c=k*q*mix(.20,1.,ao)+k*k*.22*sat(n.z)*ao;c+=mix(haze(r),near,hit*.7)*(.018+.12*fr)*ao;c+=vec3(1.,1.,.86)*pow(sat(dot(n,h)),10.)*.09*sh;
#ifdef SPILL
  c+=spill(p,n)*(k*.9+.10)*mix(.4,1.,ao)*awake;
#endif
  vec3 pale=mix(paint,vec3(.93,.97,.74),.74)*(.30+.85*sat(d*.8+.3)*mix(.45,1.,sh));c=mix(c,pale,sat(line_*.55+smoothstep(.22,.62,worn*(.60+.65*f2))*.95));c=mix(c,vec3(.012,.016,.006),seam*.95);return vec4(c,1.);}
 if(m==CHROME){vec3 c=mix(sky(r),near,hit*.8)*(w>.5?vec3(.60,.59,.56):vec3(.90,.89,.86))*mix(.40,1.,ao)*(.72+.28*sh);c+=hi*.8;
#ifdef SPILL
  c+=spill(p,n)*.8*mix(.4,1.,ao)*awake;
#endif
  c=mix(c,vec3(.02),seam*.8);c=mix(c,vec3(1.),worn*sat(d+.4)*.7);return vec4(c,1.);}
 // old steel, a little brown; CAST is the dark one, GOLD brass; w: darker
 float g=fbm(p*.42+3.),br=n3(p*vec3(3.1,.7,1.1));vec3 base=m==GOLD?mix(vec3(.62,.42,.12),vec3(.95,.72,.26),g*.5+.5*br):mix(vec3(.46,.47,.50),vec3(.80,.81,.84),g*.5+.5*br)*(m==CAST?.34:1.);vec3 e=mix(haze(r),near,hit*.7);
 vec3 c=base*e*(.58+.42*sh)*mix(.32,1.,ao);c+=base*sat(d)*sh*.34;c+=sky(r)*.10*ao;c+=hi*.62;
#ifdef SPILL
 c+=spill(p,n)*vec3(.55,.52,.50)*mix(.4,1.,ao)*awake;
#endif

 c=mix(c,vec3(.060,.056,.050)*(.3+sat(d)),smoothstep(.50,.72,g)*(1.-ao*.7)*.45);c=mix(c,vec3(.014,.015,.016),sat(-b2*.40)*.90);c=mix(c,vec3(.95,.96,.97),sat(be*.085)*(.25+.75*sat(d*.7+.5))*.80);return vec4(c*(1.-w*.45),1.);
}
// a sign: a drop of coloured glass, lit from behind
vec4 enamel(vec3 p,out vec3 glow){vec3 l=normalize(L),n=normalAt(p,.045),h=normalize(l+V);float d=dot(n,l),be=bulge(p,n,.26)*1.7,q=sat(.52+.60*d-.10*(1.-n.z));vec3 c=mix(tint*.30,tint,smoothstep(.12,.78,q));c=mix(c,mix(tint,vec3(1),.62),smoothstep(.82,1.10,q)*.85);c=mix(c,mix(tint,vec3(1),.72),sat(be*.07)*sat(d+.5)*.6);c+=vec3(1.)*pow(sat(dot(n,h)),50.)*.45;glow=tint*.42;return vec4(c,1.);}
void main(){
 vec2 at=from+gl_FragCoord.xy*unit;vec3 p=vec3(at,34.);vec3 q;bool hit=false;
 for(int i=0;i<170;i++){q=map(p);if(q.x<.012){if(q.y!=GUARD){hit=true;break;}}p.z-=max(q.x*.8,.012);if(p.z<-26.)break;}
 if(!hit){colour=vec4(0);light=vec4(0);return;}
 vec3 g;vec4 c=q.y==TINT?enamel(p,g):lit(p,q,g);colour=vec4(sat(c.rgb)*c.a,c.a);light=vec4(g*(q.y==LAMP?max(awake,.5):awake),q.y==PLASMA||q.y==LAMP?1.:0.);
}
