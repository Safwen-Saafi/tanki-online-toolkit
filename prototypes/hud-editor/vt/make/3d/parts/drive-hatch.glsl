// 88 88
// the commander's hatch from above. Charging, it is shut and dark; full, blue light comes out all round the lid and the lamp in its middle burns
vec3 spill(vec3 p,vec3 n){vec2 c=p.xy-44.;float l=length(c);if(l>34.)return vec3(0);vec3 d=vec3(normalize(c+1e-3)*26.4+44.,-1.)-p;return vec3(.08,.72,1.)*1.7*sat(dot(n,normalize(d))*.8+.35)*exp(-length(d)/4.6);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy),a=atan(c.x,-c.y);vec3 o=surround(FAR,c);if(l>33.)return o;
 o=U(o,plate(abs(l-30.)-2.2,c.z,3.,1.),STEEL,.2);o=U(o,max(abs(l-26.6)-1.6,abs(c.z+1.)-.8),awake>.5?LAMP:BLACK,2.);
 o=U(o,dome(l-25.,c.z-1.6,3.6,2.),PAINT,livery(c.y+16.,1.6)*step(6.,abs(c.x)));o=U(o,bead(abs(l-23.8)-.9,.9,c.z-4.),STEEL);
 {vec2 q=rot(.785)*c.xy;q=abs(q);if(q.y>q.x)q=q.yx;float d=max(q.y-4.6+q.x*.10,q.x-19.);o=U(o,dome(d,c.z-3.4,4.6,1.6),PAINT);o=bolt(o,vec3(q,c.z),vec3(16.,0.,7.2),1.8);}
 o=U(o,plate(l-8.4,c.z-5.4,3.4,1.4),STEEL);o=U(o,plate(l-6.,c.z-6.,3.4,.8),BLACK);o=U(o,egg(c-vec3(0,0,8.6),vec3(4.8,4.8,2.2)),LAMP,2.);
 {vec2 e=rot(-.8)*c.xy-vec2(0.,26.);o=U(o,plate(rect(e,vec2(4.6,5.4),1.),c.z-3.,3.,1.),STEEL,.1);o=U(o,box(vec3(e,c.z-6.),vec3(2.6,.7,.6),.3),BLACK);}
 {vec2 e=rot(2.35)*c.xy-vec2(0.,27.);o=U(o,rod(vec3(e,c.z-3.4),vec3(-6.4,0.,0.),vec3(6.4,0.,0.),2.6,2.6,.5).x,STEEL);}
 return o;}
