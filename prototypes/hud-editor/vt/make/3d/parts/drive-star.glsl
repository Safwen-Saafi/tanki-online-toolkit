// 88 88
// a veteran's medal: a brass star with five points on a dark dish, its rays pressed in the steel. Full, lamps burn between its points
vec3 spill(vec3 p,vec3 n){vec2 c=p.xy-44.;float l=length(c);if(l>33.)return vec3(0);float a=atan(c.x,-c.y),s=1.25664,k=(floor(a/s)+.5)*s;vec3 d=vec3(44.+sin(k)*24.,44.-cos(k)*24.,4.)-p;return vec3(1.,.55,.14)*1.5*sat(dot(n,normalize(d))*.8+.35)*exp(-length(d)/8.);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy),a=atan(c.x,-c.y);vec3 o=surround(FAR,c);if(l>33.)return o;
 {float s=6.28318/40.,k=abs(fract(a/s+.5)-.5)*s*l;o=U(o,max(l-32.,abs(c.z+3.-.8*smoothstep(1.6,.2,k)*smoothstep(8.,24.,l))-1.),STEEL,.6);}
 float s=1.25664,b=a-floor(a/s+.5)*s;vec2 q=vec2(abs(sin(b))*l,cos(b)*l);
 {vec2 A=vec2(0.,29.5),B=vec2(sin(.62832),cos(.62832))*12.6;vec2 e=normalize(B-A);float d=dot(q-A,vec2(e.y,-e.x)*-1.);d=dot(q-A,vec2(-e.y,e.x));o=U(o,plate(d-1.,c.z-.6,1.8,.7),STEEL,.3);float h=sat(-d/6.)*5.4;o=U(o,max(d+.6,(c.z-2.2-h)*.62),GOLD);}
 {float b2=(fract(a/s)-.5)*s;vec3 g=vec3(sin(b2)*l,cos(b2)*l,c.z);o=U(o,plate(rect(g.xy-vec2(0.,25.4),vec2(4.4,3.),1.4),g.z,2.2,.8),CAST);o=U(o,egg(g-vec3(0.,25.4,2.2),vec3(3.2,1.9,1.4)),awake>.5?LAMP:BLACK,1.);}
 o=U(o,plate(l-8.4,c.z-6.6,1.8,.9),STEEL);o=U(o,plate(l-6.8,c.z-7.2,2.,.7),PAINT);{vec2 m=vec2(abs(c.x),c.y);for(int i=0;i<2;i++)o=U(o,plate(max(abs(m.y+m.x*.5-1.-float(i)*3.+1.)-.75,m.x-3.6),c.z-9.,1.,.3),CREAM);}
 return o;}
