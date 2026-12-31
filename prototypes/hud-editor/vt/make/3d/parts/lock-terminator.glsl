// 108 108
// two olive jaws that shut from above and below, with steel teeth like the ridges of a track; a big bolt is their hinge on each side
vec3 map(vec3 p){vec2 c=p.xy-54.;float l=length(c);vec3 o=FAR,m=vec3(abs(c.x),abs(c.y),p.z);if(l<20.)return vec3(20.-l+2.,GUARD,0.);
 float a=atan(m.x,m.y),J=max(abs(l-45.6)-5.8,10.-m.y);o=U(o,dome(J,p.z,3.8,1.8),PAINT,livery(a-.92,.045));o=U(o,plate(max(abs(l-39.)-1.8,11.-m.y),p.z,2.6,.8),CAST);
 for(int i=0;i<4;i++){float t=float(i)*.325;vec2 u=vec2(sin(t),cos(t)),v=vec2(dot(m.xy,vec2(u.y,-u.x)),dot(m.xy,u));float n=i==0?28.:(i==2?31.:33.);o=U(o,plate(quad(vec2(abs(v.x),v.y),vec2(-6.,n),vec2(1.5,n),vec2(i==0?5.8:4.8,40.6),vec2(-6.,40.6)),p.z-.4,2.9,1.5),STEEL);}
 for(int i=0;i<3;i++){float t=.36+float(i)*.36;if(i!=1)o=bolt(o,m,vec3(sin(t)*46.4,cos(t)*46.4,3.9),1.7);}
 o=U(o,plate(rect(vec2(m.x,m.y-46.6),vec2(7.6,6.6),1.6),p.z-1.8,3.8,1.4),STEEL,.2);o=eye(o,m,vec3(0.,47.,5.6),0.,vec2(4.4,1.7),1.);
 o=U(o,plate(rect(vec2(m.x-46.,c.y),vec2(5.8,11.),2.4),p.z-.6,3.,1.2),CAST);o=bolt(o,vec3(m.x,c.y,p.z),vec3(46.,0.,4.4),4.4);return o;}
