// 150 150
// a thin chrome ring round the glass; the car's red fenders stand only in the four corners, outside the enemies' marks
vec3 map(vec3 p){
 vec3 c=p-vec3(75,75,0);float l=length(c.xy);if(l<60.)return vec3(max(60.-l,.5)+4.,GUARD,0.);vec2 k=abs(c.xy);vec3 o=FAR;
 float s0=c.x*c.y>0.?1.:-1.;vec2 u=vec2((k.x+k.y)*.7071,(k.y-k.x)*.7071);
 o=U(o,length(vec2(max(abs(l-72.4)-.35,0.),c.z*.9))-1.25,CHROME);
 // a fender: its inner edge goes round the glass, its corner is a fin with a lit tip
 float d=rect(c.xy,vec2(73.2),15.);d=min(d,quad(u,vec2(88.,-7.),vec2(103.,-1.5),vec2(103.,1.5),vec2(88.,7.)));d=smax(d,77.4-l,1.2);d=smax(d,abs(u.y)-31.,2.);
 float b=thick(d,c.z,4.2,2.8);b=groove(b,l-81.2,c.z-4.,.34,.8);b=groove(b,d+2.6,c.z-4.,.2,.5);
 float n=clamp(floor(u.y/4.6+.5),-2.,2.),slot=rect(vec2(u.y-n*4.6,u.x-86.+abs(n)*.6),vec2(1.15,2.3),1.);b=smax(b,-max(slot,2.4-c.z),.4);o=U(o,b,u.x>98.4?LAMP:PAINT,0.);o=U(o,max(slot-.2,abs(c.z-1.6)-.5),BLACK);
 o=U(o,smax(length(vec2(l-78.,c.z-3.2))-.95,abs(u.y)-29.5,.5),CHROME);
 // the sides of the fender run out in blued pipes
 for(int i=0;i<2;i++){float t=i==0?1.:-1.;vec2 e=vec2(u.x,u.y*t);o=screw(o,vec3(e,c.z),vec3(82.4,25.,3.6),1.2,.4+s0);}
 // four small lamps at the sides
 vec2 m=vec2(max(k.x,k.y),min(k.x,k.y));o=U(o,box(vec3(m.x-73.,m.y,c.z-1.),vec3(1.25,3.6,1.3),1.),LAMP,0.);o=U(o,box(vec3(m.x-73.,m.y-5.6,c.z-.6),vec3(1.5,.9,1.4),.6),CHROME);
 return o;}
