// 88 88
// a big satin bow with a heart of crystal on its knot. Charging, it is dark; full, the heart glows
vec3 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float l=length(c.xy);vec3 o=surround(FAR,c,1.);if(l>33.)return o;
 o=U(o,abs(c.z+13.)-.5,PLASMA,1.05*smoothstep(4.,33.,l));
 o=bow(o,c,vec3(0.,-3.,0.),28.,.86,SATIN,0.);float d=heart2((c.xy-vec2(0.,-2.6))/11.6)*11.6;float z=c.z-8.;return U(o,smax(smax(d,(z-5.2),.2),(d+z-5.2+4.6)*.7071,.2),GEM);}
