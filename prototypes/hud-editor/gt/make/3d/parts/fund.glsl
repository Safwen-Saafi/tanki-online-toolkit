// 136 36
// carbon in an alloy rim, a painted plate with a stripe on the left, a painted corner on the right
vec3 map(vec3 p){vec2 q=p.xy-vec2(68,18.25);float hole=rect(q,vec2(59,10.75),2.),out_=rect(q,vec2(65.,15.8),4.);vec3 o=FAR;
 o=U(o,smax(plate(out_,p.z,2.8,1.2),-(hole-1.),.4),CARBON);o=U(o,bead(abs(out_+.8)-.85,.85,p.z-2.5),STEEL);o=U(o,length(vec2(max(abs(hole-1.)-.2,0.),(p.z-2.8)*.8))-1.05,CAST);o=U(o,hollow(max(p.z+2.,hole-1.)));
 {float f=six(p.xy,vec2(2.,8.),vec2(9.,1.6),vec2(52.,1.6),vec2(47.,8.4),vec2(9.6,8.4),vec2(2.,20.));f=min(f,five(p.xy,vec2(2.,8.),vec2(10.,8.),vec2(10.,27.),vec2(6.,31.),vec2(2.,27.)));f=smax(f,-(hole-1.4),.3);o=U(o,plate(f,p.z-2.,3.,1.2),PAINT,livery(p.x-40.+(p.y-5.)*.8,1.2));}
 {float f=max(max(rect(q,vec2(66.,16.6),3.),44.-q.x-q.y),6.-q.y);f=smax(f,-(hole-1.4),.3);o=U(o,plate(f,p.z-2.,3.,1.2),PAINT);o=U(o,box(p-vec3(112.,32.,4.8),vec3(7.,.9,.7),.4),LAMP,1.);}
 return o;}
