// 44 44
// a door of an old turret: moss armour with cut corners and rivets, a silver frame, two hinges on top; under the whole row runs an old silver track
vec3 map(vec3 p){
 vec2 q=p.xy-22.;vec3 o=FAR,s=vec3(abs(q.x),q.y,p.z);float hole=rect(q,vec2(13.7),2.6);
 vec2 e=q-vec2(0.,-1.1);float d=cut(e,vec2(18.9,17.9),5.6);o=pads(o,vec3(p.xy,p.z+1.2),40.4,-9.,53.,5.5,2.6);
 o=U(o,smax(plate(d,p.z,3.4,2.),-(hole-1.),.4),PAINT);
 o=U(o,length(vec2(max(abs(hole-1.25)-.55,0.),(p.z-3.2)*.8))-.95,STEEL,.05);o=U(o,hollow(max(p.z+2.,hole-1.)));
 {vec3 h=vec3(s.x-7.6,q.y+16.4,p.z);o=U(o,plate(rect(h.xy,vec2(3.3,2.3),.5),p.z-2.6,1.4,.3),BLACK);o=U(o,box(h-vec3(0.,0.,4.4),vec3(2.7,1.6,1.4),.6),STEEL);o=U(o,box(h-vec3(0.,0.,5.7),vec3(.4,1.3,.4),.2),BLACK);}
 o=nail(o,s,vec3(16.1,9.6,3.5),1.05);o=nail(o,s,vec3(16.1,-12.4,3.5),1.05);o=seam(o,s,vec2(15.4,-1.2),vec2(18.4,-1.2),3.1);
 return o;}
