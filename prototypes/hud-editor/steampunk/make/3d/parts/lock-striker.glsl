// 108 108
// four brass pointers, as the ones of a pressure gauge, look at the enemy from the corners; between them pieces of a toothed iron ring
vec3 map(vec3 p){vec2 c=p.xy-54.;float l=length(c);if(l<25.)return vec3(25.-l+2.,GUARD,0.);float a=atan(c.x,-c.y),k=floor(a/1.5708),m=(k+.5)*1.5708;vec2 e=c*rot(-m);vec3 g=vec3(e.x,-e.y,p.z),o=FAR,q=vec3(abs(g.x),g.yz);
 float r=max(max(cog(c,51.,40.,3.4),43.6-l),17.-q.x);o=U(o,plate(r,p.z,2.,.7),STEEL,.05);o=U(o,bead(max(abs(l-45.4)-1.2,17.4-q.x),1.2,p.z-1.8),GOLD);
 o=blade(o,g-vec3(0,0,2.),vec2(0.,27.6),vec2(0.,56.),4.4,3.6,GOLD);
 {vec2 u=(q.xy-vec2(7.2,51.4));o=U(o,bead(curl(rot(1.2)*u,5.2,1.35,.36,1.4,.85),1.2,g.z-1.6),GOLD);}
 o=blade(o,q-vec3(0,0,1.),vec2(3.,48.),vec2(16.6,41.),2.2,2.2,CAST);
 o=U(o,length(vec2(length(g.xy-vec2(0.,50.6))-5.2,(g.z-3.4)*.85))-1.5,CAST);o=U(o,egg(g-vec3(0.,50.6,3.4),vec3(3.9,3.9,2.4)),LAMP,1.);
 o=U(o,plate(rect(g.xy-vec2(0.,60.),vec2(4.6,4.6),1.4),g.z-1.,3.,1.2),PAINT);return o;}
