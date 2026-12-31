// 88 88
// a ball of pink wool, a kitten looks over it and holds it with both paws. Charging, the kitten sleeps; full, it is awake
float wool(vec3 q,float R){vec3 n=normalize(q);vec3 k=vec3(n3(n*1.7+2.),n3(n*1.7+9.),n3(n*1.7+17.));vec3 ax=k.x>k.y&&k.x>k.z?normalize(vec3(.9,.5,.2)):(k.y>k.z?normalize(vec3(-.6,.8,.3)):normalize(vec3(.2,.35,1.)));float u=acos(clamp(dot(n,ax),-1.,1.))*R/2.5;return length(q)-R-.85*sqrt(abs(sin(u*3.14159)))+.5;}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy),a=atan(c.x,-c.y);vec3 o=surround(FAR,c,0.);if(l>33.)return o;
 {float s=6.28318/14.,k=abs(fract(a/s+.5)-.5)*s;o=U(o,abs(c.z+20.)-.5,PLASMA,1.05*smoothstep(8.,34.,l)-.22*smoothstep(.20,.10,k)*smoothstep(33.,20.,l));}
 o=kitty(o,c,vec3(0.,-8.,-6.),20.,awake>.5?1.:0.,2.);vec3 q=c-vec3(0.,14.6,-1.);if(length(q)<22.)o=U(o,wool(q,15.6)*.6,SATIN,0.);else o=U(o,length(q)-19.,GUARD);
 vec3 m=vec3(abs(c.x),c.yz);return mitt(o,m,vec3(13.4,3.6,10.),5.6,.35,0.);}
