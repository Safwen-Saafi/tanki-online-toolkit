// 16 20
// yourself: the needle of a compass, brass, its two halves slanted
vec3 map(vec3 p){vec2 q=vec2(abs(p.x-8.),p.y);float d=max(dot(q-vec2(0,.8),normalize(vec2(17.,-6.6))),dot(q-vec2(0,14.6),normalize(vec2(-.62,1.))));vec3 o=vec3(max(d,p.z+d*.85-1.2)*.8,GOLD,0.);return U(o,egg(p-vec3(8.,10.6,1.8),vec3(1.9,1.9,1.5)),CAST);}
