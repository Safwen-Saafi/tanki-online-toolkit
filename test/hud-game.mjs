// A tiny made-up game with the real game's shapes for the tests of the battle screen's parts (hud-parts.test.mjs, hud-moments.test.mjs): it runs in the
// stand-in page, edited by the built injector.
import { openPage } from './page.mjs';

export const NAME = 'main.5afe7e57.js';
// A picture is x, y, w, h hung on the anchor ax, ay, all grown by the game's interface size, as the game's own scaling does it:
// the screen is a rectangle too. The radar is 150 by 150 at 24,100 from the top left, the buttons 44 by 44 in the bottom right.
export const GAME = [
    'function P(t){return t.prototype}function Q(t,n){t.prototype=Object.create(n.prototype)}function miss(t){throw Error(t)}var size={now:1},drawn=[];',
    'function List(){this.l=[]}P(List).ii=function(t){this.l.push(t)},P(List).e1=function(){return this.l.length},P(List).g1=function(t){return this.l[t]};',
    'function Base(){this.par=null,this.kids=new List,this.sn=!0,this.so=1}function Rect(){this.a=0,this.b=0,this.c=0,this.d=0}',
    'P(Rect).sa=function(t){this.a=t},P(Rect).sb=function(t){this.b=t},P(Rect).sc=function(t){this.c=t},P(Rect).sd=function(t){this.d=t};',
    'function Pic(){Base.call(this),this.x=0,this.y=0,this.w=1,this.h=1,this.ax=0,this.ay=0,this.sc=SCALE}Q(Pic,Base);',
    'var SCALE={put:function(t,n,i){if(n.bad)throw Error("bad");var u=size.now;i.sa((1-u)*t.c*n.ax+u*n.x),i.sb((1-u)*t.d*n.ay+u*n.y),i.sc(u*n.w),i.sd(u*n.h)}};',
    'P(Base).add=function(t){var n=t.par;null==n||n.drop(t),this.kids.ii(t),t.par=this},P(Base).drop=function(t){var n=this.kids.l;n.splice(n.indexOf(t),1),t.par=null},P(Base).each=function(t){t(this);var n=this.kids,i=0,r=n.e1();if(i<r)do{var e=i;i=i+1|0,n.g1(e).each(t)}while(i<r)};',
    'P(Base).setSeen=function(t){this.sn=t},P(Base).seen=function(){return this.sn},P(Base).setSolid=function(t){this.so=t},P(Base).solid=function(){return this.so},P(Base).other=function(){};',
    'P(Base).draw=function(t,n){this.self(t,n);var i=this.kids,r=0,e=i.e1();if(r<e)do{var u=r;r=r+1|0;var s=i.g1(u);s.seen()&&s.draw(t,n)}while(r<e)},P(Base).self=function(t,n){};',
    'P(Rect).toString=function(){return"HudRectInfo(x="+this.a+", y="+this.b+", width="+this.c+", height="+this.d+")"};',
    'P(Pic).wide=function(){return this.w},P(Pic).setTall=function(t){this.h=t},P(Pic).tall=function(){return this.h},P(Pic).where=function(t,n){this.sc.put(t,this,n)},P(Pic).self=function(t,n){var i=new Rect;this.where(t,i),drawn.push([this,this.solid()])};',
    // the other way to scale: from a point of the screen that is written on the picture, for what goes with the tank
    'P(Pic).px=function(){return this.x},P(Pic).py=function(){return this.y},P(Pic).at=function(t,n,i){this.x=t,this.y=n};function Tank(){}Object.defineProperty(P(Tank),"u",{get:function(){return size.now}});P(Tank).put=function(t,n,i){i.sa(n.px()+(this.u-1)*(n.px()-n.ax)),i.sb(n.py()+(this.u-1)*(n.py()-n.ay)),i.sc(n.wide()*this.u),i.sd(n.tall()*this.u)};var TANK=new Tank;',
    // a kind of picture with its own answer to how solid it is, as some of the game's have
    'function Kind(){Pic.call(this),this.level=1}Q(Kind,Pic),P(Kind).solid=function(){return this.level};',
    'function dot(t,n,w,h,ax,ay){var i=new Pic;return i.x=t,i.y=n,i.w=w,i.h=h,i.ax=ax,i.ay=ay,i}',
    'function Hud(){this.top=new Pic}P(Hud).show=function(t){this.top.add(t)};',
    'function Radar(){}function hudOf(t){var n=t.hud;if(null!=n)return n;miss("hud")}function visOf(t){var n=t.vis;if(null!=n)return n;miss("radarVisual")}function find(t){return t}',
    'P(Radar).world=function(){return new Hud},P(Radar).init=function(){this.vis=dot(24,100,150,150,0,0),this.vis.add(dot(24,100,150,150,0,0))},P(Radar).start=function(){this.hud=find(this.world()),hudOf(this).show(visOf(this));this.on=!0};',
    // what the buttons are made of: a colour, two of them shared by all; a text, a ring and a round box, each with its colour; a picture of
    // the batch, drawn white; and how the game lays one out by another
    'function Col(t,n,i,r){this.r=t,this.g=n,this.b=i,this.o=r}var black=new Col(0,0,0,1),blue=new Col(.75,.84,1,1),Os;function set(){}function one(){}function two(){}function three(){}function four(t,n,i,r,e,u){drawn.push(u)}function way(){return 0}function scaled(t,n){t.ax=n,t.ay=1}',
    'var night=new Col(0,0,0,.6),tips={ends:function(){}};function ends(){return hole}function Text(t,n,i){Pic.call(this),this.w=t,this.h=n,this.col=i,this.edge=night}Q(Text,Pic);function TextDraw(t){this.me=t}P(TextDraw).run=function(t,i,r){this.me.line>0&&(tips.ends(this.me.font,this.me.high,this.me.line,this.me.space,ends().out),two(i.from,r,ends().out.low,ends().out.top),set(i.dark,r,this.me.edge.r,this.me.edge.g,this.me.edge.b,this.me.edge.o*this.me.solid())),set(i.at,r,this.me.col.r,this.me.col.g,this.me.col.b,this.me.col.o*this.me.solid()),this.me.quads.go(t)};',
    'function Arc(t,n,i){Pic.call(this),this.w=t,this.h=t,this.full=n,this.empty=i}Q(Arc,Pic);function ArcDraw(t){this.arc=t}P(ArcDraw).run=function(t,i,r){var h=this.arc.full;r.put(i.at,h.r,h.g,h.b,h.o*this.arc.solid());var c=this.arc.empty;r.put(i.to,c.r,c.g,c.b,c.o*this.arc.solid())};',
    'function Round(t,n,i,r,e,u,s,o,_){Pic.call(this),this.w=68,this.h=t,this.inside=s}Q(Round,Pic);function RoundDraw(t){this.me=t}P(RoundDraw).run=function(t,i,r){set(i.at,r,this.me.inside.r,this.me.inside.g,this.me.inside.b,this.me.inside.o*this.me.solid()),one(i.way,r,this.me.turn.equals(1)?-1:1)};',
    'var hole={out:new Rect};function rect(){return hole}var batch={calls:[],quad:function(t,n,i,r,e,u,s){this.calls.push([t.a,t.b,t.c,t.d,u.r,u.g,u.b,u.o])}};function Bat(t,n){Pic.call(this),this.w=n,this.h=n,this.batch=t}Q(Bat,Pic),P(Bat).self=function(t,n){null!=this.batch?(this.where(t.screen,rect().out),this.batch.quad(rect().out,this.l,this.t,this.r,this.b,new Col(1,1,1,this.solid()),this.layer)):P(Pic).self.call(this,t,n)};',
    'function mid(t,n){t.x=n.x+(n.w-t.w)/2,t.y=n.y+(n.h-t.h)/2}function under(t,n){t.x=n.x+(n.w-t.w)/2}function below(t,n,i){t.y=n.y+n.h+i}function over(t,n,i){t.y=n.y-t.h+i}function gap(){return 4}function btn(){return{w:24,h:24}}',
    // the four kinds of button of the row (the devices are the plain one), each laid out by its own class
    'function Btn(t,n){Pic.call(this),this.x=t,this.y=978,this.w=44,this.h=44,this.ax=n,this.ay=1}Q(Btn,Pic),P(Btn).fill=function(t){for(var n in t)scaled(this[n]=t[n],this.ax),this.add(t[n]);return this.lay(0,new Rect),this};',
    'function Sup(t){Btn.call(this,t,1),this.fill({icon:new Bat(batch,44),box:new Bat(batch,24),letter:new Text(10,20,black),count:new Text(30,20,new Col(1,1,1,1)),wait:new Text(20,26,blue)})}Q(Sup,Btn),P(Sup).lay=function(t,n){mid(this.icon,this),mid(this.wait,this),under(this.count,this),below(this.count,this.icon,gap()),under(this.box,this),over(this.box,this,-6),mid(this.letter,this.box),this.where(n,hole.out)};',
    'function Flag(t){Btn.call(this,t,0),this.fill({pic:new Bat(batch,44),sign:new Bat(batch,24),key:new Text(10,20,black)})}Q(Flag,Btn),P(Flag).lay=function(t,n){mid(this.pic,this),under(this.sign,this),over(this.sign,this,-6),mid(this.key,this.sign),this.where(n,hole.out)};',
    'function Nuc(t){Btn.call(this,t,0),this.fill({ground:new Bat(batch,44),icon:new Bat(batch,24),left:new Text(30,20,new Col(1,1,1,1)),secs:new Text(20,26,blue)})}Q(Nuc,Btn),P(Nuc).lay=function(t,n){mid(this.ground,this),mid(this.icon,this),mid(this.secs,this),under(this.left,this),below(this.left,this.ground,gap())};',
    // the supplies' row: a button with its count hanging below it, or one of the kinds above
    'function say(t){return t}function row(n){var S=new Map();S.g3=S.set;for(var C=n[Symbol.iterator](),x;!(x=C.next()).done;){var T=x.value,E;switch(T.kind.n){case 0:E=dot(T.x,978,44,44,1,1),E.add(dot(T.x+10,1037,24,12,1,1));break;case 1:E=new Sup(T.x);break;case 2:E=new Nuc(T.x);break;case 3:E=new Flag(T.x);break;default:var B="Invalid supply type "+T.kind.toString();throw Error(say(B))}var M=E;S.g3(T,M)}return S}',
    // the player's own health bar, 302 by 8 on the bottom middle, or made another way and moved with the tank in the centred layout; its
    // colours in an object of their own, and the team colours in another one
    'function L(t){return t}function Lazy(t){return t}function C(t){return"#"+t.toString(16)}function T(){this.a=C(3390463),this.b=C(3158064),this.d=C(16737894)}var k$=null;function Triple(t,n,i){this.p=[t,n,i]}P(Triple).o=function(){return this.p[0]},P(Triple).s=function(){return this.p[1]},P(Triple).t=function(){return this.p[2]};',
    'function Looks(){k$=this,this.s=new Lazy(L(P),null),this.fi=C(3390463),this.re=C(3158064),this.on=1,this.tw=2}function looks(){return null==k$&&new Looks,k$}function service(t){return{at:function(t,n,i){return{ax:n,ay:i,sc:"all"===t?TANK:SCALE}}}}function n0(){return 0}function w1(){return 200}function h1(){return 6}function w2(){return 302}function h2(){return 8}var Zb="all",Qb="low";',
    'function Paint(t,n,i,r){this.prog={ready:function(){return{}}},this.fill=n,this.rest=i}P(Paint).put=function(t,n,i,r,e,u,s,_,o,a){var h=this.prog.ready();_.use(h);var c=_.gl;two(h.size,c,o.scr.w(),o.scr.h()),one(h.part,c,1),three(h.at,c,t,n,i),two(h.box,c,r,e),four(h.col,c,this.rest.r,this.rest.g,this.rest.b,s),_.go(a);var f=e*this.line/2;one(h.part,c,u),three(h.at,c,t+f,n+f,i),two(h.box,c,r-2*f,e-2*f),four(h.col,c,this.fill.r,this.fill.g,this.fill.b,s),_.go(a)};function Bar(t,n,i,r){Pic.call(this),this.w=t,this.h=n,this.paint=i}Q(Bar,Pic);function pin(t,n){t.ax=n.ax,t.ay=n.ay,t.sc=n.sc}function Own(t){this.centred=t}function top(t){var n=t.hud;if(null!=n)return n;miss("hud")}function barOf(t){var n=t.kept;if(null!=n)return n;miss("indicator")}',
    'P(Own).world=function(){return{gl:n0}},P(Own).start=function(){var t,n,i,r,e,u;this.hud=new Hud,n=new Paint((t=this).world().gl(),looks().fi,looks().re,n0()),r=(i=t.centred?new Triple(service(looks()).at(Zb,0,0),w1(),h1()):new Triple(service(looks()).at(Qb,.5,1),w2(),h2())).o(),e=i.s(),u=i.t(),t.kept=new Bar(e,u,n,n0()),pin(barOf(t),r),barOf(t).setSeen(!1),top(t).show(barOf(t));var s=1;t.centred||(barOf(t).x=809,barOf(t).y=1004)};',
    'function health(t){var n=new Own(t);return n.start(),barOf(n)}',
    // the reload bar, with the same paint, in a yellow that all of the game shares; its layout is a number, 1 for the centred one
    'var all=null;function Shared(){this.yel=C(16776960)}function shared(){return all||(all=new Shared),all}P(Bar).load=function(t){this.now=t};function Rel(t){this.sort={order:t}}function sortOf(t){var n=t.sort;if(null!=n)return n;miss("hudType")}P(Rel).world=function(){return{gl:n0}};',
    'P(Rel).start=function(){this.hud=new Hud,function(t,n){var i;switch(t.mat=new Paint(t.world().gl(),shared().yel,C(3158064),n0()),sortOf(t).order){case 0:case 2:i=new Triple(service(looks()).at(Qb,.5,1),w2(),h2());break;case 1:i=new Triple(service(looks()).at(Zb,0,0),w1(),h1())}var r=i,e=r.o(),u=new Bar(r.s(),r.t(),t.mat,n0());1===t.sort.order||(u.x=809,u.y=1013),function(t,n,u,e){pin(u,e),u.load(n),top(t).show(u),t.bar=u}(t,n,u,e)}(this,.6)};function reload(t){var n=new Rel(t);return n.start(),n.bar}',
    // the ring round the nuclear charge: its own part, in the middle of its button, with its flash on it; the emoji button, made after the
    // row; the overdrive with its key sign over it
    'function Ring(n){Pic.call(this),this.x=172,this.y=988,this.w=24,this.h=24,this.ay=1,this.params={image:0};var s=new Arc(24,new Col(.98,.82,.18,1),new Col(0,0,0,0));scaled(s,n),this.arc=s;var o=new Pic(this.params.image);scaled(o,n),grow(o,2.5*btn().w,2.5*btn().h),this.blink=o,this.add(this.arc),this.add(this.blink),mid(s,this),mid(o,this)}Q(Ring,Pic);function grow(t,n,i){t.w=n,t.h=i}',
    'P(Base).wait=function(){};function Nuke(){}P(Nuke).world=function(){return 0},P(Nuke).start=function(){this.hud=new Hud;var n=new Ring(0);n.wait(),n.setSeen(!1),top(this).show(n),this.kept=n;var i,r=this.world();this.on=r};',
    'function Emoji(t){Btn.call(this,t,0),this.fill({box:new Bat(null,24),letter:new Text(10,20,black),ground:new Bat(null,44),icon:new Bat(null,24),wait:new Text(20,26,blue)})}Q(Emoji,Btn),P(Emoji).lay=function(t,n){mid(this.ground,this),mid(this.icon,this),mid(this.wait,this),under(this.box,this),over(this.box,this,-6),mid(this.letter,this.box)};',
    'function Emo(){this.centred=!1}function low(){return{low:{key:1}}}function scale(t){return{to:function(t){return t}}}function Row(t,n,i,r){this.last=i}function emoOf(t){var n=t.emo;if(null!=n)return n;miss("emojiCooldownElement")}',
    'P(Emo).world=function(){return 0},P(Emo).start=function(){var t=this,_=[],a=function(t){return new Emoji(362)}(0);t.emo=a;var h=a,c=low().low,l=scale(low()).to(c.key),f=new Row(t.centred,_,h,t.world());t.row=f};',
    // the active effects: each a picture with a ring, all made at the start and shown when they run; laid out from the middle at each frame,
    // in one row, or in two that go with the tank. One kind has a disc over its picture in the ring's place
    'var white=new Col(1,1,1,1),red=new Col(1,.2,.314,1);function facts(){return{side:{w:32,h:32}}}function Loop(t,n,i,r,e,u,s,o,_,a){Arc.call(this,2*n,e,u||new Col(0,0,0,0)),this.hole=t,this.steps=s,this.soft=_,this.pie=a}Q(Loop,Arc),P(Pic).setWide=function(t){this.w=t};',
    'function Eff(t,n,i,r,e,u){Pic.call(this),this.kind=r,this.isDisc=e,this.share=1,this.icon=new Pic(n,Os,way()),pin(this.icon,t),grow(this.icon,facts().side.w,facts().side.h),this.setWide(this.icon.wide()),this.setTall(this.icon.tall());var s=this.isDisc?0:this.icon.tall()/2-3-1;this.arc=new Loop(s,this.icon.tall()/2-1,-3.1415927,3.1415927,i,Os,20,way(),3,this.isDisc),pin(this.arc,t),this.add(this.icon),this.add(this.arc)}Q(Eff,Pic),P(Eff).self=function(t,n){};',
    'P(Eff).begin=function(i){switch(this.setSeen(!0),this.kind){case 2:this.arc.left=1,this.arc.setSeen(!1);break;case 1:this.arc.left=i/100}};',
    'P(Eff).lie=function(t,n){this.icon.at(t,n,.5),this.arc.at(t+1,n+1,.5),this.icon.ax=this.ax,this.icon.ay=this.ay,this.arc.ax=this.ax,this.arc.ay=this.ay},P(Eff).tick=function(){this.arc.setSolid(this.solid()*this.share),this.icon.setSolid(this.solid()*this.share)};',
    'function Sort(t,n){this.ring=t,this.isDisc=n}P(Sort).disc=function(){return this.isDisc};function Ofs(t){this.l=t,this.i=0}P(Ofs).u=function(){return this.i<this.l.length},P(Ofs).v=function(){return this.l[this.i++]};function Row2(t){this.l=t}P(Row2).t=function(){return new Ofs(this.l)},P(Row2).all=function(){return this};function both(t,n){return new Row2(t.l.concat(n.l))}',
    'function about(t,n){return{kind:0,blinks:!0}}function half(t){return t.w/2}function win(t){return t.win}function lows(){return-58}function Effs(t,n,i){this.centred=t,this.tank=!0,this.win=dot(0,0,n,i,0,0),this.box=new Pic,this.over=new Row2([]),this.under=new Row2([])}',
    'function fill(t){for(var n=service(looks()).at(Zb,0,0),e=new Ofs([[white,!1,0],[white,!1,0],[red,!1,1],[red,!1,1],[white,!0,1]]);e.u();){var u=e.v(),s=new Sort(u[0],u[1]);u.w1=function(){return 0};var o=new Eff(n,u.w1(),s.ring,about(t,s).kind,s.disc(),about(t,s).blinks);o.setSeen(!1);(u[2]?t.under:t.over).l.push(o),t.box.add(o)}}',
    'function lay(t,n,i,r,e,u,s){for(var o=function(t,n){for(var i=-7,r=n.t();r.u();)r.v().seen()&&(i+=37);return-i/2}(0,r),_=r.t();_.u();){var a=_.v();a.seen()&&(a.ax=u,a.ay=s,a.lie(n+o-(a.wide()-30)/2,i+e-(a.tall()-30)/2),o+=37)}}P(Effs).alone=function(){lay(0,half(win(this)),win(this).tall(),this.under,-150,half(win(this)),win(this).tall())};',
    'P(Effs).go=function(t,n){lay(0,t,n,this.over,-54,t,n),lay(0,t,n,this.under,8,t,n)},P(Effs).frame=function(){var i;this.centred?this.tank||this.alone():lay(0,half(win(i=this)),win(i).tall()+lows(),both(i.under,i.over).all(),-54,half(win(i)),win(i).tall())};function effects(t,n,i){var r=new Effs(t,n,i);return fill(r),r}',
    'function Key(t,n,i,s){Pic.call(this);var o=new Text(50,20,black);scaled(o,t),this.word=o,this.high=i+8;var u=new Round(this.high,4,1.57079635,Os,1,Os,s,1,way());scaled(u,t),this.back=u,this.add(this.back),this.add(this.word)}Q(Key,Pic);function touch(){return 1}',
    'function Big(t,n){Btn.call(this,70,0),this.y=952,this.w=88,this.h=88,this.sort={equals:function(t){return!1}},this.keys=new Key(t,0,16,new Col(1,1,1,1)),this.ground=new Bat(batch,88),this.tank=new Pic,this.number=new Text(40,30,new Col(1,1,1,1)),this.arc=new Arc(74,new Col(1,.93,0,1),new Col(.5,.465,0,.5)),this.flash=new Pic,this.add(this.ground),this.add(this.tank),this.add(this.number),this.add(this.arc),this.add(this.flash),!this.sort.equals(touch())&&n&&this.add(this.keys),scaled(this.ground,0),scaled(this.number,0),scaled(this.arc,0),this.lay()}Q(Big,Btn),P(Big).lay=function(){mid(this.ground,this),mid(this.number,this),mid(this.arc,this),under(this.keys.back,this),over(this.keys.back,this,-6),mid(this.keys.word,this.keys.back)};',
    'function Drive(){}function driveOf(t){var n=t.vis;if(null!=n)return n;miss("ultimate")}P(Drive).msgs=function(){return 0},P(Drive).start=function(){this.hud=new Hud,this.vis=new Big(0,!0),this.st={on:function(){}};top(this).show(driveOf(this)),this.st.on(2),this.st.on(1);var r=this.msgs(),e=function(t){return function(n){var i,r;return i=t,r=n.size,i}}(this);this.e=e};',
    'function ring(){var t=new Nuke;return t.start(),t.kept}function emoji(){var t=new Emo;return t.start(),t.row.last}function drive(){var t=new Drive;return t.start(),driveOf(t)}',
    // the score: a half on each side of the clock, laid out by it; each picture is put on the battle screen alone
    'function Half(t,n){this.side=t;var i=dot(0,19,100,24,.5,0),r=dot(0,19,62,24,.5,0),e=new Text(20,16,blue),u=new Bat(batch,16),s=new Bat(batch,16),o=new Kind;[e,u,s,o].forEach(function(t){t.ax=.5});s.setSolid(0),o.w=90,o.h=20,this.barBack=i,this.back=r,this.num=e,this.mode=u,this.blink=n?s:null,this.done=o}',
    'P(Half).put=function(t){t.show(this.barBack),t.show(this.back),t.show(this.num),t.show(this.mode);var n=this.blink;null==n||t.show(n),t.show(this.done)},P(Half).take=function(t){t.hide(this.barBack),t.hide(this.back),t.hide(this.num),t.hide(this.mode);var n=this.blink;null==n||t.hide(n),t.hide(this.done)};',
    'P(Half).lay=function(t,n){var i=n/2,r=this.side,e=r<0?t-i-12-100:t+i+12;this.barBack.x=e,this.back.x=r<0?e-64:e+102,this.num.x=this.back.x+31-10-6*r,this.num.y=23,this.mode.x=r<0?this.back.x+6:this.back.x+40,this.mode.y=23,null==this.blink||(this.blink.x=this.mode.x,this.blink.y=23),this.done.x=r<0?e+98:e+2,this.done.y=21,this.beside={x:this.back.x+(r<0?-106:68),w:100,y:19}};',
    'function Time(){this.mm=new Text(30,30,blue),this.ss=new Text(28,30,blue)}P(Time).put=function(t){t.show(this.mm),t.show(this.ss)},P(Time).take=function(t){t.hide(this.mm),t.hide(this.ss),this.end()},P(Time).end=function(){},P(Time).under=function(){return this.low},P(Time).lay=function(t){this.low={x:t-100,w:200,y:50},[this.mm,this.ss].forEach(function(t){t.ax=.5,t.y=16}),this.mm.x=t+3-this.mm.w,this.ss.x=t+3};',
    'function Count(){this.left=new Text(26,30,blue)}P(Count).put=function(t){t.show(this.left)},P(Count).take=function(t){t.hide(this.left)},P(Count).under=function(){return this.low},P(Count).lay=function(t){this.low={x:t-100,w:200,y:50},this.left.ax=.5,this.left.y=16,this.left.x=t-this.left.w/2};',
    'P(Hud).hide=function(t){this.top.drop(t)};function Score(t,n,w){this.l=new Half(-1,n),this.r=new Half(1,n),this.c=t?new Time:new Count,this.lay(w,58)}P(Score).lay=function(t,n){this.c.lay(t),this.l.lay(t,n),this.r.lay(t,n)},P(Score).put=function(t){this.l.put(t),this.r.put(t),this.c.put(t)},P(Score).take=function(t){this.l.take(t),this.r.take(t),this.c.take(t)};',
    'function score(t,n,w){var i=new Score(t,n,w);return i.hud=new Hud,i.put(i.hud),i}',
    // the points: a sign of 24 for each of eight letters, a picture of 16 with a ring of 22 for each side, in three rows, one beside each half
    // and one under the clock, or in that last one alone; the game shows those that a side holds, always after the score
    'function Sign(){Pic.call(this),this.w=24,this.h=24,this.face=new Pic,this.face.w=16,this.face.h=16,this.ours=new Arc(22,blue,null),this.theirs=new Arc(22,red,null);var t=this;[t,t.face,t.ours,t.theirs].forEach(function(n){n.ax=.5,n===t||t.add(n)})}Q(Sign,Pic);',
    'P(Sign).to=function(t,n){[[this,0],[this.face,4],[this.ours,1],[this.theirs,1]].forEach(function(i){i[0].x=t+i[1],i[0].y=n+i[1]})};function Letter(t){this.c=t}function signOf(t,n){return t.m.get(n.c)}',
    'function Kept(){this.m=new Map}P(Kept).all=function(){var t=[...this.m.values()];return{walk:function(){var n=0;return{more:function(){return n<t.length},next:function(){return t[n++]}}}}};',
    'function Signs(t){this.side=t,this.kept=new Kept,this.on=[];for(var n of"abcdefgh")this.kept.m.set(n,new Sign)}P(Signs).show=function(t,n){var i=signOf(this.kept,new Letter(t));this.on.push(i),n.show(i)},P(Signs).lay=function(t,n){var i=this.side,r=this.on.length;this.on.forEach(function(e,u){e.to(i<0?t.x+t.w-24*(r-u):i>0?t.x+24*u:t.x+t.w/2+24*(u-r/2),t.y)})};',
    'P(Signs).see=function(t){for(var n=this.kept.all().walk();n.more();)n.next().setSeen(t)},P(Signs).fill=function(t,n,i){var r=signOf(this.kept,new Letter(t));r.share=n,r.speed=i};',
    'function Points(t,n,w){this.br=new Signs(-1),this.rr=new Signs(1),this.fr=new Signs(0),Score.call(this,t,n,w)}Q(Points,Score),P(Points).lay=function(t,n){P(Score).lay.call(this,t,n),this.br.lay(this.l.beside,n),this.rr.lay(this.r.beside,n),this.fr.lay(this.c.under(),n)};',
    'function Point(t,n,w){this.sole=new Signs(0),Score.call(this,t,n,w)}Q(Point,Score),P(Point).lay=function(t,n){P(Score).lay.call(this,t,n),this.sole.lay(this.c.under(),n)};',
    'function points(t,w){var i=new(null==t.one?Points:Point)(!0,!0,w);i.hud=new Hud,i.put(i.hud);for(var r in t)for(var e of t[r])({blue:i.br,red:i.rr,free:i.fr,one:i.sole})[r].show(e,i.hud);return i.lay(w,58),i}',
    // the kill log: a share of the window, its lines drawn by itself from the top, each ending at its right side; its two shaders
    'var SHARE={put:function(t,n,i){var u=size.now;i.sa(t.a+.7*t.c),i.sb(t.b+.2*t.d),i.sc(.28*t.c),i.sd(.3*t.d)}};function Log(t,n,i,r){Pic.call(this),this.w=500,this.sc=SHARE,this.lines=new List}Q(Log,Pic),P(Log).fit=function(t){this.w=.28*t.c/size.now,this.setTall(.3*t.d/size.now)};function lineWide(t,n){return n.wide}function line(t,n,i,r){drawn.push([n,i,r])}',
    'P(Log).self=function(t,n){rows(this,this.lines)};function rows(t,i){var n=0,r=0,e=i.e1();if(r<e)do{var u=r;r=r+1|0;var s=i.g1(u),o=t.wide()-lineWide(t,s);line(t,s,o,n),n+=35}while(r<e)}function logOf(t){var n=t.log;if(null!=n)return n;miss("logHudElement")}function signs(t){return 0}',
    'function Kills(){this.font=1}P(Kills).world=function(){return new Hud},P(Kills).start=function(){this.log=new Log(function(t){var n=t.font;if(null!=n)return n;miss("fontInfo")}(this),signs(this),.024999999,!0),find(this.world()).show(logOf(this));this.on=1};function log(){var t=new Kills;return t.start(),t.log}',
    'var shaders=["void main() { outColor0 = vec4(texel.rgb, v_fadeOutAlpha * texel.a); }","void main() { outColor0 = vec4(col.rgb, col.a * alpha * v_fadeOutAlpha); }"];',
    'function radar(){var t=new Radar;return t.init(),t.start(),t}function screen(t,n){var i=new Rect;return i.c=t,i.d=n,i.screen=i,i}',
    'window.game={size:size,batch:batch,black:black,blue:blue,drawn:drawn,Kind:Kind,health:health,reload:reload,shared:shared,effects:effects,white:white,red:red,Team:T,Pic:Pic,Rect:Rect,dot:dot,row:row,ring:ring,emoji:emoji,drive:drive,radar:radar,score:score,points:points,log:log,shaders:shaders,screen:screen};',
].join('');

// The marks of the three turrets that lock on an enemy, as the real game makes their looks: each its picture, its sizes and the two colours of
// the ring they share. A game that takes it in has `shelf()`, which gives a picture by its name, and `None`.
export const LOCKS = [
    'function Shade(t,n,i,r){this.r=t,this.g=n,this.b=i,this.o=r}function tint(t){return new Shade((t>>16&255)/255,(t>>8&255)/255,(255&t)/255,1)}function Look(t,n,i,r,e,u){this.pic=t,this.side=n,this.across=i,this.thick=r,this.full=e,this.rest=u}var readied=!1,goldOf,darkOf;',
    'function lockFile1(){return"striker"}function lockFile2(){return"gauss"}function lockFile3(){return"terminator"}function lockFull(){return lockReady(),goldOf}function lockRest(){return lockReady(),darkOf}',
    ...['striker', 'gauss', 'terminator'].map((name, i) => `function ${name}(t){lockReady();var n=shelf().file(lockFile${i + 1}());return new Look(t.load(n,None,"${name} aim hud"),100,50,3,lockFull(),lockRest())}`),
    'function lockReady(){readied||(readied=!0,goldOf=tint(-17399),darkOf=new Shade(0,0,0,.5))}',
].join('');

export const layout = (parts) => JSON.stringify({ v: 1, parts });

// The small game, edited for this saved layout and running. `code`: the game with more in it; `more`: other saved keys.
export async function startGame(parts, code = GAME, more = {}) {
    // (null: he has saved none)
    const page = await openPage({ ...(parts === null ? {} : { kasp_hud: typeof parts === 'string' ? parts : layout(parts) }), ...more }, { scripts: 'run' });
    const run = await page.giveBundle(NAME, code);
    const { game } = page.page;
    const screen = game.screen(1920, 1080);
    const where = (picture) => {
        // the game uses its rectangles again, so this one still holds another picture's
        const out = Object.assign(new game.Rect(), { a: 7, b: 7, c: 7, d: 7 });
        picture.where(screen, out);
        return [out.a, out.b, out.c, out.d].map((n) => Math.round(n * 1000) / 1000);
    };
    const type = (name, x) => ({ kind: { n: 0 }, x, toString: () => name });
    // the row with a button for each of these supplies
    const row = (...names) => {
        const types = names.map((name, i) => type(name, 1556 + 50 * i));
        const made = game.row(types);
        return types.map((one) => made.get(one));
    };
    const hooked = run.hooked.filter((name) => name.startsWith('hud-'));
    // every picture drawn on this one, itself first, with how solid it is
    const draw = (picture) => {
        game.drawn.length = 0;
        picture.draw(screen, null);
        return [...game.drawn].map(([one, solid]) => [one, Math.round(solid * 1000) / 1000]);
    };
    const warnings = () => page.lines.warn.filter((line) => /stays at the game's place/.test(line));
    return { page, game, run, hooked, screen, where, draw, row, radar: game.radar().vis, warnings };
}
export const own = (picture) => Object.keys(picture).filter((key) => typeof picture[key] === 'function');
export const child = (picture, i = 0) => picture.kids.l[i];
// how far the game's own sides are from a window's edges: right for a part on the left, left for one on the right, nothing in the middle
export const inFrom = (wide, high, across) => Math.max(0, (wide - (high * 16) / 9) / 2) * (1 - 2 * across);
