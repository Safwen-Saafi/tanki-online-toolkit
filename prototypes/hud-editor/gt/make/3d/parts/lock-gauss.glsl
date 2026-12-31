// 108 108
// six spark plugs in a tyre: a white body, a steel thread, a pale blue spark lamp between them
vec3 map(vec3 p){vec3 c=p-vec3(54,54,0);float l=length(c.xy);vec3 o=FAR;if(l<24.)return vec3(24.-l+2.,GUARD,0.);
 float a=atan(c.x,-c.y),s=1.0472,k=floor(a/s+.5),b=a-k*s;vec3 q=vec3(sin(b)*l,cos(b)*l,c.z);
 {float t=6.28318/50.,e=abs(mod(a+t*.5+(l-49.)*.02,t)-t*.5)*l;o=U(o,dome(smax(abs(l-49.4)-3.4,-max(e-.5,49.6-l),.2),c.z,2.4,1.2),RUBBER);}o=U(o,bead(abs(l-45.8)-.9,.9,c.z-1.),STEEL);
 o=U(o,rod(q,vec3(0.,27.4,3.),vec3(0.,31.,3.),1.1,1.1,.2).x,CHROME);o=U(o,(rod(q,vec3(0.,30.,3.),vec3(0.,35.4,3.),2.7,2.9,.4).x+.25*cos(q.y*6.))*.7,STEEL);o=U(o,plate(rect(q.xy-vec2(0.,37.),vec2(4.6,1.8),.6),q.z-3.,3.6,.8),STEEL,.2);o=U(o,rod(q,vec3(0.,38.4,3.),vec3(0.,45.,3.),3.2,2.8,.6).x,PAINT,1.);o=U(o,rod(q,vec3(0.,40.2,3.),vec3(0.,41.6,3.),3.4,3.4,.3).x,PAINT);o=U(o,plate(rect(q.xy-vec2(0.,48.6),vec2(5.6,4.4),1.4),q.z-1.6,3.4,1.2),PAINT);
 float b3=mod(a,s)-s*.5;vec3 h=vec3(sin(b3)*l,cos(b3)*l,c.z);o=U(o,plate(rect(h.xy-vec2(0.,48.4),vec2(6.,3.4),1.2),h.z-1.6,2.8,1.),CAST);o=U(o,box(h-vec3(0.,48.4,4.6),vec3(3.6,1.4,1.),.7),LAMP,2.);return o;}
