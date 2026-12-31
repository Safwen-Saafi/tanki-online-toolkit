// 44 44
#ifndef SEED
#define SEED 0.
#endif
// olive leather, a copper boss with a brass rivet on each corner, a brass ring round the glass. One of three things on it: a cog wheel, a steam pipe, a gauge
vec3 map(vec3 p){
 vec2 q=p.xy-22.;float hole=rect(q,vec2(13.7),2.6);float s0=SEED<2.5?1.:-1.,k=mod(SEED,3.);vec3 o=FAR,c=vec3(q.x*s0,q.y,p.z);
 float d=rect(q,vec2(18.7),4.);o=U(o,smax(plate(d,p.z,2.8,1.2),-(hole-1.),.4),PAINT);o=U(o,bead(abs(d+.8)-.85,.85,p.z-2.5),GOLD);
 float b=length(abs(q)-vec2(16.))-4.6;o=U(o,dome(max(b,-(hole-2.)),p.z-2.2,2.8,1.4),CAST);o=rivet(o,vec3(abs(q),p.z),vec3(16.6,16.6,4.9),1.35,GOLD);
 o=U(o,length(vec2(max(abs(hole-1.1)-.2,0.),(p.z-3.)*.8))-1.15,GOLD);o=U(o,hollow(max(p.z+2.,hole-1.)));
 vec3 w=FAR;
 if(k<.5){w=wheel(w,c-vec3(14.6,14.6,5.),7.2,12.,1.9,4.,.25,STEEL,.0,1.);}
 else if(k<1.5){vec3 A=vec3(-10.,-18.6,4.),B=vec3(13.,-18.6,4.),C=vec3(18.6,-13.,4.),D=vec3(18.6,9.,4.);w=pipe(w,c,A,B,2.1,CAST,0.);w=U(w,bar(c,B,C,2.1,2.1),CAST);w=pipe(w,c,C,D,2.1,CAST,0.);w=band(w,c,A,B,.03,2.8,1.1,GOLD);w=band(w,c,A,B,.95,2.8,1.1,GOLD);w=band(w,c,C,D,.05,2.8,1.1,GOLD);w=band(w,c,C,D,.97,2.8,1.1,GOLD);}
 else{w=dial(w,c-vec3(-14.8,-14.8,4.8),6.8,.6);}
 w.x=max(w.x,-(hole-1.7));o=U(o,w);
 return o;}
