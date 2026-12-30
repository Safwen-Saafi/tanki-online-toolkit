// 460 46
// a slot between two great flakes of snow
float ground(vec3 p){vec2 q=p.xy-vec2(230,23.5);float d=smax(gem(q,vec2(203.5,17.),6.),-gem(q,vec2(199,13.5),5.),.5);return thick(d,p.z,2.4,1.2);}
vec2 map(vec3 p){float g=ground(p);vec2 o=vec2(g,STEEL);o=U(o,hollow(max(p.z+2.,gem(p.xy-vec2(230,23.5),vec2(201,15.5),5.5))));
 vec3 q=vec3(230.-abs(p.x-230.),p.yz);if(q.x<52.){vec3 f=q-vec3(23.4,23.,3.);float two=flake(f,22.6,1.,1.75,0.);float a=thick(two,f.z,1.5,.9);a=smin(a,thick(gem(f.xy*rot(.5236),vec2(5.4),2.4),f.z,2.3,1.),.8);float back=thick(flake(f+vec3(0,0,2.5),17.5,1.,1.3,.5236),f.z+2.2,1.,.6);o=U(o,vec2(min(a,back)-cut(p,3.4,.35),ICE));o=U(o,vec2(ball(f-vec3(0,0,2.4),2.1),GLOW));}
 // ice that grew along the slot
 float grow=thick(max(abs(p.y-(p.y<23.?7.6:39.4))-1.2-1.9*smoothstep(.45,.75,n3(vec3(p.x*.055,p.y<23.?1.:7.,2.))),abs(p.x-230.)-196.),p.z,3.4,1.6)-cut(p,4.2,.8);o=U(o,vec2(grow,ICE));
 float s=deep(p,3.2,9.);if(p.y>16.)s=0.;o=U(o,vec2(smax(max(min(ground(p+vec3(0,s,.4)),grow+1.e2*step(s,.0)+0.),46.-q.x),-(min(g,grow)-.1),.5),SNOW));
 float j=clamp(floor((q.x-52.)/6.6+.5),0.,40.);o=U(o,vec2(icicle(p,vec3(p.x<230.?52.+j*6.6+3.*(h1(vec3(j,1,1))-.5):408.-j*6.6+3.*(h1(vec3(j,2,1))-.5),39.6,.6),1.3,.8+5.4*pow(h1(vec3(j,p.x<230.?4.:5.,2)),1.7),j),CLEAR));
 return o;}
