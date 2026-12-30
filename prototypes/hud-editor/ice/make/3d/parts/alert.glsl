// 72 72
// a heart of red ice in a frozen shield, with the dragon's horns
float shield(vec2 q,float s){q.x=abs(q.x);float d=max(q.x-22.*s,-q.y-20.5*s);d=smax(d,dot(q-vec2(22.*s,2.*s),normalize(vec2(.80,.60))),2.);return smax(d,dot(q-vec2(10.*s,20.*s),normalize(vec2(.62,.78))),2.);}
vec2 map(vec3 p){vec2 q=p.xy-vec2(36,34);vec3 m=vec3(36.-abs(p.x-36.),p.yz);
 float d=smax(shield(q,1.20),-shield(q-vec2(0,-.5),.92),1.);vec2 o=vec2(thick(d,p.z,3.8,2.4)-broken(p,4.8,1.3,.6),ICE);
 float red=thick(shield(q-vec2(0,-.5),.96),p.z+.4,1.7,1.)-cut(p*vec3(1,1,.4),10.,.7);o=U(o,vec2(red,TINT));
 o=U(o,vec2(horn(m,vec3(16,14.,1.),vec3(3.,14.,3.),vec3(5.,.8,1.5),4.6,6.,.2),HORN));
 for(int i=0;i<5;i++){float t=float(i)-2.;o=U(o,vec2(crystal(p,vec3(36.+t*4.6,14.,-2.),vec3(36.+t*6.4,1.4+abs(t)*3.2,1.),2.4,t+13.),ICE));}
 o=U(o,vec2(icicle(p,vec3(36,60.,1.),3.,11.,2.),CLEAR));o=U(o,vec2(icicle(p,vec3(28.5,55.5,1.),2.,8.,3.),CLEAR));o=U(o,vec2(icicle(p,vec3(43.8,55.5,1.),1.9,6.5,4.),CLEAR));
 return o;}
