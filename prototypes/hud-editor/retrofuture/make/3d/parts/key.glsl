// 24 24
#ifndef HALF
#define HALF 10.
#endif
// a key of an old typewriter: cream enamel, a little hollow, in a chrome ring
vec3 map(vec3 p){vec2 q=p.xy-size*.5;float d=rect(q,vec2(HALF,10.),6.5);vec3 o=vec3(length(vec2(d+.2,p.z*.9-.8))-1.35,CHROME,0.);vec2 e=pow(sat(abs(q)/vec2(HALF,10.)),vec2(3.));float in_=d+1.;o=U(o,thick(in_,p.z,1.6-.45*(1.-e.x)*(1.-e.y),.6),CREAM);return U(o,thick(d+.6,p.z+1.6,1.4,.8),BLACK);}
