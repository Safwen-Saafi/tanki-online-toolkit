// 88 88
#include heads
vec2 map(vec3 p){vec3 q=(p-vec3(44,45,0))/.86;vec2 r=bear(q);r=U(r,mane(q+vec3(0,2,3),20.,39.,23.,1.));r=U(r,mane(q+vec3(0,2,8),20.,46.,15.,2.));r.x*=.86;return r;}
