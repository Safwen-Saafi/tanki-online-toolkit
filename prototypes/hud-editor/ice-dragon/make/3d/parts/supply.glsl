// 44 44
#ifndef SEED
#define SEED 0.
#endif
// raw ice cut round a dark hole, crystals growing out of it, snow on it: each of the six supplies has a growth of its own
float ground(vec3 p){vec2 q=p.xy-22.;float hole=gem(q,vec2(13.8),4.8),d=smax(gem(q,vec2(18.3),7.5),-hole,1.2);return thick(d,p.z,3.4,2.2)-broken(p+SEED*13.,4.4,1.25,.5);}
vec2 map(vec3 p){
 float g=ground(p);vec2 o=vec2(g,ICE);o=U(o,hollow(max(p.z+2.2,gem(p.xy-22.,vec2(16.),6.))));
 vec2 c0=mod(SEED,3.)<.5?vec2(-1,-1):(mod(SEED,3.)<1.5?vec2(1,-1):vec2(-1,1));
 for(int s=0;s<2;s++){vec2 c=s==0?c0:-c0;vec2 f=22.+c*13.6;if(length(p.xy-f)<17.)for(int i=0;i<5;i++){float k=float(i)+SEED*10.+float(s)*5.,an=(float(i)-2.)*.52+(h1(vec3(k,1,1))-.5)*.35;vec2 w=c*.7071;w=vec2(w.x*cos(an)-w.y*sin(an),w.x*sin(an)+w.y*cos(an));float l=(s==0?8.8:6.8)*(.72+.5*h1(vec3(k,2,1)))/(1.+.16*abs(float(i)-2.));o=U(o,vec2(crystal(p,vec3(f+vec2(-w.y,w.x)*an*3.6-w*2.5,1.+.5*float(i%2)),vec3(f+vec2(-w.y,w.x)*an*3.6+w*l,3.6+2.6*h1(vec3(k,3,1))),1.7+1.25*h1(vec3(k,4,1)),k),ICE));}}
 float s=deep(p,1.9,SEED*2.+4.)+.25;if(p.y>30.)s*=.6;o=U(o,vec2(smax(ground(p+vec3(0,s,.4)),-(g-.1),.5),SNOW));
 float j=clamp(floor((p.x-10.)/4.6+.5),0.,5.);o=U(o,vec2(icicle(p,vec3(10.+j*4.6+1.6*(h1(vec3(j,SEED,1))-.5),39.4,.4),1.05,1.+3.*h1(vec3(j,SEED,2)),j+SEED),CLEAR));
 return o;}
