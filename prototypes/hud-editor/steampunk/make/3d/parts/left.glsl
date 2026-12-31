// 44 44
// a hatch of a boiler: copper with rivets, two brass hinges and a latch, a palmette on top; a steam pipe goes on under the whole row
vec3 map(vec3 p){
 vec2 q=p.xy-22.;vec3 o=FAR,s=vec3(abs(q.x),q.y,p.z);float hole=rect(q,vec2(13.7),2.6);
 vec2 e=q-vec2(0.,-.9);float d=rect(e,vec2(18.6,17.8),e.y<0.?7.:3.);o=U(o,smax(plate(d,p.z,2.8,1.2),-(hole-1.),.4),CAST);o=U(o,bead(abs(d+.8)-.8,.8,p.z-2.6),CAST);
 o=U(o,length(vec2(max(abs(hole-1.1)-.2,0.),(p.z-3.)*.8))-1.15,GOLD);o=U(o,hollow(max(p.z+2.,hole-1.)));
 o=rivet(o,s,vec3(16.9,clamp(floor(q.y/6.+.5),-1.,1.)*6.,3.3),.9,GOLD);o=rivet(o,s,vec3(14.6,-15.4,3.3),1.,GOLD);
 // hinges on the left, a latch on the right
 {vec3 h=vec3(q.x+18.9,abs(q.y+1.)-10.4,p.z-3.);o=U(o,rod(h,vec3(0.,-2.9,0.),vec3(0.,2.9,0.),1.9,1.9,.4).x,GOLD);o=U(o,box(h-vec3(3.,0.,.2),vec3(2.4,1.5,.8),.4),GOLD);}
 {vec3 h=vec3(q.x-18.8,q.y+1.,p.z-3.6);o=U(o,box(h,vec3(1.5,4.6,1.4),.7),STEEL,.1);o=rivet(o,h,vec3(0.,0.,1.3),1.3,GOLD);}
 // the palmette
 o=fan(o,p-vec3(0,0,3.6),vec2(22.,5.9),0.,5.6,GOLD);
 // the pipe, with a flange at both ends
 vec3 A=vec3(-1.,40.6,.4),B=vec3(45.,40.6,.4);o=U(o,length(vec2(p.y-40.6,p.z-.4))-2.5,CAST);o=band(o,p,A,B,.5,3.2,1.5,GOLD);o=U(o,rod(vec3(s.x,p.yz),vec3(17.6,40.6,.4),vec3(20.2,40.6,.4),3.3,3.3,.4).x,STEEL,.1);
 return o;}
