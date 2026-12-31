// 108 108
// four olive arrows with a worn stripe look at the enemy from the corners; between them pieces of a track
vec3 map(vec3 p){vec2 c=p.xy-54.;float l=length(c);if(l<25.)return vec3(25.-l+2.,GUARD,0.);float a=atan(c.x,-c.y),k=floor(a/1.5708),m=(k+.5)*1.5708;vec2 e=c*rot(-m);vec3 g=vec3(e.x,-e.y,p.z),o=FAR,q=vec3(abs(g.x),g.yz);
 {float t=6.28318/40.,b=abs(fract(a/t+.5)-.5)*t*l,z=18.-q.x;o=U(o,plate(max(max(abs(l-46.6)-2.6,b-t*46.6*.5+.34),z),p.z,2.2,.6),CAST);o=U(o,max(box(vec3(l-46.8,b,p.z-1.2),vec3(1.5,2.1,1.7),.35),z),STEEL,.3);o=U(o,max(box(vec3(l-49.8,b,p.z),vec3(1.1,1.1,1.8),.3),z),CAST);o=U(o,bead(max(abs(l-43.)-.9,18.4-q.x),.9,p.z-1.2),STEEL);}
 {float d=quad(q.xy,vec2(-9.,27.6),vec2(0.,27.6),vec2(14.6,50.),vec2(-9.,50.));o=U(o,plate(d,p.z-1.4,3.6,1.6),PAINT,livery(g.y-43.4,1.3));o=U(o,plate(quad(q.xy,vec2(-9.,27.2),vec2(0.,27.2),vec2(4.6,34.4),vec2(-9.,34.4)),p.z-2.2,3.8,1.2),STEEL);}
 {float d=quad(q.xy,vec2(-9.,48.4),vec2(12.,48.4),vec2(8.4,58.),vec2(-9.,60.));o=U(o,plate(d,p.z-1.8,3.,1.2),STEEL,.25);o=bolt(o,g,vec3(0.,53.6,4.6),2.);}
 o=U(o,plate(quad(q.xy,vec2(15.4,44.),vec2(19.4,40.6),vec2(21.,47.),vec2(17.,52.)),p.z-1.8,2.6,1.),STEEL);return o;}
