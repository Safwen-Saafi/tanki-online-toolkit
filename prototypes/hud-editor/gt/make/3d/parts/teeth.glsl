// 128 64
// the engine is about to blow: chrome exhausts, a long and a short one in turn, fire comes out of them; the tile goes on to both sides
vec3 map(vec3 p){float j=floor(p.x/16.);vec3 o=vec3(plate(p.y-7.6,p.z-2.,3.2,1.2),PAINT,0.);{float x=mod(p.x+p.y*.8,32.)-16.;o.z=livery(x,2.);}
 o=U(o,plate(max(p.y-11.4,7.-p.y),p.z-1.,2.6,.8),CARBON);
 for(int i=-1;i<=1;i++){float n=j+float(i),e=mod(n,2.)<.5?46.:32.;vec3 q=vec3(p.x-(n+.5)*16.,p.y,p.z-2.4);
  o=U(o,rod(q,vec3(0.,8.,0.),vec3(0.,e-7.,0.),4.8,4.8,.5).x,CHROME,step(e-16.,p.y));o=U(o,box(q-vec3(0.,14.,1.),vec3(6.,2.2,5.6),1.2),CAST);
  float m=rod(q,vec3(0.,e-8.,0.),vec3(0.,e,0.),5.2,7.,.6).x;m=smax(m,-(length(vec2(q.x,q.z-2.))-4.6-max(q.y-e+4.,0.)*.2+max(e-5.-q.y,0.)*9.),.4);o=U(o,m*.85,CHROME,1.);
  float t=sat((q.y-e+4.)/19.),w=(5.4*sqrt(t*1.6+.12)*pow(1.-t,.85));o=U(o,max(length(vec2(q.x+1.1*sin(t*7.+n*2.)*t,q.z*1.2))-w,max(e-4.-q.y,q.y-e-15.))*.6,PLASMA,.10+.86*t+.35*sat(abs(q.x)/5.-.35));}
 return o;}
