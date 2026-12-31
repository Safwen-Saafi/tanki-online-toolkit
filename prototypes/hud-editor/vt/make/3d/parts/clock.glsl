// 236 64
// the time stands in the front of a turret: an olive roof with a hatch and two hooded lamps over it, a gun with its muzzle brake over each score bar, steel plates at the sides,
// a rolled canvas on straps below and a tow rope on each side of it
vec3 map(vec3 p){
 vec3 q=vec3(abs(p.x-118.),p.yz),o=FAR;vec2 a=q.xy;float hole=rect(vec2(a.x,a.y-28.75),vec2(38.5,14.25),2.);
 float h=rect(a-vec2(0.,29.4),vec2(45.6,18.4),3.);o=U(o,smax(plate(h,p.z,3.2,1.2),-(hole-1.4),.4),PAINT,2.);
 o=U(o,length(vec2(max(abs(hole-1.4)-.3,0.),(p.z-3.3)*.8))-1.15,STEEL);o=U(o,hollow(max(p.z+2.,hole-1.4)));
 // a steel plate on each side of the time
 {float f=six(a,vec2(41.2,15.),vec2(45.8,15.),vec2(47.4,20.),vec2(47.4,38.),vec2(45.8,42.6),vec2(41.2,42.6));o=U(o,plate(f,p.z-1.8,3.2,1.2),STEEL,.25);o=U(o,plate(rect(a-vec2(44.2,28.8),vec2(2.1,6.),.8),p.z-4.4,1.4,.6),PAINT);o=bolt(o,q,vec3(44.4,18.6,4.8),1.4);o=bolt(o,q,vec3(44.4,39.,4.8),1.4);}
 // the guns over the score bars
 o=gun(o,q,vec3(38.,7.4,1.6),vec3(113.,7.4,1.6),2.5);
 // the roof
 {float g=six(a,vec2(-9.,2.2),vec2(17.,2.2),vec2(36.,4.8),vec2(46.6,11.6),vec2(44.,15.2),vec2(-9.,15.2));o=U(o,dome(g,p.z-2.8,3.8,1.8),PAINT,livery(a.x-20.4,1.3));
  o=U(o,plate(quad(a,vec2(-9.,1.),vec2(11.,1.),vec2(13.6,12.6),vec2(-9.,12.6)),p.z-5.4,2.6,1.1),STEEL,.2);
  o=hatch(o,p-vec3(118.,7.4,7.4),6.,.785);
  o=eye(o,q,vec3(31.4,10.2,6.4),-.20,vec2(5.,1.8),2.);o=bolt(o,q,vec3(41.6,11.6,6.),1.3);}
 // the canvas below, a tow rope beside it
 o=rope(o,q,vec3(42.,46.,.6),vec3(58.,55.,.4),vec3(80.,46.2,.4),1.5);o=U(o,plate(rect(a-vec2(80.6,45.6),vec2(2.4,2.8),1.),q.z-.4,2.6,.8),STEEL);
 o=U(o,plate(rect(a-vec2(0.,47.2),vec2(38.,1.8),.8),p.z-1.,2.4,.8),STEEL,.2);
 o=roll(o,p,vec3(85.,51.6,3.4),vec3(151.,51.6,3.4),4.7,.24);
 return o;}
