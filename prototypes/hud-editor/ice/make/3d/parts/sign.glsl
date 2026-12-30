// 44 44
#ifndef SIDE
#define SIDE 20.5
#endif
#ifndef MID
#define MID 22.
#endif
// a sign, cut out of coloured ice
vec2 map(vec3 p){float d=drawn(p.xy,vec2(MID),SIDE),b=thick(d,p.z,1.9,1.15);if(b<1.5)b-=cut(p*vec3(1,1,.6)+5.,5.2,.55);return vec2(b*.8,TINT);}
