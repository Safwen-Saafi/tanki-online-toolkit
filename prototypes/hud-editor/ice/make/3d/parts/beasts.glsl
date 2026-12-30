// 396 52
// the frame of the two bars: frosted steel with ice on it, and a horned beast of white ice at each end; the bars show through it, 302 by 17 from (47,18)
// the head's outline, seen from the side: the upper half and the jaw
const vec2 UP[11]=vec2[11](vec2(39.2,5.7),vec2(53.,8.4),vec2(53.,30.),vec2(36.5,30.8),vec2(23.5,29.6),vec2(19.6,32.4),vec2(11.2,31.6),vec2(8.4,26.4),vec2(12.6,20.),vec2(22.4,15.4),vec2(31.,9.6));
const vec2 LOW[8]=vec2[8](vec2(34.5,33.2),vec2(43.,28.),vec2(53.,28.),vec2(53.,44.2),vec2(33.,43.8),vec2(18.4,42.6),vec2(14.8,38.4),vec2(25.,37.4));
float upper(vec2 p){OUTLINE(11,UP)}
float lower(vec2 p){OUTLINE(8,LOW)}
vec2 beast(vec3 p){
 vec3 q=vec3(p.xy,abs(p.z));
 float d=stone(upper(p.xy),p.z,2.2,1.25,mix(5.6,9.6,smoothstep(12.,36.,p.x)));
 d=smin(d,box((q-vec3(33.,13.8,6.6))*mat3(.86,-.51,0,.51,.86,0,0,0,1),vec3(8.2,1.7,3.2),1.1),1.1);   // angry brow
 d=smin(d,box((q-vec3(20.5,24.4,4.6))*mat3(.93,.36,0,-.36,.93,0,0,0,1),vec3(6.6,1.1,2.),.7),1.);        // fold of the snarl
 d=smin(d,box((q-vec3(43.,24.5,6.8))*mat3(.94,-.34,0,.34,.94,0,0,0,1),vec3(6.8,5.4,3.4),2.2),1.4);     // cheek
 d=smax(d,-egg((q-vec3(31.,19.7,10.4))*mat3(.88,-.47,0,.47,.88,0,0,0,1),vec3(6.4,2.7,4.)),.4);         // eye socket
 d=smax(d,-egg((q-vec3(13.2,25.2,5.4))*mat3(.94,-.34,0,.34,.94,0,0,0,1),vec3(2.1,.9,2.4)),.3);          // nostril
 float jaw=stone(lower(p.xy),p.z,1.8,1.2,7.);bool low=jaw<d;d=min(d,jaw);
 d-=cut(p+vec3(3,1,0),9.,2.3);
 vec2 r=vec2(d,low?ICE:PALE);
 // plates of ice at the neck lie over the steel
 float pl=1e3;for(int i=0;i<3;i++){float t=float(i);pl=min(pl,crystal(p,vec3(44.,8.+t*3.4,6.-t*1.2),vec3(62.-t*2.6,5.4+t*4.6,5.8-t*.6),3.3-.3*t,t+3.));}pl=min(pl,crystal(p,vec3(43.,41.5,6.),vec3(63.,44.6,5.),3.4,8.));pl=min(pl,crystal(p,vec3(44.,37.5,6.),vec3(58.5,38.6,5.6),2.6,9.));
 r=U(r,vec2(pl,ICE));
 // the mouth: teeth, a light far in
 float te=horn(q,vec3(14.8,30.,2.8),vec3(13.8,33.4,3.6),vec3(15.4,37.4,3.),1.7,0.,0.);te=min(te,horn(q,vec3(20.,39.6,2.2),vec3(18.8,35.8,3.6),vec3(20.4,32.,3.4),1.7,0.,0.));
 for(int i=0;i<4;i++){float t=float(i);te=min(te,horn(q,vec3(23.6+t*3.2,28.6+.3*t,3.4+.5*t),vec3(23.3+t*3.2,30.8,4.4+.5*t),vec3(24.4+t*3.2,33.4-.3*t,4.+.5*t),1.15,0.,0.));if(i<3)te=min(te,horn(q,vec3(24.6+t*3.2,38.8-.9*t,2.4+.4*t),vec3(24.3+t*3.2,37.-.9*t,3.6+.4*t),vec3(25.2+t*3.2,34.8-.6*t,3.6+.4*t),1.1,0.,0.));}
 r=U(r,vec2(te,HORN));r=U(r,vec2(egg(q-vec3(28.5,34.2,0),vec3(8.5,2.3,3.)),GLOW));
 r=U(r,vec2(egg((q-vec3(31.,19.7,7.9))*mat3(.88,-.47,0,.47,.88,0,0,0,1),vec3(4.9,1.6,1.7)),GLOW));
 // the horns: the big one on its nose, two on its head, a thorn at its chin
 float ho=horn(p,vec3(18.6,20.4,1.6),vec3(9.6,15.4,3.6),vec3(3.,1.,1.),4.5,9.,.11);ho=min(ho,horn(p,vec3(32.,10.5,3.),vec3(29.,5.,4.),vec3(32.6,.8,2.),2.8,5.,.09));ho=min(ho,horn(p,vec3(42.,9.,2.),vec3(41.,3.6,3.),vec3(47.,.8,1.),2.6,5.,.09));ho=min(ho,horn(q,vec3(24.,41.6,1.6),vec3(23.,45.5,2.4),vec3(27.,48.6,1.6),1.9,0.,0.));
 r=U(r,vec2(ho-cut(p,4.,.25),HORN));return r;}
// The two lines over and under the bars (the owner, 2026-12-30: too thick, they lay on the signs of his supplies): as thick as the heads beside
// them, then thinner. The signs end 4 over the health bar, at 14, so in the middle nothing of the upper line stands higher.
float slim(float x){return smoothstep(52.,94.,198.-abs(x-198.));}
float rail(vec3 p,float inner,float up){float o=inner-up*mix(7.8,2.4,slim(p.x)),y=(o+inner)*.5,h=abs(inner-o)*.5;float d=thick(rect(vec2(p.x-198.,p.y-y),vec2(153.,h),min(h,1.)),p.z,3.2,min(h,1.3)*.9);d=max(d,-max(abs(abs(p.x-198.)-mix(38.,114.,step(76.,abs(p.x-198.))))-.35,2.2-p.z));return max(d,-(max(abs(p.y-y)-.14*h,2.7-p.z)));}
vec2 map(vec3 p){
 vec3 q=vec3(198.-abs(p.x-198.),p.yz);float side=p.x<198.?0.:1.,sl=slim(p.x),top=17.1-mix(7.8,2.4,sl),low=35.9+mix(7.8,2.5,sl);
 float st=min(rail(p,17.1,1.),rail(p,35.9,-1.));vec2 r=vec2(st,STEEL);
 r=U(r,vec2(max(box(p-vec3(198,26.5,-1.),vec3(151.8,.8,1.2),.3),0.),STEEL));
 // frost that grew over the edges of the steel
 float gr=1e3;for(int i=0;i<4;i++){float y=i==0?top+mix(.3,.35,sl):(i==1?16.6:(i==2?36.4:low-mix(.5,.35,sl))),n=n3(vec3(p.x*.085,float(i)*5.,3.));gr=min(gr,thick(max(abs(p.y-y)-.25-mix(1.7,.62,sl)*smoothstep(.49,.78,n),abs(p.x-198.)-150.),p.z-.4,3.2,mix(1.4,.6,sl)));}gr-=cut(p,3.2,mix(.8,.3,sl));r=U(r,vec2(gr,PALE));
 // broken ice frozen onto the steel: big lumps and shards beside the heads, small flat ones in the middle
 float ro=1e3,cr=1e3;
 for(int i=0;i<6;i++){float t=float(i);vec4 k=i==0?vec4(68,13.,8.,3.9):(i==1?vec4(82,14.6,6.5,2.5):(i==2?vec4(141,15.9,7.5,1.25):(i==3?vec4(156,15.8,4.5,1.15):(i==4?vec4(78,38.9,9.,2.9):vec4(128,37.4,6.,1.4)))));vec3 e=q-vec3(k.x+side*(t*1.7-3.),k.y,2.6);ro=min(ro,egg(e*mat3(1,.03,0,-.03,1,0,0,0,1),vec3(k.z,k.w,mix(2.4,3.8,smoothstep(1.2,3.6,k.w)))));}
 ro=min(ro,egg(q-vec3(198,37.5,2.6),vec3(11,1.7,2.8)));ro-=cut(p+vec3(0,0,3),4.6,mix(1.7,.5,sl));r=U(r,vec2(ro,PALE));
 for(int i=0;i<3;i++){vec3 a=i==0?vec3(70,12.4,1):(i==1?vec3(77,13.6,2):vec3(88,15.6,2)),c=i==0?vec3(65.5,4.6,3):(i==1?vec3(82.5,8.6,4):vec3(97,14.4,3.4));a.x+=side*2.;c.x+=side*(3.-float(i));cr=min(cr,crystal(q,a,c,i==0?3.:(i==1?2.2:1.2),float(i)+11.+side*7.));}
 r=U(r,vec2(cr,ICE));
 // icicles: small ones into the slot, long ones under it
 float j=clamp(floor((q.x-60.)/6.2+.5),0.,40.),xi=60.+j*6.2+2.4*(h1(vec3(j,1,side))-.5);if(q.x>55.)r=U(r,vec2(icicle(q,vec3(xi,16.8,1.4),1.35,1.4+3.4*pow(h1(vec3(j,2,side)),1.3),j),CLEAR));
 j=clamp(floor((q.x-66.)/5.7+.5),0.,40.);xi=66.+j*5.7+2.4*(h1(vec3(j,5,side))-.5);float un=slim(xi);if(q.x>62.)r=U(r,vec2(icicle(q,vec3(xi,35.4+mix(7.8,2.7,un),.4),mix(1.75,1.35,un),mix(1.,.68,un)*(2.+6.2*pow(h1(vec3(j,6,side)),1.4)),j+50.),CLEAR));
 if(q.x<72.){vec2 h=beast(q);float slot=rect(vec2(p.x-198.,p.y-26.5),vec2(151.2,8.7),.5);h.x=smax(h.x,-slot,.5);r=U(r,h);}
 // a little snow on top of the steel
 float s=deep(p,1.7,23.)*mix(1.,.16,sl);if(p.y>30.)s*=.5;r=U(r,vec2(smax(max(min(rail(p+vec3(0,s,.3),17.1,1.),rail(p+vec3(0,s,.3),35.9,-1.)),58.-q.x),-(min(min(st,gr),ro)-.1),mix(.4,.15,sl)),SNOW));
 return r;}
