// 108 108
// six shells in a steel ring point at the enemy, a blue lamp between them
vec3 map(vec3 p){vec3 c=p-vec3(54,54,0);float l=length(c.xy);vec3 o=FAR;if(l<24.)return vec3(24.-l+2.,GUARD,0.);
 float a=atan(c.x,-c.y),s=1.0472,k=floor(a/s+.5),b=a-k*s;vec3 q=vec3(sin(b)*l,cos(b)*l,c.z);
 o=U(o,plate(abs(l-49.2)-2.7,c.z,2.4,1.),CAST);o=U(o,bead(abs(l-46.)-.9,.9,c.z-1.),STEEL);
 {vec3 u=q-vec3(0.,0.,3.4);o=shot(o,u,28.4,46.4,3.3);}
 o=U(o,plate(rect(q.xy-vec2(0.,48.8),vec2(6.,4.2),1.6),q.z-1.8,3.6,1.2),PAINT);o=bolt(o,q,vec3(0.,49.4,5.2),1.7);
 float b3=mod(a,s)-s*.5;vec3 h=vec3(sin(b3)*l,cos(b3)*l,c.z);o=U(o,plate(rect(h.xy-vec2(0.,48.4),vec2(6.,3.4),1.2),h.z-1.6,2.8,1.),STEEL,.2);o=U(o,box(h-vec3(0.,48.4,4.6),vec3(3.4,1.4,1.),.9),LAMP,2.);return o;}
