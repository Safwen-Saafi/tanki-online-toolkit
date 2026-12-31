// 24 24
#ifndef HALF
#define HALF 10.
#endif
// a key: a golden plate with cut corners in a steel rim
vec3 map(vec3 p){vec2 q=p.xy-size*.5;float d=cut(q,vec2(HALF+.6,10.6),5.);vec3 o=vec3(plate(abs(d+1.)-1.,p.z,2.,.5),STEEL,.35);return U(o,plate(d+1.9,p.z,1.4,.7),CAST);}
