// 32 32
#ifndef MIDDLE
#define MIDDLE 16.
#endif
#ifndef RING
#define RING 14.
#endif
#ifndef TUBE
#define TUBE 1.75
#endif
// a candy ring round an effect; OVER: two ears and two paws that hold its sign
vec3 map(vec3 p){vec3 c=p-vec3(MIDDLE,MIDDLE,0);float l=length(c.xy);
#ifdef OVER
 vec3 m=vec3(abs(c.x),c.yz);vec3 o=ear(FAR,m,vec2(5.8,-11.6),vec2(12.4,-5.),vec2(12.4,-12.4),1.1,2.6,FUR,0.);return mitt(o,m,vec3(10.2,10.2,1.6),3.1,2.356,0.);
#else
 vec3 o=vec3(length(vec2(max(abs(l-RING)-TUBE*.25,0.),c.z*.85))-TUBE*.72,CANDY,RING<12.?3.:0.);o=U(o,hollow(max(c.z+1.4,l-RING)));return o;
#endif
}
