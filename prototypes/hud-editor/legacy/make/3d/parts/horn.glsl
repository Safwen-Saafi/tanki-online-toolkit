// 16 18
// the corner of a sign over the map: moss with a cut corner and a rivet; its foot is in the picture's lower right corner (the game's picture has no room for the upper 3)
vec3 map(vec3 p){vec2 a=p.xy;float d=max(five(a,vec2(4.4,17.4),vec2(4.4,10.4),vec2(8.2,6.6),vec2(15.8,6.6),vec2(15.8,17.4)),-rect(a-vec2(17.4,19.4),vec2(8.4,7.4),1.));vec3 o=U(FAR,plate(d,p.z,2.2,.6),STEEL);return U(o,plate(d+.9,p.z-.8,2.4,.8),PAINT);}
