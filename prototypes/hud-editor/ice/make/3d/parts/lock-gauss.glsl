// 108 108
// a great flake of snow, open in the middle, a cold light where its arms begin
vec2 map(vec3 p){vec3 c=p-vec3(54,54,0);float an=mod(atan(c.x,-c.y)+.5236,1.0472)-.5236,l=length(c.xy),h30=mod(atan(c.x,-c.y),1.0472)-.5236;vec2 g=vec2(abs(sin(an)*l),cos(an)*l),n=vec2(abs(sin(h30)*l),cos(h30)*l);
 float a=thick(flake(c,53.,31.,3.3,0.),c.z,2.6,1.6);
 float in2=max(n.x-1.7*(1.-.5*smoothstep(33.,45.,n.y)),max(n.y-45.+n.x*1.2,31.-n.y));for(int i=0;i<2;i++){vec2 e=n-vec2(0,34.+float(i)*4.5);vec2 r=vec2(e.x*.5-e.y*.866,e.x*.866+e.y*.5);in2=min(in2,max(abs(r.x)-1.,max(r.y-7.5+2.6*float(i)+abs(r.x),-r.y)));}a=min(a,thick(in2,c.z+1.,1.6,1.));
 float hex=abs(l*cos(h30)-31.2)-1.2;a=smin(a,thick(hex,c.z,2.,1.1),1.2);
 a=smin(a,crystal(vec3(g,c.z),vec3(0,33.,1.),vec3(0,46.,2.8),2.3,5.),1.);
 vec2 o=vec2(a-cut(p,3.8,.7),ICE);
 o=U(o,vec2(egg(vec3(g,c.z)-vec3(0,34.8,4.2),vec3(1.5,2.6,1.7)),GLOW));
 // teeth on the inside, small: they point at the enemy
 o=U(o,vec2(horn(vec3(n,c.z),vec3(0,31.5,1.),vec3(0,29.,2.6),vec3(0,26.4,1.),1.7,0.,0.),HORN));return o;}
