// 24 24
#ifndef HALF
#define HALF 10.
#endif
// a black key with cut corners in a thin silver rim
vec3 map(vec3 p){vec2 q=p.xy-size*.5;float d=cut(q,vec2(HALF+1.2,11.2),3.6);vec3 o=U(FAR,length(vec2(max(abs(d+1.3)-.25,0.),(p.z-.6)*.9))-1.05,STEEL,.05);return U(o,smax(d+1.9,p.z-1.1+.0016*dot(q,q)*step(HALF,11.),.3),BLACK);}
