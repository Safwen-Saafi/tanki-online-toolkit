// 225 16
// the bar lies in a chrome trough that ends in a rocket's engine, lit
vec3 map(vec3 p){vec2 q=p.xy-vec2(105,8);float hole=rect(q,vec2(100.7,2.9),1.2),out_=rect(q,vec2(104.,5.8),2.6);vec3 o=vec3(smax(thick(out_,p.z,1.7,1.),-hole,.5),STEEL,.5);
 o=U(o,length(vec2(hole-.7,(p.z-1.8)*.9))-.75,CHROME);o=U(o,length(vec2(out_+.5,p.z-.9))-.7,CHROME);o=U(o,hollow(max(p.z+1.2,hole-1.)));
 vec3 a=p-vec3(0,8.,.8);float r=length(a.yz);o=U(o,smax(r-mix(5.,6.6,sat((p.x-204.)/8.)),max(203.4-p.x,p.x-212.),1.),PAINT);
 o=U(o,length(vec2(p.x-212.4,r-6.1))-.95,CHROME);o=U(o,length(vec2(p.x-204.4,r-5.1))-.8,CHROME);
 o=U(o,max((length(vec2(max(p.x-212.,0.)/11.4,r/5.))-1.)*4.,211.-p.x),LAMP,0.);
 float d=quad(vec2(p.x,abs(a.y)),vec2(203.,4.),vec2(210.,4.),vec2(204.,7.6),vec2(200.,7.4));o=U(o,fin(d,p.z-.6,1.8),PAINT);return o;}
