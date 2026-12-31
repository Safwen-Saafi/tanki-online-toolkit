// 396 52
// the frame of the two bars: a long, long kitten that lies stretched out, its face on the left, a bow with a bell under its chin, its hind paws and its curled tail on the right. The bars lie in its
// belly, in a rim of gold. They show through it, 302 by 17 from (47,18)
vec3 map(vec3 p){
 float slot=rect(vec2(p.x-198.,p.y-26.5),vec2(151.2,9.),1.6);vec3 o=FAR;
 // the body: white, three stripes on its back at both ends
 float y=p.y-27.2-.9*sin(p.x*.034+1.);float d=rect(vec2(p.x-201.,y),vec2(172.,16.4),15.);float w=0.;
 for(int i=0;i<6;i++){float x=i<3?84.+float(i)*15.:290.+float(i-3)*15.;w=max(w,smoothstep(.5,-.5,cap2(p.xy,vec2(x,10.),vec2(x-1.5,15.6),2.3,.9)));}
 {float t=length(p.xy-vec2(385.,13.))-13.;if(p.x>362.&&p.y<27.)w=max(w,smoothstep(.4,-.4,t));}
 float b=smin(puff(d,p.z,6.4,7.),egg(p-vec3(359.,24.6,-1.),vec3(24.6,19.6,8.2))*.8,7.);o=U(o,smax(b,-(slot-1.3),.6),FUR,w>.0?2.+w:0.);
 o=U(o,length(vec2(max(abs(slot-1.2)-.3,0.),(p.z-5.4)*.7))-1.05,GOLD);
 // a heart in the middle below, pearls beside it
 if(abs(p.x-198.)<60.&&p.y>34.){o=heart(o,p,vec3(198.,44.2,5.),6.2,CANDY,2.);vec3 m=vec3(abs(p.x-198.),p.yz);for(int i=0;i<4;i++)o=pearl(o,m,vec3(9.6+float(i)*5.4,41.2-float(i)*.35,6.),1.5-.16*float(i));}
 // its face
 if(p.x<70.){o=kitty(o,p,vec3(23.2,25.6,5.),20.4,1.,1.);
  if(p.y>34.){o=bow(o,p,vec3(23.6,43.8,11.),10.4,0.,SATIN,0.);o=bell(o,p,vec3(23.6,45.4,15.),4.1);}}
 // its round back, its tail, its hind paws
 if(p.x>322.){vec2 c=curve(p,vec3(372.,24.,4.),vec3(402.,27.,6.),vec3(386.6,5.4,7.));o=U(o,c.x-4.6+.9*c.y,FUR,c.y>.55?2.+smoothstep(.55,.60,c.y):0.);
  o=paw(o,p,vec3(357.8,39.4,9.),10.4,.14,0.);o=paw(o,p,vec3(379.4,39.8,8.),10.4,-.16,0.);}
 return o;}
