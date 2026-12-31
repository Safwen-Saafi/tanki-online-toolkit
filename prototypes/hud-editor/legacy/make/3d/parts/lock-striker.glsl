// 108 108
// four flat arrows of moss with a silver tip look at the enemy from the corners; between them pieces of the old silver track
vec3 map(vec3 p){vec2 c=p.xy-54.;float l=length(c);if(l<25.)return vec3(25.-l+2.,GUARD,0.);float a=atan(c.x,-c.y),k=floor(a/1.5708),m=(k+.5)*1.5708;vec2 e=c*rot(-m);vec3 g=vec3(e.x,-e.y,p.z),o=FAR,q=vec3(abs(g.x),g.yz);
 {float t=6.28318/36.,b=(fract(a/t+.5)-.5)*t*46.8,z=17.6-q.x;vec3 r=vec3(b,l,p.z);vec3 w=pads(FAR,r,46.8,-9.,9.,t*46.8,4.2);w.x=smax(w.x,z,.3);o=U(o,w);}
 {float d=quad(q.xy,vec2(-9.,27.6),vec2(0.,27.6),vec2(15.6,51.),vec2(-9.,51.));o=U(o,plate(d,p.z-1.4,4.4,3.2),PAINT);o=U(o,plate(quad(q.xy,vec2(-9.,26.8),vec2(0.,26.8),vec2(5.6,35.6),vec2(-9.,35.6)),p.z-2.4,4.,1.6),STEEL);o=seam(o,q,vec2(0.,37.),vec2(0.,47.),5.8);o=nail(o,q,vec3(5.,45.6,5.8),1.3);}
 {float d=quad(q.xy,vec2(-9.,49.4),vec2(13.4,49.4),vec2(8.6,59.),vec2(-9.,60.));o=U(o,plate(d,p.z-1.8,3.6,1.6),STEEL,.05);o=nail(o,q,vec3(0.,54.2,5.4),1.7,STEEL);}
 return o;}
