// 88 88
// a rev counter: a black face with white marks, a ring of lights that fills from green to red, an orange needle. Full, all its lights burn and the needle stands in the red
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 o=surround(FAR,c);if(l>33.)return o;float a=atan(c.x,-c.y);
 o=U(o,max(l-32.,abs(c.z+2.)-1.),CARBON);o=U(o,plate(l-13.,c.z,2.,1.),BLACK);
 {float s=4.72/21.,i=clamp(floor(a/s+.5),-10.,10.),b=(a-i*s)*l;o=U(o,plate(max(abs(l-28.)-2.5,abs(b)-2.25),c.z-.2,1.5,.5),awake>.5?LAMP:BLACK,i>5.5?5.:(i>1.5?1.:4.));
  s=4.72/7.;i=clamp(floor((a+2.36)/s+.5),0.,7.)*s-2.36;b=(a-i)*l;o=U(o,box(vec3(b,l-21.,c.z-.2),vec3(.85,2.9,1.),.3),PAINT,1.);s/=2.;i=clamp(floor((a+2.36)/s+.5),0.,14.)*s-2.36;b=(a-i)*l;o=U(o,box(vec3(b,l-22.4,c.z-.2),vec3(.5,1.5,1.),.3),PAINT,1.);}
 o=U(o,length(vec2(l-13.6,c.z-.8))-1.,STEEL);
 o=U(o,plate(rect(c.xy-vec2(0.,19.),vec2(8.,3.4),1.2),c.z,1.8,.7),CAST);o=eye(o,c,vec3(0.,19.,1.8),0.,vec2(5.6,1.5),awake>.5?5.:1.);
 float t=awake>.5?2.02:-2.36;vec2 q=rot(t)*c.xy;o=U(o,plate(quad(q,vec2(-2.3,4.),vec2(-.7,-26.),vec2(.7,-26.),vec2(2.3,4.)),c.z-3.2,1.7,.8),PAINT,3.);
 o=U(o,plate(l-6.6,c.z-3.4,2.6,1.6),CAST);o=U(o,egg(c-vec3(0,0,5.6),vec3(3.6,3.6,1.6)),PAINT);return o;}
