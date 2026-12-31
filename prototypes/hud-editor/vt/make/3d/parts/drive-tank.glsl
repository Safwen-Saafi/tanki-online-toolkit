// 88 88
// an old tank that comes at you: tracks on both sides, a round turret, its gun looks at you, two hooded lamps. Full, the lamps burn and fire stands in its gun
vec3 spill(vec3 p,vec3 n){vec3 s=vec3(abs(p.x-44.),p.y-44.,p.z);if(length(s.xy)>33.)return vec3(0);vec3 d=vec3(0.,-3.6,19.)-s;return vec3(1.,.50,.10)*1.3*sat(dot(vec3(p.x>44.?n.x:-n.x,n.yz),normalize(d))*.8+.35)*exp(-length(d)/7.);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 o=surround(FAR,c);if(l>33.)return o;vec3 s=vec3(abs(c.x),c.yz);
 o=U(o,max(c.z+9.,l-32.),PLASMA,9.9+.9*smoothstep(12.,34.,l));vec3 g=FAR;
 // the tracks
 {vec3 t=s-vec3(21.6,12.,0.);float y=abs(fract(t.y/4.4+.5)-.5)*4.4;g=U(g,plate(max(rect(t.xy,vec2(6.8,14.),2.2),y-1.85),t.z,3.6,.6),CAST);g=U(g,plate(max(abs(t.x)-5.4,y-.8),t.z-.6*step(abs(t.y),13.),step(abs(t.y),13.6)*4.2,.5)+step(13.4,abs(t.y))*3.,STEEL,.15);g=U(g,max(rect(t.xy,vec2(6.4,13.6),2.),abs(t.z)-2.4),BLACK);}
 // the hull: a slanted front with ridges over the tracks
 g=U(g,dome(six(s.xy,vec2(-9.,-1.),vec2(29.,-1.),vec2(28.,5.),vec2(15.4,9.),vec2(13.,21.6),vec2(-9.,21.6)),c.z-3.,4.8,2.),PAINT,livery(c.x+8.4,1.5)*step(9.,c.y));g=ribs(g,s,vec3(22.,2.4,7.2),3.6,1.8,1.,0.);
 g=xplate(g,c-vec3(0.,15.4,7.2),vec2(7.,4.6),1.);g=bolt(g,s,vec3(11.,18.6,7.2),1.3);
 g=eye(g,s,vec3(12.6,3.6,8.),0.,vec2(3.2,2.3),2.);
 // the turret and its gun
 g=U(g,dome(six(s.xy,vec2(-9.,-19.6),vec2(10.,-19.6),vec2(17.,-14.),vec2(19.6,-5.),vec2(15.,-.4),vec2(-9.,-.4)),c.z-3.4,6.4,3.),PAINT);g=U(g,plate(rect(c.xy-vec2(7.,-20.4),vec2(4.6,2.4),1.),c.z-1.,3.,.9),STEEL,.1);g=U(g,bar(c,vec3(-12.,-17.,0.),vec3(-13.4,-29.,0.),.8,.45),CAST);g=bolt(g,s,vec3(12.6,-12.6,8.6),1.4);
 {vec3 q=c-vec3(0.,-6.4,0.);float r=length(q.xy);g=U(g,plate(r-8.6,q.z-8.4,3.,1.4),STEEL,.25);g=U(g,smax(plate(r-6.4,q.z-10.,6.,1.2),4.-r,.4),STEEL);g=U(g,max(r-4.4,abs(q.z-13.)-.6),PLASMA,awake>.5?.02+.75*sat(r/4.6):1.);}
 g.x=smax(g.x,l-31.9,.2);return U(o,g);}
