// 136 36
// dark green armour with cut corners, black plates on the left, a red lamp on top
vec3 map(vec3 p){vec2 q=p.xy-vec2(68,18.25);float hole=rect(q,vec2(59,10.75),2.),out_=cut(q,vec2(65.,16.),7.);vec3 o=FAR;
 float b=smax(plate(out_,p.z,3.2,1.4),-(hole-1.),.4);b=groove(b,abs(q.x-8.)-30.+q.y*.5,p.z-3.,.3,.8);o=U(o,b,PAINT);o=U(o,plate(abs(hole-.9)-.85,p.z-2.,1.7,.5),STEEL,.05);o=U(o,hollow(max(p.z+2.,hole-1.)));
 float g=six(p.xy,vec2(1.,17.),vec2(1.,7.),vec2(8.,.8),vec2(32.,1.),vec2(25.,6.2),vec2(9.,6.4));g=max(g,-(hole-1.9));o=U(o,dome(g,p.z-1.8,3.2,1.5),CAST);
 g=six(p.xy,vec2(1.,20.),vec2(1.,29.),vec2(8.,35.6),vec2(24.,35.4),vec2(19.,30.6),vec2(9.,30.));g=max(g,-(hole-1.9));o=U(o,dome(g,p.z-1.8,3.2,1.5),CAST,1.);
 o=slit(o,p,vec3(92.,4.9,2.2),vec2(7.,1.1));o=screw(o,p,vec3(121.,32.,3.),1.,.5);return o;}
