'use strict';
const TAU=Math.PI*2, PI=Math.PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function seeded(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function draw(g,k,x,y,size=1,flip=false,turn=0){
 const c=typeof k==='string'?art[k]:k;
 g.save();g.translate(Math.round(x),Math.round(y));if(turn)g.rotate(turn);if(flip)g.scale(-1,1);
 const w=Math.round(c.width*size),h=Math.round(c.height*size);g.drawImage(c,-Math.floor(w/2),-Math.floor(h/2),w,h);g.restore()
}
function box(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
function line(g,x,y,u,v,c,s=1){g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=s;g.strokeStyle=c;g.stroke()}
function oval(g,x,y,w,h,c,stroke=0){g.beginPath();g.ellipse(x,y,w,h,0,0,TAU);if(stroke){g.lineWidth=stroke;g.strokeStyle=c;g.stroke()}else{g.fillStyle=c;g.fill()}}
function glow(g,x,y,r,c,alpha=1,sy=1){
 g.save();g.translate(x,y);g.scale(1,sy);g.globalAlpha*=alpha;
 let grad=g.createRadialGradient(0,0,0,0,0,r);grad.addColorStop(0,c);grad.addColorStop(.38,c+'85');grad.addColorStop(1,c+'00');g.fillStyle=grad;g.fillRect(-r,-r,2*r,2*r);g.restore()
}
function diamond(g,x,y,r,color){for(let i=-r;i<=r;i++)box(g,x-r+Math.abs(i),y+i,2*(r-Math.abs(i))+1,1,color)}
function worldImage(W,H,ox,oy,seed,zone){
 const c=newCanvas(W+ox*2,H+oy*2),g=c.getContext('2d');g.imageSmoothingEnabled=false;
 const rand=seeded(seed),n=(a,b)=>Math.floor(rand()*(b-a+1))+a,pick=a=>a[n(0,a.length-1)];
 const B=(x,y,w,h,c)=>box(g,x,y,w,h,c);
 const torches=[],sparks=[];
 const ink='#090919',violet=zone===1, red=zone===2, base=red?[47,28,46]:violet?[23,38,58]:[32,33,59];
 const shade=(l)=>'rgb('+base.map((v,i)=>v+Math.round(l*(.82+i*.2))).join(',')+')';
 g.translate(ox,oy);
 B(-ox,-oy,c.width,c.height,ink);
 function rock(x,y,w,h,br,solid=false){
   const col=shade(br);
   B(x,y,w,h,shade(br-14));B(x+1,y+1,w-2,h-2,col);
   B(x+2,y+1,w-4,1,shade(br+6));B(x+1,y+2,1,h-5,shade(br+3));
   B(x+w-2,y+2,1,h-3,shade(br-5));B(x+1,y+h-3,w-2,2,shade(br-6));
   for(let k=0;k<(w*h/39);k++){
     let u=n(2,w-5),v=n(2,h-4);B(x+u,y+v,n(1,4),n(1,2),shade(br+n(-4,3)));
   }
   for(let k=0;k<(solid?2:1);k++)if(rand()<.36){
     let u=n(3,w-5),v=n(0,1)?1:h-3;let dir=v===1?1:-1;
     for(let i=n(2,7);i>0;i--){B(x+u,y+v,1,1,shade(br-11));B(x+u+1,y+v,1,1,shade(br+3));u+=n(-1,1);v+=dir}
   }
   for(let k=0;k<4;k++)if(rand()<.48){
    let u=x+((k%2)?w-3:0),v=y+(k>=2?h-2:0);B(u,v,n(1,3),n(1,2),shade(br-14))
   }
 }
 function chain(x,y,len,step){
   for(let i=0;i<len;i++){let a=x+i*step,b=y+i*5;
    B(a-3,b-3,7,8,'#060611');B(a-2,b-2,5,6,'#232137');B(a-1,b-1,3,4,'#070715');B(a,b-4,2,5,'#16162c');B(a-2,b-2,2,1,'#34314c')}
 }
 function plant(x,y,len){
   let u=0;
   const cols=red?['#411934','#692345','#a54252','#cc5c5e']:violet?['#152842','#20435d','#276886','#5eadb3']:['#10243a','#163f48','#21615b','#3b8971'];
   for(let i=0;i<len;i++){
     if(!n(0,3))u+=n(-1,1);
     B(x+u,y+i,2,2,cols[0]);
     if(n(0,2)>0){
       const a=x+u+(n(0,1)?-2:1),b=y+i;
       B(a,b,3,3,cols[0]);B(a+1,b+2,1,2,cols[0]);B(a,b,3,1,cols[1]);B(a+1,b+1,2,1,cols[n(1,2)]);B(a,b,2,1,cols[n(1,3)]);
     }
   }
 }
 function growth(x,y,w,d){
  for(let k=0;k<w*.58;k++){const u=x+n(-w/2,w/2),v=y+n(-4,2);plant(u,v,n(2,d))}
 }
 // Behind the battlements
 for(let i=0;i<320;i++){
   const x=n(-ox,W+ox),y=n(-oy,H+oy); if(x>0&&x<W&&y>0&&y<H)continue;
   rock(x,y,n(9,24),n(9,18),n(-17,-6))
 }
 for(const x of [-29,-13,W+10,W+30])chain(x,-oy,n(14,64),x>0 ? .33:-.33);
 B(-ox,-oy,c.width,c.height,'#05071372');
 // Large irregular slate flags
 const tile=24;
 g.save();g.beginPath();g.rect(0,0,W,H);g.clip();
 for(let row=-1;row<Math.ceil(H/tile)+1;row++){
   let x=n(-19,-4);
   for(;x<W;){let w=pick([23,24,24,24,25,26,27,36,42]);rock(x,row*tile,w,tile,n(-3,4));x+=w-1}
 }
 B(0,0,W,H,shade(0).replace('rgb','rgba').replace(')',',.31)'));
 for(let i=0;i<W*H/190;i++){
   let x=n(0,W),y=n(0,H);for(let j=n(0,4);j>0;j--)B(x+n(-3,3),y+n(-2,2),n(1,3),n(1,2),pick(['#0a0c203e','#909ad012','#0b082129']));
 }
 glow(g,W/2,H/2,W*.54,red?'#bc4e80':'#7665cd',.125,.65);
 // Carved astrolabe
 g.save();g.translate(W/2,H/2);g.scale(Math.min(W,H)/240,Math.min(W,H)/240);
 g.globalAlpha=.36;g.strokeStyle=shade(25);const lit=shade(25);
 for(const r of [35,38,51,54,59])oval(g,0,0,r,r,lit,r===54?1.5:.65);
 for(let i=0;i<32;i++){
   g.rotate(PI/16);line(g,0,51,0,i%4?54:62,lit,1);
   if(i%4===0){
     g.beginPath();g.moveTo(-4,55);g.lineTo(0,45);g.lineTo(4,55);g.lineTo(0,65);g.closePath();g.stroke();
     line(g,0,32,0,41,lit,.8);line(g,0,34,24,24,lit,.85)
   }else{
     g.save();g.translate(0,44);g.rotate(PI);
     let rune=pick(['001111101','111010010','101111100','101010101','111001010','010111010','101101111']);
     for(let k=0;k<9;k++)if(rune[k]==='1')B(k%3*2-2,Math.floor(k/3)*2-2,1.5,1.5,lit);
     g.restore()
   }
 }
 for(let i=0;i<8;i++){g.rotate(PI/4);line(g,-7,7,0,29,lit,1);line(g,7,7,0,29,lit,1)}
 diamond(g,0,0,8,lit);diamond(g,0,0,5,shade(6));diamond(g,0,0,2,lit);
 g.restore();g.restore();
 // Deep occlusion under the walls
 for(let i=0;i<26;i++){
  let color='rgba(5,6,20,'+(.079*(1-i/26))+')';B(i,i,W-i*2,1,color);B(i,H-1-i,W-i*2,1,color);
  B(i,i,1,H-i*2,color);B(W-1-i,i,1,H-i*2,color)
 }
 for(let j=0;j<36;j++){
  let col='rgba(4,4,17,'+(.065*(1-j/36))+')';B(0,0,W,j,col);B(0,H-j,W,j,col);B(0,0,j,H,col);B(W-j,0,j,H,col);
 }
 function rubble(x,y){
   for(let j=n(2,5);j>0;j--){let X=x+n(-6,6),Y=y+n(-4,4),w=n(1,4);B(X,Y+1,w+1,2,'#101125');B(X,Y,w,2,shade(n(2,14)));B(X,Y,w-1,1,shade(n(11,19)))}
 }
 for(let i=0;i<50;i++){let x=n(0,W),y=n(0,H);if(i<22)y=pick([n(0,18),H-n(0,14)]);else x=pick([n(0,18),W-n(0,18)]);rubble(x,y)}
 // Two courses of stone, with a chipped, highlighted lip
 for(const x of [-18,W]){
  B(x,-30,18,H+54,ink);
  for(let j=-23;j<H+20;j+=20)rock(x,j,18,20,n(1,13),true);
  for(let j=-18;j<H+20;j+=18)rock(x+2,j,14,17,n(9,20),true);
  B(x<0?-2:W+1,0,1,H,shade(26));
 }
 B(-6,-28,W+12,28,ink);
 for(let j=0;j<2;j++)for(let x=-10-j*14;x<W+8;x+=23)rock(x,-22+j*11,23,11,n(-2,8),true);
 for(let x=-14;x<W+14;x+=26)rock(x,-31,26,12,n(8,19),true);
 B(-13,-19,W+26,3,'#080819b9');
 B(0,H,W,19,ink);B(0,H+1,W,2,shade(24));
 for(let x=-14;x<W+14;x+=26){rock(x,H+1,26,11,n(9,19),true);rock(x-12,H+12,26,11,n(0,12),true)}
 function pillar(x,y,h){
   B(x-12,y-h-2,24,h+6,ink);rock(x-11,y-3,22,6,10);rock(x-9,y-h+5,18,h-7,6);
   B(x-6,y-h+5,2,h-7,shade(15));B(x+4,y-h+5,2,h-7,shade(0));
   rock(x-11,y-h,22,8,10);rock(x-12,y-h-3,24,8,19)
 }
 for(const x of [-9,W+9]){
  pillar(x,-3,23);pillar(x,H+13,17);
  for(const y of [H*.3,H*.72]){pillar(x,y+7,16);torches.push([x,y-7])}
 }
 for(let x of [W*.205,W*.795]){
  pillar(x,-1,25);torches.push([x,-10]);pillar(x,H+16,13);torches.push([x,H+4])
 }
 // The sealed crypt gate
 function gate(){
   let x=Math.round(W/2);B(x-25,-23,50,23,ink);
   for(let i=0;i<=10;i++){let w=Math.floor(Math.sqrt(1-(1-i/10)**2)*21);B(x-w,-27+i,w*2,1,ink)}
   glow(g,x,-8,24,red?'#fa375b':'#8f47f7',.6);
   B(x-19,-2,38,2,'#b882ff');B(x-21,0,42,1,'#614a87');B(x-19,1,38,2,'#151227');
   for(let i=-3;i<=3;i++){
    let u=i*5+x;B(u-2,-20,4,18,'#100e27');B(u-1,-19,1,16,'#4f3a65');B(u-1,-4,2,4,'#181637')
   }
   B(x-18,-12,36,4,ink);B(x-18,-12,36,1,'#564b78');
   for(let i=-3;i<=3;i++)B(i*5+x-1,-11,2,1,'#7c6489');
   for(let i=-1;i<=1;i+=2){pillar(x+i*22,-1,19);diamond(g,x+i*22,-9,3,ink);diamond(g,x+i*22,-9,1,'#cd88ff')}
   for(let i=-3;i<=3;i++){let a=i*.415;g.save();g.translate(x+Math.sin(a)*22,-13-Math.cos(a)*14);g.rotate(a);rock(-5,-5,10,11,n(13,22));g.restore()}
   draw(g,'skull',x,-23,.9);glow(g,x,-1,25,'#a655ff',.3,.44);
 }
 gate();
 for(const x of [-8,W+8]){
  for(let j=0;j<14;j++)growth(x,n(0,H),n(6,15),n(4,16))
 }
 for(let j=0;j<26;j++){
  let x=n(-10,W+10);if(Math.abs(x-W/2)<39||Math.abs(x-W*.205)<17||Math.abs(x-W*.795)<17)continue;
  growth(x,-25,n(5,20),n(8,26));growth(x,H+8,n(6,22),n(4,12))
 }
 for(const [x,y,k] of [[2,H*.53,1],[W-2,H*.48,-1],[10,H-3,1],[W-12,H-4,-1],[23,1,1],[W-20,3,-1]]){
  growth(x,y-3,17,7);glow(g,x,y,28,'#934aff',.28);
  draw(g,'crystal',x-5*k,y-6,1.03,false,-.3*k);draw(g,'crystal',x+1*k,y-7,n(13,17)/10);
  draw(g,'crystal',x+7*k,y-3,.9,false,.42*k);rubble(x,y+1)
 }
 for(const [x,y] of [[W*.12,H-4],[W*.89,3],[W*.34,2],[W-7,H*.85],[8,H*.16],[W*.69,H-3]]){
   draw(g,'mushroom',x,y,1.12);draw(g,'mushroom',x+6,y+2,.77,true);
 }
 for(let i=0;i<6;i++){let x=pick([n(24,W*.38),n(W*.61,W-24)]),y=pick([n(1,7),n(H-7,H-2)]);g.globalAlpha=.50;draw(g,'skull',x,y,.54,false,rand()*.8-.4);g.globalAlpha=1;rubble(x+6,y+1)}
 for(const [x,y] of torches){
   B(x-4,y-2,8,8,'#0b0a1a');B(x-2,y+1,4,7,'#392033');B(x-7,y-5,14,6,'#090b1a');B(x-5,y-2,10,5,'#341927');B(x-6,y-4,12,2,'#cb6a34');B(x-4,y,8,2,'#794332');
   glow(g,x,y-6,47,'#ff6a22',.26);glow(g,x,y-4,20,'#ff9139',.35)
 }
 for(let j=0;j<90;j++)sparks.push({x:n(-6,W+6),y:n(-7,H+8),p:rand()*TAU,s:n(1,3),col:pick(['#cb86ff','#9282ff','#85ffed','#ffda92'])});
 return {c,torches,sparks}
}
function ambience(g,bg,t){
 for(let i=0;i<bg.torches.length;i++){
   let [x,y]=bg.torches[i],a=t*7+i*7;
   glow(g,x,y-7,33+3*Math.sin(a),'#ff7523',.40+Math.sin(2*a)*.05);
   draw(g,'fire',x,y-9,1.08+.08*Math.sin(a),Math.sin(a*2)>0);
   glow(g,x,y-7,12,'#ffce54',.6);
   for(let j=0;j<5;j++){
     let f=(t*1.04+j*.4+i*.7)%1;
     box(g,x+Math.sin(j+a*.44)*5,y-8-f*16,1,2,j%2?'#ffb344':'#ffe59f')
   }
 }
 for(const p of bg.sparks){
   let a=Math.max(0,Math.sin(t*(.5+p.s*.2)+p.p));if(!a)continue;
   g.globalAlpha=a*.7;let y=p.y+Math.sin(t*.63+p.p)*3;glow(g,p.x,y,4,p.col,.45);box(g,p.x,y,1,1,p.col);
 }
 g.globalAlpha=1
}
