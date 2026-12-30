// 108 108
// the jaws of the beast, from above and from below
vec2 map(vec3 p){bool low=p.y>54.;vec3 q=vec3(p.x,54.-abs(p.y-54.),p.z);vec2 c=curve(q,vec3(8,33,-1),vec3(54,-14.,0),vec3(100,33,-1));float gum=c.x-mix(3.2,5.6,sin(3.1416*c.y));gum=smax(gum,-(q.y-2.),1.);vec2 o=vec2(gum-broken(p,4.6,1.2,.5),ICE);
 float d=1e3;for(int i=0;i<8;i++){float t=(float(i)+.5)/8.;if(low)t=(float(i)+.5)/8.;float s=1.-t;vec3 a=s*s*vec3(8,33,-1)+2.*s*t*vec3(54,-14.,0)+t*t*vec3(100,33,-1);bool big=i==1||i==6;float l=big?(low?21.:25.):(i==0||i==7?13.:14.+1.5*sin(float(i)*3.));float in2=(54.-a.x)*.10;d=min(d,horn(q,a+vec3(0,2.,1.),a+vec3(-in2*.8,l*.55,4.),a+vec3(in2*1.6,l,.5),big?4.4:3.1,0.,0.));}
 o=U(o,vec2(d-cut(p,5.,.3),HORN));return o;}
