// 108 108
// six slotted guns of the old Railgun in a silver ring point at the enemy, a green lamp between them
vec3 map(vec3 p){vec3 c=p-vec3(54,54,0);float l=length(c.xy);vec3 o=FAR;if(l<24.)return vec3(24.-l+2.,GUARD,0.);
 float a=atan(c.x,-c.y),s=1.0472,k=floor(a/s+.5),b=a-k*s;vec3 q=vec3(sin(b)*l,cos(b)*l,c.z);
 o=U(o,plate(abs(l-49.4)-2.7,c.z,2.4,1.),CAST);o=U(o,bead(abs(l-46.2)-.9,.9,c.z-1.),STEEL);
 o=rail(o,vec3(q.y,q.x,q.z),0.,2.2,29.,47.,3.7,5.6);o=U(o,plate(quad(vec2(abs(q.x),q.y),vec2(-4.,27.4),vec2(1.8,27.4),vec2(4.2,31.),vec2(-4.,31.)),q.z-2.4,3.6,1.),STEEL);
 {float d=cut(q.xy-vec2(0.,49.2),vec2(7.,4.6),2.2);o=U(o,plate(d,q.z-1.8,4.2,2.),PAINT);o=nail(o,vec3(abs(q.x),q.yz),vec3(3.4,49.4,6.),1.2);}
 float b3=mod(a,s)-s*.5;vec3 h=vec3(sin(b3)*l,cos(b3)*l,c.z);o=U(o,plate(rect(h.xy-vec2(0.,48.8),vec2(6.6,3.6),1.2),h.z-1.4,2.8,1.),STEEL,.05);return eye(o,h,vec3(0.,48.8,3.8),vec2(3.6,1.5),4.);}
