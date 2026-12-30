// 44 44
#ifndef SEED
#define SEED 0.
#endif
// a gauge let into the body of the car: red paint with a rib round it, a chrome rim, the dark behind the glass; two tail fins on opposite corners
float shell(vec3 p){vec2 q=p.xy-22.;float d=rect(q,vec2(18.6),6.6);float e=thick(d,p.z,3.,2.1);return groove(e,rect(q,vec2(16.55),5.6),p.z-3.,.34,.8);}
vec3 map(vec3 p){
 vec2 q=p.xy-22.;float hole=rect(q,vec2(13.7),4.4);vec3 o=vec3(smax(shell(p),-(hole-1.),.6),PAINT,0.);
 o=U(o,length(vec2(max(abs(hole-.95)-.25,0.),(p.z-2.9)*.8))-.92,CHROME);o=U(o,hollow(max(p.z+2.,hole-1.)));
 // the two fins
 float s0=mod(SEED,2.)<.5?1.:-1.;vec2 c=vec2(q.x*s0,q.y);float side=c.x+c.y<0.?-1.:1.;c*=side;
 float f=five(c,vec2(4.,18.8),vec2(18.8,4.),vec2(20.4,13.),vec2(21.4,21.4),vec2(13.,20.4));
 o=U(o,smax(smax(fin(f,p.z-1.4,3.),-(rect(q,vec2(17.2),6.)),.3),-(length(vec2(c.x-c.y,p.z-3.6))-.35),.3),c.x+c.y>39.4?LAMP:PAINT,0.);
 // on the other two corners a screw; above and below the little lights of the RF sign, or slots
 vec2 e=vec2(-q.x*s0,q.y);o=screw(o,p,vec3(22.-15.*s0,22.+15.,2.9),1.05,1.+SEED);o=screw(o,p,vec3(22.+15.*s0,22.-15.,2.9),1.05,2.+SEED);
 float k=mod(SEED,3.);
 if(k<.5){for(int i=0;i<2;i++){float t=i==0?-1.:1.;o=U(o,box(p-vec3(22.,22.+t*17.2,2.6),vec3(4.4,.62,.9),.5),LAMP,0.);}}
 else if(k<1.5){vec2 v=vec2(abs(q.x)-17.,q.y);float n=clamp(floor(v.y/2.9+.5),-1.,1.);float hole2=rect(vec2(v.x,v.y-n*2.9),vec2(1.,.62),.55);o.x=o.y==PAINT?smax(o.x,-max(hole2,2.-p.z),.3):o.x;o=U(o,max(hole2-.2,abs(p.z-1.6)-.4),BLACK);}
 else{for(int i=0;i<2;i++){float t=i==0?-1.:1.;o=lamp(o,p,vec3(22.+t*17.1,22.,2.2),vec3(0,0,1),1.25,1.5,0.);}}
 return o;}
