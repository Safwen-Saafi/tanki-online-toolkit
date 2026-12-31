// 108 108
// the kitten opens its mouth: ears on top, pink gums, four big fangs and small teeth that shut from above and below; a bell on each side
vec3 map(vec3 p){vec2 c=p.xy-54.;float l=length(c);vec3 o=FAR,m=vec3(abs(c.x),abs(c.y),p.z);if(l<20.)return vec3(20.-l+2.,GUARD,0.);
 float a=atan(m.x,m.y);
 if(c.y<0.){vec3 e=ear(FAR,vec3(m.x,c.y,p.z),vec2(17.,-44.),vec2(43.,-20.),vec2(42.6,-46.6),3.,4.6,FUR,c.x<0.?0.:3.);o=U(o,e.x,e.y,e.z);}
 float J=max(max(l-50.4,41.6-l),9.6-m.y);o=U(o,puff(J,p.z,6.,5.),FUR,c.x>0.&&c.y<0.?2.+smoothstep(.6,-.6,length(c-vec2(36.,-36.))-15.):0.);
 o=U(o,puff(max(abs(l-40.2)-2.6,10.8-m.y),p.z-1.,3.8,2.4),PAD,.1);
 for(int i=0;i<5;i++){float t=float(i)*.255;vec2 u=vec2(sin(t),cos(t)),v=vec2(dot(m.xy,vec2(u.y,-u.x)),dot(m.xy,u));bool big=i==2;float n=big?26.4:33.4,r=big?3.5:2.5;o=U(o,bar(vec3(v,p.z),vec3(0.,40.,3.),vec3(0.,n,2.4),r,.25),CLAW);}
 if(c.y>0.){o=bow(o,vec3(c,p.z),vec3(0.,47.4,7.),10.,0.,SATIN,0.);}
 else{float t=min(cap2(c,vec2(0.,-51.),vec2(0.,-45.),2.,.9),cap2(m.xy,vec2(6.8,50.4),vec2(6.,45.),1.7,.8));o=U(o,max(t,abs(p.z-5.9)-.35),FUR,3.);}
 return bell(o,vec3(m.x,c.y,p.z),vec3(46.6,0.,3.),6.);}
