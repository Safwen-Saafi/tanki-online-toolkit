// 16 20
vec2 map(vec3 p){vec2 q=vec2(abs(p.x-8.),p.y);float d=max(dot(q-vec2(0,1.),normalize(vec2(17.,-5.5))),dot(q-vec2(0,14.4),normalize(vec2(-.55,1.))));return vec2(max(d,p.z+d*.95)*.8,HORN);}
