// 110 60
vec2 map(vec3 p){
 float d=box(p-vec3(55,12,0),vec3(50,5,4),1.5);vec2 r=vec2(d,STEEL);
 float up=box(p-vec3(55,8.6+1.2*n3(vec3(p.x*.12,0,0)),0),vec3(49,5.6,4.6),2.5);r=U(r,vec2(max(up-1.2*n3(p*.25),p.y-9.-1.6*n3(vec3(p.x*.2,3,1))),SNOW));
 for(int i=0;i<9;i++){float k=float(i);r=U(r,vec2(icicle(p,vec3(10.+k*5.4+2.*h1(vec3(k,1,1)),16,1.+h1(vec3(k,2,2))*2.),1.4+1.5*h1(vec3(k,3,3)),8.+26.*h1(vec3(k,4,9)),k),CLEAR));}
 r=U(r,vec2(crystal(p,vec3(76,46,0),vec3(70,20,6),4.6,1.),ICE));r=U(r,vec2(crystal(p,vec3(80,48,0),vec3(86,24,4),3.6,2.),ICE));r=U(r,vec2(crystal(p,vec3(78,50,3),vec3(77,33,10),3.,3.),ICE));r=U(r,vec2(crystal(p,vec3(84,50,2),vec3(98,36,6),2.6,4.),ICE));
 return r;}
