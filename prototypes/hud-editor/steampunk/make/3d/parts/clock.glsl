// 236 64
// a mantel clock: a copper case with brass columns round the time, half a cog wheel rises behind the scrolls on top; over the score bars a copper steam pipe
// that ends in a whistle, with a toothed rack under it and the pinion that drives it; two pipes and a valve below
vec3 map(vec3 p){
 vec3 q=vec3(abs(p.x-118.),p.yz),o=FAR;vec2 a=q.xy;float hole=rect(vec2(a.x,a.y-28.75),vec2(38.5,14.25),2.);
 // the case
 float h=rect(a-vec2(0.,29.4),vec2(45.6,18.4),3.);o=U(o,smax(plate(h,p.z,3.2,1.2),-(hole-1.4),.4),CAST);
 o=U(o,length(vec2(max(abs(hole-1.4)-.3,0.),(p.z-3.3)*.8))-1.15,GOLD);o=U(o,hollow(max(p.z+2.,hole-1.4)));
 // a column on each side
 {vec3 A=vec3(43.7,14.4,2.6),B=vec3(43.7,43.8,2.6);o=pipe(o,q,A,B,2.2,GOLD,0.);for(int i=0;i<4;i++){float t=i==0?.05:(i==1?.17:(i==2?.83:.95));o=band(o,q,A,B,t,(i==0||i==3)?3.3:2.8,(i==0||i==3)?1.3:.6,i==0||i==3?CAST:GOLD);}}
 // half a cog wheel behind the top, a brass gable with curls in front of it
 {vec3 c=vec3(p.x-118.,p.y-16.4,p.z+.4);vec3 w=wheel(FAR,c,16.4,20.,2.5,8.,.157,STEEL,.05,0.);w.x=max(w.x,p.y-13.);o=U(o,w);o=U(o,max(length(c.xy)-12.5,max(abs(c.z+2.6)-.8,p.y-13.)),BLACK);
  float g=max(length(a-vec2(0.,119.))-111.6,a.y-14.8);g=max(g,a.x-36.);o=U(o,plate(g,p.z-2.6,3.,1.2),PAINT);o=U(o,bead(abs(g+.8)-.8,.8,p.z-5.),GOLD);
  vec2 k=(a-vec2(13.4,9.4));o=U(o,bead(curl(rot(2.2)*k,5.4,1.4,.36,1.35,.8),1.2,p.z-6.2),GOLD);k=(a-vec2(24.6,11.4))*vec2(1.,-1.);o=U(o,bead(curl(rot(2.6)*k,3.7,1.3,.36,1.,.65),.9,p.z-5.8),GOLD);
  o=blade(o,q-vec3(0,0,5.6),vec2(5.,13.4),vec2(20.,6.6),1.5,2.,GOLD);o=fan(o,p-vec3(0,0,6.2),vec2(118.,12.6),0.,9.6,GOLD);}
 // the steam pipe with its whistle, the rack under it, the pinion
 {vec3 A=vec3(43.,6.,1.6),B=vec3(100.,6.,1.6);o=pipe(o,q,A,B,2.6,CAST,0.);o=U(o,bar(q,A,vec3(39.6,10.,1.6),2.6,2.6),CAST);o=U(o,bar(q,vec3(39.6,10.,1.6),vec3(39.6,14.,1.6),2.6,2.6),CAST);float x=clamp(floor((q.x-56.)/18.+.5),0.,2.)*18.+56.;o=U(o,rod(q,vec3(x-1.5,A.yz),vec3(x+1.5,A.yz),3.4,3.4,.45).x,GOLD);
  o=U(o,rod(q,vec3(99.,A.yz),vec3(102.,A.yz),3.6,3.6,.5).x,GOLD);o=U(o,rod(q,vec3(101.,A.yz),vec3(106.,A.yz),2.2,2.2,.3).x,STEEL,.7);o=U(o,rod(q,vec3(105.,A.yz),vec3(112.4,A.yz),2.8,3.7,.6).x,GOLD);o=U(o,egg(q-vec3(113.6,6.,1.6),vec3(2.2,1.7,1.7)),CAST);
  float r=rack(vec2(q.x,-(q.y-10.6)),1.8,3.7,5.2);r=max(r,max(46.-q.x,q.x-94.));o=U(o,plate(r,q.z-.2,1.7,.45),STEEL,.05);o=rivet(o,q,vec3(94.,10.,.8),1.7,GOLD);
  o=wheel(o,q-vec3(46.4,8.4,4.4),7.2,12.,1.8,4.,.2,GOLD,0.,0.);}
 // under the score bars: two pipes, a valve on them
 {vec3 A=vec3(46.,44.8,.6),B=vec3(88.,44.8,.6);o=pipe(o,q,A,B,2.6,CAST,0.);o=band(o,q,A,B,.52,3.3,1.3,GOLD);o=U(o,rod(q,vec3(86.6,A.yz),vec3(90.,A.yz),3.4,3.4,.5).x,GOLD);o=U(o,egg(q-vec3(90.8,44.8,.6),vec3(2.4,1.9,1.9)),GOLD);
  vec3 C=vec3(22.,51.,-.4),D=vec3(70.,51.,-.4);o=pipe(o,q,C,D,2.4,CAST,.3);o=band(o,q,C,D,.42,3.1,1.2,GOLD);o=U(o,bar(q,D,vec3(75.,46.,-.4),2.4,2.4),CAST,.3);o=band(o,q,C,D,.96,3.1,1.1,GOLD);
  o=valve(o,q-vec3(59.4,48.,5.),4.9,5.,.3);}
 // the foot: brass with slots, a palmette that looks down
 {float n=five(a,vec2(-9.,46.6),vec2(35.,46.6),vec2(29.,51.4),vec2(15.,56.),vec2(-9.,56.));o=U(o,plate(n,p.z-1.6,3.2,1.3),PAINT);o=U(o,bead(abs(n+.7)-.8,.8,p.z-4.),GOLD);for(int i=0;i<3;i++){float t=float(i);o=U(o,box(vec3(q.x-13.-t*4.4,q.y-50.6+t*.5,q.z-4.6),vec3(.95,2.1-t*.3,.8),.4),BLACK);}
  o=fan(o,p-vec3(0,0,4.6),vec2(118.,48.4),3.14159,8.6,GOLD);}
 return o;}
