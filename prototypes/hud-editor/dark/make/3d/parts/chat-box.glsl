// 656 92
// a whole tank with the head of Freeze XT: the black elephant on the left, its trunk along the top, its tusk down the side; dark green armour behind, tracks under it
vec3 map(vec3 p){
 float W=size.x,M=W*.5;vec2 q=p.xy-vec2(M,46.5);float hole=rect(q,vec2(M-19.,25.5),2.4),out_=cut(q,vec2(M-9.,35.),12.);vec3 o=FAR,m=vec3(M-abs(p.x-M),p.yz);
 float b=smax(plate(out_,p.z,3.8,1.7),-(hole-1.6),.5);b=groove(b,out_+2.8,p.z-3.6,.3,.8);float n=clamp(floor((p.x-M)/72.+.5),-3.,3.);b=groove(b,p.x-M-n*72.+(p.y-16.)*.7,p.z-3.6,.3,p.y<30.?.9:.01);o=U(o,b,PAINT,mod(n,2.)==0.?1.:0.);
 o=U(o,plate(abs(hole-1.5)-1.3,p.z-2.6,2.,.7),STEEL,.05);o=U(o,hollow(max(p.z+2.4,hole-1.6)));
 // the tracks with a wheel at both ends
 vec3 t=track(FAR,vec2(p.x-M+4.5,p.y-81.4),p.z-.6,6.2,9.);t.x=max(t.x,20.-m.x);o=U(o,t);
 o=U(o,smax(plate(max(abs(p.y-75.4)-1.6,24.-m.x),p.z-2.4,2.6,.9),-(hole-2.),.3),PAINT);
 vec3 c=m-vec3(15.,77.4,0.);float l=length(c.xy);if(l<24.){o=U(o,plate(l-13.2,c.z,4.4,1.4),STEEL,.72);o=U(o,plate(abs(l-10.2)-1.2,c.z-3.4,2.4,.7),STEEL,.1);o=U(o,dome(hexa(c.xy,7.2),c.z-3.4,3.2,1.6),CAST);o=eye(o,c,vec3(0,0,6.8),2.1);}
 // the trunk: black rings, thinner and thinner, a steel end
 if(p.x<M+16.){float x0=58.,L=M-70.,x=p.x-x0,s=13.,k=floor(x/s),f=x/s-k,r=mix(8.,4.4,sat(x/L))-1.5*f*step(0.,x);float y=p.y-mix(12.2,14.4,sat(x/L));float d=length(vec2(y,(p.z-1.6)*1.05))-r;d=max(d,max(-x-6.,x-floor(L/s)*s));d=smax(d,-(hole-2.4),.3);o=U(o,d*.72,CAST,mod(k,3.)==2.?1.:0.);
  float xe=x0+floor(L/s)*s;float e=quad(vec2(p.x-xe,abs(y)),vec2(-2.,-9.),vec2(-2.,3.6),vec2(13.,5.6),vec2(13.,-9.));o=U(o,smax(plate(e,p.z-2.2,3.4,1.2),-(hole-2.4),.3),STEEL,.05);o=U(o,plate(rect(vec2(p.x-xe-13.,y),vec2(.8,4.2),.3),p.z-2.4,3.2,.4),CAST);}
 // the head: a high round forehead, a small eye, the ear down the side, a tusk on both sides of the trunk
 if(p.x<130.){vec2 h=p.xy;float g=six(h,vec2(8.,21.),vec2(8.,8.),vec2(18.,.9),vec2(40.,.7),vec2(56.,4.6),vec2(64.,19.6));g=max(g,-(hole-2.2));float w=plate(g,p.z-2.8,5.8,3.4);w=groove(w,h.x-27.-(h.y-10.)*.5,p.z-8.4,.36,1.1);
  float so=quad(h,vec2(37.,15.4),vec2(42.4,10.6),vec2(49.6,11.6),vec2(47.,16.6));w=smax(w,-max(so,6.6-p.z),.4);o=U(o,w,CAST);o=U(o,max(so-.2,abs(p.z-6.)-.5),BLACK);o=eye(o,p,vec3(43.8,13.6,7.4),2.1);
  o=U(o,plate(quad(h,vec2(29.,3.),vec2(45.,3.4),vec2(49.,7.4),vec2(33.,7.4)),p.z-6.4,3.4,1.),STEEL,.25);
  for(int i=0;i<4;i++){float k=float(i);float f=five(h,vec2(1.6+k*.9,17.+k*12.),vec2(17.,8.6+k*12.),vec2(17.,23.+k*11.6),vec2(9.4,31.4+k*11.),vec2(1.4+k*1.2,27.+k*11.4));o=U(o,dome(max(f,-(hole-2.)),p.z-6.6+k*1.4,3.2,1.5),k==3.?STEEL:CAST,.15);}
  vec2 v=curve(p,vec3(60.,15.,8.),vec3(92.,25.,9.),vec3(112.,5.4,8.));o=U(o,(v.x-mix(3.3,.4,v.y))*.85,CREAM);o=U(o,length(vec2(v.x-3.1,(v.y-.10)*44.))-.9,STEEL);}
 // the tail: steel and black plates, a red lamp
 if(p.x>W-120.){vec2 r=vec2(W-p.x,p.y);float g=six(r,vec2(3.,30.),vec2(3.,15.),vec2(12.,3.),vec2(58.,5.),vec2(48.,16.),vec2(17.,17.));g=max(g,-(hole-2.4));float w=dome(g,p.z-2.,4.2,2.);w=groove(w,r.x-34.-(r.y-10.)*-.9,p.z-6.,.34,1.);o=U(o,w,CAST);o=slit(o,vec3(r,p.z),vec3(72.,13.,3.8),vec2(8.,1.9));
  for(int i=0;i<3;i++){float k=float(i);float f=five(r,vec2(2.6+k*.8,35.+k*10.),vec2(15.6,30.+k*10.),vec2(15.6,40.+k*10.),vec2(8.,45.6+k*10.),vec2(2.6+k*.8,43.+k*10.));o=U(o,dome(max(f,-(hole-2.2)),p.z-2.6+k*.8,3.4,1.4),k==1.?STEEL:CAST,.1);}}
 float rn=clamp(floor((m.x-196.)/72.+.5),0.,floor((M-200.)/72.));o=screw(o,vec3(m.xy,p.z),vec3(196.+rn*72.,p.x<M+30.?-40.:14.6,3.8),1.2,rn);
 return o;}
