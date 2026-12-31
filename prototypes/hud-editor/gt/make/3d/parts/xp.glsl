// 225 16
// the bar is a tube in alloy that ends in a chrome exhaust (10 on the left and 26 on the right stay as they are, the middle is stretched)
vec3 map(vec3 p){vec2 q=p.xy-vec2(105,8);float hole=rect(q,vec2(100.7,2.9),.8),out_=rect(q,vec2(104.,6.),1.4);vec3 o=vec3(smax(plate(out_,p.z,1.7,.8),-hole,.3),CARBON,0.);
 o=U(o,bead(abs(hole-.8)-.75,.75,p.z-1.),STEEL);o=U(o,bead(abs(out_+.7)-.7,.7,p.z-1.),CAST);o=U(o,hollow(max(p.z+1.2,hole-1.)));
 o=U(o,box(p-vec3(204.,8.,1.),vec3(3.4,6.6,3.),1.2),PAINT);vec3 A=vec3(206.,8.,.8),B=vec3(213.6,8.,.8);o=U(o,rod(p,A,B,3.6,3.6,.4).x,CHROME);o=U(o,rod(p,vec3(207.6,8.,.8),vec3(222.,8.,.8),4.4,5.9,.6).x,CHROME,1.);return U(o,rod(p,vec3(221.6,8.,.8),vec3(223.,8.,.8),4.6,4.6,.3).x,BLACK);}
