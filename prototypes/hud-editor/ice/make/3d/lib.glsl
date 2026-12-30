#version 330
// The ice sculptor's tools: shapes as distances, and the light on ice, snow, steel. One unit is one of the game's interface pixels;
// x goes right, y down, z towards the eye. A part gives `vec2 map(vec3 p)`: how far its nearest thing is, and what that is made of.
uniform vec2 size;      // of the part, in units
uniform vec2 from;      // this tile's corner, in units
uniform float unit;     // one sample, in units
uniform float awake;    // 1: the beast's eyes and mouth are lit
uniform vec3 tint;       // the colour of a sign that is cut from coloured ice
uniform sampler2D pic;  // how far each place is from a drawn outline (signs, letters)
layout(location=0) out vec4 colour;
layout(location=1) out vec4 light;
const float ICE=1., SNOW=2., STEEL=3., PIT=4., GLOW=5., DARK=6., CLEAR=7., TINT=8., HORN=9., HIDE=10., PALE=11., FUR=12.;
// CLEAN: polished ice and steel, without veins, frost and stains
#ifdef CLEAN
const float CALM=0.;
#else
const float CALM=1.;
#endif
#define sat(x) clamp(x,0.,1.)
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s/.9375;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
// nearest and next nearest point of a broken lattice (squared), and the cell's own number
vec3 cells(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 g=vec3(x,y,z),o=h3(i+g),r=g+o*.86+.07-f;float d=dot(r,r);if(d<a){b=a;a=d;id=o.x*7.+o.y;}else if(d<b)b=d;}return vec3(a,b,fract(id));}
// cut with a chisel: flat faces about this big on whatever the shape is
float cut(vec3 p,float big,float deep){return deep*cells(p/big).x;}
// the same, and some of the pieces have come apart: a real crack between them
float broken(vec3 p,float big,float deep,float gap){vec3 c=cells(p/big);float seam=sqrt(c.y)-sqrt(c.x),some=smoothstep(.60,.72,n3(p*.21+40.));return deep*c.x-gap*some*(1.-smoothstep(.02,.20,seam));}
// a dragon's scales, one for each unit of q: their tips point to where q.x grows, each lies on the root of the next
float scales(vec2 q){float h=0.;for(int i=-1;i<=0;i++){float row=floor(q.x)+float(i),odd=mod(row,2.)*.5;vec2 d=q-vec2(row,floor(q.y-odd)+.5+odd);if(d.x<1.62-2.9*d.y*d.y)h=max(h,.12+.60*d.x-.42*abs(d.y));}return h;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
// the dark behind a hole (NOPIT: a layer of its own, left out here)
#ifdef NOPIT
vec2 hollow(float d){return vec2(1e3,PIT);}
#else
vec2 hollow(float d){return vec2(d,PIT);}
#endif
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
float ball(vec3 p,float r){return length(p)-r;}
float egg(vec3 p,vec3 r){float k=length(p/r),q=length(p/(r*r));return k*(k-1.)/max(q,1e-4);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
// a bar from a to b, this thick at each end
float bar(vec3 p,vec3 a,vec3 b,float ra,float rb){vec3 ba=b-a,pa=p-a;float t=sat(dot(pa,ba)/dot(ba,ba));return length(pa-ba*t)-mix(ra,rb,t);}
// a curve a, b, c: how far it is, and where on it
vec2 curve(vec3 pos,vec3 A,vec3 B,vec3 C){vec3 a=B-A,b=A-2.*B+C,c=a*2.,d=A-pos;if(dot(b,b)<1e-4)b+=vec3(.02,.01,0.);float kk=1./dot(b,b),kx=kk*dot(a,b),ky=kk*(2.*dot(a,a)+dot(d,b))/3.,kz=kk*dot(d,a),p=ky-kx*kx,q=kx*(2.*kx*kx-3.*ky)+kz,h=q*q+4.*p*p*p;vec2 res;
 if(h>=0.){h=sqrt(h);vec2 x=(vec2(h,-h)-q)/2.;vec2 uv=sign(x)*pow(abs(x),vec2(1./3.));float t=sat(uv.x+uv.y-kx);vec3 w=d+(c+b*t)*t;res=vec2(dot(w,w),t);}
 else{float z=sqrt(-p),v=acos(clamp(q/(p*z*2.),-1.,1.))/3.,m=cos(v),n=sin(v)*1.732050808;vec2 t=clamp(vec2(m+m,-n-m)*z-kx,0.,1.);vec3 w0=d+(c+b*t.x)*t.x,w1=d+(c+b*t.y)*t.y;float d0=dot(w0,w0),d1=dot(w1,w1);res=d0<d1?vec2(d0,t.x):vec2(d1,t.y);}
 return vec2(sqrt(res.x),res.y);}
// where on that curve, and the scales on a body that follows it round this middle
vec2 along(vec3 A,vec3 B,vec3 C,float t){return mix(mix(A.xy,B.xy,t),mix(B.xy,C.xy,t),t);}
float bent(vec3 p,vec3 A,vec3 B,vec3 C,float t,vec2 mid,float l,float grain){float side=length(p.xy-mid)-length(along(A,B,C,t)-mid);return scales(vec2(-t*l/grain,atan(side,p.z-A.z)*1.5));}
// a horn, claw or tooth: thick at a, a point at c; rings round it
float horn(vec3 p,vec3 a,vec3 b,vec3 c,float r,float rings,float deep){vec2 q=curve(p,a,b,c);float t=q.y,w=r*pow(1.-t,.8)*(1.-t*.15)+.06;float ring=rings>0.?deep*w*pow(.5+.5*sin(6.283*rings*pow(t,.85)),2.):0.;return (q.x-w+ring)*.8;}
// a blade: the same, but flat towards the eye, with a ridge along it
float blade(vec3 p,vec3 a,vec3 b,vec3 c,float w,float thick){vec2 q=curve(vec3(p.xy,a.z),vec3(a.xy,a.z),vec3(b.xy,a.z),vec3(c.xy,a.z));float t=q.y,ww=w*pow(sat(1.-t),.7)*(.35+.65*smoothstep(0.,.35,t))+.02,z=p.z-mix(mix(a.z,b.z,t),mix(b.z,c.z,t),t);float edge=q.x-ww,face=abs(z)-thick*max(0.,1.-q.x/max(ww,.01))*(.4+.6*(1.-t));return max(edge*.8,face*.7);}
// a crystal with six sides that are not alike, from a to its tip b
float crystal(vec3 p,vec3 a,vec3 b,float r,float seed){vec3 w=b-a;float l=length(w);w/=l;vec3 u=normalize(abs(w.z)<.9?cross(w,vec3(0,0,1)):cross(w,vec3(1,0,0))),v=cross(w,u);p-=a;vec3 q=vec3(dot(p,u),dot(p,v),dot(p,w));float d=-q.z-r*.6,off=h1(vec3(seed,1.7,3.1))*6.283;for(int i=0;i<6;i++){float k=float(i),an=off+k*1.0472+.35*(h1(vec3(seed,k,2.))-.5),ro=r*(.72+.42*h1(vec3(seed,k,5.)));vec2 n=vec2(cos(an),sin(an));float side=dot(q.xy,n)-ro;float s=.42+.35*h1(vec3(seed,k,9.));float tip=dot(vec3(q.xy,q.z-l),normalize(vec3(n,s)));d=max(d,max(side,tip));}return d-.05;}
// an icicle: hangs from a, this long, wavy as real ones are
float icicle(vec3 p,vec3 a,float r,float l,float seed){p-=a;float bend=(h1(vec3(seed,4.,4.))-.5)*.16;p.x-=bend*p.y*p.y/l;float t=p.y/l,s=sat(t),w=r*pow(1.-s*.985,.8)*(1.+.13*sin(p.y*(5.2/r)*.55+seed*9.+1.4*sin(p.y*.7+seed))*(1.-s))+.05;float d=length(p.xz)-w;d=max(d*.75,-p.y-r*.4);return t>1.?length(p-vec3(0,l,0)):d;}
float rect(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
// a box with its corners cut off, in the plane: half its size, and how much of each corner is gone
float gem(vec2 p,vec2 b,float c){p=abs(p);return max(max(p.x-b.x,p.y-b.y),(p.x+p.y-b.x-b.y+c)*.7071);}
// an outline made thick: how high, how round its shoulders
float thick(float d,float z,float high,float r){vec2 q=vec2(d,abs(z)-high)+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
// snow that lies on a shape: the shape itself, moved up as far as the snow is deep there
float deep(vec3 p,float much,float where){return much*(.35+1.1*n3(vec3(p.x*.19,p.y*.012,where)))*smoothstep(.30,.52,n3(vec3(p.x*.075+where*3.,p.y*.012,where)));}
// the body of a function that says how far p is from an outline of N corners V
#define OUTLINE(N,V) float d=dot(p-V[0],p-V[0]),s=1.;for(int i=0,j=N-1;i<N;j=i,i++){vec2 e=V[j]-V[i],w=p-V[i],b=w-e*sat(dot(w,e)/dot(e,e));d=min(d,dot(b,b));bvec3 c=bvec3(p.y>=V[i].y,p.y<V[j].y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;}return s*sqrt(d);
// an outline as a cut stone: it rises from its edge to a flat face
float stone(float o,float z,float edge,float slope,float high){return smax(o,(abs(z)-min(high,edge-o*slope))*.62,.9);}
// p seen from a thing that is turned by a
vec3 turn(vec3 p,float a){p.xy=p.xy*rot(-a);return p;}
// a flake of snow with six arms, r wide, its middle open to r0
float flake(vec3 p,float r,float r0,float w,float turn){float a=atan(p.x,-p.y)+turn,s=1.0472;a=mod(a+s*.5,s)-s*.5;float l=length(p.xy);vec2 q=vec2(abs(sin(a)*l),cos(a)*l);float d=1e3;
 d=max(q.x-w*(1.-.45*smoothstep(r0,r,q.y)),max(q.y-r+q.x*1.3,r0-q.y));
 for(int i=0;i<3;i++){float k=float(i),y=r0+(r-r0)*(.22+.25*k),n=(r-r0)*(.42-.11*k);vec2 e=q-vec2(0,y);vec2 g=vec2(e.x*.5-e.y*.866,e.x*.866+e.y*.5);d=min(d,max(abs(g.x)-w*.66,max(g.y-n+abs(g.x)*1.2,-g.y)));}
 return d;}
// lies on top: the same shape moved up, only where something carries it
vec2 map(vec3 p);
// how far from the drawn outline: a square of 28, the sign in the middle 24 of it
float drawn(vec2 p,vec2 mid,float side){vec2 q=(p-mid)/side*24.;return texture(pic,clamp((q+14.)/28.,vec2(.002),vec2(.998))).r*side/24.;}
#define SNOW_ON(d0,dUp,much,p) smax((dUp)-(.25+much*.35*n3((p)*.35+3.)),-(d0),.5)

vec3 ramp(float v){v=sat(v);vec3 c=mix(vec3(.012,.085,.17),vec3(.035,.30,.52),smoothstep(0.,.22,v));c=mix(c,vec3(.17,.55,.86),smoothstep(.16,.42,v));c=mix(c,vec3(.52,.74,.97),smoothstep(.36,.62,v));c=mix(c,vec3(.80,.87,1.),smoothstep(.56,.8,v));return mix(c,vec3(.97,.985,1.),smoothstep(.78,1.,v));}
vec3 normalAt(vec3 p,float e){vec2 h=vec2(e,-e);return normalize(h.xyy*map(p+h.xyy).x+h.yyx*map(p+h.yyx).x+h.yxy*map(p+h.yxy).x+h.xxx*map(p+h.xxx).x);}
float shade(vec3 p,vec3 l){float t=.35,s=1.;for(int i=0;i<18;i++){float d=map(p+l*t).x;s=min(s,7.*d/t);t+=clamp(d,.25,1.6);if(s<.01||t>16.)break;}return sat(s);}
float open(vec3 p,vec3 n){float o=0.,k=1.;for(int i=1;i<=5;i++){float h=.22*float(i*i)+.1;o+=(h-map(p+n*h).x)*k;k*=.62;}return sat(1.-.42*o);}
// how much it bulges here: above 0 an edge, below 0 a dent
float bulge(vec3 p,vec3 n,float e){vec3 u=normalize(abs(n.z)<.95?cross(n,vec3(0,0,1)):vec3(1,0,0)),v=cross(n,u);float c=map(p).x;return (map(p+u*e).x+map(p-u*e).x+map(p+v*e).x+map(p-v*e).x-4.*c)/(e*e);}
vec3 sky(vec3 r){float u=-r.y;vec3 c=mix(vec3(.05,.13,.22),vec3(.55,.72,.92),smoothstep(-.35,.5,u));c+=vec3(1.)*smoothstep(.55,.9,u)*.55;c+=vec3(.35,.7,1.)*.35*smoothstep(.08,0.,abs(u-.08));return c;}
const vec3 L=vec3(-.47,-.70,.54),V=vec3(0,0,1);

vec4 lit(vec3 p,float m,out vec3 glow){
 glow=vec3(0);vec3 l=normalize(L);
 if(m==GLOW){glow=vec3(.05,.72,1.);float f=sat(normalAt(p,.05).z);vec3 c=mix(vec3(.05,.62,.95),vec3(.86,1.,1.),smoothstep(.35,.95,f)*mix(.45,1.,smoothstep(3.,7.,p.z)));return vec4(mix(vec3(.02,.12,.2),c,awake),1.);}
 vec3 n=normalAt(p,.045);float sh=shade(p+n*.08,l),ao=open(p,n),d=dot(n,l),up=sat(-n.y*.8+.35),fr=pow(1.-sat(n.z),3.);vec3 r=reflect(-V,n),h=normalize(l+V);
 if(m==PIT){float near=1.-sat((map(p+vec3(0,0,5)).x)/4.6),fern=1.-abs(2.*fbm(vec3(p.xy*vec2(.55,.75),3.))-1.);float f=sat(near*1.25-.25)*smoothstep(.72,.96,fern)+.55*sat(near*1.7-1.05)*n3(p*2.2);vec3 c=vec3(.046,.054,.068)*(.35+.65*ao)*(.55+.45*sh);return vec4(mix(c,vec3(.62,.76,.90),sat(f)*.55*(.5+.5*sh)),.92);}
 if(m==DARK)return vec4(vec3(.012,.06,.11)*(.3+.7*ao)+vec3(.02,.13,.24)*sat(d)*ao+vec3(.35,.6,.8)*pow(sat(dot(n,h)),40.)*.6,1.);
 if(m==SNOW){float g=fbm(p*1.7);vec3 nn=normalize(n+.25*(vec3(n3(p*2.1),n3(p*2.1+9.),n3(p*2.1+19.))-.5));float q=.42+.58*sat(dot(nn,l)*.6+.4)*mix(.55,1.,sh);vec3 c=mix(vec3(.38,.56,.82),vec3(.97,.985,1.),sat(q*1.15*mix(.6,1.,ao)+.08*(g-.5)));c+=step(.985,h1(floor(p*5.)))*.25*sh;return vec4(c,1.);}
 float be=bulge(p,n,.26)*1.7,b2=bulge(p,n,.6)*1.3;
 if(m==STEEL){float g=mix(.5,fbm(p*vec3(.5,.5,.5)),CALM),br=mix(.5,n3(p*vec3(.7,6.,.7)),CALM);vec3 base=mix(vec3(.085,.095,.115),vec3(.23,.25,.285),g*.8+.25*br);float q=.25+.75*sat(d)*sh+.35*up*ao;vec3 c=base*q*1.5*mix(.45,1.,ao)+sky(r)*(.10+.5*fr)*ao*.6;c+=vec3(.9,.95,1.)*pow(sat(dot(n,h)),38.)*.7*sh;c=mix(c,vec3(.62,.70,.80),sat(be*.10)*.75);
  float f=CALM*smoothstep(.50,.78,fbm(p*.42+11.)*.62+up*.34+sat(-b2)*.12+.18*(1.-ao));f*=.55+.6*n3(p*3.1);c=mix(c,vec3(.80,.88,.97)*(.55+.45*sat(d+.4))*mix(.6,1.,ao),sat(f)*.85);return vec4(c,1.);}
 // ice: light on it, light through it, what is inside it, what it mirrors
 bool clear=m==CLEAR,horny=m==HORN,hide=m==HIDE,pale=m==PALE;
 vec3 rr=refract(-V,n,.763);float thick=0.,inner=0.,k=1.;for(int i=1;i<=7;i++){vec3 q=p+rr*(float(i)*.8);float e=map(q).x;if(e<0.)thick+=.8;float veil=smoothstep(.60,.74,fbm(q*vec3(.34,.5,.34)+5.));vec3 ce=cells(q*.17+3.7);float seam=1.-smoothstep(0.,.030,sqrt(ce.y)-sqrt(ce.x));inner+=k*(seam*.8*smoothstep(.45,.6,n3(q*.3+31.))+veil*.55)*step(e,0.);k*=.70;}
 float leak=sat(.5+map(p+l*2.6).x/2.6*.5)*sat(1.-thick/8.);
 float v=.20+.60*sat(d*.80+.20)*mix(.30,1.,sh)+.24*up*ao+.16*leak;v*=mix(.30,1.,ao);v+=.09*CALM*(fbm(p*.45)-.5);
 if(!horny&&!clear)v-=.17*CALM*smoothstep(.46,.64,fbm(p*.075+3.))*(m==TINT?0.:1.);if(hide)v=v*.86-.05;if(m==FUR)v=v*.74-.07;if(pale){v=.25+v*.92;v=min(v,.80+.22*(v-.80));}if(horny)v=v*.86+.22*ao;if(clear)v=v*.62+.30;
 vec3 c=ramp(v);
 // where it is thin, and here and there, the light comes through green blue
 float glass=sat(.75*leak+.55*CALM*smoothstep(.50,.66,fbm(p*.13+2.)));c=mix(c,mix(vec3(.02,.36,.56),vec3(.36,.86,1.),sat(v*1.1)),glass*(1.-smoothstep(.70,.95,v))*(horny?.35:(pale?.30:.62)));if(pale)c=mix(c,mix(vec3(.16,.42,.70),vec3(.90,.94,1.),sat(v*1.12)),.55);
 if(horny)c=mix(c,vec3(.86,.89,.97)*(.30+.80*v),.42);
 if(m==TINT){float w=sat(v*1.35-.1);c=mix(tint*.22,tint,w);c=mix(c,mix(tint,vec3(1),.62),smoothstep(.66,1.05,w));c=mix(c,tint*1.15,.45*leak);glow=tint*.42;}
 c+=vec3(.72,.88,1.)*inner*.20*mix(.5,1.,sh)*(m==TINT?.6:(pale?.30:1.))*CALM;
 c=mix(c,m==TINT?tint*.12:vec3(.0,.105,.20),sat(-b2*.50)*.78);
 c=mix(c,vec3(.985,.99,1.),sat(be*.095)*(.30+.70*sat(d*.7+.5))*.92);
 c=mix(c,sky(r),(.04+.55*fr)*ao*.75);
 if(clear){float rim=pow(1.-sat(n.z),1.6);c=mix(vec3(.62,.84,.97),c,.55);c=mix(c,vec3(.06,.36,.58),rim*.55*sat(.6-d));c+=vec3(.9,.97,1.)*smoothstep(.30,.62,sat(dot(n,normalize(vec3(-.75,-.1,.65))))-.42)*.6;c+=vec3(.5,.8,1.)*smoothstep(.93,1.,sat(dot(n,normalize(vec3(.7,.2,.68)))))*.5;}
 c+=vec3(1.)*(pow(sat(dot(n,h)),110.)*(horny?.5:1.1)+pow(sat(dot(n,h)),18.)*.14)*sh;
 // rime where it lies open to the sky
 float f=CALM*smoothstep(.54,.74,fbm(p*.55+21.)*.68+up*.30)*(.55+.45*n3(p*4.));c=mix(c,vec3(.93,.96,1.)*mix(.55,1.,v),f*(clear?.15:(m==TINT?.12:(hide?.30:.62)))*mix(.5,1.,sh));
 return vec4(c,clear?.93:1.);
}
void main(){
 vec2 at=from+gl_FragCoord.xy*unit;vec3 p=vec3(at,34.);vec2 q;float t=0.;bool hit=false;
 for(int i=0;i<150;i++){q=map(p);if(q.x<.012){hit=true;break;}p.z-=max(q.x*.8,.012);if(p.z<-26.)break;}
 if(!hit){colour=vec4(0);light=vec4(0);return;}
 vec3 g;vec4 c=lit(p,q.y,g);colour=vec4(pow(sat(c.rgb.r)*vec3(1,0,0)+sat(c.rgb.g)*vec3(0,1,0)+sat(c.rgb.b)*vec3(0,0,1),vec3(1.))*c.a,c.a);light=vec4(g*awake,q.y==GLOW?1.:0.);
}
