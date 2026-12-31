// 460 46
// dark glass between two brass rails, at both ends a copper drum with a cog wheel and a palmette (48 at each end stay as they are, the middle is stretched)
vec3 map(vec3 p){
 vec2 q=p.xy-vec2(230,23.);float d=rect(q,vec2(214.,16.),4.);vec3 o=FAR,m=vec3(230.-abs(p.x-230.),p.yz);
 o=U(o,length(vec2(max(abs(d+1.6)-.3,0.),p.z-.4))-1.5,GOLD);o=U(o,hollow(max(p.z+2.,d+2.)));
 if(m.x<58.){float g=rect(m.xy-vec2(14.6,23.),vec2(11.4,20.4),5.);o=U(o,plate(g,m.z-1.,3.4,1.6),PAINT);o=U(o,bead(abs(g+1.)-1.05,1.05,m.z-4.),GOLD);
  o=fan(o,m-vec3(0,0,3.6),vec2(25.2,23.),1.5708,10.8,GOLD);
  o=wheel(o,m-vec3(14.6,23.,5.),12.6,17.,2.4,6.,.1,STEEL,.05,1.);o=rivet(o,vec3(m.x,abs(m.y-23.),m.z),vec3(21.6,16.4,4.8),1.,GOLD);o=rivet(o,vec3(m.x,abs(m.y-23.),m.z),vec3(7.6,16.4,4.8),1.,GOLD);}
 return o;}
