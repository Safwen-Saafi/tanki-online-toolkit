// 95 84
// a kitten's head round the rank: two ears, pink candy with pearls, lace below and a bow with a bell
vec3 map(vec3 p){
 vec2 q=p.xy-vec2(48,40);vec3 o=FAR,s=vec3(abs(q.x),q.y,p.z);float hole=rect(q,vec2(36.6,30.),2.);
 if(q.y>24.&&s.x<42.)o=lace(o,vec3(q.x,p.yz),76.6,1.,7.,-1.2,0.);
 {float w=q.x>0.?2.+smoothstep(.5,-.5,cap2(q,vec2(42.,-36.),vec2(38.,-28.),8.,7.)):0.;vec3 e=ear(FAR,s-vec3(0.,0.,3.4),vec2(20.,-31.6),vec2(43.4,-14.),vec2(41.6,-37.2),1.8,3.8,FUR,w);e.x=smax(e.x,-(hole-2.2),.3);o=U(o,e.x,e.y,e.z);}
 float d=rect(q-vec2(0.,.6),vec2(43.8,35.8),9.);o=U(o,smax(puff(d,p.z,4.8,4.6),-(hole-1.2),.4),CANDY,0.);
 o=U(o,length(vec2(max(abs(hole-1.3)-.4,0.),(p.z-4.)*.8))-1.05,GOLD);o=U(o,hollow(max(p.z+2.,hole-1.2)));
 {float y=clamp(floor(q.y/9.+.5),-2.,2.)*9.;o=pearl(o,vec3(s.x,q.y-y,p.z),vec3(40.7,0.,4.6),1.25);}
 {float x=clamp(floor(q.x/9.+.5),-1.,1.)*9.;o=pearl(o,vec3(q.x-x,q.y,p.z),vec3(0.,-33.2,4.6),1.2);}
 o=bow(o,vec3(q,p.z),vec3(0.,35.6,6.),12.,0.,SATIN,0.);return bell(o,vec3(q,p.z),vec3(0.,37.8,10.4),4.);}
