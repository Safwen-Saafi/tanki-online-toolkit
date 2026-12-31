// 95 84
// carbon round the rank in a painted frame with stripes: a headlight on the upper corner, slits down the left side, a splitter with a brake light in the foot
vec3 map(vec3 p){
 vec2 q=p.xy-vec2(48,40);float hole=rect(q,vec2(36.6,30.),2.),out_=max(rect(q,vec2(43.2,36.2),2.),(abs(q.x)+abs(q.y)-73.6)*.7071);vec3 o=FAR;
 o=U(o,smax(plate(out_,p.z,3.,1.2),-(hole-1.2),.4),CARBON);o=U(o,bead(abs(out_+1.)-.9,.9,p.z-2.8),CAST);
 o=U(o,length(vec2(max(abs(hole-1.2)-.3,0.),(p.z-3.2)*.8))-1.2,STEEL);o=U(o,hollow(max(p.z+2.,hole-1.2)));
 // the painted corner over the top and down the left side
 {float f=six(p.xy,vec2(2.,14.),vec2(13.,1.6),vec2(66.,1.6),vec2(60.,10.),vec2(12.,10.),vec2(2.,30.));f=min(f,six(p.xy,vec2(2.,13.),vec2(11.,9.),vec2(11.,56.),vec2(7.,62.),vec2(2.,58.),vec2(1.6,30.)));f=smax(f,-(hole-1.6),.3);
  o=U(o,plate(f,p.z-2.,3.6,1.4),PAINT,p.y<11.?livery(p.x-54.+(p.y-6.)*.8,1.5):livery(p.y-52.,1.3));o=eye(o,p,vec3(30.,6.,5.6),0.,vec2(10.,1.8),2.);for(int i=0;i<4;i++)o=U(o,box(p-vec3(6.4,22.+float(i)*6.,5.2),vec3(2.7,1.5,.8),.5),BLACK);}
 // the right side: a painted fin, bolts
 {float f=five(q,vec2(38.6,-6.),vec2(45.,-12.),vec2(45.,30.),vec2(41.,34.),vec2(38.6,34.));o=U(o,plate(f,p.z-1.8,3.2,1.2),PAINT,livery(p.y-58.,1.3));for(int i=0;i<3;i++)o=U(o,box(p-vec3(89.8,38.+float(i)*5.4,4.8),vec3(1.9,1.4,.8),.5),i==0?LAMP:BLACK,1.);o=bolt(o,p,vec3(88.4,13.,3.6),1.6);}
 // the foot
 {float y=six(p.xy,vec2(16.,71.4),vec2(82.,71.4),vec2(78.,76.),vec2(64.,81.6),vec2(34.,81.6),vec2(20.,77.));o=U(o,plate(y,p.z-2.,3.4,1.4),PAINT,livery(abs(q.x)-21.+(p.y-76.)*.8,1.2));o=eye(o,p,vec3(48.,76.4,4.8),0.,vec2(9.,1.8),1.);}
 return o;}
