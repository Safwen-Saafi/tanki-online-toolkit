// 44 44
#ifndef SEED
#define SEED 0.
#endif
// dark green armour with cut corners and a steel rim round the glass; black plates on two opposite corners
vec3 map(vec3 p){
 vec2 q=p.xy-22.;float hole=rect(q,vec2(13.7),2.6),d=cut(q,vec2(19.4),7.5);float s0=mod(SEED,2.)<.5?1.:-1.,k=mod(SEED,3.);vec2 c=vec2(q.x*s0,q.y);
 float b=smax(plate(d,p.z,3.,1.4),-(hole-1.),.4);vec2 e=vec2(q.x*s0,-q.y);b=groove(b,abs(e.x-e.y)-13.,p.z-2.9,.3,e.x+e.y>0.||true?.8:.01);
 float v=k<.5?abs(q.x):abs(q.y),z=k<.5?abs(q.y)-16.9:abs(q.x)-16.9;float n=clamp(floor(v/3.+.5),0.,1.),sl=rect(vec2(z,v-n*3.),vec2(.95,.75),.2);if(k<1.5)b=smax(b,-max(sl,1.8-p.z),.25);vec3 o=vec3(b,PAINT,0.);if(k<1.5)o=U(o,max(sl-.2,abs(p.z-1.2)-.5),BLACK);
 o=U(o,plate(abs(hole-1.05)-.95,p.z-1.8,1.7,.5),STEEL,.05);o=U(o,hollow(max(p.z+2.,hole-1.)));
 // the two black plates
 if(c.x+c.y<0.)c=-c;float x=c.x+c.y,y=abs(c.x-c.y);float f=max(max(c.x,c.y)-20.8,max(-x+27.,x-36.6)*.7071);f=max(f,(y-21.+max(0.,30.-x)*.0)*.7071);f=max(f,-(hole-2.2));float g=dome(f,p.z-1.8,3.2,1.5);g=groove(g,(y-9.)*.7071,p.z-4.8,.28,.8);o=U(o,g,CAST);
 if(k>1.5)o=U(o,plate(max(abs(x-32.6)*.7071-.8,y*.7071-3.2),p.z-3.2,2.6,.4),LAMP,1.);else o=screw(o,vec3(x*.7071,y*.7071,p.z),vec3(23.,0.,4.8),1.1,.7);
 o=screw(o,vec3(abs(e.x+e.y)*.7071,abs(e.x-e.y)*.7071,p.z),vec3(20.9,0.,2.9),1.05,1.+SEED);
 return o;}
