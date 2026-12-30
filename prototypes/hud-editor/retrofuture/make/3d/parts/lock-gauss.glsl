// 108 108
// the front of a jet engine, open in the middle: two chrome rings, blades between them, six lamps
vec3 map(vec3 p){vec3 c=p-vec3(54,54,0);float l=length(c.xy);vec3 o=FAR;if(l<24.)return vec3(24.-l+3.,GUARD,0.);
 o=U(o,length(vec2(l-31.,c.z-.8))-1.45,CHROME);o=U(o,length(vec2(max(abs(l-47.4)-.8,0.),c.z*.9))-1.7,CHROME);
 float s=6.28318/18.,a=atan(c.x,-c.y),d=1e3;for(int i=-1;i<=1;i++){float k=floor(a/s+.5)+float(i),b=a-k*s-.34*pow((l-31.)/16.,1.4);b=mod(b+3.14159,6.28318)-3.14159;vec2 q=rot(.62)*vec2(b*l,c.z);d=min(d,rect(q,vec2(s*l*.36,.5),.35));}
 o=U(o,max(d,max(l-46.6,31.5-l))*.7,STEEL,.1);
 float s6=1.0472,k6=floor(a/s6+.5),b6=a-k6*s6;vec3 g=vec3(sin(b6)*l,cos(b6)*l,c.z);o=lamp(o,g,vec3(0,47.4,1.8),vec3(0,0,1),2.9,2.8,0.);
 float b3=mod(a,s6)-s6*.5;vec3 h=vec3(sin(b3)*l,cos(b3)*l,c.z);float t=quad(vec2(abs(h.x),h.y),vec2(-.1,26.8),vec2(3.6,34.),vec2(3.6,37.),vec2(-.1,37.));o=U(o,thick(t,h.z-1.4,1.8,.9),PAINT);
 float f=quad(vec2(abs(h.x),h.y),vec2(-.1,53.8),vec2(7.,46.),vec2(7.,44.),vec2(-.1,44.));o=U(o,thick(f,h.z-.2,2.4,1.2),PAINT);return o;}
