// 656 92
// the dashboard of the car: red paint, chrome round the glass, a jet pod in both lower corners with pipes between them, a headlight in front, a tail fin and two lights behind
vec3 map(vec3 p){
 float M=size.x*.5;vec2 q=p.xy-vec2(M,46.5);float hole=rect(q,vec2(M-19.,25.5),5.),out_=rect(q,vec2(M-10.,34.),10.);vec3 o=FAR,m=vec3(M-abs(p.x-M),p.yz);
 float b=smax(thick(out_,p.z,4.4,3.),-(hole-1.6),.6);b=groove(b,out_+2.6,p.z-4.2,.34,.9);b=groove(b,m.x-74.+(p.y-16.)*.6*step(p.y,46.),p.z-4.2,.32,.9);
 // slots over the glass on the right, and lights
 float sx=p.x-(size.x-150.),n=clamp(floor(sx/6.+.5),0.,9.);float slot=rect(vec2(sx-n*6.,p.y-16.6),vec2(1.9,.95),.9);b=smax(b,-max(slot,2.6-p.z),.4);
 o=U(o,b,PAINT);if(slot<3.)o=U(o,max(slot-.3,abs(p.z-1.8)-.6),BLACK);
 o=U(o,length(vec2(max(abs(hole-1.4)-.5,0.),(p.z-3.8)*.8))-1.35,CHROME);o=U(o,hollow(max(p.z+2.4,hole-1.6)));
 for(int i=0;i<3;i++){float t=float(i);o=U(o,box(p-vec3(84.+t*9.,16.6,4.4),vec3(3.,.95,1.),.8),LAMP,0.);}
 // a chrome strip along the top
 o=U(o,max(length(vec2(p.y-12.4,p.z-4.))-.8,62.-m.x),CHROME);
 // the pipes under it, blue where they end
 for(int i=0;i<2;i++){float t=float(i),y=77.6+t*4.8,z=3.8-t*1.4,x1=M-23.-t*26.;float r=length(vec2(p.y-y,p.z-z));o=U(o,max(r-2.35,max(20.-m.x,m.x-x1+(p.y-y)*.9)),HEAT,sat((m.x-26.)/(x1-30.)));}
 float cn=clamp(floor((m.x-60.)/64.+.5),0.,floor((M-110.)/64.)),cx=60.+cn*64.;o=U(o,box(vec3(m.x-cx,p.y-80.,p.z-2.6),vec3(1.6,6.,4.),1.6),CHROME);
 // in the middle the grille
 float g=rect(vec2(q.x,p.y-80.4),vec2(24.,7.4),4.6);if(g<12.){o=U(o,smax(thick(g,p.z-1.6,4.4,1.8),-(g+2.3),.4),CHROME);o=U(o,max(g+1.,abs(p.z-1.4)-2.),BLACK);float k=clamp(floor(q.x/4.2+.5),-4.,4.);o=U(o,max(length(vec2(q.x-k*4.2,(p.z-3.2)*.8))-1.1,g+1.6),CHROME);}
 // the pods
 vec3 c=m-vec3(14.,78.,0);float l=length(c.xy);if(l<34.){float d=l-13.4;d=smin(d,five(m.xy,vec2(14.,66.),vec2(6.,56.),vec2(9.6,38.),vec2(12.4,38.),vec2(17.,66.)),3.);d=smax(d,-(hole-2.6),.6);o=U(o,smax(thick(d,m.z,6.,3.6),-(l-9.8),.6),PAINT);o=U(o,length(vec2(l-10.2,m.z-5.4))-1.35,CHROME);o=turbine(o,c-vec3(0,0,3.),9.6,11.,3.1,.62);}
 // the fins, up and out
 if(p.x>M){float f=five(m.xy,vec2(66.,13.5),vec2(30.,8.),vec2(3.4,.7),vec2(1.,2.),vec2(9.,36.));float w=smax(fin(f,m.z-1.6,4.4),-(length(vec2((m.y-5.)-(m.x-5.)*.40,m.z-5.4))-.6),.4);w=smax(w,-(hole-2.8),.5);o=U(o,w,m.x+m.y*.6<9.4?LAMP:PAINT,0.);
  for(int i=0;i<2;i++)o=U(o,box(m-vec3(13.6,40.+float(i)*9.,4.4),vec3(1.5,3.4,1.2),1.2),LAMP,1.);}
 else if(p.x<40.){vec3 h=p-vec3(12.4,15.,0);float d=smin(length(h.xy)-9.6,quad(p.xy,vec2(12.,7.),vec2(38.,12.6),vec2(38.,18.),vec2(8.,24.)),3.);d=smax(d,-(hole-2.4),.5);o=U(o,thick(d,p.z-.4,5.,3.2),PAINT);o=lamp(o,p,vec3(12.4,15.,5.),vec3(0,0,1),5.4,3.4,0.);}
 float rn=clamp(floor((m.x-196.)/52.+.5),0.,floor((M-200.)/52.));o=screw(o,m,vec3(196.+rn*52.,16.6,4.2),1.2,rn);
 return o;}
