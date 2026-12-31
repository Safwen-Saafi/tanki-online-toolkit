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
// a steel ring round an effect; OVER: four olive clamps that hold its sign
vec3 map(vec3 p){vec3 c=p-vec3(MIDDLE,MIDDLE,0);float l=length(c.xy);
#ifdef OVER
 vec2 k=abs(c.xy);vec2 u=vec2((k.x+k.y)*.7071,abs(k.y-k.x)*.7071);vec3 o=vec3(plate(rect(u-vec2(14.,0.),vec2(2.7,2.9),.8),c.z,2.4,1.),PAINT,0.);return U(o,egg(vec3(u-vec2(14.,0.),c.z-2.2),vec3(1.1,1.1,.9)),STEEL);
#else
 vec3 o=vec3(length(vec2(max(abs(l-RING)-TUBE*.25,0.),c.z*.85))-TUBE*.72,STEEL,0.);o=U(o,hollow(max(c.z+1.4,l-RING)));return o;
#endif
}
