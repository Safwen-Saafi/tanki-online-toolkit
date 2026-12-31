// 16 20
// yourself: a white arrow with an olive heart, its two halves slanted
vec3 map(vec3 p){vec2 q=vec2(abs(p.x-8.),p.y);float d=max(dot(q-vec2(0,.8),normalize(vec2(17.,-6.6))),dot(q-vec2(0,14.6),normalize(vec2(-.62,1.))));return vec3(max(d,p.z+d*.85-1.2)*.8,d>-1.5?CREAM:PAINT,0.);}
