// 16 20
// yourself: a white arrow with a pink heart in it, its two halves slanted
vec3 map(vec3 p){vec2 q=vec2(abs(p.x-8.),p.y);float d=max(dot(q-vec2(0,.8),normalize(vec2(17.,-6.6))),dot(q-vec2(0,14.6),normalize(vec2(-.62,1.))));vec3 o=vec3(max(d,p.z+d*.85-1.2)*.8,CLAW,0.);return U(o,puff(heart2((p.xy-vec2(8.,10.8))/5.)*5.,p.z-2.6,1.4,1.2),CANDY,2.);}
