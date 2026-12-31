// 150 150
// an alloy ring with the blocks of a tyre; in the four corners, outside the enemies' marks, painted wings with a stripe: two with a headlight, two with a brake light
vec3 map(vec3 p){
 vec3 c=p-vec3(75,75,0);float l=length(c.xy);if(l<60.)return vec3(max(60.-l,.5)+4.,GUARD,0.);vec2 k=abs(c.xy);vec3 o=FAR;vec2 u=vec2((k.x+k.y)*.7071,(k.y-k.x)*.7071);
 float a=atan(c.x,-c.y),s=6.28318/72.,e=abs(mod(a+s*.5+(l-73.)*.02,s)-s*.5)*l;o=U(o,dome(smax(abs(l-73.3)-1.7,-max(e-.42,73.2-l),.2),c.z,1.9,.8),RUBBER);o=U(o,bead(abs(l-71.9)-.7,.7,c.z-1.2),STEEL);
 float g=max(max(rect(k-vec2(48.),vec2(25.4),2.),(k.x+k.y-134.)*.7071),77.2-l);g=max(g,abs(u.y)-32.);o=U(o,plate(g,c.z,3.,1.2),PAINT,livery(abs(u.y)-19.,1.5));
 o=eye(o,vec3(u.y,-u.x,c.z),vec3(0.,-88.4,3.4),0.,vec2(9.,2.1),c.y<0.?2.:1.);o=bolt(o,vec3(u.x,abs(u.y),c.z),vec3(82.6,27.,3.),1.5);
 return o;}
