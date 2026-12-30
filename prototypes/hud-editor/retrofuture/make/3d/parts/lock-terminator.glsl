// 108 108
// the fronts of two cars, one from above and one from below: red bonnets, chrome bumpers with bullets like teeth
vec3 map(vec3 p){vec3 q=vec3(p.x,54.-abs(p.y-54.),p.z);float x=q.x-54.;vec3 o=FAR;vec2 c=curve(q,vec3(9,31,-1),vec3(54,-7.,0),vec3(99,31,-1));
 vec2 h=curve(q,vec3(12,21,-1),vec3(54,-14.,0),vec3(96,21,-1));float hood=h.x-mix(3.4,6.4,sin(3.1416*h.y));hood=groove(hood,x,q.z-5.6,.4,1.4);o=U(o,max(hood,-q.y+.6),PAINT);
 o=U(o,c.x-mix(2.2,3.1,sin(3.1416*c.y)),CHROME);
 for(int i=0;i<7;i++){float t=(float(i)+.5)/7.,s=1.-t;vec3 a=s*s*vec3(9,31,-1)+2.*s*t*vec3(54,-7.,0)+t*t*vec3(99,31,-1);bool big=i==1||i==5;float n=(54.-a.x)*.10,l=big?17.:(i==0||i==6?9.:11.);vec3 z=a+vec3(n,l,1.);vec3 w=q-a;vec3 ax=normalize(z-a);float along=dot(w,ax),r=length(w-ax*along),R=big?4.3:3.1;
  float d=(length(vec2(max(along-2.,0.)/(l-2.),r/R))-1.)*R*.55;d=max(d,-along);bool tip=along>l*.66;o=U(o,d,tip?LAMP:CHROME,0.);o=U(o,length(vec2(r-R*.98,along-2.4))-.7,BLACK);}
 for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec2 e=vec2(x*s,q.y);float f=five(e,vec2(36.,8.),vec2(47.,2.),vec2(52.,4.),vec2(49.,27.),vec2(42.,24.));o=U(o,fin(f,q.z,3.),e.y<8.?LAMP:PAINT,0.);}
 return o;}
