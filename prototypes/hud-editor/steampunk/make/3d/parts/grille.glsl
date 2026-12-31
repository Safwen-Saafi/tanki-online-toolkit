// 44 44
// a blocked button: a copper roll shutter is down over it
vec3 map(vec3 p){
 vec2 q=p.xy-22.;float hole=rect(q,vec2(13.7),2.6),s=4.6,k=floor(q.y/s+.5),y=q.y-k*s;vec3 o=FAR;
 o=U(o,smax(length(vec2(y,p.z+.6))-2.35,hole,.3),CAST,.1);o=U(o,max(abs(p.z+1.4)-.4,hole),BLACK);if(abs(k)<2.5)o=rivet(o,vec3(abs(q.x),y,p.z),vec3(11.2,0.,1.5),.8,GOLD);return o;}
