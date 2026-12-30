// 460 46
// a dark plate in chrome rails, at both ends the winged propeller of an old car's badge
vec3 map(vec3 p){
 vec2 q=p.xy-vec2(230,23.5);float d=rect(q,vec2(203.5,16.6),6.);vec3 o=FAR,m=vec3(230.-abs(p.x-230.),p.yz);o=U(o,smax(thick(d,p.z,1.8,1.),-(d+3.2),.4),STEEL,.6);o=U(o,length(vec2(d+3.,(p.z-1.6)*.9))-.95,CHROME);o=U(o,length(vec2(d+.5,p.z-.8))-.95,CHROME);o=U(o,hollow(max(p.z+2.,d+2.)));
 if(m.x<54.){vec3 c=m-vec3(20.,23.,0);float l=length(c.xy);
  // three feathers up, three down, along the rails
  for(int i=0;i<2;i++){float y=i==0?m.y:46.-m.y;for(int j=0;j<3;j++){float t=float(j);float f=quad(vec2(m.x,y),vec2(20.,5.4+t*3.7),vec2(45.4-t*5.2,2.2+t*4.2),vec2(41.-t*5.2,6.+t*4.2),vec2(20.,9.4+t*3.7));f=smax(f,14.6-l,.4);o=U(o,thick(f,m.z-2.4+t*.5,2.2,1.1),j==1?PAINT:CHROME);}
 }
  for(int i=0;i<2;i++){float y=i==0?m.y:46.-m.y;o=U(o,box(vec3(m.x-20.,y-7.3,m.z-4.6),vec3(3.,.85,.9),.7),LAMP,0.);}
  o=U(o,smax(thick(l-15.6,m.z,4.6,2.8),-(l-12.),.5),PAINT);o=U(o,length(vec2(l-12.2,m.z-4.2))-1.3,CHROME);o=turbine(o,c-vec3(0,0,2.2),11.6,11.,3.6,.62);}
 return o;}
