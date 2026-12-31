// 108 108
// four painted arrows with a stripe look at the enemy from the corners; between them pieces of a tyre
vec3 map(vec3 p){vec2 c=p.xy-54.;float l=length(c);if(l<25.)return vec3(25.-l+2.,GUARD,0.);float a=atan(c.x,-c.y),k=floor(a/1.5708),m=(k+.5)*1.5708;vec2 e=c*rot(-m);vec3 g=vec3(e.x,-e.y,p.z),o=FAR,q=vec3(abs(g.x),g.yz);
 {float t=6.28318/48.,b=abs(mod(a+t*.5+(l-47.)*.02,t)-t*.5)*l;float r=max(smax(abs(l-47.)-3.8,-max(b-.5,47.4-l),.2),18.-q.x);o=U(o,dome(r,p.z,2.4,1.2),RUBBER);o=U(o,bead(max(abs(l-43.2)-.9,18.4-q.x),.9,p.z-1.2),STEEL);}
 {float d=quad(q.xy,vec2(-9.,27.6),vec2(0.,27.6),vec2(14.6,50.),vec2(-9.,50.));d=max(d,-quad(q.xy,vec2(-9.,47.6),vec2(0.,47.6),vec2(7.,56.),vec2(-9.,56.)));o=U(o,plate(d,p.z-1.4,3.4,1.5),PAINT,livery(g.y-42.4,1.2));}
 {float d=quad(q.xy,vec2(-9.,48.4),vec2(0.,48.4),vec2(9.,60.),vec2(-9.,60.));o=U(o,plate(d,p.z-.8,3.,1.2),CAST);o=U(o,box(g-vec3(0.,55.,4.),vec3(3.4,1.5,.9),.6),LAMP,1.);}
 o=U(o,plate(quad(q.xy,vec2(15.4,44.),vec2(19.4,40.6),vec2(21.,47.),vec2(17.,52.)),p.z-1.8,2.6,1.),STEEL);return o;}
