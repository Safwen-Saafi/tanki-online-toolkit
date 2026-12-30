// 24 24
#ifndef HALF
#define HALF 10.
#endif
// a cube of ice, its corners melted round, a little snow on it
float ground(vec3 p){vec2 m=vec2(HALF+2.,12.);return thick(rect(p.xy-m,vec2(HALF,9.6),3.6),p.z,3.4,2.4)-cut(p,8.5,.55);}
vec2 map(vec3 p){float g=ground(p);vec2 o=vec2(g,ICE);float s=(deep(p,1.8,2.)+.3)*step(p.y,9.);o=U(o,vec2(smax(ground(p+vec3(0,s,.5)),-(g-.08),.4),SNOW));return o;}
