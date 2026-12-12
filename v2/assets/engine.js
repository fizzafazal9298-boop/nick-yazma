/* ============================================================
NickUstası — Şekilli Nick Motoru V2 (engine.js)
Tek paylaşılan motor: 50+ stil dönüşümü, 30+ süsleyici,
kategori filtreleri, mini üreteç, sembol / emoji / kaomoji
kütüphaneleri, kopyalama, sayaç.
Türkçe karakterler (ğ ü ş ı ö ç İ i) her stilde korunur:
Unicode karşılığı yoksa birleşik işaret (combining mark)
yöntemiyle üretilir; harf asla sessizce silinmez.
============================================================ */
'use strict';

/* ---------- Yardımcılar ---------- */
function cp(n) { return String.fromCodePoint(n);}

function graphemes(s) {
if (window.Intl && Intl.Segmenter) {
try {
const seg = new Intl.Segmenter('tr', { granularity: 'grapheme'});
return Array.from(seg.segment(s), x => x.segment);
} catch (e) { /* yedek yönteme düş */}
}
return Array.from(s);
}
function graphemeLength(s) { return graphemes(s).length;}

/* Türkçe harf -> [taban harf, eklenecek birleşik işaret] */
const TR_MAP = {
'ç': ['c', '̧'], 'ğ': ['g', '̆'], 'ş': ['s', '̧'],
'ö': ['o', '̈'], 'ü': ['u', '̈'], 'ı': ['i', null],
'Ç': ['C', '̧'], 'Ğ': ['G', '̆'], 'Ş': ['S', '̧'],
'Ö': ['O', '̈'], 'Ü': ['U', '̈'], 'İ': ['I', '̇'],
'I': ['I', null]
};

/* Matematik / blok stilleri için taban kod noktaları ve istisnalar */
const MATH_BASES = {
bold: { A: 0x1D400, a: 0x1D41A, d: 0x1D7CE},
italic: { A: 0x1D434, a: 0x1D44E, d: null, exc: { h: 'ℎ'}},
bolditalic: { A: 0x1D468, a: 0x1D482, d: null},
script: { A: 0x1D49C, a: 0x1D4B6, d: null, exc: {
B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ',
e: 'ℯ', g: 'ℊ', o: 'ℴ'}},
boldscript: { A: 0x1D4D0, a: 0x1D4EA, d: null},
fraktur: { A: 0x1D504, a: 0x1D51E, d: null, exc: {
C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ'}},
boldfraktur: { A: 0x1D56C, a: 0x1D586, d: null},
doublestruck: { A: 0x1D538, a: 0x1D552, d: 0x1D7D8, exc: {
C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ'}},
sans: { A: 0x1D5A0, a: 0x1D5BA, d: 0x1D7E2},
sansbold: { A: 0x1D5D4, a: 0x1D5EE, d: 0x1D7EC},
sansitalic: { A: 0x1D608, a: 0x1D622, d: null},
sansbolditalic:{ A: 0x1D63C, a: 0x1D656, d: null},
mono: { A: 0x1D670, a: 0x1D68A, d: 0x1D7F6},
circled: { A: 0x24B6, a: 0x24D0, d: null},
negcircled: { A: 0x1F150, a: 0x1F150, d: null},
squared: { A: 0x1F130, a: 0x1F130, d: null},
negsquared: { A: 0x1F170, a: 0x1F170, d: null},
parenthesized: { A: null, a: 0x249C, d: null},
fullwidth: { A: 0xFF21, a: 0xFF41, d: 0xFF10}
};

function mathChar(ch, kind) {
const cfg = MATH_BASES[kind];
if (!cfg) return ch;
if (cfg.exc && cfg.exc[ch]) return cfg.exc[ch];
let base = ch, mark = null;
if (TR_MAP[ch]) { base = TR_MAP[ch][0]; mark = TR_MAP[ch][1];}
if (cfg.exc && cfg.exc[base]) return mark ? cfg.exc[base] + mark : cfg.exc[base];
/* ı için italik stilde noktasız i karşılığı vardır */
if (ch === 'ı' && kind === 'italic') return '𝚤';
let out = null;
if (base >= 'A' && base <= 'Z') {
if (cfg.A!== null && cfg.A!== undefined) out = cp(cfg.A + base.charCodeAt(0) - 65);
} else if (base >= 'a' && base <= 'z') {
if (cfg.a!== null && cfg.a!== undefined) out = cp(cfg.a + base.charCodeAt(0) - 97);
} else if (base >= '0' && base <= '9') {
if (kind === 'circled') {
out = base === '0'? '⓪': cp(0x2460 + Number(base) - 1);
} else if (kind === 'parenthesized') {
out = base === '0'? '0': cp(0x2474 + Number(base) - 1);
} else if (cfg.d) {
out = cp(cfg.d + Number(base));
} else {
out = base;
}
}
if (out === null) out = base; /* üst simge yoksa harfin kendisi */
return mark? out + mark: out;
}

function mathStyle(kind) {
return function (text) {
return graphemes(text).map(g => {
if (g === ' ') return kind === 'fullwidth'? '　': ' ';
const first = Array.from(g)[0];
const rest = g.slice(first.length);
return mathChar(first, kind) + rest;
}).join('');
};
}

/* Küçük büyük harf (small caps) haritası */
const SMALLCAPS = {
a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ꜰ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',
n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'
};
function smallCapsChar(ch) {
let base = ch, mark = null;
if (TR_MAP[ch]) { base = TR_MAP[ch][0]; mark = TR_MAP[ch][1];}
if (ch === 'ı') return 'ɪ';
if (ch === 'i') return 'ɪ' + '̇';
const low = base.toLowerCase();
const out = SMALLCAPS[low];
if (!out) return ch;
return mark? out + mark: out;
}

/* Üst simge (superscript) haritası */
const SUPERSCRIPT = {
a:'ᵃ',b:'ᵇ',c:'ᶜ',d:'ᵈ',e:'ᵉ',f:'ᶠ',g:'ᵍ',h:'ʰ',i:'ⁱ',j:'ʲ',k:'ᵏ',l:'ˡ',m:'ᵐ',
n:'ⁿ',o:'ᵒ',p:'ᵖ',q:'ᵠ',r:'ʳ',s:'ˢ',t:'ᵗ',u:'ᵘ',v:'ᵛ',w:'ʷ',x:'ˣ',y:'ʸ',z:'ᶻ',
A:'ᴬ',B:'ᴮ',D:'ᴰ',E:'ᴱ',G:'ᴳ',H:'ᴴ',I:'ᴵ',J:'ᴶ',K:'ᴷ',L:'ᴸ',M:'ᴹ',N:'ᴺ',
O:'ᴼ',P:'ᴾ',R:'ᴿ',T:'ᵀ',U:'ᵁ',V:'ⱽ',W:'ᵂ',
'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹'
};
function superscriptChar(ch) {
if (SUPERSCRIPT[ch]) return SUPERSCRIPT[ch];
let base = ch, mark = null;
if (TR_MAP[ch]) { base = TR_MAP[ch][0]; mark = TR_MAP[ch][1];}
if (ch === 'ı') return 'ⁱ';
if (ch === 'i') return 'ⁱ' + '̇';
if (base === 'C') return 'ᶜ' + (mark || '');
if (base === 'F') return 'ᶠ' + (mark || '');
if (base === 'S') return 'ˢ' + (mark || '');
if (base === 'Y') return 'ʸ' + (mark || '');
if (base === 'Z') return 'ᶻ' + (mark || '');
const out = SUPERSCRIPT[base];
if (!out) return ch;
return mark? out + mark: out;
}

function dictStyle(dict, fn) {
return function (text) {
return graphemes(text).map(g => {
if (g === ' ') return ' ';
const first = Array.from(g)[0];
return fn(first) + g.slice(first.length);
}).join('');
};
}

/* Ters çevirme (upside-down) haritası */
const FLIP = {
a:'ɐ',b:'q',c:'ɔ',d:'p',e:'ǝ',f:'ɟ',g:'ƃ',h:'ɥ',i:'ᴉ',j:'ɾ',k:'ʞ',l:'ʅ',m:'ɯ',
n:'u',o:'o',p:'d',q:'b',r:'ɹ',s:'s',t:'ʇ',u:'n',v:'ʌ',w:'ʍ',x:'x',y:'ʎ',z:'z',
A:'∀',B:'𐐒',C:'Ɔ',D:'ᗡ',E:'Ǝ',F:'Ⅎ',G:'⅁',H:'H',I:'I',J:'ᒐ',K:'ʞ',L:'˥',
M:'W',N:'N',O:'O',P:'Ԁ',Q:'b',R:'ᴚ',S:'S',T:'⊥',U:'∩',V:'Λ',W:'M',X:'X',Y:'⅄',Z:'Z',
'0':'0','1':'Ɩ','2':'Ƨ','3':'Ɛ','4':'4','5':'Ƽ','6':'9','7':'ㄥ','8':'8','9':'6',
'.':'˙',',':"'",'?':'¿','!':'¡','(': ')',')':'(','[':']',']':'[','{':'}','}':'{',
'<':'>','>':'<','_':'‾',"'":',','&':'⅋'
};
function flipChar(ch) {
if (FLIP[ch]) return FLIP[ch];
let base = ch, mark = null;
if (TR_MAP[ch]) { base = TR_MAP[ch][0]; mark = TR_MAP[ch][1];}
if (ch === 'ı') return 'ı';
if (ch === 'İ') return 'I' + '̣';
const out = FLIP[base];
if (!out) return ch;
return mark? out + mark: out;
}
function upsideDown(text) {
return graphemes(text).map(g => {
const first = Array.from(g)[0];
return flipChar(first) + g.slice(first.length);
}).reverse().join('');
}
function reverseText(text) { return graphemes(text).reverse().join('');}

/* Birleşik işaret stilleri: harfin kendisi + işaret (Türkçe harfler aynen korunur) */
function combiningStyle(mark) {
return function (text) {
return graphemes(text).map(g => (g === ' '? g: g + mark)).join('');
};
}

/* Leet */
const LEET = { a:'4',b:'8',c:'(',e:'3',g:'9',i:'1',l:'1',o:'0',s:'5',t:'7',z:'2',
A:'4',B:'8',C:'(',E:'3',G:'9',I:'1',L:'1',O:'0',S:'5',T:'7',Z:'2',
'ı':'1','ş':'5','ğ':'9','ö':'0','ç':'('};
function leetStyle(text) {
return graphemes(text).map(g => LEET[g] || g).join('');
}
function spacedStyle(text) { return graphemes(text).join(' ');}
function wideSpacedStyle(text) { return graphemes(text).join('　');}

/* Bölgesel gösterge harfleri (bayrak harfleri): harf kimliği korunur,
   ardışık harflerin bayrağa dönüşmemesi için araya görünmez ayraç girer */
function regionalStyle(text) {
return graphemes(text).map(g => {
if (g === ' ') return ' ';
let base = Array.from(g)[0];
if (TR_MAP[base]) base = TR_MAP[base][0];
if (base >= 'a' && base <= 'z') return cp(0x1F1E6 + base.charCodeAt(0) - 97);
if (base >= 'A' && base <= 'Z') return cp(0x1F1E6 + base.charCodeAt(0) - 65);
return g;
}).join('​');
}

/* Alt simge (subscript) haritası */
const SUBSCRIPT = {
a:'ₐ',e:'ₑ',h:'ₕ',i:'ᵢ',j:'ⱼ',k:'ₖ',l:'ₗ',m:'ₘ',n:'ₙ',o:'ₒ',p:'ₚ',r:'ᵣ',s:'ₛ',t:'ₜ',u:'ᵤ',v:'ᵥ',x:'ₓ',
'0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉'
};
function subscriptChar(ch) {
if (SUBSCRIPT[ch]) return SUBSCRIPT[ch];
let base = ch, mark = null;
if (TR_MAP[ch]) { base = TR_MAP[ch][0]; mark = TR_MAP[ch][1];}
if (ch === 'ı') return 'ᵢ';
if (ch === 'i') return 'ᵢ' + '̇';
const low = base.toLowerCase();
if (SUBSCRIPT[low]) return SUBSCRIPT[low] + (mark || '');
if (SUBSCRIPT[base]) return SUBSCRIPT[base] + (mark || '');
return ch;
}

/* Runik görünümlü harfler (oyun nicklerinde popüler) */
const RUNES = {
a:'ᚨ',b:'ᛒ',c:'ᚲ',d:'ᛞ',e:'ᛖ',f:'ᚠ',g:'ᚷ',h:'ᚺ',i:'ᛁ',j:'ᛁ',k:'ᚲ',l:'ᛚ',m:'ᛗ',
n:'ᚾ',o:'ᛜ',p:'ᛈ',q:'ᛜ',r:'ᚱ',s:'ᛋ',t:'ᛏ',u:'ᚢ',v:'ᚹ',w:'ᚹ',x:'ᛪ',y:'ᚤ',z:'ᛉ'
};
function runeChar(ch) {
let base = ch, mark = null;
if (TR_MAP[ch]) { base = TR_MAP[ch][0]; mark = TR_MAP[ch][1];}
if (ch === 'ı') return 'ᛁ';
if (ch === 'İ' || ch === 'i') return 'ᛁ' + '̇';
const out = RUNES[base.toLowerCase()];
if (!out) return ch;
return mark? out + mark: out;
}

/* Kirli görünüm: her harfe eğik gölge işareti */
const kirliStyle = combiningStyle('̴');
/* Hafif glitch: yalnızca bazı harflere, belirli sırada tek işaret (okunaklı kalır) */
const GLITCH_MARKS = ['́', '̂', '̈', '̀', '̃'];
function glitchStyle(text) {
let i = 0;
return graphemes(text).map(g => {
if (g === ' ') return g;
const idx = i++;
return idx % 3 === 1? g + GLITCH_MARKS[idx % GLITCH_MARKS.length]: g;
}).join('');
}

/* Korkutucu (Zalgo): her harfe 2-3 üst üste binen işaret — belirli sırada,
   böylece statik örnek ile canlı motor bire bir aynı sonucu verir */
const ZALGO_MARKS = ['̓','̔','̕','̖','̗','̘','̙','̚','̛','̜','̝','̞','̟','̠','̡','̢','̣','̤','̥','̦','̧','̨','̩','̪','̫','̬','̭','̮','̯','̰','̱','̲','̳','̴','̵','̶','̷','̸','̹','̺','̻','̼','̽','̾','̿'];
function korkutucuStyle(text) {
let i = 0;
return graphemes(text).map(g => {
if (g === ' ') return g;
const idx = i++;
const n = 2 + (idx % 2);
let out = g;
for (let k = 0; k < n; k++) out += ZALGO_MARKS[(idx * 3 + k * 7) % ZALGO_MARKS.length];
return out;
}).join('');
}

/* Bulanık: her harfe üstte ve altta birer işaret — harf puslu görünür,
   ama glitch'ten yoğun, korkutucudan sakindir */
function bulanikStyle(text) {
return graphemes(text).map(g => (g === ' '? g: g + '̈' + '̣')).join('');
}

/* Üst-Alt Köprü: her harfin üstünde ve altında çizgi — köprü deseni */
function kopruStyle(text) {
return graphemes(text).map(g => (g === ' '? g: g + '̅' + '̲')).join('');
}

/* Para Sembollü: harflerin arasına ve iki uca dolar işareti */
function paraStyle(text) {
return '$' + graphemes(text).join('$') + '$';
}

/* Ayna Yazısı: harfler ayna karşılıklarıyla değişir ve metin ters çevrilir —
   aynada okunacak hâle gelir. Ayna glifi olmayan harf aynen kalır. */
const MIRROR = {
a:'ɒ',b:'d',c:'ɔ',d:'b',e:'ɘ',f:'ʇ',g:'ϱ',h:'ʜ',k:'ʞ',p:'q',q:'p',r:'ɿ',s:'ƨ',t:'ƚ',y:'ʏ',z:'ƹ',
B:'ᙠ',C:'Ɔ',D:'ᗡ',E:'Ǝ',F:'ꟻ',K:'ʞ',N:'И',P:'ꟼ',R:'Я',S:'Ƨ',
'3':'Ɛ'
};
function mirrorChar(ch) {
if (ch === 'ı') return 'ı';
if (MIRROR[ch]) return MIRROR[ch];
let base = ch, mark = null;
if (TR_MAP[ch]) { base = TR_MAP[ch][0]; mark = TR_MAP[ch][1];}
const out = MIRROR[base];
if (!out) return ch;
return mark? out + mark: out;
}
function mirrorStyle(text) {
return graphemes(text).map(g => {
if (g === ' ') return ' ';
const first = Array.from(g)[0];
return mirrorChar(first) + g.slice(first.length);
}).reverse().join('');
}

/* Yabancı alfabe görünümlü stiller (Asya / Yunan / Rus / Tay / Ermeni):
   harf, o alfabede benzeyen glifle değişir; karşılığı olmayan harf ve
   rakam aynen kalır. Türkçe harfler taban harf + birleşik işaretle korunur,
   ı noktasız I glifiyle, i noktası üstte kalacak şekilde üretilir. */
const ASYA = {
A:'卂',B:'乃',C:'匚',D:'ᗪ',E:'乇',F:'千',G:'Ꮆ',H:'卄',I:'丨',J:'ﾌ',K:'Ҝ',L:'ㄥ',M:'爪',
N:'几',O:'ㄖ',P:'卩',Q:'Ɋ',R:'尺',S:'丂',T:'ㄒ',U:'ㄩ',V:'ᐯ',W:'山',X:'乂',Y:'ㄚ',Z:'乙',
'0':'〇'
};
const YUNAN = {
A:'Λ',B:'ß',C:'Ɔ',D:'Ð',E:'Ɛ',F:'Ƒ',G:'Ɠ',H:'Ħ',I:'Ɩ',J:'Ĵ',K:'Ƙ',L:'Ł',M:'M',
N:'Ɲ',O:'Ø',P:'Ƥ',Q:'Ƣ',R:'Ʀ',S:'Ƨ',T:'Ƭ',U:'Ʋ',V:'Ɣ',W:'Ɯ',X:'Ӿ',Y:'Ƴ',Z:'Ƶ'
};
const RUS = {
A:'Д',B:'Ɓ',C:'Ɔ',D:'Ɗ',E:'Ɛ',F:'Ƒ',G:'Ɠ',H:'Ħ',I:'Ɩ',J:'Ĵ',K:'Ƙ',L:'Ł',M:'M',
N:'Ɲ',O:'Ø',P:'Ƥ',Q:'Ƣ',R:'Ʀ',S:'Ƨ',T:'Ƭ',U:'Ʋ',V:'Ɣ',W:'Ɯ',X:'Ӿ',Y:'Ƴ',Z:'Ƶ'
};
const TAY = {
A:'卂',B:'乃',C:'匚',D:'ᗪ',E:'乇',F:'丷',G:'Ꮆ',H:'卄',I:'丨',J:'ﾌ',K:'Ҝ',L:'ㄥ',M:'爪',
N:'れ',O:'ㄖ',P:'卩',Q:'Ɋ',R:'尺',S:'丂',T:'〒',U:'ㄩ',V:'ᐯ',W:'山',X:'乂',Y:'ㄚ',Z:'乙'
};
const ERMENI = {
A:'ա',B:'Ɓ',C:'Ɔ',D:'ժ',E:'ε',F:'Ƒ',G:'ց',H:'հ',I:'ի',J:'յ',K:'կ',L:'լ',M:'մ',
N:'ո',O:'օ',P:'ք',Q:'Ƣ',R:'ր',S:'ս',T:'տ',U:'ս',V:'վ',W:'ա',X:'Ӿ',Y:'յ',Z:'զ'
};
function lookStyle(map) {
return dictStyle(null, function (ch) {
if (ch === 'ı') return map.I || ch;
if (ch === 'i') return (map.I || ch) + '̇';
if (map[ch]) return map[ch];
let base = ch, mark = null;
if (TR_MAP[ch]) { base = TR_MAP[ch][0]; mark = TR_MAP[ch][1];}
const out = map[base] || map[base.toUpperCase()];
if (!out) return ch;
return mark? out + mark: out;
});
}

/* ---------- Stil listesi ---------- */
const STYLES = [
{ id: 'bold', name: 'Kalın', group: 'Klasik', fn: mathStyle('bold')},
{ id: 'italic', name: 'İtalik', group: 'Klasik', fn: mathStyle('italic')},
{ id: 'bolditalic', name: 'Kalın İtalik', group: 'Klasik', fn: mathStyle('bolditalic')},
{ id: 'script', name: 'El Yazısı', group: 'Klasik', fn: mathStyle('script')},
{ id: 'boldscript', name: 'Kalın El Yazısı', group: 'Klasik', fn: mathStyle('boldscript')},
{ id: 'fraktur', name: 'Gotik', group: 'Klasik', fn: mathStyle('fraktur')},
{ id: 'boldfraktur', name: 'Kalın Gotik', group: 'Klasik', fn: mathStyle('boldfraktur')},
{ id: 'doublestruck', name: 'Çift Çizgili', group: 'Klasik', fn: mathStyle('doublestruck')},
{ id: 'sans', name: 'Modern', group: 'Modern', fn: mathStyle('sans')},
{ id: 'sansbold', name: 'Modern Kalın', group: 'Modern', fn: mathStyle('sansbold')},
{ id: 'sansitalic', name: 'Modern İtalik', group: 'Modern', fn: mathStyle('sansitalic')},
{ id: 'sansbolditalic', name: 'Modern Kalın İtalik', group: 'Modern', fn: mathStyle('sansbolditalic')},
{ id: 'mono', name: 'Daktilo', group: 'Modern', fn: mathStyle('mono')},
{ id: 'circled', name: 'Balon', group: 'Çerçeveli', fn: mathStyle('circled')},
{ id: 'negcircled', name: 'Siyah Balon', group: 'Çerçeveli', fn: mathStyle('negcircled')},
{ id: 'squared', name: 'Kare', group: 'Çerçeveli', fn: mathStyle('squared')},
{ id: 'negsquared', name: 'Siyah Kare', group: 'Çerçeveli', fn: mathStyle('negsquared')},
{ id: 'parenthesized', name: 'Parantezli', group: 'Çerçeveli', fn: mathStyle('parenthesized')},
{ id: 'fullwidth', name: 'Geniş (Vapor)', group: 'Çerçeveli', fn: mathStyle('fullwidth')},
{ id: 'smallcaps', name: 'Küçük Büyük Harf', group: 'Küçük', fn: dictStyle(null, smallCapsChar)},
{ id: 'superscript', name: 'Minik Üst Yazı', group: 'Küçük', fn: dictStyle(null, superscriptChar)},
{ id: 'strike', name: 'Üstü Çizili', group: 'Efekt', fn: combiningStyle('̶')},
{ id: 'underline', name: 'Altı Çizili', group: 'Efekt', fn: combiningStyle('̲')},
{ id: 'dblunderline', name: 'Çift Altı Çizili', group: 'Efekt', fn: combiningStyle('̳')},
{ id: 'slash', name: 'Eğik Çizgili', group: 'Efekt', fn: combiningStyle('̸')},
{ id: 'wavunderline', name: 'Dalgalı Alt Çizgi', group: 'Efekt', fn: combiningStyle('̰')},
{ id: 'upside', name: 'Ters Çevrilmiş', group: 'Efekt', fn: upsideDown},
{ id: 'reverse', name: 'Tersten Yazılış', group: 'Efekt', fn: reverseText},
{ id: 'leet', name: 'Leet (1337)', group: 'Efekt', fn: leetStyle},
{ id: 'spaced', name: 'Aralıklı', group: 'Efekt', fn: spacedStyle},
{ id: 'widespaced', name: 'Tam Geniş Aralıklı', group: 'Efekt', fn: wideSpacedStyle},
{ id: 'regional', name: 'Bayrak Harfleri', group: 'Çerçeveli', fn: regionalStyle},
{ id: 'subscript', name: 'Minik Alt Yazı', group: 'Küçük', fn: dictStyle(null, subscriptChar)},
{ id: 'runic', name: 'Runik', group: 'Efekt', fn: dictStyle(null, runeChar)},
{ id: 'ring', name: 'Halkalı Üst', group: 'Efekt', fn: combiningStyle('̊')},
{ id: 'xabove', name: 'Çarpılı Üst', group: 'Efekt', fn: combiningStyle('̽')},
{ id: 'longstroke', name: 'Kesik Çizgili', group: 'Efekt', fn: combiningStyle('̵')},
{ id: 'overline', name: 'Üstü Çizgili (Çatı)', group: 'Efekt', fn: combiningStyle('̅')},
{ id: 'dotbelow', name: 'Altı Noktalı', group: 'Efekt', fn: combiningStyle('̣')},
{ id: 'kirli', name: 'Kirli (Gölgeli)', group: 'Efekt', fn: kirliStyle},
{ id: 'glitch', name: 'Hafif Glitch', group: 'Efekt', fn: glitchStyle},
{ id: 'korkutucu', name: 'Korkutucu', group: 'Efekt', fn: korkutucuStyle},
{ id: 'bulanik', name: 'Bulanık', group: 'Efekt', fn: bulanikStyle},
{ id: 'kopru', name: 'Üst-Alt Köprü', group: 'Efekt', fn: kopruStyle},
{ id: 'para', name: 'Para Sembollü', group: 'Efekt', fn: paraStyle},
{ id: 'ayna', name: 'Ayna Yazısı', group: 'Efekt', fn: mirrorStyle},
{ id: 'asya', name: 'Asya Stili', group: 'Yabancı', fn: lookStyle(ASYA)},
{ id: 'yunan', name: 'Yunan Stili', group: 'Yabancı', fn: lookStyle(YUNAN)},
{ id: 'rus', name: 'Rus Stili', group: 'Yabancı', fn: lookStyle(RUS)},
{ id: 'tay', name: 'Tay Stili', group: 'Yabancı', fn: lookStyle(TAY)},
{ id: 'ermeni', name: 'Ermeni Stili', group: 'Yabancı', fn: lookStyle(ERMENI)}
];;

/* Oyun kategorisindeki stillerde ('oyun' etiketi) boşluklar, oyunların
   kabul ettiği görünmez Hangul dolgu karakterine (U+3164) dönüşür;
   PUBG gibi oyunlar normal boşluğu isim alanında reddeder. Dönüşüm
   1 harf -> 1 harf olduğu için karakter sayacı etkilenmez. */
const GAME_SPACE = 'ㅤ';
function isGameStyle(styleId) {
return (STYLE_CATS[styleId] || []).indexOf('oyun') !== -1;
}
function styleOut(st, text) {
const t = st.fn(text);
return isGameStyle(st.id)? t.split(' ').join(GAME_SPACE): t;
}

/* Ana sayfa filtre kategorileri: stil kimliği -> kategori(ler) */
const STYLE_CATS = {
bold: ['kalin'], bolditalic: ['kalin'], sansbold: ['kalin'], boldfraktur: ['kalin'],
boldscript: ['kalin', 'elyazisi'], script: ['elyazisi'], fraktur: ['elyazisi'],
italic: ['elyazisi'], sansitalic: [], sansbolditalic: ['kalin'],
leet: ['oyun'], runic: ['oyun'], negsquared: ['oyun'], squared: ['oyun'],
negcircled: ['oyun'], kirli: ['oyun'], glitch: ['oyun'], doublestruck: ['oyun'],
korkutucu: ['oyun'], bulanik: ['oyun'], para: ['oyun'],
ayna: [], asya: ['oyun'], yunan: ['oyun'], rus: ['oyun'], tay: ['oyun'], ermeni: ['oyun'],
smallcaps: ['kucuk'], superscript: ['kucuk'], subscript: ['kucuk'],
strike: ['cizgili'], underline: ['cizgili'], dblunderline: ['cizgili'],
slash: ['cizgili'], wavunderline: ['cizgili'], longstroke: ['cizgili'],
overline: ['cizgili'], dotbelow: ['cizgili'], ring: [], xabove: [],
kopru: ['cizgili'],
regional: [], circled: [], mono: [], sans: [], fullwidth: [], parenthesized: [],
upside: [], reverse: [], spaced: [], widespaced: []
};
function catsOf(styleId, extra) {
const c = (STYLE_CATS[styleId] || []).slice();
if (extra) c.push(extra);
return c.join(' ');
}

/* ---------- Süsleyiciler ---------- */
const WRAPPERS = [
{ id: 'none', name: 'Süsleme yok', pre: '', post: ''},
{ id: 'star', name: 'Yıldızlı', pre: '★彡', post: '彡★'},
{ id: 'royal', name: 'Kraliyet Çerçevesi', pre: '꧁༺', post: '༻꧂'},
{ id: 'jp', name: 'Japon Köşeli', pre: '『', post: '』'},
{ id: 'boldbr', name: 'Kalın Köşeli', pre: '⸨', post: '⸩'},
{ id: 'crown', name: 'Taçlı', pre: '♛', post: '♛'},
{ id: 'heart', name: 'Kalpli', pre: '♡', post: '♡'},
{ id: 'fheart', name: 'Dolu Kalpli', pre: '♥', post: '♥'},
{ id: 'flower', name: 'Çiçekli', pre: '✿', post: '✿'},
{ id: 'spark', name: 'Parıltılı', pre: '✦', post: '✦'},
{ id: 'arrow', name: 'Oklu', pre: '➢', post: '➢'},
{ id: 'moon', name: 'Ay Süslemeli', pre: '☾', post: '☽'},
{ id: 'music', name: 'Notalı', pre: '♪', post: '♪'},
{ id: 'wing', name: 'Kanatlı', pre: '𓆩', post: '𓆪'},
{ id: 'bolt', name: 'Şimşekli', pre: '⚡', post: '⚡'},
{ id: 'cross', name: 'Haçlı', pre: '†', post: '†'},
{ id: 'crown2', name: 'Kraliçe Tacı', pre: '♕', post: '♕'},
{ id: 'royal2', name: 'Asil Çerçeve', pre: '꧁༒', post: '༒꧂'},
{ id: 'diamonds', name: 'Elmaslı', pre: '◆', post: '◆'},
{ id: 'angle', name: 'Açılı Köşeli', pre: '《', post: '》'},
{ id: 'skull', name: 'Kurukafalı', pre: '☠', post: '☠'},
{ id: 'music2', name: 'Çift Notalı', pre: '♫', post: '♫'},
{ id: 'boltchain', name: 'Şimşek Zinciri', pre: '⚡⚡', post: '⚡⚡'},
{ id: 'flowerchain', name: 'Çiçek Zinciri', pre: '❀❀', post: '❀❀'},
{ id: 'moons', name: 'Yıldızlı Ay', pre: '☾⋆⁺₊✧', post: '✧₊⋆☽'},
{ id: 'cross2', name: 'Süslü Haç', pre: '✞', post: '✞'},
{ id: 'sword', name: 'Kılıçlı', pre: '⚔', post: '⚔'},
{ id: 'anchor', name: 'Çapalı', pre: '⚓', post: '⚓'},
{ id: 'clover', name: 'Yoncalı', pre: '☘', post: '☘'},
{ id: 'sun', name: 'Güneşli', pre: '☀', post: '☀'},
{ id: 'snow', name: 'Kar Taneli', pre: '❄', post: '❄'},
{ id: 'hearts2', name: 'Kalp Zinciri', pre: '♥♥', post: '♥♥'},
{ id: 'star2', name: 'Parıltı Zinciri', pre: '✧✧', post: '✧✧'}
];
const SEPARATORS = [
{ id: 'none', name: 'Ayraç yok', ch: ''},
{ id: 'star', name: 'Yıldız', ch: '★'},
{ id: 'heart', name: 'Kalp', ch: '♥'},
{ id: 'dot', name: 'Nokta', ch: '•'},
{ id: 'flower',name: 'Çiçek', ch: '✿'},
{ id: 'cross', name: 'Çarpı', ch: '×'},
{ id: 'spark', name: 'Parıltı', ch: '✦'},
{ id: 'crown', name: 'Taç', ch: '♛'}
];

function applyWrapper(text, wrapId) {
const w = WRAPPERS.find(x => x.id === wrapId) || WRAPPERS[0];
return w.pre + text + w.post;
}
function applySeparator(text, sepId) {
const s = SEPARATORS.find(x => x.id === sepId) || SEPARATORS[0];
if (!s.ch) return text;
return graphemes(text).join(s.ch);
}

/* Hazır kombinasyonlar: [stilId, wrapperId] çiftleri */
const COMBOS = [
['bold','star'], ['script','heart'], ['fraktur','royal'], ['doublestruck','crown'],
['circled','spark'], ['sansbold','jp'], ['smallcaps','boldbr'], ['mono','arrow'],
['bold','royal'], ['script','flower'], ['fraktur','cross'], ['doublestruck','star'],
['circled','heart'], ['sansbold','bolt'], ['boldscript','moon'], ['negsquared','royal'],
['bold','crown'], ['italic','spark'], ['fraktur','star'], ['sansbolditalic','jp'],
['script','royal'], ['bold','jp'], ['doublestruck','boldbr'], ['smallcaps','music'],
['mono','star'], ['circled','flower'], ['sans','crown'], ['boldfraktur','cross'],
['boldscript','fheart'], ['sansbold','star'], ['fraktur','moon'], ['doublestruck','spark'],
['bold','flower'], ['script','star'], ['negsquared','bolt'], ['bolditalic','heart'],
['mono','royal'], ['smallcaps','crown'], ['circled','royal'], ['sansitalic','moon'],
['bold','moon'], ['fraktur','jp'], ['doublestruck','heart'], ['script','jp'],
['sansbold','flower'], ['bold','bolt'], ['boldscript','spark'], ['squared','star'],
['bold','music'], ['italic','heart'], ['mono','jp'], ['sansbold','royal'],
['fraktur','fheart'], ['smallcaps','star'], ['bold','fheart'], ['doublestruck','jp'],
['script','crown'], ['sansbold','moon'], ['circled','bolt'], ['boldfraktur','royal'],
['runic','sword'], ['runic','royal2'], ['bold','moons'], ['script','moons'],
['doublestruck','diamonds'], ['smallcaps','angle'], ['sansbold','skull'],
['fraktur','skull'], ['bold','flowerchain'], ['script','hearts2'],
['mono','boltchain'], ['circled','star2'], ['boldscript','crown2'],
['sansbold','anchor'], ['bold','clover'], ['italic','sun'], ['smallcaps','snow'],
['runic','cross2'], ['negsquared','skull'], ['bold','sword'], ['script','star2'],
['sans','star'], ['bold','angle'], ['script','wing'], ['fraktur','diamonds'],
['doublestruck','moons'], ['smallcaps','hearts2'], ['mono','music2'], ['circled','moon'],
['italic','flower'], ['sansbold','cross'], ['bold','snow'], ['runic','skull'],
['boldscript','star2'], ['negsquared','crown']
];
const SEP_COMBOS = [
['bold','star'], ['sansbold','heart'], ['mono','dot'], ['smallcaps','flower'],
['script','spark'], ['bold','heart'], ['doublestruck','dot'], ['fraktur','cross'],
['sansbold','flower'], ['circled','star'], ['bolditalic','crown'], ['mono','heart'],
['boldscript','dot'], ['sans','spark'], ['bold','flower'], ['negsquared','dot'],
['italic','star'], ['fraktur','heart'], ['sansbolditalic','flower'], ['doublestruck','crown']
];

/* ---------- Sembol kütüphanesi ---------- */
const SYMBOLS = [
{ cat: 'Kalpler', items: ['♥','♡','❤','❥','❣','ღ','❧','❦','დ','♡̶']},
{ cat: 'Yıldızlar ve Parıltılar', items: ['★','☆','✦','✧','✩','✪','✫','✬','✭','✮','✯','✰','✡','✴','✵','✶','✷','✸','✹','✺','✻','✼','✽','✾','✟','☀','☼','✶','⋆','✧','✥','✤']},
{ cat: 'Taçlar ve Satranç', items: ['♔','♕','♖','♗','♘','♙','♚','♛','♜','♝','♞','♟','♠','♣','♦','♤','♧','♢','♡']},
{ cat: 'Oklar', items: ['→','←','↑','↓','↔','↕','↗','↘','↙','↖','↩','↪','➔','➜','➤','➢','➣','➥','➦','➧','➨','➩','➪','➫','➬','➭','➮','➯','➱','➲','➳','➴','➵','➶','➷','➸','➹','➺','➻','➼','➽','➾','⟶','⟹','⬅','⬆','⬇','⤴','⤵']},
{ cat: 'Çiçekler ve Doğa', items: ['✿','❀','❁','✽','✾','❃','❋','✼','❀','☘','❧','☙','❦','⚘','✾','❈','❉','❊','✱','✲','✳','✴','❄','❅','❆','☃','☂','☁','☾','☽','☼','☀','♨','⚡','☇','☈','☉']},
{ cat: 'Köşeler ve Çerçeveler', items: ['「','」','『','』','','〔','〕','〈','〉','《','》','«','»','‹','›','❰','❱','❮','❯','꧁','꧂','༺','༻','﴾','﴿','╭','╮','╰','╯','⌜','⌝','⌞','⌟','⟦','⟧','⟨','⟩']},
{ cat: 'Para Birimleri', items: ['₺','$','€','£','¥','¢','₽','₹','₩','฿','₴','₸','₼','₾','₿']},
{ cat: 'Matematik ve Bilim', items: ['∞','≠','≤','≥','±','×','÷','√','∑','∏','π','∆','∇','∈','∉','∀','∃','∅','∠','⊥','∥','∴','∵','≈','≡','Ω','µ','°','‰','§','¶','†','‡']},
{ cat: 'Müzik', items: ['♩','♪','♫','♬','♭','♮','♯','𝄞','𝄢','𝄡','𝄟','𝄾','𝄿','𝅝','𝅗𝅥','𝅘𝅥','𝅘𝅥𝅮']},
{ cat: 'Burçlar', items: ['♈','♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓']},
{ cat: 'Din ve Felsefe', items: ['✝','✞','✟','✠','✚','†','‡','☦','☪','✡','☮','☯','♰','♱','☸','ॐ','☤','☥','☦']},
{ cat: 'Şekiller ve Noktalar', items: ['■','□','▢','▣','▤','▥','▦','▧','▨','▩','▪','▫','●','○','◐','◑','◒','◓','◆','◇','◈','◉','◊','▲','△','▼','▽','►','◄','◢','◣','◤','◥','⬛','⬜','◘','◙','◚','◛']},
{ cat: 'Çizgiler ve Ayraçlar', items: ['─','│','┃','┄','┅','┆','┇','┈','┉','┊','┋','┌','┐','└','┘','├','┤','═','║','╔','╗','╚','╝','╠','╣','╦','╩','╬','━','┃','╱','╲','╳']},
{ cat: 'Popüler Nick Sembolleri', items: ['彡','〆','乂','乡','么','丶','丿','个','ッ','ツ','々','〤','ゝ','ヽ','ヾ','・','᭄','Ƭ','Ɩ','Ø','ø','Ł','ł','Đ','đ','꓄','꓅']},
{ cat: 'Oyun ve Tehlike', items: ['☠','☢','☣','⚠','⚔','⚓','⚰','⚱','♞','♜','☤','⚕','⚖','⚙','⚛','⚜','♱','☦','✞']},
{ cat: 'İletişim ve Nesneler', items: ['☎','☏','✆','✉','✈','☚','☛','☜','☝','☞','☟','✌','✍','✎','✏','✐','✑','✒','⌚','⌛','♻','⚑','⚐','✉','☑','☒','✓','✔','✗','✘','★']}
];
/* Yinelenenleri temizle, toplamı hesapla */
(function () {
const seen = new Set();
SYMBOLS.forEach(g => {
g.items = g.items.filter(s => { if (!s || seen.has(s)) return false; seen.add(s); return true;});
});
SYMBOLS.totalCount = seen.size;
})();

/* PUBG ve benzeri oyunlarda genelde sorunsuz çalışan semboller */
const SAFE_SYMBOLS = ['★','☆','♛','♜','♞','✿','❀','♪','♩','♫','☂','☀','☁','☃','♠','♣','♥','♦','♤','♡','•','彡','〆','×','々','ッ','ツ','Ø','ø','Ł','ł','Đ','đ','♚','♠','✦','➢','『','』',''];

/* ---------- Emoji kütüphanesi ---------- */
const EMOJIS = [
{ cat: 'Yüzler', items: ['😀','😁','😂','🤣','😊','😍','😘','😎','🤩','🥳','😏','😌','😴','🤤','😜','🤪','😝','🤑','🤠','😈','👿','💀','👻','👽','🤖','🎃','😺','😸','😹','😻','😼','😽','🙀','😿','😾','🥺','😤','😡','🤯','🥶','🥵']},
{ cat: 'Kalpler', items: ['❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💔','❣️','💕','💞','💓','💗','💖','💘','💝','💟','♥️','💌']},
{ cat: 'Eller ve Güç', items: ['👍','👎','👌','✌️','🤞','🤟','🤘','🤙','👊','✊','🙌','👏','👐','🤲','🙏','💪','🦾','🖖','👋','🤚','✋','🖐️','☝️','👆','👇','👈','👉']},
{ cat: 'Hayvanlar', items: ['🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🦁','🐯','🐸','🐵','🙈','🙉','🙊','🐷','🐔','🐧','🦄','🐲','🦅','🦉','🦇','🐺','🐗','🐴','🦋','🐞','🐢','🦖']},
{ cat: 'Oyun ve Spor', items: ['⚽','🏀','🏈','⚾','🎾','🏐','🏉','🎱','🏓','🏸','🥊','🎮','🕹️','🎲','🎯','🏆','🥇','🎧','🎸','⚔️','🛡️','🏹','🎣','🚀','🏎️','🏍️']},
{ cat: 'Yiyecek ve İçecek', items: ['🍔','🍟','🍕','🌭','🍿','🍩','🍪','🍫','🍬','🍭','🍓','🍉','🍇','🍒','🍑','🍍','🍎','🍐','🍊','🍋','🍌','🍨','🍦','🍰','🎂','🍯','☕','🧋']},
{ cat: 'Nesneler ve Simgeler', items: ['💎','👑','🔥','⭐','🌟','✨','⚡','💥','💯','🎁','🎈','🎉','⌚','📱','💻','🎧','🔑','💰','💸','🧲','🔫','💣','🗡️','🎭','🎨']},
{ cat: 'Doğa ve Hava', items: ['🌹','🌸','🌺','🌻','🌼','🌷','🍀','🌿','🌙','☀️','🌈','❄️','🔥','💧','🌊','🌍','🍁','🍂','🌵','🌴','⚡','🌪️']}
];
(function () {
const seen = new Set();
EMOJIS.forEach(g => { g.items = g.items.filter(s => { if (seen.has(s)) return false; seen.add(s); return true;});});
EMOJIS.totalCount = seen.size;
})();

/* ---------- Kaomoji (yazılı yüz ifadeleri) ---------- */
const KAOMOJI = [
{ cat: 'Mutlu', items: ['(•‿•)','(◕‿◕)','(◠‿◠)','(≧◡≦)','(｡♥‿♥｡)','(˶ᵔᵕᵔ˶)','(≧▽≦)','(◕ᴗ◕✿)','(✿◠‿◠)','(◕‿◕✿)','(^‿^)','(≧ω≦)']},
{ cat: 'Sevimli', items: ['(づ｡◕‿‿◕｡)づ','(づ￣ ³￣)づ','ʕ•ᴥ•ʔ','ʕᵔᴥᵔʔ','(ᵔᴥᵔ)','(っ˘ڡ˘ς)','(˵ ͡° ͜ʖ ͡°˵)','(◕‿◕)','(ꈍᴗꈍ)','(♡˙︶˙♡)']},
{ cat: 'Savaşçı ve Kararlı', items: ['ᕦ(ò_óˇ)ᕤ','(ง\'̀-\'́)ง','(ง •̀_•́)ง','ᕙ(⇀‸↼‶)ᕗ','(•̀o•́)ง','ᕙ( •̀ ᗜ •́)ᕗ','(ง\'̀-\'́)ง','ᕦ(ò_ó)ᕤ']},
{ cat: 'Umursamaz ve Havalı', items: ['¯\\_(ツ)_/¯','(¬‿¬)','(¬_¬)','( ͡° ͜ʖ ͡°)','(☞ ͡° ͜ʖ ͡°)☞','☜(ﾟヮﾟ☜)','(☞ﾟヮﾟ)☞','( •_•)>⌐■-■','(⌐■_■)','(ʘ‿ʘ)','(；一_一)','(¬‿¬)']},
{ cat: 'Üzgün ve Şaşkın', items: ['(╥﹏╥)','(T_T)','(ಥ﹏ಥ)','(︶︹︺)','( ಥ ʖ̯ ಥ)','(╯°□°）╯︵ ┻━┻','(⊙_⊙)','(°ロ°)','(•_•)','(⊙﹏⊙)']}
];
(function () {
const seen = new Set();
KAOMOJI.forEach(g => { g.items = g.items.filter(s => { if (seen.has(s)) return false; seen.add(s); return true;});});
KAOMOJI.totalCount = seen.size;
})();

/* ---------- Kopyalama ---------- */
function showToast(msg) {
let t = document.getElementById('copy-toast');
if (!t) {
t = document.createElement('div');
t.id = 'copy-toast';
t.className = 'toast';
document.body.appendChild(t);
}
t.textContent = msg || 'Kopyalandı ✓';
t.classList.add('show');
clearTimeout(t._h);
t._h = setTimeout(() => t.classList.remove('show'), 1400);
}
function copyText(text, el) {
const done = () => {
showToast('Kopyalandı ✓');
if (el) {
el.classList.add('copied');
setTimeout(() => el.classList.remove('copied'), 900);
}
};
if (navigator.clipboard && navigator.clipboard.writeText) {
navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
} else {
fallbackCopy(text, done);
}
}
function fallbackCopy(text, done) {
const ta = document.createElement('textarea');
ta.value = text;
ta.style.position = 'fixed';
ta.style.opacity = '0';
document.body.appendChild(ta);
ta.select();
try { document.execCommand('copy'); done();} catch (e) { showToast('Kopyalama başarısız');}
document.body.removeChild(ta);
}

/* Genel tıklayıp-kopyala bağlayıcısı: [data-copy] taşıyan her öğe.
   Kalp düğmeleri önce yakalanır; kopyalama tetiklenmez. */
document.addEventListener('click', function (e) {
const fav = e.target.closest('.fav-btn, .dir-fav');
if (fav) { toggleFav(fav.getAttribute('data-fav-key')); return;}
const el = e.target.closest('[data-copy]');
if (el) { copyText(el.getAttribute('data-copy'), el);}
});

/* Klavye: div kartlarda Enter / Boşluk ile kopyala (button'larda doğal davranış) */
document.addEventListener('keydown', function (e) {
if (e.key !== 'Enter' && e.key !== ' ') return;
if (!e.target.closest) return;
const card = e.target.closest('.result-card, .shuffle-card');
if (card && card.tagName !== 'BUTTON' && card.getAttribute('data-copy')) {
e.preventDefault();
copyText(card.getAttribute('data-copy'), card);
}
});

/* ---------- Ana üreteç (tool sayfaları) ---------- */
const state = { pre: 'none', post: 'none', sep: 'none'};

function renderResults() {
const input = document.getElementById('nick-input');
const grid = document.getElementById('results');
if (!input ||!grid) return;
const cfg = window.PAGE_CFG || {};
const sample = cfg.sample || 'Şahin';
const raw = input.value.trim() === ''? sample: input.value.trim();
const limit = cfg.limit || 0;

/* Sayaç */
const counter = document.getElementById('char-count');
if (counter) {
const n = graphemeLength(input.value);
counter.textContent = limit? (n + ' / ' + limit + ' karakter'): (n + ' karakter');
counter.classList.toggle('over', limit > 0 && n > limit);
}

grid.innerHTML = '';
const frag = document.createDocumentFragment();
let curGrid = null;

function heartSpan(key) {
const h = document.createElement('span');
const on = FAVS.has(key);
h.className = 'fav-btn' + (on? ' on': '');
h.setAttribute('role', 'button');
h.setAttribute('data-fav-key', key);
h.setAttribute('aria-label', 'Favorilere ekle');
h.title = 'Favorilere ekle';
h.textContent = on? '♥': '♡';
return h;
}
function addCard(text, label, catStr, favKey) {
const card = document.createElement('div');
card.className = 'result-card';
card.setAttribute('role', 'button');
card.setAttribute('tabindex', '0');
card.setAttribute('data-copy', text);
card.setAttribute('data-fav-key', favKey);
if (catStr) card.setAttribute('data-cat', catStr);
if (FAVS.has(favKey)) card.classList.add('faved');
const tooLong = limit > 0 && graphemeLength(text) > limit;
if (tooLong) card.classList.add('too-long');
const span = document.createElement('span');
span.className = 'result-text';
span.textContent = text;
const tag = document.createElement('span');
tag.className = 'result-tag';
tag.textContent = tooLong? label + ' • limit dışı': label;
card.appendChild(span);
card.appendChild(tag);
card.appendChild(heartSpan(favKey));
(curGrid || frag).appendChild(card);
}
function addHeading(txt) {
const h = document.createElement('h3');
h.className = 'results-heading';
h.textContent = txt;
frag.appendChild(h);
curGrid = document.createElement('div');
curGrid.className = 'results-grid';
frag.appendChild(curGrid);
}

/* 1) Temel stiller (süsleme karıştırıcısı: ön ek + son ek ayrı seçilir) */
addHeading('Tüm Stiller');
const mixPre = (WRAPPERS.find(x => x.id === state.pre) || WRAPPERS[0]).pre;
const mixPost = (WRAPPERS.find(x => x.id === state.post) || WRAPPERS[0]).post;
const mixed = state.pre !== 'none' || state.post !== 'none';
STYLES.forEach(st => {
let t = styleOut(st, raw);
t = applySeparator(t, state.sep);
t = mixPre + t + mixPost;
addCard(t, st.name, catsOf(st.id, mixed? 'suslemeli': ''), 'r:s:' + st.id);
});

/* 2) Hazır kombinasyonlar */
addHeading('Süslü Kombinasyonlar');
COMBOS.forEach(([sid, wid]) => {
const st = STYLES.find(x => x.id === sid);
const wr = WRAPPERS.find(x => x.id === wid);
addCard(wr.pre + styleOut(st, raw) + wr.post, st.name + ' + ' + wr.name, catsOf(sid, 'suslemeli'), 'r:c:' + sid + ':' + wid);
});

/* 3) Ayraçlı stiller */
addHeading('Ayraçlı Stiller');
SEP_COMBOS.forEach(([sid, spid]) => {
const st = STYLES.find(x => x.id === sid);
const sp = SEPARATORS.find(x => x.id === spid);
addCard(applySeparator(styleOut(st, raw), spid), st.name + ' + ' + sp.name + ' ayracı', catsOf(sid), 'r:p:' + sid + ':' + spid);
});

grid.appendChild(frag);

const countEl = document.getElementById('result-count');
if (countEl) countEl.textContent = grid.querySelectorAll('.result-card').length + ' farklı stil üretildi';

/* Platform sınır ipuçları (yalnız ana sayfadaki üreteçte bulunur) */
const phP = document.getElementById('ph-pubg');
const phI = document.getElementById('ph-insta');
if (phP && phI) {
const n = graphemeLength(input.value.trim());
function hint(el, label, max) {
el.textContent = label + ': ' + (n === 0? 'nickini yaz': (n <= max? '✓ sığar (' + n + '/' + max + ')': '✗ aşıyor (' + n + '/' + max + ')'));
el.classList.toggle('ok', n > 0 && n <= max);
el.classList.toggle('over', n > max);
}
hint(phP, 'PUBG Mobile (16)', 16);
hint(phI, 'Instagram adı (30)', 30);
}

/* Etkin kategori filtresi + arama yeniden uygulanır (kartlar taze basıldı) */
applyFilters();
}

function initGenerator() {
const input = document.getElementById('nick-input');
if (!input) return;
const cfg = window.PAGE_CFG || {};
if (!input.value && cfg.sample) input.value = cfg.sample;
input.addEventListener('input', renderResults);

const preSel = document.getElementById('mix-pre');
const postSel = document.getElementById('mix-post');
const sepSel = document.getElementById('sep-select');
if (preSel && postSel) {
WRAPPERS.forEach(w => {
const o1 = document.createElement('option');
o1.value = w.id;
o1.textContent = w.name + (w.pre? ' (' + w.pre + ' …)': '');
preSel.appendChild(o1);
const o2 = document.createElement('option');
o2.value = w.id;
o2.textContent = w.name + (w.post? '(… ' + w.post + ')': '');
postSel.appendChild(o2);
});
preSel.addEventListener('change', () => { state.pre = preSel.value; renderResults();});
postSel.addEventListener('change', () => { state.post = postSel.value; renderResults();});
}
if (sepSel) {
SEPARATORS.forEach(s => {
const o = document.createElement('option');
o.value = s.id;
o.textContent = s.name + (s.ch? ' (' + s.ch + ')': '');
sepSel.appendChild(o);
});
sepSel.addEventListener('change', () => { state.sep = sepSel.value; renderResults();});
}

document.querySelectorAll('[data-fill]').forEach(chip => {
chip.addEventListener('click', () => {
input.value = chip.getAttribute('data-fill');
      input.dispatchEvent(new Event('input'));
renderResults();
input.focus();
});
});

renderResults();
}

/* ---------- Stil kütüphanesi sayfası (gruplu görünüm) ---------- */
function initStyleLibrary() {
const wrap = document.getElementById('style-groups');
if (!wrap) return;
const groups = {};
STYLES.forEach(st => { (groups[st.group] = groups[st.group] || []).push(st);});
const sampleInput = document.getElementById('nick-input');
function currentText() {
const v = sampleInput && sampleInput.value.trim();
return v || 'Şahin';
}
function draw() {
wrap.innerHTML = '';
Object.keys(groups).forEach(gname => {
const sec = document.createElement('section');
sec.className = 'lib-group';
const h = document.createElement('h2');
h.textContent = gname + ' Stiller';
sec.appendChild(h);
const grid = document.createElement('div');
grid.className = 'results-grid';
groups[gname].forEach(st => {
const t = styleOut(st, currentText());
const card = document.createElement('button');
card.type = 'button';
card.className = 'result-card';
card.setAttribute('data-copy', t);
card.innerHTML = '';
const s1 = document.createElement('span'); s1.className = 'result-text'; s1.textContent = t;
const s2 = document.createElement('span'); s2.className = 'result-tag'; s2.textContent = st.name;
card.appendChild(s1); card.appendChild(s2);
grid.appendChild(card);
});
sec.appendChild(grid);
wrap.appendChild(sec);
});
}
if (sampleInput) sampleInput.addEventListener('input', draw);
draw();
}

/* ---------- Harf tabloları (Şekilli Harfler sayfası) ---------- */
function initLetterTables() {
const wrap = document.getElementById('letter-tables');
if (!wrap) return;
const letters = 'abcçdefgğhıijklmnoöprsştuüvyzABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ0123456789'.split('');
const tableStyles = ['bold','script','fraktur','doublestruck','circled','smallcaps','superscript','sansbold','mono','fullwidth'];
tableStyles.forEach(sid => {
const st = STYLES.find(x => x.id === sid);
const sec = document.createElement('section');
sec.className = 'lib-group';
const h = document.createElement('h2');
h.textContent = st.name + ' Harfler';
sec.appendChild(h);
const grid = document.createElement('div');
grid.className = 'letter-grid';
letters.forEach(L => {
const t = st.fn(L);
const b = document.createElement('button');
b.type = 'button';
b.className = 'letter-cell';
b.setAttribute('data-copy', t);
const s1 = document.createElement('span'); s1.className = 'letter-big'; s1.textContent = t;
const s2 = document.createElement('span'); s2.className = 'letter-small'; s2.textContent = L;
b.appendChild(s1); b.appendChild(s2);
grid.appendChild(b);
});
sec.appendChild(grid);
wrap.appendChild(sec);
});
}

/* ---------- Sembol / emoji / kaomoji ızgaraları ---------- */
function fillSymbolGrids() {
document.querySelectorAll('[data-symbol-grid]').forEach(box => {
const src = box.getAttribute('data-symbol-grid');
let data = [];
if (src === 'all') data = SYMBOLS;
else if (src === 'safe') data = [{ cat: 'Oyunda Sorunsuz Çalışanlar', items: SAFE_SYMBOLS}];
else if (src === 'emoji') data = EMOJIS;
else if (src === 'kaomoji') data = KAOMOJI;
data.forEach(group => {
const sec = document.createElement('section');
sec.className = 'lib-group';
const h = document.createElement('h2');
h.textContent = group.cat;
sec.appendChild(h);
const grid = document.createElement('div');
grid.className = src === 'kaomoji'? 'kaomoji-grid': 'symbol-grid';
group.items.forEach(sym => {
const b = document.createElement('button');
b.type = 'button';
b.className = src === 'kaomoji'? 'kaomoji-cell': 'symbol-cell';
b.setAttribute('data-copy', sym);
b.textContent = sym;
b.title = 'Kopyala: ' + sym;
grid.appendChild(b);
});
sec.appendChild(grid);
box.appendChild(sec);
});
});
document.querySelectorAll('[data-symbol-count]').forEach(el => { el.textContent = SYMBOLS.totalCount;});
document.querySelectorAll('[data-emoji-count]').forEach(el => { el.textContent = EMOJIS.totalCount;});
document.querySelectorAll('[data-kaomoji-count]').forEach(el => { el.textContent = KAOMOJI.totalCount;});
}

/* ---------- Hazır nick listeleri ---------- */
function initNickLists() {
document.querySelectorAll('[data-nick-list]').forEach(box => {
const names = box.getAttribute('data-nick-list').split('|').map(s => s.trim()).filter(Boolean);
const styleIds = (box.getAttribute('data-list-styles') || 'bold,sansbold').split(',');
const wraps = (box.getAttribute('data-list-wraps') || 'none,star').split(',');
const grid = document.createElement('div');
grid.className = 'results-grid';
names.forEach((name, i) => {
const st = STYLES.find(x => x.id === styleIds[i % styleIds.length]) || STYLES[0];
const wr = WRAPPERS.find(x => x.id === wraps[i % wraps.length]) || WRAPPERS[0];
const t = wr.pre + styleOut(st, name) + wr.post;
const card = document.createElement('button');
card.type = 'button';
card.className = 'result-card';
card.setAttribute('data-copy', t);
const s1 = document.createElement('span'); s1.className = 'result-text'; s1.textContent = t;
const s2 = document.createElement('span'); s2.className = 'result-tag'; s2.textContent = name;
card.appendChild(s1); card.appendChild(s2);
grid.appendChild(card);
});
box.appendChild(grid);
});
}

/* ---------- Klan etiketi mini aracı ---------- */
function initClanTool() {
const input = document.getElementById('clan-input');
const out = document.getElementById('clan-results');
if (!input ||!out) return;
const templates = [
t => '', t => '『' + t + '』', t => '꧁' + t + '꧂',
t => '★' + t + '★', t => t + '・', t => '〆' + t, t => '♛' + t + '♛',
t => t + '࿐', t => '•' + t + '•', t => '༺' + t + '༻'
];
function draw() {
const v = input.value.trim() || 'EKİP';
out.innerHTML = '';
templates.forEach((tpl, i) => {
const t = tpl(v.toUpperCase());
const card = document.createElement('button');
card.type = 'button';
card.className = 'result-card';
card.setAttribute('data-copy', t);
const s1 = document.createElement('span'); s1.className = 'result-text'; s1.textContent = t;
const s2 = document.createElement('span'); s2.className = 'result-tag'; s2.textContent = 'Etiket şablonu ' + (i + 1);
card.appendChild(s1); card.appendChild(s2);
out.appendChild(card);
});
}
input.addEventListener('input', draw);
draw();
}

/* ---------- Boşluk aracı ---------- */
function initSpaceTool() {
const genBtn = document.getElementById('space-generate');
if (!genBtn) return;
const countInput = document.getElementById('space-count');
const typeSel = document.getElementById('space-type');
const outBox = document.getElementById('space-output');
genBtn.addEventListener('click', () => {
const n = Math.max(1, Math.min(500, parseInt(countInput.value, 10) || 10));
const ch = typeSel.value;
const text = ch.repeat(n);
outBox.value = text;
copyText(text, genBtn);
});
}

/* ---------- Favoriler (bellek içi; sayfa yenilenince sıfırlanır) ---------- */
const FAVS = new Set();
function toggleFav(key) {
if (!key) return;
const on = !FAVS.has(key);
if (on) FAVS.add(key); else FAVS.delete(key);
document.querySelectorAll('[data-fav-key]').forEach(el => {
if (el.getAttribute('data-fav-key') !== key) return;
if (el.classList.contains('fav-btn') || el.classList.contains('dir-fav')) {
el.classList.toggle('on', on);
el.textContent = on? '♥': '♡';
} else {
el.classList.toggle('faved', on);
}
});
if (activeFilter === 'fav') applyFilters();
showToast(on? 'Favorilere eklendi': 'Favorilerden çıkarıldı');
}

/* ---------- Kategori filtreleri + arama + favori filtresi (ana sayfa) ---------- */
let activeFilter = 'all';
let genSearch = '', dirSearch = '';
/* Türkçe duyarsız eşleştirme: KALPLI / kalpli / kalplı hepsi "Kalpli"yi bulur,
   yildiz yazmak da "Yıldızlı"yı bulur. */
function normTR(s) {
return (s || '').replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase()
.replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's')
.replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c');
}
function cardName(card) {
const n = card.querySelector('.result-tag, .dir-name');
return n? n.textContent: '';
}
function applyFilters() {
const f = activeFilter;
function catShow(card) {
const cats = (card.getAttribute('data-cat') || '').split(' ');
return f === 'all' || cats.indexOf(f) !== -1 ||
(f === 'fav' && FAVS.has(card.getAttribute('data-fav-key')));
}
let genVisible = 0;
document.querySelectorAll('#results .result-card, #style-groups .result-card').forEach(card => {
const show = catShow(card) &&
(!genSearch || normTR(cardName(card)).indexOf(genSearch) !== -1);
card.style.display = show? '': 'none';
if (show) genVisible++;
});
document.querySelectorAll('.lib-group').forEach(g => {
const any = Array.prototype.some.call(g.querySelectorAll('.result-card'), c => c.style.display !== 'none');
g.style.display = any? '': 'none';
});
let dirVisible = 0;
document.querySelectorAll('.dir-card').forEach(card => {
const show = catShow(card) &&
(!dirSearch || normTR(cardName(card)).indexOf(dirSearch) !== -1);
card.style.display = show? '': 'none';
if (show) dirVisible++;
});
document.querySelectorAll('#results .results-grid').forEach(g => {
const any = Array.prototype.some.call(g.children, c => c.style.display !== 'none');
g.style.display = any? '': 'none';
const h = g.previousElementSibling;
if (h && h.classList.contains('results-heading')) h.style.display = any? '': 'none';
});
document.querySelectorAll('.dir-grid, .river').forEach(g => {
const any = Array.prototype.some.call(g.children, c => c.style.display !== 'none');
g.style.display = any? '': 'none';
const sec = g.closest('section');
if (sec) sec.style.display = any? '': 'none';
});
const gnr = document.getElementById('gen-no-results');
if (gnr) gnr.classList.toggle('show', !!genSearch && genVisible === 0);
const dnr = document.getElementById('dir-no-results');
if (dnr) dnr.classList.toggle('show', !!dirSearch && dirVisible === 0);
}
function initFilters() {
const bar = document.getElementById('filter-chips');
if (bar) {
bar.addEventListener('click', function (e) {
const btn = e.target.closest('[data-filter]');
if (!btn) return;
bar.querySelectorAll('[data-filter]').forEach(b => {
b.classList.toggle('active', b === btn);
b.setAttribute('aria-pressed', b === btn? 'true': 'false');
});
activeFilter = btn.getAttribute('data-filter');
applyFilters();
});
}
const copyAll = document.getElementById('fav-copy-all');
if (copyAll) {
copyAll.addEventListener('click', () => {
if (!FAVS.size) { showToast('Önce kalple favori seç'); return;}
const texts = [];
FAVS.forEach(key => {
const card = document.querySelector('[data-fav-key="' + key + '"]');
if (!card) return;
const btn = card.querySelector ? card.querySelector('.dir-copy'): null;
const t = btn? btn.getAttribute('data-copy'): card.getAttribute('data-copy');
if (t && texts.indexOf(t) === -1) texts.push(t);
});
if (texts.length) copyText(texts.join('\n'), copyAll);
});
}
}

/* ---------- Şansına Bir Stil (ana sayfa oyuncağı) ---------- */
function initShuffle() {
const btn = document.getElementById('shuffle-btn');
const card = document.getElementById('shuffle-card');
if (!btn || !card) return;
const textEl = document.getElementById('shuffle-text');
const nameEl = document.getElementById('shuffle-name');
btn.addEventListener('click', () => {
const input = document.getElementById('nick-input');
const cfg = window.PAGE_CFG || {};
const raw = (input && input.value.trim()) || cfg.sample || 'Şahin';
const st = STYLES[Math.floor(Math.random() * STYLES.length)];
const pool = WRAPPERS.filter(w => w.id !== 'none');
const wr = Math.random() < 0.25? WRAPPERS[0]: pool[Math.floor(Math.random() * pool.length)];
const t = wr.pre + styleOut(st, raw) + wr.post;
textEl.textContent = t;
nameEl.textContent = wr.id === 'none'? st.name: st.name + ' + ' + wr.name;
card.setAttribute('data-copy', t);
card.classList.remove('pop');
void card.offsetWidth;
card.classList.add('pop');
});
}

/* ---------- Kaydırdıkça belirme (scroll-reveal) ---------- */
function initReveal() {
const els = document.querySelectorAll('.rv');
if (!els.length) return;
const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced || !('IntersectionObserver' in window)) {
els.forEach(el => el.classList.add('in'));
return;
}
const io = new IntersectionObserver(entries => {
entries.forEach(en => {
if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target);}
});
}, { threshold: 0, rootMargin: '0px 0px 12% 0px'});
els.forEach(el => io.observe(el));
setTimeout(() => els.forEach(el => el.classList.add('in')), 2500);
}

/* ---------- Mini üreteç (içerik sayfalarının tepesindeki hızlı araç) ---------- */
const MINI_STYLES = ['bold', 'script', 'fraktur', 'doublestruck', 'sansbold', 'circled',
'smallcaps', 'mono', 'boldscript', 'negsquared', 'italic', 'runic'];
function initMiniGenerator() {
const input = document.getElementById('mini-input');
const grid = document.getElementById('mini-results');
if (!input ||!grid) return;
function draw() {
const raw = input.value.trim() || 'Şahin';
grid.innerHTML = '';
MINI_STYLES.forEach(id => {
const st = STYLES.find(x => x.id === id);
if (!st) return;
const t = styleOut(st, raw);
const card = document.createElement('button');
card.type = 'button';
card.className = 'result-card';
card.setAttribute('data-copy', t);
const s1 = document.createElement('span'); s1.className = 'result-text'; s1.textContent = t;
const s2 = document.createElement('span'); s2.className = 'result-tag'; s2.textContent = st.name;
card.appendChild(s1); card.appendChild(s2);
grid.appendChild(card);
});
}
input.addEventListener('input', draw);
draw();
}

/* ---------- Ana sayfa isimli kart dizini (sunucuda basılır, canlı güncellenir) ---------- */
function initDirectory() {
const cards = document.querySelectorAll('.dir-card');
if (!cards.length) return;
const input = document.getElementById('nick-input');
function update() {
const typed = input && input.value.trim();
cards.forEach(card => {
const sample = card.getAttribute('data-sample') || 'Şahin';
const raw = typed || sample;
const st = STYLES.find(x => x.id === card.getAttribute('data-style'));
if (!st) return;
let t = styleOut(st, raw);
t = applySeparator(t, card.getAttribute('data-sep') || 'none');
t = applyWrapper(t, card.getAttribute('data-wrap') || 'none');
const sampleEl = card.querySelector('.dir-sample');
if (sampleEl) sampleEl.textContent = t;
const btn = card.querySelector('.dir-copy');
if (btn) btn.setAttribute('data-copy', t);
});
}
if (input) input.addEventListener('input', update);
update();
}

/* ---------- Karanlık mod düğmesi (seçim localStorage'da saklanır;
   ilk ziyaret cihaz tercihine uyar — <head> içindeki erken betik ayarlar) ---------- */
function initTheme() {
const btn = document.getElementById('theme-toggle');
if (!btn) return;
function sync() {
const dark = document.documentElement.getAttribute('data-theme') === 'dark';
btn.textContent = dark? '☀': '☾';
btn.setAttribute('aria-pressed', dark? 'true': 'false');
btn.title = dark? 'Aydınlık moda geç': 'Karanlık moda geç';
}
btn.addEventListener('click', () => {
const dark = document.documentElement.getAttribute('data-theme') === 'dark';
const next = dark? 'light': 'dark';
document.documentElement.setAttribute('data-theme', next);
try { localStorage.setItem('nu-theme', next);} catch (e) { /* gizli sekme vb. */}
sync();
});
sync();
}

/* ---------- Stil arama (üreteç sonuçları + isimli kart dizini) ---------- */
function initSearch() {
const gs = document.getElementById('style-search');
if (gs) gs.addEventListener('input', () => { genSearch = normTR(gs.value.trim()); applyFilters();});
const ds = document.getElementById('dir-search');
if (ds) ds.addEventListener('input', () => { dirSearch = normTR(ds.value.trim()); applyFilters();});
}

/* ---------- Yapışkan araç çubuğu: nick kutusu kaydırırken üstte kalır;
   yapışınca ek satırlar gizlenir, panel ince bir çubuğa dönüşür ---------- */
function initSticky() {
const panel = document.querySelector('.tool-panel.tool-sticky');
const sentinel = document.querySelector('.sticky-sentinel');
if (!panel || !sentinel || !('IntersectionObserver' in window)) return;
let fullH = 0;
function measure() { if (!panel.classList.contains('is-stuck')) fullH = panel.offsetHeight; }
measure();
window.addEventListener('load', measure);
window.addEventListener('resize', measure);
const io = new IntersectionObserver(entries => {
const stuck = !entries[0].isIntersecting;
if (stuck === panel.classList.contains('is-stuck')) return;
if (stuck) {
if (!fullH) fullH = panel.offsetHeight;
panel.classList.add('is-stuck');
/* Panel ince çubuğa dönüşünce sayfa yüksekliği değişmesin diye
   aradaki fark alt boşlukla telafi edilir; kaydırma zıplamaz. */
panel.style.marginBottom = Math.max(8, fullH - panel.offsetHeight + 8) + 'px';
} else {
panel.classList.remove('is-stuck');
panel.style.marginBottom = '';
fullH = panel.offsetHeight;
}
}, { threshold: 0 });
io.observe(sentinel);
}

/* ---------- Başlat ---------- */
document.addEventListener('DOMContentLoaded', function () {
initTheme();
initGenerator();
initDirectory();
initFilters();
initSearch();
initSticky();
initShuffle();
initReveal();
initMiniGenerator();
initStyleLibrary();
initLetterTables();
fillSymbolGrids();
initNickLists();
initClanTool();
initSpaceTool();
});
