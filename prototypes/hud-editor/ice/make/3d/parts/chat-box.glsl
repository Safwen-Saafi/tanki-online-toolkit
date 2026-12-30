// 656 92
// a frame of raw ice under drifts of snow; the dragon's tail lies round it, and a foot of it holds the corner
float ground(vec3 p){vec2 q=p.xy-vec2(328,46.5);float d=smax(gem(q,vec2(316.,32.6),9.),-gem(q,vec2(309,25.5),5.),1.);return thick(d,p.z,3.4,2.2)-broken(p*vec3(.75,1,1),5.6,1.4,.6);}
vec2 map(vec3 p){float g=ground(p);vec2 o=vec2(g,ICE);o=U(o,hollow(max(p.z+2.4,gem(p.xy-vec2(328,46.5),vec2(311,28.),6.))));
 // the tail: from the upper right corner down the right side, then along the bottom to a point
 float w=5.*pow(sat((p.x-150.)/470.),.55)+.3;float y=81.2+1.5*sin(p.x*.032);float tail=p.x>150.&&p.x<606.?length(vec2(p.y-y,p.z-2.6))-w*(1.+.30*scales(vec2((612.-p.x)/3.,atan(p.y-y,p.z-2.6)*1.5))):1e3;
 vec3 A=vec3(606.,81.2+1.5*sin(606.*.032),2.6),B=vec3(648.,86.,2.6),C=vec3(646.,44.,2.6);vec2 c=curve(p,A,B,C),mid=vec2(604.,46.);if(c.x<9.)tail=smin(tail,c.x-5.-1.5*bent(p,A,B,C,c.y,mid,64.,3.),.6);A=vec3(646.,46.,2.6);B=vec3(645.,12.,2.6);C=vec3(604.,13.5,2.6);c=curve(p,A,B,C);if(c.x<9.)tail=smin(tail,c.x-mix(4.8,3.6,c.y)-1.4*bent(p,A,B,C,c.y,mid,60.,3.),.6);
 float cl=1e3;float n=clamp(floor((p.x-190.)/13.+.5),0.,33.),x=190.+n*13.,ww=5.*pow(sat((x-150.)/470.),.55);float yy=81.2+1.5*sin(x*.032);cl=horn(p,vec3(x,yy+ww*.4,2.6),vec3(x-1.,yy+ww+1.8,2.6),vec3(x-5.4,min(yy+ww+3.2+ww*.3,91.6),2.6),.9+ww*.33,0.,0.);
 for(int i=0;i<4;i++){float k=float(i);vec2 s=k<1.?vec2(633,79):(k<2.?vec2(649.5,66):(k<3.?vec2(650,50):vec2(649,32)));vec2 t=k<1.?vec2(640,91):(k<2.?vec2(655.4,74):(k<3.?vec2(655.6,56):vec2(655.4,30)));cl=min(cl,horn(p,vec3(s,2.6),vec3(mix(s,t,.5)+vec2(1.5,-1.5),2.6),vec3(t,2.6),2.5,0.,0.));}
 // the foot
 vec3 f=(p-vec3(27.5,16.,3.))/.82;if(length(f.xy)<46.){tail=smin(tail,egg(f-vec3(0,-1.,0),vec3(13.,7.4,5.4)),3.);for(int i=0;i<4;i++){float t=float(i)-1.5;vec3 s=vec3(t*7.2,5.6-.6*t*t,1.6);tail=smin(tail,bar(f,vec3(t*4.6,0,1.),s,3.8,2.8),1.4);cl=min(cl,horn(f,s,s+vec3(t*1.,3.,5.),s+vec3(t*1.6,14.-1.*t*t,1.),2.7,0.,0.));}}
 o=U(o,vec2(tail-cut(p,4.6,.35),HIDE));o=U(o,vec2(cl,HORN));
 // crystals behind two corners, icicles, snow
 for(int i=0;i<6;i++){float t=float(i);o=U(o,vec2(crystal(p,vec3(14.+t*3.4,76.-t*.6,-1.),vec3(3.+t*5.6+2.*sin(t*5.),90.5-1.5*sin(t*3.)*0.-t*.4,1.),3.+.8*sin(t*2.),t+80.),ICE));o=U(o,vec2(crystal(p,vec3(14.5,75.-t*8.5,-1.),vec3(2.2+1.6*sin(t*3.),69.-t*9.,1.5),2.7,t+90.),ICE));}
 float j=clamp(floor((p.x-76.)/8.4+.5),0.,64.);o=U(o,vec2(icicle(p,vec3(76.+j*8.4+4.*(h1(vec3(j,1,1))-.5),19.6,1.6),1.7,1.+7.*pow(h1(vec3(j,2,1)),2.),j),CLEAR));
 j=clamp(floor((p.x-52.)/7.2+.5),0.,16.);o=U(o,vec2(icicle(p,vec3(52.+j*7.2+3.*(h1(vec3(j,3,1))-.5),78.,1.),1.6,2.+9.*pow(h1(vec3(j,4,1)),1.5),j+20.),CLEAR));
 float s=deep(p,5.6,11.)+1.;if(p.y>40.)s*=.35;float gs=min(ground(p+vec3(0,s,.2)),min(ground(p+vec3(0,s*.66,.2)),ground(p+vec3(0,s*.33,.2))));vec3 u=p+vec3(0,deep(p,2.4,2.)+.3,0);float ts=p.x>150.&&p.x<606.?length(vec2(u.y-y,u.z-2.4))-w:1e3;o=U(o,vec2(smax(min(gs,ts),-(min(g,tail)-.1),.6),SNOW));
 return o;}
