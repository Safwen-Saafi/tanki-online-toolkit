// 16 18
// the corner of a sign over the map: a small brass corner with a rivet; its foot is in the picture's lower right corner (the game's picture has no room for the upper 3)
vec3 map(vec3 p){vec2 a=p.xy;float d=max(rect(a-vec2(14.4,16.),vec2(9.8,8.8),4.),-rect(a-vec2(17.4,19.4),vec2(8.4,7.4),2.));d=max(d,(a.x-a.y-1.)*.0+max(a.x-15.8,a.y-17.4));vec3 o=vec3(dome(d,p.z,2.4,1.1),GOLD,0.);o=U(o,dome(length(a-vec2(7.8,10.2))-3.4,p.z-.8,2.2,1.),CAST);return rivet(o,p,vec3(7.8,10.2,3.1),1.3,GOLD);}
