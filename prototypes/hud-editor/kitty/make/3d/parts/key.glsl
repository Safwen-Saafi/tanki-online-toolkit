// 24 24
#ifndef HALF
#define HALF 10.
#endif
// a white key in a pink rim, with two small ears
vec3 map(vec3 p){vec2 q=p.xy-size*.5;vec3 s=vec3(abs(q.x),q.y,p.z);float d=rect(q-vec2(0.,1.5),vec2(HALF+1.1,9.6),4.6);d=min(d,tri(s.xy,vec2(HALF+.4,-1.),vec2(HALF-6.8,-7.),vec2(HALF-1.2,-10.2))-.9);
 vec3 o=U(FAR,puff(d,p.z,1.8,1.6),CANDY,0.);o=U(o,puff(d+1.7,p.z-1.1,1.5,1.2),CANDY,3.);return U(o,puff(tri(s.xy,vec2(HALF-1.1,-5.4),vec2(HALF-4.6,-7.4),vec2(HALF-1.8,-8.9))-.2,p.z-1.9,1.1,.8),PAD,.1);}
