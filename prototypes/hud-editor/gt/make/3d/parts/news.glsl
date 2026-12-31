// 460 46
// dark glass between two alloy rails, at both ends a painted wing with a stripe, a light and a wheel (48 at each end stay as they are, the middle is stretched)
vec3 map(vec3 p){
 vec2 q=p.xy-vec2(230,23.);float d=rect(q,vec2(214.,16.),2.);vec3 o=FAR,m=vec3(230.-abs(p.x-230.),p.yz);
 o=U(o,length(vec2(max(abs(d+1.6)-.3,0.),p.z-.4))-1.4,STEEL);o=U(o,hollow(max(p.z+2.,d+2.)));
 if(m.x<60.){vec2 a=vec2(m.x,abs(m.y-23.));float g=six(a,vec2(4.,-9.),vec2(4.,12.),vec2(11.,20.),vec2(40.,20.),vec2(26.,9.),vec2(24.,-9.));o=U(o,plate(g,m.z-1.,3.6,1.5),PAINT,livery(m.x-27.6+(a.y-14.)*-.9,1.1));
  o=tyre(o,m-vec3(14.6,23.,4.),12.4,.1,0.);o=U(o,box(vec3(m.x-27.,a.y-17.2,m.z-4.4),vec3(3.6,1.,.8),.5),LAMP,1.);}
 return o;}
