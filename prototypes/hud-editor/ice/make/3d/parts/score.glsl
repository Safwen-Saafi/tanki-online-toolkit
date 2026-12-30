// 62 24
#ifndef HALFX
#define HALFX 31.
#endif
// steel, frozen over; BARE: only what lies over the filling of a bar
float ground(vec3 p){vec2 q=p.xy-vec2(HALFX,12);float d=smax(gem(q,vec2(HALFX-1.4,10.3),2.6),-gem(q,vec2(HALFX-4.5,7.5),HALFX>40.?.1:2.),.4);return thick(d,p.z,1.9,.9);}
vec2 map(vec3 p){float g=ground(p);vec2 o=vec2(g,STEEL);
 float grow=thick(abs(gem(p.xy-vec2(HALFX,12),vec2(HALFX-2.8,9.),2.4))-.25-1.5*smoothstep(.50,.72,n3(vec3(p.xy*.13,4.))),p.z,2.5,1.1)-cut(p,3.4,.6);o=U(o,vec2(grow,ICE));
#ifndef BARE
 o=U(o,hollow(max(p.z+1.4,gem(p.xy-vec2(HALFX,12),vec2(HALFX-3.,9.),2.))));
#else
 float j=clamp(floor((p.x-8.)/5.5+.5),0.,15.);o=U(o,vec2(icicle(p,vec3(8.+j*5.5+2.4*(h1(vec3(j,1,1))-.5),4.2,1.2),1.15,1.2+4.2*pow(h1(vec3(j,2,1)),1.6),j),CLEAR));
#endif
 float s=deep(p,1.7,14.);if(p.y>8.)s=0.;o=U(o,vec2(smax(ground(p+vec3(0,s,.3)),-(min(g,grow)-.08),.35),SNOW));
 return o;}
