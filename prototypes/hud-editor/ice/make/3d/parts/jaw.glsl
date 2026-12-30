// 396 52
#include heads
// the frame of the two bars is a dragon with a head at each end; the bars show through it, 302 by 17 from (47,18)
vec2 map(vec3 p){
 vec3 q=vec3(198.-abs(p.x-198.),p.yz);float d=1e3;vec2 r=vec2(1e3,ICE);
 float beat=.5+.5*cos(q.x*.5712+1.),slot=rect(vec2(p.x-198.,p.y-26.5),vec2(151.2,9.),.5);
 float a=length(vec2(q.y-13.2,q.z))-(3.9+.45*beat),b=length(vec2(q.y-39.6,q.z))-(3.6+.4*beat);
 a-=1.25*scales(vec2(q.x/2.9,atan(q.y-13.2,q.z)*1.5));b-=1.15*scales(vec2(q.x/2.9,atan(q.y-39.6,q.z)*1.5));
 float body=max(min(a,b),38.-q.x);
 if(q.x<80.){vec2 h=dragon((q-vec3(23.5,23.5,1.5))/.95,true);h.x*=.95;if(h.y==HIDE){body=smin(body,h.x,3.);}else r=h;}
 body=smax(body,-slot,.8);
 r=U(r,vec2(body-cut(p,4.4,.3),HIDE));
 // the spine, lower towards the middle, and the claws that hold the bars
 float k=clamp(floor((q.x-64.)/11.+.5),0.,10.),x=64.+k*11.,l=mix(8.,4.4,k/10.);r=U(r,vec2(horn(q,vec3(x,11.4,0),vec3(x+1.5,10.-l*.6,0),vec3(x+6.,11.-l-2.,0),2.6-.1*k,0.,0.),HORN));
 for(int i=0;i<3;i++){float t=float(i)-1.;vec3 f=vec3(112.+t*5.,10.,3.6);r=U(r,vec2(smin(horn(q,f,f+vec3(t*.5,2.,4.4),f+vec3(t*.9,9.6,1.6),1.9,0.,0.),ball(q-f-vec3(0,.4,.4),2.3),.6),HORN));}
 // a crown of ice in the middle, where the two of them meet
 for(int i=0;i<5;i++){float t=float(i)-2.;r=U(r,vec2(crystal(p,vec3(198.+t*4.,15.,1.),vec3(198.+t*6.6,1.6+abs(t)*2.6,3.),2.9-.3*abs(t),t+71.),ICE));r=U(r,vec2(crystal(p,vec3(198.+t*3.6,38.5,1.),vec3(198.+t*5.6,50.4-abs(t)*2.4,2.6),2.3-.2*abs(t),t+81.),ICE));}
 // icicles: small ones over the bars, long ones under them
 float j=floor((q.x-58.)/6.4+.5),xi=58.+j*6.4+2.*(h1(vec3(j,1,sign(p.x-198.)))-.5);if(q.x>54.)r=U(r,vec2(icicle(q,vec3(xi,16.6,1.5),1.25,1.8+3.*h1(vec3(j,2,p.x>198.?1.:2.)),j),CLEAR));
 j=floor((q.x-46.)/5.3+.5);xi=46.+j*5.3+2.2*(h1(vec3(j,5,sign(p.x-198.)))-.5);if(q.x>40.)r=U(r,vec2(icicle(q,vec3(xi,42.6,0.),1.7,2.5+6.4*pow(h1(vec3(j,6,p.x>198.?1.:2.)),1.4),j+50.),CLEAR));
 float s=deep(p,2.1,5.),up=min(length(vec2(q.y+s-13.2,q.z+.5))-4.,length(vec2(q.y+s*.6-39.6,q.z+.5))-3.6);up=smax(max(up,46.-q.x),-(slot+.3),.4);r=U(r,vec2(smax(up,-(body-.1),.4),SNOW));
 r=U(r,vec2(max(box(p-vec3(198,26.5,-1.5),vec3(151.5,.75,1.),.3),0.),STEEL));
 return r;}
