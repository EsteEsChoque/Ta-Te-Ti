// Revisa que toda clave de traducción usada en el código exista en los 4 idiomas: node test-i18n.js
const fs = require('fs');
const vm = require('vm');
const dir = 'public/';
const sandbox = { window: {}, document: { documentElement: {}, addEventListener() {}, querySelectorAll: () => [] }, navigator: { language: 'es' }, localStorage: { getItem: () => null, setItem() {} } };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(dir + 'i18n.js', 'utf8'), sandbox);
const { dict, LANGS } = sandbox.window.I18N;

const files = fs.readdirSync(dir).filter((f) => /\.(js|html)$/.test(f) && f !== 'i18n.js');
const used = new Map();
const add = (k, f) => { if (!used.has(k)) used.set(k, f); };
for (const f of files) {
  const src = fs.readFileSync(dir + f, 'utf8');
  for (const m of src.matchAll(/\bt\(\s*'([\w.]*\w)'/g)) add(m[1], f);
  for (const m of src.matchAll(/data-i18n(?:-ph|-title|-aria)?="([\w.]+)"/g)) add(m[1], f);
  for (const m of src.matchAll(/\bt\(\s*'([\w.]+\.)'\s*\+/g)) used.set('PREFIX:' + m[1], f);          // t('mode.' + k)
}
const bad = [];
for (const [k, f] of used) {
  if (k.startsWith('PREFIX:')) { const p = k.slice(7); if (!Object.keys(dict.es).some((x) => x.startsWith(p))) bad.push(`${p}* (${f}): ningún texto con ese prefijo`); continue; }
  for (const [code] of LANGS) if (dict[code][k] == null) bad.push(`${k} (${f}): falta en ${code}`);
}
if (bad.length) { console.error('TRADUCCIONES FALTANTES:\n' + bad.join('\n')); process.exit(1); }
console.log('TRADUCCIONES OK (' + used.size + ' claves usadas)');
