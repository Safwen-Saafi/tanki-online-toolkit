// 108 108
// a pink collar with six fish that swim to the enemy, a golden bell between each two
vec3 map(vec3 p){vec3 c=p-vec3(54,54,0);float l=length(c.xy);vec3 o=FAR;if(l<24.)return vec3(24.-l+2.,GUARD,0.);
 float a=atan(c.x,-c.y),s=1.0472,k=floor(a/s+.5),b=a-k*s;vec3 q=vec3(sin(b)*l,cos(b)*l,c.z);
 o=U(o,puff(abs(l-48.4)-3.4,c.z,3.2,2.4),CANDY,0.);o=U(o,bead(abs(l-44.7)-.4,.8,c.z-1.),GOLD);o=U(o,bead(abs(l-52.)-.2,.7,c.z-1.),GOLD);
 {float t=6.28318/48.,e=(fract(a/t+.5)-.5)*t;o=U(o,length(vec3(e*l,l-48.4,c.z-3.))-1.1,PEARL);}
 o=fish(o,q,vec3(0.,38.4,3.4),12.2,CANDY,5.);
 float b3=mod(a,s)-s*.5;vec3 h=vec3(sin(b3)*l,cos(b3)*l,c.z);o=bow(o,h,vec3(0.,48.4,4.4),6.8,0.,SATIN,0.);return bell(o,vec3(h.x,h.y,h.z),vec3(0.,48.6,8.),2.8);}
