// 396 52
// the frame of the two bars: a race car's wheel at each end under a painted fender with a stripe and a headlight; chrome side exhausts run under the bars to a badge in the
// middle. The bars show through it, 302 by 17 from (47,18)
const vec2 G=vec2(23.6,27.6);
vec3 map(vec3 p){
 vec3 q=vec3(198.-abs(p.x-198.),p.yz);float slot=rect(vec2(p.x-198.,p.y-26.5),vec2(151.2,9.),1.6);vec3 o=FAR;vec2 a=q.xy;
 // two rails: light alloy above, dark below
 o=U(o,max(length(vec2(q.y-16.4,q.z))-1.5,46.-q.x),STEEL);if(q.x>100.){float x=clamp(floor((q.x-128.)/23.+.5),0.,3.)*23.+128.;o=U(o,box(q-vec3(x,16.7,.6),vec3(3.,1.5,1.7),.5),PAINT);}o=U(o,max(length(vec2(q.y-37.6,q.z))-2.,46.-q.x),CAST);
 // the side exhausts on carbon
 o=U(o,plate(five(a,vec2(50.,38.),vec2(182.,38.),vec2(176.,43.),vec2(140.,46.6),vec2(56.,49.)),q.z+3.,2.4,1.),CARBON);
 {vec3 A=vec3(66.,42.8,.6),B=vec3(178.,42.8,.6);o=pipe(o,q,A,B,2.5,CHROME,0.);float x=clamp(floor((q.x-88.)/34.+.5),0.,2.)*34.+88.;o=U(o,box(q-vec3(x,42.8,1.2),vec3(3.4,3.2,2.8),.8),CAST);o=U(o,box(vec3(q.x-x,abs(q.y-42.8)-1.,q.z-4.),vec3(2.2,.35,.4),.2),BLACK);
  vec3 C=vec3(72.,48.2,-.2),D=vec3(132.,48.2,-.2);o=exhaust(o,q,C,D,1.85);o=U(o,rod(q,vec3(84.,C.yz),vec3(88.,C.yz),2.5,2.5,.4).x,CAST);}
 // the badge in the middle: a painted shield with a stripe, wings of alloy, a light
 vec2 m=vec2(abs(p.x-198.),p.y);vec3 e=vec3(m,p.z);
 {o=U(o,plate(quad(m,vec2(10.,39.4),vec2(44.,39.4),vec2(36.,42.4),vec2(12.,45.4)),p.z-1.4,2.2,.8),STEEL);o=U(o,plate(quad(m,vec2(10.,45.8),vec2(32.,43.4),vec2(26.,46.2),vec2(8.,49.4)),p.z-1.2,2.2,.8),STEEL,.3);
  float y=six(m,vec2(-9.,38.6),vec2(17.,38.6),vec2(18.6,41.),vec2(10.6,48.6),vec2(4.,51.7),vec2(-9.,51.7));o=U(o,plate(y,p.z-1.,3.6,.6),BLACK);o=panel(o,y+1.3,p.z-1.8,3.9,1.2,livery(m.x-8.6-(m.y-44.)*-.5,1.1));
  float v=max(max(abs(m.y-m.x*-.72-48.)-1.5,m.x-6.4),40.6-m.y);o=U(o,plate(v,p.z-5.,1.2,.5),CHROME);}
 if(q.x>112.)return o;
 // the wheel, a splitter under it
 vec3 g=q-vec3(G,0.);float l=length(g.xy);
 o=tyre(o,g,22.6,.26,0.);
 o=U(o,plate(five(a,vec2(30.,45.4),vec2(47.,39.8),vec2(70.,39.8),vec2(64.,46.),vec2(34.,51.)),q.z-2.4,2.4,1.),PAINT,livery(a.x-56.+(a.y-43.)*.6,1.3));
 // the block the bars come out of
 o=U(o,smax(plate(rect(a-vec2(43.6,26.6),vec2(4.4,13.8),1.2),q.z-2.4,3.2,1.2),-(slot+.2),.3),CAST);for(int j=0;j<2;j++)o=bolt(o,q,vec3(43.2,j==0?15.6:37.8,5.2),1.5);
 for(int j=0;j<3;j++){float t=float(j)-1.;o=U(o,smax(box(q-vec3(42.6,26.6+t*4.6,5.2),vec3(2.,1.1,.7),.4),-(slot+.2),.2),LAMP,1.);}
 // the fender: an arch over the wheel that goes on over the bars, a stripe along it, a headlight, slits
 {float d=max(abs(l-21.8)-3.5,max(g.y+4.,g.x-13.));d=max(d,-g.x*.94+g.y*.34-3.);float f=five(a,vec2(27.,14.4),vec2(27.,3.4),vec2(54.,3.4),vec2(82.,9.),vec2(108.,14.4));f=max(f,20.-l);float w=smin(d,f,2.5);
  float st=g.x<6.?l-22.4:(a.y-(5.4+max(a.x-46.,0.)*.150));o=U(o,dome(w,q.z-3.,3.4,1.5),PAINT,livery(st,.95));
  o=eye(o,q,vec3(64.,11.2,6.),-.13,vec2(7.6,1.7),2.);o=vent(o,q,vec3(41.4,10.6,6.2),3.6,2.1,1.);}
 return o;}
