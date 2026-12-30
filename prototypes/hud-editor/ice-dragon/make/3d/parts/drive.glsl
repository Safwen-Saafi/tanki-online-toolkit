// 88 88
#include heads
vec2 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float r=length(c.xy);
 // the ring is ice, a groove in it for the game's own ring; behind the beast the dark
 float ring=length(vec2(r-40.6,c.z+1.))-2.1;ring=min(ring,length(vec2(r-33.4,c.z+2.5))-1.1);ring-=broken(p,3.6,.9,.5);
 vec2 o=vec2(ring,ICE);o=U(o,hollow(max(c.z+5.,r-40.)));
 float up=length(vec2(length(c.xy+vec2(0,1.3+deep(p,1.3,2.)))-40.6,c.z+.8))-2.;o=U(o,vec2(smax(up,-(ring-.05),.5),SNOW));
 // crystals round it, long ones in the corners
 float a=atan(c.x,-c.y),k0=floor((a/6.28318+.5)*26.),d=1e3;for(int i=-1;i<=1;i++){float k=mod(k0+float(i),26.),an=((k+.5)/26.-.5)*6.28318+.16*(h1(vec3(k,3,1))-.5),l=43.6+13.*pow(abs(sin(2.*an)),4.)+3.*(h1(vec3(k,3,2))-.4);vec3 w=vec3(sin(an),-cos(an),0);d=min(d,crystal(c,w*41.+vec3(0,0,-4),w*l+vec3(0,0,-3.+3.*h1(vec3(k,3,5))),1.9+1.7*h1(vec3(k,3,4)),k+3.));}
 o=U(o,vec2(d,ICE));
 // the beast
 vec3 q=(c-vec3(0,-.8,0))/.93;vec2 e=bear(q);e=U(e,mane(q+vec3(0,2,3),18.,33.5,23.,1.));e.x*=.93;
 return U(o,e);}
