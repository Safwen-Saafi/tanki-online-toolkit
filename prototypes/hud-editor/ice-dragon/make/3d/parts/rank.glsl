// 95 84
// a wreath of ice leaves round the rank
float ground(vec3 p){vec2 q=p.xy-vec2(48,42);float hole=max(gem(q,vec2(34.6-.03*abs(q.y),21.6),3.),-60.),d=smax(gem(q,vec2(38.6,25.6),6.5),-hole,1.);return thick(d,p.z,3.,1.9)-broken(p,4.6,1.1,.5);}
vec2 map(vec3 p){
 float g=ground(p);vec2 o=vec2(g,ICE);o=U(o,hollow(max(p.z+2.,gem(p.xy-vec2(48,42),vec2(36.5,23.5),5.))));
 vec3 q=vec3(48.-abs(p.x-48.),p.yz);float side=p.x<48.?0.:9.;
 for(int i=0;i<11;i++){float t=float(i),f=.13+t*.252;vec2 e=vec2(-sin(f),cos(f));vec2 at=vec2(48,42)+e*vec2(39.5,27.);vec2 tn=normalize(vec2(-cos(f)*39.5,-sin(f)*27.)),no=normalize(e*vec2(27.,39.5));float l=14.6+1.8*sin(t*2.+side)-(i>8?3.5:0.);vec2 tip=at+tn*l*.86+no*l*.40,mid=at+tn*l*.42+no*l*.42;tip=clamp(tip,vec2(1.2),vec2(60,82.5));o=U(o,vec2(blade(q,vec3(at-tn*2.,-1.+.6*float(i%2)),vec3(mid,1.4),vec3(tip,.2),3.9,1.9),ICE));}
 for(int i=0;i<5;i++){float t=float(i)-2.;o=U(o,vec2(crystal(p,vec3(48.+t*5.4,17.,-2.5),vec3(48.+t*7.,4.2+abs(t)*2.4,.2),2.3+.4*sin(t*3.),t+31.),ICE));}
 float s=deep(p,2.4,7.)+.5;if(p.y>40.)s*=.4;o=U(o,vec2(smax(ground(p+vec3(0,s,.3)),-(g-.1),.5),SNOW));
 return o;}
