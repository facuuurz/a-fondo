// Road signs and billboards, painted on one 2048 px sheet: 4 pairs of signs above, 4 billboards below.
'use strict';
function paintSigns(brain) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 2048;
  const x = c.getContext('2d'), F = '"Overpass","Highway Gothic","Arial Narrow",Arial,sans-serif';
  const S = [[['Acceso Norte', 'Tigre', '9'], ['Ruta 8', 'Pilar', '42 km']], [['Ruta 9', 'Zárate', '78 km'], ['Rosario', '', '286 km']], [['Av. Gral. Paz', 'Salida', '1 km'], ['Centro', 'Puerto', '15 km']], [['Paraná', 'Ruta 12', '451 km'], ['Velocidad', 'máxima', '130']]];
  S.forEach((p, i) => p.forEach((t, k) => {
    const X = k * 1024, Y = i * 256; x.fillStyle = '#04502f'; x.fillRect(X, Y, 1024, 256); x.strokeStyle = '#e8efe9'; x.lineWidth = 9; x.beginPath(); x.roundRect(X + 14, Y + 14, 996, 228, 22); x.stroke();
    x.fillStyle = '#f2f6f2'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = `800 92px ${F}`; x.fillText(t[0], X + 52, Y + 84, 620); x.font = `700 74px ${F}`; x.fillText(t[1], X + 52, Y + 180, 560); x.textAlign = 'right'; x.font = `800 98px ${F}`; x.fillText(t[2], X + 966, Y + 142, 340);
  }));
  const B = [
    () => { x.fillStyle = '#f4efe6'; x.fillRect(0, 0, 1024, 512); x.fillStyle = '#b3122a'; x.fillRect(0, 372, 1024, 140); x.font = `900 210px ${F}`; x.fillText('SANGRÍA', 512, 205, 940); x.fillStyle = '#fff'; x.font = `800 70px ${F}`; x.fillText('Una bodega. Mil vampiros.', 512, 446, 940); },
    () => { const b = brain === 'BLOOD'; x.fillStyle = b ? '#8f0d20' : '#f3d322'; x.fillRect(0, 0, 1024, 512); x.fillStyle = b ? '#fff' : '#151515'; x.font = `800 84px ${F}`; x.fillText('Este auto corre en', 512, 116, 900); x.font = `900 270px ${F}`; x.fillText(b ? 'BLOOD' : 'JS', 512, 318, 940); },
    () => { x.fillStyle = '#0c1f3f'; x.fillRect(0, 0, 1024, 512); x.fillStyle = '#ffd34d'; x.font = `900 190px ${F}`; x.fillText('CHORIPÁN', 512, 180, 940); x.fillStyle = '#fff'; x.font = `800 88px ${F}`; x.fillText('Próxima salida, a la derecha', 512, 366, 940); }
  ];
  x.textAlign = 'center'; x.textBaseline = 'middle';
  B.forEach((f, i) => { x.save(); x.translate((i % 2) * 1024, 1024 + (i >> 1) * 512); f(); x.restore(); });
  x.fillStyle = '#eef1f2'; x.fillRect(1024, 1536, 1024, 512); x.fillStyle = '#173a8f'; x.fillRect(1024, 1536, 1024, 116); x.fillStyle = '#fff'; x.font = `700 74px ${F}`; x.fillText('A FONDO', 1536, 1598); x.fillStyle = '#111'; x.font = `800 330px ${F}`; x.fillText('AF 300 KM', 1536, 1856, 960);
  return c;
}
