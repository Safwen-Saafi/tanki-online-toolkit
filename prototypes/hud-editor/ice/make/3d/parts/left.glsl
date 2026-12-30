// 44 44
// a hatch of steel that has frozen over: icicles hang into it like fangs, a drift of snow lies in its lower edge
float ground(vec3 p){vec2 q=p.xy-22.;float hole=gem(q,vec2(13.8),4.8),d=smax(gem(q,vec2(18.),6.),-hole,.8);float e=thick(d,p.z,2.8,1.);return max(e,-(thick(abs(max(gem(q,vec2(16.),5.4),-9.))-.28,p.z-2.9,.5,.1)));}
vec2 map(vec3 p){
 float g=ground(p);vec2 o=vec2(g,STEEL);o=U(o,hollow(max(p.z+2.2,gem(p.xy-22.,vec2(15.),6.))));
 vec2 q=abs(p.xy-22.)-vec2(14.6);o=U(o,vec2(length(vec3(q,p.z-2.6))-1.15,STEEL));
 // ice that ran down over the top and froze
 float run=smin(egg(p-vec3(11,6.6,2.2),vec3(7.4,3.8,3.)),egg(p-vec3(31.5,6.4,2.),vec3(8.6,3.4,2.8)),3.);run=smin(run,egg(p-vec3(21,5.6,2.),vec3(9.,2.4,2.4)),2.);run=smin(run,egg(p-vec3(5.8,15.,2.),vec3(2.4,9.,2.2)),2.);run-=cut(p,4.,.7);o=U(o,vec2(run,ICE));
 for(int i=0;i<7;i++){float k=float(i);float x=k<1.?9.6:(k<2.?13.2:(k<3.?16.4:(k<4.?28.:(k<5.?31.6:(k<6.?35.2:6.)))));float l=k<1.?9.5:(k<2.?6.:(k<3.?3.4:(k<4.?3.6:(k<5.?6.8:(k<6.?11.:13.)))));o=U(o,vec2(icicle(p,vec3(x,8.4,3.2),k<1.||k>4.5?1.8:1.35,l,k+3.),CLEAR));}
 float s=deep(p,2.,6.)+.9;vec3 u=p+vec3(0,s,.3);float top=smin(egg(u-vec3(11,6.6,2.2),vec3(7.6,3.6,3.)),egg(u-vec3(31.5,6.4,2.),vec3(8.8,3.2,2.8)),3.);top=smin(top,egg(u-vec3(21,5.6,2.),vec3(9.,2.2,2.4)),2.);
 top=min(top,smin(egg(p-vec3(13.,37.2,1.6),vec3(8.4,2.9+1.2*n3(p*.3),3.2)),egg(p-vec3(30.,38.,1.6),vec3(10.,2.2+1.*n3(p*.3),3.2)),2.5));o=U(o,vec2(smax(top,-(run-.1),.4),SNOW));
 return o;}
