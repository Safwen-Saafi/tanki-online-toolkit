// 24 24
#ifndef HALF
#define HALF 10.
#endif
// the key of an old typewriter: black enamel in a round brass ring
vec3 map(vec3 p){vec2 q=p.xy-size*.5;float d=rect(q,vec2(HALF+1.1,11.1),11.1);vec3 o=U(FAR,length(vec2(max(abs(d+1.35)-.25,0.),(p.z-.6)*.9))-1.15,GOLD);return U(o,smax(d+2.,p.z-1.1+.0016*dot(q,q)*step(HALF,11.),.3),BLACK);}
