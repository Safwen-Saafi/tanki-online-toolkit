// 236 64
// the time stands in the nose of a race car: a painted hood with two stripes, an air scoop and two headlights over it, a rear wing over the score bars, side exhausts under
// them, a splitter with a brake light below
vec3 map(vec3 p){
 vec3 q=vec3(abs(p.x-118.),p.yz),o=FAR;vec2 a=q.xy;float hole=rect(vec2(a.x,a.y-28.75),vec2(38.5,14.25),2.);
 float h=rect(a-vec2(0.,29.4),vec2(45.6,18.4),3.);o=U(o,smax(plate(h,p.z,3.2,1.2),-(hole-1.4),.4),CARBON);
 o=U(o,length(vec2(max(abs(hole-1.4)-.3,0.),(p.z-3.3)*.8))-1.15,STEEL);o=U(o,hollow(max(p.z+2.,hole-1.4)));
 // a painted flank on each side of the time
 {float f=six(a,vec2(41.2,15.),vec2(45.8,15.),vec2(47.4,24.),vec2(47.4,34.),vec2(45.8,42.6),vec2(41.2,42.6));o=U(o,plate(f,p.z-1.8,3.2,1.2),PAINT,livery(a.y-28.8,2.2));o=bolt(o,q,vec3(44.8,18.4,4.8),1.4);o=bolt(o,q,vec3(44.8,39.2,4.8),1.4);}
 // the hood
 {float g=six(a,vec2(-9.,1.6),vec2(12.,1.6),vec2(30.,5.4),vec2(46.,12.6),vec2(43.,15.2),vec2(-9.,15.2));o=U(o,plate(g,p.z-2.8,3.6,1.6),PAINT,livery(a.x-17.+(a.y-8.)*.5,1.5));
  float s=quad(a,vec2(-9.,3.6),vec2(9.4,3.6),vec2(11.6,10.),vec2(-9.,10.));o=U(o,plate(s,p.z-5.4,2.4,1.1),PAINT);o=U(o,plate(quad(a,vec2(-9.,6.),vec2(8.4,6.),vec2(9.2,9.),vec2(-9.,9.)),p.z-7.,1.4,.4),BLACK);{float x=q.x-clamp(floor(q.x/3.+.5),0.,2.)*3.;o=U(o,max(abs(x)-.45,max(abs(q.y-7.5)-1.4,abs(p.z-8.)-.7)),STEEL);}
  o=eye(o,q,vec3(31.,10.6,5.8),-.36,vec2(6.8,1.7),2.);}
 // the rear wing over the score bars, on two struts, with an end plate
 {o=U(o,plate(quad(vec2(abs(a.x-73.)-15.,a.y),vec2(-1.6,7.),vec2(1.6,7.),vec2(2.8,14.),vec2(-2.8,14.)),q.z,1.8,.6),CAST);
  float w=five(a,vec2(44.,9.6),vec2(50.,5.),vec2(106.,3.6),vec2(108.,8.2),vec2(52.,10.6));o=U(o,plate(w,q.z-2.,2.6,1.1),PAINT,livery(a.x-88.+(a.y-7.)*.8,3.));o=U(o,plate(quad(a,vec2(52.,11.),vec2(105.,8.8),vec2(103.,11.),vec2(56.,13.)),q.z-.6,1.8,.7),CARBON);
  float z=five(a,vec2(105.4,1.),vec2(112.,1.),vec2(115.,4.6),vec2(113.4,13.8),vec2(106.6,13.8));o=U(o,plate(z,q.z-2.6,3.,1.2),PAINT,livery(a.y-10.4,.8));o=U(o,box(q-vec3(110.,5.6,5.8),vec3(2.,1.4,.8),.5),LAMP,1.);}
 // side exhausts under the score bars
 {vec3 A=vec3(46.,45.1,.6),B=vec3(84.,45.1,.6);o=exhaust(o,q,A,B,2.4);o=U(o,box(q-vec3(66.,44.8,1.),vec3(3.6,3.3,2.8),.8),CAST);vec3 C=vec3(22.,50.8,-.2),D=vec3(66.,50.8,-.2);o=exhaust(o,q,C,D,2.2);o=U(o,box(q-vec3(50.,50.8,.4),vec3(3.6,3.,2.6),.8),CAST);}
 // the splitter below
 {float n=six(a,vec2(-9.,46.4),vec2(35.,46.4),vec2(38.,48.6),vec2(27.,53.),vec2(12.,56.4),vec2(-9.,56.4));o=U(o,plate(n,p.z-1.6,3.4,1.4),PAINT,livery(a.x-21.+(a.y-50.)*.8,1.4));o=eye(o,p,vec3(118.,51.2,4.4),0.,vec2(10.4,1.8),1.);
  {float x=q.x-29.5;o=vent(o,q,vec3(29.4,49.8,4.8),2.6,1.3,1.);}}
 return o;}
