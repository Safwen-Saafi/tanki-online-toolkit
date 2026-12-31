// 92 33
// a dark plate with cut corners in a silver rim, a block of moss with a lamp on the left, slits on the right (17 on the left and 25 on the right stay as they are, the middle is stretched)
vec3 map(vec3 p){vec2 q=p.xy-vec2(46.5,16.8);float d=cut(q,vec2(44.4,13.4),4.);vec3 o=vec3(plate(d+.6,p.z,1.6,.5),BLACK,0.);o=U(o,bead(abs(d+1.)-1.05,1.05,p.z-1.),STEEL,.05);
 {float f=cut(p.xy-vec2(8.4,16.8),vec2(6.8,14.2),4.4);o=U(o,plate(f,p.z-1.2,3.4,2.),PAINT);o=eye(o,p,vec3(8.4,13.2,4.6),vec2(2.6,2.6),4.);o=nail(o,p,vec3(8.4,23.6,4.6),1.2);}
 {float f=cut(p.xy-vec2(83.,16.8),vec2(8.,14.2),4.4);o=U(o,plate(f,p.z-1.,3.2,2.),PAINT);o=slots(o,vec3(p.y,p.x,p.z),vec3(16.8,83.,4.2),5.,1.,vec2(1.1,3.8));}
 return o;}
