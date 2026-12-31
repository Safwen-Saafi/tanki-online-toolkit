// 44 44
#ifndef SEED
#define SEED 0.
#endif
// a painted door with cut corners and a slanted stripe, dark alloy round the glass. One of three things on it: a headlight, slits, a brake light
vec3 map(vec3 p){
 vec2 q=p.xy-22.;float hole=rect(q,vec2(13.7),2.6);float s0=SEED<2.5?1.:-1.,k=mod(SEED,3.);vec3 o=FAR,c=vec3(q.x*s0,q.y,p.z);
 float d=max(rect(q,vec2(19.4),2.),(abs(q.x)+abs(q.y)-32.4)*.7071);o=U(o,smax(plate(d,p.z,3.,1.3),-(hole-1.),.4),PAINT,livery((c.x+c.y)*.7071-20.2,1.2)>0.?livery((c.x+c.y)*.7071-20.2,1.2):livery((c.x+c.y)*.7071+20.2,1.2));
 o=U(o,length(vec2(max(abs(hole-1.1)-.35,0.),(p.z-3.)*.8))-1.25,CAST);o=U(o,hollow(max(p.z+2.,hole-1.)));
 vec3 w=FAR;
 if(k<.5)w=eye(w,c,vec3(4.6,-17.2,3.6),0.,vec2(7.,1.3),2.);
 else if(k<1.5){w=vent(w,c,vec3(4.,-17.2,3.8),3.4,1.4,2.);}
 else w=eye(w,c,vec3(4.6,-17.2,3.6),0.,vec2(7.,1.3),1.);
 w.x=max(w.x,-(hole-1.7));o=U(o,w);o=bolt(o,vec3(abs(q.x),q.y,p.z),vec3(17.2,0.,3.4),1.4);
 return o;}
