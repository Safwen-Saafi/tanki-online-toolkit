// 236 64
// two wings of ice, over and under the bars beside it, and the clock frozen in between them
vec2 map(vec3 p){
 vec3 q=vec3(118.-abs(p.x-118.),p.yz);vec2 o=vec2(1e3,ICE);
 float hole=gem(p.xy-vec2(118,28.25),vec2(32,11.25),2.),out2=gem(p.xy-vec2(118,28.),vec2(37.5,16.4),7.);
 float fr=thick(smax(out2,-hole,1.4),p.z,3.6,2.4);float ice=fr-broken(p*vec3(.8,1,1),4.8,1.3,.5);o=U(o,vec2(ice,ICE));o=U(o,hollow(max(p.z+2.,out2+2.)));
 if(q.x<92.){for(int i=0;i<6;i++){float t=float(i);vec3 a=vec3(90.-t*.4,12.5+t*2.5,2.6-t*1.5),c=vec3(7.+t*12.5,2.+t*3.7,.6-t*1.5),b=vec3(54.+t*6.,1.6+t*4.6,3.-t*1.5);o=U(o,vec2(blade(q,a,b,c,4.6-.2*t,1.5)-.12*sin(q.x*1.3+q.y*2.6)*.5,ICE));}
  for(int i=0;i<3;i++){float t=float(i);vec3 a=vec3(87.,42.-t*1.6,-1.-t*.9),c=vec3(52.+t*11.,46.8+t*2.4,-2.-t*.9),b=vec3(72.+t*3.,44.6+t*1.6,-1.-t*.9);o=U(o,vec2(blade(q,a,b,c,3.4,1.5),ICE));}
  o=U(o,vec2(horn(q,vec3(90,14.5,2.),vec3(74,3.,3.4),vec3(44,2.6,1.),3.2,0.,0.)-cut(p,4.,.8),ICE));}
 // a crown of crystals, snow on the frame, icicles under it
 for(int i=0;i<7;i++){float t=float(i)-3.;o=U(o,vec2(crystal(p,vec3(118.+t*7.4,16.,-3.),vec3(118.+t*9.6+1.5*sin(t*4.),1.6+abs(t)*1.5+1.4*sin(t*7.+1.),-1.),2.6+.7*sin(t*3.),t+20.),ICE));}
 float s=(deep(p,3.,3.)+.7)*(p.y>28.?.45:1.);vec3 u=p+vec3(0,s,-.3);float uh=gem(u.xy-vec2(118,28.25),vec2(32,11.25),2.),uo=gem(u.xy-vec2(118,28.),vec2(37.5,16.4),7.);o=U(o,vec2(smax(thick(smax(uo,-uh,1.4),u.z,3.7,2.6),-(ice-.1),.6),SNOW));
 float j=clamp(floor((p.x-90.)/5.6+.5),0.,10.),xi=90.+j*5.6+2.*(h1(vec3(j,1,1))-.5);o=U(o,vec2(icicle(p,vec3(xi,43.2,.6),1.9+.8*h1(vec3(j,3,1)),6.+13.*pow(h1(vec3(j,2,3)),1.3),j),CLEAR));
 return o;}
