// 24 24
#ifndef HALF
#define HALF 10.
#endif
// a soldier's tag: dark steel with a rolled light edge, a rivet on two of its corners
vec3 map(vec3 p){vec2 q=p.xy-size*.5;float d=rect(q,vec2(HALF+1.1,11.1),4.6);vec3 o=U(FAR,length(vec2(max(abs(d+1.35)-.35,0.),(p.z-.6)*.9))-1.1,STEEL);return U(o,smax(d+2.,p.z-1.1+.0016*dot(q,q)*step(HALF,11.),.3),BLACK);}
