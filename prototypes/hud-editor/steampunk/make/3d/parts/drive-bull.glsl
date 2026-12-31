// 88 88
// a bull of copper and brass: ivory horns that reach out over the ring, slanted eyes, a brass nose with a ring in it, a wheel on its forehead. Charged, its eyes and nostrils burn
const vec3 EYE=vec3(9.8,-2.4,10.),NOSE=vec3(4.5,17.,15.2);
vec3 from_(vec3 p,vec3 n,vec3 at,float r){vec3 d=at-p;float q=length(d);return vec3(1.,.40,.07)*sat(dot(n,d/q)*.8+.25)*exp(-q/r);}
vec3 spill(vec3 p,vec3 n){vec3 s=vec3(abs(p.x-44.),p.y-44.,p.z),m=vec3(p.x>44.?n.x:-n.x,n.yz);return 1.6*from_(s,m,EYE+vec3(0,0,5),3.6)+1.5*from_(s,m,NOSE+vec3(0,2,4),3.6);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 s=vec3(abs(c.x),c.yz),o=port(FAR,c,STEEL,16.,GOLD);
 if(c.y>0.)o=wheel(o,vec3(s.xy-36.2,c.z-1.6),7.4,12.,1.9,4.,.16,GOLD,0.,0.);
 o=U(o,max(c.z+9.,l-32.),PLASMA,10.+smoothstep(12.,31.,l));
 {vec2 k=curve(s,vec3(9.,-14.,2.),vec3(33.,-13.,2.),vec3(36.8,-39.5,6.));float t=k.y,r=mix(5.8,.8,pow(t,.85));bool brass=t<.24||t>.84;o=U(o,(k.x-r-(brass?.5*smoothstep(.0,.02,min(abs(t-.24),abs(t-.84))):.22*cos(t*85.)*(1.-t)))*.8,brass?GOLD:CREAM,brass?0.:-1.-.20*smoothstep(.2,.9,-cos(t*85.)));}
 o=blade(o,s-vec3(0,0,2.),vec2(12.,-6.),vec2(28.5,-1.),4.2,3.4,CAST);
 float f=egg(c-vec3(0.,-7.,0.),vec3(14.6,13.6,11.5));f=smin(f,bar(c,vec3(0.,-3.,3.),vec3(0.,14.,8.),10.6,8.8),5.);o=U(o,f,CAST);
 o=U(o,egg(s-vec3(8.4,9.5,1.),vec3(6.6,10.5,7.)),STEEL,.2);
 o=U(o,smax(f-1.1,quad(c.xy,vec2(-6.6,-22.),vec2(-3.,11.),vec2(3.,11.),vec2(6.6,-22.)),.6),GOLD);
 o=rivet(o,c,vec3(0.,1.6,14.6),1.1,STEEL);o=rivet(o,c,vec3(0.,6.4,16.4),1.1,STEEL);
 o=wheel(o,c-vec3(0.,-9.6,12.8),6.9,12.,1.7,5.,.2,GOLD,0.,1.);
 o=U(o,egg(c-vec3(0.,17.2,9.5),vec3(11.,7.4,7.6)),GOLD);
 {vec3 g=s-NOSE;g.xy=rot(.35)*g.xy;float r=length(g.xy*vec2(1.,1.3));o=U(o,length(vec2(r-2.7,g.z))-.85,STEEL);o=U(o,egg(g,vec3(2.6,2.0,1.3)),LIT,3.);}
 {vec3 g=c-vec3(0.,24.2,15.6);o=U(o,length(vec2(length(g.xy)-5.2,g.z))-1.3,GOLD);}
 {vec3 g=s-EYE;g.xy=rot(-.38)*g.xy;float r=length(g.xy*vec2(1.,1.25));o=U(o,length(vec2(r-5.5,g.z*.8))-1.2,STEEL,.4);o=U(o,egg(g,vec3(5.3,4.1,2.4)),LIT,1.);}
 o=U(o,bar(s,vec3(3.6,-5.8,13.8),vec3(16.6,-11.6,8.),2.3,1.9),CAST);
 return o;}
