// 44 44
// a blocked button: the armour is shut over it, plates of steel that point down, as the spine of Paladin XT
vec3 map(vec3 p){
 vec2 q=p.xy-22.;float hole=rect(q,vec2(13.7),2.6),v=q.y-abs(q.x)*.34+1.6,k=floor(v/5.4),y=v-(k+.5)*5.4;vec3 o=FAR;
 float s=plate(max(abs(y)-2.55,hole),p.z-.9*(y/5.4),1.9,.7)*.9;o=U(o,s,STEEL,.15);o=U(o,max(abs(p.z+1.2)-.4,hole),BLACK);
 if(abs(q.y)<12.5)o=screw(o,vec3(abs(q.x),y,p.z),vec3(10.6,0.,1.9),.75,.6);return o;}
