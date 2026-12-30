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
// the ring of a gauge round an effect; OVER: four small fins that hold its sign
vec3 map(vec3 p){vec3 c=p-vec3(MIDDLE,MIDDLE,0);float l=length(c.xy);
#ifdef OVER
 float a=atan(c.x,-c.y),k=floor(a/1.5708),m=(k+.5)*1.5708;vec2 e=c.xy*rot(-m);vec3 g=vec3(e.x,-e.y,p.z);float d=five(g.xy,vec2(0.,10.2),vec2(3.2,13.4),vec2(3.4,17.),vec2(-3.4,17.),vec2(-3.2,13.4));return vec3(fin(d,g.z,2.2),g.y<12.4?LAMP:PAINT,0.);
#else
 vec3 o=vec3(length(vec2(l-RING,c.z))-TUBE,CHROME,0.);o=U(o,hollow(max(c.z+1.4,l-RING)));if(TUBE>1.5){float a=atan(c.x,-c.y),s=.7854,b=mod(a+s*.5,s)-s*.5;o=screw(o,vec3(sin(b)*l,cos(b)*l,c.z),vec3(0,RING,TUBE*.8),.8,.6);}return o;
#endif
}
