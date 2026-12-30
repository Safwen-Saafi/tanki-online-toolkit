// 108 108
// four rockets come at the enemy, one from each corner, their noses lit; pieces of a chrome ring between them
vec3 map(vec3 p){vec2 c=p.xy-54.;float l=length(c),a=atan(c.x,-c.y),k=floor(a/1.5708),m=(k+.5)*1.5708;vec2 e=c*rot(-m);vec3 g=vec3(e.x,-e.y,p.z-1.),o=FAR;
 // the body, round: thin in front, widest at 50, a little thinner behind
 float t=g.y,r=length(g.xz),R=6.9*pow(sat((t-27.)/23.),.62)*(1.-.34*smoothstep(50.,68.,t));float b=max((r-R)*.72,max(t-66.,27.6-t));b=smax(b,-(length(vec2(t-44.,r-R))-.38),.2);
 o=U(o,b,t<33.5?LAMP:(t<44.?CHROME:PAINT),0.);
 o=U(o,length(vec2(r-R,t-33.8))-.65,CHROME);o=U(o,length(vec2(r-R-.1,t-61.6))-1.,CHROME);
 // its window, its fins: one on each side and one on top
 vec3 w=g-vec3(0.,51.,6.3);o=U(o,length(vec2(length(w.xy)-2.,w.z))-.6,CHROME);o=U(o,egg(w,vec3(1.9,1.9,1.1)),LAMP,2.);
 float f=five(vec2(abs(g.x),t),vec2(4.,49.),vec2(9.4,55.),vec2(12.6,64.),vec2(11.8,65.6),vec2(3.,62.));o=U(o,fin(f,g.z,2.2),t>62.2?LAMP:PAINT,0.);
 o=U(o,smax(abs(g.x)-.7,five(vec2(g.z,t),vec2(4.,55.),vec2(8.,60.),vec2(9.,66.),vec2(8.,67.),vec2(3.,65.)),.3),PAINT);
 // the ring between them
 float s=smax(abs(l-46.5)-1.1,20.-abs(g.x),.5);s=max(s,abs(g.x)-60.);o=U(o,thick(s,p.z,1.7,1.),CHROME);
 return o;}
