// 108 108
// a trap of two toothed copper jaws that shut from above and below; a cog wheel is their hinge on each side
vec3 map(vec3 p){vec2 c=p.xy-54.;float l=length(c);vec3 o=FAR,m=vec3(abs(c.x),abs(c.y),p.z);if(l<20.)return vec3(20.-l+2.,GUARD,0.);
 float a=atan(m.x,m.y),J=max(abs(l-46.4)-4.6,9.-m.y);o=U(o,dome(J,p.z,3.8,1.8),CAST);o=U(o,bead(max(abs(l-50.4)-1.1,9.-m.y),1.1,p.z-2.4),GOLD);
 {float s=.262,b=(fract(a/s+.5)-.5)*s;if(m.y>11.)o=rivet(o,vec3(sin(b)*l,cos(b)*l,p.z),vec3(0.,46.8,3.6),1.2,GOLD);}
 // teeth: they point at the enemy, the middle one is the longest
 for(int i=0;i<5;i++){float t=float(i)*.262;if(i>4)break;vec2 u=vec2(sin(t),cos(t));float n=i==0?27.:(i==1?33.:(i==2?31.4:(i==3?34.:33.4)));o=U(o,bar(m,vec3(u*43.6,.4),vec3(u*n,1.4),i==0?4.2:3.5,.35)*.85,STEEL,-.45);}
 // the hinges, a leather strap over the middle of each jaw
 o=U(o,plate(rect(vec2(m.x-46.,c.y),vec2(5.,10.),2.),p.z-.6,3.,1.2),PAINT);o=wheel(o,vec3(m.x-46.,c.y,p.z-4.6),7.6,12.,1.9,4.,.2,GOLD,0.,1.);
 o=U(o,plate(rect(vec2(m.x,m.y-47.),vec2(6.,6.4),1.6),p.z-1.6,3.8,1.4),PAINT);o=fan(o,vec3(m.x,m.y,p.z-5.6),vec2(0.,43.6),3.14159,7.,GOLD);return o;}
