// 88 88
// a drop box comes down on its parachute. Charging, it hangs in the dark; full, the white cloth is lit and the box glows
vec3 spill(vec3 p,vec3 n){vec2 c=p.xy-44.;float l=length(c);if(l>33.)return vec3(0);vec3 d=vec3(44.,60.,16.)-p;return vec3(1.,.62,.16)*1.1*sat(dot(n,normalize(d))*.8+.5)*exp(-length(d)/11.);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy),a=atan(c.x,-c.y);vec3 o=surround(FAR,c);if(l>33.)return o;
 o=U(o,abs(c.z+13.)-.5,PLASMA,20.35+.65*smoothstep(4.,31.,length(c.xy-vec2(0.,12.))));
 // the cloth: eight ribs, its edge in bows
 {vec3 q=c-vec3(0.,-4.6,0.);float g=atan(q.x,q.z+1e-4),s=6.28318/12.,b=abs(fract(g/s)-.5)*2.;vec3 e=q/vec3(25.,21.,18.);float r=length(e),f=(r-1.+.055*(1.-b*b)*smoothstep(-.95,-.1,e.y))*17.;f=max(f,q.y-1.6+3.4*b*b*-1.+1.4);f=max(f,-(length((q-vec3(0.,3.,0.))/vec3(23.4,20.,16.6))-1.)*16.);o=U(o,f*.6,CLOTH,b>.93?1.:0.);}
 // the ropes, the box
 for(int i=0;i<5;i++){float x=-22.+float(i)*11.;o=U(o,bar(c,vec3(x,-4.6-(2.-abs(float(i)-2.))*.2,8.-abs(x)*.3),vec3(x*.10,11.4,4.),.42,.42),CREAM,.25);}
 return crate(o,turned(c-vec3(0.,19.2,4.),-.50,.66),7.6,0.,0.);}
