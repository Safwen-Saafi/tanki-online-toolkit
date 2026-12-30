// 225 16
// the bar lies in a tube of ice that ends in a tusk
float ground(vec3 p){float d=smax(rect(p.xy-vec2(105,8),vec2(104,5.6),2.),-rect(p.xy-vec2(105,8),vec2(100.7,2.9),.5),.4);return thick(d,p.z,1.9,1.1)-broken(p*vec3(.6,1,1),3.6,.6,.3);}
vec2 map(vec3 p){float g=ground(p);vec2 o=vec2(g,ICE);o=U(o,hollow(max(p.z+1.2,rect(p.xy-vec2(105,8),vec2(102,4.),1.))));
 o=U(o,vec2(horn(p,vec3(206,8.2,.6),vec3(214,9.,1.),vec3(223.6,1.6,.5),4.2,8.,.24),HORN));
 float s=deep(p,1.5,5.);if(p.y>7.)s=0.;o=U(o,vec2(smax(ground(p+vec3(0,s,.3)),-(g-.08),.35),SNOW));return o;}
