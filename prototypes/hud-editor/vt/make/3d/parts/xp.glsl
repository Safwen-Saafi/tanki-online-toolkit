// 225 16
// the bar is the tube of a gun, its muzzle brake at the end (10 on the left and 26 on the right stay as they are, the middle is stretched)
vec3 map(vec3 p){vec2 q=p.xy-vec2(105,8);float hole=rect(q,vec2(100.7,2.9),.8),out_=rect(q,vec2(104.,6.),2.);vec3 o=vec3(smax(plate(out_,p.z,1.9,.9),-hole,.3),PAINT,4.);
 o=U(o,bead(abs(hole-.8)-.75,.75,p.z-1.),STEEL);o=U(o,hollow(max(p.z+1.2,hole-1.)));
 o=U(o,rod(p,vec3(201.6,8.,.6),vec3(206.,8.,.6),6.4,6.4,.6).x,STEEL,.1);o=U(o,rod(p,vec3(205.,8.,.6),vec3(212.,8.,.6),4.,4.,.3).x,PAINT,livery(p.x-209.4,1.));
 o=U(o,smax(rod(p,vec3(211.,8.,.6),vec3(223.,8.,.6),5.6,6.,.6).x,-max(abs(abs(p.x-217.)-2.3)-1.1,1.6-p.z),.3),STEEL);o=U(o,rod(p,vec3(212.,8.,.6),vec3(222.4,8.,.6),4.4,4.4,.2).x,BLACK);return U(o,rod(p,vec3(222.8,8.,.6),vec3(223.4,8.,.6),4.4,4.4,.2).x,BLACK);}
