// 44 44
#ifndef SEED
#define SEED 0.
#endif
// the lid of an old drop box: four boards nailed round the glass, in the colour of what is in the box; two boxes have silver corners, two a rope to carry them
vec3 map(vec3 p){
 vec2 q=p.xy-22.;float hole=rect(q,vec2(13.7),2.6);vec3 o=FAR;float k=mod(SEED,3.),j=SEED*3.7;
 {vec2 s=vec2(q.x,abs(q.y)-16.6);float r=.28*(n3(vec3(q.x*.45+j,q.y>0.?3.:8.,1.))-.5);float d=rect(s,vec2(19.7,3.1),.5)+r;o=board(o,max(d,-(hole-1.1)),p.z,3.3,0.,q.y*1.3+j);}
 {vec2 s=vec2(abs(q.x)-16.6,q.y);float r=.28*(n3(vec3(q.y*.45+j,q.x>0.?5.:2.,4.))-.5);float d=rect(s,vec2(3.1,13.1),.4)+r;o=board(o,max(d,-(hole-1.1)),p.z,2.5,0.,q.x*1.3+j+7.);}
 o=U(o,max(rect(q,vec2(18.),1.),max(-(hole-1.),abs(p.z)-.8)),BLACK);
 o=U(o,length(vec2(max(abs(hole-1.05)-.2,0.),(p.z-2.6)*.8))-.95,CAST);o=U(o,hollow(max(p.z+2.,hole-1.)));
 vec3 s=vec3(abs(q),p.z);
 if(k<.5){vec2 e=vec2(abs(q.x),q.y*sign(q.x+1e-4));float f=max(max(rect(e-vec2(15.,-15.),vec2(5.3),1.2),27.-e.x+e.y),-(hole-1.7));o=U(o,plate(f,p.z-1.9,2.5,.7),STEEL,.05);o=nail(o,vec3(e,p.z),vec3(16.6,-16.6,4.5),1.2,STEEL);vec2 g=vec2(abs(q.x),-q.y*sign(q.x+1e-4));o=nail(o,vec3(g,p.z),vec3(17.4,-16.6,3.4),.8,STEEL);}
 else if(k<1.5){o=nail(o,s,vec3(17.6,16.6,3.4),.85,STEEL);o=nail(o,s,vec3(13.2,16.6,3.4),.85,STEEL);vec2 e=curve(vec3(q,p.z),vec3(-8.6,-16.4,3.4),vec3(0.,-23.2,7.4),vec3(8.6,-16.4,3.4));o=U(o,(e.x-1.15-.20*sin(e.y*34.+(p.y-p.z)*1.4))*.8,WOOD,2.55);o=U(o,plate(rect(vec2(abs(q.x)-9.2,q.y+16.4),vec2(1.7,2.),.6),p.z-3.,2.,.5),STEEL,.1);}
 else{o=nail(o,s,vec3(17.6,17.4,3.4),.85,STEEL);o=nail(o,s,vec3(14.,15.7,3.4),.85,STEEL);for(int i=0;i<2;i++)o=U(o,max(abs(q.y-(i==0?-16.4:16.9)-.5*sin(q.x*.7+j))-.22,max(abs(q.x-(i==0?4.:-3.))-6.,abs(p.z-3.35)-.35)),BLACK);}
 return o;}
