// 44 44
#ifndef SEED
#define SEED 0.
#endif
// a white kitten holds the glass with both paws: two ears on top, a candy ring in the colour of the supply. One in three has an apricot patch, one has stripes
vec3 map(vec3 p){
 vec2 q=p.xy-22.;float hole=rect(q,vec2(13.7),2.6);vec3 o=FAR,s=vec3(abs(q.x),q.y,p.z);float k=mod(SEED,3.);
 float w=0.;if(k>.5&&k<1.5){float t=length((q-vec2(14.,-13.))*vec2(1.,.9))-10.4+.8*sin(q.y*1.1);w=2.+smoothstep(.3,-.3,t);if(t>.3)w=0.;}
 if(k>1.5){float t=min(cap2(q,vec2(0.,-21.),vec2(0.,-16.6),1.3,.6),cap2(s.xy,vec2(4.2,-20.6),vec2(3.8,-16.8),1.1,.5));w=t<.3?2.+smoothstep(.3,-.3,t):0.;}
 {vec3 e=ear(FAR,s-vec3(0.,0.,2.6),vec2(5.4,-15.4),vec2(17.8,-5.6),vec2(17.2,-19.9),1.3,3.4,FUR,k>.5&&k<1.5&&q.x>0.?3.:0.);e.x=smax(e.x,-(hole-1.9),.3);o=U(o,e.x,e.y,e.z);}
 float d=rect(q-vec2(0.,.4),vec2(19.4,18.4),7.4);o=U(o,smax(puff(d,p.z,4.6,4.4),-(hole-1.),.4),FUR,w);
 o=U(o,length(vec2(max(abs(hole-1.7)-.7,0.),(p.z-3.8)*.8))-1.35,CANDY,5.);o=U(o,hollow(max(p.z+2.,hole-1.)));
 return mitt(o,s,vec3(9.4,17.6,4.6),3.9,0.,0.);}
