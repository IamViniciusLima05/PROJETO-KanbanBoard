/* KanbanBoard — arrastar com mouse e toque (pressão longa), colunas editáveis, limite WIP e filtros */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const banco = {
  ler(k, padrao) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? padrao; } catch { return padrao; } },
  salvar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem storage */ } }
};
const escapar = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const somaDias = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const CORES = ['#5b4fe0', '#2d9cdb', '#22a06b', '#f08c2a', '#df3b57', '#9b51e0', '#687089'];

function exemplo() {
  const c = [{ id: 'a', nome: 'A fazer', cor: '#687089', limite: 0 }, { id: 'b', nome: 'Fazendo', cor: '#2d9cdb', limite: 3 }, { id: 'c', nome: 'Revisão', cor: '#f08c2a', limite: 0 }, { id: 'd', nome: 'Concluído', cor: '#22a06b', limite: 0, feito: true }];
  const e = [{ id: 'e1', nome: 'Design', cor: '#9b51e0' }, { id: 'e2', nome: 'Front-end', cor: '#2d9cdb' }, { id: 'e3', nome: 'Bug', cor: '#df3b57' }, { id: 'e4', nome: 'Conteúdo', cor: '#22a06b' }];
  const k = (col, titulo, x = {}) => ({ id: uid() + titulo.length, col, titulo, desc: '', prazo: '', prio: 0, tags: [], check: [], ...x });
  return { colunas: c, etiquetas: e, cartoes: [
    k('a', 'Criar página de contato', { tags: ['e2'], prio: 2, prazo: somaDias(4), check: [{ t: 'Formulário', ok: false }, { t: 'Validação', ok: false }, { t: 'Mapa', ok: false }] }),
    k('a', 'Escrever textos da home', { tags: ['e4'], prio: 1 }),
    k('a', 'Definir paleta de cores', { tags: ['e1'] }),
    k('b', 'Menu mobile não fecha ao clicar', { tags: ['e3', 'e2'], prio: 3, prazo: hojeISO(), desc: 'Ao tocar num link do menu no celular, o menu continua aberto.' }),
    k('b', 'Protótipo da tela de produtos', { tags: ['e1'], prio: 2, prazo: somaDias(2), check: [{ t: 'Wireframe', ok: true }, { t: 'Versão colorida', ok: false }] }),
    k('c', 'Otimizar imagens', { tags: ['e2'], prio: 1, prazo: somaDias(-1) }),
    k('d', 'Configurar domínio', { check: [{ t: 'DNS', ok: true }, { t: 'HTTPS', ok: true }] }),
    k('d', 'Logo em SVG', { tags: ['e1'] })
  ] };
}
let dados = banco.ler('kb_dados', null);
if (!dados?.colunas) dados = exemplo();
const salvar = () => banco.salvar('kb_dados', dados);
let filtroTag = null, busca = '';

/* ---------- Render ---------- */
function prazoInfo(p, feito) {
  if (!p) return '';
  const [a, m, d] = p.split('-').map(Number), dias = Math.round((new Date(a, m - 1, d) - new Date(new Date().toDateString())) / 864e5);
  const txt = new Date(a, m - 1, d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
  const cls = feito ? '' : dias < 0 ? 'atrasado' : dias === 0 ? 'hoje' : '';
  return `<span class="${cls}" title="Prazo">📅 ${dias === 0 && !feito ? 'Hoje' : txt}${dias < 0 && !feito ? ' · atrasado' : ''}</span>`;
}
function htmlCartao(k, feito) {
  const tags = k.tags.map((t) => dados.etiquetas.find((e) => e.id === t)).filter(Boolean);
  const feitos = k.check.filter((c) => c.ok).length;
  return `<li class="cartao p${k.prio}" data-id="${k.id}" tabindex="0" aria-label="${escapar(k.titulo)}">
    ${tags.length ? `<div class="tags">${tags.map((t) => `<span class="tag" style="background:${t.cor}">${escapar(t.nome)}</span>`).join('')}</div>` : ''}
    <h3>${escapar(k.titulo)}</h3>
    ${k.prazo || k.check.length || k.desc ? `<div class="meta">${prazoInfo(k.prazo, feito)}${k.check.length ? `<span class="${feitos === k.check.length ? 'completo' : ''}">☑ ${feitos}/${k.check.length}</span>` : ''}${k.desc ? '<span title="Tem descrição">≡</span>' : ''}</div>` : ''}
  </li>`;
}
function visivel(k) {
  if (filtroTag && !k.tags.includes(filtroTag)) return false;
  if (busca) { const t = (k.titulo + ' ' + k.desc).toLowerCase(); if (!t.includes(busca)) return false; }
  return true;
}
function render() {
  $('#quadro').innerHTML = dados.colunas.map((c) => {
    const todos = dados.cartoes.filter((k) => k.col === c.id), lista = todos.filter(visivel);
    const estourou = c.limite && todos.length > c.limite;
    return `<section class="coluna${c.feito ? ' feito' : ''}" data-col="${c.id}" aria-label="${escapar(c.nome)}">
      <div class="col-topo"><span class="col-cor" style="background:${c.cor}"></span>
        <input class="col-nome" value="${escapar(c.nome)}" maxlength="40" aria-label="Nome da coluna">
        <span class="col-qtd${estourou ? ' estourou' : ''}" title="${c.limite ? 'Limite de ' + c.limite : ''}">${todos.length}${c.limite ? '/' + c.limite : ''}</span>
        <button class="col-menu" aria-label="Opções da coluna">⋯</button></div>
      <ul class="cartoes">${lista.map((k) => htmlCartao(k, c.feito)).join('') || (todos.length ? '<li class="vazio-col">Nada com esse filtro</li>' : '')}</ul>
      <button class="add-cartao">+ Adicionar cartão</button>
    </section>`;
  }).join('');
  $('#filtros').innerHTML = dados.etiquetas.map((e) => `<button class="filtro" data-tag="${e.id}" aria-pressed="${filtroTag === e.id}"><i style="background:${e.cor}"></i>${escapar(e.nome)}</button>`).join('');
}

/* ---------- Cartão: diálogo ---------- */
const dlg = $('#dlg-cartao');
let editando = null, rascunhoCheck = [];
function abrirCartao(id, colPadrao) {
  editando = id ? dados.cartoes.find((k) => k.id === id) : null;
  const k = editando || { titulo: '', desc: '', prazo: '', prio: 0, tags: [], check: [], col: colPadrao || dados.colunas[0].id };
  $('#dlg-titulo').textContent = editando ? 'Editar cartão' : 'Novo cartão';
  $('#c-titulo').value = k.titulo; $('#c-desc').value = k.desc; $('#c-prazo').value = k.prazo;
  $('#c-coluna').innerHTML = dados.colunas.map((c) => `<option value="${c.id}"${c.id === k.col ? ' selected' : ''}>${escapar(c.nome)}</option>`).join('');
  $(`[name=prio][value="${k.prio}"]`).checked = true;
  $('#c-etiquetas').innerHTML = dados.etiquetas.map((e) => `<label><input type="checkbox" value="${e.id}"${k.tags.includes(e.id) ? ' checked' : ''}><span style="--c:${e.cor}">${escapar(e.nome)}</span></label>`).join('');
  rascunhoCheck = k.check.map((c) => ({ ...c })); renderCheck();
  $('#c-excluir').hidden = !editando; resetExcluir();
  dlg.returnValue = ''; dlg.showModal(); $('#c-titulo').focus();
}
function renderCheck() {
  $('#c-checklist').innerHTML = rascunhoCheck.map((c, i) => `<li class="${c.ok ? 'ok' : ''}"><input type="checkbox" data-ci="${i}"${c.ok ? ' checked' : ''} aria-label="Concluir ${escapar(c.t)}"><span>${escapar(c.t)}</span><button type="button" data-tirar="${i}" aria-label="Remover item">✕</button></li>`).join('');
  const f = rascunhoCheck.filter((c) => c.ok).length;
  $('#c-check-prog').textContent = rascunhoCheck.length ? `(${f}/${rascunhoCheck.length})` : '';
}
function addItem() { const v = $('#c-novo-item').value.trim(); if (!v) return; rascunhoCheck.push({ t: v, ok: false }); $('#c-novo-item').value = ''; renderCheck(); $('#c-novo-item').focus(); }
$('#c-add-item').addEventListener('click', addItem);
$('#c-novo-item').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addItem(); } });
$('#c-checklist').addEventListener('change', (e) => { const i = e.target.dataset.ci; if (i != null) { rascunhoCheck[i].ok = e.target.checked; renderCheck(); } });
$('#c-checklist').addEventListener('click', (e) => { const b = e.target.closest('[data-tirar]'); if (b) { rascunhoCheck.splice(+b.dataset.tirar, 1); renderCheck(); } });
let excluirT;
function resetExcluir() { clearTimeout(excluirT); const b = $('#c-excluir'); b.classList.remove('confirmar'); b.textContent = 'Excluir'; }
$('#c-excluir').addEventListener('click', (e) => {
  const b = e.currentTarget;
  if (!b.classList.contains('confirmar')) { b.classList.add('confirmar'); b.textContent = 'Confirmar exclusão'; excluirT = setTimeout(resetExcluir, 3000); return; }
  const idx = dados.cartoes.indexOf(editando), removido = editando;
  dados.cartoes.splice(idx, 1); salvar(); dlg.close('excluir'); render();
  toast(`Cartão excluído`, () => { dados.cartoes.splice(idx, 0, removido); salvar(); render(); });
});
dlg.addEventListener('close', () => {
  if (dlg.returnValue !== 'salvar') return;
  const titulo = $('#c-titulo').value.trim(); if (!titulo) return;
  const k = editando || { id: uid() };
  Object.assign(k, { titulo, desc: $('#c-desc').value.trim(), prazo: $('#c-prazo').value, prio: +$('[name=prio]:checked').value, tags: $$('#c-etiquetas input:checked').map((i) => i.value), check: rascunhoCheck });
  const novaCol = $('#c-coluna').value;
  if (!editando) { k.col = novaCol; dados.cartoes.push(k); }
  else if (k.col !== novaCol) { dados.cartoes.splice(dados.cartoes.indexOf(k), 1); k.col = novaCol; dados.cartoes.push(k); avisarLimite(novaCol); }
  salvar(); render();
});
function avisarLimite(col) { const c = dados.colunas.find((x) => x.id === col); const n = dados.cartoes.filter((k) => k.col === col).length; if (c.limite && n > c.limite) toast(`"${c.nome}" passou do limite de ${c.limite} cartões`); }

/* ---------- Adição rápida ---------- */
function formRapido(colEl) {
  $$('.form-rapido').forEach((f) => f.remove()); $$('.add-cartao').forEach((b) => { b.hidden = false; });
  const btn = $('.add-cartao', colEl); btn.hidden = true;
  btn.insertAdjacentHTML('afterend', `<div class="form-rapido"><textarea rows="2" placeholder="Título do cartão… (Enter salva)" aria-label="Título do novo cartão"></textarea><div><button class="btn peq">Adicionar</button><button class="btn ghost peq" data-mais>Mais detalhes</button><button class="btn ghost peq" data-fechar aria-label="Cancelar">✕</button></div></div>`);
  const f = $('.form-rapido', colEl), ta = $('textarea', f), col = colEl.dataset.col;
  const add = () => { const t = ta.value.trim(); if (!t) return; dados.cartoes.push({ id: uid(), col, titulo: t, desc: '', prazo: '', prio: 0, tags: filtroTag ? [filtroTag] : [], check: [] }); salvar(); render(); avisarLimite(col); formRapido($(`[data-col="${col}"]`)); };
  ta.focus();
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); add(); } if (e.key === 'Escape') { f.remove(); btn.hidden = false; } });
  $('.btn:not(.ghost)', f).addEventListener('click', add);
  $('[data-mais]', f).addEventListener('click', () => { const t = ta.value.trim(); f.remove(); btn.hidden = false; abrirCartao(null, col); $('#c-titulo').value = t; });
  $('[data-fechar]', f).addEventListener('click', () => { f.remove(); btn.hidden = false; });
}

/* ---------- Menu da coluna ---------- */
function fecharMenu() { $('.menu-col')?.remove(); }
function abrirMenu(btn) {
  fecharMenu();
  const col = dados.colunas.find((c) => c.id === btn.closest('.coluna').dataset.col), i = dados.colunas.indexOf(col);
  const m = document.createElement('div'); m.className = 'menu-col'; m.setAttribute('role', 'menu');
  m.innerHTML = `<div class="cores">${CORES.map((c) => `<button data-cor="${c}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}</div>
    <label>Limite de cartões <input type="number" min="0" max="99" value="${col.limite || 0}" data-limite></label>
    <label>Coluna de concluídos <input type="checkbox" data-feito${col.feito ? ' checked' : ''}></label>
    <button data-acao="esq"${i === 0 ? ' disabled' : ''}>← Mover para a esquerda</button>
    <button data-acao="dir"${i === dados.colunas.length - 1 ? ' disabled' : ''}>Mover para a direita →</button>
    <button data-acao="limpar">Arquivar cartões desta coluna</button>
    <button data-acao="excluir" class="perigo">Excluir coluna</button>`;
  document.body.append(m);
  const r = btn.getBoundingClientRect();
  m.style.top = `${r.bottom + scrollY + 4}px`; m.style.left = `${Math.max(8, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8))}px`;
  let confirma = null;
  m.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cor) { col.cor = b.dataset.cor; salvar(); render(); return fecharMenu(); }
    const a = b.dataset.acao, qtd = dados.cartoes.filter((k) => k.col === col.id).length;
    if (a === 'esq' || a === 'dir') { const j = i + (a === 'esq' ? -1 : 1); [dados.colunas[i], dados.colunas[j]] = [dados.colunas[j], dados.colunas[i]]; }
    if ((a === 'limpar' || a === 'excluir') && qtd && confirma !== a) { confirma = a; b.textContent = a === 'limpar' ? `Arquivar ${qtd} cartões? Toque de novo` : `Apagar coluna e ${qtd} cartões? Toque de novo`; return; }
    if (a === 'limpar') { const antes = [...dados.cartoes]; dados.cartoes = dados.cartoes.filter((k) => k.col !== col.id); toast(`${qtd} cartões arquivados`, () => { dados.cartoes = antes; salvar(); render(); }); }
    if (a === 'excluir') {
      if (dados.colunas.length === 1) { toast('O quadro precisa de pelo menos uma coluna'); return fecharMenu(); }
      const antes = { c: [...dados.colunas], k: [...dados.cartoes] };
      dados.colunas.splice(i, 1); dados.cartoes = dados.cartoes.filter((k) => k.col !== col.id);
      toast(`Coluna "${col.nome}" excluída`, () => { dados.colunas = antes.c; dados.cartoes = antes.k; salvar(); render(); });
    }
    salvar(); render(); fecharMenu();
  });
  m.addEventListener('change', (e) => {
    if (e.target.matches('[data-limite]')) col.limite = Math.max(0, Math.min(99, +e.target.value || 0));
    if (e.target.matches('[data-feito]')) col.feito = e.target.checked;
    salvar(); render();
  });
}
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.menu-col, .col-menu')) fecharMenu(); });

/* ---------- Arrastar (mouse: move 6px · toque: segurar 300ms) ---------- */
let arr = null;
function iniciarArraste(el, x, y) {
  const r = el.getBoundingClientRect();
  const fant = el.cloneNode(true); fant.classList.add('fantasma'); fant.style.width = r.width + 'px';
  document.body.append(fant);
  const lugar = document.createElement('li'); lugar.className = 'lugar'; lugar.style.height = r.height + 'px';
  el.after(lugar); el.classList.add('origem'); el.hidden = true;
  arr.ativo = true; Object.assign(arr, { fant, lugar, dx: x - r.left, dy: y - r.top });
  vibrar(20); moverArraste(x, y);
}
function moverArraste(x, y) {
  const { fant, lugar } = arr;
  fant.style.left = x - arr.dx + 'px'; fant.style.top = y - arr.dy + 'px';
  const col = document.elementsFromPoint(x, y).map((e) => e.closest?.('.coluna')).find(Boolean);
  $$('.coluna').forEach((c) => c.classList.toggle('alvo', c === col));
  if (col) {
    const ul = $('.cartoes', col);
    const irmaos = $$('.cartao:not(.origem)', ul);
    const depois = irmaos.find((c) => { const r = c.getBoundingClientRect(); return y < r.top + r.height / 2; });
    if (depois) { if (lugar.nextSibling !== depois) ul.insertBefore(lugar, depois); } else if (ul.lastElementChild !== lugar) { $('.vazio-col', ul)?.remove(); ul.append(lugar); }
  }
  // rolagem automática nas bordas
  const q = $('#quadro'), borda = 50;
  arr.auto = x < borda ? -12 : x > innerWidth - borda ? 12 : 0;
  if (arr.auto && !arr.rolando) { arr.rolando = true; const passo = () => { if (!arr?.auto) { if (arr) arr.rolando = false; return; } q.scrollLeft += arr.auto; requestAnimationFrame(passo); }; requestAnimationFrame(passo); }
}
function soltarArraste() {
  const { el, lugar, fant } = arr, id = el.dataset.id;
  const col = lugar.closest('.coluna')?.dataset.col;
  fant.remove();
  if (col) {
    const k = dados.cartoes.find((c) => c.id === id), mudou = k.col !== col;
    dados.cartoes.splice(dados.cartoes.indexOf(k), 1); k.col = col;
    // insere antes do próximo cartão visível depois do marcador (ou no fim da coluna)
    const prox = [...lugar.parentElement.children].slice([...lugar.parentElement.children].indexOf(lugar) + 1).find((c) => c.classList.contains('cartao') && c !== el);
    if (prox) dados.cartoes.splice(dados.cartoes.findIndex((c) => c.id === prox.dataset.id), 0, k);
    else { const ult = dados.cartoes.map((c) => c.col).lastIndexOf(col); dados.cartoes.splice(ult + 1, 0, k); }
    salvar(); if (mudou) avisarLimite(col);
  }
  arr = null; render();
}
$('#quadro').addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.cartao'); if (!el || e.button > 0) return;
  arr = { el, x0: e.clientX, y0: e.clientY, tipo: e.pointerType, ativo: false };
  if (e.pointerType !== 'mouse') arr.timer = setTimeout(() => { if (arr && !arr.ativo) iniciarArraste(el, arr.x0, arr.y0); }, 300);
});
addEventListener('pointermove', (e) => {
  if (!arr) return;
  if (arr.ativo) { e.preventDefault(); moverArraste(e.clientX, e.clientY); return; }
  const dist = Math.hypot(e.clientX - arr.x0, e.clientY - arr.y0);
  if (arr.tipo === 'mouse' && dist > 6) iniciarArraste(arr.el, e.clientX, e.clientY);
  else if (arr.tipo !== 'mouse' && dist > 10) { clearTimeout(arr.timer); arr = null; } // virou rolagem
});
addEventListener('touchmove', (e) => { if (arr?.ativo) e.preventDefault(); }, { passive: false });
addEventListener('pointerup', () => {
  if (!arr) return;
  clearTimeout(arr.timer);
  if (arr.ativo) soltarArraste(); else { const id = arr.el.dataset.id; arr = null; abrirCartao(id); }
});
addEventListener('pointercancel', () => { if (!arr) return; clearTimeout(arr.timer); if (arr.ativo) { arr.fant.remove(); arr = null; render(); } else arr = null; });
$('#quadro').addEventListener('contextmenu', (e) => { if (e.target.closest('.cartao')) e.preventDefault(); });

/* ---------- Outros eventos ---------- */
$('#quadro').addEventListener('click', (e) => {
  if (e.target.closest('.add-cartao')) formRapido(e.target.closest('.coluna'));
  else if (e.target.closest('.col-menu')) abrirMenu(e.target.closest('.col-menu'));
});
$('#quadro').addEventListener('change', (e) => {
  if (!e.target.matches('.col-nome')) return;
  const col = dados.colunas.find((c) => c.id === e.target.closest('.coluna').dataset.col);
  col.nome = e.target.value.trim() || col.nome; salvar(); render();
});
$('#quadro').addEventListener('keydown', (e) => {
  if (e.target.matches('.col-nome') && e.key === 'Enter') e.target.blur();
  const el = e.target.closest('.cartao'); if (!el) return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirCartao(el.dataset.id); return; }
  // Alt + setas move o cartão pelo teclado
  if (!e.altKey || !e.key.startsWith('Arrow')) return;
  e.preventDefault();
  const k = dados.cartoes.find((c) => c.id === el.dataset.id), ci = dados.colunas.findIndex((c) => c.id === k.col);
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const nc = dados.colunas[ci + (e.key === 'ArrowLeft' ? -1 : 1)]; if (!nc) return;
    dados.cartoes.splice(dados.cartoes.indexOf(k), 1); k.col = nc.id; dados.cartoes.push(k); avisarLimite(nc.id);
  } else {
    const mesmos = dados.cartoes.filter((c) => c.col === k.col), p = mesmos.indexOf(k), outro = mesmos[p + (e.key === 'ArrowUp' ? -1 : 1)]; if (!outro) return;
    const a = dados.cartoes.indexOf(k), b = dados.cartoes.indexOf(outro); [dados.cartoes[a], dados.cartoes[b]] = [dados.cartoes[b], dados.cartoes[a]];
  }
  salvar(); render(); $(`.cartao[data-id="${k.id}"]`)?.focus();
});
$('#filtros').addEventListener('click', (e) => { const b = e.target.closest('.filtro'); if (!b) return; filtroTag = filtroTag === b.dataset.tag ? null : b.dataset.tag; render(); });
$('#busca').addEventListener('input', (e) => { busca = e.target.value.trim().toLowerCase(); render(); });
$('#add-coluna').addEventListener('click', () => {
  const c = { id: uid(), nome: 'Nova coluna', cor: CORES[dados.colunas.length % CORES.length], limite: 0 };
  dados.colunas.push(c); salvar(); render();
  const inp = $(`[data-col="${c.id}"] .col-nome`); inp.scrollIntoView({ behavior: 'smooth', inline: 'end' }); inp.focus(); inp.select();
});

let toastT;
function toast(msg, desfazer) {
  const t = $('#toast'); t.innerHTML = `<span>${escapar(msg)}</span>${desfazer ? '<button>Desfazer</button>' : ''}`; t.hidden = false;
  if (desfazer) $('button', t).onclick = () => { desfazer(); t.hidden = true; };
  if (dlg.open) dlg.append(t); else document.body.append(t);
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 4500);
}
const vibrar = (p) => { try { navigator.vibrate?.(p); } catch { /* sem vibração */ } };

render();
