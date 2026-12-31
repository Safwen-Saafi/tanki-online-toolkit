// 44 44
// a blocked button: a steel plate with an X pressed into it is bolted over it
vec3 map(vec3 p){
 vec2 q=p.xy-22.;float hole=rect(q,vec2(13.7),2.6);vec3 o=xplate(FAR,vec3(q,p.z+.6),vec2(13.4),2.4);o=U(o,max(abs(p.z+2.4)-.4,hole),BLACK);vec3 s=vec3(abs(q),p.z);return bolt(o,s.yxz,vec3(10.6,3.4,1.2),1.);}
