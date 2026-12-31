// 88 88
// a boiler's big pressure gauge: a cream face with its marks, a needle on a brass wheel, a window at the bottom with the clockwork behind it. Charged, the needle stands in the red
float seg(float a,float from_,float to){return max(from_-a,a-to);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 o=surround(FAR,c);if(l>33.)return o;
 float a=atan(c.x,-c.y),ink=0.;vec2 w=c.xy-vec2(0.,17.4);float hole=length(w)-7.6;
 {float st=.4712,x=(fract(a/st+.5)-.5)*st*l;if(abs(a)<2.5)ink=1.-smoothstep(-.10,.16,max(abs(x)-.95,max(21.4-l,l-28.)));st/=5.;x=(fract(a/st+.5)-.5)*st*l;if(abs(a)<2.36)ink=max(ink,1.-smoothstep(-.08,.14,max(abs(x)-.38,max(24.6-l,l-28.))));ink=max(ink,(1.-smoothstep(.0,.25,abs(l-28.4)-.35))*step(abs(a),2.40));}
 o=U(o,smax(max(l-32.,abs(c.z+2.)-1.),-hole,.3),CREAM,ink);
 o=U(o,length(vec2(l-31.2,c.z+.6))-1.3,GOLD,.2);
 // the red end
 {float d=max(abs(l-19.6)-1.9,seg(a,1.30,2.36)*l);o=U(o,plate(d-.8,c.z+1.,.9,.5),STEEL,.6);o=U(o,plate(d,c.z+.6,1.1,.6),TINT);}
 // the clockwork in its window
 o=U(o,max(hole-1.,abs(c.z+7.)-.5),BLACK);o=U(o,length(vec2(hole-.4,c.z+.4))-1.2,GOLD);o=wheel(o,vec3(w-vec2(-2.4,.6),c.z+3.6),5.8,12.,1.4,4.,.3,GOLD,0.,0.);o=wheel(o,vec3(w-vec2(5.2,-2.4),c.z+4.6),4.6,10.,1.3,4.,.1,STEEL,.3,0.);
 // the needle
 float t=awake>.5?1.86:-2.36;vec2 q=rot(t)*c.xy;float d=min(quad(q,vec2(-2.4,0.),vec2(0.,-25.5),vec2(2.4,0.),vec2(0.,3.)),cap2(q,vec2(0.),vec2(0.,10.),1.,1.7));
 o=U(o,roof(d,c.z-2.6,1.6,2.2),BLACK);
 o=wheel(o,c-vec3(0.,0.,3.4),7.4,14.,1.7,5.,t,GOLD,0.,0.);
 return o;}
