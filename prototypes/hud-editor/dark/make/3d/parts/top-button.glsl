// 92 33
// a green plate in a steel rim with cut corners; a black brow and cheek with a red eye on the left, slots and a small lamp on the right
vec3 map(vec3 p){vec2 q=p.xy-vec2(46.5,16.8);float d=cut(q,vec2(44.,13.2),6.);vec3 o=vec3(plate(d+1.4,p.z,1.8,.6),STEEL,.92);o=U(o,plate(abs(d+1.)-1.1,p.z-.8,2.2,.7),STEEL,.15);
 float a=quad(p.xy,vec2(80.,5.),vec2(95.,5.),vec2(95.,29.),vec2(75.6,29.));o=U(o,plate(max(a,d+1.8),p.z-.6,2.4,.9),PAINT);
 {float x=82.2+(16.8-p.y)*.2;o=U(o,box(vec3(p.x-x,p.y-16.8,p.z-2.6),vec3(.8,5.6,.9),.3),BLACK);}
 o=U(o,plate(cut(p.xy-vec2(86.4,16.8),vec2(1.1,5.),.6),p.z-2.6,1.6,.4),LAMP,1.);
 // half a face: a black brow and cheek with the red eye between them
 o=U(o,dome(six(p.xy,vec2(.6,14.),vec2(6.4,4.4),vec2(16.4,4.4),vec2(15.6,9.6),vec2(10.,13.4),vec2(2.6,16.6)),p.z-2.6,3.8,1.7),CAST);
 o=U(o,dome(five(p.xy,vec2(2.,19.6),vec2(9.,21.6),vec2(14.4,18.),vec2(12.4,28.8),vec2(6.,28.8)),p.z-1.8,3.6,1.6),CAST,1.);
 o=U(o,plate(quad(p.xy,vec2(1.8,16.),vec2(16.,9.),vec2(14.,19.),vec2(8.,21.6)),p.z-.8,1.4,.4),BLACK);o=eye(o,p,vec3(9.4,16.4,3.2),2.7);
 return o;}
