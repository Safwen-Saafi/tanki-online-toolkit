// 62 24
#ifndef HALFX
#define HALFX 31.
#endif
// white candy round a glass, a line of gold inside, a pearl in each corner; BARE: only what lies over the filling of a bar, with small marks
vec3 map(vec3 p){vec2 q=p.xy-vec2(HALFX,12);float hole=rect(q,vec2(HALFX-4.5,7.5),1.2),out_=rect(q,vec2(HALFX-.7,11.2),5.4);
 vec3 o=vec3(smax(puff(out_,p.z,3.,2.6),-hole,.3),CANDY,3.);o=U(o,bead(abs(hole-.8)-.5,.75,p.z-2.1),GOLD);
#ifndef BARE
 o=U(o,hollow(max(p.z+1.4,hole-1.)));
#else
 float n=floor((HALFX-8.)/9.),k=clamp(floor(q.x/9.+.5),-n,n);o=U(o,box(vec3(q.x-k*9.,abs(q.y)-7.,p.z-1.6),vec3(.42,mod(abs(k),2.)<.5?1.9:1.1,.5),.1),CLAW);
#endif
 return heart(o,vec3(abs(q.x),q.y,p.z),vec3(HALFX-2.6,0.,3.),2.3,CANDY,0.);}
