// 656 92
// the flank of an old tank: a fender with ridges, a worn stripe and a lamp on top, a canvas roll and a grab handle, plates with bolts at the sides; below it the track runs over its small
// wheels from one big wheel to the other
vec3 map(vec3 p){
 float W=size.x,M=W*.5;vec2 q=p.xy-vec2(M,46.5);float hole=rect(q,vec2(M-19.,25.5),2.4),out_=rect(q,vec2(M-9.,33.4),5.);vec3 o=FAR,m=vec3(M-abs(p.x-M),p.yz);
 o=U(o,smax(plate(out_,p.z,3.2,1.4),-(hole-1.6),.4),PAINT,2.);o=U(o,bead(abs(out_+1.)-.9,.9,p.z-2.9),CAST);
 o=U(o,length(vec2(max(abs(hole-1.6)-.5,0.),(p.z-3.2)*.8))-1.4,STEEL);o=U(o,hollow(max(p.z+2.4,hole-1.6)));
 // bolts along the top plate
 {float n=clamp(floor((p.x-M)/40.+.5),-floor((M-60.)/40.),floor((M-60.)/40.));o=rivet(o,p,vec3(M+n*40.,16.2,3.4),1.,STEEL);}
 // the track and its small wheels
 o=run(o,p,85.4,14.,W-14.,6.4);{float n=floor((M-34.)/22.),x=clamp(floor((p.x-M)/22.+.5),-n,n)*22.+M;o=roller(o,p-vec3(x,80.4,2.6),4.8);}
 {vec3 c=m-vec3(16.2,77.,4.4);if(length(c.xy)<19.){vec3 g=tread(FAR,c,14.2,.1);g.x=smax(g.x,-(hole-2.),.3);o=U(o,g);}}
 // the fender on top at the left
 if(p.x<M+60.){float f=six(p.xy,vec2(8.,13.),vec2(18.,3.),vec2(150.,3.),vec2(166.,8.4),vec2(M+34.,8.4),vec2(M+26.,14.));f=min(f,quad(p.xy,vec2(8.,12.),vec2(M+30.,12.),vec2(140.,19.),vec2(10.,19.)));f=smax(f,-(hole-2.4),.3);
  o=U(o,dome(f,p.z-2.,3.8,1.6),PAINT,livery(p.x-124.,3.2)+livery(p.x-134.,1.6));o=ribs(o,p,vec3(29.,10.4,5.6),6.2,4.4,2.,.5);o=eye(o,p,vec3(64.,11.4,5.6),0.,vec2(7.,2.2),2.);
  o=xplate(o,p-vec3(96.,10.4,5.2),vec2(13.,5.4),1.2);o=bolt(o,p,vec3(152.,9.8,4.6),1.4);
  o=U(o,min(bar(p,vec3(180.,11.4,4.),vec3(180.,11.4,7.6),1.,1.),min(bar(p,vec3(180.,11.4,7.6),vec3(204.,11.4,7.6),1.,1.),bar(p,vec3(204.,11.4,7.6),vec3(204.,11.4,4.),1.,1.))),STEEL);}
 // the left side: a steel plate with bolts
 if(p.x<40.){float f=six(p.xy,vec2(3.,24.),vec2(9.,18.),vec2(17.,18.),vec2(17.,62.),vec2(9.,62.),vec2(3.,56.));f=smax(f,-(hole-1.8),.3);o=U(o,plate(f,p.z-1.6,3.4,1.4),PAINT,livery(p.y-54.,1.5));o=xplate(o,p-vec3(10.,36.,5.),vec2(5.,9.),1.);o=bolt(o,p,vec3(10.6,22.,5.),1.3);}
 // the right end: a plate, the canvas on its straps
 if(p.x>W-150.){vec3 r=vec3(W-p.x,p.yz);float f=six(r.xy,vec2(5.,16.),vec2(14.,6.),vec2(104.,6.),vec2(116.,11.),vec2(108.,17.),vec2(5.,17.));f=min(f,six(r.xy,vec2(4.,14.),vec2(17.,14.),vec2(17.,58.),vec2(10.,58.),vec2(4.,50.),vec2(3.,30.)));f=smax(f,-(hole-2.),.3);
  o=U(o,plate(f,r.z-1.6,3.4,1.4),PAINT);o=roll(o,p,vec3(W-94.,9.4,6.),vec3(W-22.,9.4,6.),5.6,.2);o=ribs(o,vec3(r.y,r.x,r.z),vec3(37.,10.4,5.),6.4,3.4,1.,0.);o=bolt(o,r,vec3(10.4,21.,5.),1.4);o=bolt(o,r,vec3(10.4,53.,5.),1.4);}
 return o;}
