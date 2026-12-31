// 236 64
// the time in pink candy with a rim of gold: a kitten rests its chin on the top and holds it with both paws, pearls hang over the score bars, each string from a small bow; lace and a big bow with a
// bell below
vec3 map(vec3 p){
 vec3 q=vec3(abs(p.x-118.),p.yz),o=FAR,c=vec3(p.x-118.,p.yz);vec2 a=q.xy;float hole=rect(vec2(a.x,a.y-28.75),vec2(38.5,14.25),2.);
 if(p.y>42.&&a.x<44.)o=lace(o,vec3(c.x,p.yz),47.4,1.,8.,-1.4,0.);
 float h=rect(a-vec2(0.,28.9),vec2(46.6,19.2),8.);o=U(o,smax(puff(h,p.z,4.6,4.2),-(hole-1.4),.4),CANDY,0.);
 o=U(o,length(vec2(max(abs(hole-1.4)-.4,0.),(p.z-4.)*.8))-1.1,GOLD);o=U(o,hollow(max(p.z+2.,hole-1.4)));
 o=pearl(o,q,vec3(43.2,20.,4.8),1.4);o=heart(o,q,vec3(43.,29.,4.4),3.4,CANDY,3.);o=pearl(o,q,vec3(43.2,38.,4.8),1.4);
 // the strings of pearls
 if(a.x>40.&&p.y<18.){o=pearls(o,q,vec2(45.,6.4),vec2(78.,5.4),6.2,13.,1.2,2.);o=pearls(o,q,vec2(78.,5.4),vec2(109.,5.4),5.6,12.,1.2,2.);o=heart(o,q,vec3(78.,5.6,3.),4.,CANDY,2.);o=bow(o,q,vec3(110.,6.2,3.),7.4,0.,SATIN,0.);}
 // the kitten
 if(a.x<26.&&p.y<20.){vec3 k=kitty(FAR,c,vec3(0.,10.2,3.4),9.4,1.,1.);k.x=smax(k.x,-(hole-.6),.3);o=U(o,k.x,k.y,k.z);o=mitt(o,q,vec3(17.4,12.,5.6),3.9,0.,0.);}
 // the bow
 if(p.y>38.){o=bow(o,c,vec3(0.,51.4,5.),16.,0.,SATIN,0.);o=bell(o,c,vec3(0.,54.4,10.6),4.7);}
 return o;}
