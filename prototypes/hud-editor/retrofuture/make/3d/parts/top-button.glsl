// 92 33
// a switch of the dashboard: dark enamel in a chrome rim, a red cap with a fin on the left, three amber lights on the right
vec3 map(vec3 p){vec2 q=p.xy-vec2(46.5,16.8);float d=rect(q,vec2(43.6,12.6),5.);vec3 o=vec3(thick(d+1.,p.z,2.,.9),BLACK,0.);o=U(o,length(vec2(max(abs(d+.8)-.2,0.),(p.z-1.6)*.85))-1.25,CHROME);
 // the cap
 float c=max(d+.2,p.x-15.5-(16.8-p.y)*.30);float b=thick(c,p.z-.4,3.6,2.2);b=groove(b,p.x-11.4-(16.8-p.y)*.30,p.z-3.8,.3,.7);o=U(o,b,PAINT);
 float f=five(p.xy,vec2(22.,5.6),vec2(11.,3.),vec2(1.8,.5),vec2(.6,1.2),vec2(3.8,16.));o=U(o,fin(f,p.z-1.8,3.2),p.x+p.y<6.2?LAMP:PAINT,0.);
 o=screw(o,p,vec3(6.2,23.6,3.8),1.15,.7);
 for(int i=0;i<3;i++){float k=float(i),x=79.+k*3.5+(16.8-p.y)*.22;o=U(o,box(vec3(p.x-x,p.y-16.8,p.z-2.2),vec3(.85,5.8-k*1.2,.9),.7)*.95,LAMP,0.);}
 return o;}
