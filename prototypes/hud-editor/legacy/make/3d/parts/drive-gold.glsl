// 88 88
// the gold box: a drop box of golden boards on a dark dish. Charging, it is shut and dark; full, golden light shines out between its boards and from behind it
vec3 spill(vec3 p,vec3 n){vec2 c=p.xy-44.;float l=length(c);if(l>33.)return vec3(0);vec3 d=vec3(44.,44.,-6.)-p;return vec3(1.,.66,.16)*(1.1*sat(dot(n,normalize(d))*.8+.45)*exp(-abs(l-19.)/9.)+.16);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy),a=atan(c.x,-c.y);vec3 o=surround(FAR,c);if(l>33.)return o;
 {float s=6.28318/16.,k=abs(fract(a/s+.5)-.5)*s;float r=smoothstep(.17,.03,k);o=U(o,abs(c.z+13.)-.5,PLASMA,20.+1.05*smoothstep(6.,33.,l)-.20*r*smoothstep(33.,18.,l));}
 return crate(o,turned(c-vec3(0.,.6,2.),-.56,.785),15.4,1.,1.);}
