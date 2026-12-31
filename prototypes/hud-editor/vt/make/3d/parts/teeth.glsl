// 128 64
// the ammunition burns: shells hang nose down in their rack, a long and a short one in turn, fire at their noses; the tile goes on to both sides
vec3 map(vec3 p){float j=floor(p.x/16.);vec3 o=vec3(plate(p.y-7.6,p.z-2.,3.2,1.2),PAINT,0.);{float x=mod(p.x,64.)-32.;o.z=livery(x,3.);}
 o=U(o,plate(max(p.y-11.6,7.4-p.y),p.z-1.6,3.4,.8),STEEL,.25);{float x=(fract(p.x/16.)-.5)*16.;o=bolt(o,vec3(abs(x)-8.,p.yz),vec3(0.,4.2,5.),1.5);}
 for(int i=-1;i<=1;i++){float n=j+float(i),e=mod(n,2.)<.5?45.:33.;vec3 q=vec3(p.x-(n+.5)*16.,p.y,p.z-2.6);
  {vec3 u=vec3(q.x,e-q.y,q.z);float y1=e-9.;o=shot(o,u,0.,y1,5.2);}
  o=U(o,box(q-vec3(0.,14.6,1.4),vec3(6.2,1.7,5.6),1.),LEATHER);
  float t=sat((q.y-e+7.)/22.),w=(5.8*sqrt(t*1.6+.10)*pow(1.-t,.85));o=U(o,max(length(vec2(q.x+1.2*sin(t*7.+n*2.)*t,(q.z+1.)*1.1))-w,max(e-7.-q.y,q.y-e-15.))*.6,PLASMA,.08+.88*t+.35*sat(abs(q.x)/5.-.35));}
 return o;}
