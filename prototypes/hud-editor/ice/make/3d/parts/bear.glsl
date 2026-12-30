// 88 88
#include heads
// the overdrive's beast: the ice bear of the dragon look with its mane of crystals and no ears (the ring is outer.glsl)
vec2 map(vec3 p){vec3 q=(p-vec3(44,44,0)-vec3(0,-.8,0))/.93;vec2 e=bear(q);e=U(e,mane(q+vec3(0,2,3),18.,33.5,23.,1.));e.x*=.93;return e;}
