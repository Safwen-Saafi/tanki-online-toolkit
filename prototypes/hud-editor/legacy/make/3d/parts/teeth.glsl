// 128 64
// silver guns of the old Smoky hang from a plate of moss, a long and a short one in turn, and burn; the tile goes on to both sides
vec3 map(vec3 p){vec3 o=vec3(plate(p.y-7.8,p.z-2.,3.8,1.6),PAINT,0.);float j=floor(p.x/16.);
 o=U(o,plate(max(p.y-12.,7.6-p.y),p.z-1.6,3.4,.8),STEEL,.05);{float x=(fract(p.x/16.)-.5)*16.;o=nail(o,vec3(abs(x)-8.,p.yz),vec3(0.,3.8,5.9),1.4);o=slots(o,vec3(x,p.yz),vec3(0.,3.8,5.9),1e3,0.,vec2(3.6,.8));}
 for(int i=-1;i<=1;i++){float n=j+float(i),e=mod(n,2.)<.5?41.:29.;vec3 q=vec3(p.x-(n+.5)*16.,p.y,p.z-2.6);
  o=barrel(o,q,vec3(0.,10.,0.),vec3(0.,e,0.),3.5);
  float t=sat((q.y-e+1.)/20.),w=(5.6*sqrt(t*1.6+.16)*pow(1.-t,.85));o=U(o,max(length(vec2(q.x+1.2*sin(t*7.+n*2.)*t,(q.z+1.)*1.1))-w,max(e-1.-q.y,q.y-e-19.))*.6,PLASMA,.08+.88*t+.35*sat(abs(q.x)/5.-.35));}
 return o;}
