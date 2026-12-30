// 136 36
// the taxi meter: chrome round the glass, a red cap with a fin on the left, two lamps on the right
vec3 map(vec3 p){vec2 q=p.xy-vec2(68,18.25);float hole=rect(q,vec2(59,10.75),3.6),out_=rect(q,vec2(64.6,15.4),6.);vec3 o=FAR;
 float b=smax(thick(out_,p.z,3.,1.9),-(hole-1.),.5);b=groove(b,out_+1.7,p.z-2.9,.26,.6);o=U(o,b,PAINT);o=U(o,length(vec2(max(abs(hole-.9)-.2,0.),(p.z-2.8)*.85))-1.05,CHROME);o=U(o,hollow(max(p.z+2.,hole-1.)));
 float f=five(p.xy,vec2(30.,5.),vec2(15.,2.6),vec2(2.,.4),vec2(.6,1.2),vec2(5.,20.));f=smax(f,-(hole-1.8),.4);o=U(o,fin(f,p.z-1.2,3.2),p.x+p.y<6.8?LAMP:PAINT,0.);
 float k=clamp(floor((p.x-76.)/6.+.5),0.,6.);o=U(o,box(vec3(p.x-76.-k*6.,p.y-5.,p.z-2.8),vec3(2.,.7,.9),.6),LAMP,0.);
 float r=max(length(vec2(p.y-32.9,p.z-.6))-2.,max(16.-p.x,p.x-112.+(p.y-32.)*1.));o=U(o,r,HEAT,sat((p.x-20.)/84.));for(int i=0;i<2;i++)o=U(o,box(p-vec3(34.+float(i)*50.,32.6,1.),vec3(1.3,2.9,2.6),1.),CHROME);
 return o;}
