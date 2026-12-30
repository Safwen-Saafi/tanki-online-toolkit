// 16 20
// yourself: a rocket's nose, cream, with a lit engine
vec3 map(vec3 p){vec2 q=vec2(abs(p.x-8.),p.y);float d=max(dot(q-vec2(0,.8),normalize(vec2(17.,-6.2))),dot(q-vec2(0,14.2),normalize(vec2(-.62,1.))));vec3 o=vec3(max(d,p.z+d*.95)*.8,CREAM,0.);return U(o,egg(p-vec3(8.,10.2,1.4),vec3(1.7,2.9,1.8)),LAMP,0.);}
