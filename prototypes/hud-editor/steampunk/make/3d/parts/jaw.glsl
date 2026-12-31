// 396 52
// the frame of the two bars: a train of cog wheels fills each end, the fire of a furnace behind its spokes, a riveted leather guard over it with a small gauge;
// copper pipes run under the bars to a brass shield with a lamp. The bars show through it, 302 by 17 from (47,18)
const vec2 G=vec2(23.6,27.6);
vec3 spill(vec3 p,vec3 n){vec3 q=vec3(198.-abs(p.x-198.),p.yz);n.x*=sign(198.-p.x+1e-3);vec3 e=vec3(G,-1.2)-q;float r=length(q.xy-G);if(r>24.)return vec3(0);return vec3(1.,.42,.08)*sat(dot(n,normalize(e))+.12)*1.5/(1.+.030*dot(e,e));}
vec3 map(vec3 p){
 vec3 q=vec3(198.-abs(p.x-198.),p.yz);float slot=rect(vec2(p.x-198.,p.y-26.5),vec2(151.2,9.),1.6);vec3 o=FAR;vec2 a=q.xy;
 // two round brass rails
 o=U(o,max(length(vec2(q.y-15.9,q.z))-1.6,46.-q.x),GOLD);if(q.x>100.){float x=clamp(floor((q.x-128.)/23.+.5),0.,3.)*23.+128.;o=U(o,rod(q,vec3(x-2.,15.9,0.),vec3(x+2.,15.9,0.),2.,2.,.5).x,CAST);}o=U(o,max(length(vec2(q.y-37.6,q.z))-2.,46.-q.x),GOLD);
 // the pipes under the bars, on dark iron
 o=U(o,plate(five(a,vec2(50.,38.),vec2(182.,38.),vec2(176.,43.),vec2(140.,46.6),vec2(56.,49.)),q.z+3.,2.4,1.),STEEL,.85);
 {vec3 A=vec3(66.,43.6,.2),B=vec3(176.,43.6,.2);o=pipe(o,q,A,B,2.9,CAST,0.);float x=clamp(floor((q.x-82.)/26.+.5),0.,3.)*26.+82.;o=U(o,rod(q,vec3(x-1.7,A.yz),vec3(x+1.7,A.yz),3.75,3.75,.5).x,GOLD);
  vec3 C=vec3(72.,48.9,-.4),D=vec3(139.,48.9,-.4);o=pipe(o,q,C,D,1.75,GOLD,.5);o=U(o,bar(q,D,vec3(146.,44.6,-.4),1.75,1.75),GOLD,.5);x=clamp(floor((q.x-95.)/26.+.5),0.,1.)*26.+95.;o=U(o,box(q-vec3(x,46.6,.6),vec3(1.5,4.4,2.9),.8),STEEL,.35);o=rivet(o,q,vec3(x,46.4,3.4),.95,GOLD);}
 // the brass shield in the middle: a lamp between two curls and leaves
 vec2 m=vec2(abs(p.x-198.),p.y);vec3 e=vec3(m,p.z);
 {float y=six(m,vec2(-9.,38.6),vec2(27.,38.6),vec2(24.,43.),vec2(14.,48.4),vec2(6.,51.7),vec2(-9.,51.7));o=U(o,plate(y,p.z-.6,3.2,1.4),PAINT);
  o=blade(o,e-vec3(0,0,2.),vec2(17.,42.6),vec2(40.,40.4),2.2,2.6,GOLD);o=blade(o,e-vec3(0,0,1.4),vec2(14.,44.6),vec2(31.,46.2),1.7,2.2,GOLD);
  vec2 c=(m-vec2(13.2,43.4))*vec2(-1.,1.);o=U(o,bead(curl(rot(-1.9)*c,5.,1.35,.36,1.25,.75),1.1,p.z-4.),GOLD);
  o=U(o,length(vec2(length(p.xy-vec2(198.,44.4))-5.5,(p.z-4.2)*.85))-1.35,GOLD);o=U(o,max(length(p.xy-vec2(198.,44.4))-5.4,abs(p.z-3.)-1.6),STEEL,.6);o=U(o,egg(p-vec3(198.,44.4,4.2),vec3(3.9,3.9,2.6)),LAMP,1.);}
 if(q.x>112.)return o;
 // the wheels: the big one with fire behind it, a brass and an iron one beside it
 vec3 g=q-vec3(G,0.);float l=length(g.xy);
 o=U(o,max(l-17.,abs(g.z+4.4)-1.),PLASMA,.16+l/16.);o=U(o,max(abs(l-18.2)-2.6,abs(g.z+2.4)-1.6),BLACK);
 aged=1.25;o=wheel(o,g,22.6,24.,3.1,6.,.26,STEEL,.05,1.);aged=0.;
 o=wheel(o,q-vec3(47.6,45.,1.4),6.9,11.,1.7,4.,.35,GOLD,0.,0.);o=wheel(o,q-vec3(60.,45.6,.4),5.6,9.,1.5,4.,.1,STEEL,.2,0.);
 // the socket the bars come out of: brass rings, a copper one between them
 for(int i=0;i<3;i++){float t=float(i),x=i==0?39.4:(i==1?43.:46.4),w=i==1?2.7:1.9,y=i==1?12.4:10.6;float b=cap2(a,vec2(x,26.6-y),vec2(x,26.6+y),w,w);o=U(o,smax(bead(b,w,(q.z-3.2)*.8),-(slot+.2),.3),i==1?CAST:GOLD);if(i==1)for(int j=0;j<2;j++){o=U(o,smax(bead(rect(a-vec2(x,j==0?18.6:34.6),vec2(3.2,1.3),1.2),1.3,(q.z-5.4)*.8),-(slot+.2),.3),GOLD);}}
 o=U(o,smax(plate(rect(a-vec2(43.,26.6),vec2(4.6,13.6),1.),q.z-.6,3.,.6),-(slot+.2),.3),STEEL,.5);
 // the guard over the big wheel: a copper arch with rivets, then olive leather in a brass rim along the bars
 {float an=atan(g.y,g.x);float d=max(abs(l-21.6)-3.3,max(g.y+4.,g.x-13.));d=max(d,-g.x*.94+g.y*.34-3.);o=U(o,dome(d,g.z-3.6,2.6,1.3),CAST);float s=.262,k=(fract(an/s+.5)-.5)*s;if(an<-1.&&an>-1.9)o=rivet(o,vec3(cos(k)*l,sin(k)*l,g.z),vec3(21.6,0.,6.2),.95,GOLD);
  float f=five(a,vec2(27.,14.6),vec2(27.,4.8),vec2(54.,5.),vec2(78.,9.4),vec2(100.,14.6));f=max(f,20.-l);o=U(o,plate(f,q.z-1.4,3.4,1.4),PAINT,1.);o=U(o,bead(abs(f+.4)-1.,1.,q.z-3.8),GOLD);
  for(int i=0;i<2;i++){float t=float(i);o=rivet(o,q,vec3(72.+t*11.,10.6+t*1.6,4.6),.8,GOLD);}}
 o=dial(o,q-vec3(58.6,9.3,5.),6.7,-.75);
 return o;}
