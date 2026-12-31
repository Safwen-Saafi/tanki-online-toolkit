// 44 44
// a blocked button: two white ribbons are tied over it, one across the other
vec3 map(vec3 p){
 vec2 q=p.xy-22.;float hole=rect(q,vec2(13.7),2.6);vec3 o=FAR;o=U(o,max(abs(p.z+2.4)-.4,hole),BLACK);
 for(int i=0;i<2;i++){vec2 e=rot(i==0?.785:-.785)*q;float z=p.z-(i==0?0.:1.4),d=max(abs(e.y)-3.9,hole+.2);o=U(o,puff(d,z,1.5,1.2),SATIN,1.);o=U(o,max(max(abs(abs(e.y)-2.5)-.35,hole+.2),abs(z-1.4)-.3),SATIN,0.);}
 return o;}
