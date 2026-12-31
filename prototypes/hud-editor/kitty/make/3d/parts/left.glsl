// 44 44
// a pink cushion with a satin bow on top, pearls in its corners and lace below
vec3 map(vec3 p){
 vec2 q=p.xy-22.;vec3 o=FAR,s=vec3(abs(q.x),q.y,p.z);float hole=rect(q,vec2(13.7),2.6);
 if(q.y>10.)o=lace(o,vec3(p.x,p.yz),39.,1.,5.5,-1.,0.);
 float d=rect(q-vec2(0.,-.2),vec2(19.4,17.6),5.4);o=U(o,smax(puff(d,p.z,4.6,4.),-(hole-1.),.4),CANDY,0.);
 o=U(o,length(vec2(max(abs(hole-1.3)-.4,0.),(p.z-3.6)*.8))-1.0,GOLD);o=U(o,hollow(max(p.z+2.,hole-1.)));
 o=pearl(o,s,vec3(16.7,14.8,4.2),1.25);o=pearl(o,s,vec3(16.7,-14.8,4.2),1.25);
 return bow(o,s,vec3(0.,-16.4,5.2),9.2,0.,SATIN,0.);}
