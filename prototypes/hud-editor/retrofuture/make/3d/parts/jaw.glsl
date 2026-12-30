// 396 52
// the frame of the two bars: a jet engine in a red pod at each end, thin chrome rails between them, blued pipes and the car's grille under them. The bars show through it, 302 by 17 from (47,18)
vec3 map(vec3 p){
 vec3 q=vec3(198.-abs(p.x-198.),p.yz),c=q-vec3(24.5,26.5,0);float slot=rect(vec2(p.x-198.,p.y-26.5),vec2(151.2,9.),2.2),l=length(c.xy);vec3 o=FAR;
 // the rails
 o=U(o,max(length(vec2(q.y-16.15,q.z-.4))-1.4,46.-q.x),CHROME);o=U(o,max(length(vec2(q.y-37.5,q.z-.4))-1.9,46.-q.x),CHROME);
 float n=clamp(floor((q.x-84.)/28.+.5),0.,3.),x=84.+n*28.;o=U(o,max(length(vec2(q.y-16.15,q.z-.4))-1.55,abs(q.x-x)-1.7),BLACK);
 // two pipes from the engine: one goes into the grille, one ends free, cut at a slant
 float u=sat((q.x-46.)/112.);vec3 a=vec3(q.x,q.y-42.6-.0*u,q.z-.6);o=U(o,max(length(a.yz)-2.05,max(40.-q.x,q.x-166.)),HEAT,.08+.92*u);
 float e=max(length(vec2(q.y-47.2,q.z-.2))-1.9,max(36.-q.x,q.x-136.+(q.y-47.)*1.1));e=smax(e,-max(length(vec2(q.y-47.2,q.z-.2))-1.2,128.-q.x),.1);o=U(o,e,HEAT,.2+.8*sat((q.x-40.)/94.));
 for(int i=0;i<2;i++){float t=78.+float(i)*36.;o=U(o,max(rect(vec2(q.y-44.9,q.z-.2),vec2(5.1,3.),2.4),abs(q.x-t)-1.3)*.9,CHROME);}
 // the tail fins, up and down, their tips lit
 for(int i=0;i<2;i++){vec2 f=i==0?q.xy:vec2(q.x,52.6-q.y);float d=five(f,vec2(44.,10.),vec2(23.,4.6),vec2(3.,.6),vec2(1.2,1.6),vec2(12.,15.));float w=smax(fin(d,q.z+.5,2.6),-(length(vec2((f.y-2.4)-(f.x-4.)*.30,q.z-2.3))-.45),.3);o=U(o,w,f.x+f.y*.5<8.4?LAMP:PAINT,0.);}
 // the pod
 if(q.x<80.){float d=l-21.2;d=smin(d,five(q.xy,vec2(24.,6.),vec2(50.,11.8),vec2(70.,13.9),vec2(70.,17.2),vec2(40.,19.)),2.5);d=smin(d,five(q.xy,vec2(24.,47.),vec2(48.,45.6),vec2(72.,40.4),vec2(72.,35.8),vec2(40.,34.)),2.5);
  float b=smax(thick(d,q.z,5.2,3.8),-(slot+.2),.8);b=smax(b,-(l-17.),.6);b=groove(b,d+2.9,q.z-4.1,.36,.9);b=groove(b,q.x-51.,q.z-3.4,.32,1.2);o=U(o,b,PAINT);
  o=U(o,length(vec2(l-17.3,q.z-4.2))-1.55,CHROME);o=turbine(o,c-vec3(0,0,1.6),16.4,13.,4.7,.62);
  for(int i=0;i<3;i++){float t=float(i);o=U(o,box(q-vec3(55.6+t*4.,40.2-t*.75,3.1),vec3(1.1,1.7,1.),.5),LAMP,0.);}
  o=screw(o,q,vec3(48.4,14.6,3.6),1.05,.6);}
 // the grille in the middle, a lamp at each end
 vec2 g=p.xy-vec2(198.,43.4);float r=rect(g,vec2(34.5,7.3),4.6);if(r<14.){o=U(o,smax(thick(r,p.z-.8,3.,1.6),-(r+2.3),.4),CHROME);o=U(o,max(r+1.2,abs(p.z)-1.2),BLACK);
  float k=clamp(floor(g.x/4.4+.5),-5.,5.);o=U(o,max(length(vec2(g.x-k*4.4,(p.z-1.4)*.8))-1.15,r+1.6),CHROME);o=lamp(o,q,vec3(169.6,43.4,2.8),vec3(0,0,1),3.5,2.6,0.);}
 return o;}
