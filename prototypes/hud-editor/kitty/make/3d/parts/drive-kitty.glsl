// 88 88
// the kitten in a ring of lace. Charging, it sleeps in the dark; full, it wakes up with big shining eyes, pink light behind it
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy),a=atan(c.x,-c.y);vec3 o=surround(FAR,c,0.);if(l>33.)return o;
 {float s=6.28318/14.,k=abs(fract(a/s+.5)-.5)*s;o=U(o,abs(c.z+15.)-.5,PLASMA,1.05*smoothstep(8.,34.,l)-.22*smoothstep(.20,.10,k)*smoothstep(33.,20.,l));}
 o=kitty(o,c,vec3(0.,1.4,0.),22.4,awake>.5?1.:0.,1.);
 o=bow(o,c,vec3(0.,22.6,9.),9.4,0.,SATIN,0.);return bell(o,c,vec3(0.,24.6,13.),4.4);}
