// 72 72
// the ring of a turret round the red glass: dark steel with bolts, an armoured hood with ridges and a worn stripe on top, two steel clamps below
vec3 map(vec3 p){vec3 o=FAR,c=p-vec3(36.,37.,0.);float l=length(c.xy),a=atan(c.x,-c.y);
 o=U(o,plate(abs(l-27.)-5.6,p.z,2.4,1.),STEEL,.35);{float s=6.28318/16.,b=(fract(a/s)-.5)*s;o=bolt(o,vec3(sin(b)*l,cos(b)*l,p.z),vec3(0.,28.4,2.6),1.8);}
 o=U(o,length(vec2(max(abs(l-21.4)-.5,0.),(p.z-3.4)*.85))-1.7,CAST);
 {float t=1.-sat((21.-l)/9.);o=U(o,max(l-21.,(p.z-1.6-2.2*sqrt(max(1.-t*t,0.)))*.8),TINT);}
 {float b=abs(a),e=max(max(abs(l-28.2)-6.8,(b-.70)*l),21.4-l);o=U(o,dome(e,p.z-2.6,4.,1.8),PAINT,livery((b-.50)*28.,1.3));o=ribs(o,vec3(c.x,c.y+28.6+c.x*c.x*.016,p.z),vec3(0.,0.,6.2),4.2,2.9,2.,0.);}
 {float b=abs(abs(atan(c.x,c.y))-.80),e=max(max(abs(l-28.4)-5.4,(b-.20)*l),22.4-l);o=U(o,plate(e,p.z-2.,3.2,1.2),STEEL,.05);vec3 q=vec3(abs(c.x),c.yz);o=bolt(o,q,vec3(20.4,19.8,5.),2.);}
 return o;}
