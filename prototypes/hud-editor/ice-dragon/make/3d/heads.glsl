// ---------- a frost dragon's head, looking left, its nose near x = -20; the neck leaves at x = 30 ----------
vec2 dragon(vec3 p,bool neck){
 float far=length(p-vec3(8,0,0));if(far>52.)return vec2(far-42.,HIDE);
 vec3 q=vec3(p.xy,abs(p.z));
 float d=egg(q-vec3(9,-1,0),vec3(13,9.5,8));
 d=smin(d,bar(q,vec3(2,1.5,0),vec3(-15.5,3.2,0),6.6,4.1),5.);                 // snout
 d=smin(d,egg(q-vec3(-16.5,1.2,1.6),vec3(3.6,2.7,2.8)),1.6);                  // nose
 d=smin(d,egg(q-vec3(9.5,5.2,4.6),vec3(7,4.6,3.6)),2.4);                      // cheek
 if(neck)d=smin(d,bar(q,vec3(18,2,0),vec3(34,4.5,0),8.5,8.),6.);
 d=smin(d,bar(q,vec3(-8,-3.4,3.2),vec3(7.5,-8.4,6.4),1.3,2.3),1.3);           // brow
 d=smin(d,bar(q,vec3(-13,-1.2,2.4),vec3(-6.5,-3.2,3.),.7,1.2),1.);
 d=smax(d,-egg(q-vec3(-.2,-3.2,7.6),vec3(4.4,2.3,3.4)),.9);                   // eye socket
 d=smax(d,-ball(q-vec3(-17.6,1.,3.9),1.15),.5);                              // nostril
 float jaw=bar(q,vec3(12,9,0),vec3(-11.5,14.4,0),4.6,2.5);jaw=smin(jaw,egg(q-vec3(-11.5,14.6,0),vec3(3.4,2.4,2.8)),1.5);
 // the mouth: open to the front, closed at the cheek
 float gap=-max(max(q.y-(11.9-.235*(q.x+10.)*-.35),-(q.y-(6.4+.02*q.x))),q.x-6.5);
 d=smax(d,-smax(egg(q-vec3(-9,9.4,0),vec3(16,3.9,9)),q.x-7.,1.),.6);
 d=smin(d,jaw,.9);
 d-=broken(p*vec3(.72,1.,1.),4.6,1.7,.3);d-=.05*n3(p*.9);if(q.x>13.)d-=1.1*smoothstep(13.,19.,q.x)*scales(vec2(q.x/3.2,atan(q.y-2.5,q.z)*1.8));
 vec2 r=vec2(d,HIDE);
 // teeth, a long one near the nose
 float te=1e3;for(int i=0;i<6;i++){float k=float(i),x=-15.+k*3.1,l=i==1?6.:(3.2-.28*k);te=min(te,horn(q,vec3(x,5.9,3.4-.0*k+.14*k),vec3(x-.2,5.9+l*.6,3.9+.14*k),vec3(x+.9,5.9+l,3.4+.14*k),i==1?1.25:.85,0.,0.));if(i<5)te=min(te,horn(q,vec3(x+1.4,13.8-k*.7,2.3+.25*k),vec3(x+1.2,12.2-k*.7,2.9+.25*k),vec3(x+1.7,(i==0?8.6:10.4)-k*.6,2.5+.25*k),i==0?1.1:.75,0.,0.));}
 r=U(r,vec2(te,HORN));
 // horns: two pairs, ringed, swept back; thorns on cheek, chin and neck
 float ho=horn(q,vec3(9,-7.5,4.2),vec3(22,-19,8.5),vec3(39,-13.5,11),3.7,9.,.22);ho=min(ho,horn(q,vec3(14.5,-3,6),vec3(25,-6.5,10.5),vec3(33,-.5,12),2.4,6.,.2));
 ho=min(ho,horn(q,vec3(12,5.5,6),vec3(21,7.5,10),vec3(26,14.5,10),2.,0.,0.));ho=min(ho,horn(q,vec3(8.5,8.5,5),vec3(15,12,8),vec3(17,18.5,7.5),1.7,0.,0.));ho=min(ho,horn(q,vec3(-10,16,1),vec3(-9.5,20,1.6),vec3(-4.5,22.5,1.5),1.5,0.,0.));
 ho=min(ho,horn(p,vec3(-14,-.6,0),vec3(-15.5,-5,0),vec3(-11.5,-8.5,0),1.5,3.,.15));
 r=U(r,vec2(ho,HORN));
 r=U(r,vec2(egg(q-vec3(-.3,-2.9,5.2),vec3(2.9,1.35,1.5)),GLOW));
 r=U(r,vec2(egg(q-vec3(-4.5,9.7,0),vec3(9.5,1.6,2.2)),GLOW));
 return r;}
// ---------- an ice bear's head that roars at you; its middle is (0,0), about 32 all round ----------
vec2 bear(vec3 p){
 float far=length(p-vec3(0,3,0));if(far>50.)return vec2(far-40.,ICE);
 vec3 q=vec3(abs(p.x),p.yz);
 float d=egg(q-vec3(0,-8,-2),vec3(19.5,12.5,12));
 d=smin(d,egg(q-vec3(15.5,2.5,-2.),vec3(9.5,11,8.5)),4.);                     // cheeks
 d=smin(d,bar(q,vec3(0,-8,10),vec3(0,1.,17.),6.2,5.6),3.);                    // bridge of the nose
 d=smin(d,egg(q-vec3(5.2,5.4,14.),vec3(7.2,5.2,7.6)),2.);                     // the two halves of the muzzle
 d=smin(d,bar(q,vec3(3.,-5.4,16.),vec3(17.5,-12.6,9.),3.0,4.2),1.4);          // angry brow
 d=smin(d,bar(q,vec3(6.3,-1.4,16.),vec3(15.5,1.2,10.),1.2,2.),1.);            // the wrinkles of the snarl
 d=smin(d,bar(q,vec3(8.,1.6,17.),vec3(16.,6.6,10.),1.1,1.8),1.);
 float ear=egg(q-vec3(20.5,-17.,-5.),vec3(5.2,6.6,3.6));ear=smax(ear,-egg(q-vec3(20.8,-16.2,-1.2),vec3(2.9,4.2,3.2)),.7);d=smin(d,ear,1.5);
 d=smax(d,-egg(q-vec3(9.8,-3.4,17.),vec3(5.,2.1,5.4)),.7);                    // sockets
 float shut=1.-awake;vec3 w=q+vec3(0,7.4*shut,0);
 d=smax(d,-egg(q-vec3(0,17.5-3.6*shut,13),vec3(11.2,8.4-5.2*shut,15)),1.);     // the open mouth
 float jaw=egg(w-vec3(0,27.,7.),vec3(10.6,4.6,9.5));jaw=smin(jaw,bar(w,vec3(15.5,10,0),vec3(9.8,24.6,6.),5.,3.6),3.);jaw=smax(jaw,-egg(w-vec3(0,20.2,12.),vec3(8.8,5.4,11.)),.8);
 d=smin(d,jaw,1.4);
 d-=broken(p,6.4,2.1,.5);d-=.05*n3(p*.9);
 vec2 r=vec2(d,ICE);
 r=U(r,vec2(egg(q-vec3(0,17,-6),vec3(12.5,11,6)),DARK));
 float no=smin(egg(q-vec3(2.3,.2,22.),vec3(3.4,2.2,2.4)),egg(q-vec3(0,2.2,22.),vec3(2.,2.4,2.2)),1.2);no=smax(no,-ball(q-vec3(2.7,1.2,24.2),1.1),.4);no-=cut(p,2.6,.4);r=U(r,vec2(no,DARK));
 float te=horn(q,vec3(7.8,8.8,17.5),vec3(9.6,14.8,20.),vec3(7.2,21.,18.),2.3,0.,0.);te=min(te,horn(w,vec3(6.9,25.6,14.),vec3(8.8,20.2,16.8),vec3(7.6,15.2,15.6),1.9,0.,0.));
 for(int i=0;i<3;i++){float x=1.1+float(i)*1.9;te=min(te,horn(q,vec3(x,9.6,19.4-.5*float(i)),vec3(x,11.6,20),vec3(x,13.6-.2*float(i),19.2-.5*float(i)),1.05,0.,0.));te=min(te,horn(w,vec3(x,25.4,15.6),vec3(x,23.6,16),vec3(x,22.,15.6),.9,0.,0.));}
 r=U(r,vec2(te,HORN));
 if(awake<.5){r=U(r,vec2(smax(egg(q-vec3(10.,-3.2,11.6),vec3(4.8,2.6,3.2)),-bar(q,vec3(6.2,-1.9,15.),vec3(14.,-2.6,13.2),.5,.4),.3),ICE));return r;}
 r=U(r,vec2(max(egg((q-vec3(10.2,-3.5,12.9)),vec3(3.7,1.6,1.8)),-(q.y+4.3+.36*(q.x-10.2))),GLOW));
 r=U(r,vec2(egg(q-vec3(0,21.,2.5),vec3(7.4,2.8,5.)),GLOW));
 return r;}
// shards that stand round the head like a mane, their feet this far from the middle
vec2 mane(vec3 p,float foot,float far,float many,float seed){float d=1e3;float a=atan(p.x,-p.y),k0=floor((a/6.28318+.5)*many);for(int i=-1;i<=1;i++){float k=mod(k0+float(i),many),an=((k+.5)/many-.5)*6.28318+.22*(h1(vec3(k,seed,1))-.5),l=far*(.72+.42*h1(vec3(k,seed,2)));vec3 w=vec3(sin(an),-cos(an),0);d=min(d,crystal(p,w*foot+vec3(0,0,-9.+3.*h1(vec3(k,seed,3))),w*l+vec3(0,0,-2.+3.*h1(vec3(k,seed,5))),2.4+2.*h1(vec3(k,seed,4)),k+seed*9.));}return vec2(d,ICE);}
