// 95 84
// olive leather in a brass frame round the rank, copper corners with a palmette; a steam pipe comes up its left side to a gauge; a lamp in the foot
vec3 map(vec3 p){
 vec2 q=p.xy-vec2(48,40);float hole=rect(q,vec2(36.6,30.),2.),out_=rect(q,vec2(43.2,36.2),4.);vec3 o=FAR;
 o=U(o,smax(plate(out_,p.z,3.,1.2),-(hole-1.2),.4),PAINT);o=U(o,bead(abs(out_+1.)-1.05,1.05,p.z-2.8),GOLD);
 o=U(o,length(vec2(max(abs(hole-1.2)-.3,0.),(p.z-3.2)*.8))-1.2,GOLD);o=U(o,hollow(max(p.z+2.,hole-1.2)));
 // rivets along the leather
 {vec2 k=vec2(clamp(floor(q.x/10.+.5),-3.,3.)*10.,34.);o=rivet(o,vec3(q.x,abs(q.y),p.z),vec3(k,3.2),.85,GOLD);o=rivet(o,vec3(abs(q.x),q.y,p.z),vec3(40.4,clamp(floor(q.y/10.+.5),-2.,2.)*10.,3.2),.85,GOLD);}
 // copper corners on the right, a leaf on each
 {vec2 c=vec2(q.x,abs(q.y))-vec2(38.6,31.8);float f=max(rect(c,vec2(5.6),2.),-(c.x+c.y+5.4)*.7071);o=U(o,dome(max(f,-(hole-2.2)),p.z-2.6,2.6,1.3),CAST);o=fan(o,vec3(c.x,c.y,p.z-4.6),vec2(2.6,2.6),-.7854+0.,6.4,GOLD);}
 // the pipe, two bends, brass rings
 {vec3 A=vec3(5.4,18.,3.4),B=vec3(5.4,64.,3.4),C=vec3(11.,71.,3.4),D=vec3(22.,71.4,3.4);o=pipe(o,p,A,B,3.1,CAST,0.);o=U(o,bar(p,B,C,3.1,3.1),CAST);o=pipe(o,p,C,D,3.1,CAST,0.);
  o=band(o,p,A,B,.24,3.9,1.4,GOLD);o=band(o,p,A,B,.60,3.9,1.4,GOLD);o=band(o,p,A,B,.98,3.9,1.2,GOLD);o=band(o,p,C,D,.12,3.9,1.2,GOLD);}
 // the foot with its lamp
 {float y=six(p.xy,vec2(18.,71.),vec2(78.,71.),vec2(74.,77.),vec2(62.,81.4),vec2(34.,81.4),vec2(22.,77.));o=U(o,plate(y,p.z-2.,3.2,1.3),CAST);o=U(o,bead(abs(y+.7)-.8,.8,p.z-4.4),GOLD);o=slit(o,p,vec3(48.,76.2,4.8),vec2(7.4,1.9),1.);o=blade(o,p-vec3(0,0,4.8),vec2(60.6,76.2),vec2(71.,74.4),1.5,2.,GOLD);o=blade(o,p-vec3(0,0,4.8),vec2(35.4,76.2),vec2(25.,74.4),1.5,2.,GOLD);}
 // the gauge on the corner, a small wheel beside it
 vec3 g=wheel(FAR,p-vec3(20.4,7.,3.6),6.6,11.,1.7,4.,.2,STEEL,.05,0.);g=dial(g,p-vec3(8.6,8.8,6.),8.2,.7);g.x=smax(g.x,-(hole-1.4),.3);o=U(o,g);
 return o;}
