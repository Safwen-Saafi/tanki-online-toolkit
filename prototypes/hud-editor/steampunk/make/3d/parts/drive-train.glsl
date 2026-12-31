// 88 88
// a steam train that comes at you: the round front of its boiler with a big lamp, a brass bell and chimney, two side lamps, buffers and an iron plough. Charged, its lamps are on
vec3 from_(vec3 p,vec3 n,vec3 at,float r){vec3 d=at-p;float q=length(d);return vec3(1.,.62,.18)*sat(dot(n,d/q)*.8+.25)*exp(-q/r);}
vec3 spill(vec3 p,vec3 n){vec3 s=vec3(abs(p.x-44.),p.y-44.,p.z),m=vec3(p.x>44.?n.x:-n.x,n.yz);if(length(s.xy)>33.)return vec3(0);return 1.7*from_(s,m,vec3(0.,-8.,20.),6.)+1.2*from_(s,m,vec3(19.,10.,12.),3.2);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 s=vec3(abs(c.x),c.yz),o=surround(FAR,c);if(l>33.)return o;
 o=U(o,max(c.z+9.,l-32.),PLASMA,10.+smoothstep(12.,31.,l));
 vec2 b=c.xy-vec2(0.,-4.6);float r=length(b),a=atan(b.x,-b.y);
 // the chimney and the bell
 o=U(o,rod(c,vec3(0.,-23.,-3.),vec3(0.,-31.,-3.),5.4,7.4,.6).x,CAST);
 // the boiler's front
 o=U(o,plate(r-20.6,c.z,4.,1.2),STEEL,.35);o=U(o,length(vec2(r-20.,(c.z-3.4)*.9))-1.5,GOLD);{float q=6.28318/18.,k=mod(a+q*.5,q)-q*.5;o=rivet(o,vec3(sin(k)*r,cos(k)*r,c.z),vec3(0.,17.2,4.4),1.,GOLD);}
 o=U(o,egg(vec3(b,c.z-3.),vec3(15.4,15.4,5.)),STEEL,.1);o=U(o,length(vec2(r-14.8,(c.z-4.)*.9))-.9,CAST);
 {float y=abs(b.y)-0.;o=U(o,smax(egg(vec3(b,c.z-3.),vec3(16.2,16.2,5.9)),abs(abs(b.y-9.)-.0)-1.7,.4),CAST);}
 // the big lamp
 {vec3 g=c-vec3(0.,-8.6,8.6);float q=length(g.xy);o=U(o,rod(g,vec3(0.,0.,-6.),vec3(0.,0.,3.),9.,10.2,.6).x,CAST);o=U(o,length(vec2(q-9.2,(g.z-3.4)*.85))-1.5,GOLD);o=U(o,egg(g-vec3(0.,0.,3.2),vec3(8.4,8.4,2.6)),LIT,1.);}
 // side lamps, buffers and the beam
 o=U(o,box(c-vec3(0.,15.6,2.),vec3(25.,3.,4.),1.),CAST);{vec3 g=s-vec3(20.6,8.4,6.);o=U(o,length(vec2(length(g.xy)-3.7,g.z-1.6))-.95,GOLD);o=U(o,rod(g,vec3(0.,0.,-5.),vec3(0.,0.,1.),4.,4.,.5).x,CAST);o=U(o,egg(g-vec3(0.,0.,1.2),vec3(3.3,3.3,1.4)),LIT,1.);}
 {vec3 g=s-vec3(12.6,15.6,9.6);o=U(o,rod(g,vec3(0.,0.,-4.),vec3(0.,0.,0.),2.,2.,.3).x,STEEL);o=U(o,rod(g,vec3(0.,0.,0.),vec3(0.,0.,1.6),4.2,4.2,.7).x,GOLD);}
 // the plough
 {float y=sat((c.y-19.)/11.),w=mix(19.,8.,y);float z=c.z-6.+3.5*y-2.6*(1.-s.x/20.);float k=s.x/w*5.,x=(fract(k)-.5)*w/5.;o=U(o,max(max(bead(abs(x)-1.05,1.05,z),max(s.x-w,18.6-c.y)),l-31.4)*.8,STEEL);o=U(o,max(max(length(vec2(c.y-19.4,z))-1.4,s.x-20.),0.-9.),GOLD);o=U(o,max(length(vec2(c.y-29.4,z))-1.3,s.x-9.6),GOLD);}
 return o;}
