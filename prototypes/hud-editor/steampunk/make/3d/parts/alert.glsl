// 72 72
// an alarm on a boiler: a red porthole in a brass ring with six clamps, a cog wheel behind it, a brass bell on top
vec3 map(vec3 p){vec3 o=FAR,c=p-vec3(36.,37.,0.);float l=length(c.xy),a=atan(c.x,-c.y);
 o=U(o,smax(plate(cog(c.xy,33.4,22.,3.6),p.z,2.6,.8),21.-l,.3),STEEL,.1);o=U(o,plate(abs(l-25.4)-3.4,p.z-1.8,2.6,1.),CAST);
 o=U(o,length(vec2(max(abs(l-21.4)-.5,0.),(p.z-4.)*.85))-1.7,GOLD);
 {float t=1.-sat((21.-l)/9.);o=U(o,max(l-21.,(p.z-1.6-2.2*sqrt(max(1.-t*t,0.)))*.8),TINT);}
 {float s=1.0472,b=mod(a,s)-s*.5;vec3 e=vec3(sin(b)*l,cos(b)*l,p.z);o=U(o,box(e-vec3(0.,24.8,5.),vec3(1.9,5.,1.3),.7),GOLD);o=rivet(o,e,vec3(0.,27.6,6.2),1.5,CAST);}
 // the bell
 {vec3 b=vec3(abs(p.x-36.),p.y,p.z-7.);float w=mix(3.2,9.6,smoothstep(2.,12.6,p.y))-.0;float d=max(max(b.x-w,2.-p.y),p.y-13.2);o=U(o,smax(length(vec2(b.x*.55,b.z))-w*.55,max(2.-p.y,p.y-12.6),.8)*.8,GOLD);o=U(o,rod(b,vec3(-9.6,13.,0.),vec3(9.6,13.,0.),1.5,1.5,.6).x,GOLD);o=rivet(o,b,vec3(0.,1.6,0.),1.7,CAST);o=rivet(o,b,vec3(0.,15.4,1.),2.,CAST);}
 return o;}
