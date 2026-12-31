// 136 36
// olive leather in a brass rim with copper corners; a cog wheel on the left
vec3 map(vec3 p){vec2 q=p.xy-vec2(68,18.25);float hole=rect(q,vec2(59,10.75),2.),out_=rect(q,vec2(65.,15.8),4.);vec3 o=FAR;
 o=U(o,smax(plate(out_,p.z,2.8,1.2),-(hole-1.),.4),PAINT);o=U(o,bead(abs(out_+.8)-.85,.85,p.z-2.5),GOLD);o=U(o,length(vec2(max(abs(hole-1.)-.2,0.),(p.z-2.8)*.8))-1.05,GOLD);o=U(o,hollow(max(p.z+2.,hole-1.)));
 o=rivet(o,vec3(q.x,abs(q.y),p.z),vec3(clamp(floor(q.x/12.+.5),-3.,4.)*12.,13.4,3.),.8,GOLD);
 float b=length(vec2(q.x,abs(q.y))-vec2(61.8,12.8))-4.4;o=U(o,dome(max(b,-(hole-2.)),p.z-2.2,2.6,1.3),CAST);o=rivet(o,vec3(q.x,abs(q.y),p.z),vec3(62.4,13.2,4.7),1.3,GOLD);
 vec3 w=wheel(FAR,p-vec3(8.4,8.2,4.4),7.6,12.,1.9,5.,.2,STEEL,.05,1.);w.x=max(w.x,-(hole-1.8));return U(o,w);}
