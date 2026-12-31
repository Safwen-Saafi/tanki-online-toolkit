// 656 92
// a steam engine: its boiler lies along the top on the left, with a gauge and a valve; a long steam pipe; three exhaust pipes down the left side; driving wheels with a
// rod between them under it; cog wheels on the right
vec3 map(vec3 p){
 float W=size.x,M=W*.5;vec2 q=p.xy-vec2(M,46.5);float hole=rect(q,vec2(M-19.,25.5),2.4),out_=rect(q,vec2(M-9.,34.4),5.);vec3 o=FAR,m=vec3(M-abs(p.x-M),p.yz);
 o=U(o,smax(plate(out_,p.z,3.2,1.4),-(hole-1.6),.4),PAINT);o=U(o,bead(abs(out_+1.)-1.05,1.05,p.z-2.9),GOLD);
 o=U(o,length(vec2(max(abs(hole-1.6)-.5,0.),(p.z-3.2)*.8))-1.4,GOLD);o=U(o,hollow(max(p.z+2.4,hole-1.6)));
 // rivets along the leather, above and below
 {float n=clamp(floor((p.x-M)/12.+.5),-floor((M-40.)/12.),floor((M-40.)/12.));o=rivet(o,p,vec3(M+n*12.,p.y<46.?16.4:76.6,3.4),.9,GOLD);}
 // under it: a copper pipe with brass rings, cog wheels that turn on it
 {o=U(o,max(length(vec2(p.y-83.4,p.z-.6))-3.,24.-m.x),CAST);float n=clamp(floor((p.x-M)/36.+.5),-floor((M-60.)/36.),floor((M-60.)/36.)),x=M+n*36.;o=U(o,rod(p,vec3(x-1.8,83.4,.6),vec3(x+1.8,83.4,.6),3.9,3.9,.5).x,GOLD);}
 // the driving wheels: an iron tyre, copper spokes, a lamp in the hub
 {vec3 c=m-vec3(16.2,77.,5.4);float l=length(c.xy);if(l<19.){vec3 g=U(FAR,max(l-11.4,abs(c.z+1.6)-.6),BLACK);g=wheel(g,c,14.2,26.,1.5,9.,.1,STEEL,.05,1.);g.x=smax(g.x,-(hole-2.),.3);o=U(o,g);}}
 o=U(o,box(m-vec3(38.,84.4,8.8),vec3(22.,1.6,1.),.5),GOLD);o=rivet(o,m,vec3(16.2,84.4,9.8),2.4,CAST);o=rivet(o,m,vec3(60.,84.4,9.8),2.4,CAST);
 // the boiler: a copper drum with brass rings, rounded in front
 if(p.x<176.){vec3 A=vec3(18.,11.,1.2),B=vec3(118.,11.,1.2);float d=rod(p,A,B,9.6,9.6,3.).x;d=smax(d,-(hole-2.4),.3);o=U(o,d,CAST);
  for(int i=0;i<4;i++){float x=i==0?22.:(i==1?50.:(i==2?82.:112.));float b=rod(p,vec3(x-1.8,A.yz),vec3(x+1.8,A.yz),10.3,10.3,.6).x;o=U(o,smax(b,-(hole-2.4),.3),GOLD);if(abs(p.y-11.)<9.)o=rivet(o,vec3(p.x,abs(p.y-11.),p.z),vec3(x,5.4,10.),.8,CAST);}
  o=dial(o,p-vec3(36.,10.6,11.),8.2,.8);
  o=slit(o,p,vec3(66.,10.8,10.8),vec2(8.4,2.6),1.);
  o=valve(o,p-vec3(97.,10.6,13.),6.6,5.,.31);}
 // the steam pipe that goes on from it, down to an end with a valve
 {vec3 A=vec3(118.,8.6,2.),B=vec3(M+30.,8.6,2.),C=vec3(M+40.,15.,2.);o=pipe(o,p,A,B,3.4,CAST,0.);o=U(o,bar(p,B,C,3.4,3.4),CAST);float n=clamp(floor((p.x-150.)/34.+.5),0.,floor((M-130.)/34.)),x=150.+n*34.;o=U(o,rod(p,vec3(x-1.8,A.yz),vec3(x+1.8,A.yz),4.3,4.3,.5).x,GOLD);o=band(o,p,A,B,1.,4.3,1.6,GOLD);vec2 u=normalize(C.xy-B.xy);o=U(o,rod(p,C-vec3(u*1.,0.),C+vec3(u*2.4,0.),4.5,4.5,.6).x,GOLD);}
 // the exhaust pipes down the left side
 if(p.x<40.){for(int i=0;i<3;i++){float t=float(i),x=4.4+t*5.2;vec3 A=vec3(x,24.+t*1.5,3.4-t*.5),B=vec3(x,62.-t*2.,3.4-t*.5);vec3 g=FAR;g=pipe(g,p,A,B,2.7,CAST,t*.12);g=band(g,p,A,B,.02,3.2,1.2,GOLD);g=band(g,p,A,B,.98,3.2,1.2,GOLD);g=band(g,p,A,B,.5,3.,.8,GOLD);g.x=smax(g.x,-(hole-1.8),.3);o=U(o,g);}}
 // the right end: two cog wheels, a copper corner with a palmette, a pipe
 if(p.x>W-120.){vec3 r=vec3(W-p.x,p.yz);vec3 g=FAR;g=wheel(g,r-vec3(14.4,16.4,4.),13.,18.,2.4,6.,.12,STEEL,.05,1.);g=wheel(g,r-vec3(31.6,9.4,3.),7.,11.,1.8,4.,.1,GOLD,0.,0.);
  vec3 A=vec3(6.4,31.,3.2),B=vec3(6.4,61.,3.2);g=pipe(g,r,A,B,3.,CAST,0.);g=band(g,r,A,B,.04,3.7,1.4,GOLD);g=band(g,r,A,B,.5,3.7,1.2,GOLD);g=band(g,r,A,B,.96,3.7,1.4,GOLD);
  g=blade(g,r-vec3(0,0,4.),vec2(41.,12.4),vec2(70.,9.4),2.4,2.6,GOLD);{vec2 u=(r.xy-vec2(47.,9.))*vec2(1.,1.);g=U(g,bead(curl(rot(2.4)*u,5.4,1.35,.36,1.4,.85),1.2,r.z-5.),GOLD);}
  g.x=smax(g.x,-(hole-2.),.3);o=U(o,g);}
 return o;}
