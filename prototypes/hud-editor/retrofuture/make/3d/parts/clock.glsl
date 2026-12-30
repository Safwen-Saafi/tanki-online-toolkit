// 236 64
// the clock in a housing with the steps of the RF badge; speed lines over the score bars, exhaust pipes under them
vec3 map(vec3 p){
 vec3 q=vec3(118.-abs(p.x-118.),p.yz);vec2 c=vec2(118.-q.x,p.y-28.75);vec3 o=FAR;float hole=rect(c,vec2(38.5,14.25),4.);
 float step_=4.*(1.-smoothstep(21.,25.,c.x)),out_=smax(rect(c,vec2(46.4,20.6),7.),abs(c.y)-20.6+step_*step(0.,c.y),1.);
 float b=smax(thick(out_,p.z,3.8,2.4),-(hole-1.6),.6);b=groove(b,out_+2.4,p.z-3.7,.3,.7);o=U(o,b,STEEL,.55);
 o=U(o,length(vec2(max(abs(hole-1.5)-.4,0.),(p.z-3.7)*.8))-1.35,CHROME);o=U(o,length(vec2(out_+.6,p.z-1.2))-1.15,CHROME);o=U(o,hollow(max(p.z+2.,hole-1.5)));
 // three amber lamps at each side
 for(int i=0;i<3;i++){float t=float(i)-1.;o=lamp(o,q,vec3(76.,28.75+t*8.4,3.6),vec3(0,0,1),1.75,1.7,0.);}
 // the speed lines: over the bars, the longest on top
 for(int i=0;i<3;i++){float t=float(i);vec3 a=vec3(80.,5.2+t*4.1,.8),z=vec3(9.+t*15.,3.+t*4.3,.2);float d=quad(q.xy,vec2(86.,a.y-1.9),vec2(86.,a.y+1.7),vec2(z.x,z.y+.5),vec2(z.x-5.,z.y-.9));o=U(o,thick(d,q.z-.4,2.2,1.3),i==1?STEEL:CHROME);if(i==1)o=U(o,thick(d+.55,q.z-1.6,1.4,.6),LAMP,0.);}
 // pipes under the bars
 for(int i=0;i<3;i++){float t=float(i);vec3 a=vec3(88.,44.+t*3.4,-.5),m=vec3(66.,44.5+t*4.2,1.),z=vec3(28.+t*13.,45.4+t*4.5,1.);vec2 u=curve(q,a,m,z);float w=max(u.x-2.05,z.x+1.2-(q.y-z.y)*.8-q.x);w=smax(w,-max(length(vec2(q.y-z.y,q.z-z.z))-1.25,q.x-z.x-6.),.1);o=U(o,w,HEAT,.05+.95*u.y);}
 o=U(o,box(q-vec3(66.5,48.8,.8),vec3(1.4,6.6,3.),1.2),CHROME);
 // on top the propeller of the badge
 vec3 t=p-vec3(118.,7.4,5.6);o=U(o,length(vec2(length(t.xy)-5.7,t.z))-1.05,CHROME);o=turbine(o,t+vec3(0,0,.6),5.4,9.,2.,.6);
 for(int i=0;i<2;i++){float x=101.5-float(i)*5.;o=U(o,box(q-vec3(x,10.9,3.6),vec3(1.7,.75,.9),.6),LAMP,0.);}
 return o;}
