// 108 108
// two brake clamps that shut from above and below: painted, with a stripe and bolts, steel teeth in them; a wheel nut is their hinge on each side
vec3 map(vec3 p){vec2 c=p.xy-54.;float l=length(c);vec3 o=FAR,m=vec3(abs(c.x),abs(c.y),p.z);if(l<20.)return vec3(20.-l+2.,GUARD,0.);
 float a=atan(m.x,m.y),J=max(abs(l-45.6)-5.8,10.-m.y);o=U(o,dome(J,p.z,3.8,1.8),PAINT,livery(l-47.6,1.3));o=U(o,plate(max(abs(l-39.)-1.6,11.-m.y),p.z,2.6,.8),CAST);
 for(int i=0;i<4;i++){float t=float(i)*.325;vec2 u=vec2(sin(t),cos(t)),v=vec2(dot(m.xy,vec2(u.y,-u.x)),dot(m.xy,u));float n=i==0?27.4:(i==2?30.4:32.6);o=U(o,plate(quad(vec2(abs(v.x),v.y),vec2(-6.,n),vec2(.9,n),vec2(i==0?6.2:5.2,40.),vec2(-6.,40.)),p.z,2.8,1.6),STEEL);}
 for(int i=0;i<2;i++){float t=.36+float(i)*.5;o=bolt(o,m,vec3(sin(t)*42.4,cos(t)*42.4,3.6),1.7);}
 o=U(o,plate(rect(vec2(m.x,m.y-46.6),vec2(8.,6.6),1.6),p.z-1.8,3.8,1.4),CAST);o=U(o,box(m-vec3(0.,47.6,5.8),vec3(4.8,1.7,.9),.7),LAMP,1.);
 o=U(o,plate(rect(vec2(m.x-46.,c.y),vec2(5.6,11.),2.),p.z-.6,3.,1.2),CAST);o=bolt(o,vec3(m.x,c.y,p.z),vec3(46.,0.,4.4),5.2);return o;}
