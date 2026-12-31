// 92 33
// a dark plate in a steel rim, an olive block with a hooded lamp on the left, ridges on the right (17 on the left and 25 on the right stay as they are, the middle is stretched)
vec3 map(vec3 p){vec2 q=p.xy-vec2(46.5,16.8);float d=rect(q,vec2(43.6,12.8),3.4);vec3 o=vec3(plate(d+.6,p.z,1.6,.5),BLACK,0.);o=U(o,bead(abs(d+1.)-1.15,1.15,p.z-1.),STEEL);
 {float f=rect(p.xy-vec2(8.2,16.8),vec2(6.4,13.6),2.8);o=U(o,dome(f,p.z-1.2,2.6,1.2),PAINT);o=eye(o,vec3(p.x-8.2,p.y-17.4,p.z),vec3(0.,-3.4,3.8),0.,vec2(3.,2.),2.);o=bolt(o,p,vec3(8.2,24.4,3.9),1.7);}
 {float f=rect(p.xy-vec2(83.4,16.8),vec2(7.6,13.6),2.8);o=U(o,dome(f,p.z-1.,2.4,1.1),PAINT);o=ribs(o,vec3(p.y,p.x,p.z),vec3(16.8,83.4,3.),5.2,4.,1.,0.);}
 return o;}
