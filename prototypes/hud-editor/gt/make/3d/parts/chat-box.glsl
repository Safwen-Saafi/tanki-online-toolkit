// 656 92
// the flank of a race car: a wing on top at the left, a painted skirt with stripes, two chrome side exhausts under it, a wheel at each lower corner, the tail with its light on the right
vec3 map(vec3 p){
 float W=size.x,M=W*.5;vec2 q=p.xy-vec2(M,46.5);float hole=rect(q,vec2(M-19.,25.5),2.4),out_=rect(q,vec2(M-9.,34.4),5.);vec3 o=FAR,m=vec3(M-abs(p.x-M),p.yz);
 o=U(o,smax(plate(out_,p.z,3.2,1.4),-(hole-1.6),.4),CARBON);o=U(o,bead(abs(out_+1.)-.9,.9,p.z-2.9),CAST);
 o=U(o,length(vec2(max(abs(hole-1.6)-.5,0.),(p.z-3.2)*.8))-1.4,STEEL);o=U(o,hollow(max(p.z+2.4,hole-1.6)));
 // bolts along the carbon
 {float n=clamp(floor((p.x-M)/40.+.5),-floor((M-60.)/40.),floor((M-60.)/40.));o=rivet(o,p,vec3(M+n*40.,p.y<46.?16.2:76.8,3.4),1.,STEEL);}
 // the exhausts under it
 {vec3 A=vec3(30.,83.4,.6),B=vec3(M+90.,83.4,.6);o=exhaust(o,p,A,B,2.8);float n=clamp(floor((p.x-60.)/56.+.5),0.,floor((M+20.)/56.)),x=60.+n*56.;o=U(o,box(p-vec3(x,83.4,1.2),vec3(5.,3.7,3.),1.),CAST);o=U(o,box(vec3(p.x-x,abs(p.y-83.4)-1.2,p.z-4.2),vec3(3.4,.4,.5),.2),BLACK);
  float s=quad(p.xy,vec2(M+110.,79.4),vec2(W-34.,79.4),vec2(W-40.,87.),vec2(M+117.,87.));o=U(o,plate(s,p.z-.8,2.8,1.2),PAINT,livery(p.x-(M+150.)+(p.y-83.)*.7,2.2));}
 // the wheels
 {vec3 c=m-vec3(16.2,77.,4.4);if(length(c.xy)<19.){vec3 g=tyre(FAR,c,14.2,.1,0.);g.x=smax(g.x,-(hole-2.),.3);o=U(o,g);}}
 // the wing on top at the left: a long blade with a headlight, a scoop and slits
 if(p.x<M+70.){float f=six(p.xy,vec2(8.,12.),vec2(20.,2.),vec2(120.,2.),vec2(150.,8.4),vec2(M+40.,8.4),vec2(M+30.,14.));f=min(f,quad(p.xy,vec2(8.,11.),vec2(M+34.,11.),vec2(118.,19.),vec2(10.,19.)));f=smax(f,-(hole-2.4),.3);
  float st=p.y-(p.x<120.?5.2:min(5.2+(p.x-120.)*.2,11.2));o=U(o,plate(f,p.z-2.,3.8,1.6),PAINT,livery(st,1.2));
  o=eye(o,p,vec3(40.,12.6,5.8),0.,vec2(13.,2.),2.);o=vent(o,p,vec3(84.,12.6,5.8),4.6,2.3,3.);}
 // the left side: a painted fin, an air inlet
 if(p.x<40.){float f=six(p.xy,vec2(3.,26.),vec2(10.,18.),vec2(17.,18.),vec2(17.,60.),vec2(9.,60.),vec2(3.,52.));f=smax(f,-(hole-1.8),.3);o=U(o,plate(f,p.z-1.6,3.4,1.4),PAINT,livery(p.y-52.,1.4));for(int i=0;i<3;i++)o=U(o,box(p-vec3(9.6,30.+float(i)*6.,5.),vec3(3.4,1.5,.8),.5),BLACK);}
 // the right end: the tail with its light, a bracket of alloy
 if(p.x>W-130.){vec3 r=vec3(W-p.x,p.yz);float f=six(r.xy,vec2(5.,16.),vec2(16.,4.),vec2(66.,4.),vec2(84.,10.),vec2(74.,17.),vec2(5.,17.));f=min(f,six(r.xy,vec2(4.,14.),vec2(17.,14.),vec2(17.,58.),vec2(10.,58.),vec2(4.,50.),vec2(3.,30.)));f=smax(f,-(hole-2.),.3);
  o=U(o,plate(f,r.z-2.,3.8,1.6),PAINT,livery(r.x-66.-(r.y-10.)*.8,1.6));o=eye(o,r,vec3(36.,10.4,5.8),0.,vec2(12.,2.),1.);for(int i=0;i<3;i++)o=U(o,box(r-vec3(10.4,28.+float(i)*6.,5.4),vec3(3.2,1.5,.8),.5),i==0?LAMP:BLACK,1.);}
 return o;}
