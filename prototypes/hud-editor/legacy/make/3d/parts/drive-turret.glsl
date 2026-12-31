// 88 88
// the old Smoky from above, its silver gun up. Charging, it is dark; full, fire stands at its gun
vec3 spill(vec3 p,vec3 n){vec2 c=p.xy-44.;float l=length(c);if(l>33.)return vec3(0);vec3 d=vec3(44.,24.,9.)-p;return vec3(1.,.50,.10)*1.8*sat(dot(n,normalize(d))*.8+.45)*exp(-length(d)/11.);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy),a=atan(c.x,-c.y);vec3 o=surround(FAR,c);if(l>33.)return o;
 o=U(o,max(abs(c.z+9.)-.5,l-33.),PLASMA,20.25+.75*smoothstep(2.,30.,length(c.xy-vec2(0.,-22.))));
 vec3 s=vec3(abs(c.x),c.yz);o=barrel(o,c,vec3(0.,0.,2.),vec3(0.,-15.4,2.),3.9);
 {float d=quad(s.xy,vec2(-9.,-7.6),vec2(6.6,-7.6),vec2(11.,1.),vec2(-9.,1.));o=U(o,plate(d,c.z-1.,5.6,2.4),STEEL);}
 {vec2 e=c.xy-vec2(0.,13.4);float d=cut(e,vec2(18.,15.6),6.4);o=U(o,plate(d,c.z,8.,4.6),PAINT);vec3 u=vec3(abs(e),c.z);o=nail(o,u,vec3(11.6,9.4,8.2),1.4);o=lid(o,vec3(e,c.z)-vec3(2.4,1.6,8.2),6.4,0.,STEEL);o=nail(o,vec3(abs(e.x),e.y,c.z),vec3(12.4,0.,8.2),1.2);}
 {float t=sat((-c.y-14.)/18.),w=6.*sqrt(t*1.4+.2)*pow(1.-t,.6);if(awake>.5)o=U(o,max(length(vec2(c.x,(c.z-2.)))-w,max(14.+c.y,-c.y-32.))*.6,PLASMA,.05+.8*t+.3*sat(abs(c.x)/5.-.35));}
 o.x=o.y==PLASMA?max(o.x,l-32.6):o.x;return o;}
