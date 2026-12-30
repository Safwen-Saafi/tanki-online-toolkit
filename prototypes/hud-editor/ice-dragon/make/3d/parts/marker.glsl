// 52 52
// round a sign over the map (34 wide, in the middle): it froze over up there, snow lies on it, and it has the dragon's horns
float ground(vec3 p){vec2 q=p.xy-26.;float d=smax(rect(q,vec2(19.4),6.),-rect(q,vec2(16.1),4.2),.6);return thick(d,p.z,2.4,1.5)-broken(p,4.,.9,.4);}
vec2 map(vec3 p){float g=ground(p);vec2 o=vec2(g,ICE);vec3 m=vec3(26.-abs(p.x-26.),p.yz);
 o=U(o,vec2(horn(m,vec3(12.5,9.5,1.),vec3(1.5,10.5,3.),vec3(4.6,.8,1.),3.3,6.,.2),HORN));
 for(int i=0;i<3;i++){float t=float(i)-1.;o=U(o,vec2(crystal(p,vec3(26.+t*3.2,9.,-1.),vec3(26.+t*5.4,2.4+abs(t)*2.4,.6),1.8,t+53.),ICE));}
 float j=clamp(floor((p.x-10.)/4.+.5),0.,8.);o=U(o,vec2(icicle(p,vec3(10.+j*4.+1.6*(h1(vec3(j,1,1))-.5),44.6,.6),1.15,1.+5.*pow(h1(vec3(j,5,2)),1.5),j),CLEAR));
 float s=deep(p,2.,17.)+.7;if(p.y>30.)s*=.3;o=U(o,vec2(smax(ground(p+vec3(0,s,.3)),-(g-.1),.5),SNOW));return o;}
