// 88 88
// you look into the old Railgun: two moss rails in a silver muzzle. Charging, it is dark; full, blue light runs between the rails
vec3 spill(vec3 p,vec3 n){vec2 c=p.xy-44.;float l=length(c);if(l>33.)return vec3(0);vec3 d=vec3(44.,44.,3.)-p;return vec3(.10,.72,1.)*2.2*sat(dot(n,normalize(d))*.8+.4)*exp(-length(d)/11.);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy),a=atan(c.x,-c.y);vec3 o=surround(FAR,c);if(l>33.)return o;
 vec3 s=vec3(abs(c.x),abs(c.y),c.z);o=U(o,max(abs(c.z+14.)-.5,l-33.),BLACK);
 {float d=cut(c.xy,vec2(27.4,27.4),10.),i=cut(c.xy,vec2(15.6,20.),6.);o=U(o,smax(plate(d,c.z,4.6,3.),-i,.8),STEEL);o=U(o,smax(plate(d+8.,c.z-3.,3.8,1.4),-(i+1.),.5),STEEL,.35);o=nail(o,s,vec3(20.6,20.6-3.,4.8),1.7,STEEL);o=nail(o,s,vec3(23.4,0.,4.8),1.5,STEEL);}
 {vec3 q=s-vec3(11.6,0.,0.);float d=cut(q.xy,vec2(4.4,15.4),2.);o=U(o,plate(d,c.z-1.,6.,2.2),PAINT);float y=abs(fract(c.y/6.4+.5)-.5)*6.4;o=U(o,max(max(rect(vec2(q.x,y),vec2(1.7,1.7),.4),abs(c.y)-13.),abs(c.z-7.)-.5),awake>.5?LAMP:BLACK,2.);}
 {float r=length(c.xy*vec2(1.,.62));o=U(o,egg(c-vec3(0,0,-1.),vec3(5.4,13.,5.)),awake>.5?LAMP:CAST,2.);}
 return o;}
