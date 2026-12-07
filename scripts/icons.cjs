// Génère icônes PWA, favicon et image Open Graph (canvas dans Chromium headless).
// Usage : NODE_PATH=<...>/node_modules node scripts/icons.cjs
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const out = path.join(__dirname, '..', 'public');
const draw = `
function logo(ctx, S, pad, round) {
  const g = ctx.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, '#ffb38a'); g.addColorStop(1, '#f2667a');
  ctx.fillStyle = g;
  if (round) { const r = S * 0.22; ctx.beginPath(); ctx.moveTo(r, 0); ctx.arcTo(S, 0, S, S, r); ctx.arcTo(S, S, 0, S, r); ctx.arcTo(0, S, 0, 0, r); ctx.arcTo(0, 0, S, 0, r); ctx.fill(); }
  else ctx.fillRect(0, 0, S, S);
  const u = (S - pad * 2) / 100; ctx.save(); ctx.translate(pad, pad);
  // trajectoire de saut
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 5 * u; ctx.lineCap = 'round'; ctx.setLineDash([2 * u, 9 * u]);
  ctx.beginPath(); ctx.moveTo(12 * u, 82 * u); ctx.quadraticCurveTo(30 * u, 8 * u, 58 * u, 34 * u); ctx.stroke(); ctx.setLineDash([]);
  // colis
  ctx.save(); ctx.translate(62 * u, 52 * u); ctx.rotate(-0.2);
  ctx.fillStyle = '#fff6e8'; ctx.fillRect(-24 * u, -20 * u, 48 * u, 40 * u);
  ctx.fillStyle = '#3fc1c9'; ctx.fillRect(-4 * u, -20 * u, 8 * u, 40 * u); ctx.fillRect(-24 * u, -4 * u, 48 * u, 8 * u);
  ctx.strokeStyle = '#7a3b4a'; ctx.lineWidth = 3 * u; ctx.strokeRect(-24 * u, -20 * u, 48 * u, 40 * u);
  ctx.restore();
  // ressort
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 5 * u; ctx.beginPath();
  for (let i = 0; i <= 4; i++) { const y = 74 * u + i * 4.5 * u; ctx.moveTo(48 * u, y); ctx.lineTo(76 * u, y + 2.2 * u); }
  ctx.stroke(); ctx.restore();
}`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent('<canvas id=c></canvas>');
  const shot = async (W, H, body, file) => {
    const data = await p.evaluate(({ W, H, body, draw }) => {
      const c = document.getElementById('c'); c.width = W; c.height = H; const ctx = c.getContext('2d');
      eval(draw); eval(body); return c.toDataURL('image/png');
    }, { W, H, body, draw });
    fs.writeFileSync(path.join(out, file), Buffer.from(data.split(',')[1], 'base64'));
  };
  await shot(192, 192, 'logo(ctx,192,22,true)', 'icons/icon-192.png');
  await shot(512, 512, 'logo(ctx,512,58,true)', 'icons/icon-512.png');
  await shot(512, 512, 'logo(ctx,512,110,false)', 'icons/maskable-512.png');
  await shot(180, 180, 'logo(ctx,180,22,false)', 'icons/apple-touch-icon.png');
  await shot(48, 48, 'logo(ctx,48,4,true)', 'icons/favicon-48.png');
  await shot(1200, 630, `
    const g = ctx.createLinearGradient(0,0,0,630); g.addColorStop(0,'#ffd9b8'); g.addColorStop(0.55,'#ffb7a1'); g.addColorStop(0.56,'#3fc1c9'); g.addColorStop(1,'#2a9fb0');
    ctx.fillStyle=g; ctx.fillRect(0,0,1200,630);
    const cols=['#f4a58a','#9fe0c4','#f6e27a','#c6b5ef','#fbf6ee'];
    for(let i=0;i<14;i++){const w=60+((i*37)%70),h=120+((i*53)%180),x=i*90-20;ctx.fillStyle=cols[i%5];ctx.fillRect(x,346-h,w,h+10);ctx.fillStyle='rgba(122,59,74,.18)';for(let r=0;r<h-30;r+=26)for(let c=10;c<w-14;c+=22)ctx.fillRect(x+c,346-h+14+r,10,14);}
    ctx.save(); ctx.translate(820,90); logo(ctx,300,30,true); ctx.restore();
    ctx.fillStyle='#4a1f2c'; ctx.font='800 118px system-ui, Segoe UI, sans-serif'; ctx.fillText('Parcelope',70,170);
    ctx.font='600 40px system-ui, Segoe UI, sans-serif'; ctx.fillStyle='#5b2a37'; ctx.fillText('Rooftop courier · free · 60 fps',74,236);
  `, 'og.png');
  await b.close();
  fs.writeFileSync(path.join(out, 'favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb38a"/><stop offset="1" stop-color="#f2667a"/></linearGradient></defs><rect width="64" height="64" rx="14" fill="url(#g)"/><g transform="translate(38 30) rotate(-11)"><rect x="-15" y="-12" width="30" height="24" fill="#fff6e8" stroke="#7a3b4a" stroke-width="2"/><rect x="-2.5" y="-12" width="5" height="24" fill="#3fc1c9"/><rect x="-15" y="-2.5" width="30" height="5" fill="#3fc1c9"/></g><path d="M28 46l18 1.5M28 49.5l18 1.5M28 53l18 1.5" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`);
  console.log('icônes ok');
})();
