// 72 72
// a red signal glass in a chrome shield, wings of chrome on both sides, a siren on top
float shield(vec2 q,float s){q.x=abs(q.x);float d=max(q.x-22.*s,-q.y-20.5*s);d=smax(d,dot(q-vec2(22.*s,2.*s),normalize(vec2(.80,.60))),2.);return smax(d,dot(q-vec2(10.*s,20.*s),normalize(vec2(.62,.78))),2.);}
vec3 map(vec3 p){vec2 q=p.xy-vec2(36,35);vec3 m=vec3(36.-abs(p.x-36.),p.yz),o=FAR;float s=shield(q,1.22),h=shield(q-vec2(0,-.5),.94);
 o=U(o,smax(thick(s,p.z,3.4,2.),-h,.8),STEEL,.6);o=U(o,length(vec2(max(abs(h-.9)-.3,0.),(p.z-3.2)*.8))-1.35,CHROME);o=U(o,length(vec2(s+.7,p.z-1.4))-1.35,CHROME);
 o=U(o,thick(h-.2,p.z+.2,1.7,1.),TINT);
 for(int i=0;i<3;i++){float t=float(i);float f=quad(m.xy,vec2(18.,12.6+t*6.),vec2(.8+t*2.4,8.4+t*7.),vec2(4.+t*2.2,13.4+t*6.8),vec2(18.,18.4+t*6.));f=smax(f,-(h-2.4),.4);o=U(o,thick(f,m.z-.8+t*.5,2.2,1.2),i==1?PAINT:CHROME);}
 o=lamp(o,p,vec3(36.,8.6,1.6),vec3(0,-1,0),5.,6.6,1.);
 for(int i=0;i<2;i++){float t=float(i)*2.-1.;o=U(o,box(p-vec3(36.+t*12.,12.2,3.4),vec3(2.6,.8,.9),.7),LAMP,0.);}
 for(int i=0;i<3;i++){float t=float(i)-1.;float y=t==0.?70.:66.4;vec3 a=vec3(36.+t*6.4,61.,-.6),b=vec3(36.+t*7.2,y,1.4);vec2 r=rod(p,a,b,2.3,2.5,.3);o=U(o,r.x,HEAT,.1+.9*r.y);}
 o=U(o,box(p-vec3(36.,60.6,1.6),vec3(11.4,1.5,3.2),1.3),CHROME);
 return o;}
