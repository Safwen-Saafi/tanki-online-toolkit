// 656 92
// pink candy with lace below. On top of it a kitten sleeps, its tail hangs over the edge; at the right a ball of wool, its thread runs along the edge; a bow with a bell in the middle below
float wool(vec3 q,float R){vec3 n=normalize(q);vec3 k=vec3(n3(n*1.7+2.),n3(n*1.7+9.),n3(n*1.7+17.));vec3 ax=k.x>k.y&&k.x>k.z?normalize(vec3(.9,.5,.2)):(k.y>k.z?normalize(vec3(-.6,.8,.3)):normalize(vec3(.2,.35,1.)));float u=acos(clamp(dot(n,ax),-1.,1.))*R/2.1;return length(q)-R-.75*sqrt(abs(sin(u*3.14159)))+.4;}
vec3 map(vec3 p){
 float W=size.x,M=W*.5;vec2 q=p.xy-vec2(M,46.5);float hole=rect(q,vec2(M-19.,25.5),2.4);vec3 o=FAR,m=vec3(M-abs(p.x-M),p.yz);
 if(p.y>70.&&m.x>14.)o=lace(o,vec3(p.x-M,p.yz),82.,1.,11.,-1.4,0.);
 float d=rect(p.xy-vec2(M,47.),vec2(M-8.,35.),12.);o=U(o,smax(puff(d,p.z,5.6,5.),-(hole-1.6),.4),CANDY,0.);
 o=U(o,length(vec2(max(abs(hole-1.7)-.4,0.),(p.z-4.8)*.8))-1.2,GOLD);o=U(o,hollow(max(p.z+2.4,hole-1.6)));
 // hearts and pearls round it
 {float n=floor((M-70.)/22.),x=clamp(floor((p.x-M)/22.+.5),-n,n),b=mod(abs(x),2.);if(p.y<24.){if(p.x>168.&&p.x<W-120.){if(b<.5)o=heart(o,vec3(p.x-M-x*22.,p.yz),vec3(0.,16.2,5.),2.9,CANDY,3.);else o=pearl(o,vec3(p.x-M-x*22.,p.yz),vec3(0.,16.2,5.6),1.35);}}}
 if(m.x<20.){float y=clamp(floor((p.y-46.5)/13.+.5),-1.,1.);if(abs(y)<.5)o=heart(o,m,vec3(13.4,46.5,5.),3.6,CANDY,3.);else o=pearl(o,vec3(m.x,p.y-46.5-y*13.,p.z),vec3(13.4,0.,5.6),1.5);}
 if(p.y>70.){float n=floor((M-34.)/22.),x=clamp(floor((p.x-M)/22.+.5),-n,n);o=pearl(o,vec3(p.x-M-x*22.,p.yz),vec3(0.,77.6,5.6),1.3);o=bow(o,p,vec3(M,78.6,7.),15.,0.,SATIN,0.);o=bell(o,p,vec3(M,81.6,13.),4.6);}
 // the kitten that sleeps
 if(p.x<190.&&p.y<48.){float b=egg(p-vec3(86.,15.8,2.),vec3(33.,13.4,10.));b=smin(b,egg(p-vec3(105.,14.6,4.),vec3(17.,12.6,10.)),5.);b=smax(b,p.y-20.6,1.);
  float w=0.;for(int i=0;i<4;i++){float x=76.+float(i)*11.;w=max(w,smoothstep(.5,-.5,cap2(p.xy,vec2(x,-1.),vec2(x-2.+float(i),8.+abs(float(i)-1.5)*-.6),2.3,.9)));}
  o=U(o,b*.8,FUR,w>0.?2.+w:0.);
  vec2 c=curve(p,vec3(116.,15.,4.),vec3(136.,12.,7.),vec3(141.,27.,9.));o=U(o,c.x-3.7+.5*c.y,FUR,c.y>.72?3.:0.);
  vec3 k=kitty(FAR,p,vec3(43.,12.6,9.),12.2,0.,1.);k.x=smax(k.x,-(hole-.4),.3);o=U(o,k.x,k.y,k.z);o=mitt(o,p,vec3(60.4,18.4,12.),4.4,.1,0.);o=mitt(o,p,vec3(26.,18.8,12.),4.4,-.1,0.);}
 // the wool
 if(p.x>W-150.&&p.y<30.){vec3 y=p-vec3(W-46.,11.6,4.);if(length(y)<15.)o=U(o,wool(y,9.8)*.6,SATIN,0.);else o=U(o,length(y)-12.5,GUARD);
  float x=p.x-(W-58.);if(x<2.&&x>-70.){vec3 t=vec3(p.x,17.4+2.*sin(x*.19)*smoothstep(0.,-14.,x),6.);o=U(o,max(length(p.yz-t.yz)-.95,max(x-2.,-x-66.))*.75,SATIN,0.);}}
 return o;}
