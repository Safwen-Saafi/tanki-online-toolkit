// 62 24
#ifndef HALFX
#define HALFX 31.
#endif
// a gauge's bezel in chrome; BARE: only what lies over the filling of a bar
vec3 map(vec3 p){vec2 q=p.xy-vec2(HALFX,12);float r=HALFX>40.?1.2:2.6,hole=rect(q,vec2(HALFX-4.5,7.5),r),out_=rect(q,vec2(HALFX-1.1,10.9),r+3.);
 vec3 o=vec3(smax(thick(out_,p.z,1.7,1.),-hole,.5),STEEL,.6);o=U(o,length(vec2(hole-.75,(p.z-1.9)*.9))-.85,CHROME);o=U(o,length(vec2(out_+.55,p.z-.9))-.8,CHROME);
#ifndef BARE
 o=U(o,hollow(max(p.z+1.4,hole-1.)));
#else
 float n=floor((HALFX-8.)/9.),k=clamp(floor(q.x/9.+.5),-n,n);o=U(o,box(vec3(q.x-k*9.,abs(q.y)-7.,p.z-1.6),vec3(.42,mod(abs(k),2.)<.5?1.9:1.1,.5),.2),CREAM);
#endif
 o=screw(o,vec3(abs(q.x),q.y,p.z),vec3(HALFX-2.7,0.,1.4),.95,.5);
 return o;}
