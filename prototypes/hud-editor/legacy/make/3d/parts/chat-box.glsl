// 656 92
// an old tank from above, lying on its side: flat faces of moss with grooves and rivets, from the left the silver lid, the slits over the engine, a door, small holes; a drop box stands on it at the
// right; its silver track runs along the bottom
vec3 map(vec3 p){
 float W=size.x,M=W*.5;vec2 q=p.xy-vec2(M,46.5);float hole=rect(q,vec2(M-19.,25.5),2.4);vec3 o=FAR,m=vec3(M-abs(p.x-M),p.yz);
 // the body, its sides in flat faces
 {float d=cut(p.xy-vec2(M,45.6),vec2(M-6.,34.6),13.);o=U(o,smax(plate(d,p.z,4.2,3.4),-(hole-1.6),.4),PAINT);}
 o=U(o,length(vec2(max(abs(hole-1.7)-.5,0.),(p.z-4.)*.8))-1.2,STEEL,.05);o=U(o,hollow(max(p.z+2.4,hole-1.6)));
 // the track
 o=pads(o,p-vec3(0,0,1.),84.8,20.,W-20.,15.4,5.2);
 {float f=quad(m.xy,vec2(12.,75.4),vec2(M+9.,75.4),vec2(M+9.,79.6),vec2(16.,79.6));o=U(o,plate(f,p.z-1.6,3.4,1.4),PAINT);float x=clamp(floor((p.x-M)/34.+.5),-floor((M-34.)/34.),floor((M-34.)/34.))*34.+M;o=nail(o,p,vec3(x,77.4,5.),.85);}
 {vec2 e=m.xy-vec2(18.6,83.);float d=cut(e,vec2(12.,7.6),4.4);o=U(o,plate(d,m.z-2.4,4.2,2.),PAINT);o=nail(o,m,vec3(12.6,82.6,6.6),1.1);o=nail(o,m,vec3(24.6,82.6,6.6),1.1);o=seam(o,m,vec2(18.6,76.4),vec2(18.6,89.),6.6);}
 // the sides
 if(m.x<20.){o=door(o,m-vec3(12.2,43.,4.2),vec2(3.6,9.),STEEL);o=nail(o,m,vec3(12.2,26.,4.2),1.1);o=nail(o,m,vec3(12.2,61.,4.2),1.1);o=seam(o,m,vec2(7.4,30.),vec2(16.4,30.),4.);o=seam(o,m,vec2(7.4,57.),vec2(16.4,57.),4.);}
 // the roof at the left: a high plate with the lid, a lower one with slits, a door and holes
 if(p.y<24.){
  float g=six(p.xy,vec2(13.,12.),vec2(24.,2.),vec2(86.,2.),vec2(94.,8.),vec2(94.,17.8),vec2(13.,17.8));o=U(o,plate(g,p.z-2.8,4.4,2.6),PAINT);
  o=lid(o,p-vec3(52.,10.2,7.2),5.2,0.,STEEL);o=nail(o,p,vec3(27.6,9.8,7.2),1.25);o=nail(o,p,vec3(36.4,9.8,7.2),1.25);o=nail(o,p,vec3(66.4,6.6,7.2),1.);o=nail(o,p,vec3(66.4,13.8,7.2),1.);o=nail(o,p,vec3(84.,9.8,7.2),1.25);o=seam(o,p,vec2(74.6,3.4),vec2(74.6,17.),7.);
  float e=quad(p.xy,vec2(90.,6.6),vec2(M+44.,6.6),vec2(M+38.,17.4),vec2(90.,17.4));o=U(o,plate(e,p.z-2.,3.4,1.6),PAINT);
  o=slots(o,vec3(p.y,p.x,p.z),vec3(12.,118.,5.4),2.9,1.,vec2(.75,13.));o=nail(o,p,vec3(100.,12.,5.4),1.);o=nail(o,p,vec3(136.4,12.,5.4),1.);o=seam(o,p,vec2(144.,7.6),vec2(144.,16.6),5.3);
  o=door(o,p-vec3(164.,12.2,5.4),vec2(10.4,3.6),PAINT);o=seam(o,p,vec2(184.,7.6),vec2(184.,16.6),5.3);o=holes(o,p,vec3(202.,12.,5.4),2.7,4.,1.);
  if(p.x>216.){float x=clamp(floor((p.x-M)/26.+.5),-3.,1.)*26.+M;o=nail(o,p,vec3(max(x,226.),12.,5.4),1.);}
  // the roof at the right, with a slotted gun
  vec3 r=vec3(W-p.x,p.yz);float k=six(r.xy,vec2(13.,12.),vec2(24.,2.),vec2(66.,2.),vec2(76.,8.),vec2(76.,17.8),vec2(13.,17.8));o=U(o,plate(k,p.z-2.2,3.8,2.4),PAINT);o=rail(o,vec3(W-p.x,p.yz),11.6,2.6,72.,166.,2.9,8.);o=nail(o,r,vec3(24.,11.,6.),1.2);o=nail(o,r,vec3(66.4,11.,6.),1.2);
  o=crate(o,turned(p-vec3(W-45.,11.2,9.),-.52,.72),6.1,2.,0.);}
 return o;}
