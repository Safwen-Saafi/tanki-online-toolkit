// 62 24
#ifndef HALFX
#define HALFX 31.
#endif
// moss armour with cut corners round a glass, a silver line inside, two rivets; BARE: only what lies over the filling of a bar, with small marks
vec3 map(vec3 p){vec2 q=p.xy-vec2(HALFX,12);float hole=rect(q,vec2(HALFX-4.5,7.5),1.2),out_=cut(q,vec2(HALFX-.7,11.2),4.);
 vec3 o=vec3(smax(plate(out_,p.z,2.5,1.3),-hole,.3),PAINT,0.);o=U(o,bead(abs(hole-.8)-.7,.75,p.z-1.9),STEEL);
#ifndef BARE
 o=U(o,hollow(max(p.z+1.4,hole-1.)));
#else
 float n=floor((HALFX-8.)/9.),k=clamp(floor(q.x/9.+.5),-n,n);o=U(o,box(vec3(q.x-k*9.,abs(q.y)-7.,p.z-1.6),vec3(.42,mod(abs(k),2.)<.5?1.9:1.1,.5),.1),CREAM);
#endif
 vec2 e=vec2(abs(q.x),q.y*sign(q.x+1e-4));o=nail(o,vec3(e,p.z),vec3(HALFX-4.9,-8.7,2.5),.8);return nail(o,vec3(e,p.z),vec3(HALFX-4.9,8.7,2.5),.8);}
