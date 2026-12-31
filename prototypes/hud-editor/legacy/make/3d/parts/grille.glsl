// 44 44
// a blocked button: two boards are nailed over it, one across the other
vec3 map(vec3 p){
 vec2 q=p.xy-22.;float hole=rect(q,vec2(13.7),2.6);vec3 o=FAR;o=U(o,max(abs(p.z+2.4)-.4,hole),BLACK);
 for(int i=0;i<2;i++){vec2 e=rot(i==0?.785:-.785)*q;float d=max(abs(e.y)-3.9,hole+.2);o=board(o,d,p.z-(i==0?0.:1.6),1.5,2.,e.y*1.6+float(i)*9.);o=nail(o,vec3(abs(e.x),e.y,p.z),vec3(12.4,0.,i==0?1.6:3.2),.95,STEEL);}
 return o;}
