// 95 84
// dark green armour round the rank; black plates over its left side with a red lamp, steel under it
vec3 map(vec3 p){
 vec2 q=p.xy-vec2(48,40);float hole=rect(q,vec2(36.6,30.),2.),out_=cut(q,vec2(43.4,36.4),9.);vec3 o=FAR;
 float b=smax(plate(out_,p.z,3.6,1.7),-(hole-1.2),.5);b=groove(b,abs(q.x-14.)-13.+q.y*.0,p.z-3.4,.32,.9);float panel=abs(q.x-14.)<13.||(abs(q.y)<17.&&q.x>30.)?1.:0.;b=groove(b,abs(q.y)-17.,p.z-3.4,.3,q.x>30.?.9:.01);o=U(o,b,PAINT,panel);
 o=U(o,length(vec2(max(abs(hole-1.)-.2,0.),(p.z-3.6)*.85))-1.05,STEEL,.05);o=U(o,hollow(max(p.z+2.,hole-1.2)));
 // the black plates
 float g=six(p.xy,vec2(.8,21.),vec2(1.2,8.),vec2(9.,.6),vec2(44.,1.4),vec2(36.,8.),vec2(12.,8.4));g=max(g,-(hole-2.2));float w=pad(g,p.z-2.2,3.9,3.);w=groove(w,p.x-p.y*.6-17.,p.z-5.6,.34,1.);o=U(o,w,CAST);
 for(int i=0;i<3;i++){float t=float(i);float f=five(p.xy,vec2(.8+t*.7,24.+t*10.5),vec2(9.4,20.+t*10.5),vec2(9.4,31.+t*10.5),vec2(5.,35.4+t*10.5),vec2(.8+t*.7,33.+t*10.5));o=U(o,pad(f,p.z-2.8+t*.7,3.3,2.6),CAST,mod(t,2.));}
 // steel under it, a red lamp
 float y=six(p.xy,vec2(9.,71.6),vec2(80.,71.6),vec2(74.,80.),vec2(52.,83.),vec2(24.,83.),vec2(4.,74.));float k=plate(y,p.z-1.2,3.2,1.5);k=groove(k,abs(p.x-39.)-20.+(p.y-76.)*.6,p.z-4.2,.32,.9);o=U(o,k,STEEL,.2);
 o=slit(o,p,vec3(39.,77.2,3.6),vec2(9.,1.6));o=screw(o,p,vec3(14.6,75.6,4.4),1.05,.6);o=screw(o,p,vec3(65.4,76.,4.4),1.05,1.6);
 float n=clamp(floor((p.x-64.)/4.4+.5),-2.,2.);o=U(o,box(vec3(p.x-64.-n*4.4+(p.y-6.4)*.5,p.y-6.4,p.z-3.),vec3(1.,1.4,.9),.3),BLACK);o=screw(o,p,vec3(87.4,13.4,3.4),1.,.2);
 return o;}
