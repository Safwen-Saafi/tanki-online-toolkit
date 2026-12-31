// 396 52
// the frame of the two bars: the side of an old tank. A wheel in its track at each end under a chipped fender with a hooded lamp, the track runs on under the bars over small
// wheels, a steel badge with two stripes in the middle. The bars show through it, 302 by 17 from (47,18)
const vec2 G=vec2(23.6,27.6);
vec3 map(vec3 p){
 vec3 q=vec3(198.-abs(p.x-198.),p.yz);float slot=rect(vec2(p.x-198.,p.y-26.5),vec2(151.2,9.),1.6);vec3 o=FAR;vec2 a=q.xy;
 // two rails: light steel above with bolts, dark below
 o=U(o,max(length(vec2(q.y-16.4,q.z))-1.5,46.-q.x),STEEL);if(q.x>100.){float x=clamp(floor((q.x-129.)/23.+.5),0.,3.)*23.+129.;o=U(o,box(q-vec3(x,16.6,.6),vec3(2.4,1.5,1.7),.6),PAINT);}o=U(o,max(length(vec2(q.y-37.6,q.z))-2.,46.-q.x),CAST);
 // the lower run of the track and its small wheels
 o=run(o,q,47.2,36.,186.,6.4);
 {float x=clamp(floor((q.x-66.)/21.+.5),0.,5.)*21.+66.;o=roller(o,q-vec3(x,43.2,1.2),4.);}
 // the badge in the middle: a steel shield, two stripes as on a sleeve
 vec2 m=vec2(abs(p.x-198.),p.y);
 {o=U(o,plate(quad(m,vec2(10.,39.4),vec2(40.,39.4),vec2(33.,42.6),vec2(12.,45.4)),p.z-3.,2.2,.8),PAINT);
  float y=six(m,vec2(-9.,38.6),vec2(16.,38.6),vec2(17.4,41.),vec2(12.,47.6),vec2(4.4,51.6),vec2(-9.,51.6));o=U(o,plate(y,p.z-2.4,4.,1.2),STEEL,.1);o=U(o,plate(y+1.9,p.z-3.6,3.5,.6),PAINT);
  for(int i=0;i<2;i++){float v=max(max(abs(m.y-m.x*.52-42.2-float(i)*3.6)-.95,m.x-8.6+float(i)*1.8),-1.);o=U(o,plate(v,p.z-6.7,1.,.4),CREAM);}}
 if(q.x>112.)return o;
 // the wheel in its track
 vec3 g=q-vec3(G,0.);float l=length(g.xy);
 o=tread(o,g,22.8,.26);
 // the block the bars come out of
 o=U(o,smax(plate(rect(a-vec2(43.6,26.6),vec2(4.4,13.8),1.2),q.z-2.4,3.2,1.2),-(slot+.2),.3),STEEL,.35);for(int j=0;j<2;j++)o=bolt(o,q,vec3(43.2,j==0?15.8:37.4,5.4),1.7);
 o=U(o,smax(plate(rect(a-vec2(43.,26.6),vec2(2.6,6.4),1.),q.z-4.8,1.6,.7),-(slot+.4),.2),PAINT);
 // the fender: over the wheel and on over the bars; ridges, a hooded lamp, a worn stripe at its end
 {float d=max(abs(l-21.8)-3.7,max(g.y+4.,g.x-13.));d=max(d,-g.x*.94+g.y*.34-3.);float f=five(a,vec2(27.,14.6),vec2(27.,3.2),vec2(58.,3.2),vec2(80.,8.4),vec2(110.,14.6));f=max(f,20.-l);float w=smin(d,f,2.5);
  o=U(o,dome(w,q.z-3.,3.4,1.5),PAINT,livery(a.x-86.,2.4));
  o=ribs(o,q,vec3(39.,8.6,6.2),4.6,2.7,2.,.35);o=eye(o,q,vec3(63.,10.6,6.),-.13,vec2(4.6,1.9),2.);o=bolt(o,q,vec3(76.,11.2,5.6),1.3);o=bolt(o,q,vec3(16.,6.2,6.),1.3);}
 return o;}
