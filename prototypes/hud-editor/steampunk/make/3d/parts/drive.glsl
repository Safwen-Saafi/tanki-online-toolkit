// 88 88
// a gear train before the fire of a furnace: an iron ring with teeth outside, four brass pinions that turn on it in the corners, a sun wheel and four planets inside.
// The game's own ring stands in the groove at 36.2
vec3 spill(vec3 p,vec3 n){vec2 c=p.xy-44.;float l=length(c);if(l>34.)return vec3(0);vec3 e=vec3(c*.55+44.,-2.)-p;return vec3(1.,.42,.07)*.26*sat(1.-abs(n.z)*1.35)*(1.-.5*sat(l/34.));}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy),a=atan(c.x,-c.y);vec3 o=FAR;vec2 k=abs(c.xy);
 o=U(o,smax(plate(cog(c.xy,43.7,36.,2.5),c.z,2.4,.6),39.2-l,.3),STEEL,.05);o=U(o,bead(abs(l-39.9)-.9,.9,c.z-2.),GOLD);
 {float s=6.28318/12.,b=mod(a+s*.5,s)-s*.5;o=rivet(o,vec3(sin(b)*l,cos(b)*l,c.z),vec3(0.,40.2,2.9),.9,GOLD);}
 o=wheel(o,vec3(k-36.2,c.z-1.6),7.4,12.,1.9,4.,.16,GOLD,0.,0.);
 o=U(o,max(abs(l-36.2)-3.3,abs(c.z+1.6)-1.),BLACK);o=U(o,bead(abs(l-32.7)-1.1,1.1,c.z-.6),GOLD);
 if(l<33.){o=U(o,max(c.z+3.6,l-32.),PLASMA,l/33.);
  o=wheel(o,c-vec3(0,0,1.6),11.4,15.,2.1,5.,.2,GOLD,0.,1.);
  float s=1.5708,m=(floor((a+.62)/s+.5))*s-.62;vec2 e=c.xy-20.8*vec2(sin(m),-cos(m));aged=1.5;o=wheel(o,vec3(e,c.z),11.4,16.,2.3,5.,m*2.6,STEEL,.95,0.);aged=0.;
  o=U(o,smax(plate(-cog(c.xy*vec2(1.,1.),32.6,40.,2.2)+0.,c.z+.6,1.6,.4),l-32.,.2),STEEL,.35);}
 return o;}
