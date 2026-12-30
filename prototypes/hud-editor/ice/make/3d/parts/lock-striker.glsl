// 108 108
// four claws of the dragon close on the enemy: a scaled finger comes out of each corner, its talon points at the middle
vec2 map(vec3 p){vec2 c=p.xy-54.;float a=atan(c.x,-c.y),k=floor(a/1.5708);float m=(k+.5)*1.5708;vec2 e=c*rot(-m);vec3 g=vec3(e.x,-e.y,p.z);
 // the finger, and a smaller one behind it
 vec2 f=curve(g,vec3(-3.,71.,-2.),vec3(-9.,62.,3.),vec3(-6.5,53.5,3.));float fi=f.x-mix(4.6,6.3,f.y);fi-=1.5*scales(vec2(f.y*19./3.4,atan(g.x+7.5,g.z-2.)*1.6))*(1.-smoothstep(.8,1.,f.y));fi-=cut(p,4.,.4);
 float s=bar(g,vec3(5.,66.,-3.),vec3(9.5,56.,-1.),3.4,4.4)-1.*scales(vec2((66.-g.y)/2.8,atan(g.x-8.,g.z+1.)*1.6));vec2 o=vec2(min(fi,s),HIDE);
 // the talons
 float t=horn(g,vec3(-7.,55.5,2.6),vec3(-1.,40.,7.5),vec3(6.5,27.5,1.),6.4,0.,0.);t-=.35*smoothstep(.0,1.,1.-abs(g.x+7.-(55.-g.y)*.45)*.7);o=U(o,vec2(t,HORN));
 o=U(o,vec2(horn(g,vec3(10.,57.,-.6),vec3(17.5,48.,3.),vec3(15.,35.5,0.),4.2,0.,0.),HORN));o=U(o,vec2(horn(g,vec3(-11.,60.,1.),vec3(-20.,56.,2.),vec3(-21.,45.,0.),3.4,0.,0.),HORN));
 // frost that broke off
 for(int i=0;i<3;i++){float q=float(i);o=U(o,vec2(crystal(g,vec3(-1.+q*3.,60.+q,0.),vec3(3.+q*4.5,66.5-q*1.5,4.),1.6,q+k*3.),ICE));}
 return o;}
