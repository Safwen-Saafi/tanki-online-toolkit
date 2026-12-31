// 136 36
// the lid of a drop box: plain boards with nails and silver corners
vec3 map(vec3 p){vec2 q=p.xy-vec2(68,18.25);float hole=rect(q,vec2(59,10.75),2.);vec3 o=FAR,s=vec3(abs(q),p.z);float keep=-(hole-1.);
 o=board(o,max(rect(vec2(q.x,s.y-13.4),vec2(66.4,3.6),.5),keep),p.z,3.3,2.,q.y*1.4);o=board(o,max(rect(vec2(s.x-62.,q.y),vec2(4.2,10.2),.4),keep),p.z,2.7,2.,q.x*1.4+5.);
 o=U(o,length(vec2(max(abs(hole-1.)-.2,0.),(p.z-3.)*.8))-.95,CAST);o=U(o,hollow(max(p.z+2.,hole-1.)));
 {float f=max(max(rect(s.xy-vec2(61.6,12.2),vec2(5.4,5.4),1.2),69.-s.x-s.y),-(hole-1.7));o=U(o,plate(f,p.z-1.8,2.8,.8),STEEL,.05);o=nail(o,s,vec3(63.6,14.2,4.6),1.2,STEEL);}
 float x=clamp(floor(q.x/21.+.5),-2.,2.)*21.;return nail(o,vec3(q.x-x,s.y,p.z),vec3(0.,14.6,3.4),.85,STEEL);}
