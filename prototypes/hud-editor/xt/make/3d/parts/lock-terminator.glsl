// 108 108
// the jaws of Striker XT close on the enemy from above and from below: golden plates, ivory teeth, red eyes
vec3 map(vec3 p){vec2 q=vec2(abs(p.x-54.),54.-abs(p.y-54.));vec3 o=FAR,m=vec3(q,p.z);
 float g=six(q,vec2(-9.,1.6),vec2(24.,1.6),vec2(43.,13.),vec2(50.,33.),vec2(45.,35.),vec2(35.,20.));g=max(g,quad(q,vec2(-9.,14.6),vec2(18.,14.6),vec2(37.,22.),vec2(-9.,60.))*-1.);float b=dome(g,p.z,4.4,2.2);b=groove(b,q.x-19.-(q.y-8.)*.5,p.z-4.2,.36,1.1);b=groove(b,q.y-19.+(q.x-40.)*.5,p.z-4.2,.36,1.1);o=U(o,b,CAST);
 float n=six(q,vec2(-9.,.6),vec2(9.,.6),vec2(13.,5.),vec2(8.,15.),vec2(4.,18.),vec2(-9.,18.));o=U(o,plate(n,p.z-2.,4.4,1.8),STEEL,.1);
 float so=quad(q,vec2(20.,12.),vec2(31.,8.6),vec2(35.,12.),vec2(27.,15.));o.x=o.y==CAST?smax(o.x,-max(so,2.6-p.z),.4):o.x;o=U(o,max(so-.2,abs(p.z-2.2)-.5),BLACK);o=eye(o,m,vec3(27.6,11.9,3.8),2.4);
 for(int i=0;i<5;i++){float t=float(i);vec2 a=i==0?vec2(5.6,17.):(i==1?vec2(14.4,15.):(i==2?vec2(23.,17.):(i==3?vec2(31.6,20.6):vec2(39.6,25.6)))),z=a+(i==0?vec2(-.8,12.4):(i==1?vec2(-1.6,8.6):(i==2?vec2(-2.4,8.4):(i==3?vec2(-3.4,8.):vec2(-4.,7.)))));float R=i==0?3.7:3.2;o=U(o,bar(m,vec3(a,-.6),vec3(z,1.2),R,.35)*.85,CREAM);}
 o=U(o,plate(five(q,vec2(38.,6.),vec2(46.,10.),vec2(53.,24.),vec2(51.6,30.),vec2(44.,13.6)),p.z+1.,3.,1.2),PAINT);return o;}
