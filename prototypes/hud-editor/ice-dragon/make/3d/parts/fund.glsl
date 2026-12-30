// 136 36
float ground(vec3 p){vec2 q=p.xy-vec2(68,18.25);float d=smax(gem(q,vec2(63.6,14.2),4.5),-gem(q,vec2(59,10.75),3.),.8);return thick(d,p.z,2.8,1.6)-broken(p*vec3(.8,1,1),4.2,.95,.45);}
vec2 map(vec3 p){float g=ground(p);vec2 o=vec2(g,ICE);o=U(o,hollow(max(p.z+2.,gem(p.xy-vec2(68,18.25),vec2(61,12.5),4.))));
 for(int i=0;i<6;i++){float k=float(i);o=U(o,vec2(crystal(p,vec3(6.+k*2.6,30.5,.4),vec3(1.+k*4.+1.4*sin(k*4.),k==1.?8.:(k==0.?17.:15.5+k*2.6),3.),2.4-.15*k,k+44.),ICE));}
 float s=deep(p,2.8,13.)+.4;if(p.y>16.)s*=.3;o=U(o,vec2(smax(ground(p+vec3(0,s,.3)),-(g-.1),.5),SNOW));
 float j=clamp(floor((p.x-30.)/6.+.5),0.,16.);o=U(o,vec2(icicle(p,vec3(30.+j*6.+2.5*(h1(vec3(j,8,1))-.5),31.4,.6),1.15,.8+3.2*pow(h1(vec3(j,8,4)),1.4),j),CLEAR));
 return o;}
