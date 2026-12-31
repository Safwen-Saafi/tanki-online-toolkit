// 460 46
// a dark plate in steel rails, held at both ends in the golden jaws of Striker XT
vec3 map(vec3 p){
 vec2 q=p.xy-vec2(230,23.);float d=cut(q,vec2(214.,16.4),5.);vec3 o=FAR,m=vec3(230.-abs(p.x-230.),p.yz);
 o=U(o,plate(abs(d+1.6)-1.7,p.z,2.2,.8),STEEL,.2);o=U(o,hollow(max(p.z+2.,d+2.)));
 if(m.x<58.){o=jaws(o,m-vec3(14.,23.,2.),21.,13.2,2.);
  float g=six(vec2(m.x,abs(m.y-23.)),vec2(.8,-9.),vec2(.8,8.),vec2(4.,13.),vec2(10.,10.),vec2(13.,4.),vec2(13.,-9.));float b=plate(g,m.z-3.4,3.8,1.6);o=U(o,b,PAINT);o=U(o,plate(cut(vec2(m.x-6.4,m.y-23.),vec2(1.6,5.4),.8),m.z-5.2,3.,.5),LAMP,1.);
  for(int i=0;i<2;i++){float y=i==0?m.y:46.-m.y;vec2 e=vec2(m.x,y);float so=quad(e,vec2(14.,9.4),vec2(22.,4.4),vec2(25.,5.2),vec2(19.,10.));if(i==0){o.x=o.y==CAST?smax(o.x,-max(so,4.-m.z),.3):o.x;o=U(o,max(so-.2,abs(m.z-3.6)-.5),BLACK);o=eye(o,m,vec3(19.2,7.6,5.),1.9);}else o=screw(o,vec3(e,m.z),vec3(18.4,6.8,6.),1.2,.7);}}
 return o;}
