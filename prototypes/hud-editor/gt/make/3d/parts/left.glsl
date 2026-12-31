// 44 44
// a hatch of carbon in dark alloy, a painted fin on top, two bolts; a chrome pipe goes on under the whole row
vec3 map(vec3 p){
 vec2 q=p.xy-22.;vec3 o=FAR,s=vec3(abs(q.x),q.y,p.z);float hole=rect(q,vec2(13.7),2.6);
 vec2 e=q-vec2(0.,-.9);float d=max(rect(e,vec2(18.8,17.8),2.),(s.x+abs(e.y)-31.6)*.7071);o=U(o,smax(plate(d,p.z,2.8,1.2),-(hole-1.),.4),CARBON);o=U(o,bead(abs(d+.8)-.8,.8,p.z-2.6),CAST);
 o=U(o,length(vec2(max(abs(hole-1.1)-.2,0.),(p.z-3.)*.8))-1.15,STEEL);o=U(o,hollow(max(p.z+2.,hole-1.)));
 {float f=quad(s.xy,vec2(-5.,-20.),vec2(9.,-20.),vec2(13.6,-15.2),vec2(-5.,-15.2));o=U(o,plate(f,p.z-2.6,2.8,1.1),PAINT,livery(q.x-5.+(q.y+17.)*.8,1.1));}
 {float f=quad(s.xy,vec2(15.6,-6.),vec2(20.4,-9.),vec2(20.4,7.),vec2(15.6,4.));o=U(o,plate(f,p.z-2.,2.8,1.),PAINT);}
 o=bolt(o,s,vec3(16.4,12.6,3.6),1.5);
 vec3 A=vec3(-1.,40.6,.4);o=U(o,length(vec2(p.y-40.6,p.z-.4))-2.4,CHROME);o=U(o,box(vec3(q.x,p.y-40.6,p.z-.9),vec3(5.,3.1,2.7),.8),CAST);o=U(o,box(vec3(q.x,abs(p.y-40.6)-1.1,p.z-3.6),vec3(3.4,.35,.4),.2),BLACK);
 return o;}
