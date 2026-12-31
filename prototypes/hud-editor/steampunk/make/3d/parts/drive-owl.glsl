// 88 88
// a clockwork owl: two great eyes in cog wheels, brass brows as horns, copper feathers, a grate in its chest, brass leaves at the corners. Charged, its eyes and its chest burn
const vec3 EYE=vec3(11.2,-6.4,11.);
vec3 from_(vec3 p,vec3 n,vec3 at,float r){vec3 d=at-p;float q=length(d);return vec3(1.,.46,.08)*sat(dot(n,d/q)*.8+.25)*exp(-q/r);}
vec3 spill(vec3 p,vec3 n){vec3 s=vec3(abs(p.x-44.),p.y-44.,p.z),m=vec3(p.x>44.?n.x:-n.x,n.yz);return 1.3*from_(s,m,EYE+vec3(0,0,5),4.6)+1.2*from_(s,m,vec3(0.,20.,15.),3.6);}
float feathers(vec2 q){float j=floor(q.y/5.2),x=mod(q.x+(mod(j,2.)>.5?0.:3.1),6.2)-3.1,y=q.y-j*5.2;float e=length(vec2(x,(y-1.2)*.80));return e<3.0?.9*y/5.2+.35-.10*abs(x):.05;}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 s=vec3(abs(c.x),c.yz),o=port(FAR,c,CAST,12.,GOLD);vec2 k=abs(c.xy);
 o=fan(o,vec3(k,c.z-2.4),vec2(32.4,32.4),2.356,10.6,GOLD);
 o=U(o,max(c.z+9.,l-32.),PLASMA,10.+smoothstep(14.,31.,l));if(l<33.){
 o=U(o,smax((egg(c-vec3(0.,9.,-3.),vec3(23.,24.,11.))-feathers(vec2(c.x,c.y)))*.6,l-31.,.5),CAST);
 o=U(o,egg(c-vec3(0.,-8.,0.),vec3(23.4,17.6,11.)),CAST,.6);
 o=blade(o,s-vec3(0,0,9.),vec2(6.,-10.),vec2(25.,-17.),3.6,3.,CAST);
 o=blade(o,s-vec3(0,0,11.5),vec2(1.,-7.),vec2(20.6,-26.4),5.4,4.4,GOLD);
 {vec3 g=s-EYE;float r=length(g.xy);o=U(o,smax(plate(cog(rot(.1)*g.xy,11.2,18.,1.8),g.z+1.,1.9,.5),7.2-r,.3),GOLD);o=U(o,length(vec2(r-7.6,(g.z-1.2)*.8))-1.3,STEEL,.2);
  o=U(o,egg(g-vec3(0.,0.,.2),vec3(7.,7.,2.6)),LIT,1.);o=U(o,egg(g-vec3(-.6,.3,2.2),vec3(2.9,2.9,1.4)),BLACK);}
 o=U(o,roof(leaf(c.xy,vec2(0.,-5.),vec2(0.,10.5),3.9),c.z-14.,5.,3.9),STEEL);
 {vec3 g=c-vec3(0.,20.,8.6);float r=length(g.xy);o=U(o,length(vec2(r-7.,(g.z-.6)*.85))-1.5,GOLD);o=U(o,max(r-6.4,abs(g.z)-.8),PLASMA,.05+.42*r/6.4);float x=g.x-clamp(floor(g.x/3.2+.5),-1.,1.)*3.2;o=U(o,max(bead(abs(x)-.7,.7,g.z-1.2),r-6.6),STEEL);}
 }return o;}
