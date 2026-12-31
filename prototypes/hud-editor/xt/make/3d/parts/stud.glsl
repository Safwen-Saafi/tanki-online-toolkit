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
// a steel ring round an effect; OVER: four golden plates that hold its sign
vec3 map(vec3 p){vec3 c=p-vec3(MIDDLE,MIDDLE,0);float l=length(c.xy);
#ifdef OVER
 float a=atan(c.x,-c.y),k=floor(a/1.5708),m=(k+.5)*1.5708;vec2 e=c.xy*rot(-m);vec3 g=vec3(e.x,-e.y,p.z);float d=five(vec2(abs(g.x),g.y),vec2(-9.,10.4),vec2(1.6,10.4),vec2(5.,14.4),vec2(3.4,17.2),vec2(-9.,17.2));return vec3(dome(d,g.z,2.6,1.2),CAST,0.);
#else
 vec3 o=vec3(plate(abs(l-RING)-TUBE*.9,c.z,TUBE,.6),STEEL,.05);o=U(o,hollow(max(c.z+1.4,l-RING)));return o;
#endif
}
