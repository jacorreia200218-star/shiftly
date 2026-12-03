/**
 * Prepara o export web para o GitHub Pages e para "Adicionar ao ecrã principal" no iPhone:
 * - meta tags de web app iOS (ecrã inteiro, barra de estado, áreas seguras);
 * - manifest + ícone;
 * - 404.html = index.html (SPA: abrir qualquer rota diretamente funciona).
 */
const fs = require('fs');
const path = require('path');

const dist = path.join(__dirname, '..', 'dist');
const base = '/shiftly';
const indexPath = path.join(dist, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');

fs.copyFileSync(path.join(__dirname, '..', 'assets', 'icon.png'), path.join(dist, 'apple-touch-icon.png'));
fs.writeFileSync(path.join(dist, 'manifest.json'), JSON.stringify({
  name: 'Shiftly', short_name: 'Shiftly', lang: 'pt-PT', start_url: `${base}/`, scope: `${base}/`,
  display: 'standalone', background_color: '#F2F2F7', theme_color: '#F2F2F7',
  icons: [{ src: `${base}/apple-touch-icon.png`, sizes: '1024x1024', type: 'image/png' }],
}, null, 2));

const head = [
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="default">',
  '<meta name="apple-mobile-web-app-title" content="Shiftly">',
  `<link rel="apple-touch-icon" href="${base}/apple-touch-icon.png">`,
  `<link rel="manifest" href="${base}/manifest.json">`,
].join('\n');

html = html
  .replace(/<html[^>]*>/, '<html lang="pt-PT">')
  .replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">')
  .replace('</head>', `${head}\n</head>`);
if (!/<title>/.test(html)) html = html.replace('</head>', '<title>Shiftly</title>\n</head>');

fs.writeFileSync(indexPath, html);
fs.copyFileSync(indexPath, path.join(dist, '404.html'));
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log('web-postbuild: ok');
