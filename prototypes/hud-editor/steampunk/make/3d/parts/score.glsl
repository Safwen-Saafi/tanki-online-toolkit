// 62 24
#ifndef HALFX
#define HALFX 31.
#endif
// brass round a glass, a rivet on each corner; BARE: only what lies over the filling of a bar, with marks like those of a ruler
vec3 map(vec3 p){vec2 q=p.xy-vec2(HALFX,12);float hole=rect(q,vec2(HALFX-4.5,7.5),1.2),out_=rect(q,vec2(HALFX-.8,11.),4.);
 vec3 o=vec3(smax(plate(out_,p.z,2.,.9),-hole,.3),GOLD,.75);o=U(o,bead(abs(hole-.9)-.85,.85,p.z-1.5),GOLD);o=U(o,bead(abs(out_+.8)-.7,.7,p.z-1.4),GOLD);
#ifndef BARE
 o=U(o,hollow(max(p.z+1.4,hole-1.)));
#else
 float n=floor((HALFX-8.)/9.),k=clamp(floor(q.x/9.+.5),-n,n);o=U(o,box(vec3(q.x-k*9.,abs(q.y)-7.,p.z-1.6),vec3(.42,mod(abs(k),2.)<.5?1.9:1.1,.5),.1),CREAM);
#endif
 vec2 e=abs(q);o=U(o,dome(length(e-vec2(HALFX-3.6,8.2))-2.7,p.z-1.2,2.,.9),CAST);o=rivet(o,vec3(e,p.z),vec3(HALFX-3.6,8.2,3.1),1.05,GOLD);
 return o;}
