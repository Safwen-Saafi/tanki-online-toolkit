// 88 88
// the tail of a race car: four chrome exhausts under a painted wing with two brake lights. Full, fire stands in the exhausts and the lights burn
vec3 spill(vec3 p,vec3 n){vec2 c=vec2(abs(p.x-44.)-10.4,p.y-51.);if(length(p.xy-44.)>33.)return vec3(0);vec3 d=vec3(-c,4.-p.z);return vec3(1.,.42,.07)*.9*sat(dot(n,normalize(d))*.8+.3)*exp(-length(d)/7.);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 o=surround(FAR,c);if(l>33.)return o;vec3 s=vec3(abs(c.x),c.yz);
 o=U(o,max(l-32.,abs(c.z+5.)-1.),CARBON);
 for(int i=0;i<2;i++){vec3 g=s-(i==0?vec3(9.6,9.4,1.):vec3(8.2,-6.6,0.));float R=i==0?9.:6.6,r=length(g.xy);o=U(o,length(vec2(r-R,(g.z-3.)*.6))-1.3,CHROME,0.);o=U(o,smax(max(r-R,-(r-R+1.4)),abs(g.z)-3.,.2),CHROME,1.);o=U(o,max(r-R+.8,abs(g.z+3.)-.8),PLASMA,.02+.80*r/R);}
 o=U(o,smax(plate(six(s.xy,vec2(-9.,-31.),vec2(20.,-31.),vec2(31.,-17.),vec2(27.,-12.6),vec2(16.,-15.4),vec2(-9.,-15.4)),c.z-3.,3.6,1.5),l-31.8,.3),PAINT,livery(s.x-6.,1.3));
 o=eye(o,s,vec3(20.6,-18.8,6.6),.42,vec2(6.6,1.8),5.);
 o=U(o,smax(plate(six(s.xy,vec2(-9.,20.6),vec2(18.,20.6),vec2(24.4,11.),vec2(31.,6.),vec2(24.,30.),vec2(-9.,33.)),c.z-2.,3.4,1.4),l-31.8,.3),PAINT);for(int i=0;i<3;i++)o=U(o,box(s-vec3(float(i)*5.,25.,5.4),vec3(1.2,2.6,.9),.5),BLACK);
 return o;}
