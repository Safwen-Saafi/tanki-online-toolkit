// 44 44
// a steel hatch with green shoulders; under it a piece of the tank's track
vec3 map(vec3 p){
 vec2 q=p.xy-22.;vec3 o=FAR;vec2 s=vec2(abs(q.x),q.y);float ring=rect(q,vec2(13.7),2.6),d=cut(q+vec2(0,1.4),vec2(18.8,17.4),6.);
 float e=smax(plate(d,p.z,2.8,1.2),-(ring-1.),.4);e=groove(e,q.y-5.,p.z-2.8,.3,.8);o=U(o,e,STEEL,.3);
 float g=six(s,vec2(5.6,-20.4),vec2(14.,-20.4),vec2(20.4,-14.4),vec2(20.4,-3.),vec2(17.,-6.),vec2(16.,-15.6));g=max(g,-(ring-2.2));float w=plate(g,p.z-1.6,3.,1.3);o=U(o,w,PAINT);
 o=U(o,plate(abs(ring-1.05)-.95,p.z-1.8,1.7,.5),STEEL,.0);o=U(o,hollow(max(p.z+2.,ring-1.)));
 o=U(o,plate(quad(s,vec2(-9.,-20.),vec2(4.6,-20.),vec2(3.,-15.6),vec2(-9.,-15.6)),p.z-2.6,2.4,.8),CAST,1.);
 o=screw(o,vec3(s,p.z),vec3(17.4,9.6,2.8),1.,.7);
 vec3 t=track(FAR,vec2(q.x+22.+2.6,q.y-18.),p.z-1.8,3.4,5.6);t.x=max(t.x,s.x-19.6);o=U(o,t);
 return o;}
