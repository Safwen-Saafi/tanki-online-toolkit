// 44 44
// a steel hatch with a leather strap and its buckle on top, olive ears at the sides, bolts; a tow rope goes on under the whole row
vec3 map(vec3 p){
 vec2 q=p.xy-22.;vec3 o=FAR,s=vec3(abs(q.x),q.y,p.z);float hole=rect(q,vec2(13.7),2.6);
 vec2 e=q-vec2(0.,-.9);float d=rect(e,vec2(18.8,17.8),4.);o=U(o,smax(plate(d,p.z,2.9,1.3),-(hole-1.),.4),STEEL,.35);
 o=U(o,length(vec2(max(abs(hole-1.1)-.2,0.),(p.z-3.)*.8))-1.15,CAST);o=U(o,hollow(max(p.z+2.,hole-1.)));
 {float f=quad(s.xy,vec2(15.8,-8.),vec2(20.4,-8.),vec2(20.4,8.),vec2(15.8,8.));o=U(o,plate(f,p.z-1.8,2.8,1.),PAINT);}
 {o=U(o,box(vec3(q.x,q.y+17.4,p.z-3.),vec3(12.4,1.9,1.1),.7),LEATHER);float b=rect(q-vec2(3.,-17.4),vec2(3.2,2.7),.6);o=U(o,max(max(b,-(b+.95)),abs(p.z-4.)-.9),STEEL);o=U(o,box(vec3(q.x-3.4,q.y+17.4,p.z-4.5),vec3(2.6,.35,.4),.2),STEEL);}
 o=bolt(o,s,vec3(16.2,13.,3.4),1.5);o=bolt(o,s,vec3(16.2,-14.2,3.4),1.3);
 {vec3 u=vec3(p.x,p.y-40.6,p.z-.4);float l=length(u.yz);o=U(o,(l-2.1-.4*sin(p.x*1.7136+atan(u.y,u.z)*2.))*.8,CAST);o=U(o,box(vec3(q.x,p.y-40.6,p.z-.9),vec3(4.,3.,2.7),.8),STEEL,.2);o=bolt(o,vec3(q.x,p.y-40.6,p.z),vec3(0,0,3.4),1.4);}
 return o;}
