// Original 64-unit chess silhouettes. Generate static files so the same
// images work for native drag, animated pieces, promotion and shop previews.
import {mkdirSync, writeFileSync} from 'node:fs'
const sets = {
  alpine: ["#ffffff","#c0dfef","#315171","#102039","#51ccec"],
  regal: ["#fffde8","#ebc68e","#66264e","#220f31","#ffb539"],
  jade: ["#f5ffea","#9ce5ba","#156366","#0b2228","#4cdfaf"]
}
for(const [set,[ivory,shade,ebony,depth,trim]] of Object.entries(sets)){
 const angular=set==='alpine',royal=set==='regal'
 const dir = 'public/pieces/'+set
 mkdirSync(dir,{recursive:true})
 for(const color of ['w','b']){
 const white=color==='w'
 const ink=white?'#20232c':'#090e19'
 const detail=white?ink:'#ecf7ff'
 const path=(d,fill='url(#body)')=>`<path fill="${fill}" d="${d}"/>`
 const line=d=>`<path fill="none" stroke="${detail}" stroke-width="2.5" d="${d}"/>`
 const ball=(x,y,r,fill='url(#body)')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
 const collar=path(angular?'M19 30H45V36H19Z':'M20 30H44Q50 33 44 36H20Q14 33 20 30Z',trim)
 const base=path(angular?'M21 33H43L47 48L55 53V59H9V53L17 48Z':'M22 33H42Q40 44 49 48Q55 50 55 58H9Q9 50 15 48Q24 44 22 33Z')+line('M17 50H47')+(royal?path('M32 36L37 42L32 48L27 42Z',trim):'')
 const crown=path(angular?'M18 31L9 12L24 20L32 6L40 20L55 12L46 31Z':'M18 32L10 13L23 21L32 8L41 21L54 13L46 32Z')+[[10,12],[32,8],[54,12]].map(([x,y])=>ball(x,y,3.7,trim)).join('')
 const pieces={
 P: path(angular?'M24 34H40L44 47L51 52V59H13V52L20 47Z':'M24 34H40Q39 43 46 47Q52 51 51 59H13Q12 51 18 47Q25 43 24 34Z')+line('M21 50H43')+ball(32,23,12.5)+collar,
 B: base+ball(32,8,4,trim)+path(angular?'M21 32L16 23L32 10L48 23L43 32Z':'M21 32Q8 22 32 9Q56 22 43 32Z')+line('M30 25L39 15')+collar,
 R:base+path('M19 32L12 25V9H22V16H27V9H37V16H42V9H52V25L45 32Z')+line('M18 24H46')+collar,
 K:base+path('M29 4H35V10H41V16H35V24H29V16H23V10H29Z',trim)+path(angular?'M19 32L11 21L17 16L32 23L47 16L53 21L45 32Z':'M19 33C1 25 17 8 32 23C47 8 63 25 45 33Z')+line('M32 24V30')+collar,
 Q:base+crown+collar,
 N:path(angular?'M15 49L34 32L18 39L9 32L20 16L26 14L26 5L36 12L43 8L51 24L49 48L55 53V59H9V53Z':'M15 49Q16 42 34 31L18 39Q10 40 9 31L21 14L26 13L25 5L36 12L42 8Q56 16 49 48Q55 51 55 59H9Q9 52 15 49Z')+ball(26,22,2,detail)+line('M17 50H47')+line(angular?'M38 16L45 26L43 41':'M38 16Q48 25 43 41')+ball(16,32,1.1,detail)
 }
 for(const [type,piece] of Object.entries(pieces)){
 writeFileSync(`${dir}/${color}${type}.svg`,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="body" x2="90%" y2="60%"><stop stop-color="${white?ivory:ebony}"/><stop offset="1" stop-color="${white?shade:depth}"/></linearGradient></defs><g stroke="${ink}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${piece}</g></svg>\n`)
 }
 }
}
