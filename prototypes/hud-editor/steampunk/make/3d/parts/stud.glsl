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
// a brass ring round an effect; OVER: four copper claws that hold its sign
vec3 map(vec3 p){vec3 c=p-vec3(MIDDLE,MIDDLE,0);float l=length(c.xy);
#ifdef OVER
 vec2 k=abs(c.xy);vec2 u=vec2((k.x+k.y)*.7071,(k.y-k.x)*.7071);vec3 o=vec3(dome(rect(u-vec2(13.8,0.),vec2(3.1,2.3),1.4),c.z,2.4,1.1),CAST,0.);return rivet(o,vec3(u,c.z),vec3(14.4,0.,2.4),1.2,GOLD);
#else
 vec3 o=vec3(length(vec2(max(abs(l-RING)-TUBE*.25,0.),c.z*.85))-TUBE*.72,GOLD,0.);o=U(o,hollow(max(c.z+1.4,l-RING)));return o;
#endif
}
