// 460 46
// dark glass between two silver rails, a drop box at both ends (48 at each end stay as they are, the middle is stretched)
vec3 map(vec3 p){
 vec2 q=p.xy-vec2(230,23.);float d=rect(q,vec2(214.,16.),2.);vec3 o=FAR,m=vec3(230.-abs(p.x-230.),p.yz);
 o=U(o,length(vec2(max(abs(d+1.6)-.3,0.),p.z-.4))-1.4,STEEL,.05);o=U(o,hollow(max(p.z+2.,d+2.)));
 if(m.x<60.){float g=quad(vec2(m.x,abs(m.y-23.)),vec2(30.,-9.),vec2(44.,-9.),vec2(40.,18.4),vec2(30.,18.4));o=U(o,plate(g,m.z-.6,3.,1.4),PAINT);o=nail(o,vec3(m.x,abs(m.y-23.),m.z),vec3(38.4,12.6,3.7),1.1);o=nail(o,m,vec3(39.8,23.,3.7),1.1);
  vec2 e=m.xy-vec2(19.6,23.);float w=p.x>230.?5.:0.;o=U(o,plate(rect(e,vec2(18.),.6),m.z-1.,1.6,.4),BLACK);{float k=floor(e.y/7.2+.5);o=board(o,max(rect(e,vec2(17.),.4),.35+abs(e.y-k*7.2)-3.6),m.z-1.6,2.2,2.,e.y*1.4+w);}
  {vec2 s=vec2(e.x,abs(e.y)-15.);o=board(o,rect(s,vec2(18.2,3.3),.5),m.z-3.,3.,2.,e.y*1.4+3.+w);s=vec2(abs(e.x)-15.,e.y);o=board(o,rect(s,vec2(3.3,11.6),.4),m.z-2.6,2.7,2.,e.x*1.4+11.+w);}
  vec3 s=vec3(abs(e),m.z);o=nail(o,s,vec3(16.2,15.6,6.1),.95,STEEL);o=nail(o,s,vec3(12.6,14.4,6.1),.95,STEEL);
  {vec2 u=vec2(abs(e.x),e.y+.6);float c=max(dot(u,vec2(.74,.67)),dot(u,vec2(.80,-.60)))-6.8;o=U(o,max(abs(c+.8)-.95,abs(m.z-3.9)-.5),CREAM,.10);}}
 return o;}
