// 32 32
#ifndef MIDDLE
#define MIDDLE 16.
#endif
#ifndef RING
#define RING 14.
#endif
#ifndef TUBE
#define TUBE 1.75
#endif
// a ring of ice round an effect; OVER: the points that reach over its sign
vec2 map(vec3 p){vec3 c=p-vec3(MIDDLE,MIDDLE,0);float l=length(c.xy);
#ifdef OVER
 float a=atan(c.x,-c.y),k=floor(a/1.5708),m=(k+.5)*1.5708+.12*sin(k*5.);vec2 e=c.xy*rot(-m);vec3 g=vec3(e.x,-e.y,p.z);float d=crystal(g,vec3(0,16.4,0),vec3(.4,8.9+.6*sin(k*3.),1.6),1.75,k+3.);d=min(d,crystal(g,vec3(3.1,16.,0),vec3(2.5,11.4,1.2),1.2,k+9.));d=min(d,crystal(g,vec3(-3.,16.,0),vec3(-2.7,12.2,1.),1.1,k+15.));return vec2(d,ICE);
#else
 float g=length(vec2(l-RING,c.z))-TUBE-cut(p,3.4,TUBE*.34);vec2 o=vec2(g,ICE);o=U(o,hollow(max(c.z+1.4,l-RING)));float s=1.1+.5*n3(p*.5);if(p.y>MIDDLE)s=.25;float up=length(vec2(length(c.xy+vec2(0,s))-RING,c.z+.2))-TUBE-.05;o=U(o,vec2(smax(up,-(g-.08),.3),SNOW));return o;
#endif
}
