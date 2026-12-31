// 95 84
// moss armour in flat faces round the rank: slits and rivets on top, a silver ladder down the left side, a silver door and small holes on the right, the silver exhaust of an old engine below
vec3 map(vec3 p){
 vec2 q=p.xy-vec2(48,40);float hole=rect(q,vec2(36.6,30.),2.),out_=cut(q,vec2(44.6,37.),9.);vec3 o=FAR;
 o=U(o,smax(plate(out_,p.z,3.6,2.6),-(hole-1.2),.4),PAINT);
 o=U(o,length(vec2(max(abs(hole-1.3)-.4,0.),(p.z-3.4)*.8))-1.1,STEEL,.05);o=U(o,hollow(max(p.z+2.,hole-1.2)));
 // the top
 {float g=six(p.xy,vec2(20.,8.4),vec2(28.,1.6),vec2(68.,1.6),vec2(76.,8.4),vec2(74.,9.4),vec2(22.,9.4));g=max(g,-(hole-1.6));o=U(o,plate(g,p.z-2.,3.8,2.),PAINT);o=slots(o,p,vec3(48.,5.4,5.9),6.4,2.,vec2(2.3,.8));o=nail(o,p,vec3(28.4,6.,5.9),1.1);o=nail(o,p,vec3(67.6,6.,5.9),1.1);o=nail(o,p,vec3(13.4,9.6,3.7),1.2);o=nail(o,p,vec3(82.6,9.6,3.7),1.2);}
 // the ladder
 {vec3 l=vec3(abs(p.x-7.4)-2.9,p.yz);o=U(o,rod(l,vec3(0.,17.,5.2),vec3(0.,63.,5.2),.95,.95,.4).x,STEEL);float y=clamp(floor((p.y-40.)/6.4+.5),-3.,3.)*6.4+40.;o=U(o,rod(vec3(p.x,p.y-y,p.z),vec3(4.6,0.,5.2),vec3(10.2,0.,5.2),.85,.85,.2).x,STEEL,.1);o=U(o,box(vec3(p.x-7.4,abs(p.y-40.)-23.,p.z-4.),vec3(4.,1.2,1.6),.4),STEEL,.2);}
 // the right side
 o=door(o,p-vec3(88.2,31.,3.6),vec2(2.7,9.),STEEL);o=seam(o,p,vec2(85.8,46.),vec2(91.6,46.),3.5);o=holes(o,p,vec3(88.6,53.6,3.6),2.6,.5,1.);o=nail(o,p,vec3(88.2,63.,3.6),1.);
 // the foot: the exhaust between two blocks
 {vec3 f=vec3(abs(p.x-48.),p.yz);float y=five(f.xy,vec2(17.,70.6),vec2(33.,70.6),vec2(33.,76.6),vec2(27.6,82.),vec2(17.,82.));o=U(o,plate(rect(f.xy-vec2(0.,76.2),vec2(20.,5.2),1.),p.z-.6,2.,.5),BLACK);o=U(o,plate(y,p.z-2.,4.,1.8),PAINT);o=nail(o,f,vec3(26.,75.,6.),1.3);
  o=U(o,rod(p,vec3(32.,76.4,3.6),vec3(64.,76.4,3.6),4.2,4.2,.8).x,STEEL,.05);for(int i=0;i<3;i++){float x=37.+float(i)*9.;o=U(o,rod(p,vec3(x,76.4,3.6),vec3(x+1.8,76.4,3.6),4.6,4.6,.4).x,STEEL,.35);}
  o=U(o,bar(p,vec3(60.,79.4,7.2),vec3(60.,73.4,7.6),1.35,1.35),GOLD);o=U(o,bar(p,vec3(60.,73.4,7.6),vec3(68.,73.4,7.),1.35,1.35),GOLD);}
 return o;}
