// 128 64
// icicles under a roof of snow; the tile goes on to both sides
vec2 map(vec3 p){vec2 o=vec2(1e3,CLEAR);
 for(int i=0;i<3;i++){float w=i==0?21.333:(i==1?16.:10.667),n=i==0?6.:(i==1?8.:12.),j=floor(p.x/w);for(int s=-1;s<=1;s++){float k=mod(j+float(s)+n,n),x=(j+float(s)+.5)*w+w*.5*(h1(vec3(k,i,1))-.5);float l=(i==0?34.:(i==1?20.:9.))*(.7+.75*h1(vec3(k,i,2)));o=U(o,vec2(icicle(p,vec3(x,3.,i==0?3.:(i==1?-1.:5.)),i==0?5.4:(i==1?3.8:2.4),l,k+float(i)*20.),CLEAR));}}
 float ice=length(vec2(p.y-2.5,p.z))-5.2-cut(p,6.,1.2);o=U(o,vec2(ice,ICE));float y=2.2+1.5*sin(p.x*.0982)+1.*sin(p.x*.1963+1.)+.6*sin(p.x*.4418+2.);float snow=length(vec2((p.y+1.2-y*.4)*.9,p.z-1.))-5.4;o=U(o,vec2(snow,SNOW));return o;}
