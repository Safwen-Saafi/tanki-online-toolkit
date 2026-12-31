// 62 24
#ifndef HALFX
#define HALFX 31.
#endif
// dark steel round a glass, a light steel corner with a bolt on two of its corners; BARE: only what lies over the filling of a bar, with marks like those of a gun sight
vec3 map(vec3 p){vec2 q=p.xy-vec2(HALFX,12);float hole=rect(q,vec2(HALFX-4.5,7.5),1.2),out_=rect(q,vec2(HALFX-.8,11.),2.4);
 vec3 o=vec3(smax(plate(out_,p.z,2.2,1.),-hole,.3),PAINT,0.);o=U(o,bead(abs(hole-.9)-.85,.85,p.z-1.5),STEEL);
#ifndef BARE
 o=U(o,hollow(max(p.z+1.4,hole-1.)));
#else
 float n=floor((HALFX-8.)/9.),k=clamp(floor(q.x/9.+.5),-n,n);o=U(o,box(vec3(q.x-k*9.,abs(q.y)-7.,p.z-1.6),vec3(.42,mod(abs(k),2.)<.5?1.9:1.1,.5),.1),CREAM);
#endif
 {vec2 e=vec2(abs(q.x),q.y*sign(q.x+1e-4));float f=max(rect(e-vec2(HALFX-4.8,-7.6),vec2(4.,3.6),1.6),-(hole-.6));o=U(o,plate(f,p.z-1.2,2.1,.8),STEEL,.1);}
 return o;}
