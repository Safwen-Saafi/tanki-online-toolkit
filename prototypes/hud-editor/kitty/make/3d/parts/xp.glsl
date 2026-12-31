// 225 16
// the bar is the kitten's arm: pink candy, a cuff of gold, its white paw on the right (10 on the left and 26 on the right stay as they are, the middle is stretched)
vec3 map(vec3 p){vec2 q=p.xy-vec2(105,8);float hole=rect(q,vec2(100.7,2.9),.8),out_=rect(q,vec2(104.,6.4),5.);vec3 o=vec3(smax(puff(out_,p.z,2.8,2.6),-hole,.3),CANDY,4.);
 o=U(o,bead(abs(hole-.8)-.5,.7,p.z-1.9),GOLD);o=U(o,hollow(max(p.z+1.2,hole-1.)));
 o=mitt(o,p,vec3(214.6,8.,2.),7.6,-1.5708,0.);o=U(o,rod(p,vec3(203.2,8.,.6),vec3(205.6,8.,.6),6.8,6.8,1.).x,GOLD);return o;}
