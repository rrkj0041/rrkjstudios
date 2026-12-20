// Builds cover.html: a page that draws Slinqo covers from the game's own level generator, colours and font.
// node build.js <slinqo/play/index.html> <out dir>
// Open cover.html?layout=square|portrait|landscape and screenshot it at 800x800, 1080x1920 or 1920x1080.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(process.argv[2], 'utf8'), out = process.argv[3];
const logic = html.slice(html.indexOf('// ---- pure logic'), html.indexOf('window.__slinqo='));
const font = html.split('\n').find(l => l.startsWith('@font-face') && l.includes('font-weight:700'));
if (!logic || !font) throw new Error('could not find game logic or font');

const page = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
${font}
*{box-sizing:border-box}
html,body{margin:0;width:100%;height:100%;overflow:hidden}
body{font-family:Fredoka,sans-serif;color:#2a1435;
  background:radial-gradient(ellipse at 50% 42%,#ffd36b 0%,#ffb627 55%,#f39c12 100%)}
#stage{position:absolute;inset:0}
.title{position:absolute;font-weight:700;letter-spacing:.02em;line-height:1;white-space:nowrap;
  text-shadow:0 .06em 0 rgba(42,20,53,.18)}
svg{position:absolute;overflow:visible;filter:drop-shadow(0 18px 26px rgba(42,20,53,.35))}
</style></head><body><div id="stage"></div><script>
{
${logic}
const COLORS=['#ff6b6b','#4dabf7','#ffd43b','#b197fc','#63e6be','#ff922b'];
const NS='http://www.w3.org/2000/svg';
const q=new URLSearchParams(location.search),layout=q.get('layout')||'square';
// Per layout: level, where the board goes (x,y,size in px), title box, and which way the sliding arrow leaves.
const L={
  square:{level:103,board:[110,205,580],title:[400,28,150,'center'],dir:'r'},
  portrait:{level:92,board:[20,640,1040],title:[540,240,250,'center'],dir:'r'},
  landscape:{level:73,board:[930,100,880],title:[480,400,250,'center'],dir:'r'},
}[layout];
const W=innerWidth,H=innerHeight,stage=document.getElementById('stage');
const lv=generate(L.level),n=lv.n,g=makeGrid(n,lv.pieces);
// Board bounds of the shape, padded, in svg units (10 per cell), as the game does.
let r0=n,r1=0,c0=n,c1=0;for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(lv.mask[r][c]){r0=Math.min(r0,r);r1=Math.max(r1,r);c0=Math.min(c0,c);c1=Math.max(c1,c)}
const bx=c0*10-4,by=r0*10-4,bw=(c1-c0+1)*10+8,bh=(r1-r0+1)*10+8,side=Math.max(bw,bh);
const vb=[bx-(side-bw)/2,by-(side-bh)/2,side,side];
let back='',pegs='';
for(let r=0;r<n;r++){let c=0;while(c<n){if(!lv.mask[r][c]){c++;continue}let e=c;while(e+1<n&&lv.mask[r][e+1])e++;
  back+='<rect x="'+(c*10-1.5)+'" y="'+(r*10-1.5)+'" width="'+((e-c+1)*10+3)+'" height="13" rx="4"/>';
  pegs+='<rect x="'+(c*10)+'" y="'+(r*10)+'" width="'+((e-c+1)*10)+'" height="10"/>';c=e+1}}
const [px,py,ps]=L.board;
const svg=document.createElementNS(NS,'svg');
svg.setAttribute('viewBox',vb.join(' '));svg.style.left=px+'px';svg.style.top=py+'px';svg.style.width=ps+'px';svg.style.height=ps+'px';
svg.innerHTML='<defs><pattern id="peg" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="1" fill="#46305a"/></pattern></defs>'+
  '<g fill="#2a1435">'+back+'</g><g fill="url(#peg)">'+pegs+'</g><g id="arws"></g>';
stage.appendChild(svg);
// The arrow that slides out: a free arrow heading the chosen way, nearest that edge.
const DV={u:[-1,0],r:[0,1],d:[1,0],l:[0,-1]};
const free=lv.pieces.filter(p=>!blocker(g,n,p)&&p.k===L.dir);
// Cells between an arrow's head and the edge of the shape, in the direction it leaves.
const edge=p=>{const h=p.cells[p.cells.length-1],[dr,dc]=DV[p.k];let r=h[0]+dr,c=h[1]+dc,s=0;
  while(r>=0&&c>=0&&r<n&&c<n&&lv.mask[r][c]){s++;r+=dr;c+=dc}return s};
// A longish arrow near the middle of the shape's height reads best as "sliding out".
const mid=(r0+r1)/2,midDist=p=>Math.abs(p.cells[p.cells.length-1][0]-mid);
free.sort((a,b)=>(Math.min(b.cells.length,8)-Math.min(a.cells.length,8))||(midDist(a)-midDist(b)));
const mover=free[0];
const layer=svg.querySelector('#arws'),W2=n*10;
for(const p of lv.pieces){
  const[dr,dc]=DV[p.k],pts=p.cells.map(([r,c])=>[c*10+5,r*10+5]),h=pts[pts.length-1];
  let bodyLen=(pts.length-1)*10-1;
  const far=[h[0]+dc*(W2+bodyLen+20),h[1]+dr*(W2+bodyLen+20)];
  let d='M'+pts.map(v=>v.join(' ')).join('L')+'L'+far.join(' ');
  if(pts.length===1){d='M'+(h[0]-dc*4)+' '+(h[1]-dr*4)+'L'+far.join(' ');bodyLen=3}
  const col=COLORS[p.id%COLORS.length];
  const G=document.createElementNS(NS,'g');
  G.innerHTML='<path d="'+d+'" fill="none" stroke="'+col+'" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="'+bodyLen+' 100000"/>'+
    '<path d="M-.6 -3.3L3.7 0L-.6 3.3Z" fill="'+col+'" stroke="'+col+'" stroke-width="1" stroke-linejoin="round"/>';
  layer.appendChild(G);
  const vis=G.children[0],head=G.children[1];
  // Slide the chosen arrow partway out along its own path, as the game's animation does.
  // Head ends up about two cells past the shape's edge; the tail stays on the board.
  const o=p===mover?Math.min(edge(p)*10+22,bodyLen*.6+edge(p)*10):0;
  vis.style.strokeDashoffset=-o;
  const A=vis.getPointAtLength(bodyLen+o-1),B=vis.getPointAtLength(bodyLen+o);
  head.setAttribute('transform','translate('+B.x+' '+B.y+') rotate('+Math.atan2(B.y-A.y,B.x-A.x)*180/Math.PI+')');
}
const [tx,ty,tsize,align]=L.title;
const t=document.createElement('div');t.className='title';t.textContent='Slinqo';
t.style.fontSize=tsize+'px';t.style.top=ty+'px';
if(align==='center'){t.style.left=tx+'px';t.style.transform='translateX(-50%)'}else t.style.left=tx+'px';
stage.appendChild(t);
document.title='ready';
}
</script></body></html>`;
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'cover.html'), page);
console.log('wrote', path.join(out, 'cover.html'), page.length, 'bytes');
