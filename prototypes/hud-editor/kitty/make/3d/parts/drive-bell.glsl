// 88 88
// a golden bell under a pink bow. Charging, it is dark; full, it shines
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy),a=atan(c.x,-c.y);vec3 o=surround(FAR,c,1.);if(l>33.)return o;
 {float s=6.28318/14.,k=abs(fract(a/s+.5)-.5)*s;o=U(o,abs(c.z+17.)-.5,PLASMA,1.05*smoothstep(8.,34.,l)-.22*smoothstep(.20,.10,k)*smoothstep(33.,20.,l));}
 o=bell(o,c,vec3(0.,6.,-3.),19.4);return bow(o,c,vec3(0.,-13.,7.),20.,0.,SATIN,0.);}
