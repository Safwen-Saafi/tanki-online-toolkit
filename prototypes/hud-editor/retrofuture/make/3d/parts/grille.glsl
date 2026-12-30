// 44 44
// a blocked button: the shutter is down over it, five polished slats on two rods
vec3 map(vec3 p){
 vec2 q=p.xy-22.;float hole=rect(q,vec2(13.7),4.4),k=clamp(floor(q.y/5.3+.5),-2.,2.),y=q.y-k*5.3;vec3 o=FAR;
 float s=(length(vec2(y/2.35,(p.z-.4)/1.9))-1.)*1.6;o=U(o,max(s,hole),CHROME);o=U(o,max(abs(p.z+1.2)-.4,hole),BLACK);
 for(int i=0;i<2;i++){o=U(o,max(box(vec3(abs(q.x)-7.4,y,p.z-2.),vec3(1.2,1.5,1.),.6),hole),STEEL,.35);}
 return o;}
