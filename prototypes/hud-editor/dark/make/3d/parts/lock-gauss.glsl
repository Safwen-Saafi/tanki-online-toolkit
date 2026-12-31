// 108 108
// an iris that is open: six black plates in a steel ring, a red lamp between them
vec3 map(vec3 p){vec3 c=p-vec3(54,54,0);float l=length(c.xy);vec3 o=FAR;if(l<24.)return vec3(24.-l+3.,GUARD,0.);
 float a=atan(c.x,-c.y),s=1.0472,k=floor(a/s+.5),b=a-k*s;vec2 q=vec2(sin(b)*l,cos(b)*l);
 float x=hexa(c.yx,33.);float r=plate(abs(l-47.)-2.,c.z,2.6,1.);r=groove(r,abs(abs(q.x)-7.),c.z-2.4,.34,.9);o=U(o,r,STEEL,.15);
 float f=six(q,vec2(-14.,29.4),vec2(15.6,29.4),vec2(17.,32.),vec2(9.,42.),vec2(3.,45.6),vec2(-10.,42.));float w=dome(f,c.z-1.-q.x*.07,3.2,1.6);w=groove(w,q.x+3.-(q.y-36.)*.6,c.z-4.-q.x*.07,.32,.9);o=U(o,w,CAST,mod(k+6.,2.));
 float b3=mod(a,s)-s*.5;vec2 h=vec2(sin(b3)*l,cos(b3)*l);float t=five(vec2(abs(h.x),h.y),vec2(-9.,43.),vec2(4.6,43.),vec2(6.6,48.),vec2(3.,53.6),vec2(-9.,53.6));o=U(o,plate(t,c.z-1.,3.2,1.4),PAINT);o=U(o,plate(rect(h-vec2(0,47.6),vec2(1.3,2.8),.3),c.z-3.,2.4,.4),LAMP,1.);return o;}
