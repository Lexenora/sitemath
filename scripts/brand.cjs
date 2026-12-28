// SiteMath · JeanCarloEM · https://github.com/Lexenora/sitemath · MPL-2.0 · RCF §22
// Ferramentas isoladas para regenerar a marca, fora do build e do pacote:
// npm install --prefix .tmp/brand-tools --ignore-scripts @resvg/resvg-js@2.6.2 @fontsource/inter@5.2.6 opentype.js@1.3.4
// node scripts/brand.cjs
const {createRequire} = require("node:module");
const {resolve} = require("node:path");
const {mkdirSync, writeFileSync} = require("node:fs");
const tools = createRequire(resolve(__dirname, "../.tmp/brand-tools/package.json"));
const {Resvg} = tools("@resvg/resvg-js");
const font = tools("opentype.js").loadSync(resolve(__dirname, "../.tmp/brand-tools/node_modules/@fontsource/inter/files/inter-latin-800-normal.woff"));
const directory = resolve(__dirname, "../brand");
mkdirSync(directory, {recursive:true});
const save = (name, data) => writeFileSync(resolve(directory, name), data);
const navy = "#08111F", mint = "#62DFBF", teal = "#006B59", ice = "#EDF4FF";
const palettes = {light:[teal,navy], dark:[mint,ice], black:["#000000","#000000"],
  white:["#FFFFFF","#FFFFFF"], gray:["#656565","#292929"]};
const svg = (w,h,body) => '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+body+'</svg>\n';
const group = (x,y,k,body) => '<g transform="translate('+x+' '+y+') scale('+k+')">'+body+'</g>';
const rect = (w,h,c,r=0) => '<rect width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>';
function symbol(color, tiny=false) {
  const d = tiny ? "M64 0H240L192 48H80L48 80V144H176V176H32L0 144V64Z"
    : "M64 8H238L186 60H86L56 90V138H184V166H34L0 132V72Z";
  return '<g fill="'+color+'"><path d="'+d+'"/><path transform="rotate(180 128 128)" d="'+d+'"/></g>';
}
// Contornos em vez de depender de fontes externas. Ajuste de -45 milésimos de em.
const paths = font.getPaths("SiteMath",0,0,200,{letterSpacing:-0.045,kerning:true});
const bounds = paths.map(p=>p.getBoundingBox());
const left = bounds[0].x1;
const width = Math.ceil(bounds.at(-1).x2-left);
const baseline = Math.round(-(Math.min(...bounds.map(b=>b.y1))+Math.max(...bounds.map(b=>b.y2)))/2);
function word(accent,ink) {
  return group(-left,baseline,1,paths.map((p,i)=>'<path fill="'+(i<4?ink:accent)+'" d="'+p.toPathData(3)+'"/>').join(""));
}
const png = (source,width) => new Resvg(source,{fitTo:{mode:"width",value:width}}).render().asPng();
const lockWidth = width+296;
const lock = (accent,ink) => symbol(accent)+group(296,128,1,word(accent,ink));
for (const [name,[accent,ink]] of Object.entries(palettes)) {
  const formats = {
    symbol:svg(256,256,symbol(accent)),
    horizontal:svg(lockWidth,256,lock(accent,ink)),
    vertical:svg(width,640,group(width/2-208,0,1.625,symbol(accent))+group(0,548,1,word(accent,ink)))
  };
  for (const [layout,source] of Object.entries(formats)) {
    const file = layout+"-"+name;
    save(file+".svg",source);
    const sizes = layout==="symbol" ? [16,32,48,64,128,256,512,1024,2048,4096] : [128,256,512,1024,2048,4096];
    for(const n of sizes) save(file+"-"+n+".png",png(n===16?svg(256,256,symbol(accent,true)):source,n));
  }
}
const icon = (n) => svg(256,256,rect(256,256,navy,n>=180?0:48)+group(32,32,.75,symbol(mint,n<=32)));
save("favicon.svg",icon(16));
const frames = [16,32,48].map(n=>png(icon(n),n));
const header = Buffer.alloc(6+16*frames.length);
header.writeUInt16LE(1,2);
header.writeUInt16LE(frames.length,4);
let offset = header.length;
frames.forEach((frame,i)=>{
  const p=6+16*i,n=(i+1)*16;
  save("favicon-"+n+".png",frame);
  header[p]=header[p+1]=n;
  header.writeUInt16LE(1,p+4);
  header.writeUInt16LE(32,p+6);
  header.writeUInt32LE(frame.length,p+8);
  header.writeUInt32LE(offset,p+12);
  offset+=frame.length;
});
save("favicon.ico",Buffer.concat([header,...frames]));
for(const n of [180,192,512]) save("icon-"+n+".png",png(icon(n),n));
const card = svg(1200,630,rect(1200,630,navy)+group(144,315-128*912/lockWidth,912/lockWidth,lock(mint,ice)));
save("share.svg",card);
for (const n of [1200,2400]) save("share-"+n+".png",png(card,n));
console.log({lockWidth,width});
