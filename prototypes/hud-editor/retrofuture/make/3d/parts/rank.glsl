// 95 84
// a red frame with two tail fins on the left; a chrome bezel, a grille and two pipes under it
vec3 map(vec3 p){
 vec2 q=p.xy-vec2(48,40);float hole=rect(q,vec2(36.6,30.),4.5),out_=rect(q,vec2(43.,36.2),8.);vec3 o=FAR;
 float b=smax(thick(out_,p.z,3.8,2.7),-(hole-1.2),.6);b=groove(b,out_+2.3,p.z-3.6,.32,.8);o=U(o,b,PAINT);
 o=U(o,length(vec2(max(abs(hole-1.1)-.2,0.),(p.z-3.6)*.85))-1.2,CHROME);o=U(o,hollow(max(p.z+2.,hole-1.2)));
 // the fins
 for(int i=0;i<2;i++){vec2 f=i==0?p.xy:vec2(p.x,80.-p.y);float d=five(f,vec2(38.,7.),vec2(17.,3.6),vec2(2.4,.4),vec2(.8,1.2),vec2(6.5,30.));d=smax(d,-(hole-2.2),.4);float w=smax(fin(d,p.z-1.2,3.6),-(length(vec2((f.y-3.6)-(f.x-3.)*.62,p.z-4.4))-.5),.3);o=U(o,w,f.x+f.y<8.4?LAMP:PAINT,0.);}
 // the lights of the badge on top, slots below
 float s=p.x-48.;for(int i=0;i<3;i++){float t=float(i)-1.;o=U(o,box(p-vec3(56.+t*7.,6.8,3.6),vec3(2.4,.85,.9),.7),LAMP,0.);}
 float k=clamp(floor(s/4.6+.5),-4.,4.);o=U(o,box(vec3(s-k*4.6,p.y-73.4,p.z-3.3),vec3(1.2,1.5,.9),.9),BLACK);
 // the pipes
 for(int i=0;i<2;i++){float t=float(i),y=78.4+t*2.6;float r=max(length(vec2(p.y-y,p.z+.6))-1.9,max(14.+t*6.-p.x,p.x-84.+t*9.+(p.y-y)));o=U(o,r,HEAT,sat((p.x-16.)/64.));}
 for(int i=0;i<2;i++)o=U(o,box(p-vec3(26.+float(i)*40.,79.4,0.),vec3(1.4,3.4,2.4),1.),CHROME);
 o=screw(o,p,vec3(86.6,8.4,3.2),1.2,.6);o=screw(o,p,vec3(86.6,71.6,3.2),1.2,1.7);
 return o;}
