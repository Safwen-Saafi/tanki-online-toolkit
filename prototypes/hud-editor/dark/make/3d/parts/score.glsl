// 62 24
#ifndef HALFX
#define HALFX 31.
#endif
// steel with cut corners; BARE: only what lies over the filling of a bar
vec3 map(vec3 p){vec2 q=p.xy-vec2(HALFX,12);float hole=rect(q,vec2(HALFX-4.5,7.5),1.2),out_=cut(q,vec2(HALFX-.8,11.),4.4);
 vec3 o=vec3(smax(plate(out_,p.z,2.,.9),-hole,.3),STEEL,.5);o=U(o,plate(abs(hole-.7)-.65,p.z-1.2,1.2,.4),STEEL,.0);
#ifndef BARE
 o=U(o,hollow(max(p.z+1.4,hole-1.)));
#else
 float n=floor((HALFX-8.)/9.),k=clamp(floor(q.x/9.+.5),-n,n);o=U(o,box(vec3(q.x-k*9.+abs(abs(q.y)-7.)*.4,abs(q.y)-7.,p.z-1.6),vec3(.42,mod(abs(k),2.)<.5?1.9:1.1,.5),.1),CREAM);
#endif
 vec2 e=abs(q);o=U(o,plate(max(cut(q,vec2(HALFX-.8,11.),4.4),-(e.x+e.y-HALFX-3.4)*.7071),p.z-.8,2.,.7),CAST);
 return o;}
