// 236 64
// the clock: a tapered green hull round the time, its black steel laid on in steps as on Viking; Hornet's wings over the score bars, each feather its own, on a
// steel arm with a hinge; a red lamp under a black hood on top, green blades with a steel edge below
float feather(vec2 a,float z,vec2 b,vec2 e,float w){vec2 u=e-b;float l=length(u);u/=l;vec2 q=vec2(dot(a-b,u),dot(a-b,vec2(-u.y,u.x)));float d=five(q,vec2(0.,-w),vec2(l*.80,-w),vec2(l,w*.35),vec2(l*.90,w),vec2(0.,w));return dome(d,z+abs(q.y)*.34-q.x*.012,2.6,1.1);}
vec3 map(vec3 p){
 vec3 q=vec3(abs(p.x-118.),p.yz),o=FAR;vec2 a=q.xy;float hole=rect(vec2(a.x,a.y-28.75),vec2(38.5,14.25),2.);
 // the hull and the steel lip of the hole
 float h=six(a,vec2(-9.,7.),vec2(35.,7.),vec2(47.,14.4),vec2(47.,30.),vec2(41.4,48.4),vec2(-9.,48.4));float b=smax(plate(h,p.z,4.,2.),-(hole-1.4),.5);b=groove(b,a.y-46.+(a.x-30.)*.2,p.z-3.6,.3,.8);o=U(o,b,PAINT);
 o=U(o,length(vec2(max(abs(hole-1.3)-.4,0.),(p.z-3.9)*.8))-1.05,STEEL,.0);o=U(o,hollow(max(p.z+2.,hole-1.4)));
 // black steel in steps at both sides of the time
 float k=six(a,vec2(40.8,12.),vec2(44.4,11.6),vec2(48.,14.8),vec2(48.,24.6),vec2(45.4,27.8),vec2(40.8,27.8));o=U(o,dome(k,p.z-3.4,3.2,1.4),CAST,1.);
 k=five(a,vec2(40.8,29.6),vec2(45.8,29.6),vec2(47.6,27.6),vec2(46.6,33.4),vec2(41.6,43.4));k=max(k,40.8-a.x);o=U(o,dome(k,p.z-2.8,3.,1.3),CAST);
 // the wing: five feathers that fan out, the longest on top
 for(int i=0;i<5;i++){float t=float(i);vec2 e=i==0?vec2(112.,2.8):(i==1?vec2(101.,6.2):(i==2?vec2(88.6,9.2):(i==3?vec2(75.4,11.4):vec2(62.,12.8))));vec2 s=vec2(62.-t*6.,3.2+t*1.1);o=U(o,feather(a,q.z-3.8+t*.9,s,e,2.7),CAST,mod(t+1.,2.));}
 // its arm, and the hinge it turns on
 float r=six(a,vec2(30.,1.2),vec2(62.,.6),vec2(84.,1.6),vec2(66.,4.4),vec2(46.,8.4),vec2(33.,9.));float g=plate(r,q.z-4.6,3.4,1.2);g=groove(g,a.x-56.+(a.y-3.)*.7,q.z-7.8,.3,.8);g=groove(g,a.x-68.+(a.y-3.)*.7,q.z-7.6,.3,.8);o=U(o,g,STEEL,.1);
 vec2 c=a-vec2(38.6,6.4);float l=length(c);o=U(o,plate(l-5.,q.z-5.6,3.4,1.),STEEL,.6);o=U(o,plate(abs(l-3.4)-.7,q.z-7.,2.4,.4),STEEL,.05);o=screw(o,q,vec3(38.6,6.4,8.6),1.7,.6);
 // the hood on top with its lamp
 o=U(o,plate(six(a,vec2(-9.,2.),vec2(20.,2.),vec2(31.,8.4),vec2(24.,13.2),vec2(12.,14.4),vec2(-9.,14.4)),p.z-3.2,3.6,1.3),STEEL,.35);
 float w=six(a,vec2(-9.,.6),vec2(8.,.6),vec2(27.,4.2),vec2(24.,9.6),vec2(9.6,6.2),vec2(-9.,6.2));w=dome(w,p.z-5.4,3.8,1.6);w=groove(w,a.x-12.-(a.y-3.)*.5,p.z-9.,.3,.9);o=U(o,w,CAST);o=U(o,plate(quad(a,vec2(-9.,.2),vec2(4.4,.2),vec2(3.,6.8),vec2(-9.,6.8)),p.z-6.4,3.8,1.),STEEL,.1);
 o=slit(o,p,vec3(118.,9.6,6.4),vec2(6.6,1.5));
 // the blades below: steel under green
 o=U(o,plate(six(a,vec2(33.,49.),vec2(60.,46.6),vec2(99.,43.2),vec2(74.,52.4),vec2(42.,58.),vec2(32.,56.4)),q.z+.2,2.2,.9),STEEL,.3);
 float f=six(a,vec2(27.,47.),vec2(41.,47.),vec2(49.,42.4),vec2(87.,42.6),vec2(68.,49.4),vec2(36.,55.));f=plate(f,q.z-1.8,3.2,1.5);f=groove(f,a.x-68.+(a.y-46.)*.9,q.z-4.8,.32,.9);f=groove(f,a.y-50.2+(a.x-44.)*.10,max(q.z-4.8,(a.x-52.)*.4),.28,.8);o=U(o,f,PAINT);
 for(int i=0;i<3;i++){float t=float(i);o=U(o,box(vec3(q.x-54.-t*4.2+(q.y-46.4)*.6,q.y-46.4,q.z-4.6),vec3(1.1,1.7,.8),.3),BLACK);}o=screw(o,q,vec3(46.4,47.2,5.),1.1,.6);
 o=U(o,dome(five(a,vec2(74.,42.),vec2(92.,41.8),vec2(82.,46.8),vec2(71.,49.4),vec2(70.,46.)),q.z-3.,2.8,1.2),CAST,1.);
 // the chin under the time, with its slots
 float n=five(a,vec2(-9.,45.4),vec2(29.,45.4),vec2(26.,51.),vec2(15.,55.4),vec2(-9.,55.4));o=U(o,plate(n,p.z-2.6,3.4,1.4),PAINT,1.);
 for(int i=0;i<3;i++){float t=float(i);o=U(o,box(vec3(q.x-3.6-t*5.6+(q.y-50.4)*.5,q.y-50.4,q.z-5.6),vec3(1.5,2.,.8),.4),BLACK);}
 return o;}
