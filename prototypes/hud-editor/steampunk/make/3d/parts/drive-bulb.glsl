// 88 88
// a big glass lamp in a brass socket, its wire bent as a lightning bolt, a copper coil with a brass ball on each side. Charged, the bolt burns and sparks jump to the balls. (compose.py puts the glass over it)
float seg2(vec2 p,vec2 a,vec2 b){return cap2(p,a,b,.55,.55);}
float spark(vec2 p){float d=seg2(p,vec2(-20.,-5.),vec2(-17.2,-12.5));d=min(d,seg2(p,vec2(-17.2,-12.5),vec2(-13.4,-15.)));d=min(d,seg2(p,vec2(-13.4,-15.),vec2(-13.,-20.)));d=min(d,seg2(p,vec2(-13.,-20.),vec2(-5.6,-22.)));d=min(d,seg2(p,vec2(-5.6,-22.),vec2(-3.6,-26.4)));d=min(d,seg2(p,vec2(-3.6,-26.4),vec2(3.4,-22.6)));d=min(d,seg2(p,vec2(3.4,-22.6),vec2(8.,-25.)));d=min(d,seg2(p,vec2(8.,-25.),vec2(12.4,-17.6)));d=min(d,seg2(p,vec2(12.4,-17.6),vec2(17.,-16.4)));return min(d,seg2(p,vec2(17.,-16.4),vec2(20.,-5.)));}
float bolt(vec2 q){vec2 a=q-vec2(-.4,-5.4);return min(quad(a,vec2(3.6,-10.),vec2(-6.4,2.6),vec2(-.6,2.6),vec2(6.,-10.)),quad(a,vec2(.6,-1.6),vec2(6.8,-1.6),vec2(-4.6,14.6),vec2(-1.2,2.6)));}
vec3 spill(vec3 p,vec3 n){vec2 c=p.xy-44.;if(length(c)>34.)return vec3(0);vec3 d=vec3(44.,37.,5.)-p;float q=length(d);return vec3(1.,.62,.16)*1.1*sat(dot(n,d/q)*.8+.2)*exp(-q/15.);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 o=surround(FAR,c);if(l>33.)return o;
 vec3 s=vec3(abs(c.x),c.yz);float LIT=awake>.5?LAMP:STEEL;
 o=U(o,max(c.z+9.,l-32.),BLACK);
 // ribs of a copper back wall
 {float a=atan(c.y,c.x),st=6.28318/20.,k=(fract(a/st+.5)-.5)*st*l;o=U(o,max(bead(abs(k)-.6,.6,c.z+8.),max(l-32.,20.-l)),CAST,.9);o=U(o,bead(abs(l-24.)-.8,.8,c.z+7.6),GOLD,.7);}
 // the bolt and the wires that hold it
 o=U(o,plate(bolt(c.xy),c.z,1.7,1.1),LIT,1.);
 o=U(o,min(bar(s,vec3(3.2,17.,0.),vec3(4.6,6.,0.),.6,.5),min(bar(c,vec3(4.6,6.,0.),vec3(-3.4,6.4,0.),.5,.5),bar(c,vec3(-4.6,6.,0.),vec3(-3.4,6.4,0.),.5,.5))),CAST);
 if(awake>.5)o=U(o,bead(spark(c.xy),.55,c.z-2.),LAMP,1.);
 // the socket
 {float r=6.6+.7*cos((c.y-16.)*2.1);o=U(o,smax(length(vec2(c.x,c.z))-r,abs(c.y-21.)-5.,.6)*.8,GOLD);o=U(o,rod(c,vec3(0.,14.4,0.),vec3(0.,16.8,0.),8.2,8.2,.6).x,CAST);o=U(o,rod(c,vec3(0.,25.,0.),vec3(0.,31.,0.),9.4,11.,.8).x,STEEL,.3);}
 // the coils
 {vec3 A=vec3(21.,22.5,-1.),B=vec3(21.,3.5,-1.);float r=3.4+.55*cos(c.y*3.7);o=U(o,smax(length(s.xz-A.xz)-r,abs(c.y-13.)-9.,.4)*.75,CAST);o=U(o,rod(s,vec3(21.,3.,-1.),vec3(21.,4.6,-1.),4.6,4.6,.5).x,GOLD);o=U(o,ball(s-vec3(21.,-1.2,-1.),4.2),GOLD);o=U(o,rod(s,vec3(21.,21.4,-1.),vec3(21.,23.6,-1.),4.8,4.8,.5).x,GOLD);}
 return o;}
