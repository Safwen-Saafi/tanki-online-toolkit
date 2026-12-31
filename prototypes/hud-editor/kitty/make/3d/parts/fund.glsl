// 136 36
// pink candy with a rim of gold, a bow on top, a pearl in each corner
vec3 map(vec3 p){vec2 q=p.xy-vec2(68,18.25);float hole=rect(q,vec2(59,10.75),2.);vec3 o=FAR,s=vec3(abs(q),p.z);
 float d=rect(q-vec2(0.,.2),vec2(66.6,16.8),7.);o=U(o,smax(puff(d,p.z,4.,3.6),-(hole-1.),.4),CANDY,0.);o=U(o,length(vec2(max(abs(hole-1.1)-.3,0.),(p.z-3.4)*.8))-.95,GOLD);o=U(o,hollow(max(p.z+2.,hole-1.)));
 o=pearl(o,s,vec3(62.6,12.6,3.8),1.3);o=heart(o,vec3(abs(q.x),q.y,p.z),vec3(63.2,0.,3.6),3.2,CANDY,3.);
 if(q.y<-6.){vec3 b=bow(FAR,vec3(q,p.z),vec3(0.,-13.2,4.6),8.4,0.,SATIN,0.);b.x=smax(b.x,-(hole-.4),.2);o=U(o,b.x,b.y,b.z);}return o;}
