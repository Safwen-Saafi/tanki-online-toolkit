// 88 88
// a race car that comes at you: a wing, a dark windscreen, a painted nose with two stripes, slanted headlights, a wide mouth and fat tyres. Full, its headlights burn
vec3 spill(vec3 p,vec3 n){vec3 s=vec3(abs(p.x-44.),p.y-44.,p.z),m=vec3(p.x>44.?n.x:-n.x,n.yz);if(length(s.xy)>33.)return vec3(0);vec3 d=vec3(17.,3.,17.)-s;return vec3(.42,.85,1.)*1.1*sat(dot(m,normalize(d))*.8+.25)*exp(-length(d)/5.);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 o=surround(FAR,c);if(l>33.)return o;vec3 s=vec3(abs(c.x),c.yz);
 o=U(o,max(c.z+9.,l-32.),PLASMA,10.+smoothstep(10.,31.,l));vec3 g=FAR;
 // the wing and its struts
 g=U(g,plate(quad(s.xy,vec2(-9.,-25.),vec2(22.,-25.),vec2(21.,-21.4),vec2(-9.,-21.)),c.z+2.,2.4,1.),PAINT);g=U(g,plate(rect(s.xy-vec2(22.,-21.6),vec2(1.7,5.),1.),c.z+1.6,3.,.9),PAINT,3.);g=U(g,plate(rect(s.xy-vec2(9.,-18.),vec2(1.2,4.),.4),c.z+3.,1.6,.5),CAST);
 // the tyres
 {vec3 t=s-vec3(24.,14.,-1.);float y=mod(t.y+t.x*.5,3.4)-1.7;g=U(g,smax(box(t,vec3(5.4,10.4,5.),3.),-max(abs(y)-.45,3.6-t.z),.2),RUBBER);}
 // the roof and the windscreen
 g=U(g,plate(six(s.xy,vec2(-9.,-16.4),vec2(9.,-16.4),vec2(13.,-12.),vec2(18.4,-2.),vec2(18.,2.),vec2(-9.,2.)),c.z-0.,4.6,2.4),PAINT);g=U(g,plate(quad(s.xy,vec2(-9.,-13.4),vec2(8.6,-13.4),vec2(14.,-3.6),vec2(-9.,-3.6)),c.z-2.,3.6,1.2),BLACK);
 // the nose
 {float f=six(s.xy,vec2(-9.,-3.4),vec2(15.,-3.4),vec2(27.,1.6),vec2(28.4,8.),vec2(23.,17.),vec2(-9.,17.));g=U(g,dome(f,c.z-3.,6.,3.4),PAINT,livery(s.x-4.4,1.4));}
 g=eye(g,s,vec3(17.6,3.4,9.),-.34,vec2(6.4,2.3),2.);
 // the mouth and the splitter
 g=U(g,plate(quad(s.xy,vec2(-9.,9.4),vec2(15.,9.4),vec2(12.6,16.),vec2(-9.,16.)),c.z-6.4,3.,.8),BLACK);{float y=abs(c.y-12.7)-1.5;g=U(g,max(max(abs(y)-.45,s.x-13.),abs(c.z-9.6)-.6),STEEL);}g=U(g,plate(hexa(c.xy-vec2(0.,12.6),3.4),c.z-9.,1.8,.8),PAINT);
 g=U(g,plate(quad(s.xy,vec2(-9.,18.2),vec2(24.6,18.2),vec2(21.,23.),vec2(-9.,24.4)),c.z-5.,3.4,1.4),PAINT,3.);g=U(g,plate(quad(s.xy,vec2(-9.,24.),vec2(19.6,23.),vec2(16.,26.4),vec2(-9.,27.4)),c.z-3.,2.4,.8),CARBON);
 g.x=smax(g.x,l-31.9,.2);return U(o,g);}
