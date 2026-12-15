const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const dir = process.argv[2]; const scale = +process.argv[3] || 1;
  const b = await chromium.launch(); const p = await b.newPage({ deviceScaleFactor: scale });
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.svg'))) {
    const svg = fs.readFileSync(path.join(dir, f), 'utf8');
    const [, w, h] = svg.match(/viewBox="0 0 (\S+) (\S+)"/);
    await p.setViewportSize({ width: Math.ceil(+w), height: Math.ceil(+h) });
    await p.setContent(`<style>html,body{margin:0;background:transparent}</style>${svg}`);
    await p.locator('svg').screenshot({ path: path.join(dir, f.replace('.svg', '.png')), omitBackground: true });
  }
  await b.close();
})();
