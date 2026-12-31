// 72 72
// the brake of a race car: a drilled steel disc round the red glass, a painted clamp on top, an alloy ring outside
vec3 map(vec3 p){vec3 o=FAR,c=p-vec3(36.,37.,0.);float l=length(c.xy),a=atan(c.x,-c.y);
 float d=abs(l-27.)-5.6;{float s=6.28318/18.,b=mod(a,s)-s*.5;vec2 q=vec2(sin(b)*l,cos(b)*l);d=smax(d,-(length(q-vec2(0.,28.))-1.75),.2);}o=U(o,plate(d,p.z,2.2,.7),STEEL,.05);o=U(o,max(l-32.,abs(p.z+1.8)-.6),BLACK);
 o=U(o,length(vec2(max(abs(l-21.4)-.5,0.),(p.z-3.4)*.85))-1.7,CHROME);
 {float t=1.-sat((21.-l)/9.);o=U(o,max(l-21.,(p.z-1.6-2.2*sqrt(max(1.-t*t,0.)))*.8),TINT);}
 {float b=abs(a),e=max(max(abs(l-28.6)-6.4,(b-.62)*l),21.8-l);o=panel(o,e,p.z-2.6,3.6,1.6,livery((b-.40)*28.,1.2));vec3 q=vec3(abs(p.x-36.),p.yz);o=bolt(o,q,vec3(15.4,13.2,5.6),1.6);o=U(o,box(q-vec3(0.,7.8,6.),vec3(6.4,1.5,.8),.5),BLACK);}
 {float b=abs(abs(atan(c.x,c.y))-.80),e=max(max(abs(l-28.4)-5.4,(b-.20)*l),22.4-l);o=U(o,plate(e,p.z-2.,3.2,1.2),PAINT);vec3 q=vec3(abs(c.x),c.yz);o=bolt(o,q,vec3(20.4,19.8,5.),1.7);}
 return o;}
