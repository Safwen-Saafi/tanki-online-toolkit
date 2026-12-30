// 44 44
// a blocked button: a block of clear ice over it; something hit it, and the cracks run out from there
vec2 map(vec3 p){vec2 q=p.xy-22.;float d=gem(q,vec2(14.6),5.);float a=thick(d,p.z-1.,2.6,1.4);a-=cut(p,8.5,.8);
 vec2 c=q-vec2(3.2,-2.6);float l=length(c),an=atan(c.y,c.x)+.22*(n3(vec3(q*.35,2.))-.5)*smoothstep(1.,9.,l)*2.;float n=8.,k=floor((an/6.28318+.5)*n),of=(h1(vec3(k,3,3))-.5)*.5,x=((k+.5+of)/n-.5)*6.28318;
 float ray=abs(sin(an-x))*l-.30*(1.-l/34.);float ring=1e3;for(int i=0;i<3;i++){float r0=2.7+float(i)*3.5+1.6*h1(vec3(k,i,7));if(h1(vec3(k,i,1))>.28)ring=min(ring,abs(l+1.4*(an-x)*float(1+i)*(h1(vec3(k,i,4))-.5)-r0)-.17);}
 float seam=min(ray,ring);a=max(a,-max(seam,1.5-p.z));a-=.5*h1(vec3(k,floor(l/4.+h1(vec3(k,1,9))),2))*smoothstep(0.,.5,seam);return vec2(a*.75,CLEAR);}
