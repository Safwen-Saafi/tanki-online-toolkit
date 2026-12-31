// 62 24
#ifndef HALFX
#define HALFX 31.
#endif
// alloy round a glass, its corners cut, a bolt on two of them; BARE: only what lies over the filling of a bar, with marks like those of a rev counter
vec3 map(vec3 p){vec2 q=p.xy-vec2(HALFX,12);float hole=rect(q,vec2(HALFX-4.5,7.5),1.2),out_=max(rect(q,vec2(HALFX-.8,11.),1.5),(abs(q.x)+abs(q.y)-HALFX-6.2)*.7071);
 vec3 o=vec3(smax(plate(out_,p.z,2.,.9),-hole,.3),CARBON,0.);o=U(o,bead(abs(hole-.9)-.85,.85,p.z-1.5),STEEL);o=U(o,bead(abs(out_+.8)-.7,.7,p.z-1.4),CAST);
#ifndef BARE
 o=U(o,hollow(max(p.z+1.4,hole-1.)));
#else
 float n=floor((HALFX-8.)/9.),k=clamp(floor(q.x/9.+.5),-n,n);o=U(o,box(vec3(q.x-k*9.,abs(q.y)-7.,p.z-1.6),vec3(.42,mod(abs(k),2.)<.5?1.9:1.1,.5),.1),CREAM);
#endif
 {vec2 e=vec2(abs(q.x),q.y*sign(q.x+1e-4));float f=max(rect(e-vec2(HALFX-4.4,-8.),vec2(3.8,3.2),.8),(e.x-e.y-HALFX-5.8)*.7071);f=max(f,-(hole-.6));o=U(o,plate(f,p.z-1.2,2.,.8),PAINT);}
 return o;}
