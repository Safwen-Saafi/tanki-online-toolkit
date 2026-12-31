// 396 52
// the frame of the two bars: at each end an old turret seen from above, with its silver lid and rivets; its two silver guns lie above and below the bars, which stand between them as between the
// barrels of the old Twins. In the middle a silver door. The bars show through it, 302 by 17 from (47,18)
vec3 map(vec3 p){
 vec3 q=vec3(198.-abs(p.x-198.),p.yz);float slot=rect(vec2(p.x-198.,p.y-26.5),vec2(151.2,9.),1.6);vec3 o=FAR;vec2 a=q.xy;
 // the rails the bars lie in
 o=U(o,max(length(vec2(q.y-16.5,q.z))-1.35,46.-q.x),STEEL,.05);o=U(o,max(length(vec2(q.y-37.3,q.z))-1.7,46.-q.x),CAST);
 // the middle
 vec2 m=vec2(abs(p.x-198.),p.y);
 {float y=six(m,vec2(-9.,38.4),vec2(46.,38.4),vec2(43.,42.6),vec2(24.,45.),vec2(18.,51.),vec2(-9.,51.));o=U(o,plate(y,p.z-1.,3.4,1.6),PAINT);o=nail(o,vec3(m,p.z),vec3(36.4,41.2,4.4),1.);o=nail(o,vec3(m,p.z),vec3(28.4,42.,4.4),1.);o=door(o,p-vec3(198.,45.2,4.4),vec2(10.4,3.9),STEEL);}
 if(q.x>126.)return o;
 // the two guns
 o=barrel(o,q,vec3(36.,11.6,1.8),vec3(116.,11.6,1.8),2.7);o=barrel(o,q,vec3(36.,42.8,1.8),vec3(116.,42.8,1.8),2.9);
 if(q.x>60.)return o;
 // the block they come out of
 o=U(o,smax(plate(rect(a-vec2(43.,27.),vec2(4.2,21.),1.6),q.z-1.4,4.,1.4),-(slot+.2),.3),STEEL,.05);for(int j=0;j<2;j++)o=nail(o,q,vec3(43.4,j==0?21.4:32.4,5.4),1.1,STEEL);
 // the turret: a wide sloped side, a flat roof with grooves and rivets
 {vec2 c=a-vec2(21.2,27.);float d=cut(c,vec2(19.8,23.6),9.4);o=U(o,plate(d,q.z-1.4,6.2,4.6),PAINT);
  o=seam(o,q,vec2(10.,18.4),vec2(33.,18.4),7.6);o=seam(o,q,vec2(33.,18.4),vec2(36.4,14.),7.6);o=seam(o,q,vec2(10.,18.4),vec2(6.4,15.),7.6);
  vec3 s=vec3(abs(c.x),abs(c.y),q.z);o=nail(o,s,vec3(13.4,11.6,7.6),1.25);o=nail(o,vec3(c.x,s.yz),vec3(-13.4,3.6,7.6),1.1);o=nail(o,vec3(c.x,s.yz),vec3(0.,16.6,7.6),1.15);o=nail(o,vec3(c.x,s.yz),vec3(8.,16.6,7.6),1.);o=nail(o,vec3(c.x,s.yz),vec3(-8.,16.6,7.6),1.);
  o=lid(o,q-vec3(23.8,28.4,7.6),6.8,0.,STEEL);o=slots(o,vec3(q.y,q.x,q.z),vec3(39.4,20.,7.6),1e3,0.,vec2(.9,6.6));}
 return o;}
