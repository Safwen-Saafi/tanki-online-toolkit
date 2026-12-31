// 396 52
// the frame of the two bars: a black head fills each end, plates over its neck, dark green armour with a red lamp under the bars, steel in the middle. The bars show through it, 302 by 17 from (47,18)
// The head of Tsunami XT, sculpted in full: cast black plates over a dark skull, an open steel jaw with steel teeth, a red eye deep in its socket.
// Its own room: the nose at x -23, y down, z to the side; both sides are the same. `C` its middle in the picture, `K` its size
const vec3 C=vec3(25.4,22.6,2.);const float K=1.06;
vec3 turned(vec3 w){w.yz=rot(-.30)*w.yz;w.xz=rot(-.36)*w.xz;w.xy=rot(-.25)*w.xy;return w;}
const vec3 EYE=vec3(.9,.5,6.5),HINGE=vec3(13.,6.4,0.);
float loft(vec3 h,float yt,float yb,float hz,float c){vec2 q=abs(vec2(h.y-(yt+yb)*.5,h.z))-vec2((yb-yt)*.5,hz);return smax(smax(q.x,q.y,2.6),(q.x+q.y+c)*.7071,2.6);}
float skull(vec3 h){float x=h.x,yt=mix(mix(-1.4,-6.4,smoothstep(-24.,-7.,x)),-10.4,smoothstep(-7.,8.,x)),yb=mix(6.4,8.6,smoothstep(-22.,4.,x)),hz=mix(mix(4.6,6.8,smoothstep(-24.,-9.,x)),9.6,smoothstep(-9.,5.,x));
 return smax(smax(loft(h,yt,yb,hz,4.2),-(x+22.6),4.),x-30.,2.);}
vec3 jawed(vec3 h){vec3 j=h-HINGE;j.xy=rot(-.27)*j.xy;return j;}
vec3 head(vec3 o,vec3 w){vec3 p=(w-C)/K;float far=length(p.xy-vec2(2.,4.))-38.;if(far>6.)return U(o,far*K,GUARD);
 vec3 h=turned(p);h.z=abs(h.z);vec3 r=FAR;float d=skull(h);
 float a=h.x+7.2-.16*h.y-.42*abs(h.y-2.6),b=h.x-12.6+.62*h.y,b2=b-6.6,b3=b2-6.2,low=h.y-7.4+.42*max(h.x-1.,0.),lo2=h.y-4.6+.34*max(h.x-9.,0.);
 // the dark skull under the plates
 r=U(r,smax(d+.9,h.y-6.4,1.),IRON,.85);
 // the snout, with its nostril
 float g=smax(smax(d-.9,a+.45,1.3),h.y-6.5,1.6);float no=length(vec2(dot(h.xy-vec2(-15.6,2.),vec2(.95,-.30))*.46,dot(h.xy-vec2(-15.6,2.),vec2(.30,.95))))-1.05;g=smax(g,-max(no,-d-1.4),.5);r=U(r,g,CAST);
 // the cheek round the eye's socket
 float so=five(h.xy,vec2(-4.6,3.1),vec2(-1.6,-2.6),vec2(12.5,-5.6),vec2(10.5,-.4),vec2(3.2,3.9))-.35;
 g=smax(smax(smax(d-.8,smax(.45-a,b+.45,.8),1.3),low,1.4),-h.y-6.2,1.);g=smax(g,-max(so,-d-3.4),.9);r=U(r,g,CAST);r=U(r,smax(smax(d+2.6,so-1.4,.4),low+1.,.4),CAST);
 // plates of the neck, each a little under the one before
 g=smax(smax(smax(d-.4,smax(.45-b,b2+.4,.6),1.2),lo2,1.2),-h.y-8.6,1.);r=U(r,g,CAST);g=smax(smax(d-.1,smax(.4-b2,b3+.4,.6),1.2),lo2+.4,1.2);r=U(r,g,CAST);
 // the steel strip on the nose, with its hole
 float top=max(h.y+1.,max(abs(h.z)-2.9-.05*(h.x+14.),max(-h.x-15.5,h.x+3.5)));g=smax(d-1.7+.13*max(h.x+12.5,0.),top,.7);g=smax(g,-(length(h.xz-vec2(-5.2,0.))-1.1),.4);r=U(r,g,IRON,.05);
 // the brow: one big plate that sweeps back over the eye
 float br=smax(dot(h.xy-vec2(-7.6,-7.2),vec2(-.34,-.94)),-h.y-11.9+.045*max(h.x-6.,0.),3.);br=smax(br,dot(vec2(h.y,h.z)-vec2(-9.8,9.2),vec2(-.70,.714)),1.5);br=smax(br,h.z-13.1+.13*max(h.x-8.,0.)+.10*max(-h.x,0.),1.1);br=smax(br,h.y+5.7+.27*max(h.x-8.,0.)-.09*max(-h.x,0.),.8);br=smax(br,-(h.x+8.-.46*h.z),1.);br=smax(br,dot(vec2(h.x-31.5,h.y+11.),vec2(.86,.51)),1.);br=smax(br,h.x-35.5+.62*h.z,1.2);float ho=length(vec2((h.x-18.)*.42,h.z-8.4))-.95;br=smax(br,-ho,.4);br=groove(br,h.x-9.4-.5*(h.z-10.),-h.y-11.6,.30,.01);r=U(r,br,CAST);
 // the lower jaw
 vec3 j=jawed(h);float x=j.x,jt=mix(3.6,.6,smoothstep(-34.,2.,x)),jb=mix(8.6,13.4,smoothstep(-34.,-8.,x))-6.*smoothstep(-6.,6.,x);float jd=smax(smax(loft(j,jt,jb,mix(4.4,9.2,smoothstep(-36.,-4.,x)),3.4),-(x+33.),2.6),x-5.,2.);
 float cut_=x+15.+.7*(j.y-5.);jd=smax(jd,-(abs(cut_)-.34),.35);jd=groove(jd,j.y-6.6+.10*(x+14.),7.6-j.z+0.,.30,x<-17.?.5:.01);r=U(r,jd,IRON,.05);
 r=U(r,smax(jd-.8,smax(x+26.8-.6*(j.y-6.),5.2-j.y,.5),.9),CAST);
 { // the throat: dark, with a faint red glow deep in it (`spill`)
  float th=smax(smax(5.6-h.y,j.y-5.,1.),-(h.x+10.5-.13*(h.y-10.5)*(h.y-10.5)),1.5);r=U(r,smax(smax(th,h.x-12.,1.),h.z-3.4,1.),IRON,1.);}
 // the hinge
 vec3 k=h-vec3(HINGE.xy+vec2(0.,-.2),8.6);r=U(r,smax(length(k.xy)-3.6,abs(k.z)-1.4,.7),IRON,.4);r=screw(r,k,vec3(0.,0.,1.2),1.7,.6);
 // teeth
 float te=1e3;for(int i=0;i<5;i++){float f=float(i),tx=-19.4+f*3.8,l=i==0?5.6:3.5-.28*f,z=3.5+.62*f;te=min(te,bar(h,vec3(tx-.2,4.5,z),vec3(tx+.9,6.+l,z-.2),i==0?1.35:1.1,.12));if(i<4){float ux=-30.+f*4.3;te=min(te,bar(j,vec3(ux,4.7-.35*f,2.7+.86*f),vec3(ux+.6,(i==0?-1.2:.9)-.42*f,2.9+.90*f),i==0?1.3:1.0,.12));}}
 r=U(r,te*.9,CREAM);
 // the eye
 r=U(r,egg(h-EYE,vec3(3.1,2.7,2.4)),LAMP,1.);
 return U(o,vec3(r.x*K*.86,r.yz).x,r.y,r.z);}
vec3 spill(vec3 p,vec3 n){p.x=198.-abs(p.x-198.);n.x*=sign(198.-p.x+1e-3);vec3 w=(p-C)/K;if(length(w)>40.)return vec3(0);vec3 h=turned(w);float s=h.z<0.?-1.:1.;vec3 e=vec3(EYE.xy,s*(EYE.z+1.2))-h,m=vec3(clamp(h.x,-2.,5.),9.6,s*4.4)-h;return vec3(1.,.07,.025)*(5.2/(1.5+dot(e,e))*2.+1.5/(1.+.42*dot(m,m)));}
vec3 map(vec3 p){
 vec3 q=vec3(198.-abs(p.x-198.),p.yz);float slot=rect(vec2(p.x-198.,p.y-26.5),vec2(151.2,9.),1.6);vec3 o=FAR;
 // the rails
 o=U(o,max(plate(abs(q.y-15.9)-1.5,q.z,2.,.6),44.-q.x),STEEL,.35);o=U(o,max(plate(abs(q.y-37.4)-1.7,q.z,2.2,.6),40.-q.x),STEEL,.35);
 // armour under the bars, in three pieces
 float a=five(q.xy,vec2(41.,38.6),vec2(112.,38.6),vec2(104.,46.),vec2(92.,49.8),vec2(45.,50.4));float g=smax(plate(a,q.z-.4,3.4,1.6),-(slot+.2),.4);g=groove(g,q.x-62.+(q.y-44.)*.6,q.z-3.6,.34,1.);o=U(o,g,PAINT);
 float b=quad(q.xy,vec2(108.,38.6),vec2(172.,38.6),vec2(168.,45.),vec2(101.,46.4));float n=clamp(floor((q.x-134.)/6.+.5),-3.,3.),s=rect(vec2(q.x-134.-n*6.+(q.y-42.)*.5,q.y-42.2),vec2(1.5,1.5),.3);g=smax(plate(b,q.z,2.4,1.),-max(s,1.-q.z),.3);o=U(o,g,PAINT,1.);
 o=slit(o,q,vec3(79.,44.4,3.2),vec2(8.,1.7));o=screw(o,q,vec3(55.,45.4,3.8),1.,.7);o=screw(o,q,vec3(97.,44.,3.8),1.,.2);
 // the plate in the middle
 vec2 m=vec2(abs(p.x-198.),p.y);float y=six(m,vec2(-9.,37.4),vec2(35.,37.4),vec2(38.,40.),vec2(27.,43.6),vec2(13.,51.6),vec2(-9.,51.6));float w=plate(y,p.z-.8,3.6,1.5);w=groove(w,m.x-17.-(p.y-44.)*-.8,p.z-4.4,.32,.9);o=U(o,w,STEEL,.1);
 float hx=six(m,vec2(-9.,40.),vec2(9.,40.),vec2(11.,42.),vec2(6.,49.4),vec2(3.,50.),vec2(-9.,50.));o=U(o,dome(hx,p.z-2.8,3.2,1.2),CAST);o=U(o,plate(quad(m,vec2(-9.,42.6),vec2(5.6,42.6),vec2(3.2,46.6),vec2(-9.,46.6)),p.z-4.4,2.2,.5),LAMP,1.);o=screw(o,vec3(m,p.z),vec3(28.,40.4,4.),1.,.5);
 // the neck: a dark steel collar the bars come out of, hoses into it, black plates along the top. The head alone fills the bar's end
 if(q.x<112.){float c=five(q.xy,vec2(39.,12.),vec2(47.4,14.),vec2(47.4,39.5),vec2(44.,46.),vec2(36.,44.));g=smax(plate(c,q.z+1.4,3.,1.2),-(slot+.2),.4);g=groove(g,q.x-44.2,q.z-1.4,.30,1.);o=U(o,g,IRON,.45);
  for(int i=0;i<3;i++){float f=float(i);vec3 A=vec3(27.,25.+f*6.4,-5.),B=vec3(42.6,22.+f*7.6,-2.2);vec2 t=rod(q,A,B,3.3,3.3,.4);t.x+=.42*cos(t.y*46.);o=U(o,t.x*.7,IRON,.55);}
  for(int i=3;i>=0;i--){float f=float(i),x=43.+f*11.2,hh=9.2-f*1.65;float s=five(q.xy,vec2(x-1.,15.4),vec2(x+4.6,15.2-hh),vec2(x+11.4,15.8-hh),vec2(x+16.4,14.6),vec2(x+16.,15.4));o=U(o,pad(s,q.z-.4+.10*(q.x-x),3.4,2.4)*.9,CAST,mod(f,2.));}
  vec3 e=head(FAR,q);e.x=smax(e.x,-(slot+.2),.4);o=U(o,e);}
 return o;}
