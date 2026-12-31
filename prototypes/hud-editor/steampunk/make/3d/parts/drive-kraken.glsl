// 88 88
// an octopus of copper that holds the ring: its arms are jointed pipes with brass bands, four of them reach out over the ring into the corners. Charged, its eyes and the window in its head burn
const vec3 EYE=vec3(8.4,1.6,11.);
vec3 from_(vec3 p,vec3 n,vec3 at,float r){vec3 d=at-p;float q=length(d);return vec3(1.,.46,.08)*sat(dot(n,d/q)*.8+.25)*exp(-q/r);}
vec3 spill(vec3 p,vec3 n){vec3 s=vec3(abs(p.x-44.),p.y-44.,p.z),m=vec3(p.x>44.?n.x:-n.x,n.yz);return 1.5*from_(s,m,EYE+vec3(0,0,5),4.4)+1.1*from_(s,m,vec3(0.,-14.,17.),3.6);}
vec3 arm(vec3 o,vec3 s,vec3 A,vec3 B,vec3 C,float ra,float rb,float n){vec2 k=curve(s,A,B,C);float t=k.y*n,f=fract(t),r=mix(ra,rb,k.y);bool b=f<.26;return U(o,(k.x-r*(b?1.13:1.-.10*cos((f-.63)*8.)))*.8,b?GOLD:CAST);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 s=vec3(abs(c.x),c.yz),o=port(FAR,c,STEEL,20.,GOLD);
 o=U(o,max(c.z+9.,l-32.),PLASMA,10.+smoothstep(12.,31.,l));
 o=arm(o,s,vec3(9.,5.,2.),vec3(27.,8.,5.),vec3(27.,-13.,4.),5.2,3.8,6.);o=arm(o,s,vec3(27.,-13.,4.),vec3(27.,-30.,5.),vec3(39.4,-37.,4.),3.8,1.5,6.);
 o=arm(o,s,vec3(6.5,10.,3.),vec3(12.,25.,6.),vec3(25.,24.,5.),4.8,3.6,5.);o=arm(o,s,vec3(25.,24.,5.),vec3(36.,24.,5.),vec3(38.6,39.,4.),3.6,1.5,5.);
 if(l<33.){
 o=arm(o,s,vec3(2.6,11.,6.),vec3(2.5,30.,8.),vec3(13.,28.6,3.),4.,1.5,6.);
 o=arm(o,s,vec3(8.,8.,1.),vec3(24.,14.,-2.),vec3(28.,3.,-3.),4.,2.,5.);
 float f=egg(c-vec3(0.,-10.6,0.),vec3(15.6+.10*c.y,17.4,13.));f=smin(f,egg(c-vec3(0.,5.6,3.),vec3(12.4,8.6,9.)),5.);float w=abs(abs(c.x)-7.4-.10*c.y*step(c.y,0.));
 o=U(o,groove(f*.9,s.x-(9.6*sqrt(sat(1.-pow((c.y+10.6)/17.4,2.)))),abs(f),.5,.5),CAST);
 {float y=(floor((c.y+22.)/4.4)+.5)*4.4-22.;float q=1.-pow((y+10.6)/17.4,2.);if(q>.12&&y<-3.){float x=11.8*sqrt(q),z=13.*sqrt(max(q-pow(x/(15.6+.1*y),2.),0.));o=rivet(o,s,vec3(x,y,z),.95,GOLD);}}
 {vec3 g=c-vec3(0.,-14.,12.4);float r=length(g.xy);o=U(o,length(vec2(r-6.,(g.z-.4)*.85))-1.5,GOLD);o=U(o,egg(g,vec3(5.4,5.4,1.6)),LIT,1.);o=U(o,max(bead(min(abs(g.x),abs(g.y))-.6,.6,g.z-1.5),r-5.6),STEEL);}
 {vec3 g=s-EYE;float r=length(g.xy);o=U(o,rod(g,vec3(-.6,0.,-6.),vec3(0.,0.,.6),7.4,6.6,.6).x,CAST,.4);o=U(o,length(vec2(r-5.6,(g.z-1.)*.8))-1.3,GOLD);o=U(o,egg(g-vec3(0.,0.,.2),vec3(4.8,4.8,2.2)),LIT,1.);o=U(o,egg(g-vec3(0.,0.,2.),vec3(1.2,3.4,1.)),BLACK);
  o=U(o,plate(max(r-7.,3.1-dot(g.xy,vec2(-.52,-.854))),g.z-2.6,1.5,.8),CAST);}
 }return o;}
