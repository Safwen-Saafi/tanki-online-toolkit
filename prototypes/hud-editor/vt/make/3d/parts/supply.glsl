// 44 44
#ifndef SEED
#define SEED 0.
#endif
// the lid of an ammunition box: olive, a steel guard on two corners. One of three things on top: a hooded lamp, a hinge, ridges; below a latch
vec3 map(vec3 p){
 vec2 q=p.xy-22.;float hole=rect(q,vec2(13.7),2.6);float s0=SEED<2.5?1.:-1.,k=mod(SEED,3.);vec3 o=FAR,c=vec3(q.x*s0,q.y,p.z);
 float d=rect(q,vec2(19.4),4.2);o=U(o,smax(dome(d,p.z,3.2,1.5),-(hole-1.),.4),PAINT,livery(c.y-9.,1.1)*step(15.,-c.x));
 o=U(o,length(vec2(max(abs(hole-1.1)-.35,0.),(p.z-3.)*.8))-1.25,CAST);o=U(o,hollow(max(p.z+2.,hole-1.)));
 {vec2 e=vec2(abs(q.x),q.y*sign(c.x*s0+1e-4)*s0);float f=max(max(d-.5,27.4-e.x-e.y),-(hole-1.8));o=U(o,plate(f,p.z-1.6,2.8,.9),STEEL,.1);o=bolt(o,vec3(e,p.z),vec3(16.2,16.2,4.),1.5);}
 vec3 w=FAR;
 if(k<.5)w=eye(w,c,vec3(-3.,-16.8,3.4),0.,vec2(4.6,1.5),2.);
 else if(k<1.5){w=U(w,rod(c,vec3(-11.,-17.2,3.2),vec3(5.,-17.2,3.2),1.9,1.9,.4).x,STEEL);for(int i=0;i<2;i++)w=U(w,rod(c,vec3(-6.6+float(i)*6.,-17.2,3.2),vec3(-6.+float(i)*6.,-17.2,3.2),2.1,2.1,.1).x,BLACK);}
 else w=ribs(w,c,vec3(-3.,-17.2,3.),3.8,1.,2.,.4);
 w.x=max(w.x,-(hole-1.7));o=U(o,w);
 {float f=rect(c.xy-vec2(-2.,17.8),vec2(4.6,2.3),.7);f=max(f,-(hole-1.9));o=U(o,plate(f,p.z-2.2,2.4,.8),STEEL,.2);o=U(o,box(c-vec3(-2.,18.2,4.6),vec3(2.4,.45,.6),.2),BLACK);}
 return o;}
