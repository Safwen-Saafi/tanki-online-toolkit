// 72 72
// the kitten's head round the red glass: two ears, whiskers, a bow with a bell under it. Between the red and the rest a dark groove, so the red alone beats
vec3 map(vec3 p){vec3 o=FAR,c=p-vec3(36.,36.6,0.);float l=length(c.xy);vec3 s=vec3(abs(c.x),c.yz);
 {vec3 e=ear(FAR,s,vec2(7.,-26.),vec2(29.,-8.),vec2(27.6,-31.4),2.2,4.4,FUR,c.x>0.?3.:0.);o=U(o,e.x,e.y,e.z);}
 float d=length(c.xy*vec2(.93,1.))-28.4;o=U(o,smax(puff(d,p.z,6.2,6.),-(l-22.),.5),FUR,c.x>0.?2.+smoothstep(.5,-.5,length(c.xy-vec2(20.,-20.))-10.5):0.);
 o=U(o,length(vec2(l-22.6,(p.z-4.4)*.9))-1.25,PEARL);o=U(o,max(abs(l-21.)-.9,abs(p.z-2.4)-.8),PIT2);{float t=1.-sat((20.4-l)/9.);o=U(o,max(l-20.4,(p.z-1.6-2.4*sqrt(max(1.-t*t,0.)))*.8),TINT);}
 for(int i=0;i<2;i++)o=U(o,bar(s,vec3(25.,4.+float(i)*4.4,6.),vec3(34.8,2.4+float(i)*7.4,5.),.62,.38),WHISK);
 o=bow(o,c,vec3(0.,27.6,6.),11.,0.,SATIN,0.);return bell(o,c,vec3(0.,29.4,10.),3.9);}
