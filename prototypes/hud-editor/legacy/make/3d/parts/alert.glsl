// 72 72
// an old turret round the red glass: eight flat faces of moss with rivets, a silver ring, a silver block above, two slits on both sides
vec3 map(vec3 p){vec3 o=FAR,c=p-vec3(36.,36.6,0.);float l=length(c.xy);vec3 s=vec3(abs(c.xy),p.z);
 float d=max(max(s.x,s.y),(s.x+s.y)*.7071)-32.6;o=U(o,plate(max(d,21.6-l),p.z,4.6,4.4),PAINT);
 o=U(o,length(vec2(max(abs(l-21.6)-.7,0.),(p.z-4.4)*.85))-1.5,STEEL);{float t=1.-sat((21.-l)/9.);o=U(o,max(l-21.,(p.z-1.6-2.2*sqrt(max(1.-t*t,0.)))*.8),TINT);}
 {vec2 k=s.x>s.y?s.xy:s.yx;vec2 u=vec2((s.x+s.y)*.7071,(s.y-s.x)*.7071);o=seam(o,vec3(k,p.z),vec2(26.,11.6),vec2(30.4,13.2),4.5);o=nail(o,vec3(abs(u.y),u.x,p.z),vec3(4.2,27.,4.7),1.5);}
 {float f=quad(vec2(s.x,c.y),vec2(-6.,-33.6),vec2(7.6,-33.6),vec2(11.,-22.4),vec2(-6.,-22.4));o=U(o,plate(f-.6,p.z-3.4,2.2,.4),BLACK);o=U(o,plate(f,p.z-4.,3.2,1.8),STEEL);o=slots(o,c,vec3(0.,-28.,7.3),5.,1.,vec2(1.,2.9));}
 o=slots(o,vec3(c.y,s.x,p.z),vec3(0.,27.4,4.7),5.,1.,vec2(1.,2.4));o=nail(o,vec3(s.x,c.yz),vec3(5.6,27.4,4.7),1.5);return o;}
