// 128 64
// a row of rocket engines that fire; the tile goes on to both sides
vec3 map(vec3 p){vec3 o=FAR;float j=floor(p.x/32.);for(int s=-1;s<=1;s++){float k=mod(j+float(s)+4.,4.),x=(j+float(s)+.5)*32.;vec3 c=p-vec3(x,0,1.);float r=length(c.xz),y=c.y;
  float R=mix(6.4,11.2,pow(sat((y-2.)/13.),.7));float bell=smax(r-R,max(y-15.5,-2.-y),.6);bell=smax(bell,-max(abs(y-7.)-.5,9.-r),.4);o=U(o,bell*.8,HEAT,sat(y/15.));o=U(o,length(vec2(r-11.,y-15.4))-1.5,CHROME);
  float l=k<.5?40.:(k<1.5?31.:(k<2.5?44.:28.));o=U(o,max((length(vec2(r/8.6,max(y-15.,0.)/l))-1.)*4.2,14.-y),LAMP,1.);o=U(o,max((length(vec2(length(vec2(c.x,c.z-4.6))/5.6,max(y-15.,0.)/(l*.60)))-1.)*2.6,14.-y),LAMP,0.);
  vec3 g=p-vec3(x+16.,0,-1.);float r2=length(g.xz);o=U(o,smax(r2-mix(2.4,4.2,sat(y/9.)),max(y-10.,-2.-y),.4),STEEL,.3);o=U(o,length(vec2(r2-4.,y-9.8))-.9,CHROME);o=U(o,(length(vec2(r2/3.2,max(y-9.8,0.)/(9.+4.*sin(k*3.))))-1.)*1.8,LAMP,y<9.?0.:0.);if(o.y==LAMP&&y<9.&&abs(g.x)<8.)o=U(FAR,smax(r2-mix(2.4,4.2,sat(y/9.)),max(y-10.,-2.-y),.4),STEEL,.3);}
 float t=mod(p.x,16.)-8.;o=U(o,length(vec2(p.y-.6,p.z-4.))-4.4,PAINT);o=screw(o,vec3(t,p.y,p.z),vec3(0.,1.6,8.),1.2,.6);return o;}
