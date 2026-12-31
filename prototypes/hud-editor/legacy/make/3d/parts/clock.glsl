// 236 64
// the time stands in the front of an old turret: a roof in flat faces with two rows of slits and the round silver lid, the slotted gun of the old Railgun over each score bar, silver doors at the
// sides, a silver bumper below between two moss wedges
vec3 map(vec3 p){
 vec3 q=vec3(abs(p.x-118.),p.yz),o=FAR;vec2 a=q.xy;float hole=rect(vec2(a.x,a.y-28.75),vec2(38.5,14.25),2.);
 float h=cut(a-vec2(0.,29.2),vec2(47.2,18.6),6.);o=U(o,smax(plate(h,p.z,3.4,1.8),-(hole-1.4),.4),PAINT);
 o=U(o,length(vec2(max(abs(hole-1.5)-.4,0.),(p.z-3.4)*.8))-1.05,STEEL,.05);o=U(o,hollow(max(p.z+2.,hole-1.4)));
 // the guns over the score bars, their block
 o=rail(o,q,8.2,.6,40.,109.,3.1,7.6);o=U(o,plate(cut(a-vec2(109.6,8.2),vec2(3.8,4.),1.2),q.z-.4,3.8,.9),STEEL);o=U(o,box(q-vec3(110.4,8.2,4.2),vec3(1.5,1.7,.5),.3),BLACK);
 o=U(o,plate(cut(a-vec2(50.6,8.6),vec2(5.4,5.2),2.),q.z-1.2,4.,1.4),PAINT);o=nail(o,q,vec3(51.4,8.4,5.3),1.3,STEEL);
 // a silver door on each side of the time
 o=door(o,q-vec3(43.7,29.6,3.6),vec2(2.7,6.6),STEEL);o=nail(o,q,vec3(43.7,17.8,3.6),1.);o=nail(o,q,vec3(43.7,41.4,3.6),1.);
 // the roof: three flat faces
 {float g=six(a,vec2(-9.,1.6),vec2(22.,1.6),vec2(38.,4.8),vec2(47.,11.8),vec2(43.,15.),vec2(-9.,15.));o=U(o,dome(g,p.z-2.6,4.6,3.4),PAINT);
  float t=six(a,vec2(-9.,1.),vec2(13.,1.),vec2(16.6,4.),vec2(16.6,11.6),vec2(13.6,14.2),vec2(-9.,14.2));o=U(o,plate(t-.6,p.z-5.,2.4,.4),BLACK);o=U(o,plate(t,p.z-5.4,3.2,1.6),PAINT,0.);
  o=slots(o,q,vec3(26.4,6.4,7.3),6.6,1.,vec2(2.4,.75));o=slots(o,q,vec3(26.4,10.4,7.3),6.6,1.,vec2(2.4,.75));o=nail(o,q,vec3(39.6,10.4,6.9),1.2);
  o=lid(o,p-vec3(120.4,8.6,8.4),4.6,0.,STEEL);o=nail(o,vec3(p.x-118.,p.yz),vec3(-12.4,8.,8.7),1.1);o=nail(o,vec3(p.x-118.,p.yz),vec3(12.4,8.,8.7),1.1);}
 // below: wedges, the bumper with its scratches
 {float w=five(a,vec2(36.,45.),vec2(69.,45.),vec2(66.,49.),vec2(54.,53.4),vec2(36.,53.4));o=U(o,plate(w,q.z-.2,3.2,1.6),PAINT);o=nail(o,q,vec3(54.,48.8,3.5),1.2);o=nail(o,q,vec3(62.4,47.4,3.5),.8);}
 {float b=quad(a,vec2(-9.,45.6),vec2(37.,45.6),vec2(32.,56.4),vec2(-9.,56.4));o=U(o,plate(b-.7,p.z-1.4,2.,.4),BLACK);o=U(o,plate(b,p.z-2.,2.8,1.4),STEEL);o=nail(o,q,vec3(30.,48.8,4.9),1.1,STEEL);o=nail(o,q,vec3(27.4,53.6,4.9),1.1,STEEL);o=slots(o,q,vec3(0.,51.4,4.85),7.4,2.,vec2(2.5,.8));}
 return o;}
