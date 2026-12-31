// 225 16
// the bar lies in a steel trough that ends in the gun barrel of Tsunami XT with its black ring
vec3 map(vec3 p){vec2 q=p.xy-vec2(105,8);float hole=rect(q,vec2(100.7,2.9),.8),out_=cut(q,vec2(104.,6.),3.);vec3 o=vec3(smax(plate(out_,p.z,1.8,.8),-hole,.3),STEEL,.4);
 o=U(o,plate(abs(hole-.7)-.65,p.z-1.,1.2,.4),STEEL,.0);o=U(o,hollow(max(p.z+1.2,hole-1.)));
 vec3 a=p-vec3(0,8.,.4);float r=length(a.yz);o=U(o,dome(six(vec2(p.x,abs(a.y)),vec2(200.4,-9.),vec2(200.4,6.),vec2(202.,7.2),vec2(207.,7.2),vec2(209.,5.),vec2(209.,-9.)),p.z-.6,2.8,1.2)*1.,p.x<200.?STEEL:CAST,1.);
 o=U(o,smax(r-5.,max(207.-p.x,p.x-221.),.5),HEAT,sat((p.x-206.)/15.)*.72);o=U(o,smax(r-5.9,abs(p.x-212.6)-1.1,.4),STEEL,.4);o=U(o,smax(smax(r-5.9,abs(p.x-221.)-1.5,.4),3.2-r,.3),CAST,1.);return o;}
