// 460 46
// dark glass between two steel rails, at both ends an olive plate with a hatch, a worn stripe and bolts (48 at each end stay as they are, the middle is stretched)
vec3 map(vec3 p){
 vec2 q=p.xy-vec2(230,23.);float d=rect(q,vec2(214.,16.),2.);vec3 o=FAR,m=vec3(230.-abs(p.x-230.),p.yz);
 o=U(o,length(vec2(max(abs(d+1.6)-.3,0.),p.z-.4))-1.4,STEEL);o=U(o,hollow(max(p.z+2.,d+2.)));
 if(m.x<60.){vec2 a=vec2(m.x,abs(m.y-23.));float g=six(a,vec2(3.,-9.),vec2(3.,15.),vec2(8.,20.),vec2(38.,20.),vec2(29.,13.),vec2(29.,-9.));o=U(o,dome(g,m.z-1.,3.8,1.6),PAINT,livery(m.x-31.6,1.5));
  o=hatch(o,m-vec3(15.4,23.,4.2),12.2,.785);o=bolt(o,vec3(a,m.z),vec3(26.,16.6,4.6),1.4);}
 return o;}
