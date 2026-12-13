// Utilidades compartidas por todo el cliente.
const $ = id => document.getElementById(id);

// Crea un elemento: el('button', { class: 'on', onclick: fn, data: { k: 1 }, style: { color: 'red' } }, 'texto', otroNodo)
// Los hijos pueden ser texto, nodos o listas (null/false se ignoran).
function el(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') e.className = v;
    else if (k === 'data') Object.assign(e.dataset, v);
    else if (k === 'style') for (const [p, x] of Object.entries(v)) (p.startsWith('--') ? e.style.setProperty(p, x) : (e.style[p] = x));
    else if (k === 'html') e.innerHTML = v;
    else if (k in e) e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter(c => c != null && c !== false));
  return e;
}
// Reemplaza el contenido de un elemento.
const fill = (parent, ...kids) => { parent.replaceChildren(...kids.flat().filter(c => c != null && c !== false)); return parent; };

// Preferencias guardadas en el navegador (con prefijo; nunca falla si no hay almacenamiento).
const store = {
  get(k, d) { try { const v = localStorage.getItem('tateti.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('tateti.' + k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } },
};
const signed = n => (n > 0 ? '+' : '') + n;   // +16 / -16 / 0
