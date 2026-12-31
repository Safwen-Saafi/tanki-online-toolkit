// 92 33
// a dark berry plate in a pink rim, a kitten's face on the left, a small bow on the right (17 on the left and 25 on the right stay as they are, the middle is stretched)
vec3 map(vec3 p){vec2 q=p.xy-vec2(46.5,16.8);float d=rect(q,vec2(44.6,13.),8.);vec3 o=vec3(puff(d+.6,p.z,1.6,1.4),PIT2,0.);o=U(o,bead(abs(d+1.1)-.6,1.15,p.z-1.),CANDY,0.);
 if(p.x<17.){vec3 k=kitty(FAR,p,vec3(9.9,17.4,3.),7.6,1.,1.);k.x=max(k.x,p.x-16.6);o=U(o,k.x,k.y,k.z);}
 if(p.x>70.)o=bow(o,p,vec3(83.2,16.8,3.),7.6,0.,SATIN,0.);
 return o;}
