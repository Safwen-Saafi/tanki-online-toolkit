// 88 88
// the iris of Paladin XT in a steel ring, four golden plates behind it. The game's own ring stands in the groove at 36.2
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy),a=atan(c.x,-c.y);vec3 o=FAR;vec2 k=abs(c.xy),u=vec2((k.x+k.y)*.7071,abs(k.y-k.x)*.7071);
 float f=five(u,vec2(38.,-9.),vec2(38.,17.),vec2(47.,13.4),vec2(57.,5.4),vec2(57.,-9.));float b=smax(dome(f,c.z+.4,3.4,1.8),40.-l,.3);b=groove(b,l-46.6,c.z-3.,.34,.9);o=U(o,b,CAST);
 o=U(o,smax(plate(five(u,vec2(38.,10.),vec2(38.,21.),vec2(43.,20.),vec2(49.5,14.),vec2(46.,10.)),c.z+1.2,2.8,1.2),40.-l,.3),PAINT);
 o=U(o,plate(rect(u-vec2(50.6,0.),vec2(1.3,4.),.3),c.z-1.4,2.2,.5),LAMP,1.);
 float lip=plate(abs(l-41.2)-2.2,c.z-.6,2.6,1.);float s=6.28318/8.,e=(mod(a+s*.5,s)-s*.5)*l;lip=groove(lip,abs(e)-11.,c.z-3.,.34,1.);o=U(o,lip,STEEL,.12);
 o=U(o,max(abs(l-36.4)-3.2,abs(c.z+1.6)-1.),BLACK);o=U(o,plate(abs(l-32.6)-1.3,c.z,1.8,.7),STEEL,.2);
 float b8=mod(a,s)-s*.5;o=screw(o,vec3(sin(b8)*l,cos(b8)*l,c.z),vec3(0,41.2,3.),1.1,.7);
 return iris(o,c-vec3(0,0,-.6),31.6,11.,12.);}
