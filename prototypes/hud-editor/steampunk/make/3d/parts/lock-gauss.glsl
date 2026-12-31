// 108 108
// six copper coils with a brass ball at their end, on a toothed iron ring, a blue lamp between them
vec3 map(vec3 p){vec3 c=p-vec3(54,54,0);float l=length(c.xy);vec3 o=FAR;if(l<24.)return vec3(24.-l+2.,GUARD,0.);
 float a=atan(c.x,-c.y),s=1.0472,k=floor(a/s+.5),b=a-k*s;vec3 q=vec3(sin(b)*l,cos(b)*l,c.z);
 o=U(o,smax(plate(cog(c.xy,52.6,42.,3.2),c.z,2.2,.7),45.6-l,.3),STEEL,.05);o=U(o,bead(abs(l-46.6)-1.1,1.1,c.z-2.),GOLD);
 {vec2 t=rod(q,vec3(0.,32.,2.6),vec3(0.,45.,2.6),3.6,4.4,.5);t.x+=.45*cos((q.y-32.)*3.142);o=U(o,t.x*.7,CAST);o=U(o,rod(q,vec3(0.,31.2,2.6),vec3(0.,32.6,2.6),4.4,4.4,.5).x,GOLD);o=U(o,ball(q-vec3(0.,29.2,2.6),2.5),GOLD);o=U(o,rod(q,vec3(0.,44.8,2.6),vec3(0.,48.6,2.6),5.4,5.4,.7).x,GOLD);}
 float b3=mod(a,s)-s*.5;vec3 h=vec3(sin(b3)*l,cos(b3)*l,c.z);o=U(o,plate(rect(h.xy-vec2(0.,48.),vec2(4.4,4.),1.6),h.z-1.4,2.8,1.),CAST);o=lantern(o,h,vec3(0.,48.,4.2),2.2,2.);return o;}
