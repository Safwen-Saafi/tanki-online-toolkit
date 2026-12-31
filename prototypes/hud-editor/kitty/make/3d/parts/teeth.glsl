// 128 64
// white paws hang from pink candy and lace, their claws out, a long and a short one in turn; the tile goes on to both sides
vec3 map(vec3 p){vec3 o=vec3(1e3,1.,0.);float j=floor(p.x/16.);
 for(int i=-1;i<=1;i++){float n=j+float(i),e=mod(n,2.)<.5?43.:29.,k=mod(n,4.);vec3 q=vec3(p.x-(n+.5)*16.,p.y,p.z);float w=k==1.||k==2.?3.:0.;
  {float d=max(abs(q.x)-5.-.6*sin(q.y*.2),q.y-e+4.);o=U(o,puff(d,q.z,4.8,4.8),FUR,w);}
  o=mitt(o,q,vec3(0.,e,2.),6.6,0.,w>1.?3.:0.);for(int t=-1;t<=1;t++){float x=float(t)*3.7;o=U(o,bar(q,vec3(x,e+4.4-abs(float(t))*1.2,4.6),vec3(x*.9,e+11.-abs(float(t))*1.4,3.4),1.15,.12),CLAW);}
  {float d=max(abs(q.x)-6.,abs(q.y-e+10.4)-1.5);o=U(o,puff(d,q.z-.8,5.6,1.4),SATIN,0.);}}
 o=lace(o,p,11.4,1.,8.,5.4,0.);o=U(o,puff(p.y-9.8,p.z-3.4,5.,3.6),CANDY,4.);float x=(fract(p.x/16.)-.5)*16.;return heart(o,vec3(abs(x)-8.,p.yz),vec3(0.,5.,8.),2.6,CANDY,3.);}
