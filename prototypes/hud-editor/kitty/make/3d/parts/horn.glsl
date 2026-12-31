// 16 18
// the corner of a sign over the map: a cat's ear; its foot is in the picture's lower right corner (the game's picture has no room for the upper 3)
vec3 map(vec3 p){vec2 a=p.xy;float cut_=-rect(a-vec2(17.4,19.4),vec2(8.4,7.4),1.);float d=max(tri(a,vec2(5.2,17.),vec2(15.,8.4),vec2(5.4,5.6))-1.3,cut_);vec3 o=U(FAR,puff(d,p.z,2.6,2.2),FUR,0.);return U(o,puff(max(tri(a,vec2(7.,12.6),vec2(11.4,8.8),vec2(6.8,7.2))-.3,cut_),p.z-1.9,1.4,1.2),PAD,.1);}
