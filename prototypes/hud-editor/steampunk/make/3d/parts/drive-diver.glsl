// 88 88
// the helmet of a diver: a brass ball with a barred window in front, one on each side and one on top, a collar with bolts, a valve in every corner. Charged, light fills the helmet
const vec3 WIN=vec3(0.,-2.5,17.);
vec3 spill(vec3 p,vec3 n){vec3 d=vec3(44.,41.5,23.)-p;float q=length(d);if(length(p.xy-44.)>33.)return vec3(0);return vec3(1.,.52,.10)*1.5*sat(dot(n,d/q)*.8+.25)*exp(-q/6.);}
vec3 window_(vec3 o,vec3 g,float R,float n){float r=length(g.xy);if(r>R+4.||abs(g.z)>9.)return U(o,max(r-R-2.4,abs(g.z)-7.),GUARD);o=U(o,rod(g,vec3(0.,0.,-6.),vec3(0.,0.,1.6),R+1.9,R+1.4,.5).x,CAST);o=U(o,length(vec2(r-R-.2,(g.z-2.)*.8))-1.4,GOLD);o=U(o,max(r-R,abs(g.z-1.7)-.7),PLASMA,.30*r/R);
 float a=atan(g.y,g.x),q=6.28318/n,k=(fract(a/q+.5)-.5)*q;o=rivet(o,vec3(cos(k)*r,sin(k)*r,g.z),vec3(R+.4,0.,3.4),.9,STEEL);float w=R>8.?R*.34:0.,x=abs(abs(g.x)-w),y=abs(g.y);return U(o,max(bead(min(x,y)-.8,.8,g.z-3.),r-R),STEEL,.2);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 s=vec3(abs(c.x),c.yz),o=port(FAR,c,CAST,8.,STEEL);vec2 k=abs(c.xy);
 o=valve(o,vec3(k-36.4,c.z-3.),5.6,4.,.4);
 o=U(o,max(c.z+9.,l-32.),PLASMA,10.+smoothstep(12.,31.,l));if(l<33.){
 o=U(o,smax(egg(c-vec3(0.,27.,-3.),vec3(30.,12.,14.)),l-31.6,.4),CAST);{float x=clamp(floor(c.x/7.2+.5),-3.,3.)*7.2;o=rivet(o,c,vec3(x,23.4+x*x*.006,10.4-x*x*.011),1.4,GOLD);}
 o=U(o,ball((c-vec3(0.,-3.5,-3.))*vec3(1.,1.,1.),21.4),GOLD);
 o=U(o,length(vec2(length(c.xz*vec2(1.,1.15))-16.4,c.y-16.8))-2.2,GOLD);o=U(o,length(vec2(length(c.xz*vec2(1.,1.15))-17.4,c.y-20.2))-1.7,CAST);
 o=window_(o,c-WIN,10.6,8.);
 {vec3 g=s-vec3(17.6,-3.5,7.);g.xz=rot(-1.05)*g.xz;o=window_(o,g,5.4,6.);}
 {vec3 g=c-vec3(0.,-20.5,9.5);g.yz=rot(1.0)*g.yz;o=window_(o,g,4.8,6.);}
 {vec2 h=curve(c,vec3(-15.,9.,8.),vec3(-24.,14.,10.),vec3(-23.,26.,8.));o=U(o,(h.x-2.3-.35*cos(h.y*48.))*.8,STEEL,.3);}
 }return o;}
