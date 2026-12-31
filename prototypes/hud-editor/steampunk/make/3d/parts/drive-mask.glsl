// 88 88
// a stoker's mask: a leather cap with brass straps and half a cog wheel as its crest, two goggles under slanted copper brows, a snout with a grille, a filter on each side.
// Charged, the fire stands in its eyes and behind its teeth
const vec3 EYE=vec3(10.6,-3.2,8.),SNOUT=vec3(0.,14.,12.);
vec3 from_(vec3 p,vec3 n,vec3 at,float r){vec3 d=at-p;float q=length(d);return vec3(1.,.40,.07)*sat(dot(n,d/q)*.8+.25)*exp(-q/r);}
vec3 spill(vec3 p,vec3 n){vec3 s=vec3(abs(p.x-44.),p.y-44.,p.z),m=vec3(p.x>44.?n.x:-n.x,n.yz);if(length(s.xy)>34.)return vec3(0);return 1.5*from_(s,m,EYE+vec3(0,0,5),4.2)+1.2*from_(s,m,SNOUT+vec3(0,0,4),4.6);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 o=surround(FAR,c);if(l>33.)return o;
 vec3 s=vec3(abs(c.x),c.yz);float LIT=awake>.5?LAMP:BLACK;
 o=U(o,max(c.z+9.,l-32.),PLASMA,10.+smoothstep(15.,31.,l));
 // the crest
 o=U(o,smax(plate(cog(c.xy-vec2(0.,-7.),23.6,24.,3.2),c.z+5.,1.8,.5),17.2-length(c.xy-vec2(0.,-7.)),.3),GOLD);
 // the cap and its straps
 vec3 h=c-vec3(0.,-4.6,-3.);o=U(o,egg(h,vec3(20.,19.4,13.)),PAINT,1.);
 o=U(o,smax(egg(h,vec3(20.9,20.3,14.1)),abs(c.x)-2.5,.5),GOLD);{float y=clamp(floor((c.y+18.5)/4.6+.5),-1.,1.)*4.6-18.5;vec3 e=vec3(0.,y+4.6,0.)/vec3(20.9,20.3,14.1);o=rivet(o,c,vec3(0.,y,-3.+14.1*sqrt(max(1.-dot(e,e),0.))),1.,STEEL);}
 o=U(o,smax(egg(h,vec3(20.7,20.1,13.8)),abs(c.y+3.2)-3.,.5),CAST,.4);
 // the face
 o=U(o,egg(c-vec3(0.,9.,1.),vec3(15.4,14.6,10.)),CAST);
 // the wheels at the ears
 o=wheel(o,s-vec3(22.,-2.6,1.),6.8,12.,1.7,4.,.2,GOLD,0.,0.);
 // the goggles
 {vec3 g=s-EYE;float r=length(g.xy);o=U(o,rod(g,vec3(0.,0.,-7.),vec3(0.,0.,1.),10.6,9.2,.6).x,CAST,.5);o=U(o,length(vec2(r-8.1,(g.z-1.4)*.8))-1.6,GOLD);
  float q=6.28318/6.,a=atan(g.y,g.x),k=(fract(a/q+.5)-.5)*q;o=rivet(o,vec3(cos(k)*r,sin(k)*r,g.z),vec3(8.1,0.,3.2),.85,STEEL);
  o=U(o,egg(g-vec3(0.,0.,.4),vec3(6.9,6.9,2.4)),LIT,1.);
  o=U(o,plate(max(r-10.,2.2-dot(g.xy,vec2(-.40,-.917))),g.z-3.,1.7,.9),CAST);}
 o=U(o,bar(s,vec3(0.,-3.6,10.4),vec3(3.,-3.2,9.4),1.7,1.3),GOLD);
 // the snout with its grille
 {vec3 g=c-SNOUT;float r=length(g.xy);o=U(o,rod(g,vec3(0.,-1.,-10.),vec3(0.),10.6,8.8,.7).x,CAST);o=U(o,length(vec2(r-7.8,(g.z-.2)*.85))-1.5,GOLD);
  o=U(o,max(r-7.,abs(g.z+.3)-.6),PLASMA,.05+.42*r/7.);float x=g.x-clamp(floor(g.x/3.+.5),-2.,2.)*3.;o=U(o,max(bead(abs(x)-.72,.72,g.z-.9),r-7.3),STEEL);o=U(o,max(bead(abs(g.y)-.8,.8,g.z-1.2),r-7.3),STEEL);}
 // the filters
 {vec3 A=vec3(12.,14.6,3.),B=vec3(18.,20.4,9.);o=U(o,rod(s,A,B,4.7,4.7,.6).x,CAST);o=band(o,s,A,B,.82,5.2,1.1,GOLD);o=band(o,s,A,B,.35,5.,.6,GOLD);vec3 u=normalize(B-A);o=U(o,rod(s,B-u,B+u*.5,3.2,3.2,.3).x,BLACK);o=rivet(o,s,B+u*.4,1.3,GOLD);}
 return o;}
