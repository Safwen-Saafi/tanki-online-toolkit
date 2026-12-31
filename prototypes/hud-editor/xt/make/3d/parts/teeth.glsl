// 128 64
// the tank's track runs along the edge, golden spikes on it, their tips hot; the tile goes on to both sides
vec3 map(vec3 p){vec3 o=track(FAR,vec2(p.x,p.y-6.),p.z-2.,6.6,16.);
 float k=floor(p.x/16.);for(int i=-1;i<=1;i++){float j=k+float(i),x=p.x-(j+.5)*16.,l=mod(j,2.)<.5?46.:32.;vec2 q=vec2(abs(x),p.y);float w=mod(j,2.)<.5?7.4:6.;float d=five(q,vec2(-9.,9.),vec2(w,9.),vec2(w*.82,l*.45),vec2(.5,l),vec2(-1.,l));float b=max(plate(d,p.z-1.,5.,2.),p.z-.6+q.x*.62-5.4);o=U(o,b,p.y>l*.70?LAMP:CAST,1.);
  o=U(o,plate(cut(vec2(x,p.y-12.6),vec2(w+.4,2.4),1.4),p.z-2.,5.4,1.),STEEL,.2);}
 o=U(o,length(vec2(p.y+.4,p.z-3.))-3.6,PAINT);return o;}
