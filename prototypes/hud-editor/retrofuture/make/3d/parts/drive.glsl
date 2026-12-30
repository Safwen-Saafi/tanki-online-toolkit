// 88 88
// the engine: a turbine in a ring of chrome, four tail fins behind it. The game's own ring stands in the groove at 36.2
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy),a=atan(c.x,-c.y);vec3 o=FAR;
 // the fins stand in the corners, swept back, each with a rib and an orange tip
 vec2 k=abs(c.xy),u=vec2((k.x+k.y)*.7071,(k.y-k.x)*.7071*sign(c.x*c.y));
 float f=five(u,vec2(36.,-10.5),vec2(45.,-7.5),vec2(58.4,1.6),vec2(56.4,3.2),vec2(36.,6.5));
 float body=smax(fin(f,c.z+2.,3.),40.-l,.3);body=smax(body,-(length(vec2(u.y-(u.x-47.)*.45+1.4,c.z-.2))-.6),.4);
 o=U(o,body,u.x>51.6?LAMP:PAINT,0.);
 // the ring: a round outer lip, a dark groove, a thin inner lip
 float lip=length(vec2(max(abs(l-40.9)-.9,0.),c.z*.75))-1.75;o=U(o,lip,CHROME);o=U(o,max(abs(l-36.4)-3.2,abs(c.z+1.6)-1.),BLACK);o=U(o,length(vec2(l-32.9,c.z-.4))-1.25,CHROME);
 float s=6.28318/12.,b=mod(a+s*.5,s)-s*.5;vec3 q=vec3(sin(b)*l,cos(b)*l,c.z);o=screw(o,q,vec3(0,40.9,2.1),1.15,floor(a/s+.5)*2.1);
 return turbine(o,c-vec3(0,0,1.),31.9,15.,8.6,.62);}
