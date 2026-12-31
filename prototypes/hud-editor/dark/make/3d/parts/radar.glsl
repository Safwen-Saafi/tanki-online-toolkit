// 150 150
// a steel ring round the glass; in the four corners, outside the enemies' marks, black plates over dark green armour with a red lamp
vec3 map(vec3 p){
 vec3 c=p-vec3(75,75,0);float l=length(c.xy);if(l<60.)return vec3(max(60.-l,.5)+4.,GUARD,0.);vec2 k=abs(c.xy);vec3 o=FAR;vec2 u=vec2((k.x+k.y)*.7071,abs(k.y-k.x)*.7071);
 float r=plate(abs(l-72.6)-1.7,c.z,1.9,.7),a=atan(c.x,-c.y),s=6.28318/12.,e=abs(mod(a+s*.5,s)-s*.5)*l;r=groove(r,e-6.,c.z-1.8,.3,.8);o=U(o,r,STEEL,.1);
 float d=cut(c.xy,vec2(73.4),13.);float g=smax(d,77.2-l,.4);g=max(g,u.y-37.);float b=plate(g,c.z,3.6,1.6);b=groove(b,l-80.6,c.z-3.4,.3,.8);o=U(o,b,PAINT);
 float t=six(u,vec2(81.4,-9.),vec2(80.4,14.),vec2(84.,20.),vec2(89.,17.),vec2(98.6,6.),vec2(98.6,-9.));b=dome(t,c.z-2.2,3.8,1.8);b=groove(b,u.y-11.+(u.x-86.)*.5,c.z-5.8,.32,.9);o=U(o,b,CAST);
 o=U(o,plate(cut(u-vec2(88.6,0.),vec2(3.1,5.8),1.2),c.z-4.,3.2,.8),STEEL,.45);o=U(o,plate(cut(u-vec2(88.6,0.),vec2(1.5,4.2),.6),c.z-5.4,2.4,.4),LAMP,1.);
 o=screw(o,vec3(u,c.z),vec3(83.,25.4,3.4),1.1,.4);
 vec2 m=vec2(max(k.x,k.y),min(k.x,k.y));o=U(o,plate(quad(m,vec2(70.6,-9.),vec2(70.6,3.),vec2(74.6,6.),vec2(74.6,-9.)),c.z-.8,2.4,.8),CAST,1.);
 return o;}
