// 44 44
// a blocked button: the honeycomb of a radiator is over it
vec3 map(vec3 p){
 vec2 q=p.xy-22.;float hole=rect(q,vec2(13.7),2.6);vec2 s=vec2(5.6,9.7),a=mod(q+s*.5,s)-s*.5,b=mod(q,s)-s*.5;vec2 e=dot(a,a)<dot(b,b)?a:b;float w=-(hexa(e.xy,3.23)+.62);vec3 o=U(FAR,smax(plate(-w*1.,p.z,1.5,.5)*.0+smax(-(w),abs(p.z)-1.4,.4),hole,.3),STEEL,.1);return U(o,max(abs(p.z+1.8)-.4,hole),BLACK);}
