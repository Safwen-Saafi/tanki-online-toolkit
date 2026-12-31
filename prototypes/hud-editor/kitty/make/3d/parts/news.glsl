// 460 46
// dark glass between two rails of candy, a kitten at both ends (48 at each end stay as they are, the middle is stretched)
vec3 map(vec3 p){
 vec2 q=p.xy-vec2(230,23.);float d=rect(q,vec2(212.,16.),7.);vec3 o=FAR,m=vec3(230.-abs(p.x-230.),p.yz);
 o=U(o,length(vec2(max(abs(d+1.6)-.5,0.),p.z-.4))-1.5,CANDY,4.);o=U(o,hollow(max(p.z+2.,d+2.)));
 if(m.x<50.){bool r=p.x>230.;o=kitty(o,vec3(p.x-(r?438.:22.),p.yz),vec3(0.,22.6,2.),18.4,r?2.:1.,r?2.:1.);if(p.y>30.){o=bow(o,m,vec3(22.,39.4,10.),7.,0.,SATIN,0.);o=bell(o,m,vec3(22.,40.4,13.),3.);}}
 return o;}
