// 150 150
// the ring a turret turns in, with its bolts; in the four corners, outside the enemies' marks, armour plates: two with a hooded lamp and a worn stripe, two with a steel hatch plate
vec3 map(vec3 p){
 vec3 c=p-vec3(75,75,0);float l=length(c.xy);if(l<60.)return vec3(max(60.-l,.5)+4.,GUARD,0.);vec2 k=abs(c.xy);vec3 o=FAR;vec2 u=vec2((k.x+k.y)*.7071,(k.y-k.x)*.7071);
 o=U(o,plate(abs(l-73.2)-1.8,c.z,2.,.7),CAST);o=U(o,bead(abs(l-71.8)-.7,.7,c.z-1.4),STEEL);{float a=atan(c.x,-c.y),s=6.28318/24.,b=(fract(a/s+.5)-.5)*s;o=U(o,egg(vec3(b*l,l-73.7,c.z-2.),vec3(1.,1.,.9)),STEEL);}
 float g=max(max(rect(k-vec2(48.),vec2(25.4),5.),(k.x+k.y-137.)*.7071),77.2-l);g=max(g,abs(u.y)-32.);o=U(o,dome(g,c.z,3.2,1.4),PAINT,livery(abs(u.y)-19.,1.6)*step(c.y,0.));vec3 v=vec3(u.y,-u.x,c.z);
 if(c.y<0.)o=eye(o,v,vec3(0.,-88.6,3.6),0.,vec2(6.,2.2),2.);else{o=xplate(o,v-vec3(0.,-87.6,3.4),vec2(12.,6.4),1.4);}
 o=bolt(o,vec3(u.x,abs(u.y),c.z),vec3(82.6,27.,3.2),1.6);
 return o;}
