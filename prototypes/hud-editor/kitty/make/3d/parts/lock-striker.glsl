// 108 108
// four white paws in satin cuffs reach for the enemy from the corners, their claws out, a bell on each cuff; pearls between them
vec3 map(vec3 p){vec2 c=p.xy-54.;float l=length(c);if(l<24.)return vec3(24.-l+2.,GUARD,0.);float a=atan(c.x,-c.y),k=floor(a/1.5708),m=(k+.5)*1.5708;vec2 e=c*rot(-m);vec3 g=vec3(e.x,-e.y,p.z),o=FAR,q=vec3(abs(g.x),g.yz);
 {float t=6.28318/52.,b=(fract(a/t+.5)-.5)*t;o=U(o,length(vec2(max(abs(l-46.8)-.2,0.),p.z))-1.1,GOLD);if(q.x>9.)o=U(o,length(vec3(b*l,l-46.8,p.z-1.))-1.75,PEARL);}
 o=mitt(o,g,vec3(0.,38.6,4.),8.6,3.14159,0.);
 for(int i=-1;i<=1;i++){float x=float(i)*4.6;o=U(o,bar(g,vec3(x,31.6+abs(float(i))*1.4,6.),vec3(x*.74,25.6+abs(float(i))*2.,4.6),1.25,.15),CLAW);}
 // the cuff: lace, satin, a line of gold
 if(g.y>40.){vec3 r=vec3(q.x,g.y-49.4+q.x*q.x*.035,p.z);{float x=(fract(g.x/4.6+.5)-.5)*4.6;float d=max(length(vec2(x,r.y-3.4))-2.5,q.x-11.4);o=U(o,puff(d,p.z-2.,4.,1.2),FUR,0.);}
  o=U(o,puff(rect(r.xy,vec2(10.4,3.6),2.),p.z-2.6,5.6,2.6),SATIN,0.);o=U(o,puff(rect(r.xy-vec2(0.,-3.),vec2(9.6,.8),.7),p.z-3.4,5.4,.8),GOLD);}
 return bell(o,vec3(c.x*0.+g.x,g.y,p.z),vec3(0.,49.6,9.6),3.1);}
