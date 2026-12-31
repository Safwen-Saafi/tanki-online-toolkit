// 72 72
// an eagle's face looks at you: the red glass between black brows and cheeks, the beak under it
vec3 map(vec3 p){vec3 o=FAR;vec2 m=vec2(abs(p.x-36.),p.y);
 float s=six(m,vec2(-9.,9.),vec2(24.,9.),vec2(28.,14.),vec2(28.,40.),vec2(14.,59.),vec2(-9.,59.)),h=six(m,vec2(-9.,14.),vec2(20.,14.),vec2(23.,17.),vec2(23.,38.),vec2(12.,53.),vec2(-9.,53.));
 o=U(o,smax(plate(s,p.z,3.4,1.4),-h,.4),STEEL,.35);o=U(o,plate(abs(h-.8)-.9,p.z-2.6,1.9,.5),STEEL,.0);o=U(o,plate(h-.2,p.z+.2,1.7,.8),TINT);
 // the feathers of the cheeks
 for(int i=0;i<3;i++){float t=float(i);float f=five(m,vec2(26.4-t*2.6,21.+t*9.),vec2(35.4-t*2.4,15.+t*9.4),vec2(34.6-t*4.,27.+t*9.4),vec2(24.6-t*5.,37.+t*9.),vec2(24.4-t*4.6,31.+t*8.));f=max(f,-(h-2.2));o=U(o,dome(f,p.z-1.8+t*.8,3.,1.4),t==1.?PAINT:CAST);}
 // the brows, down to the middle, a red eye under each
 float b=six(m,vec2(-9.,6.),vec2(6.,5.4),vec2(31.,.8),vec2(35.4,5.6),vec2(27.,15.4),vec2(-9.,17.4));float w=dome(b,p.z-3.4,4.4,2.2);w=groove(w,m.x-6.4-(p.y-10.)*.2,p.z-7.6,.34,1.);o=U(o,w,m.x<6.2?STEEL:CAST,.1);
 o=U(o,plate(quad(m,vec2(15.,11.4),vec2(27.,7.2),vec2(28.,9.),vec2(24.,12.2)),p.z-5.4,3.2,.5),LAMP,1.);
 // the beak
 float k=five(m,vec2(-9.,52.),vec2(11.,53.),vec2(8.,61.),vec2(1.,71.),vec2(-9.,71.));o=U(o,max(dome(k,p.z-2.,5.6,3.),p.z+m.x*.5-7.4),CAST,1.);
 return o;}
