// 88 88
// round the overdrive: two rings of frosted steel, between them the groove for the game's own ring, points of ice, snow
vec2 map(vec3 p){
 vec3 c=p-vec3(44,44,0);float r=length(c.xy),a=atan(c.x,-c.y);
 // two rings of steel, between them the groove for the game's own ring
 float ring=thick(abs(r-40.9)-1.8,c.z+.6,2.8,1.4);ring=max(ring,-(max(abs(r-40.9)-.35,1.8-c.z)));ring=max(ring,-max(abs(sin(a*6.))*r/6.-.24,1.4-c.z));float in2=thick(abs(r-33.3)-.55,c.z+2.6,1.7,.5);vec2 o=vec2(min(ring,in2),STEEL);
 o=U(o,hollow(max(c.z+5.,r-40.)));
 // frost that grew on them
 float n=n3(vec3(c.xy*.13,3.)),gr=thick(abs(r-42.2)-.25-1.2*smoothstep(.44,.74,n),c.z,2.6,1.3);gr=min(gr,thick(abs(r-33.)-.2-.55*smoothstep(.40,.7,n3(vec3(c.xy*.15,9.))),c.z+2.,1.7,.8));gr-=cut(p,3.2,.8);o=U(o,vec2(gr,PALE));
 // the points of ice: four long ones in the corners, two shorter ones between them, small ones at every foot
 float k=floor(a/1.5708),m=(k+.5)*1.5708;vec2 e=c.xy*rot(-m);vec3 g=vec3(e.x,-e.y,c.z);float lo=mod(k+4.,4.),up2=lo<.5||lo>2.5?1.:0.;
 float cr=crystal(g,vec3(0,38.5,-1.),vec3(0,mix(54.5,57.5,up2),1.8),4.6,lo+1.);
 for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec2 v=vec2(sin(s*.37),cos(s*.37)),u=vec2(sin(s*.16),cos(s*.16)),t=vec2(sin(s*.25),cos(s*.25));cr=min(cr,crystal(g,vec3(v*39.,-1.),vec3(v*(47.4+.8*sin(lo*3.+s)),.6),2.9,lo*3.+s));cr=min(cr,crystal(g,vec3(u*39.,1.),vec3(t*(46.6+1.5*sin(lo*5.+s*2.)),3.),2.3,lo*3.+s+20.));}
 o=U(o,vec2(smax(cr,39.9-r,.6),ICE));
 // snow on the ring
 float s=deep(p,1.3,5.)*smoothstep(.2,.7,-c.y/r);float up=thick(abs(length(c.xy+vec2(0,s))-40.9)-1.8,c.z+.6,3.,1.5);o=U(o,vec2(smax(up,-(min(ring,gr)-.06),.4),SNOW));
 return o;}
