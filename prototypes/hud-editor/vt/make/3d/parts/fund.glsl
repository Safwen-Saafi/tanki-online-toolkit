// 136 36
// an ammunition box: olive with steel corners, a latch on the right
vec3 map(vec3 p){vec2 q=p.xy-vec2(68,18.25);float hole=rect(q,vec2(59,10.75),2.),out_=rect(q,vec2(65.4,16.2),3.);vec3 o=FAR,s=vec3(abs(q),p.z);
 o=U(o,smax(plate(out_,p.z,3.2,1.4),-(hole-1.),.4),PAINT,livery(p.x-34.,1.8)+livery(p.x-40.,.9));o=U(o,length(vec2(max(abs(hole-1.)-.2,0.),(p.z-3.)*.8))-1.05,STEEL);o=U(o,hollow(max(p.z+2.,hole-1.)));
 {float f=max(max(out_-.6,70.-s.x-s.y),-(hole-1.6));o=U(o,plate(f,p.z-1.8,3.,1.),STEEL,.2);}
 o=U(o,plate(rect(p.xy-vec2(104.,32.),vec2(7.,2.6),.8),p.z-3.,2.4,.8),STEEL);o=U(o,box(p-vec3(104.,32.4,5.2),vec3(4.,.6,.8),.3),BLACK);
 return o;}
