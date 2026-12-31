// 92 33
// carbon in an alloy rim, a painted block with a headlight's slit on the left, slits on the right (17 on the left and 25 on the right stay as they are, the middle is stretched)
vec3 map(vec3 p){vec2 q=p.xy-vec2(46.5,16.8);float d=max(rect(q,vec2(43.6,12.8),1.6),(abs(q.x)+abs(q.y)-52.)*.7071);vec3 o=vec3(plate(d+.6,p.z,1.6,.5),BLACK,0.);o=U(o,bead(abs(d+1.)-1.15,1.15,p.z-1.),STEEL);
 {float f=five(p.xy,vec2(2.4,9.),vec2(7.4,3.6),vec2(16.,3.6),vec2(11.6,30.),vec2(2.4,30.));f=max(f,(3.-p.x+p.y-29.4)*.7071);o=U(o,plate(f,p.z-1.2,2.4,1.),PAINT);o=U(o,box(vec3(p.x-6.6+(p.y-16.8)*.16,p.y-16.8,p.z-3.6),vec3(1.4,6.4,.8),.6),LAMP,2.);}
 {float f=five(p.xy,vec2(78.6,3.6),vec2(85.6,3.6),vec2(90.6,9.),vec2(90.6,30.),vec2(74.6,30.));f=max(f,(p.x+p.y-115.2)*.7071);o=U(o,plate(f,p.z-1.,2.2,.9),PAINT);float k=clamp(floor((p.y-16.8)/4.6+.5),-1.,1.);o=U(o,box(vec3(p.x-83.6,p.y-16.8-k*4.6,p.z-3.1),vec3(3.6,1.,.8),.4),BLACK);}
 return o;}
