// 44 44
// a hatch over the engine: steel with a red frame line, four blued pipes come out under it, a scoop on top
vec3 map(vec3 p){
 vec2 q=p.xy-22.;float hole=rect(q+vec2(0,1.),vec2(13.7,13.),4.);vec3 o=FAR;
 float d=rect(q+vec2(0,1.4),vec2(18.4,17.2),5.4),e=thick(d,p.z,2.8,1.5);e=smax(e,-(rect(q,vec2(13.7),4.4)-1.),.6);o=U(o,e,STEEL,.25);
 float ring=rect(q,vec2(13.7),4.4);o=U(o,length(vec2(max(abs(ring-1.)-.2,0.),(p.z-2.6)*.8))-.90,CHROME);o=U(o,hollow(max(p.z+2.,ring-1.)));
 // red on its two shoulders
 vec2 s=vec2(abs(q.x),q.y);float r=quad(s,vec2(8.6,-19.3),vec2(16.4,-19.3),vec2(19.2,-15.5),vec2(19.2,-6.));r=max(r,-(ring-2.));r=min(r,1e3);float pad=smax(thick(five(s,vec2(6.8,-19.4),vec2(15.4,-19.4),vec2(19.2,-15.8),vec2(19.2,-4.),vec2(16.6,-7.)),p.z,3.7,.9),-(ring-2.1),.3);o=U(o,pad,PAINT);
 // the scoop: three slots with the light behind them
 for(int i=0;i<3;i++){float x=float(i)-1.;o=U(o,box(p-vec3(22.+x*3.3,4.5,2.4),vec3(1.1,.62,.9),.5),LAMP,0.);}
 // the pipes: out from under the hatch, down, their ends open
 for(int i=0;i<4;i++){float x=(float(i)-1.5)*7.4;vec3 a=vec3(22.+x*.92,35.2,1.4),b=vec3(22.+x,38.,3.4),c=vec3(22.+x*1.05,43.4,5.6);vec2 u=curve(p,a,b,c);float w=max(u.x-1.9,p.y-42.8);w=smax(w,-(length(vec2(p.x-c.x,p.z-5.4))-1.15+max(0.,41.2-p.y)*3.),.2);o=U(o,w,HEAT,.10+.72*u.y);o=U(o,max(abs(length(vec2(p.x-22.-x*.99,(p.z-4.)*.8))-1.7)-.6,abs(p.y-38.2)-.45),CHROME);}
 vec2 t=abs(q)-vec2(15.4);o=screw(o,vec3(abs(q.x),q.y,p.z),vec3(16.2,9.6,2.8),1.,.7);
 return o;}
