// 108 108
// two jaws of moss in flat faces that shut from above and below, their teeth are links of an old track; a silver lid is their hinge on each side
vec3 map(vec3 p){vec2 c=p.xy-54.;float l=length(c);vec3 o=FAR,m=vec3(abs(c.x),abs(c.y),p.z);if(l<20.)return vec3(20.-l+2.,GUARD,0.);
 float a=atan(m.x,m.y),oct=max(max(m.x,m.y),(m.x+m.y)*.7071),J=max(max(oct-50.4,40.4-l),10.4-m.y);o=U(o,plate(J,p.z,4.6,3.2),PAINT);o=U(o,plate(max(abs(l-39.4)-1.8,11.-m.y),p.z,2.8,.8),CAST);
 for(int i=0;i<4;i++){float t=float(i)*.325;vec2 u=vec2(sin(t),cos(t)),v=vec2(dot(m.xy,vec2(u.y,-u.x)),dot(m.xy,u));float n=i==0?28.:(i==2?31.:33.);o=U(o,plate(quad(vec2(abs(v.x),v.y),vec2(-6.,n),vec2(2.6,n),vec2(i==0?5.8:4.8,40.8),vec2(-6.,40.8)),p.z-.4,3.1,1.4),STEEL);o=U(o,max(rect(vec2(abs(v.x)-1.6,v.y-37.2),vec2(.6,1.1),.2),abs(p.z-3.5)-.4),BLACK);}
 o=seam(o,m,vec2(17.8,42.6),vec2(20.6,48.4),4.5);for(int i=0;i<3;i++){float t=.52+float(i)*.27;o=nail(o,m,vec3(sin(t)*46.6,cos(t)*46.6,4.7),1.4);}
 {float d=cut(vec2(m.x,m.y-47.),vec2(9.,6.4),2.6);o=U(o,plate(d-.6,p.z-2.8,2.,.4),BLACK);o=U(o,plate(d,p.z-3.2,3.6,1.8),STEEL,.02);o=eye(o,m,vec3(0.,47.4,6.8),vec2(4.4,1.7),5.);}
 o=U(o,plate(cut(vec2(m.x-46.2,c.y),vec2(6.4,11.6),3.),p.z-.6,3.6,1.6),PAINT);return lid(o,vec3(m.x,c.y,p.z)-vec3(46.6,1.2,4.3),4.2,0.,STEEL);}
