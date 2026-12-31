// 95 84
// an olive hatch round the rank: a hooded lamp and ridges on top, a canvas roll on its straps down the left side, steel plates on the right, a steel foot with an X
vec3 map(vec3 p){
 vec2 q=p.xy-vec2(48,40);float hole=rect(q,vec2(36.6,30.),2.),out_=rect(q,vec2(43.6,36.6),5.);vec3 o=FAR;
 o=U(o,smax(dome(out_,p.z,3.4,1.6),-(hole-1.2),.4),PAINT,livery(p.x-72.,1.6)*step(p.y,20.));
 o=U(o,length(vec2(max(abs(hole-1.2)-.3,0.),(p.z-3.2)*.8))-1.2,STEEL);o=U(o,hollow(max(p.z+2.,hole-1.2)));
 // the top
 o=eye(o,p,vec3(29.,6.4,4.8),0.,vec2(6.4,1.8),2.);o=ribs(o,p,vec3(51.,6.4,4.),4.8,2.2,2.,.4);o=bolt(o,p,vec3(85.6,9.4,3.8),1.7);o=bolt(o,p,vec3(12.,7.8,3.8),1.5);
 // the canvas down the left side
 o=roll(o,p,vec3(6.4,66.,3.4),vec3(6.4,16.,3.4),4.7,.22);
 // the right side
 {float f=smax(rect(p.xy-vec2(89.4,40.),vec2(3.4,20.),1.4),-(hole-1.8),.3);o=U(o,plate(f,p.z-1.8,3.2,1.2),STEEL,.2);for(int i=0;i<3;i++)o=U(o,box(p-vec3(89.6,34.+float(i)*6.,4.9),vec3(1.7,1.5,.8),.5),BLACK);o=bolt(o,p,vec3(89.4,24.,4.6),1.4);o=bolt(o,p,vec3(89.4,56.,4.6),1.4);}
 // the foot
 {float y=six(p.xy,vec2(20.,71.6),vec2(76.,71.6),vec2(76.,77.),vec2(70.,81.6),vec2(26.,81.6),vec2(20.,77.));o=U(o,plate(y,p.z-2.,3.2,1.3),PAINT);o=xplate(o,p-vec3(48.,76.4,4.6),vec2(12.,4.2),1.);o=bolt(o,vec3(48.+abs(q.x),p.yz),vec3(67.6,76.4,4.8),1.7);}
 return o;}
