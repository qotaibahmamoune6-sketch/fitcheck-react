/* Illustrations de tenues fictives (reprises de l'app FitCheck d'origine, js/data.js) :
   aucune photo de vraie personne, aucune image chargée depuis un autre site. */

const SHAPES = {
  jacket:
    '<path d="M110 70 L150 92 L190 70 L240 100 L262 205 L232 210 L224 150 L224 300 L76 300 L76 150 L68 210 L38 205 L60 100 Z" fill="FILL"/>' +
    '<path d="M150 92 L150 300 M128 80 L150 160 L172 80" stroke="rgba(0,0,0,.25)" stroke-width="5" fill="none"/>',
  bomber:
    '<path d="M108 72 L150 86 L192 72 L244 104 L262 210 L232 214 L224 160 L224 282 Q150 300 76 282 L76 160 L68 214 L38 210 L56 104 Z" fill="FILL"/>' +
    '<path d="M150 86 L150 290 M80 276 Q150 292 220 276" stroke="rgba(255,255,255,.35)" stroke-width="6" fill="none"/>',
  shoes:
    '<path d="M30 200 Q30 160 66 160 L102 160 Q120 186 160 190 Q190 194 190 220 L190 232 L30 232 Z" fill="FILL"/>' +
    '<path d="M110 270 Q110 230 146 230 L182 230 Q200 256 240 260 Q270 264 270 290 L270 302 L110 302 Z" fill="FILL" opacity=".85"/>' +
    '<path d="M30 226 L190 226 M110 296 L270 296" stroke="ALT" stroke-width="7"/>',
  loafers:
    '<path d="M40 214 Q40 180 80 178 L150 178 Q196 182 200 214 L200 228 L40 228 Z" fill="FILL"/>' +
    '<path d="M100 272 Q100 238 140 236 L210 236 Q256 240 260 272 L260 286 L100 286 Z" fill="FILL" opacity=".85"/>' +
    '<path d="M70 196 L130 196 M130 254 L190 254" stroke="ALT" stroke-width="6" stroke-linecap="round"/>',
  top:
    '<path d="M100 80 L130 70 Q150 98 170 70 L200 80 L252 122 L226 158 L206 142 L206 292 L94 292 L94 142 L74 158 L48 122 Z" fill="FILL"/>',
  shirt:
    '<path d="M100 78 L130 68 L150 96 L170 68 L200 78 L250 120 L228 160 L206 144 L206 296 L94 296 L94 144 L72 160 L50 120 Z" fill="FILL"/>' +
    '<path d="M150 96 L150 296 M112 120 L112 296 M188 120 L188 296" stroke="ALT" stroke-width="6" fill="none" opacity=".7"/>',
  pants:
    '<path d="M95 60 L205 60 L216 302 L166 302 L150 132 L134 302 L84 302 Z" fill="FILL"/>' +
    '<path d="M95 78 L205 78" stroke="rgba(0,0,0,.25)" stroke-width="5"/>',
  wide:
    '<path d="M100 60 L200 60 L240 302 L162 302 L150 140 L138 302 L60 302 Z" fill="FILL"/>' +
    '<path d="M100 78 L200 78" stroke="rgba(0,0,0,.25)" stroke-width="5"/>',
  shorts:
    '<path d="M90 110 L210 110 L222 230 L162 236 L150 170 L138 236 L78 230 Z" fill="FILL"/>' +
    '<path d="M90 128 L210 128" stroke="rgba(0,0,0,.25)" stroke-width="5"/>',
  outfit:
    '<g transform="translate(75 14) scale(.5)"><path d="M100 80 L130 70 Q150 98 170 70 L200 80 L252 122 L226 158 L206 142 L206 292 L94 292 L94 142 L74 158 L48 122 Z" fill="FILL"/></g>' +
    '<g transform="translate(75 154) scale(.5)"><path d="M95 60 L205 60 L216 302 L166 302 L150 132 L134 302 L84 302 Z" fill="ALT"/></g>',
  tote:
    '<path d="M112 140 Q112 76 150 76 Q188 76 188 140" stroke="FILL" stroke-width="12" fill="none"/>' +
    '<path d="M76 140 L224 140 L232 300 L68 300 Z" fill="FILL"/>',
  backpack:
    '<rect x="82" y="96" width="136" height="200" rx="40" fill="FILL"/>' +
    '<rect x="108" y="196" width="84" height="64" rx="14" fill="ALT" opacity=".8"/>' +
    '<path d="M126 96 Q126 66 150 66 Q174 66 174 96" stroke="FILL" stroke-width="12" fill="none"/>',
};

/* Encombrement réel de chaque silhouette [x1, y1, x2, y2] : sert à la cadrer au plus juste dans son panneau. */
const BBOX = {
  jacket: [38, 70, 262, 300], bomber: [38, 72, 262, 300], shoes: [30, 160, 270, 302], loafers: [40, 178, 260, 286],
  top: [48, 68, 252, 296], shirt: [50, 68, 250, 296], pants: [84, 60, 216, 302], wide: [60, 60, 240, 302],
  shorts: [78, 110, 222, 236], outfit: [99, 48, 201, 305], tote: [68, 70, 232, 300], backpack: [82, 60, 218, 296],
};

/**
 * Une tenue complète, de la tête aux pieds, sur un seul fond (format vertical 4:5, 320 × 400).
 * items : [{ shape, fill, alt? }] du haut vers le bas ; chaque pièce occupe une bande horizontale.
 */
export function lookImage({ bg, items }) {
  const W = 320, H = 400, padTop = 58, padBottom = 54; // marges : étiquettes en haut et en bas de la photo
  const weights = items.map((it) => (it.shape === "shoes" || it.shape === "loafers" ? 0.55 : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  let y = padTop, body = '<rect width="' + W + '" height="' + H + '" fill="' + bg + '"/>';
  items.forEach((it, i) => {
    const bandH = ((H - padTop - padBottom) * weights[i]) / total;
    const [x1, y1, x2, y2] = BBOX[it.shape];
    const bw = x2 - x1, bh = y2 - y1;
    const scale = Math.min((W * 0.62) / bw, (bandH * 0.9) / bh, 2.2);
    const cx = W / 2, cy = y + bandH / 2;
    const tx = cx - (x1 + bw / 2) * scale, ty = cy - (y1 + bh / 2) * scale;
    body += '<g transform="translate(' + tx.toFixed(1) + " " + ty.toFixed(1) + ") scale(" + scale.toFixed(3) + ')">' +
      SHAPES[it.shape].replace(/FILL/g, it.fill).replace(/ALT/g, it.alt || "#ffffff") + "</g>";
    y += bandH;
  });
  body += '<ellipse cx="160" cy="' + (H - padBottom + 6) + '" rx="70" ry="7" fill="#000" opacity=".07"/>';
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '">' + body + "</svg>");
}
