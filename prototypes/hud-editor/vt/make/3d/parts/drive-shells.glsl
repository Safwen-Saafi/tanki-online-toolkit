// 88 88
// a drum of six shells, seen from the front. Full, all their noses glow
vec3 spill(vec3 p,vec3 n){vec2 c=p.xy-44.;float l=length(c);if(l>33.)return vec3(0);float s=1.0472,a=atan(c.x,-c.y),k=(floor(a/s+.5))*s;vec3 d=vec3(44.+sin(k)*19.4,44.-cos(k)*19.4,9.)-p;return vec3(1.,.42,.06)*1.1*sat(dot(n,normalize(d))*.8+.35)*exp(-length(d)/5.);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 o=surround(FAR,c);if(l>33.)return o;
 float s=1.0472,a=atan(c.x,-c.y),b=a-floor(a/s+.5)*s;vec2 q=vec2(sin(b)*l,cos(b)*l)-vec2(0.,19.4);float r=length(q);
 o=U(o,smax(plate(l-31.8,c.z,3.,1.4),9.4-r,.5),STEEL,.35);o=U(o,max(l-32.,abs(c.z+5.)-.6),BLACK);
 o=U(o,dome(abs(r-8.6)-1.,c.z-1.4,2.6,.8),GOLD);o=U(o,plate(r-7.4,c.z,3.,1.),CAST);{float t=sat(r/6.6);o=U(o,max(r-6.6,(c.z-3.-6.4*sqrt(max(1.-t*t,0.)))*.6),awake>.5&&r<4.4?LAMP:PAINT,awake>.5&&r<4.4?1.:(abs(r-5.4)<.5?1.:0.));}
 o=U(o,plate(l-7.4,c.z-1.6,3.4,1.6),PAINT);o=bolt(o,c,vec3(0,0,4.6),4.);{float b2=(fract(a/s)-.5)*s;o=bolt(o,vec3(sin(b2)*l,cos(b2)*l,c.z),vec3(0.,28.,2.8),1.6);}
 return o;}
