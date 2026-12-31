// 88 88
// a racing wheel, seen from the side. Full, its brake disc is red hot behind the orange spokes
vec3 spill(vec3 p,vec3 n){vec2 c=p.xy-44.;float l=length(c);if(l>31.)return vec3(0);vec3 d=vec3(normalize(c+1e-3)*13.+44.,-2.)-p;return vec3(1.,.40,.06)*.9*sat(dot(n,normalize(d))*.8+.3)*exp(-length(d)/7.);}
vec3 map(vec3 p){vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 o=surround(FAR,c);if(l>33.)return o;o=U(o,max(l-32.,abs(c.z+6.)-.6),BLACK);return tyre(o,c-vec3(0,0,-1.),31.4,.31,awake>.5?1.:-1.);}
