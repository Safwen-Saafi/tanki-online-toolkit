// 88 88
// a skull in a leather top hat with a cog on it, one eye behind a brass monocle, two crossed spanners behind it that reach out into the corners. Charged, its eyes burn and fire shows between its teeth
const vec3 EYE=vec3(6.9,3.2,12.);
vec3 from_(vec3 p,vec3 n,vec3 at,float r){vec3 d=at-p;float q=length(d);return vec3(1.,.42,.07)*sat(dot(n,d/q)*.8+.25)*exp(-q/r);}
vec3 spill(vec3 p,vec3 n){vec3 s=vec3(abs(p.x-44.),p.y-44.,p.z),m=vec3(p.x>44.?n.x:-n.x,n.yz);return 1.4*from_(s,m,EYE+vec3(0,0,3),3.6);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 s=vec3(abs(c.x),c.yz),o=port(FAR,c,STEEL,12.,GOLD);vec2 k=abs(c.xy);
 {float u=(k.x+k.y)*.7071,v=(k.y-k.x)*.7071;vec2 e=vec2(u-50.,v);float d=max(abs(v)-2.5,u-46.),h=length(e)-7.2;h=c.y>0.?max(h,-max(abs(v)-2.7,.0-e.x)):max(h,-hexa(e.yx,3.7));o=U(o,plate(min(d,h),c.z-1.4,2.4,1.),GOLD);o=U(o,groove(plate(d+.0,c.z-1.5,2.4,1.),abs(v)-.9,abs(c.z-3.9),.4,.5),GOLD,.6);}
 o=U(o,max(c.z+9.,l-32.),PLASMA,10.+smoothstep(12.,31.,l));if(l<33.){
 // the hat
 {vec3 h=c-vec3(0.,-19.,-1.);float r=length(h.xz)-(12.6-h.y*.16-.9*sin((h.y+10.)*.16));o=U(o,smax(r,abs(h.y)-10.4,1.2)*.9,PAINT,1.);o=U(o,smax(r-.9,abs(h.y-6.2)-2.4,.5)*.9,CAST);
  vec3 b=c-vec3(0.,-8.4-.0105*c.x*c.x,1.);o=U(o,egg(b,vec3(22.5,2.3,16.))*.75,PAINT,0.);}
 o=wheel(o,c-vec3(-5.6,-15.6,12.4),6.6,12.,1.6,5.,.2,GOLD,0.,0.);o=blade(o,c-vec3(0.,0.,11.),vec2(4.6,-12.),vec2(11.8,-27.),2.6,2.2,GOLD);
 // the skull
 float f=egg(c-vec3(0.,.6,-1.),vec3(16.4,14.6,13.4));f=smin(f,egg(s-vec3(10.4,8.4,4.6),vec3(5.4,4.2,5.6)),3.);f=smin(f,box(c-vec3(0.,14.4,5.),vec3(7.6,5.2,6.),4.),4.);
 f=smax(f,-egg(s-EYE,vec3(5.5,5.7,7.)),1.6);f=smax(f,-egg(vec3(s.x-1.5,s.y-10.6-s.x*.4,s.z-13.),vec3(1.8,3.2,5.)),.8);
 o=U(o,f*.85,CREAM,-1.);o=U(o,egg(s-vec3(6.9,3.2,5.4),vec3(5.6,5.8,3.)),BLACK);
 // its teeth, the lower jaw
 {float x=(fract(s.x/3.+.0)-.5)*3.;vec3 t=vec3(x,c.y,c.z-10.6+s.x*s.x*.035);float in_=s.x-9.;o=U(o,max(box(t-vec3(0.,18.9,0.),vec3(1.32,2.5,1.5),.8),in_),abs(c.x-4.5)<1.5?GOLD:CREAM,abs(c.x-4.5)<1.5?0.:-1.);o=U(o,max(box(t-vec3(0.,24.3,0.),vec3(1.3,2.0,1.4),.8),in_-.4),CREAM,-1.);
  o=U(o,max(box(c-vec3(0.,21.8,6.4),vec3(8.4,3.6,1.),.5),0.-9.),PLASMA,.10+.04*s.x);float j=box(c-vec3(0.,26.6,3.6),vec3(8.8,3.,6.2),2.6);j=smin(j,bar(s,vec3(9.,25.,3.),vec3(12.6,13.6,0.),2.4,2.2),2.);o=U(o,smax(j,l-31.5,.4),CREAM,-1.);}
 o=rivet(o,s,vec3(12.8,13.6,2.6),2.3,GOLD);
 // the eyes: a coal on the left, a lens in a brass ring on the right
 if(c.x<0.)o=U(o,ball(s-vec3(6.7,3.6,8.2),3.1),LIT,1.);
 else{vec3 g=s-vec3(6.9,3.2,12.6);float r=length(g.xy);o=U(o,length(vec2(r-6.1,g.z*.85))-1.35,GOLD);o=U(o,egg(g+vec3(0,0,.6),vec3(5.4,5.4,1.8)),LIT,1.);vec2 h=curve(c,vec3(13.,4.,12.),vec3(19.,8.,8.),vec3(15.6,20.,4.));o=U(o,h.x-.62-.2*cos(h.y*70.),GOLD);}
 }return o;}
