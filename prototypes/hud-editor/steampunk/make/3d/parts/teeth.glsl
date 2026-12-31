// 128 64
// the boiler is about to burst: copper exhaust pipes, a long and a short one in turn, fire comes out of them; the tile goes on to both sides
vec3 map(vec3 p){float x=p.x-floor(p.x/16.+.0)*16.-8.;float j=floor(p.x/16.);vec3 o=vec3(length(vec2(p.y+.4,p.z-3.))-4.,PAINT,0.);
 o=U(o,plate(rack(vec2(p.x,-(p.y-8.)),5.,3.4,8.),p.z-2.,3.,1.),STEEL,.1);
 for(int i=-1;i<=1;i++){float n=j+float(i),e=mod(n,2.)<.5?46.:32.;vec3 q=vec3(p.x-(n+.5)*16.,p.y,p.z-2.4);
  o=U(o,rod(q,vec3(0.,8.,0.),vec3(0.,e-7.,0.),5.,5.,.5).x,CAST);o=U(o,rod(q,vec3(0.,12.,0.),vec3(0.,15.6,0.),6.3,6.3,.7).x,GOLD);if(e>40.)o=U(o,rod(q,vec3(0.,25.,0.),vec3(0.,28.,0.),6.,6.,.7).x,GOLD);
  float m=rod(q,vec3(0.,e-8.,0.),vec3(0.,e,0.),5.2,7.2,.6).x;m=smax(m,-(length(vec2(q.x,q.z-2.))-4.6-max(q.y-e+4.,0.)*.2+max(e-5.-q.y,0.)*9.),.4);o=U(o,m*.85,GOLD);
  o=U(o,egg(q-vec3(0.,e+1.,.6),vec3(4.8,i==0?9.:9.,4.2))*.9,LAMP,3.);}
 return o;}
