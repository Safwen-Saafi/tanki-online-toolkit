// 44 44
#ifndef SIDE
#define SIDE 20.5
#endif
#ifndef MID
#define MID 22.
#endif
// a sign as a drop of coloured glass: round shoulders, a flat top
vec3 map(vec3 p){float d=drawn(p.xy,vec2(MID),SIDE);float t=1.-sat(-d/1.7);return vec3(smax(d,(p.z-1.7*sqrt(max(1.-t*t,0.)))*.55,.12)*.8,TINT,0.);}
