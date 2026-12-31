// 225 16
// the bar is a glass tube in brass; at its end a copper ring and a steam whistle (10 on the left and 26 on the right stay as they are, the middle is stretched)
vec3 map(vec3 p){vec2 q=p.xy-vec2(105,8);float hole=rect(q,vec2(100.7,2.9),.8),out_=rect(q,vec2(104.,6.),2.6);vec3 o=vec3(smax(plate(out_,p.z,1.7,.8),-hole,.3),GOLD,.8);
 o=U(o,bead(abs(hole-.8)-.75,.75,p.z-1.),GOLD);o=U(o,bead(abs(out_+.7)-.7,.7,p.z-1.),GOLD);o=U(o,hollow(max(p.z+1.2,hole-1.)));
 vec3 A=vec3(0.,8.,.8);o=U(o,rod(p,vec3(201.4,A.yz),vec3(205.6,A.yz),6.6,6.6,.8).x,CAST);o=U(o,rod(p,vec3(205.,A.yz),vec3(210.,A.yz),3.4,3.4,.3).x,STEEL,.5);o=U(o,rod(p,vec3(209.4,A.yz),vec3(217.6,A.yz),4.3,5.7,.7).x,GOLD);o=U(o,rod(p,vec3(217.,A.yz),vec3(219.2,A.yz),3.6,3.6,.6).x,CAST);o=U(o,egg(p-vec3(221.,8.,.8),vec3(2.5,2.3,2.3)),GOLD);return o;}
