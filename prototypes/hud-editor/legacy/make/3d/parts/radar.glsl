// 150 150
// the ring of an old flag stand; in the four corners, outside the enemies' marks, its plates: moss with rivets, a silver block in the middle, two with a green lamp, two with a silver lid
vec3 map(vec3 p){
 vec3 c=p-vec3(75,75,0);float l=length(c.xy);if(l<60.)return vec3(max(60.-l,.5)+4.,GUARD,0.);vec2 k=abs(c.xy);vec3 o=FAR;vec2 u=vec2((k.x+k.y)*.7071,(k.y-k.x)*.7071);
 o=U(o,plate(abs(l-73.2)-1.8,c.z,2.,.7),CAST);o=U(o,bead(abs(l-71.8)-.7,.7,c.z-1.4),STEEL,.05);
 {float a=atan(c.x,-c.y),s=6.28318/24.,b=(fract(a/s+.5)-.5)*s;o=U(o,egg(vec3(b*l,l-73.8,c.z-2.),vec3(1.,1.,.9)),STEEL);}
 float g=max(max(max(k.x,k.y)-73.6,(k.x+k.y-131.)*.7071),77.2-l);g=max(g,abs(u.y)-25.-(u.x-78.)*.35);o=U(o,plate(g,c.z,3.4,1.5),PAINT);vec3 v=vec3(u.y,u.x,c.z),s=vec3(abs(u.y),u.x,c.z);
 {float d=max(max(s.x-13.4+(u.x-78.)*.30,u.x-91.6),78.4-l);o=U(o,plate(d-.6,c.z-2.,2.4,.4),BLACK);o=U(o,plate(d,c.z-2.6,3.2,2.),STEEL,.02);}
 if(c.y<0.)o=eye(o,v,vec3(0.,85.4,5.6),vec2(5.2,2.),4.);else o=lid(o,v-vec3(.8,85.6,5.6),3.9,0.,STEEL);
 o=nail(o,s,vec3(18.4,81.4,3.5),1.4);
 return o;}
