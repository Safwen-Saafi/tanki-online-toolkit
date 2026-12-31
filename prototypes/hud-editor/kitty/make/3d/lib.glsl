#version 330
// The Kitty sculptor's tools: shapes as distances, and the light on them, soft as on a vinyl toy: candy plastic (CANDY; w 0 pink, 1 pale, 2 hot, 3 white, 4 even, for what the game stretches,
// 5 a supply's own), white fur (FUR; w 0 to 1 a pink cheek, 2 to 3 an apricot patch), the pads of a paw (PAD), satin (SATIN; w 0 hot pink, 1 white; .45 more: its inside), pearls, gold bells, claws.
// One unit is one of the game's interface pixels; x goes right, y down, z towards the eye.
// A part gives `vec3 map(vec3 p)`: how far its nearest thing is, what that is made of, and one more number for that.
uniform vec2 size;      // of the part, in units
uniform vec2 from;      // this tile's corner, in units
uniform float unit;     // one sample, in units
uniform float awake;    // 1: the engine runs
uniform vec3 tint;      // the colour of a sign
uniform vec3 paint;     // the pink
uniform vec3 wood;      // the candy of a supply
uniform sampler2D pic;  // how far each place is from a drawn outline (signs, letters)
layout(location=0) out vec4 colour;
layout(location=1) out vec4 light;
const float PEARL=1.,SATIN=2.,CANDY=3.,BLACK=4.,PIT=5.,PIT2=6.,GOLD=7.,LAMP=8.,PLASMA=9.,TINT=10.,CLAW=11.,GUARD=12.,PAD=13.,FUR=14.,SHINE=15.,WHISK=16.,GEM=18.;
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
float tri(vec2 p,vec2 a,vec2 b,vec2 c){float d=1e9,s=1.;edge(p,a,b,d,s);edge(p,b,c,d,s);edge(p,c,a,d,s);return s*sqrt(d);}
// a heart as an outline, 1 high from its dent to its tip about, its middle at 0
float heart2(vec2 p){p=vec2(abs(p.x),.62-p.y);if(p.y+p.x>1.)return length(p-vec2(.25,.75))-.35355;vec2 a=p-vec2(0.,1.),b=p-.5*max(p.x+p.y,0.);return sqrt(min(dot(a,a),dot(b,b)))*sign(p.x-p.y);}
#define LIT_ (awake>.5?LAMP:BLACK)
// an outline as a soft pillow: flat in its middle, a round shoulder `r` wide, never higher than `high`
float puff(float d,float z,float high,float r){float t=1.-sat(-d/r);return smax(d,(abs(z)-high*sqrt(max(1.-t*t,.0004)))*.62,.25);}
vec3 heart(vec3 o,vec3 p,vec3 at,float s,float m,float w){vec3 q=p-at;if(length(q.xy)>s*1.4+7.)return o;return U(o,puff(heart2(q.xy/s)*s,q.z,s*.36,s*.42),m,w);}
vec3 pearl(vec3 o,vec3 p,vec3 at,float r){vec3 q=p-at;if(length(q)>r*3.+6.)return o;return U(o,length(q)-r,PEARL);}
// pearls on a string that hangs from a to b, `sag` deep: n of them
vec3 pearls(vec3 o,vec3 p,vec2 a,vec2 b,float sag,float n,float r,float z){vec2 e=b-a;float t=sat((p.x-a.x)/e.x),i=floor(t*n+.5);for(float k=-1.;k<=1.;k++){float u=clamp(i+k,0.,n)/n;o=U(o,length(p-vec3(mix(a,b,u)+vec2(0.,sag*4.*u*(1.-u)),z))-r,PEARL);}return o;}
// pearls all round a circle
vec3 pearlRing(vec3 o,vec3 c,float R,float n,float r,float z){float a=atan(c.x,-c.y),s=6.28318/n,b=(fract(a/s+.5)-.5)*s,l=length(c.xy);return U(o,length(vec3(sin(b)*l,cos(b)*l-R,c.z-z))-r,PEARL);}
// a golden bell: a round body, a raised belt, a slit with a hole
vec3 bell(vec3 o,vec3 p,vec3 at,float r){vec3 q=p-at;if(length(q)>r*2.+7.)return o;o=U(o,egg(q,vec3(r,r*.96,r)),GOLD);o=U(o,length(vec2(length(q.xz)-r*.99,q.y+r*.10))-r*.13,GOLD);
 vec2 h=q.xy-vec2(0.,r*.36);o=U(o,max(length(h)-r*.19,abs(q.z-r*.92)-r*.30),BLACK);o=U(o,max(cap2(q.xy,vec2(0.,r*.36),vec2(0.,r*.92),r*.07,r*.07),abs(q.z-r*.7)-r*.45),BLACK);return U(o,length(vec2(length(q.xy-vec2(0.,-r*1.04))-r*.20,q.z))-r*.085,GOLD);}
// a satin bow, s: from its knot to the end of a loop; tails: how long its two ends are (0: none). m: what of, w: its colour
vec3 bow(vec3 o,vec3 p,vec3 at,float s,float tails,float m,float w){vec3 q=(p-at)/s;if((length(q.xy)-1.2-tails*1.5)*s>7.)return U(o,(length(q.xy)-1.2-tails*1.5)*s,GUARD);vec3 a=vec3(abs(q.x),q.yz);
 if(tails>0.){float t=quad(a.xy,vec2(.02,.05),vec2(.20,.0),vec2(.62,tails*.92),vec2(.20,tails*1.04));t=max(t,-tri(a.xy,vec2(.22,tails*1.10),vec2(.66,tails*1.0),vec2(.40,tails*.80)));o=U(o,puff(t,a.z+.10+.05*sin(a.y*9.),.12,.10)*s,m,w);}
 float d=smin(cap2(a.xy,vec2(.10,-.01),vec2(.68,-.24),.09,.27),cap2(a.xy,vec2(.10,.01),vec2(.66,.20),.09,.25),.16);d=smin(d,length((a.xy-vec2(.70,-.02))*vec2(1.1,.9))-.24,.12); // a loop: narrow at the knot, round and full at its end
 float fold=0.;for(int i=0;i<3;i++){float y=float(i-1);fold=max(fold,smoothstep(.060,.0,cap2(a.xy,vec2(.12,y*.05),vec2(.50-.06*abs(y),y*.24-.02),0.,0.))*smoothstep(.62,.30,a.x));}
 float body=puff(d,a.z,.34*sat(.40+a.x*.95),.30)+.045*fold;
 float in_=egg(a-vec3(.90,-.03,.12),vec3(.105,.23,.42)); // the open end of the loop
 o=U(o,smax(body,-in_,.05)*s,m,w);o=U(o,max(in_-.01,body-.02)*s,m,w+.45);
 return U(o,(egg(a-vec3(0.,0.,.14),vec3(.17,.21,.26))+.018*smoothstep(.04,.0,abs(a.x-.07)))*s,m,w);}
#ifndef PADM
#define PADM PAD
#define PADW 0.
#endif
// a paw seen from below, its pads towards you: s half as wide. m for its fur
vec3 paw(vec3 o,vec3 p,vec3 at,float s,float turn,float w){vec3 q=(p-at)/s;if((length(q.xy)-1.4)*s>7.)return U(o,(length(q.xy)-1.4)*s,GUARD);q.xy=rot(turn)*q.xy;vec3 a=vec3(abs(q.x),q.yz);
 float f=egg(q-vec3(0.,.18,0.),vec3(.98,.82,.42));f=smin(f,egg(a-vec3(.30,-.62,.02),vec3(.32,.36,.36)),.16);f=smin(f,egg(a-vec3(.80,-.26,.0),vec3(.30,.34,.34)),.16);o=U(o,f*s,FUR,w);
 float b=min(length((a.xy-vec2(.24,.42))/vec2(1.,.86))-.24,length((q.xy-vec2(0.,.22))/vec2(1.06,1.))-.32);b=smin(length((a.xy-vec2(.25,.44)))-.20,length(q.xy-vec2(0.,.20))-.30,.16);
 o=U(o,puff(b,q.z-.36,.15,.18)*s,PADM,PADW);o=U(o,egg(a-vec3(.27,-.58,.32),vec3(.135,.17,.13))*s,PADM,PADW);return U(o,egg(a-vec3(.70,-.20,.28),vec3(.13,.16,.13))*s,PADM,PADW);}
// a paw that holds on to an edge: seen from its back, its toes down (or turned)
vec3 mitt(vec3 o,vec3 p,vec3 at,float s,float turn,float w){vec3 q=(p-at)/s;if((length(q.xy)-1.4)*s>7.)return U(o,(length(q.xy)-1.4)*s,GUARD);q.xy=rot(turn)*q.xy;vec3 a=vec3(abs(q.x),q.yz);
 float f=egg(q-vec3(0.,-.10,0.),vec3(.92,1.,.62));f=smin(f,egg(q-vec3(0.,.44,.10),vec3(.40,.50,.60)),.12);f=smin(f,egg(a-vec3(.58,.34,.04),vec3(.38,.48,.54)),.12);
 f=smax(f,-(length(vec2(cap2(a.xy,vec2(.31,.42),vec2(.33,.86),.0,.0),q.z-.62))-.075),.05);return U(o,f*s,FUR,w);}
// a cat's ear: a, b its foot, c its tip; lined with pink. high: how thick
vec3 ear(vec3 o,vec3 p,vec2 a,vec2 b,vec2 c,float r,float high,float m,float w){vec2 mid=(a+b+c)/3.;float R=max(length(a-mid),max(length(b-mid),length(c-mid)))+r;if(length(p.xy-mid)>R+7.)return o;
 float d=tri(p.xy,a,b,c)-r;o=U(o,puff(d,p.z,high,high*1.15),m,w);vec2 k=mix(mid,(a+b)*.5,.22);float i=tri(p.xy,mix(k,a,.52),mix(k,b,.52),mix(k,c,.60))-r*.45;return U(o,puff(i,p.z-high*.62,high*.62,high*.8),PAD,.15);}
// a kitten's face, s: half as wide. mood 0: it sleeps, 1: awake, 2: happy (its eyes closed with joy). patch_: 0 white, 1 with three stripes, 2 with a patch over one eye
vec3 kitty(vec3 o,vec3 p,vec3 at,float s,float mood,float patch_){vec3 q=(p-at)/s;float far=length(q.xy);if((far-1.4)*s>7.)return U(o,(far-1.4)*s,GUARD);vec3 m=vec3(abs(q.x),q.yz);
 vec3 g=pow(abs(q-vec3(0.,.07,0.))/vec3(1.-.05*smoothstep(.2,-.6,q.y),.76,.50),vec3(2.45));float h=(pow(g.x+g.y+g.z,1./2.45)-1.)*.52;
 {float e=tri(m.xy,vec2(.24,-.60),vec2(.92,-.16),vec2(.80,-.96))-.075;h=smin(h,puff(e,q.z+.02,.20,.20),.14);
  float i=tri(m.xy,vec2(.42,-.62),vec2(.80,-.36),vec2(.75,-.83))-.035;o=U(o,puff(i,q.z-.20,.09,.10)*s,PAD,.15);}
 float w=.95*smoothstep(.27,.06,length((m.xy-vec2(.66,.30))*vec2(.92,1.35)));
 if(patch_>.5&&patch_<1.5){float st=min(cap2(q.xy,vec2(0.,-.72),vec2(0.,-.42),.065,.03),cap2(m.xy,vec2(.21,-.70),vec2(.17,-.47),.055,.025));st=min(st,cap2(m.xy,vec2(1.02,.02),vec2(.80,.05),.05,.02));w=max(w,2.+.98*smoothstep(.02,-.02,st));if(st>.02)w=w<=2.?.95*smoothstep(.27,.06,length((m.xy-vec2(.66,.30))*vec2(.92,1.35))):w;}
 if(patch_>1.5){float st=length((q.xy-vec2(-.60,-.30))*vec2(.95,.80))-.50+.05*sin(atan(q.y+.3,q.x+.6)*5.);if(st<.02&&w<.05)w=2.+.98*smoothstep(.02,-.02,st);}
 o=U(o,h*s,FUR,w);
 vec3 e=vec3(q.x-sign(q.x)*.42,q.y-.06,q.z);
 if(mood>.5&&mood<1.5){o=U(o,egg(e-vec3(0.,0.,.40),vec3(.165,.215,.13))*s,BLACK);o=U(o,egg(e-vec3(-.055,-.085,.51),vec3(.066,.076,.05))*s,SHINE);o=U(o,egg(e-vec3(.055,.095,.50),vec3(.036,.040,.04))*s,SHINE);}
 else{float y=mood<.5?1.:-1.;vec2 c=curve(vec3(abs(e.x),e.y,e.z),vec3(-.17,-.02,.47),vec3(0.,.17*y,.49),vec3(.17,-.02,.47));vec2 c2=curve(e,vec3(-.17,-.03*y,.46),vec3(0.,.19*y,.50),vec3(.17,-.03*y,.46));o=U(o,(c2.x-.040)*s,BLACK);}
 o=U(o,egg(m-vec3(0.,.235,.52),vec3(.085,.058,.05))*s,PAD,1.);
 {vec2 c=curve(m,vec3(0.,.30,.53),vec3(.05,.44,.54),vec3(.17,.37,.51));o=U(o,(c.x-.024)*s,BLACK);}
 for(int i=0;i<2;i++){float y=float(i)*.14;o=U(o,bar(m,vec3(.80,.24+y,.30),vec3(1.25,.17+y*1.7,.26),.022,.012)*s,WHISK);}
 return o;}
// a fish swimming up (towards smaller y), s: half as long
vec3 fish(vec3 o,vec3 p,vec3 at,float s,float m,float w){vec3 q=(p-at)/s;if((length(q.xy)-1.25)*s>7.)return U(o,(length(q.xy)-1.25)*s,GUARD);vec3 a=vec3(abs(q.x),q.yz);
 float b=egg(vec3(q.x,q.y+.25,0.),vec3(.47,.76,1.));float t=cap2(a.xy,vec2(.03,.42),vec2(.34,.92),.07,.17);{vec2 f=vec2(a.x-.36,q.y+.10);t=min(t,cap2(a.xy,vec2(.36,-.12),vec2(.62,.16),.10,.05));}
 o=U(o,puff(t,q.z,.14,.12)*s,m,w);o=U(o,puff(b,q.z,.32,.36)*s,m,w);for(int i=0;i<2;i++)o=U(o,max(abs(length(q.xy-vec2(0.,-1.05+float(i)*.34))-.62)-.028,max(b+.10,abs(q.z-.28)-.08))*s,CANDY,3.);
 o=U(o,egg(a-vec3(.22,-.60,.24),vec3(.115,.115,.09))*s,CANDY,3.);o=U(o,egg(a-vec3(.23,-.62,.30),vec3(.065,.07,.07))*s,BLACK);return o;}
// a row of bows of lace along x, `h` high: from y0 down (dir 1) or up (-1)
vec3 lace(vec3 o,vec3 p,float y0,float dir,float s,float z,float w){float x=(fract(p.x/s)-.5)*s,y=(p.y-y0)*dir;float d=max(length(vec2(x,y))-s*.50,-y-1.);o=U(o,puff(d,p.z-z,1.2,1.),FUR,w);return U(o,max(length(vec2(x,y-s*.12))-s*.16,abs(p.z-z-1.1)-.5),PAD,.4);}
// a scalloped ring of lace: n bows, their middles R out, r big
vec3 laceRing(vec3 o,vec3 c,float R,float n,float r,float z){float a=atan(c.x,-c.y),s=6.28318/n,b=(fract(a/s+.5)-.5)*s,l=length(c.xy);vec2 q=vec2(sin(b)*l,cos(b)*l-R);o=U(o,puff(length(q)-r,c.z-z,1.3,1.1),FUR,0.);return U(o,max(length(q-vec2(0.,r*.22))-r*.26,abs(c.z-z-1.2)-.5),PAD,.4);}
// what stands round every overdrive: white lace, a candy ring with pearls, the groove for the game's own ring at 36.2; ears: two ears on it and two paws that hold it. c: from the middle
vec3 surround(vec3 o,vec3 c,float ears){float l=length(c.xy);vec3 m=vec3(abs(c.x),c.yz);
 if(l>31.||ears>.5){if(ears>.5&&c.y<-8.&&m.x>8.)o=ear(o,m,vec2(15.,-37.),vec2(37.,-16.),vec2(38.6,-39.4),2.6,4.4,FUR,0.);
  o=laceRing(o,c,40.7,20.,3.3,-.6);o=U(o,length(vec2(max(abs(l-39.3)-.3,0.),(c.z-.6)*.9))-1.7,CANDY,0.);o=pearlRing(o,c,41.4,20.,.95,1.2);
  if(ears>.5&&c.y>8.&&m.x>8.)o=mitt(o,m,vec3(33.4,32.6,3.),7.6,2.356,0.);
  o=U(o,max(abs(l-36.2)-3.,abs(c.z+1.6)-1.),PIT2);o=U(o,bead(abs(l-32.8)-.7,.95,c.z-.4),GOLD);}
 return o;}
vec3 map(vec3 p);
#ifdef SPILL
vec3 spill(vec3 p,vec3 n);
#endif
float drawn(vec2 p,vec2 mid,float side){vec2 q=(p-mid)/side*24.;return texture(pic,clamp((q+14.)/28.,vec2(.002),vec2(.998))).r*side/24.;}

vec3 normalAt(vec3 p,float e){vec2 h=vec2(e,-e);return normalize(h.xyy*map(p+h.xyy).x+h.yyx*map(p+h.yyx).x+h.yxy*map(p+h.yxy).x+h.xxx*map(p+h.xxx).x+vec3(0,0,1e-5));}
float shade(vec3 p,vec3 l){float t=.35,s=1.;for(int i=0;i<18;i++){float d=map(p+l*t).x;s=min(s,6.*d/t);t+=clamp(d,.25,1.6);if(s<.01||t>16.)break;}return sat(s);}
float open(vec3 p,vec3 n){float o=0.,k=1.;for(int i=1;i<=5;i++){float h=.20*float(i*i)+.08;o+=(h-map(p+n*h).x)*k;k*=.62;}return sat(1.-.40*o);}
float bulge(vec3 p,vec3 n,float e){vec3 u=normalize(abs(n.z)<.95?cross(n,vec3(0,0,1)):vec3(1,0,0)),v=cross(n,u);float c=map(p).x;return (map(p+u*e).x+map(p-u*e).x+map(p+v*e).x+map(p-v*e).x-4.*c)/(e*e);}
// what shines mirror: a bright room, warm and pink below; and the same out of focus
vec3 sky(vec3 r){float u=-r.y+.10*r.x;vec3 top=mix(vec3(1.),vec3(.78,.66,.76),smoothstep(.14,.95,u)),low=mix(vec3(.22,.09,.15),vec3(.80,.44,.58),smoothstep(.04,.90,-u));vec3 c=mix(low,top,smoothstep(-.06,.12,u));c+=vec3(1.)*.5*smoothstep(.16,.07,abs(r.x+.60))*smoothstep(-.1,.2,u);return c;}
vec3 haze(vec3 r){float u=-r.y-.18*r.x;return mix(vec3(.42,.20,.30),vec3(1.,.95,.97),smoothstep(-.8,.8,u));}
vec3 lampOf(float w){return w>1.5?vec3(1.,.78,.22):vec3(1.,.24,.55);}
// the candy: 0 pink, 1 pale, 2 hot, 3 white, 4 even pink, 5 the colour of a supply
vec3 coat(float w){return w<.5?paint:(w<1.5?vec3(1.,.74,.84):(w<2.5?vec3(.90,.17,.45):(w<3.5?vec3(1.,.95,.965):(w<4.5?paint:wood))));}
vec3 hair(float w){return w<=1.?mix(vec3(1.,.965,.965),vec3(1.,.55,.68),w*.80):mix(vec3(1.,.965,.965),vec3(1.,.66,.47),sat(w-2.));}
vec3 silk(float w){return w<.40?vec3(.94,.20,.48):(w<.95?vec3(.60,.06,.28):(w<1.40?vec3(1.,.90,.94):vec3(.90,.62,.74)));}
vec3 bare(vec3 m){return m.y==CANDY?coat(m.z)*.8:(m.y==FUR?hair(m.z)*.8:(m.y==SATIN?silk(m.z)*.7:(m.y==PAD?vec3(.85,.42,.55):(m.y==GOLD?vec3(.75,.50,.15):(m.y==TINT?tint*.6:(m.y==PEARL||m.y==SHINE||m.y==CLAW?vec3(.8):(m.y==GEM?tint*.6:vec3(.10,.03,.06))))))));}
const vec3 L=vec3(-.42,-.66,.66),V=vec3(0,0,1);
vec4 lit(vec3 p,vec3 what,out vec3 glow){
 float m=what.y,w=what.z;glow=vec3(0);vec3 l=normalize(L),n=normalAt(p,.045);
 if(m==PLASMA){ // the light behind the overdrive, w from 0 (bright) to 1 (out)
  float f=fbm(vec3(p.xy*.20,3.)),r=sat(w+(f-.5)*.16);vec3 c=mix(vec3(1.,.86,.92),vec3(1.,.36,.64),smoothstep(0.,.45,r));c=mix(c,vec3(.36,.03,.17),smoothstep(.35,1.,r));return vec4(mix(vec3(.085,.030,.055),c,awake),1.);}
 float sh=shade(p+n*.08,l),ao=open(p,n),d=dot(n,l),fr=pow(1.-sat(n.z),3.);vec3 r=reflect(-V,n),h=normalize(l+V);float nh=sat(dot(n,h));
 if(m==PIT)return vec4(vec3(.070,.030,.050)*(.35+.65*ao)*(.6+.4*sh),.90);
 if(m==PIT2)return vec4(vec3(.110,.036,.066)*(.35+.65*ao)*(.6+.4*sh),1.);
 if(m==SHINE)return vec4(vec3(1.),1.);
 if(m==WHISK)return vec4(vec3(.30,.10,.19),1.);
 if(m==BLACK){vec3 c=vec3(.115,.030,.065)*(.5+.8*sat(d)*sh)*ao+sky(r)*(.05+.22*fr)*ao;c+=vec3(1.)*pow(nh,60.)*.55*sh;return vec4(c,1.);}
 if(m==LAMP){float f=sat(n.z);vec3 mid=lampOf(w),deep=mid*vec3(.62,.25,.45),hot=mix(mid,vec3(1.),.78);vec3 c=mix(deep,mid,smoothstep(.05,.62,f*.75+.35*sat(d)));c=mix(c,hot,smoothstep(.55,1.,f*.60+.5*sat(d)));c+=vec3(1.)*pow(nh,70.)*.9;glow=mid*.55;return vec4(mix(c*.42,c,max(awake,.55)),1.);}
 float be=bulge(p,n,.26)*1.7,b2=bulge(p,n,.6)*1.3,seam=sat(-b2*.30);
 // soft light: from the lit side to a warm shade, never to black
 float q=smoothstep(-.35,.95,d)*mix(.62,1.,sh),white=smoothstep(-.60,.66,d)*mix(.70,1.,sh);vec3 dusk=mix(vec3(.60,.22,.40),vec3(1.),ao);
 vec3 near=vec3(0);float hit=0.;if(m==CANDY||m==GOLD||m==PEARL){float t=.30;for(int i=0;i<16;i++){vec3 k=map(p+n*.06+r*t);if(k.x<.03){hit=1.-smoothstep(5.,10.,t);near=bare(k);break;}t+=max(k.x,.08);if(t>10.)break;}}
 vec3 mir=mix(sky(r),near,hit*.8),c;
 if(m==FUR){vec3 k=hair(w);float hairs=n3(vec3(p.xy*mat2(.8,.6,-.6,.8)*vec2(4.6,1.1),p.z*2.));k*=.955+.065*hairs;c=mix(k*vec3(.90,.72,.82),k*1.02,white)*mix(vec3(.78,.46,.60),vec3(1.),sat(ao*1.12));c+=vec3(1.,.93,.96)*fr*.12*ao;c=mix(c,k*vec3(.66,.36,.50),seam*.55);}
 else if(m==PAD){vec3 k=w>.6?vec3(.92,.30,.46):mix(vec3(1.,.56,.68),vec3(1.,.70,.78),w*2.);c=mix(k*vec3(.80,.50,.62),k*1.04,q)*dusk;c+=vec3(1.)*(pow(nh,26.)*.30+pow(nh,8.)*.08)*sh;}
 else if(m==CLAW){vec3 k=vec3(1.,.97,.95);c=mix(k*vec3(.72,.56,.66),k,q)*dusk;c+=vec3(1.)*pow(nh,40.)*.5*sh;}
 else if(m==SATIN){vec3 k=silk(w);float sheen=pow(1.-abs(dot(n,normalize(vec3(.35,.80,.35)))),3.);c=mix(k*vec3(.55,.26,.42),k*1.08,q)*dusk;c+=mix(k,vec3(1.),.6)*(sheen*.30+pow(nh,18.)*.38*sh);c=mix(c,k*vec3(.38,.12,.24),seam*.7);c=mix(c,mix(k,vec3(1.),.55),sat(be*.05)*.45);}
 else if(m==PEARL){vec3 k=mix(vec3(1.,.95,.96),vec3(.92,.86,1.),.5+.5*sin(n.x*3.+n.y*4.));c=mix(k*vec3(.66,.50,.60),k,q)*dusk+mir*.16;c+=vec3(1.)*(pow(nh,80.)*.9+pow(nh,12.)*.15)*sh;}
 else if(m==GOLD){vec3 k=vec3(1.,.74,.26);c=k*mir*(.62+.38*sh)*mix(.4,1.,ao)+k*q*.42*dusk;c=mix(c,vec3(.45,.20,.05),seam*.7);c+=vec3(1.,.96,.82)*(pow(nh,70.)*.9+pow(nh,12.)*.16)*sh;c=mix(c,vec3(1.,.95,.76),sat(be*.05)*.5);}
 else if(m==GEM){float f=sat(dot(n,normalize(vec3(-.35,-.62,.70)))),g=sat(dot(n,normalize(vec3(.62,.30,.55))));c=mix(tint*.22,tint*.98,smoothstep(.25,.98,f));c+=tint*.34*pow(g,4.);c=mix(c,vec3(1.),smoothstep(.95,1.,f)*.45);c+=sky(r)*.16;c=mix(c,mix(tint,vec3(1.),.75),sat(be*.08)*.7);c+=vec3(1.)*pow(nh,60.)*.7;glow=tint*.30;return vec4(mix(c*.50,c*1.06+tint*.10,awake),1.);}
 else{ // candy
  vec3 k=coat(w);float pale=sat((min(k.r,min(k.g,k.b))-.5)*2.);c=mix(k*mix(vec3(.62,.30,.46),vec3(.92,.78,.87),pale),k*1.02,mix(q,white,pale))*mix(dusk,vec3(1.),pale*.45);c=mix(c,mir,.05+.42*fr);c+=vec3(1.)*(pow(nh,90.)*.85+pow(nh,16.)*.16)*sh;c=mix(c,k*mix(vec3(.42,.12,.26),vec3(.80,.55,.68),pale),seam*.75);c=mix(c,mix(k,vec3(1.),.80),sat(be*.055)*sat(d+.45)*.62);}
#ifdef SPILL
 c+=spill(p,n)*mix(.4,1.,ao)*awake;
#endif
 return vec4(c,1.);
}
// a sign: a drop of coloured glass, lit from behind
vec4 enamel(vec3 p,out vec3 glow){vec3 l=normalize(L),n=normalAt(p,.045),h=normalize(l+V);float d=dot(n,l),be=bulge(p,n,.26)*1.7,q=sat(.52+.60*d-.10*(1.-n.z));vec3 c=mix(tint*.42,tint,smoothstep(.10,.70,q));c=mix(c,mix(tint,vec3(1),.62),smoothstep(.82,1.10,q)*.85);c=mix(c,mix(tint,vec3(1),.72),sat(be*.07)*sat(d+.5)*.6);c+=vec3(1.)*pow(sat(dot(n,h)),50.)*.45;glow=tint*.42;return vec4(c,1.);}
void main(){
 vec2 at=from+gl_FragCoord.xy*unit;vec3 p=vec3(at,34.);vec3 q;bool hit=false;
 for(int i=0;i<200;i++){q=map(p);if(q.x<.012){if(q.y!=GUARD){hit=true;break;}}p.z-=max(q.x*.75,.012);if(p.z<-26.)break;}
 if(!hit){colour=vec4(0);light=vec4(0);return;}
 vec3 g;vec4 c=q.y==TINT?enamel(p,g):lit(p,q,g);colour=vec4(sat(c.rgb)*c.a,c.a);light=vec4(g*(q.y==LAMP?max(awake,.5):awake),q.y==PLASMA||q.y==LAMP?1.:0.);
}
