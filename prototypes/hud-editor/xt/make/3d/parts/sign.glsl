// 44 44
#ifndef SIDE
#define SIDE 20.5
#endif
#ifndef MID
#define MID 22.
#endif
// a sign with a slanted edge and a flat face, as the letters of the XT badge
vec3 map(vec3 p){float d=drawn(p.xy,vec2(MID),SIDE);return vec3(smax(d,(p.z-min(1.5,.25-d*1.05))*.68,.12)*.8,TINT,0.);}
