// 16 18
// the corner of a sign over the map: a golden plate with a steel edge; its foot is in the picture's lower right corner (the game's picture has no room for the upper 3)
vec3 map(vec3 p){float d=six(p.xy,vec2(15.8,11.),vec2(10.6,16.4),vec2(4.6,16.4),vec2(4.6,11.4),vec2(9.,7.),vec2(13.,7.));vec3 o=vec3(dome(d,p.z,2.6,1.2),CAST,0.);o=U(o,plate(quad(p.xy,vec2(15.6,12.4),vec2(15.6,16.),vec2(10.,18.),vec2(9.,17.)),p.z-.6,2.2,.8),STEEL,.2);return screw(o,p,vec3(8.9,11.,2.6),1.2,.7);}
