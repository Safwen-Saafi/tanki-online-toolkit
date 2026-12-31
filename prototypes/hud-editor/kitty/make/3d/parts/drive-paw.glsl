// 88 88
// a cat's paw. Charging, it is dark; full, its pads shine pink (PADM: what the pads are of)
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 o=surround(FAR,c,1.);if(l>33.)return o;
 o=U(o,abs(c.z+13.)-.5,PLASMA,1.05*smoothstep(4.,33.,l));
 return paw(o,c,vec3(0.,3.,0.),23.,0.,0.);}
