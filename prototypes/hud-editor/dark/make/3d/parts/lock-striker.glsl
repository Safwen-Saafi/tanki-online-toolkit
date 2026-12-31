// 108 108
// four black heads from above, one from each corner, look at the enemy; pieces of a steel ring between them
vec3 map(vec3 p){vec2 c=p.xy-54.;float l=length(c),a=atan(c.x,-c.y),k=floor(a/1.5708),m=(k+.5)*1.5708;vec2 e=c*rot(-m);vec3 g=vec3(e.x,-e.y,p.z-1.),o=FAR;vec2 q=vec2(abs(g.x),g.y);
 float s=six(q,vec2(-9.,28.),vec2(2.6,29.4),vec2(7.4,41.),vec2(12.,50.),vec2(9.,62.),vec2(-9.,64.));o=U(o,plate(s,g.z,3.,1.4),PAINT);
 float b=five(q,vec2(-9.,27.),vec2(2.2,28.),vec2(5.4,38.),vec2(4.4,43.6),vec2(-9.,46.));o=U(o,max(dome(b,g.z-1.6,4.4,2.),g.z+q.x*.55-6.),CAST,1.);
 float w=five(q,vec2(4.6,45.6),vec2(6.4,40.),vec2(13.6,49.),vec2(15.4,60.4),vec2(9.4,57.));o=U(o,dome(w,g.z-2.,4.,1.8),CAST);
 o=eye(o,vec3(q,g.z),vec3(5.1,44.9,4.8),2.3);
 float t=five(q,vec2(-9.,48.),vec2(4.4,49.),vec2(7.,58.),vec2(3.,68.),vec2(-9.,68.));o=U(o,plate(t,g.z-2.2,3.8,1.5),STEEL,.1);o=U(o,plate(rect(vec2(q.x,g.y-55.),vec2(1.3,3.2),.3),g.z-4.4,2.2,.4),LAMP,1.);
 float r=max(abs(l-46.5)-1.7,20.-abs(g.x));r=max(r,abs(g.x)-60.);o=U(o,plate(r,p.z,2.,.9),STEEL,.05);return o;}
