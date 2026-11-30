// Cubic edges define a folded sheet. Interpolating them gives the surface its fine grain.
const surfaces = [
  {
    color: 'under',
    left: [
      [610, -84],
      [505, 1],
      [370, 75],
      [329, 171],
      [282, 277],
      [409, 300],
      [714, 279],
    ],
    right: [
      [758, -62],
      [620, 46],
      [512, 127],
      [465, 218],
      [412, 322],
      [563, 315],
      [742, 300],
    ],
  },
  {
    color: 'lip',
    left: [
      [342, 99],
      [270, 179],
      [227, 256],
      [294, 278],
      [375, 305],
      [557, 206],
      [736, 171],
    ],
    right: [
      [361, 132],
      [315, 204],
      [252, 267],
      [305, 287],
      [403, 324],
      [589, 249],
      [740, 209],
    ],
  },
  {
    color: 'face',
    left: [
      [470, -78],
      [445, -1],
      [398, 62],
      [302, 155],
      [210, 245],
      [220, 312],
      [365, 273],
      [487, 236],
      [573, 154],
      [736, 138],
    ],
    right: [
      [636, -40],
      [547, 35],
      [498, 97],
      [418, 173],
      [340, 247],
      [284, 288],
      [310, 288],
      [414, 299],
      [596, 244],
      [740, 204],
    ],
  },
];

function path(points) {
  return (
    'M' +
    points[0].join(' ') +
    ' C' +
    points
      .slice(1)
      .map((point) => point.join(' '))
      .join(' ')
  );
}
function reverse(points) {
  return [...points].reverse();
}
function interpolate(a, b, t) {
  return a.map((p, i) => p.map((n, j) => +(n + (b[i][j] - n) * t).toFixed(2)));
}
function sheet({ color, left, right }) {
  const outline =
    path(left) +
    ' L' +
    reverse(right)[0].join(' ') +
    ' C' +
    reverse(right)
      .slice(1)
      .map((p) => p.join(' '))
      .join(' ') +
    ' Z';
  const grain = Array.from({ length: 82 }, (_, i) => {
    const t = i / 81;
    return `<path d="${path(interpolate(left, right, t))}" stroke="${i % 4 === 0 ? '#5f409d' : '#fff9f5'}" opacity="${i % 4 === 0 ? 0.12 : 0.32}" stroke-width="${i % 4 === 0 ? 0.55 : 0.7}"/>`;
  }).join('');
  return `<path d="${outline}" fill="url(#${color})"/><g fill="none">${grain}</g><path d="${path(left)}" fill="none" stroke="#fffaf0" stroke-width="1.15" opacity=".85"/>`;
}
export const ribbon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="128 -16 570 403" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="under" x1="25%" y1="90%" x2="92%" y2="13%"><stop stop-color="#7562da"/><stop offset=".23" stop-color="#af69f0"/><stop offset=".53" stop-color="#ed94cc"/><stop offset=".78" stop-color="#feb587"/><stop offset="1" stop-color="#ffe1ab"/></linearGradient>
<linearGradient id="lip" x1="0%" y1="40%" x2="100%" y2="68%"><stop stop-color="#b9acf8"/><stop offset=".28" stop-color="#6852ce"/><stop offset=".65" stop-color="#f298be"/><stop offset="1" stop-color="#ffbd70"/></linearGradient>
<linearGradient id="face" x1="5%" y1="88%" x2="90%" y2="12%"><stop stop-color="#c3d2ff"/><stop offset=".13" stop-color="#a699ff"/><stop offset=".28" stop-color="#ad80f0"/><stop offset=".43" stop-color="#d79ae8"/><stop offset=".55" stop-color="#f9aebd"/><stop offset=".66" stop-color="#ffa57e"/><stop offset=".81" stop-color="#ffd18c"/><stop offset="1" stop-color="#fff1c6"/></linearGradient>
<radialGradient id="aura"><stop stop-color="#edc8f6" stop-opacity=".55"/><stop offset=".58" stop-color="#e8defb" stop-opacity=".45"/><stop offset="1" stop-color="#f5f4ff" stop-opacity="0"/></radialGradient>
<pattern id="grid" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M34 0H0V34" fill="none" stroke="#d4c9e9" stroke-width=".7" opacity=".55"/></pattern>
<linearGradient id="fade"><stop stop-color="white" stop-opacity="0"/><stop offset=".35" stop-color="white" stop-opacity=".4"/><stop offset="1" stop-color="white"/></linearGradient>
<mask id="gridfade"><rect x="100" y="-60" width="720" height="600" fill="url(#fade)"/></mask>
</defs>
<ellipse cx="482" cy="197" rx="345" ry="228" fill="url(#aura)"/>
<path d="M100-50h700v530H100z" fill="url(#grid)" mask="url(#gridfade)"/>
${surfaces.map(sheet).join('')}</svg>`;
