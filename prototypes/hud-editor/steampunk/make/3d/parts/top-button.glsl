// 92 33
// dark leather in a brass rim, a cog wheel with a lamp on the left, copper slots on the right (17 on the left and 25 on the right stay as they are, the middle is stretched)
vec3 map(vec3 p){vec2 q=p.xy-vec2(46.5,16.8);float d=rect(q,vec2(43.6,12.8),4.);vec3 o=vec3(plate(d+.6,p.z,1.6,.5),PAINT,0.);o=U(o,bead(abs(d+1.)-1.2,1.2,p.z-1.),GOLD);
 float a=rect(p.xy-vec2(83.,16.8),vec2(6.,11.),2.4);o=U(o,plate(a,p.z-1.,2.,.8),CAST);{float k=clamp(floor((p.y-16.8)/4.+.5),-1.,1.);o=U(o,box(vec3(p.x-83.,p.y-16.8-k*4.,p.z-3.),vec3(3.6,.9,.8),.4),BLACK);}o=rivet(o,vec3(p.x,abs(p.y-16.8),p.z),vec3(83.,8.4,2.9),.9,GOLD);
 o=wheel(o,p-vec3(8.8,16.8,2.6),8.4,13.,2.,5.,.2,STEEL,.05,1.);return o;}
