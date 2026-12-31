// 150 150
// the kitten's head round the glass: two ears in the upper corners, two paws that hold it in the lower ones, all outside the enemies' marks
vec3 map(vec3 p){
 vec3 c=p-vec3(75,75,0);float l=length(c.xy);if(l<60.)return vec3(max(60.-l,.5)+4.,GUARD,0.);vec3 o=FAR,m=vec3(abs(c.x),c.yz);
 o=U(o,length(vec2(max(abs(l-73.2)-.4,0.),c.z*.9))-1.6,CANDY,0.);o=U(o,bead(abs(l-71.6)-.35,.65,c.z-1.),GOLD);o=pearlRing(o,c,73.4,48.,.85,1.7);
 if(c.y<0.){float d=max(tri(m.xy,vec2(42.,-65.),vec2(71.2,-31.),vec2(66.4,-71.4))-2.6,77.4-l);o=U(o,puff(d,c.z,4.8,5.6),FUR,c.x>0.?2.+smoothstep(.6,-.6,cap2(c.xy,vec2(74.,-76.),vec2(60.,-73.),9.,5.)):0.);
  float i=max(tri(m.xy,vec2(51.4,-64.),vec2(68.4,-44.),vec2(65.8,-66.2))-.9,80.4-l);o=U(o,puff(i,c.z-3.6,2.2,2.6),PAD,.15);}
 else{o=mitt(o,m,vec3(62.4,62.4,2.6),10.8,2.356,0.);}
 return o;}
