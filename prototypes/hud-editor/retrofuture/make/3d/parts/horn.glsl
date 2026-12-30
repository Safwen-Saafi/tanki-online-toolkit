// 16 18
// the left antenna of a sign over the map, a lit ball at its end; its foot is in the picture's lower right corner (the game's picture has no room for the upper 3)
vec3 map(vec3 p){vec3 w=vec3(.681,.732,0.),c=p-vec3(9.9,11.9,.5);float t=dot(c,w);vec3 o=vec3(bar(p,vec3(13.6,16.,0.),vec3(5.6,7.6,1.),1.8,1.4),CHROME,0.);o=U(o,egg(p-vec3(13.2,16.,0.),vec3(2.9,2.3,2.4)),CHROME);
 o=U(o,length(vec2(length(c-t*w)-1.8,t))-.6,CHROME);return U(o,ball(p-vec3(4.8,7.2,1.2),2.9),LAMP,0.);}
