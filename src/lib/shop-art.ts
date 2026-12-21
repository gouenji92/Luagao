// Hình minh họa cho các mặt hàng chưa mở bán.
function pack(color:string, title:string, weight:string) {
  return `<path fill="#fcf8de" d="M226 51h188l-6 38 24 218-14 36H222l-14-36 24-218z"/>
  <path fill="${color}" d="M226 51h188l-4 25H230zm-16 245q110-68 220 0l2 11-14 36H222l-14-36z"/>
  <path fill="#000" opacity=".1" d="M408 89l24 218-14 36-21-41zM232 89l-24 218 14 36 19-41z"/>
  <circle cx="320" cy="139" r="42" fill="${color}"/>
  <path d="M320 164q-7-44 28-51-1 29-28 32m0 9q-28-6-27-30 25 3 27 30" fill="#fbe089"/>
  <text x="320" y="224" font-size="32" fill="${color}">${title}</text>
  <text x="320" y="316" font-size="23" fill="white">${weight}</text>`;
}
const glove = `<path d="M-47 97l-14-152q2-22 19-11l9 64-4-95q4-18 21-7l9 96 1-107q12-19 24 0l4 108 9-89q12-14 22 0L51 25l24-34q22-16 24 9L51 89v39h-98z" fill="#eba832"/>
<path d="M-47 82h98v46h-98z" fill="#264b42"/><path d="M-34 3Q9-19 41 8L17 65h-40z" fill="#ffcf64"/>`;
const tray = Array.from({length:60},(_,i)=>{
  const x=42*(i%10), y=40*Math.floor(i/10);
  return `<rect x="${x}" y="${y}" width="36" height="34" rx="8" fill="#132f28"/><ellipse cx="${x+18}" cy="${y+18}" rx="13" ry="10" fill="#765037"/><path transform="translate(${x+18} ${y+18})" d="M0 0Q-16-4-14-16Q0-12 0 0Q0-16 14-20Q14-3 0 0" fill="#92d957"/>`;
}).join("");
const art = [
  pack("#206544","ST25","5 kg"),
  `<path d="M368 124h57q54 0 20 68l-51 71" fill="none" stroke="#15433f" stroke-width="24"/>
  <path d="M269 158l-50 56v109q0 20 26 20h145q25 0 25-20V214l-50-56" fill="#189882"/>
  <rect x="260" y="95" width="115" height="76" rx="15" fill="#174944"/>
  <path d="M261 104h-76v23h76M307 56h19v40h-19" fill="#123832"/>
  <rect x="263" y="39" width="107" height="24" rx="10" fill="#f6b338"/>
  <rect x="172" y="99" width="39" height="32" rx="6" fill="#f6b338"/>
  <path d="M165 113l-62-24m61 27H83m82 5-62 21" stroke="#4ba8aa" stroke-width="5" stroke-dasharray="8 7"/>
  <rect x="240" y="216" width="154" height="97" rx="15" fill="#e1f5da"/>
  <text x="317" y="278" font-size="40" fill="#174944">2 L</text>`,
  pack("#92452a","HỮU CƠ","20 kg"),
  `<g transform="translate(221 190) rotate(-19)">${glove}</g><g transform="translate(419 201) rotate(19) scale(-1 1)">${glove}</g>`,
  `<g transform="translate(79 127) skewX(16) scale(1 .72)"><rect x="-10" y="-10" width="435" height="272" rx="14" fill="#112e27"/><rect x="-10" y="-10" width="435" height="253" rx="14" fill="#346351"/>${tray}</g>`,
];
export function illustration(i:number) {
  if (i===5) return "/images/st25-rice-harvest.jpg";
  const bg = ["#e8eed4","#d4eeef","#f2e0cc","#fae9cf","#d9edda"][i];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" width="640" height="400" font-family="Arial,sans-serif" font-weight="bold" text-anchor="middle">
    <rect width="640" height="400" fill="${bg}"/><circle cx="320" cy="190" r="164" fill="#fff" opacity=".48"/>
    <ellipse cx="320" cy="342" rx="179" ry="15" fill="#173d2c" opacity=".12"/>${art[i]}</svg>`;
  return "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
}
