// 150 150
// a brass porthole; in the four corners, outside the enemies' marks, olive leather with a cog wheel or the hand wheel of a valve
vec3 map(vec3 p){
 vec3 c=p-vec3(75,75,0);float l=length(c.xy);if(l<60.)return vec3(max(60.-l,.5)+4.,GUARD,0.);vec2 k=abs(c.xy);vec3 o=FAR;vec2 u=vec2((k.x+k.y)*.7071,(k.y-k.x)*.7071);
 float a=atan(c.x,-c.y),s=6.28318/24.,e=abs(mod(a+s*.5,s)-s*.5)*l;float r=length(vec2(max(abs(l-72.6)-.7,0.),c.z*.85))-1.35;o=U(o,r,GOLD);o=U(o,smax(length(vec2(max(abs(l-72.6)-.9,0.),c.z*.85))-1.6,e-1.1,.3),CAST);
 float d=rect(c.xy,vec2(73.2),7.);float g=smax(d,77.4-l,.4);g=max(g,abs(u.y)-36.+max(0.,0.));o=U(o,plate(g,c.z,3.,1.2),PAINT);o=U(o,bead(abs(g+.9)-.95,.95,c.z-2.7),GOLD);
 o=rivet(o,vec3(u.x,abs(u.y),c.z),vec3(81.6,26.6,3.2),1.1,GOLD);
 if(c.x*c.y>0.)o=wheel(o,vec3(u-vec2(89.2,0.),c.z-3.8),8.6,13.,2.,4.,.2,STEEL,.05,1.);
 else{o=pipe(o,vec3(u,c.z),vec3(87.6,-17.,2.8),vec3(87.6,17.,2.8),2.2,CAST,0.);o=band(o,vec3(u,c.z),vec3(87.6,-17.,2.8),vec3(87.6,17.,2.8),u.y<0.?.12:.88,2.9,1.2,GOLD);o=valve(o,vec3(u-vec2(88.4,0.),c.z-7.),6.6,5.,.31);}
 return o;}
