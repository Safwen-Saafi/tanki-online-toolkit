// 88 88
// crystals: a big one between two small ones, cut in flat faces. Charging, they are dark; full, they glow from inside
float gem(vec3 q,float r,float h){float d=-1e3,m=0.;for(int i=0;i<6;i++){float t=(float(i)+.5)*1.0472;vec2 n=vec2(cos(t),sin(t));float x=dot(q.xz,n);d=max(d,x-r);d=max(d,dot(vec2(x,q.y+h),normalize(vec2(1.,-.62)))-0.);d=max(d,dot(vec2(x-r*.55,q.y-h*.9),normalize(vec2(.9,.62))));}return max(d,abs(q.y)-h*1.6);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy),a=atan(c.x,-c.y);vec3 o=surround(FAR,c);if(l>33.)return o;
 o=U(o,max(abs(c.z+13.)-.5,l-33.),PLASMA,11.);
 for(int i=0;i<3;i++){vec3 q=c-(i==0?vec3(0.,-1.,5.):(i==1?vec3(-14.,10.,0.):vec3(14.4,9.,-2.)));q.xy=rot(i==0?.06:(i==1?.40:-.44))*q.xy;q.xz=rot(.26+float(i)*.9)*q.xz;float r=i==0?12.4:(i==1?7.:7.8),h=i==0?11.4:(i==1?6.6:8.);o=U(o,gem(q,r,h)*.8,GEM);}
 return o;}
