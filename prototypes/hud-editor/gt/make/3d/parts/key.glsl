// 24 24
#ifndef HALF
#define HALF 10.
#endif
// a switch on the dashboard: gloss black in an alloy rim, a thin painted line in it
vec3 map(vec3 p){vec2 q=p.xy-size*.5;float d=max(rect(q,vec2(HALF+1.1,11.1),3.6),(abs(q.x)+abs(q.y)*.0-HALF-1.1));vec3 o=U(FAR,length(vec2(max(abs(d+1.35)-.35,0.),(p.z-.6)*.9))-1.1,STEEL);o=U(o,smax(d+2.,p.z-1.1+.0016*dot(q,q)*step(HALF,11.),.3),BLACK);return U(o,box(vec3(q.x,q.y-7.9,p.z-1.2),vec3(HALF*.55,.55,.4),.3),PAINT);}
