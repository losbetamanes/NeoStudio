/* NeoStudio · neo-ritmos.js — caja de ritmos (36 estilos, instrumentos sintetizados)
   Mismo motor de NeoTune. Se usa en NeoPads. Cada instrumento suena con
   NeoRit.SND[clave](nodoSalida, tiempoAudio, fuerza 0-1, NeoRit.VARP[variante], variante). */
(function(){
var ac=null,RNZ=null;
/* Campana 1 y 2: sonidos reales (campana1.wav / campana2.wav junto a la página). Si no cargan, suena el cencerro sintético. */
var SAMPF=["campana1.wav","campana2.wav"],SAMPRAW=[],SAMP=[],sampDone=false;
SAMPF.forEach(function(f,i){try{fetch(f).then(function(r){return r.ok?r.arrayBuffer():null}).then(function(b){SAMPRAW[i]=b;decodeSamples()}).catch(function(){})}catch(e){}});
function decodeSamples(){if(sampDone||!ac)return;if(SAMPRAW.length<SAMPF.length||SAMPRAW.some(function(b){return!b}))return;sampDone=true;
  SAMPRAW.forEach(function(raw,i){try{var done=function(buf){var d=buf.getChannelData(0),s=0,pk=.0001,n=d.length;for(var j=0;j<n;j++){s+=d[j]*d[j];var a=Math.abs(d[j]);if(a>pk)pk=a}
    var rms=Math.sqrt(s/n)||.01;SAMP[i]={buf:buf,g:Math.min(.1/rms,1.1/pk)}};
    var pr=ac.decodeAudioData(raw.slice(0),done,function(){});if(pr&&pr.catch)pr.then(done).catch(function(){})}catch(e){}})}
function sample(i,o,t,v){var S=SAMP[i];if(!S)return false;var s=ac.createBufferSource(),g=ac.createGain();s.buffer=S.buf;g.gain.value=v*S.g*.8;s.connect(g);g.connect(o);s.start(t);return true}
var RITMOS=[
{id:"pop",n:"Pop / rock básico",g:"Pop y rock",s:"4/4",b:[90,130],t:{kick:"X.......X.x.....",sn:"....X.......X...",hh:"x.o.x.o.x.o.x.o."}},
{id:"balada",n:"Balada",g:"Pop y rock",s:"4/4",b:[60,80],t:{kick:"X.........x.....",rim:"....X.......X...",hh:"x.o.x.o.x.o.x.o.",sh:"..o...o...o...o."}},
{id:"rock",n:"Rock",g:"Pop y rock",s:"4/4",b:[110,160],t:{kick:"X.x.....X.x.x...",sn:"....X.......X...",hh:"X.x.X.x.X.x.X.x."}},
{id:"funk",n:"Funk",g:"Pop y rock",s:"4/4",b:[90,112],t:{kick:"X..x..x...X..x..",sn:"....X..o.o..X..o",hh:"xoxoxoxoxoxoxoxo"}},
{id:"b68",n:"Balada en 6/8",g:"Pop y rock",s:"6/8",b:[45,70],t:{kick:"X.....x.....",sn:"......X.....",hh:"x.o.o.x.o.o."}},
{id:"cajon",n:"Acústico con cajón",g:"Pop y rock",s:"4/4",b:[80,120],t:{cajB:"X.....x.X.......",cajS:"....X.......X..o",sh:"x.o.x.o.x.o.x.o."}},
{id:"rumba",n:"Rumba (cajón y palmas)",g:"Pop y rock",s:"4/4",b:[100,135],t:{cajB:"X.......X.....x.",cajS:"...x..X....x..X.",clap:"x..x..x.x..x..x."}},
{id:"salsa",n:"Salsa (clave 2-3)",g:"Latinos y Caribe",s:"4/4",b:[160,200],t:{clave:"....x...x.......x.....x.....x...",camp:"X...x...X...x...",cM:"o.o...o.o.o.....",cS:"....X...........",cO:"............X.X.",kick:"......o.....o...",mar:"x.o.x.o.x.o.x.o."}},
{id:"chachacha",n:"Cha-cha-chá",g:"Latinos y Caribe",s:"4/4",b:[100,124],t:{camp:"X...x...X...x...",gui:"X...X...X.x.x...",cM:"o.o.....o.o.....",cS:"....X...........",cO:"............X.X.",clave:"....x...x.......x.....x.....x..."}},
{id:"bolero",n:"Bolero",g:"Latinos y Caribe",s:"4/4",b:[68,90],t:{bH:"X.o.x.o.X.o.x.o.",bL:"..o...o...o...o.",cM:"o.......o.......",cO:"......x.....X.X.",mar:"x.x.x.x.x.x.x.x.",clave:"....o...o.......o.....o.....o...",kick:"X.......X......."}},
{id:"bachata",n:"Bachata",g:"Latinos y Caribe",s:"4/4",b:[120,140],t:{bH:"X.o.x.o.X.o.x.o.",bL:"..x.....x.x.....",guira:"X.xxX.x.X.xxX.x.",cL:"............X...",kick:"X.......X......."}},
{id:"merengue",n:"Merengue",g:"Latinos y Caribe",s:"4/4",b:[140,170],t:{tamb:"X...X..xx...X.xx",tambA:"..x...x...x.....",guira:"X.xxX.xxX.xxX.xx",kick:"o...o...o...o..."}},
{id:"bossa",n:"Bossa nova",g:"Latinos y Caribe",s:"4/4",b:[120,145],t:{kick:"X.....x.X.....x.",rim:"x..x..x...x..x....x..x...x..x...",sh:"xoxoxoxoxoxoxoxo"}},
{id:"reggaeton",n:"Reggaetón (dembow)",g:"Latinos y Caribe",s:"4/4",b:[86,100],t:{kick:"X...X...X...X...",sn:"...X..X....X..X.",hh:"o.o.o.o.o.o.o.o."}},
{id:"reggae",n:"Reggae (one drop)",g:"Latinos y Caribe",s:"4/4",b:[66,84],t:{kick:"........X.......",rim:"........X.......",hh:"x.o.x.o.x.o.x.o.",sh:"..x...x...x...x."}},
{id:"cumbia",n:"Cumbia",g:"Colombia",s:"4/4",b:[85,100],t:{guach:"X.xxX.xxX.xxX.xx",llam:"..X...X...X...X.",tamb:"X.....o.X.......",tambA:"..o...o.....o...",cO:"....x..x...x.xx.",mar:"o.o.o.o.o.o.o.o."}},
{id:"paseo",n:"Vallenato · paseo",g:"Colombia",s:"4/4",b:[90,112],t:{cajaT:"X.......X.....o.",caja:"....X.x.....X.x.",guach:"X.xxX.xxX.xxX.xx"}},
{id:"son",n:"Vallenato · son",g:"Colombia",s:"4/4",b:[80,96],t:{cajaT:"X...o...X...o...",caja:"......X.......X.",guach:"X.x.X.x.X.x.X.x."}},
{id:"puya",n:"Vallenato · puya",g:"Colombia",s:"4/4",b:[120,150],t:{cajaT:"X...X...X...X...",caja:"..x...x...x...x.",guach:"XxxxXxxxXxxxXxxx"}},
{id:"merval",n:"Vallenato · merengue",g:"Colombia",s:"6/8",b:[80,100],t:{cajaT:"X.....X.....",caja:"..x.x...x.x.",guach:"X.xxx.X.xxx."}},
{id:"porro",n:"Porro",g:"Colombia",s:"4/4",b:[100,130],t:{tamb:"X.......X......o",oh:"..x...x...x...x.",sn:"....x..x.xx.x..x",mar:"x.x.x.x.x.x.x.x."}},
{id:"mapale",n:"Mapalé",g:"Colombia",s:"4/4",b:[130,160],t:{tamb:"X...X...X...X...",llam:"..x...x...x...x.",cO:"X.xx.xX.X.xx.xX.",clap:"x...x...x...x..."}},
{id:"champeta",n:"Champeta",g:"Colombia",s:"4/4",b:[100,116],t:{kick:"X...X...X...X...",sn:"....x.......x...",hh:"x.x.x.x.x.x.x.x.",camp:"..o...o...o...o.",cO:"..x..x...x..x..."}},
{id:"bambuco",n:"Bambuco",g:"Colombia",s:"6/8",b:[55,75],t:{bombo:"X.........x.",aro:"....x.x.x...",sh:"X.x.X.x.X.x."}},
{id:"pasillo",n:"Pasillo",g:"Colombia",s:"3/4",b:[100,140],t:{bombo:"X...........",aro:"......X.X...",sh:"x.o.x.o.x.o."}},
{id:"currulao",n:"Currulao",g:"Colombia",s:"6/8",b:[60,80],t:{bombo:"X.....x..x..",aro:"..x.x...x.x.",cO:"x..x.xx..x.x",guasa:"X.x.x.X.x.x."}},
{id:"joropo",n:"Joropo llanero",g:"Colombia",s:"3/4",b:[160,200],t:{mar:"X.x.xxX.x.xx",bombo:"o..........."}},
{id:"huayno",n:"Huayno",g:"Andinos",s:"2/4",b:[90,120],t:{bombo:"X..xX...",aro:"....x.x.",chaj:"x.xxx.xx"}},
{id:"sanjuanito",n:"Sanjuanito",g:"Andinos",s:"2/4",b:[100,125],t:{bombo:"X.xxX.x.",sh:"x.x.x.x.",chaj:"....X..."}},
{id:"carnavalito",n:"Carnavalito",g:"Andinos",s:"2/4",b:[110,140],t:{bombo:"X.xxX.x.",aro:"..x...x.",chaj:"x.x.x.x."}},
{id:"saya",n:"Saya / Caporal",g:"Andinos",s:"4/4",b:[100,120],t:{bombo:"X..x..x.X.......",sn:"....X..x....X...",oh:"..x...x...x...x."}},
{id:"tinku",n:"Tinku",g:"Andinos",s:"2/4",b:[80,100],t:{bombo:"X...X...",aro:"..x...x.",chaj:"x.x.x.x."}},
{id:"taquirari",n:"Taquirari",g:"Andinos",s:"2/4",b:[100,120],t:{bombo:"X..xX.x.",aro:"..x.....",sh:"x.xxx.xx"}},
{id:"zamba",n:"Zamba",g:"Andinos",s:"6/8",b:[50,65],t:{bombo:"X.....X.....",aro:"..x.x...x.x."}},
{id:"chacarera",n:"Chacarera",g:"Andinos",s:"6/8",b:[70,90],t:{bombo:"X.....X...X.",aro:"..x.x...x..."}},
{id:"chicha",n:"Chicha / cumbia andina",g:"Andinos",s:"4/4",b:[90,105],t:{gui:"X.xxX.xxX.xxX.xx",cO:"..X...X...X...X.",kick:"X.......X.......",camp:"x...x...x...x..."}}
];
/* Instrumentos: nombre, paneo (−1 izq · 1 der) y sus 3 sonidos */
var INST={
kick:{n:"Bombo de batería",p:0,v:["Acústico","Seco de estudio","Profundo"]},
sn:{n:"Redoblante",p:-.05,v:["Madera","Brillante","Grueso"]},
rim:{n:"Aro (side stick)",p:-.15,v:["Clásico","Agudo","Cálido"]},
hh:{n:"Hi-hat",p:.3,v:["Cerrado","Brillante","Oscuro"]},
oh:{n:"Platillo",p:.35,v:["Abierto","Brillante","Oscuro"]},
clap:{n:"Palmas",p:-.2,v:["Grupo","Seco","Amplio"]},
sh:{n:"Semillas",p:.45,v:["Semillas","Arena fina","Calabazo"]},
chaj:{n:"Chajchas",p:-.4,v:["Pezuñas","Brillantes","Grandes"]},
guasa:{n:"Guasá",p:.4,v:["Guadua","Brillante","Grande"]},
mar:{n:"Maracas",p:.4,v:["Totumo","Brillantes","Grandes"]},
gui:{n:"Güiro",p:.3,v:["Calabazo","Agudo","Grave"]},
guach:{n:"Guacharaca",p:.3,v:["Caña","Aguda","Grave"]},
guira:{n:"Güira",p:.35,v:["Metálica","Brillante","Suave"]},
bombo:{n:"Bombo legüero",p:0,v:["Legüero","Andino seco","Profundo"]},
aro:{n:"Aro del bombo",p:-.2,v:["Madera","Agudo","Grave"]},
tamb:{n:"Tambora",p:0,v:["Cuero","Tensa","Grave"]},
tambA:{n:"Tambora (madera)",p:-.15,v:["Madera","Aguda","Grave"]},
cajB:{n:"Cajón grave",p:0,v:["Clásico","Seco","Profundo"]},
cajS:{n:"Cajón agudo",p:0,v:["Con bordón","Seco","Brillante"]},
cO:{n:"Conga",p:-.25,v:["Conga","Quinto (aguda)","Tumba (grave)"]},
cS:{n:"Conga slap",p:-.25,v:["Clásico","Brillante","Grave"]},
cM:{n:"Conga apagada",p:-.25,v:["Clásica","Aguda","Grave"]},
cL:{n:"Tumba",p:.2,v:["Tumba","Afinada","Profunda"]},
bH:{n:"Bongó macho",p:.15,v:["Clásico","Agudo","Cálido"]},
bL:{n:"Bongó hembra",p:.2,v:["Clásico","Agudo","Cálido"]},
llam:{n:"Llamador",p:.25,v:["Llamador","Agudo","Grave"]},
camp:{n:"Campana",p:.2,v:["Campana 1","Campana 2","Cencerro (sintético)"]},
clave:{n:"Clave",p:-.3,v:["Madera","Aguda","Grave"]},
caja:{n:"Caja vallenata (golpe)",p:-.1,v:["Cuero","Seco","Brillante"]},
cajaT:{n:"Caja vallenata (tono)",p:-.1,v:["Cuero","Tensa","Grave"]}};
var VARP=[{p:1,d:1,b:1},{p:1.14,d:.72,b:1.45},{p:.8,d:1.35,b:.68}];
function rNoise(){if(RNZ)return RNZ;var n=ac.sampleRate,b=ac.createBuffer(1,n,n),d=b.getChannelData(0);for(var i=0;i<n;i++)d[i]=Math.random()*2-1;return RNZ=b}
function rEnv(g,t,v,a,d){g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,v),t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d)}
function sine(o,t,f,v,d,drop,ty){var s=ac.createOscillator(),g=ac.createGain();s.type=ty||"sine";s.frequency.setValueAtTime(f*(1+(drop||0)),t);if(drop)s.frequency.exponentialRampToValueAtTime(f,t+.045);rEnv(g,t,v,.0015,d);s.connect(g);g.connect(o);s.start(t);s.stop(t+d+.05)}
function sweep(o,t,f1,f2,v,d,ty){var s=ac.createOscillator(),g=ac.createGain();s.type=ty||"sine";s.frequency.setValueAtTime(f1,t);s.frequency.exponentialRampToValueAtTime(f2,t+Math.min(d,.14));rEnv(g,t,v,.0015,d);s.connect(g);g.connect(o);s.start(t);s.stop(t+d+.05)}
/* modos de una membrana o de una barra de madera */
var MEMB=[1,1.59,2.14,2.3,2.65],WOOD=[1,2.76,5.4];
function modal(o,t,f,v,d,R,A,drop){R.forEach(function(r,i){var a=A?A[i]:Math.pow(.5,i);if(a>0)sine(o,t,f*r,v*a,d*Math.pow(.62,i),drop)})}
function nz(o,t,v,d,ty,f,q,a){var s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();s.buffer=rNoise();fl.type=ty;fl.frequency.value=Math.min(f,18000);if(q)fl.Q.value=q;rEnv(g,t,v,a||.001,d);s.connect(fl);fl.connect(g);g.connect(o);s.start(t,Math.random()*.6);s.stop(t+(a||0)+d+.05)}
function grains(o,t,v,n,sp,f,q,dg){for(var k=0;k<n;k++){var j=t+k*sp+Math.random()*sp*.5;nz(o,j,v*(.55+Math.random()*.45)*(1-k/(n*1.6)),dg||.01,"bandpass",f*(.75+Math.random()*.5),q||3)}}
function metal(o,t,v,d,b){var hp=ac.createBiquadFilter(),bp=ac.createBiquadFilter(),g=ac.createGain();bp.type="bandpass";bp.frequency.value=Math.min(16000,10000*b);hp.type="highpass";hp.frequency.value=6500*b;bp.connect(hp);hp.connect(g);g.connect(o);rEnv(g,t,v,.001,d);
[2,3,4.16,5.43,6.79,8.21].forEach(function(r){var s=ac.createOscillator();s.type="square";s.frequency.value=40*r*(b>1.2?1.1:b<.8?.9:1);s.connect(bp);s.start(t);s.stop(t+d+.05)})}
var SND={
kick:function(o,t,v,q){sweep(o,t,165*q.p,48*q.p,v*1.05,.42*q.d);sine(o,t,95*q.p,v*.25,.12*q.d);nz(o,t,v*.28*q.b,.007,"highpass",3500*q.b)},
sn:function(o,t,v,q){modal(o,t,188*q.p,v*.55,.11*q.d,[1,1.59],[1,.5],.08);nz(o,t,v*.72,.17*q.d,"bandpass",1900*q.b,.7);nz(o,t,v*.32*q.b,.13*q.d,"highpass",5200*q.b)},
rim:function(o,t,v,q){modal(o,t,1650*q.p,v*.45,.035*q.d,WOOD,[1,.3,.1]);sine(o,t,430*q.p,v*.35,.04)},
hh:function(o,t,v,q){metal(o,t,v*.33,.045*q.d,q.b)},
oh:function(o,t,v,q){metal(o,t,v*.28,.38*q.d,q.b)},
clap:function(o,t,v,q){[0,.011,.023].forEach(function(x){nz(o,t+x*q.d,v*.55,.014,"bandpass",1250*q.b,1.3)});nz(o,t+.03*q.d,v*.48,.13*q.d,"bandpass",1200*q.b,1)},
sh:function(o,t,v,q){nz(o,t,v*.32,.05*q.d,"bandpass",5600*q.b,1.1,.028);grains(o,t+.006,v*.22,10,.006*q.d,6000*q.b,2,.008)},
chaj:function(o,t,v,q){grains(o,t,v*.5,11,.0105*q.d,2700*q.b,7,.012);grains(o,t+.004,v*.18,6,.014*q.d,1300*q.p,5,.02)},
guasa:function(o,t,v,q){nz(o,t,v*.34,.085*q.d,"bandpass",4200*q.b,1,.04);grains(o,t+.03,v*.2,8,.011*q.d,3600*q.b,2.5,.01)},
mar:function(o,t,v,q){nz(o,t,v*.38,.045*q.d,"bandpass",6400*q.b,1.4,.008);grains(o,t,v*.25,7,.005*q.d,7000*q.b,2,.007)},
gui:function(o,t,v,q){var n=v>.8?12:5;grains(o,t,v*.5,n,1/(92*q.p),3100*q.b,3,.009);nz(o,t,v*.12,n/(92*q.p),"bandpass",1500*q.b,2,.01)},
guach:function(o,t,v,q){var n=v>.8?11:4;grains(o,t,v*.55,n,1/(115*q.p),2500*q.b,2.5,.009);nz(o,t,v*.1,n/(115*q.p),"bandpass",1200*q.b,2,.01)},
guira:function(o,t,v,q){var n=v>.8?7:3;grains(o,t,v*.38,n,.0085*q.d,7200*q.b,1.6,.008);metal(o,t,v*.06,.05*q.d,q.b*1.1)},
bombo:function(o,t,v,q){modal(o,t,68*q.p,v*1.1,.85*q.d,MEMB,[1,.45,.25,.15,.08],.06);nz(o,t,v*.42,.08,"lowpass",320*q.b);nz(o,t,v*.16*q.b,.03,"bandpass",900*q.b,1.5)},
aro:function(o,t,v,q){modal(o,t,880*q.p,v*.5,.055*q.d,WOOD,[1,.35,.12]);nz(o,t,v*.35,.02,"bandpass",2500*q.b,4)},
tamb:function(o,t,v,q){modal(o,t,128*q.p,v*.95,.32*q.d,MEMB,[1,.4,.22,.12,0],.05);nz(o,t,v*.35,.05,"lowpass",900*q.b)},
tambA:function(o,t,v,q){modal(o,t,1250*q.p,v*.45,.045*q.d,WOOD,[1,.3,.1]);nz(o,t,v*.3,.015,"bandpass",3000*q.b,3)},
cajB:function(o,t,v,q){modal(o,t,84*q.p,v,.24*q.d,[1,1.59],[1,.3],.08);nz(o,t,v*.32,.05,"lowpass",480*q.b)},
cajS:function(o,t,v,q){nz(o,t,v*.6,.1*q.d,"bandpass",2600*q.b,.7);modal(o,t,380*q.p,v*.3,.05,[1,1.59],[1,.4]);if(q.d>=1)nz(o,t+.004,v*.28,.11*q.d,"highpass",4200*q.b)},
cO:function(o,t,v,q){modal(o,t,205*q.p,v*.85,.36*q.d,MEMB,[1,.35,.2,.1,.05],.03);nz(o,t,v*.18,.012,"bandpass",1200*q.b,1)},
cS:function(o,t,v,q){nz(o,t,v*.6,.05*q.d,"bandpass",3000*q.b,1);modal(o,t,330*q.p,v*.3,.05,[1,1.59],[1,.4]);nz(o,t,v*.2,.03,"highpass",5000*q.b)},
cM:function(o,t,v,q){modal(o,t,215*q.p,v*.45,.06*q.d,[1,1.59],[1,.3]);nz(o,t,v*.12,.01,"bandpass",1500*q.b,1)},
cL:function(o,t,v,q){modal(o,t,162*q.p,v*.9,.45*q.d,MEMB,[1,.35,.2,.1,.05],.03);nz(o,t,v*.15,.012,"bandpass",900*q.b,1)},
bH:function(o,t,v,q){modal(o,t,440*q.p,v*.6,.14*q.d,MEMB,[1,.3,.15,0,0],.04);nz(o,t,v*.15,.008,"bandpass",3000*q.b,1)},
bL:function(o,t,v,q){modal(o,t,310*q.p,v*.6,.17*q.d,MEMB,[1,.3,.15,0,0],.04);nz(o,t,v*.15,.008,"bandpass",2400*q.b,1)},
llam:function(o,t,v,q){modal(o,t,255*q.p,v*.7,.15*q.d,MEMB,[1,.4,.2,0,0],.04);nz(o,t,v*.3,.03,"bandpass",2200*q.b,1.5)},
camp:function(o,t,v,q,vi){if(vi<2&&sample(vi,o,t,v))return;q=VARP[0];var bp=ac.createBiquadFilter(),g=ac.createGain();bp.type="bandpass";bp.frequency.value=1000*q.b;bp.Q.value=2;bp.connect(g);g.connect(o);rEnv(g,t,v*.5,.001,.26*q.d);[562,845].forEach(function(f){var s=ac.createOscillator();s.type="square";s.frequency.value=f*q.p;s.connect(bp);s.start(t);s.stop(t+.3*q.d+.05)})},
clave:function(o,t,v,q){modal(o,t,2450*q.p,v*.55,.075*q.d,WOOD,[1,.2,0])},
caja:function(o,t,v,q){nz(o,t,v*.6,.1*q.d,"bandpass",2700*q.b,1);modal(o,t,330*q.p,v*.4,.07*q.d,[1,1.59],[1,.4],.05)},
cajaT:function(o,t,v,q){modal(o,t,185*q.p,v*.85,.22*q.d,MEMB,[1,.4,.2,.1,0],.05);nz(o,t,v*.2,.02,"bandpass",1500*q.b,1)}
};

function ritLen(r){if(r.len)return r.len;var L=0;for(var k in r.t)L=Math.max(L,r.t[k].length);return L||16}
function ritBar(r){return{"4/4":16,"3/4":12,"6/8":12,"2/4":8}[r.s]||16}
function ritSpb(r){return r.s==="6/8"?2:4}
var IC={
drum:'<ellipse cx="12" cy="8" rx="8" ry="3"/><path d="M4 8v8c0 1.7 3.6 3 8 3s8-1.3 8-3V8"/>',
snare:'<ellipse cx="12" cy="8" rx="8" ry="3"/><path d="M4 8v8c0 1.7 3.6 3 8 3s8-1.3 8-3V8M4 12.5c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
conga:'<ellipse cx="12" cy="5" rx="6" ry="2"/><path d="M6 5l2 14c.4 1.4 7.6 1.4 8 0l2-14"/>',
cajon:'<rect x="5" y="4" width="14" height="16" rx="2"/><circle cx="12" cy="13" r="2.6"/>',
hat:'<path d="M3 10c4-3.5 14-3.5 18 0"/><path d="M12 7V3M12 10v11"/>',
shaker:'<ellipse cx="12" cy="8" rx="5" ry="6"/><path d="M12 14v7"/>',
guiro:'<rect x="3" y="8.5" width="18" height="7" rx="3.5"/><path d="M7 8.5v7M10 8.5v7M13 8.5v7M16 8.5v7"/>',
bell:'<path d="M12 3c-4 0-6 3-6 8l-2 8h16l-2-8c0-5-2-8-6-8z"/>',
clave:'<path d="M5 19L15 9M9 21L19 11"/>',
clap:'<path d="M9 11l-4-4M15 11l4-4M12 8V3M7 14c0 4 2 7 5 7s5-3 5-7"/>',
tamb:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3"/>',
bongo:'<ellipse cx="7" cy="8" rx="4" ry="1.7"/><path d="M3 8l1.5 9c.3 1 5.7 1 6-0l.5-9M13 9"/><ellipse cx="17" cy="8" rx="3.3" ry="1.5"/><path d="M13.7 8l1 8c.3.9 4.3.9 4.6 0l1-8"/>'};
var ICO={kick:"drum",sn:"snare",rim:"snare",hh:"hat",oh:"hat",clap:"clap",sh:"shaker",chaj:"shaker",guasa:"shaker",mar:"shaker",gui:"guiro",guach:"guiro",guira:"guiro",bombo:"drum",aro:"snare",tamb:"drum",tambA:"clave",cajB:"cajon",cajS:"cajon",cO:"conga",cS:"conga",cM:"conga",cL:"conga",bH:"bongo",bL:"bongo",llam:"tamb",camp:"bell",clave:"clave",caja:"snare",cajaT:"drum"};
/* ===== Sonidos electrónicos (cajas de ritmo, sub-bajos, efectos) ===== */
INST.k808={n:"Bombo 808",p:0,v:["Clásico","Corto","Largo"]};
INST.kE={n:"Bombo electrónico",p:0,v:["House","Techno duro","Suave"]};
INST.s808={n:"Caja 808",p:-.05,v:["Clásica","Seca","Grave"]};
INST.sE={n:"Caja electrónica",p:-.05,v:["Gated","Brillante","Gruesa"]};
INST.cl808={n:"Clap electrónico",p:-.2,v:["Clásico","Seco","Amplio"]};
INST.h808={n:"Hi-hat electrónico",p:.3,v:["Cerrado","Brillante","Oscuro"]};
INST.o808={n:"Hi-hat abierto",p:.35,v:["Abierto","Brillante","Oscuro"]};
INST.t808={n:"Tom electrónico",p:.2,v:["Medio","Agudo","Grave"]};
INST.cb808={n:"Cowbell 808",p:.2,v:["Clásico","Agudo","Grave"]};
INST.rs808={n:"Rimshot 808",p:-.15,v:["Clásico","Agudo","Cálido"]};
INST.sub={n:"Sub bajo 808",p:0,v:["Sub","Agudo","Profundo"]};
INST.zap={n:"Láser (efecto)",p:.1,v:["Láser","Rápido","Largo"]};
INST.pcE={n:"Percusión electrónica",p:.25,v:["Blip","Agudo","Grave"]};
INST.crash={n:"Platillo crash",p:-.3,v:["Crash","Brillante","Oscuro"]};
INST.snap={n:"Chasquido (snap)",p:.15,v:["Dedos","Seco","Brillante"]};
SND.k808=function(o,t,v,q){sweep(o,t,135*q.p,41*q.p,v*1.15,.95*q.d);nz(o,t,v*.1,.008,"highpass",2500*q.b)};
SND.kE=function(o,t,v,q){sweep(o,t,250*q.p,50*q.p,v*1.05,.3*q.d);sine(o,t,48*q.p,v*.4,.22*q.d);nz(o,t,v*.3*q.b,.005,"highpass",4000*q.b)};
SND.s808=function(o,t,v,q){sine(o,t,185*q.p,v*.55,.16*q.d,.18);sine(o,t,330*q.p,v*.28,.1*q.d);nz(o,t,v*.6,.2*q.d,"highpass",1700*q.b,.5)};
SND.sE=function(o,t,v,q){nz(o,t,v*.8,.17*q.d,"bandpass",2300*q.b,.8);sine(o,t,205*q.p,v*.45,.08*q.d,.25);nz(o,t,v*.28*q.b,.12*q.d,"highpass",6500*q.b)};
SND.cl808=function(o,t,v,q){[0,.009,.019,.03].forEach(function(x){nz(o,t+x*q.d,v*.5,.012,"bandpass",1500*q.b,1.2)});nz(o,t+.04*q.d,v*.5,.24*q.d,"bandpass",1350*q.b,.8)};
SND.h808=function(o,t,v,q){metal(o,t,v*.3,.05*q.d,q.b);nz(o,t,v*.18,.04*q.d,"highpass",9000*q.b)};
SND.o808=function(o,t,v,q){metal(o,t,v*.25,.32*q.d,q.b);nz(o,t,v*.16,.28*q.d,"highpass",8000*q.b)};
SND.t808=function(o,t,v,q){sweep(o,t,210*q.p,95*q.p,v*.95,.34*q.d);nz(o,t,v*.12,.01,"bandpass",1800*q.b,1.5)};
SND.cb808=function(o,t,v,q){var bp=ac.createBiquadFilter(),g=ac.createGain();bp.type="bandpass";bp.frequency.value=900*q.b;bp.Q.value=1.6;bp.connect(g);g.connect(o);rEnv(g,t,v*.5,.001,.22*q.d);[540,800].forEach(function(f){var s=ac.createOscillator();s.type="square";s.frequency.value=f*q.p;s.connect(bp);s.start(t);s.stop(t+.3*q.d+.05)})};
SND.rs808=function(o,t,v,q){modal(o,t,1700*q.p,v*.5,.04*q.d,WOOD,[1,.35,.12]);nz(o,t,v*.3,.015,"bandpass",3200*q.b,3)};
SND.sub=function(o,t,v,q){sine(o,t,55*q.p,v*1.1,.95*q.d);sine(o,t,110*q.p,v*.22,.4*q.d)};
SND.zap=function(o,t,v,q){sweep(o,t,4200*q.p,180,v*.4,.24*q.d,"sawtooth")};
SND.pcE=function(o,t,v,q){sine(o,t,900*q.p,v*.4,.07*q.d,.5,"triangle");nz(o,t,v*.12,.02,"bandpass",4000*q.b,3)};
SND.crash=function(o,t,v,q){metal(o,t,v*.28,1.4*q.d,q.b);nz(o,t,v*.22,1.2*q.d,"highpass",5500*q.b)};
SND.snap=function(o,t,v,q){nz(o,t,v*.65,.035*q.d,"bandpass",2500*q.b,5);nz(o,t+.004,v*.3,.05*q.d,"bandpass",1500*q.b,3)};
IC.wave='<path d="M2 12c3-8 5-8 8 0s5 8 8 0 4-5 4-5"/>';IC.bolt='<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>';IC.knob='<circle cx="12" cy="12" r="8"/><path d="M12 12l4-5"/>';
["k808","kE","t808"].forEach(function(k){ICO[k]="drum"});["s808","sE","rs808"].forEach(function(k){ICO[k]="snare"});["cl808","snap"].forEach(function(k){ICO[k]="clap"});
["h808","o808","crash"].forEach(function(k){ICO[k]="hat"});ICO.cb808="bell";ICO.sub="wave";ICO.zap="bolt";ICO.pcE="knob";
var TRIM={chaj:2.2,gui:2,guach:2,guira:1.8,hh:1.6,oh:1.4,sh:1.5,guasa:1.2,mar:1.2,clap:1.2,h808:1.5,o808:1.5,snap:1.2,crash:1.1,pcE:1.3};
var E="Electrónica";
RITMOS.push(
{id:"house",n:"House",g:E,s:"4/4",b:[118,128],t:{kE:"X...X...X...X...",cl808:"....X.......X...",o808:"..x...x...x...x.",h808:"o.o.o.o.o.o.o.o."}},
{id:"techno",n:"Techno",g:E,s:"4/4",b:[126,140],t:{kE:"X...X...X...X...",o808:"..x...x...x...x.",h808:"o.o.o.o.o.o.o.o.",pcE:"...o..o....o..o.",rs808:"........x......."}},
{id:"trance",n:"Trance",g:E,s:"4/4",b:[128,140],t:{kE:"X...X...X...X...",o808:"..X...X...X...X.",cl808:"....x.......x...",h808:"o.o.o.o.o.o.o.o."}},
{id:"bigroom",n:"Electro house",g:E,s:"4/4",b:[126,132],t:{kE:"X...X...X...X...",cl808:"....X.......X...",o808:"..x...x...x...x.",crash:"X...............",h808:"x.o.x.o.x.o.x.o."}},
{id:"disco",n:"Disco",g:E,s:"4/4",b:[110,124],t:{kE:"X...X...X...X...",cl808:"....X.......X...",o808:"..x...x...x...x.",h808:"x.x.x.x.x.x.x.x."}},
{id:"electro",n:"Electro funk",g:E,s:"4/4",b:[108,130],t:{k808:"X.....x...x.....",s808:"....X.......X...",h808:"x.x.x.x.x.x.x.x.",cb808:"..o...o.o...o..."}},
{id:"synthwave",n:"Synthwave 80s",g:E,s:"4/4",b:[100,120],t:{k808:"X.......X.......",s808:"....X.......X...",h808:"x.x.x.x.x.x.x.x.",t808:"..............oo"}},
{id:"hiphop",n:"Hip hop boom bap",g:E,s:"4/4",b:[80,96],t:{k808:"X.....x...x.x...",s808:"....X.......X...",h808:"x.x.x.x.x.x.x.x."}},
{id:"lofi",n:"Lo-fi hip hop",g:E,s:"4/4",b:[70,90],sw:1,t:{k808:"X.....x...x.....",s808:"....X.......X...",h808:"o.x.o.x.o.x.o.x.",snap:"........o......."}},
{id:"trap",n:"Trap",g:E,s:"4/4",b:[130,150],t:{k808:"X.........x..X..",sub:"X.........x..X..",cl808:"........X.......",h808:"x.x.x.x.xxxx.x.x",o808:"......x.......x."}},
{id:"dnb",n:"Drum & bass",g:E,s:"4/4",b:[165,178],t:{kE:"X.........X.....",sE:"....X.......X...",h808:"x.x.x.x.x.x.x.x.",o808:"..............x."}},
{id:"garage",n:"UK garage 2-step",g:E,s:"4/4",b:[130,140],t:{kE:"X.........x.x...",sE:"....X.......X...",h808:"x.x.x.x.x.x.x.x.",cl808:"..o.......o....."}},
{id:"breakbeat",n:"Breakbeat",g:E,s:"4/4",b:[130,150],t:{kE:"X.....x...x.....",sE:"....X..o.o..X...",h808:"x.xxx.x.x.xxx.x."}},
{id:"dubstep",n:"Dubstep",g:E,s:"4/4",b:[138,145],t:{k808:"X.......x.......",sE:"........X.......",sub:"X..........x....",h808:"x.x.x.x.x.x.x.x."}},
{id:"amapiano",n:"Amapiano",g:E,s:"4/4",b:[110,118],t:{k808:"X...X...X...X...",sub:"..X...x...X...x.",pcE:"..x..x..x..x..x.",h808:"x.x.x.x.x.x.x.x.",snap:"....o.......o..."}}
);
function icon(k){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+IC[ICO[k]||"drum"]+'</svg>'}
window.NeoRit={icon:icon,ICO:ICO,TRIM:TRIM,RITMOS:RITMOS,INST:INST,VARP:VARP,SND:SND,SWV:[0,.14,.25,.33],SWN:["Ninguno","Suave","Medio","Triplete"],METERS:["2/4","3/4","4/4","6/8"],
 setCtx:function(a){ac=a;decodeSamples()},len:ritLen,bar:ritBar,spb:ritSpb,
 vel:function(c){return c==="X"?1:c==="x"?.72:c==="o"?.42:0},
 stepOpts:function(r){var bar=ritBar(r);return bar===12?[12,24,48,96]:[8,16,32,64]}};
})();
