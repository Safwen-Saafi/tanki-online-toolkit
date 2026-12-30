// 92 33
// a plate of steel with the marks of three claws torn through it, snow on it
float ground(vec3 p){vec2 q=p.xy-vec2(46.5,16.8);float a=thick(gem(q,vec2(43.6,12.4),4.),p.z,2.2,1.);a=max(a,-thick(abs(gem(q,vec2(40.6,9.6),3.4))-.22,p.z-2.3,.45,.1));return a;}
float torn(vec3 p,float grow){float d=1e3;for(int i=0;i<3;i++){float k=float(i);vec2 a=vec2(82.4+k*2.6,9.2+k*.6),b2=vec2(79.6+k*2.5,24.-k*.8);vec2 c=curve(vec3(p.xy,0),vec3(a,0),vec3((a+b2)*.5+vec2(1.6,0),0),vec3(b2,0));d=min(d,c.x-(1.35+grow)*pow(sin(3.1416*sat(c.y*.92+.04)),.7));}return d;}
vec2 map(vec3 p){float g=ground(p);g=max(g,-max(torn(p,0.),.2-p.z));g=smin(g,max(abs(torn(p,.25))-.16,abs(p.z-2.2)-.25),.2);vec2 o=vec2(g,STEEL);o=U(o,vec2(max(torn(p,.1),abs(p.z)-.2+torn(p,.1)*.9)*.7,GLOW));
 for(int i=0;i<6;i++){float k=float(i),x=2.6+k*2.9;o=U(o,vec2(crystal(p,vec3(x*1.05+1.,29.5,0.),vec3(x*.85-1.+k*.9,k==1.?8.5:(k==0.?15.:(13.5+k*2.7)),3.2-.3*k),2.3-.17*k,k+61.),ICE));}
 float s=deep(p,2.8,4.)+.5;if(p.y>14.)s=0.;o=U(o,vec2(smax(ground(p+vec3(0,s,.5)),-(g-.1),.5),SNOW));
 float j=clamp(floor((p.x-24.)/6.+.5),0.,10.);o=U(o,vec2(icicle(p,vec3(24.+j*6.+2.5*(h1(vec3(j,8,1))-.5),28.6,.3),1.05,.8+3.*pow(h1(vec3(j,8,2)),1.5),j),CLEAR));
 return o;}
