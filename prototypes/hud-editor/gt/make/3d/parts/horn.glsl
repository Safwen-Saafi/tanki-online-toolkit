// 16 18
// the corner of a sign over the map: a painted corner with an alloy edge; its foot is in the picture's lower right corner (the game's picture has no room for the upper 3)
vec3 map(vec3 p){vec2 a=p.xy;float d=max(five(a,vec2(4.6,17.4),vec2(4.6,10.6),vec2(8.4,6.8),vec2(15.8,6.8),vec2(15.8,17.4)),-rect(a-vec2(17.4,19.4),vec2(8.4,7.4),1.));vec3 o=U(FAR,plate(d,p.z,2.2,.6),STEEL);return U(o,plate(d+1.,p.z-.8,2.2,.8),PAINT);}
