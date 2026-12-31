// 88 88
// the door of a furnace in a riveted iron front. While it charges its two iron leaves are shut; charged, they stand open and the fire leaps up behind the grate
vec3 spill(vec3 p,vec3 n){vec3 d=vec3(44.,50.,2.)-p;float q=length(d);if(length(p.xy-44.)>34.)return vec3(0);return vec3(1.,.44,.08)*1.3*sat(dot(n,d/q)*.8+.3)*exp(-q/13.);}
float tongue(vec2 q,float x0,float tx,float ty,float w){float h=(22.-q.y)/(22.-ty);if(h<0.)return length(q-vec2(x0,22.))-w;float x=mix(x0,tx,h)+sin(h*5.4+x0*1.3)*2.2*h;return h>1.?length(q-vec2(mix(x0,tx,1.)+sin(5.4+x0*1.3)*2.2,ty)):(abs(q.x-x)-w*pow(1.-h,.72)*(1.+.55*sin(h*3.14159)))*.8;}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 s=vec3(abs(c.x),c.yz),o=FAR;vec2 k=abs(c.xy);
 // the iron front, a brass corner on each side
 o=U(o,smax(plate(rect(c.xy,vec2(42.6),9.),c.z,2.2,1.),38.8-l,.3),STEEL,.35);o=U(o,bead(abs(rect(c.xy,vec2(42.4),9.)+.9)-.9,.9,c.z-1.8),CAST);
 {vec2 e=k-vec2(34.6);o=U(o,plate(max(max(rect(k-vec2(30.),vec2(11.2),6.),41.6-l),-1e3),c.z-1.8,1.7,.8),GOLD);o=U(o,plate(hexa(k-vec2(34.8),3.9),c.z-4.,1.9,.8),STEEL,.1);o=rivet(o,vec3(k,c.z),vec3(34.8,34.8,5.8),1.3,GOLD);}
 o=U(o,bead(abs(l-39.9)-1.,1.,c.z-2.),GOLD);o=U(o,max(abs(l-36.2)-3.3,abs(c.z+1.6)-1.),BLACK);o=U(o,bead(abs(l-32.7)-1.1,1.1,c.z-.6),GOLD);
 if(l>33.)return o;
 if(awake>.5){
  vec2 q=c.xy+vec2((fbm(vec3(c.xy*.16,1.))-.5)*7.,0.);float d=tongue(q,0.,1.5,-28.,8.5);d=min(d,tongue(q,-9.,-13.,-14.,5.4));d=min(d,tongue(q,9.6,13.,-18.,5.4));d=min(d,tongue(q,-16.,-18.6,1.,4.2));d=min(d,tongue(q,16.4,19.,-3.,4.2));
  o=U(o,max(c.z+7.,l-32.),PLASMA,d<0.?sat(.92+d/8.5):10.2+.8*sat(d/9.));
  // the coals and the grate
  {vec2 g=vec2(c.x+(mod(floor((c.y-19.)/4.6),2.)>.5?0.:3.),c.y-19.),i=(floor(g/vec2(6.,4.6))+.5)*vec2(6.,4.6);if(c.y>17.)o=U(o,egg(vec3(g-i,c.z+3.),vec3(3.2,2.7,2.8))*.8,h1(vec3(i,2.))>.42?PLASMA:BLACK,.28+.09*length(g-i));}
  o=U(o,smax(length(vec2(c.y-15.4,c.z-3.))-1.5,s.x-28.,.4),GOLD);{float x=s.x-(floor(s.x/6.4)+.5)*6.4;o=U(o,smax(length(vec2(x,c.z-2.4))-1.35,max(15.-c.y,l-31.5),.4),STEEL,.1);}
  // the open leaves
  o=U(o,smax(plate(max(24.4-s.x,l-31.6),(c.z-1.)-(s.x-24.)*.7,1.6,.6),l-31.6,.3),STEEL,.2);o=U(o,bead(abs(s.x-24.6)-.6,.6,c.z-3.4)+max(l-31.6,0.),CAST);
 }else{
  o=U(o,plate(max(l-31.6,.5-s.x),c.z,2.,.8),STEEL,.1);o=U(o,plate(max(abs(l-27.4)-2.2,1.1-s.x),c.z-1.2,1.6,.7),CAST);{float a=atan(c.x,-c.y),q=6.28318/16.,b=mod(a,q)-q*.5;o=rivet(o,vec3(sin(b)*l,cos(b)*l,c.z),vec3(0.,27.4,2.9),1.1,GOLD);}
  {float y=abs(abs(c.y)-13.);o=U(o,plate(max(y-2.,max(6.-s.x,s.x-27.)),c.z-1.8,1.6,.7),CAST);}
 }
 // hinges on both sides
 {vec3 h=vec3(s.x-29.6,abs(c.y)-13.,c.z-4.);o=U(o,rod(h,vec3(0.,-3.2,0.),vec3(0.,3.2,0.),2.1,2.1,.5).x,GOLD);}
 if(awake<.5)o=wheel(o,c-vec3(0.,0.,3.4),9.4,14.,2.,5.,.2,GOLD,0.,0.);
 return o;}
