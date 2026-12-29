// The battle screen's parts as the player wants them (src/hud_parts.ts, build-plan 52a), from the saved choices to what is drawn. A tiny made-up game with the real game's shapes runs in the stand-in page, edited by the built injector; the
// saved game files are only searched (skipped with none saved, as on GitHub's machines).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT, openPage } from './page.mjs';

const NAME = 'main.5afe7e57.js';
// A picture is x, y, w, h hung on the anchor ax, ay, all grown by the game's interface size, as the game's own scaling does it:
// the screen is a rectangle too. The radar is 150 by 150 at 24,100 from the top left, the buttons 44 by 44 in the bottom right.
const GAME = [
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
    'var white=new Col(1,1,1,1),red=new Col(1,.2,.314,1);function Eff(t,n,i,r,e,u){Pic.call(this),this.w=32,this.h=32,this.share=1,this.icon=new Pic(n),this.icon.w=32,this.icon.h=32,pin(this.icon,t);var s=new Arc(30,i,new Col(0,0,0,0));pin(s,t),this.arc=s,this.add(this.icon),this.add(this.arc)}Q(Eff,Pic),P(Eff).self=function(t,n){};',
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
    'P(Half).lay=function(t,n){var i=n/2,r=this.side,e=r<0?t-i-12-100:t+i+12;this.barBack.x=e,this.back.x=r<0?e-64:e+102,this.num.x=this.back.x+31-10-6*r,this.num.y=23,this.mode.x=r<0?this.back.x+6:this.back.x+40,this.mode.y=23,null==this.blink||(this.blink.x=this.mode.x,this.blink.y=23),this.done.x=r<0?e+98:e+2,this.done.y=21};',
    'function Time(){this.mm=new Text(30,30,blue),this.ss=new Text(28,30,blue)}P(Time).put=function(t){t.show(this.mm),t.show(this.ss)},P(Time).take=function(t){t.hide(this.mm),t.hide(this.ss),this.end()},P(Time).end=function(){},P(Time).lay=function(t){[this.mm,this.ss].forEach(function(t){t.ax=.5,t.y=16}),this.mm.x=t+3-this.mm.w,this.ss.x=t+3};',
    'function Count(){this.left=new Text(26,30,blue)}P(Count).put=function(t){t.show(this.left)},P(Count).take=function(t){t.hide(this.left)},P(Count).lay=function(t){this.left.ax=.5,this.left.y=16,this.left.x=t-this.left.w/2};',
    'P(Hud).hide=function(t){this.top.drop(t)};function Score(t,n,w){this.l=new Half(-1,n),this.r=new Half(1,n),this.c=t?new Time:new Count,this.c.lay(w),this.l.lay(w,58),this.r.lay(w,58)}P(Score).put=function(t){this.l.put(t),this.r.put(t),this.c.put(t)},P(Score).take=function(t){this.l.take(t),this.r.take(t),this.c.take(t)};',
    'function score(t,n,w){var i=new Score(t,n,w);return i.hud=new Hud,i.put(i.hud),i}',
    // the kill log: a share of the window, its lines drawn by itself from the top, each ending at its right side; its two shaders
    'var SHARE={put:function(t,n,i){var u=size.now;i.sa(t.a+.7*t.c),i.sb(t.b+.2*t.d),i.sc(.28*t.c),i.sd(.3*t.d)}};function Log(t,n,i,r){Pic.call(this),this.w=500,this.sc=SHARE,this.lines=new List}Q(Log,Pic),P(Log).fit=function(t){this.w=.28*t.c/size.now,this.setTall(.3*t.d/size.now)};function lineWide(t,n){return n.wide}function line(t,n,i,r){drawn.push([n,i,r])}',
    'P(Log).self=function(t,n){rows(this,this.lines)};function rows(t,i){var n=0,r=0,e=i.e1();if(r<e)do{var u=r;r=r+1|0;var s=i.g1(u),o=t.wide()-lineWide(t,s);line(t,s,o,n),n+=35}while(r<e)}function logOf(t){var n=t.log;if(null!=n)return n;miss("logHudElement")}function signs(t){return 0}',
    'function Kills(){this.font=1}P(Kills).world=function(){return new Hud},P(Kills).start=function(){this.log=new Log(function(t){var n=t.font;if(null!=n)return n;miss("fontInfo")}(this),signs(this),.024999999,!0),find(this.world()).show(logOf(this));this.on=1};function log(){var t=new Kills;return t.start(),t.log}',
    'var shaders=["void main() { outColor0 = vec4(texel.rgb, v_fadeOutAlpha * texel.a); }","void main() { outColor0 = vec4(col.rgb, col.a * alpha * v_fadeOutAlpha); }"];',
    'function radar(){var t=new Radar;return t.init(),t.start(),t}function screen(t,n){var i=new Rect;return i.c=t,i.d=n,i.screen=i,i}',
    'window.game={size:size,batch:batch,black:black,blue:blue,drawn:drawn,Kind:Kind,health:health,reload:reload,shared:shared,effects:effects,white:white,red:red,Team:T,Pic:Pic,Rect:Rect,dot:dot,row:row,ring:ring,emoji:emoji,drive:drive,radar:radar,score:score,log:log,shaders:shaders,screen:screen};',
].join('');

const layout = (parts) => JSON.stringify({ v: 1, parts });

// The small game, edited for this saved layout and running.
async function startGame(parts) {
    // (null: he has saved none)
    const page = await openPage(parts === null ? {} : { kasp_hud: typeof parts === 'string' ? parts : layout(parts) }, { scripts: 'run' });
    const run = await page.giveBundle(NAME, GAME);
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
const own = (picture) => Object.keys(picture).filter((key) => typeof picture[key] === 'function');
const child = (picture, i = 0) => picture.kids.l[i];
// how far the game's own sides are from a window's edges: right for a part on the left, left for one on the right, nothing in the middle
const inFrom = (wide, high, across) => Math.max(0, (wide - (high * 16) / 9) / 2) * (1 - 2 * across);

const RADAR = { place: { at: 'right', x: -24, y: 0, size: 70 } };
const KIT = { place: { at: 'right', x: -24, y: 150, size: 150 } };

test("a part hangs on its point of the screen, at every point, interface size and window size: on the game's sides, or on the window's edges", async () => {
    const points = { 'top-left': [0, 0], top: [0.5, 0], 'top-right': [1, 0], left: [0, 0.5], middle: [0.5, 0.5], right: [1, 0.5], 'bottom-left': [0, 1], bottom: [0.5, 1], 'bottom-right': [1, 1] };
    for (const [at, [across, down]] of Object.entries(points)) {
        const place = { at, x: 30, y: -20, size: 60 };
        const { game, screen, where, row, radar } = await startGame({ radar: { place }, gold: { place: { ...place, edge: true } } });
        const [gold] = row('GOLD_BOX');
        for (const [wide, high, size] of [[1920, 1080, 1], [1920, 1080, 1.3], [1280, 720, 0.8], [1920, 953, 0.88], [900, 900, 0.8]]) {
            Object.assign(screen, { c: wide, d: high });
            game.size.now = size;
            for (const [picture, length, from] of [[radar, 150, inFrom(wide, high, across)], [gold, 44, 0]]) {
                const [x, y, w, h] = where(picture);
                assert.deepEqual([w, h], [length * 0.6 * size, length * 0.6 * size].map((n) => Math.round(n * 1000) / 1000), at);
                // from the screen's point to the same point of the part, in interface pixels
                assert.ok(Math.abs(x + w * across - wide * across - from - 30 * size) < 0.01, `${at}, across, ${size}`);
                assert.ok(Math.abs(y + h * down - high * down + 20 * size) < 0.01, `${at}, down, ${size}`);
            }
        }
    }
});

test("what is on a part goes along, at the part's size, and so does what is put on it later", async () => {
    const { game, where, row, radar } = await startGame({ radar: RADAR, repair: KIT });
    assert.deepEqual(where(radar), [1791, 487.5, 105, 105]);
    assert.deepEqual(where(child(radar)), [1791, 487.5, 105, 105]);
    // a tank's mark in the middle of the radar, which goes and comes back
    const mark = game.dot(94, 170, 10, 10, 0, 0);
    const dotOnMark = game.dot(98, 174, 2, 2, 0, 0);
    mark.add(dotOnMark);
    for (let i = 0; i < 3; i++) {
        radar.add(mark);
        assert.equal(mark.par, radar);
        assert.deepEqual(where(mark), [1840, 536.5, 7, 7]);
        assert.deepEqual(where(dotOnMark), [1842.8, 539.3, 1.4, 1.4]);
        radar.drop(mark);
    }
    const [kit] = row('FIRST_AID');
    assert.deepEqual(where(kit), [1830, 657, 66, 66]);
    assert.deepEqual(where(child(kit)), [1845, 745.5, 36, 18]);
});

test('every other picture has no method of ours and stays where the game puts it', async () => {
    const { game, where, row, radar } = await startGame({ radar: RADAR, repair: KIT });
    const [kit, armour, speed] = row('FIRST_AID', 'DOUBLE_ARMOR', 'NITRO');
    assert.deepEqual([own(radar).length, own(kit).length, own(child(kit)).length], [2, 2, 2]);
    assert.deepEqual([own(armour), own(child(armour)), own(speed), own(radar.par)], [[], [], [], []]);
    assert.deepEqual(where(armour), [1606, 978, 44, 44]);
    assert.deepEqual(where(child(armour)), [1616, 1037, 24, 12]);
    assert.deepEqual(where(game.dot(10, 20, 30, 40, 0, 0)), [10, 20, 30, 40]);
});

test("each button of the row is found by the game's name for it, the flag and the ball as the grenade, and an unknown one is left alone", async () => {
    const names = {
        repair: ['FIRST_AID'], armour: ['DOUBLE_ARMOR'], damage: ['DOUBLE_DAMAGE'], speed: ['NITRO'], mine: ['MINE'], gold: ['GOLD_BOX'],
        nuclear: ['NUCLEAR'], grenade: ['GRENADE', 'FLAG', 'BALL'], turret: ['WEAPON_DEVICE'], hull: ['HULL_DEVICE'],
    };
    const all = [...Object.values(names).flat(), 'ULTIMATE'];
    for (const [part, ours] of Object.entries(names)) {
        const { row, hooked } = await startGame({ [part]: KIT });
        assert.deepEqual(hooked, part === 'nuclear' ? ['hud-supplies', 'hud-nuclear'] : ['hud-supplies']);
        assert.deepEqual(row(...all).map((button) => own(button).length), all.map((one) => (ours.includes(one) ? 2 : 0)), part);
    }
});

test('the nuclear charge and the ring round it, two parts of the game, move, grow, fade and go as one', async () => {
    const middle = ([x, y, w, h]) => [x + w / 2, y + h / 2].map((n) => Math.round(n * 100) / 100);
    for (const at of ['top-left', 'top', 'right', 'middle', 'bottom-left']) {
        const { game, screen, where } = await startGame({ nuclear: { place: { at, x: 30, y: -20, size: 150 } } });
        // (the game places both from the bottom left corner)
        const button = game.row([{ kind: { n: 0 }, x: 162, toString: () => 'NUCLEAR' }]).values().next().value;
        Object.assign(button, { ax: 0 });
        const ring = game.ring();
        for (const [wide, high, size] of [[1920, 1080, 1], [1280, 720, 0.8], [2560, 1080, 1.5]]) {
            Object.assign(screen, { c: wide, d: high });
            game.size.now = size;
            assert.deepEqual(middle(where(ring)), middle(where(button)), `${at} ${size}`);
            assert.deepEqual(middle(where(ring.blink)), middle(where(button)), `${at} ${size}, its flash`);
            assert.deepEqual([where(ring)[2], where(ring.blink)[2], where(button)[2]], [24, 60, 44].map((n) => Math.round(n * 1.5 * size * 1000) / 1000));
        }
    }
    const faded = await startGame({ nuclear: { solid: 50 } });
    const ring = faded.game.ring();
    assert.deepEqual([faded.draw(ring).map(([, solid]) => solid), faded.where(ring)], [[0.5, 0.5, 0.5], [172, 988, 24, 24]]);
    const off = await startGame({ nuclear: { off: true } });
    assert.deepEqual([off.draw(off.game.ring()), off.where(off.game.ring())], [[], [-1, -1, 0, 0]]);
    // the ring alone would show the player a charge that is not where he clicks it
    const lost = await openPage({ kasp_hud: layout({ nuclear: { off: true }, repair: KIT }) }, { scripts: 'run' });
    const { hooked } = await lost.giveBundle(NAME, GAME.replace('n.wait(),n.setSeen', 'n.wait(1),n.setSeen'));
    assert.deepEqual(hooked.filter((name) => name.startsWith('hud-')), ['hud-supplies']);
    const [charge, kit] = ['NUCLEAR', 'FIRST_AID'].map((name) => lost.page.game.row([{ kind: { n: 0 }, x: 0, toString: () => name }]).values().next().value);
    assert.deepEqual([own(charge).length, own(kit).length], [0, 2]);
});

test('the emoji button and the overdrive, each made in a place of its own', async () => {
    const place = { at: 'top-left', x: 100, y: 200, size: 50 };
    const { game, hooked, where, draw } = await startGame({ emoji: { place, solid: 40 }, overdrive: { place, solid: 40 } });
    assert.deepEqual(hooked, ['hud-emoji', 'hud-overdrive']);
    const [emoji, drive] = [game.emoji(), game.drive()];
    assert.deepEqual(where(emoji), [100, 200, 22, 22]);
    assert.deepEqual(where(drive), [100, 200, 44, 44]);
    // its key sign, 30 over it
    assert.deepEqual(where(drive.keys.back), [105, 185, 34, 12]);
    for (const one of [emoji, drive]) assert.ok(draw(one).length > 4 && draw(one).every(([, solid]) => solid === 0.4));
    const off = await startGame({ overdrive: { off: true } });
    assert.deepEqual(off.hooked, ['hud-overdrive']);
    assert.deepEqual([off.draw(off.game.drive()), off.where(off.game.drive()), own(off.game.emoji())], [[], [-1, -1, 0, 0], []]);
    // the emoji button's sign box is a picture (src/hud_pictures.ts): the button itself is not touched for its colour
    assert.deepEqual((await startGame({ emoji: { colours: { key: '#ff0000' } } })).hooked, []);
});

// a button of the row, by its kind in the small game
const buttonOf = (game, name, x = 1556, n = { NUCLEAR: 2, FLAG: 3, BALL: 3 }[name] ?? 1) => game.row([{ kind: { n }, x, toString: () => name }]).values().next().value;
const pictures = (button) => [...button.kids.l];
const near = (one, two) => assert.deepEqual(one, two.map((n) => Math.round(n * 1000) / 1000));

test('a key sign or a number that is off is taken off its button, and the rest is the game\'s own', async () => {
    const { game, hooked, where } = await startGame({ mine: { signs: { key: { off: true } } }, grenade: { signs: { key: { off: true }, count: { off: true } } }, nuclear: { signs: { count: { off: true } } }, emoji: { signs: { key: { off: true } } }, overdrive: { signs: { key: { off: true } } } });
    assert.deepEqual(hooked, ['hud-supplies', 'hud-nuclear', 'hud-emoji', 'hud-overdrive']);
    const left = (button, gone) => {
        for (const one of gone) assert.deepEqual([one.par, pictures(button).includes(one)], [null, false]);
        assert.deepEqual([own(button), pictures(button).flatMap(own)], [[], []]);
        // the game still lays them out, on or off
        button.lay(0, new game.Rect());
        return pictures(button).length;
    };
    const mine = buttonOf(game, 'MINE');
    assert.equal(left(mine, [mine.box, mine.letter]), 3);
    assert.deepEqual(where(mine), [1556, 978, 44, 44]);
    const [grenade, flag, nuclear, emoji, drive] = [buttonOf(game, 'GRENADE'), buttonOf(game, 'BALL'), buttonOf(game, 'NUCLEAR'), game.emoji(), game.drive()];
    assert.equal(left(grenade, [grenade.box, grenade.letter, grenade.count]), 2);
    assert.equal(left(flag, [flag.sign, flag.key]), 1);
    assert.equal(left(nuclear, [nuclear.left]), 3);
    assert.equal(left(emoji, [emoji.box, emoji.letter]), 3);
    assert.equal(left(drive, [drive.keys]), 5);
    const gold = buttonOf(game, 'GOLD_BOX');
    assert.equal(left(gold, []), 5);
});

test('a sign grows from the middle of its lower edge with its letter, a number from its upper one, and the button\'s own place and size count on top', async () => {
    const signs = { key: { size: 150 }, count: { size: 200 } };
    const alone = await startGame({ mine: { signs }, overdrive: { signs: { key: { size: 50 } } } });
    const mine = buttonOf(alone.game, 'MINE');
    const plain = { box: [1560, 936, 36, 36], letter: [1570.5, 939, 15, 30], count: [1548, 1026, 60, 40], icon: [1556, 978, 44, 44], wait: [1568, 987, 20, 26] };
    for (const [name, box] of Object.entries(plain)) assert.deepEqual(alone.where(mine[name]), box, name);
    // only the signs have a method of ours
    assert.deepEqual([own(mine), pictures(mine).map((one) => own(one).length)], [[], [0, 1, 1, 1, 0]]);
    const drive = alone.game.drive();
    // (68 by 24 at 80,922)
    assert.deepEqual([alone.where(drive.keys.back), alone.where(drive.keys.word)], [[97, 934, 34, 12], [101.5, 935, 25, 10]]);

    const place = { at: 'middle', x: 100, y: 50, size: 150 };
    const both = await startGame({ mine: { signs, place, solid: 50 } });
    const moved = buttonOf(both.game, 'MINE');
    for (const size of [1, 1.3]) {
        both.game.size.now = size;
        const [x, y, w] = both.where(moved);
        near([w], [44 * 1.5 * size]);
        for (const [name, box] of Object.entries(plain)) near(both.where(moved[name]), [x + (box[0] - 1556) * 1.5 * size, y + (box[1] - 978) * 1.5 * size, box[2] * 1.5 * size, box[3] * 1.5 * size]);
    }
    assert.ok(pictures(moved).every((one) => one.solid() === 0.5));
});

test('the colours of the signs, the numbers, the countdown and the rings go on that button alone, never into a colour the game shares', async () => {
    const colours = { key: '#ff0000', letter: '#00ff00', count: '#0000ff', wait: '#ffff00' };
    const { game, screen } = await startGame({ mine: { colours, solid: 50 }, grenade: { colours }, nuclear: { colours: { count: '#0000ff', wait: '#ffff00', ring: '#ff0000' } }, emoji: { colours }, overdrive: { colours: { key: '#ff0000', letter: '#00ff00', ring: '#ff0000', percent: '#0000ff' } } });
    const rgb = ({ r, g, b, o }) => [r, g, b, o];
    const [red, green, blue, yellow] = [[1, 0, 0, 1], [0, 1, 0, 1], [0, 0, 1, 1], [1, 1, 0, 1]];
    const mine = buttonOf(game, 'MINE');
    assert.deepEqual([mine.letter, mine.count, mine.wait].map((text) => rgb(text.col)), [green, blue, yellow]);
    assert.deepEqual([rgb(game.black), rgb(game.blue)], [[0, 0, 0, 1], [0.75, 0.84, 1, 1]]);
    assert.ok(mine.letter.col instanceof game.black.constructor);
    // the box: the game's own batch gets the call, in our colour; its other pictures stay white, and so does another button
    const calls = (button) => {
        game.batch.calls.length = 0;
        button.draw(screen, null);
        return [...game.batch.calls].map((call) => [...call].slice(4));
    };
    assert.deepEqual(calls(mine), [[1, 1, 1, 0.5], [1, 0, 0, 0.5]]);
    game.batch.calls.length = 0;
    mine.box.draw(screen, null);
    assert.deepEqual([...game.batch.calls[0]].slice(0, 4), [1566, 948, 24, 24]);
    const gold = buttonOf(game, 'GOLD_BOX');
    assert.deepEqual([calls(gold), gold.letter.col === game.black], [[[1, 1, 1, 1], [1, 1, 1, 1]], true]);
    const flag = buttonOf(game, 'FLAG');
    assert.deepEqual([rgb(flag.key.col), calls(flag)], [green, [[1, 1, 1, 1], red]]);

    const [nuclear, ring] = [buttonOf(game, 'NUCLEAR'), game.ring()];
    assert.deepEqual([rgb(nuclear.left.col), rgb(nuclear.secs.col), rgb(ring.arc.full), rgb(ring.arc.empty)], [blue, yellow, red, [0, 0, 0, 0]]);
    const drive = game.drive();
    // the ring's empty part keeps the game's colour until it is given its own
    assert.deepEqual([drive.number.col, drive.keys.word.col, drive.keys.back.inside, drive.arc.full, drive.arc.empty].map(rgb), [blue, green, red, red, [0.5, 0.465, 0, 0.5]]);
    // the emoji button's box is a picture of its own, not of the batch: its colour comes with the pictures' (src/hud_pictures.ts)
    const emoji = game.emoji();
    assert.deepEqual([rgb(emoji.letter.col), rgb(emoji.wait.col), emoji.box.batch], [green, yellow, null]);
});

test("the overdrive's ring: its empty part has a colour of its own, alone or with the charged part's", async () => {
    const ring = async (colours) => {
        const { game } = await startGame({ overdrive: { colours } });
        return ['full', 'empty'].map((part) => Object.values(game.drive().arc[part]));
    };
    assert.deepEqual(await ring({ rest: '#0000ff' }), [[1, 0.93, 0, 1], [0, 0, 1, 1]]);
    assert.deepEqual(await ring({ ring: '#ff0000', rest: '#0000ff00' }), [[1, 0, 0, 1], [0, 0, 1, 0]]);
});

test("a see-through colour: each picture takes it, fades with its part, and a number's dark edge goes with it", async () => {
    const half = Object.fromEntries(['key', 'letter', 'count', 'wait'].map((name) => [name, '#ff000033']));
    const { game, screen } = await startGame({ mine: { colours: half, solid: 50 }, gold: { colours: { count: '#ff0000' } }, overdrive: { colours: { ring: '#ff000033', key: '#ff000000', percent: '#ff000033' } } });
    const solid = (colour) => Math.round(colour.o * 1000) / 1000;
    const [mine, gold, drive] = [buttonOf(game, 'MINE'), buttonOf(game, 'GOLD_BOX'), game.drive()];
    assert.deepEqual([mine.letter.col, mine.count.col, mine.wait.col, drive.number.col, drive.arc.full, drive.keys.back.inside].map(solid), [0.2, 0.2, 0.2, 0.2, 0.2, 0]);
    // the edge, 60% in the game: this number's alone, never the one the game's texts share
    assert.deepEqual([mine.count.edge, mine.letter.edge, gold.count.edge, buttonOf(game, 'NITRO').count.edge].map(solid), [0.12, 0.6, 0.6, 0.6]);
    assert.equal(mine.letter.edge, gold.count.edge);
    // the box: as solid as the part and the colour together
    game.batch.calls.length = 0;
    mine.box.draw(screen, null);
    assert.deepEqual([...game.batch.calls[0]].slice(4).map((n) => Math.round(n * 1000) / 1000), [1, 0, 0, 0.1]);
});

test('signs and colours that cannot be found or done are left out alone, each said once', async () => {
    const full = { mine: { signs: { key: { off: true } }, colours: { count: '#0000ff', key: '#ff0000' }, place: KIT.place } };
    const start = async (from, to, parts = full) => {
        const page = await openPage({ kasp_hud: layout(parts) }, { scripts: 'run' });
        assert.ok(GAME.includes(from), from);
        await page.giveBundle(NAME, GAME.replace(from, to));
        return { game: page.page.game, said: () => page.lines.warn.filter((line) => /that stays the game's|signs and colours could not/.test(line)).length };
    };
    const inside = (game) => {
        const mine = buttonOf(game, 'MINE');
        return [own(mine).length, pictures(mine).length, mine.count.col.r];
    };
    const whole = await start('', '');
    assert.deepEqual([inside(whole.game), whole.said()], [[2, 3, 0], 0]);
    const noLayout = await start('mid(this.letter,this.box),this.where(n', 'mid(this.box,this.letter),this.where(n');
    assert.deepEqual([inside(noLayout.game), noLayout.said()], [[2, 5, 1], 1]);
    const noText = await start('this.me.quads.go(t)}', 'this.me.quads.go()}');
    assert.deepEqual([inside(noText.game), noText.said()], [[2, 3, 1], 1]);
    const noBatch = await start('new Col(1,1,1,this.solid())', 'new Col(1,1,0,this.solid())');
    assert.deepEqual([inside(noBatch.game), noBatch.said()], [[2, 3, 0], 1]);
    // an error while a button is made: its place still counts, and the next one is not tried
    const broken = await start('', '');
    Object.getPrototypeOf(broken.game.Pic.prototype).drop = () => {
        throw Error('no');
    };
    for (let i = 0; i < 3; i++) assert.deepEqual(inside(broken.game), [2, 5, 1]);
    assert.equal(broken.said(), 1);
});

test("a part's own see-through: every picture on it, also a later one and one of another kind, and the game's fading still shows", async () => {
    const { game, where, draw, row, radar } = await startGame({ radar: { solid: 50 }, gold: { place: KIT.place, solid: 10 } });
    const [mark, odd] = [game.dot(94, 170, 10, 10, 0, 0), new game.Kind()];
    mark.setSolid(0.5);
    odd.level = 0.8;
    for (const one of [mark, odd]) radar.add(one);
    const levels = () => draw(radar).map(([, solid]) => solid);
    assert.deepEqual(levels(), [0.5, 0.5, 0.25, 0.4]);
    // the game fades the radar out, and a mark that comes back is not made fainter a second time
    radar.setSolid(0.2);
    radar.drop(mark);
    radar.add(mark);
    assert.deepEqual(levels(), [0.1, 0.5, 0.4, 0.25]);
    // no place chosen: the game's own place, and no method of ours for it
    assert.deepEqual([where(radar), where(mark)], [[24, 100, 150, 150], [94, 170, 10, 10]]);
    assert.deepEqual(own(radar).sort(), ['add', 'solid']);
    const [gold, speed] = row('GOLD_BOX', 'NITRO');
    assert.deepEqual([where(gold), draw(gold).map(([, solid]) => solid)], [[1830, 657, 66, 66], [0.1, 0.1]]);
    assert.deepEqual(draw(speed).map(([, solid]) => solid), [1, 1]);
});

test('a part that is off draws none of its pictures and takes no click, and the parts beside it keep their places', async () => {
    const { game, where, draw, row } = await startGame({ mine: { off: true, solid: 50, place: KIT.place } });
    const [speed, mine, gold] = row('NITRO', 'MINE', 'GOLD_BOX');
    const added = game.dot(0, 0, 10, 10, 0, 0);
    mine.add(added);
    assert.deepEqual([mine.seen(), added.par, draw(mine)], [true, mine, []]);
    // the rectangle the game copies to know where the button is clicked
    assert.deepEqual(where(mine), [-1, -1, 0, 0]);
    // the row still lays it out as any other
    assert.deepEqual([mine.x, mine.y, mine.w, mine.h], [1606, 978, 44, 44]);
    assert.deepEqual([where(speed), where(gold)], [[1556, 978, 44, 44], [1656, 978, 44, 44]]);
    assert.deepEqual([draw(speed).length, draw(gold).length], [2, 2]);
    // in the middle of others, as on the battle screen
    const all = new game.Pic();
    for (const button of [speed, mine, gold]) all.add(button);
    assert.deepEqual(draw(all).map(([one]) => one), [all, speed, child(speed), gold, child(gold)]);
});

test("the player's own health bar: its place in the normal layout only, its size, solid and off in both", async () => {
    const place = { at: 'bottom', x: 0, y: -140, size: 130 };
    const { game, hooked, where, draw } = await startGame({ health: { place, solid: 50 } });
    assert.deepEqual(hooked, ['hud-health']);
    const [bar, centred] = [game.health(false), game.health(true)];
    // from the middle of the bottom edge, 140 up
    assert.deepEqual(where(bar), [763.7, 929.6, 392.6, 10.4]);
    game.size.now = 1.5;
    assert.deepEqual(where(bar), [665.55, 854.4, 588.9, 15.6]);
    game.size.now = 1;
    // here it follows the tank, 12 over it: the game's own place, wherever that is now, and its size grows from the tank's point
    Object.assign(centred, { x: 700, y: 388, ax: 800, ay: 400 });
    assert.deepEqual([where(centred), own(centred).sort()], [[670, 384.4, 260, 7.8], ['add', 'solid', 'where']]);
    Object.assign(centred, { x: 100, y: 188, ax: 200, ay: 200 });
    game.size.now = 1.5;
    assert.deepEqual(where(centred), [5, 176.6, 390, 11.7]);
    // at the game's size the bar has no place of ours there
    const same = await startGame({ health: { place: { ...place, size: 100 }, solid: 50 } });
    assert.deepEqual(own(same.game.health(true)).sort(), ['add', 'solid']);
    // ... also when another part that goes with the tank has another size
    const beside = await startGame({ health: { place: { ...place, size: 100 }, solid: 50 }, reload: { place } });
    assert.deepEqual([own(beside.game.health(true)).sort(), own(beside.game.reload(1)).sort()], [['add', 'solid'], ['add', 'where']]);
    for (const one of [bar, centred]) assert.deepEqual(draw(one).map(([, solid]) => solid), [0.5]);
    // the game hides the bar until its tank is there, and that is still the game's
    assert.deepEqual([bar.seen(), bar.par.kids.l.length, child(bar.par) === bar], [false, 1, true]);
    const off = await startGame({ health: { off: true } });
    for (const centredToo of [false, true]) assert.deepEqual(off.draw(off.game.health(centredToo)), []);
});

test('the reload bar: moved, sized, faded and off as the health bar, in both layouts', async () => {
    const place = { at: 'bottom', x: 0, y: -140, size: 130 };
    const { game, hooked, where, draw, warnings } = await startGame({ reload: { place, solid: 50 } });
    assert.deepEqual(hooked, ['hud-reload']);
    // (0 and 2 are the normal layout, 1 the centred one)
    for (const sort of [0, 2]) assert.deepEqual(where(game.reload(sort)), [763.7, 929.6, 392.6, 10.4]);
    const centred = game.reload(1);
    Object.assign(centred, { x: 700, y: 400, ax: 800, ay: 400 });
    assert.deepEqual(where(centred), [670, 400, 260, 7.8]);
    for (const one of [game.reload(0), centred]) assert.deepEqual([draw(one).map(([, solid]) => solid), one.now], [[0.5], 0.6]);
    assert.deepEqual([own(game.health(false)), where(game.health(false)), warnings()], [[], [809, 1004, 302, 8], []]);
    const off = await startGame({ reload: { off: true } });
    for (const sort of [0, 1]) assert.deepEqual(off.draw(off.game.reload(sort)), []);
});

test("the reload bar's colours are its own: the yellow the game shares and the health bar's keep theirs", async () => {
    const colours = async (chosen) => {
        const { game, hooked, run, page } = await startGame({ reload: { colours: chosen } });
        assert.deepEqual([hooked, page.lines.warn.filter((line) => /reload bar/.test(line))], [['hud-reload-colour'], []]);
        assert.ok(!run.patchedCode.includes('__kaspHud'), 'nothing of ours runs for a colour');
        const [{ paint }, health] = [game.reload(0), game.health(false).paint];
        assert.deepEqual([game.shared().yel, health.fill, health.rest], ['#ffff00', '#33bbff', '#303030']);
        const engine = { gl: 1, use() {}, go() {} };
        const solids = [paint, health].map((one) => {
            game.drawn.length = 0;
            Object.assign(Object.create(Object.getPrototypeOf(one)), one).put.call(one, 1, 2, 3, 4, 5, 6, 0.5, engine, { scr: { w: () => 1, h: () => 1 } }, 7);
            return [...game.drawn].map((n) => Math.round(n * 1000) / 1000);
        });
        assert.deepEqual(solids[1], [0.5, 0.5]);
        // (its own method, when it has one, is on the paint itself)
        game.drawn.length = 0;
        paint.put(1, 2, 3, 4, 5, 6, 0.5, engine, { scr: { w: () => 1, h: () => 1 } }, 7);
        return [paint.fill, paint.rest, own(paint).length, [...game.drawn].map((n) => Math.round(n * 1000) / 1000)];
    };
    assert.deepEqual(await colours({ fill: '#ff4fd8', rest: '#2b1052' }), ['#ff4fd8', '#2b1052', 0, [0.5, 0.5]]);
    assert.deepEqual(await colours({ rest: '#2b1052' }), ['#ffff00', '#2b1052', 0, [0.5, 0.5]]);
    // (the empty part is drawn first)
    assert.deepEqual(await colours({ fill: '#ff4fd833' }), ['#ff4fd8', '#303030', 1, [0.5, 0.1]]);
    assert.deepEqual(await colours({ fill: '#ff4fd833', rest: '#2b105200' }), ['#ff4fd8', '#2b1052', 1, [0, 0.1]]);
});

const shownOf = (made, ...names) => names.map(([row, i]) => (made[row].l[i].setSeen(true), made[row].l[i]));
test('the active effects grow away from the side they are put on, however many run, in every window and at every interface size', async () => {
    const plain = await startGame(null);
    for (const [at, across, down] of [['bottom-left', 0, 1], ['left', 0, 0.5], ['top', 0.5, 0], ['right', 1, 0.5]]) {
        const { game, screen, where, hooked, warnings } = await startGame({ effects: { place: { at, x: across === 1 ? -24 : 24, y: -20, size: 150 } } });
        assert.deepEqual(hooked, ['hud-effects']);
        for (const [wide, high, size] of [[1920, 1080, 1], [1280, 720, 0.75], [2560, 1080, 1.5]]) {
            Object.assign(screen, { c: wide, d: high });
            game.size.now = size;
            for (const names of [[['over', 0]], [['over', 0], ['under', 0], ['under', 2]]]) {
                const made = game.effects(false, wide, high);
                const all = shownOf(made, ...names);
                made.frame();
                const boxes = all.map((one) => where(one.icon)).sort((a, b) => a[0] - b[0]);
                const share = 1.5 * size;
                const row = (37 * all.length - 5) * share;
                const left = (wide - row) * across + inFrom(wide, high, across) + (across === 1 ? -24 : 24) * size;
                const top = (high - 32 * share) * down - 20 * size;
                boxes.forEach((box, i) => {
                    const wanted = [left + 37 * i * share, top, 32 * share, 32 * share];
                    box.forEach((n, k) => assert.ok(Math.abs(n - wanted[k]) < 0.01, `${at}, ${wide}, ${size}, effect ${i} of ${all.length}: ${box} for ${wanted}`));
                });
                for (const { icon, arc } of all) assert.deepEqual(where(arc).map((n) => Math.round(n * 100)), [where(icon)[0] + share, where(icon)[1] + share, 30 * share, 30 * share].map((n) => Math.round(n * 100)));
            }
        }
        assert.deepEqual(warnings(), []);
    }
    // the game's own row
    const made = plain.game.effects(false, 1920, 1080);
    const all = shownOf(made, ['over', 0], ['over', 1], ['under', 0]);
    made.frame();
    assert.deepEqual(all.map((one) => plain.where(one.icon)).sort((a, b) => a[0] - b[0]), [[907, 967, 32, 32], [944, 967, 32, 32], [981, 967, 32, 32]]);
});

test("in the centred layout the effects' two rows stay the game's, and grow from the tank's point", async () => {
    const plain = await startGame(null);
    for (const at of ['left', 'bottom', 'right']) {
        const ours = await startGame({ effects: { place: { at, x: 24, y: -20, size: 150 } } });
        for (const size of [1, 1.25]) {
            const [made, theirs] = [ours, plain].map(({ game }) => {
                game.size.now = size;
                const one = game.effects(true, 1920, 1080);
                return { one, all: shownOf(one, ['over', 0], ['over', 1], ['under', 0]) };
            });
            for (const tank of [[700, 400], null]) {
                for (const { one } of [made, theirs]) {
                    one.tank = tank !== null;
                    one.frame();
                    if (tank !== null) one.go(...tank);
                }
                // (with no tank the game puts the lower row alone at the bottom)
                const [px, py] = tank ?? [960, 1080];
                const shown = tank === null ? [2] : [0, 1, 2];
                for (const i of shown) {
                    const [x, y, w, h] = plain.where(theirs.all[i].icon);
                    const wanted = [px + (x - px) * 1.5, py + (y - py) * 1.5, w * 1.5, h * 1.5];
                    ours.where(made.all[i].icon).forEach((n, k) => assert.ok(Math.abs(n - wanted[k]) < 0.01, `${at} ${size} ${i} ${tank}`));
                }
            }
        }
    }
    const same = await startGame({ effects: { place: { at: 'left', x: 24, y: 0, size: 100 } } });
    const [one] = shownOf(same.game.effects(true, 1920, 1080), ['over', 0]);
    assert.deepEqual([own(one.icon), own(one.arc)], [[], []]);
});

test('a fainter effect counts once while the game makes it blink, and one that is off draws nothing', async () => {
    const { game, draw } = await startGame({ effects: { solid: 50 } });
    const made = game.effects(false, 1920, 1080);
    const [one] = shownOf(made, ['over', 0]);
    made.frame();
    const solids = () => draw(made.box).filter(([picture]) => picture !== made.box && picture !== one).map(([, solid]) => solid);
    assert.deepEqual(solids(), [0.5, 0.5]);
    for (const share of [0.4, 0.8]) {
        one.share = share;
        one.tick();
        assert.deepEqual([solids(), one.solid()], [[share / 2, share / 2], 1]);
    }
    const off = await startGame({ effects: { off: true } });
    const gone = off.game.effects(false, 1920, 1080);
    const [hidden] = shownOf(gone, ['over', 0]);
    gone.frame();
    assert.deepEqual([off.hooked, off.draw(gone.box).map(([picture]) => picture)], [['hud-effects'], [gone.box].filter((box) => box !== hidden)]);
});

test("the rings of the effects that help and of those that harm, each in its colour, and a disc over a picture keeps the game's", async () => {
    const { game, hooked, warnings } = await startGame({ effects: { colours: { ring: '#00ff00', harm: '#0000ff80' } } });
    assert.deepEqual(hooked, ['hud-effects']);
    const made = game.effects(false, 1920, 1080);
    const rings = (list) => [...list.l].map(({ arc }) => Object.values(arc.full).map((n) => Math.round(n * 100) / 100));
    const [green, blue, white] = [[0, 1, 0, 1], [0, 0, 1, 0.5], [1, 1, 1, 1]];
    assert.deepEqual([rings(made.over), rings(made.under)], [[green, green], [blue, blue, white]]);
    // the two colours all the effects share are as they were, and a colour alone changes only its own
    assert.deepEqual([Object.values(game.white), Object.values(game.red)], [white, [1, 0.2, 0.314, 1]]);
    assert.deepEqual([own(made.over.l[0].icon), warnings()], [[], []]);
    const one = (await startGame({ effects: { colours: { harm: '#0000ff' } } })).game.effects(false, 1920, 1080);
    assert.deepEqual([rings(one.over), rings(one.under)[0]], [[white, white], [0, 0, 1, 1]]);
});

test("two bars and effects that are written another way: what cannot be changed stays the game's, said once each", async () => {
    const place = { at: 'left', x: 24, y: 0, size: 150 };
    const parts = { reload: { place, colours: { fill: '#ff4fd880' } }, effects: { place } };
    const lost = async (from, to) => {
        const page = await openPage({ kasp_hud: layout(parts) });
        assert.ok(GAME.includes(from), from);
        const { hooked, patchedCode } = await page.giveBundle(NAME, GAME.replace(from, to));
        return [hooked.filter((name) => name.startsWith('hud-')), page.lines.warn.filter((line) => /reload bar|active effects|goes with the tank/.test(line)).length, patchedCode.includes('Object.assign(new Paint')];
    };
    const all = ['hud-reload', 'hud-effects', 'hud-reload-colour'];
    assert.deepEqual(await lost('sortOf(t).order){case 0:case 2:', 'sortOf(t).order){case 2:case 0:'), [['hud-effects'], 2, false]);
    assert.deepEqual(await lost('u.load(n),top(t).show(u)', 'top(t).show(u),u.load(n)'), [['hud-effects', 'hud-reload-colour'], 1, true]);
    assert.deepEqual(await lost('_.go(a)}', '_.go(t)}'), [all, 1, false]);
    // the row's start, its call, the pictures of one, and where they are made: with one of them not there none is touched
    for (const [from, to] of [['return-i/2}(0,r)', 'return-i/3}(0,r)'], ['both(i.under,i.over)', 'both(i.over,i.under,1)'], ['this.arc.at(t+1,n+1,.5)', 'this.arc.at(t+2,n+2,.5)'], ['about(t,s).blinks);o.setSeen(!1);', 'about(t,s).blinks);o.setSeen(!0);']]) {
        assert.deepEqual(await lost(from, to), [['hud-reload', 'hud-reload-colour'], 1, true], from);
    }
    // the tank's point: only the size in the centred layout needs it
    const noPoint = ['n.px()+(this.u-1)', 'n.px()+(this.u-2)'];
    assert.deepEqual(await lost(...noPoint), [all, 1, true]);
    // ... so without such a size it is not even looked for, and a row that is not there does not start from a side
    const same = { place: { ...place, size: 100 } };
    for (const [chosen, hooks] of [[{ reload: same, effects: same }, ['hud-reload', 'hud-effects']], [{ reload: { place, off: true }, effects: { place, off: true } }, ['hud-reload', 'hud-effects']], [{ radar: { place } }, ['hud-radar']]]) {
        const page = await openPage({ kasp_hud: layout(chosen) });
        const { hooked, patchedCode } = await page.giveBundle(NAME, GAME.replace(...noPoint));
        assert.deepEqual([hooked.filter((name) => name.startsWith('hud-')), page.lines.warn.filter((line) => /goes with the tank/.test(line))], [hooks, []]);
        assert.equal(patchedCode.includes('return t?0:-i/2}(t,r)'), chosen.effects === same);
    }
});

test("the player's own health bar's colours are numbers in the game's code, never the team colours", async () => {
    const colours = async (chosen) => {
        const { game, hooked, run, where } = await startGame({ health: { colours: chosen } });
        assert.deepEqual(hooked, ['hud-health-colour']);
        assert.ok(!run.patchedCode.includes('__kaspHud'), 'nothing of ours runs for a colour');
        const [bar, team] = [game.health(false), new game.Team()];
        assert.deepEqual([own(bar), where(bar)], [[], [809, 1004, 302, 8]]);
        assert.deepEqual([team.a, team.b, team.d], ['#33bbff', '#303030', '#ff6666']);
        return [bar.paint.fill, bar.paint.rest, game.health(true).paint.fill];
    };
    assert.deepEqual(await colours({ fill: '#ff4fd8', rest: '#2B1052' }), ['#ff4fd8', '#2b1052', '#ff4fd8']);
    assert.deepEqual(await colours({ rest: '#2b1052' }), ['#33bbff', '#2b1052', '#33bbff']);
});

test("the player's own health bar's see-through colours: a paint of its own, and every other bar keeps the game's", async () => {
    const said = (page) => page.lines.warn.filter((line) => line.includes('health bar'));
    const painted = async (colours) => {
        const { game, hooked, run, page } = await startGame({ health: { colours } });
        assert.deepEqual([hooked, said(page)], [['hud-health-colour'], []]);
        assert.ok(!run.patchedCode.includes('__kaspHud'), 'nothing of ours runs for a colour');
        const { paint } = game.health(false);
        const engine = { gl: 1, use() {}, go() {} };
        const solids = (one) => {
            game.drawn.length = 0;
            one.put(1, 2, 3, 4, 5, 6, 0.5, engine, { scr: { w: () => 1, h: () => 1 } }, 7);
            return [...game.drawn].map((n) => Math.round(n * 1000) / 1000);
        };
        // (the empty part is drawn first, under the bar; the part is at 50%)
        return [solids(paint), own(paint), solids(Object.create(Object.getPrototypeOf(paint), { prog: { value: paint.prog }, fill: { value: {} }, rest: { value: {} } }))];
    };
    assert.deepEqual(await painted({ fill: '#ff4fd833', rest: '#2b105200' }), [[0, 0.1], ['put'], [0.5, 0.5]]);
    assert.deepEqual(await painted({ rest: '#30303033' }), [[0.1, 0.5], ['put'], [0.5, 0.5]]);
    assert.deepEqual(await painted({ fill: '#ff4fd8' }), [[0.5, 0.5], [], [0.5, 0.5]]);
    // painted another way in this build: its colours still go in, and it is said
    const page = await openPage({ kasp_hud: layout({ health: { colours: { fill: '#ff4fd833' } } }) });
    assert.ok(GAME.includes('_.go(a)}'));
    const { hooked, patchedCode } = await page.giveBundle(NAME, GAME.replace('_.go(a)}', '_.go(t)}'));
    assert.deepEqual([hooked.includes('hud-health-colour'), patchedCode.includes('Object.assign(new Paint'), patchedCode.includes(`this.fi=C(${0xff4fd8})`), said(page).length], [true, false, true, 1]);
});

// The score's pictures by our names for its parts, the one as big as the whole part first (the clock has a size of its own).
const piecesOf = ({ l, r, c }) => ({
    scoreBlue: [l.back, l.num, l.mode, l.blink], barBlue: [l.barBack, l.done], clock: [c.mm, c.ss, c.left].filter((one) => one !== undefined),
    barRed: [r.barBack, r.done], scoreRed: [r.back, r.num, r.mode, r.blink],
});
const SCORE_PARTS = ['scoreBlue', 'barBlue', 'clock', 'barRed', 'scoreRed'];

test("a part of the score: all its pictures move and grow as one, at every point and interface size, and the others stay the game's", async () => {
    const plain = await startGame(null);
    for (const part of SCORE_PARTS) {
        for (const [at, across, down] of [['top-left', 0, 0], ['top', 0.5, 0], ['middle', 0.5, 0.5], ['bottom-right', 1, 1]]) {
            const { game, screen, where, hooked, warnings } = await startGame({ [part]: { place: { at, x: 30, y: -20, size: 150 } } });
            assert.deepEqual(hooked, ['hud-score']);
            for (const [wide, high, size] of [[1920, 1080, 1], [1920, 1080, 1.3], [1280, 720, 0.8]]) {
                for (const one of [plain, { game, screen }]) {
                    Object.assign(one.screen, { c: wide, d: high });
                    one.game.size.now = size;
                }
                for (const timed of [true, false]) {
                    const [ours, theirs] = [game, plain.game].map((one) => piecesOf(one.score(timed, true, wide / 2)));
                    for (const other of SCORE_PARTS.filter((name) => name !== part)) {
                        assert.deepEqual([ours[other].flatMap(own), ours[other].map(where)], [[], theirs[other].map(plain.where)], other);
                    }
                    // the whole part as the game has it: its first picture, or the clock's own box round the middle
                    const [x, y, w, h] = part === 'clock' ? [wide / 2 - 32 * size, 16 * size, 64 * size, 30 * size] : plain.where(theirs[part][0]);
                    const [left, top] = [wide * across + 30 * size - w * 1.5 * across, high * down - 20 * size - h * 1.5 * down];
                    ours[part].forEach((picture, i) => {
                        const was = plain.where(theirs[part][i]);
                        const wanted = [left + (was[0] - x) * 1.5, top + (was[1] - y) * 1.5, was[2] * 1.5, was[3] * 1.5];
                        where(picture).forEach((n, k) => assert.ok(Math.abs(n - wanted[k]) < 0.01, `${part}, picture ${i}, ${at}, ${size}: ${where(picture)} for ${wanted}`));
                    });
                }
            }
            assert.deepEqual(warnings(), []);
        }
    }
});

test('the clock stands still while its digits change, with two texts and with one', async () => {
    const { game, where } = await startGame({ clock: { place: { at: 'bottom-right', x: -24, y: -24, size: 200 } } });
    const { c: time } = game.score(true, false, 960);
    // the colon ends the first text, 3 right of the middle; twice as big it is 6 from the box's middle, 1768 to 1896
    const colon = () => [where(time.mm), where(time.ss)].map(([x, y, w], i) => [i === 0 ? x + w : x, y]);
    assert.deepEqual(colon(), [[1838, 996], [1838, 996]]);
    // the game keeps their tops, a digit is thinner and lower than another
    for (const [text, w, h] of [[time.mm, 24, 29], [time.ss, 31, 27]]) Object.assign(text, { w, h });
    time.mm.x = 963 - 24;
    assert.deepEqual(colon(), [[1838, 996], [1838, 996]]);
    const { c: count } = game.score(false, false, 960);
    const middle = () => where(count.left)[0] + where(count.left)[2] / 2;
    assert.deepEqual([middle(), where(count.left)[1]], [1832, 996]);
    Object.assign(count.left, { w: 14, h: 29, x: 953 });
    assert.deepEqual([middle(), where(count.left)[1]], [1832, 996]);
});

test("a part of the score that is fainter keeps the game's own fading, and one that is off is not drawn at all", async () => {
    const { game, draw, where } = await startGame({ scoreBlue: { solid: 50 }, barRed: { off: true }, clock: { off: true } });
    const made = game.score(true, true, 960);
    const pieces = piecesOf(made);
    const levels = (name) => pieces[name].map((one) => one.solid());
    // the sign that blinks is written by the game at each frame
    assert.deepEqual(levels('scoreBlue'), [0.5, 0.5, 0.5, 0]);
    made.l.blink.setSolid(0.4);
    made.l.num.setSolid(0.5);
    assert.deepEqual([levels('scoreBlue'), levels('barBlue'), levels('scoreRed')], [[0.5, 0.25, 0.5, 0.2], [1, 1], [1, 1, 1, 0]]);
    // (a picture of the batch is drawn there, the rest here)
    game.batch.calls.length = 0;
    const seen = draw(made.hud.top).map(([one]) => one);
    assert.deepEqual([seen.includes(made.l.done), seen.includes(made.r.num), game.batch.calls.length], [true, true, 4]);
    for (const one of [...pieces.barRed, ...pieces.clock]) assert.deepEqual([seen.includes(one), where(one)], [false, [-1, -1, 0, 0]]);
    // a mode with no sign that blinks
    const calm = game.score(true, false, 960);
    assert.deepEqual([calm.l.blink, calm.l.back.solid(), calm.hud.top.kids.l.length], [null, 0.5, 12]);
});

test('only the parts of the score he changed are handed over, and one that cannot be found leaves the game its own', async () => {
    const { run } = await startGame({ barRed: { solid: 50 } });
    assert.equal(run.patchedCode.split('__kaspHud').length - 1, 1);
    assert.ok(run.patchedCode.includes('P(Score).put=function(t){window.__kaspHud.score("barRed",[this.r.barBack,this.r.done]);this.l.put(t)'));
    const lost = async (parts, from, to) => {
        const page = await openPage({ kasp_hud: layout(parts) });
        assert.ok(GAME.includes(from), from);
        const { hooked } = await page.giveBundle(NAME, GAME.replace(from, to));
        return [hooked.filter((name) => name.startsWith('hud-')), page.lines.warn.filter((line) => /hud-score hook/.test(line)).length];
    };
    const [bar, clock] = [{ barBlue: { solid: 50 } }, { clock: { solid: 50 } }];
    const [half, time, count] = [['null==n||t.show(n)', 'n&&t.show(n)'], ['t.hide(this.ss),this.end', 't.hide(this.ss);this.end'], ['P(Count).take=function(t){', 'P(Count).take=function(t,n){']];
    for (const [parts, change, went] of [[bar, half, false], [bar, time, true], [bar, count, true], [clock, half, true], [clock, time, false], [clock, count, false]]) {
        assert.deepEqual(await lost(parts, ...change), went ? [['hud-score'], 0] : [[], 1], `${Object.keys(parts)} ${change[0]}`);
    }
    assert.deepEqual(await lost({ ...bar, ...clock, radar: RADAR }, 'this.c.take(t)};', 'this.c.take(t,1)};'), [['hud-radar'], 1]);
});

test("the clock's texts in the player's colour, their dark edge as faint as they are, and no other text", async () => {
    for (const [colour, wanted, edge] of [['#ff0000', [1, 0, 0, 1], 0.6], ['#00ff0033', [0, 1, 0, 0.2], 0.12]]) {
        const { game, hooked, warnings } = await startGame({ clock: { colours: { text: colour } } });
        assert.deepEqual(hooked, ['hud-score']);
        for (const timed of [true, false]) {
            const pieces = piecesOf(game.score(timed, true, 960));
            assert.equal(pieces.clock.length, timed ? 2 : 1);
            for (const text of pieces.clock) assert.deepEqual([Object.values(text.col), Math.round(text.edge.o * 1000) / 1000], [wanted, edge], colour);
            assert.deepEqual([pieces.scoreBlue[1].col === game.blue, pieces.scoreRed[1].edge.o], [true, 0.6]);
        }
        assert.deepEqual([Object.values(game.blue), warnings()], [[0.75, 0.84, 1, 1], []]);
    }
});

test('the kill log hangs on its point at its size, as high as the lines that fit, in every window and at every interface size', async () => {
    const plain = await startGame(null);
    for (const [at, across, down] of [['top-left', 0, 0], ['middle', 0.5, 0.5], ['bottom-right', 1, 1]]) {
        const { game, screen, where, hooked, warnings } = await startGame({ log: { place: { at, x: 30, y: -20, size: 60 } } });
        assert.deepEqual(hooked, across === 1 ? ['hud-log'] : ['hud-log', 'hud-log-rows']);
        for (const [wide, high, size, lines] of [[1920, 1080, 1, 7], [1920, 1080, 1.5, 6], [1280, 720, 1, 6], [1280, 720, 0.75, 7], [2560, 1080, 1.25, 7], [400, 100, 1, 1]]) {
            Object.assign(screen, { c: wide, d: high });
            game.size.now = size;
            const log = game.log();
            // (the game does this at each new window size)
            log.fit(screen);
            const [w, h] = [0.28 * wide * 0.6, (lines * 35 - 13) * size * 0.6];
            const wanted = [(wide - w) * across + inFrom(wide, high, across) + 30 * size, (high - h) * down - 20 * size, w, 0.3 * high * 0.6];
            where(log).forEach((n, i) => assert.ok(Math.abs(n - wanted[i]) < 0.01, `${at}, ${wide}, ${size}, number ${i}: ${n} for ${wanted[i]}`));
        }
        assert.deepEqual(warnings(), []);
    }
    assert.deepEqual(plain.where(plain.game.log()), [1344, 216, 537.6, 324]);
});

test("the kill log's lines start at the left, stand in the middle or end at the right, by the point it hangs on", async () => {
    const starts = async (choice) => {
        const { game, draw } = await startGame({ log: choice });
        const log = game.log();
        for (const wide of [200, 320]) log.lines.ii({ wide });
        draw(log);
        return [...game.drawn].map(([, x, y]) => [x, y]);
    };
    const right = [[300, 0], [180, 35]];
    for (const [side, wanted] of [['left', [[0, 0], [0, 35]]], ['', [[150, 0], [90, 35]]], ['right', right]]) {
        for (const at of { left: ['top-left', 'left', 'bottom-left'], '': ['top', 'middle', 'bottom'], right: ['top-right', 'right', 'bottom-right'] }[side]) {
            assert.deepEqual(await starts({ place: { at, x: 0, y: 0, size: 100 } }), wanted, at);
        }
    }
    assert.deepEqual(await starts({ solid: 50 }), right);
    const off = { place: { at: 'left', x: 0, y: 0, size: 100 }, off: true };
    assert.deepEqual([await starts(off), (await startGame({ log: off })).hooked], [[], ['hud-log']]);
});

test('how solid the kill log is goes into its two shaders alone, and one that is off or whole has none of it', async () => {
    const lines = ['void main() { outColor0 = vec4(texel.rgb, v_fadeOutAlpha * texel.a); }', 'void main() { outColor0 = vec4(col.rgb, col.a * alpha * v_fadeOutAlpha); }'];
    const given = async (choice) => {
        const { game, hooked } = await startGame({ log: choice });
        return [hooked, [...game.shaders]];
    };
    assert.deepEqual(await given({ solid: 35 }), [['hud-log-solid'], lines.map((line) => line.replace('); }', ' * 0.35); }'))]);
    assert.deepEqual(await given({ solid: 100 }), [[], lines]);
    assert.deepEqual(await given({ solid: 35, off: true }), [['hud-log'], lines]);
    assert.deepEqual((await given({ solid: 35, place: { at: 'right', x: 0, y: 0, size: 100 } }))[0], ['hud-log', 'hud-log-solid']);
});

test("a kill log that is written another way: what cannot be changed stays the game's, said once each", async () => {
    const lost = async (from, to) => {
        const page = await openPage({ kasp_hud: layout({ log: { place: { at: 'left', x: 0, y: 0, size: 100 }, solid: 50 } }) });
        assert.ok(GAME.includes(from), from);
        const { hooked } = await page.giveBundle(NAME, GAME.replace(from, to));
        return [hooked.filter((name) => name.startsWith('hud-')), page.lines.warn.filter((line) => /hud-log[a-z-]* hook/.test(line)).length];
    };
    // (its lines stay at the right with it)
    assert.deepEqual(await lost('"logHudElement"', '"other"'), [['hud-log-solid'], 1]);
    assert.deepEqual(await lost('.024999999,!0),find', '.024999999,!1),find'), [['hud-log-solid'], 1]);
    assert.deepEqual(await lost('n+=35}while', 'n+=36}while'), [['hud-log', 'hud-log-solid'], 1]);
    assert.deepEqual(await lost('col.a * alpha * v_fadeOutAlpha', 'col.a * v_fadeOutAlpha'), [['hud-log', 'hud-log-rows'], 1]);
    // the same line in a second shader: which one is the log's cannot be told
    assert.deepEqual(await lost('var shaders=[', 'var shaders=["outColor0 = vec4(texel.rgb, v_fadeOutAlpha * texel.a);",'), [['hud-log', 'hud-log-rows'], 1]);
});

test('a part with no choice gets no edit, and a layout with none leaves the game file as it is', async () => {
    const one = await startGame({ radar: RADAR });
    assert.deepEqual(one.hooked, ['hud-radar']);
    // the same list as the status command prints
    assert.deepEqual([...one.page.page.__kaspInjector.hooks].filter((name) => name.startsWith('hud-')), ['hud-radar']);
    // the parts that are elements of the game's page are a style sheet's (hud-page.test.mjs): all of them changed is no edit either
    const place = { at: 'middle', x: 10, y: 20, size: 150, edge: true };
    const onPage = Object.fromEntries(['rank', 'name', 'xpBar', 'xpText', 'fullscreen', 'pause', 'table', 'fps', 'ping'].map((name) => [name, { place, solid: 40, colours: { text: '#ff4fd8', icon: '#ff4fd8', ground: '#ff4fd8', fill: '#ff4fd8' } }]));
    for (const text of [null, layout({}), layout(onPage), 'broken', '{"v":2,"parts":{"radar":{"off":true}}}']) {
        const { run, hooked, radar, where } = await startGame(text);
        assert.deepEqual(hooked, []);
        assert.ok(run.patchedCode.endsWith(GAME), text);
        assert.deepEqual(where(radar), [24, 100, 150, 150]);
    }
});

test('an error in one part puts it back at the game\'s place for good, says so once, and leaves the other parts alone', async () => {
    const { game, where, row, radar, warnings } = await startGame({ radar: RADAR, repair: KIT });
    // the whole part's place throws while its background is asked
    radar.bad = true;
    assert.deepEqual(where(child(radar)), [24, 100, 150, 150]);
    radar.bad = false;
    assert.deepEqual(where(radar), [24, 100, 150, 150]);
    const mark = game.dot(94, 170, 10, 10, 0, 0);
    radar.add(mark);
    assert.deepEqual([mark.par, own(mark)], [radar, []]);
    // the next battle's radar is not touched any more
    assert.deepEqual(own(game.radar().vis), []);
    assert.equal(warnings().length, 1);
    const [kit] = row('FIRST_AID');
    assert.deepEqual(where(kit), [1830, 657, 66, 66]);
    // a picture that cannot be walked is still added by the game
    const odd = game.dot(0, 0, 1, 1, 0, 0);
    odd.each = null;
    kit.add(odd);
    assert.deepEqual([odd.par, warnings().length], [kit, 2]);
});

test('a window of no size leaves the game its own numbers, and the part is moved again after it', async () => {
    const { game, screen, where, radar, warnings } = await startGame({ radar: RADAR });
    screen.c = NaN;
    assert.deepEqual(where(radar), [NaN, 100, 150, 150]);
    screen.c = 1920;
    game.size.now = 0;
    assert.deepEqual(where(radar).slice(2), [0, 0]);
    game.size.now = 1;
    assert.deepEqual(where(radar), [1791, 487.5, 105, 105]);
    assert.equal(warnings().length, 0);
});

test('game code that changed: that edit alone is left out, with one warning', async () => {
    const without = async (from, to) => {
        const page = await openPage({ kasp_hud: layout({ radar: RADAR, repair: KIT, health: { solid: 50, colours: { fill: '#ff4fd8' } } }) });
        assert.ok(GAME.includes(from), from);
        const { hooked } = await page.giveBundle(NAME, GAME.replace(from, to));
        return [hooked.filter((name) => name.startsWith('hud-')), page.lines.warn.filter((line) => /battle screen's|hud-[a-z-]+ hook/.test(line)).length];
    };
    for (const [from, to] of [['HudRectInfo(', 'Other('], ['.sc.put(t,this,n)', '.sc.put(this,t,n)'], ['n.drop(t),this', 'this'], ['.each(t)}while', '.each(n)}while'], ['s.seen()&&', ''], ['this.so=t', 'this.so=1*t']]) {
        assert.deepEqual(await without(from, to), [['hud-health-colour'], 1], from);
    }
    assert.deepEqual(await without('"radarVisual"', '"other"'), [['hud-supplies', 'hud-health', 'hud-health-colour'], 1]);
    assert.deepEqual(await without('Invalid supply type ', 'Other '), [['hud-radar', 'hud-health', 'hud-health-colour'], 1]);
    // the bar is made another way: its colours still go in
    assert.deepEqual(await without('.at(Qb,.5,1)', '.at(Qb,1,1)'), [['hud-radar', 'hud-supplies', 'hud-health-colour'], 1]);
    // each of the buttons made in a place of its own is left out alone
    const buttons = { nuclear: KIT, emoji: KIT, overdrive: KIT };
    const lost = async (from, to) => {
        const page = await openPage({ kasp_hud: layout(buttons) });
        assert.ok(GAME.includes(from), from);
        const { hooked } = await page.giveBundle(NAME, GAME.replace(from, to));
        return [hooked.filter((name) => name.startsWith('hud-')), page.lines.warn.filter((line) => /hud-[a-z-]+ hook/.test(line)).length];
    };
    assert.deepEqual(await lost('n.wait(),n.setSeen', 'n.wait(1),n.setSeen'), [['hud-supplies', 'hud-emoji', 'hud-overdrive'], 1]);
    assert.deepEqual(await lost('Invalid supply type ', 'Other '), [['hud-emoji', 'hud-overdrive'], 1]);
    assert.deepEqual(await lost('"emojiCooldownElement"', '"other"'), [['hud-supplies', 'hud-nuclear', 'hud-overdrive'], 1]);
    assert.deepEqual(await lost('new Row(t.centred,_,h,', 'new Row(t.centred,h,_,'), [['hud-supplies', 'hud-nuclear', 'hud-overdrive'], 1]);
    assert.deepEqual(await lost('this.st.on(1);', 'this.st.on(3);'), [['hud-supplies', 'hud-nuclear', 'hud-emoji'], 1]);
    // the bar has other colours: neither
    assert.deepEqual(await without('this.fi=C(3390463)', 'this.fi=C(3390464)'), [['hud-radar', 'hud-supplies'], 2]);
});

const folder = path.join(ROOT, 'scripts', 'game-update-check', 'bundles');
const files = fs.existsSync(folder) ? fs.readdirSync(folder).filter((name) => name.endsWith('.js')) : [];
test('every name and every place is found in every saved game file', { skip: files.length === 0 ? 'no saved game file' : false }, async () => {
    const contents = "export * from './src/hud_parts'; export * from './src/hud_score'; export * from './src/hud_log'; export * from './src/hud_tank'; export { findHudLooks } from './src/hud_buttons'; export * from './src/hud_pictures'; export { findShape } from './src/patch_search';";
    const built = await build({ stdin: { contents, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', write: false });
    const hud = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
    for (const file of files) {
        const code = fs.readFileSync(path.join(folder, file), 'utf8');
        const warnings = [];
        const names = hud.findHudNames(code, (line) => warnings.push(line));
        const warn = (line) => warnings.push(line);
        const edits = [hud.patchHudRadar(code, warn), hud.patchHudSupplies(code, warn), hud.patchHudHealth(code, warn), hud.patchHudNuclear(code, warn), hud.patchHudOverdrive(code, warn)];
        // the score's five parts: 4 pictures, 2, the clock's 3 fields, 2 and 4, all the score's own
        const [score, ...others] = hud.patchHudScore(code, new Set(hud.HUD_SCORE), warn);
        assert.deepEqual([others.length, score.length, /=function\(t\)\{$/.test(code.slice(0, score.at))], [0, 0, true], file);
        assert.deepEqual([...score.text.matchAll(/score\("(\w+)",\[((?:this(?:\.[\w$]+){2},?)+)\]\);/g)].map(([, name, fields]) => [name, new Set(fields.split(',')).size]), [['scoreBlue', 4], ['barBlue', 2], ['clock', 3], ['barRed', 2], ['scoreRed', 4]], file);
        // the kill log: where it is added, its lines' start, its two shaders; the score's four grounds
        const log = { place: { at: 'left', x: 0, y: 0, size: 100 }, solid: 50 };
        const logs = [hud.patchHudLog(code, log, warn), hud.patchHudLogRows(code, log, warn), hud.patchHudLogSolid(code, log, warn)];
        assert.deepEqual(logs.map((one) => one?.length), [1, 1, 2], file);
        assert.deepEqual(logs.flat().map(({ at, length, text }) => text.replace(code.slice(at, at + length), '')), ['window.__kaspHud.part("log",)', '0*()', ' * 0.50', ' * 0.50'], file);
        const grounds = hud.patchHudScoreGrounds(code, new Map(['scoreBlue', 'barBlue', 'barRed', 'scoreRed'].map((name) => [name, { colours: { ground: '#ff4fd880' } }])), warn);
        assert.deepEqual(grounds.map(({ text }) => /ground\("(\w+)"/.exec(text)[1]), ['barBlue', 'scoreBlue', 'barRed', 'scoreRed'], file);
        // the reload bar and the effects, whose row starts from a side; the tank's point
        const tank = { place: { at: 'left', x: 0, y: 0, size: 150 } };
        edits.push(hud.patchHudReload(code, warn), hud.patchHudEffects(code, { place: { ...tank.place, at: 'bottom' } }, warn));
        const [call, one, start] = hud.patchHudEffects(code, tank, warn);
        assert.match(call.text, /^window\.__kaspHud\.effect\([\w$]+\.[\w$]+,[\w$]+\.[\w$]+,t\.[\w$]+,[\w$]+\.[\w$]+\(\)\);$/, file);
        assert.deepEqual([one, start].map(({ at, length, text }) => [code.slice(at, at + length), text]), [['0', '1'], ['return-i/2}(0,r)', 'return t?0:-i/2}(t,r)']], file);
        const [yellow] = hud.patchHudReloadColours(code, { fill: '#ff4fd8' }, warn);
        assert.match(yellow.text, /^new [\w$]+\(t\.[\w$]+\(\)\.[\w$]+\(\),[\w$]+\(16732120\),[\w$]+\(3158064\),[\w$]+\(\)\)$/, file);
        assert.match(hud.patchHudReloadColours(code, { rest: '#2b105280' }, warn)[0].text, /^Object\.assign\(new [\w$]+\(.*\),\{[\w$]+:function\(.*\}\}\)$/, file);
        const point = hud.findHudPoint(code, new Map([['reload', tank]]), warn);
        assert.ok(code.includes(`.${point.x}=this.${point.x},`) && code.includes(`.${point.y}=this.${point.y}`), file);
        // (not even looked for when no part needs it)
        const never = (line) => assert.fail(line);
        assert.equal(hud.findHudPoint('', new Map([['radar', tank], ['health', { solid: 50 }], ['effects', { place: { ...tank.place, size: 100 } }]]), never), null);
        assert.equal(hud.findHudPoint('', new Map([['reload', { ...tank, off: true }]]), never), null);
        // (a row that is not there starts nowhere)
        assert.equal(hud.patchHudEffects(code, { ...tank, off: true }, warn).length, 1);
        // (in the game since December 2026)
        if (code.includes('"emojiCooldownElement"')) edits.push(hud.patchHudEmoji(code, warn));
        // what hangs on the buttons, all of it asked for (the emoji button is not in the older files)
        const every = Object.fromEntries(['key', 'letter', 'count', 'wait', 'ring', 'rest', 'percent', 'icon', 'ground'].map((name) => [name, '#ff4fd880']));
        const asked = ['repair', 'nuclear', 'grenade', 'overdrive', ...(edits.length === 8 ? ['emoji'] : [])];
        const looks = hud.findHudLooks(code, new Map(asked.map((name) => [name, { colours: every }])), warn);
        assert.deepEqual([...looks.on.keys()].sort(), ['flag', 'nuclear', 'overdrive', 'ring', 'supply', ...(edits.length === 8 ? ['emoji'] : [])].sort(), file);
        for (const field of ['edge', 'arc', 'roundBox', 'batch']) assert.notEqual(looks.colours[field], null, `${file} ${field}`);
        // the pictures: the sheet, both devices' icons and the ground; the emoji button's three; the overdrive's ground
        const recoloured = new Map([...asked, 'turret', 'hull'].map((name) => [name, { colours: every }]));
        assert.match(hud.findHudImage(code, warn), /^[\w$]+$/, file);
        const painted = [hud.patchHudRowPictures(code, recoloured, warn), hud.patchHudEmojiPictures(code, recoloured, warn), hud.patchHudOverdriveGround(code, recoloured, warn)];
        assert.deepEqual(painted.map((one) => one?.length ?? 0), [4, edits.length === 8 ? 3 : 0, 1], file);
        for (const { at, length, text } of painted.flatMap((one) => one ?? [])) {
            const had = code.slice(at, at + length);
            assert.ok(/^[\w$]+(\(\))?(\.[\w$]+\(\))*$/.test(had) && text.includes(had) && text.includes('window.__kaspHudPictures.'), `${had} => ${text}`);
        }
        // the effects' pictures, the player's own row only, and the kill log's sheet with the weapons' names
        const signs = new Map([['effects', { colours: { ground: '#ff4fd8' } }], ['log', { colours: { mark: '#ff4fd8' } }]]);
        const [[behind], [marks]] = [hud.patchHudEffectsGround(code, signs, warn), hud.patchHudLogMarks(code, signs, warn)];
        const steps = 'function\\(t\\)\\{return t\\.[\\w$]+\\(\\)\\},function\\(t\\)\\{return [\\w$]+\\.[\\w$]+\\(t\\)\\}';
        assert.match(behind.text, new RegExp(`^window\\.__kaspHudPictures\\.effect\\([\\w$]+\\.[\\w$]+\\(\\),${steps}\\)$`), file);
        assert.match(marks.text, new RegExp(`^window\\.__kaspHudPictures\\.marks\\([\\w$]+\\(\\)\\.[\\w$]+\\([\\w$]+\\(\\)\\),${steps},t,\\["railgun","gauss",.*"demoman"\\]\\)$`), file);
        assert.ok(!/standart|premium|neutral|player_|blue|red_/.test(marks.text), file);
        // the remove method is written once, as the add one
        assert.equal(code.split(`.${names.remove}=`).length, 2, `${file} ${names.remove}`);
        assert.equal(hud.findHudLooks(code, new Map([['mine', { solid: 50 }], ['repair', { off: true, colours: every }], ['health', { colours: { fill: '#ff4fd8' } }]]), warn).on.size, 0);
        const colours = hud.patchHudHealthColours(code, { fill: '#ff4fd8', rest: '#2b1052' }, warn);
        const faint = hud.patchHudHealthColours(code, { rest: '#2b105280' }, warn);
        assert.match(faint[1].text, /^Object\.assign\(new [\w$]+\(.*\),\{[\w$]+:function\(.*\}\}\)$/, file);
        assert.deepEqual(faint.map(({ at, length }) => code.slice(at, at + length).slice(0, 4)), ['(315', 'new '], file);
        assert.deepEqual(warnings, [], file);
        // the game's own rule for the parts on its left and right sides (sideOf, src/hud_choices.ts): a new one would put a moved part beside its place
        assert.ok(hud.findShape(code, '«wide»=«high»*Math.min(«shape»,16/9),«rest»=«all»-«wide»,«side»=«rest»/2;i.«left»(«side»+«share»*«wide»+(«rest»+«more»)*«off»),'), `${file} sides`);
        // each of these methods is written once for all the battle's pictures, so a picture's own one hides the only one there is
        for (const method of [names.place, names.add, names.each, names.draw]) assert.equal(code.split(`.${method}=`).length, 2, `${file} ${method}`);
        // how solid a picture is has a few kinds of its own, and the drawing reads it by this name
        assert.ok(code.includes(`(1,1,1,this.${names.solid}())`), `${file} ${names.solid}`);
        assert.deepEqual(edits.map((one) => one.length), edits.map(() => 1), file);
        for (const [{ at, length, text }] of edits) if (length > 0) assert.ok([`,${code.slice(at, at + length)}`, `(${code.slice(at, at + length)})`].some((given) => text.includes(given)), text);
        assert.deepEqual(colours.map(({ at, length, text }) => [code.slice(at, at + length), text]), [['(3390463)', `(${0xff4fd8})`], ['(3158064)', `(${0x2b1052})`]], file);
    }
});
