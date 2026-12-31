// 88 88
// you look into the muzzle of a gun: a heavy steel ring with bolts, the grooves turn away into the dark. Full, a shell burns deep inside and lights the grooves
vec3 spill(vec3 p,vec3 n){vec2 c=p.xy-44.;float l=length(c);if(l>27.)return vec3(0);vec3 d=vec3(44.,44.,-11.)-p;return vec3(1.,.42,.08)*2.6*sat(dot(n,normalize(d))*.8+.42)*exp(-length(d)/13.);}
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy),a=atan(c.x,-c.y);vec3 o=surround(FAR,c);if(l>33.)return o;
 float z=c.z;o=U(o,smax(plate(l-31.8,z,4.6,2.2),22.6-l,1.2),STEEL,.1);{float s=6.28318/8.,b=(fract(a/s)-.5)*s;vec3 q=vec3(sin(b)*l,cos(b)*l,z);o=bolt(o,q,vec3(0.,27.2,4.2),1.9);}
 // the bore gets narrower as it goes in, twelve grooves turn with it
 {float r=23.+.62*min(z-2.,0.),s=6.28318/12.,k=abs(fract((a+z*.045+l*.028)/s+.5)-.5)*s*l;float w=max(r-l,z-3.4);w=smin(w,max(max(r-l-2.2,k-l*.115),z-2.2),.5);o=U(o,max(w*.8,-24.-z),CAST);}
 o=U(o,length(vec2(l-22.4,z-3.))-1.,STEEL);
 // the shell in the deep
 {vec3 q=c+vec3(0,0,15.);o=U(o,egg(q,vec3(9.,9.,7.)),PLASMA,awake>.5?.02+.9*sat(l/9.6-.25):1.);o=U(o,length(vec2(l-9.8,z+13.))-1.1,GOLD);}
 return o;}
