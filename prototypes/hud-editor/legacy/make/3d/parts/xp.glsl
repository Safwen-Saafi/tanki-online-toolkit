// 225 16
// the bar lies in the bare gun of the old Smoky, its square end on the right (10 on the left and 26 on the right stay as they are, the middle is stretched)
vec3 map(vec3 p){vec2 q=p.xy-vec2(105,8);float hole=rect(q,vec2(100.7,2.9),.8),out_=rect(q,vec2(104.,6.2),1.6);vec3 o=vec3(smax(plate(out_,p.z,2.1,1.2),-hole,.3),PAINT,4.);
 o=U(o,bead(abs(hole-.8)-.7,.75,p.z-1.3),STEEL);o=U(o,hollow(max(p.z+1.2,hole-1.)));
 o=U(o,rod(p,vec3(201.4,8.,.6),vec3(207.,8.,.6),6.6,6.6,.7).x,STEEL,.12);o=U(o,rod(p,vec3(207.,8.,.6),vec3(207.8,8.,.6),5.6,5.6,.1).x,BLACK);o=U(o,rod(p,vec3(206.,8.,.6),vec3(214.,8.,.6),4.8,4.6,.3).x,STEEL,.02);
 o=U(o,box(p-vec3(218.,8.,.6),vec3(5.4,6.4,5.4),1.4),STEEL,.06);return U(o,max(rect(vec2(abs(p.x-217.6)-2.2,p.y-8.),vec2(1.,2.2),.4),abs(p.z-6.)-.4),BLACK);}
