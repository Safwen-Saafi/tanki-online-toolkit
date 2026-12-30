// 150 150
#include heads
// the dragon lies round the glass: its tail's end is at one o'clock, it goes all the way round, and its head is over the upper right corner
vec2 map(vec3 p){
 vec3 c=p-vec3(75,75,0);float l=length(c.xy),a=atan(c.x,-c.y),R=68.8;if(l<46.&&c.z>6.)return vec2(min(46.-l+0.*l,c.z-1.)+.5,GLOW+5.);
 float u=mod(a-1.10,6.28318),end=5.66;vec2 o=vec2(1e3,ICE);
 float w=.7+4.3*pow(sat(u/end),.62);w*=1.+.05*cos(u*52.);
 float body=u<end?length(vec2(l-R,c.z-1.))-w:min(length(c-vec3(sin(1.10)*R,-cos(1.10)*R,1.))-.7,length(c-vec3(sin(end+1.10)*R,-cos(end+1.10)*R,1.))-5.);
 if(u<end)body-=.30*w*scales(vec2(-u*R/2.9,atan(l-R,c.z-1.)*1.5));
 // a ring of steel under it
 float ring=length(vec2(l-R,c.z+2.5))-2.9;o=U(o,vec2(ring,STEEL));
 // its feet, on the glass
 float cl=1e3;for(int f=0;f<3;f++){float fa=f==0?2.75:(f==1?4.45:5.75);vec2 e=c.xy*rot(-fa);vec3 g=vec3(e.x,-e.y,c.z);if(length(g-vec3(0,64,2))<22.){body=smin(body,egg(g-vec3(0,67.5,3.),vec3(6.6,5.2,4.4)),2.5);for(int i=0;i<4;i++){float t=float(i)-1.5;vec3 s=vec3(t*3.4,63.8-.5*t*t,3.6);cl=min(cl,horn(g,s,s+vec3(t*.7,-3.4,3.2),s+vec3(t*1.1,-10.+.9*t*t,-1.6),1.75,0.,0.));body=smin(body,bar(g,vec3(t*2.4,67.,3.5),s,2.4,1.9),1.);}}}
 // its spine, outwards
 float n=floor(u/.1745+.5),un=clamp(n,3.,31.)*.1745,sa=un+1.10,ww=.7+4.3*pow(sat(un/end),.62);vec2 e=c.xy*rot(-sa);vec3 g=vec3(e.x,-e.y,c.z-1.);float most=74.6/max(abs(sin(sa)),abs(cos(sa)));float tip=min(most,R+ww+2.6+ww*1.15);
 cl=min(cl,horn(g,vec3(0,R+ww*.5,0),vec3(-.4,mix(R+ww*.5,tip,.6),0),vec3(-3.2,tip,0),.9+ww*.34,0.,0.));
 // the head
 vec3 h=p-vec3(122.5,18.,3.);h.xy=h.xy*rot(.16);h.x=-h.x;h/=.80;vec2 d=dragon(h,false);d.x*=.80;if(d.y==HIDE)body=smin(body,d.x,2.5);else o=U(o,d);
 o=U(o,vec2(body-cut(p,4.2,.3),HIDE));o=U(o,vec2(cl,HORN));
 // crystals in the other three corners
 for(int k=0;k<3;k++){float ca=k==0?2.356:(k==1?3.927:5.498);vec2 v=c.xy*rot(-ca);vec3 z=vec3(v.x,-v.y,c.z);if(length(z-vec3(0,82,0))<30.)for(int i=0;i<5;i++){float t=float(i)-2.,s=float(k)*7.+float(i);o=U(o,vec2(crystal(z,vec3(t*5.,67.,-5.),vec3(t*7.6+2.*(h1(vec3(s,1,1))-.5),92.-abs(t)*6.+7.*(h1(vec3(s,2,1))-.4),-3.+2.*h1(vec3(s,3,1))),2.+1.6*h1(vec3(s,4,1)),s),ICE));}}
 // snow on whatever lies upwards
 float s=deep(p,2.8,8.)*smoothstep(.25,.75,abs(c.y)/l);if(c.y<-58.)s=min(s,1.3);float ul=length(c.xy+vec2(0,s)),uw=w+.1;float up=(u<end?length(vec2(ul-R,c.z-1.4))-uw:1e3);up=min(up,length(vec2(ul-R,c.z+2.1))-3.);o=U(o,vec2(smax(up,-(min(body,ring)-.1),.5),SNOW));
 return o;}
