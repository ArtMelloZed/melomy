'use strict';
/* =========================================================
   MeloMy — núcleo: estado, datas, telas, navegação, modal
   Sem login: cada aparelho escolhe uma vez quem é (Arthur ou
   Andressa) e entra na casa pelo código. Tudo sincroniza em
   tempo real pelo Firebase (ver db.js).
   ========================================================= */

const LS = 'melomy:';
const ls = {
  get(k, d) { try { const v = localStorage.getItem(LS + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { /* bloqueado */ } },
  del(k) { try { localStorage.removeItem(LS + k); } catch (e) { /* bloqueado */ } },
};

const PESSOAS = ['arthur', 'andressa'];
const PADRAO_PESSOA = {
  arthur: { nome: 'Arthur', apelido: 'ArtMello', cor: 'a', ele: true },
  andressa: { nome: 'Andressa', apelido: 'Chasmy', cor: 'b', ele: false },
};

// ---------- estado (preenchido pelos "ouvintes" do banco) ----------
const S = {
  casaId: ls.get('casa', null),
  eu: ls.get('eu', null),
  casa: null,          // documento da casa (config, totais, metas)
  tarefas: [],         // modelos de tarefa
  feitos: [],          // tarefas feitas (últimos ~70 dias)
  estoque: [],
  gastos: [],          // mês atual e anterior
  vales: [],
  bilhetes: [],
  checkins: [],        // últimos ~70 dias (privados vêm cifrados)
  exportacoes: [],
  pronto: {},          // quais coleções já chegaram
};
let aba = ls.get('aba', 'casa');
let sub = {};          // sub-aba por aba

// ---------- utilidades ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hoje = () => iso(new Date());
const deIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const somaDias = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
const mesDe = s => s.slice(0, 7);
const mesAtual = () => mesDe(hoje());
const mesAnterior = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return iso(d).slice(0, 7); };
const br = s => { if (!s) return ''; const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };
const brCurto = s => { const [, m, d] = s.split('-'); return `${d}/${m}`; };
const DIAS_SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const nomeMes = mk => MESES[Number(mk.slice(5, 7)) - 1];
const reais = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = v => { const n = parseFloat(String(v).replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
const numDec = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
const hora = ts => { const d = ts && ts.toDate ? ts.toDate() : (ts ? new Date(ts) : new Date()); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const quandoMs = x => x.emMs || (x.em && x.em.toMillis ? x.em.toMillis() : 0);
const inicioSemana = (s = hoje()) => { const d = deIso(s); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return iso(d); }; // segunda

function pessoa(p) { return { ...PADRAO_PESSOA[p], ...((S.casa && S.casa.pessoas && S.casa.pessoas[p]) || {}) }; }
const nomeP = p => pessoa(p).nome;
const outro = (p = S.eu) => p === 'arthur' ? 'andressa' : 'arthur';
const ele = p => pessoa(p).ele; // pronome
const pron = (p, m, f) => ele(p) ? m : f;
const tagP = p => `<span class="tag ${pessoa(p).cor}">${esc(nomeP(p))}</span>`;

// ---------- datas da feira (1º sábado após o 5º dia útil) ----------
function pascoa(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mes - 1, dia);
}
const _fer = {};
function feriados(y) {
  if (_fer[y]) return _fer[y];
  const s = new Set(['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'].map(md => `${y}-${md}`));
  const p = pascoa(y);
  for (const n of [-48, -47, -2, 60]) { const d = new Date(p); d.setDate(d.getDate() + n); s.add(iso(d)); } // carnaval, sexta santa, corpus christi
  return (_fer[y] = s);
}
const diaUtil = d => d.getDay() >= 1 && d.getDay() <= 5 && !feriados(d.getFullYear()).has(iso(d));
function quintoDiaUtil(mk) {
  const [y, m] = mk.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  let n = 0;
  for (;;) { if (diaUtil(d) && ++n === 5) return iso(d); d.setDate(d.getDate() + 1); }
}
function feiraCalculada(mk) {
  const d = deIso(quintoDiaUtil(mk));
  do d.setDate(d.getDate() + 1); while (d.getDay() !== 6);
  return iso(d);
}
function feiraDoMes(mk) { return (S.casa && S.casa.feiraManual && S.casa.feiraManual[mk]) || feiraCalculada(mk); }
function proximaFeira() {
  const mk = mesAtual();
  const f = feiraDoMes(mk);
  if (f >= hoje()) return f;
  const d = deIso(mk + '-01'); d.setMonth(d.getMonth() + 1);
  return feiraDoMes(iso(d).slice(0, 7));
}
const diasAte = s => Math.round((deIso(s) - deIso(hoje())) / 864e5);

// ---------- toast / modal ----------
let toastT = null;
function toast(msg, acao, fn, ms = 3500) {
  const t = $('#toast');
  t.innerHTML = `<span>${msg}</span>${acao ? `<button>${esc(acao)}</button>` : ''}`;
  if (acao) t.querySelector('button').onclick = () => { t.classList.remove('on'); fn(); };
  t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('on'), ms);
}
let modalFechar = null;
function abrirModal(html, aoFechar) {
  const m = $('#modal');
  m.innerHTML = `<div class="folha">${html}</div>`;
  m.hidden = false;
  document.body.classList.add('com-modal');
  modalFechar = aoFechar || null;
  const f = m.querySelector('[autofocus]'); if (f) setTimeout(() => f.focus(), 60);
}
function fecharModal() { const m = $('#modal'); m.hidden = true; document.body.classList.remove('com-modal'); m.innerHTML = ''; if (modalFechar) { const f = modalFechar; modalFechar = null; f(); } }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') fecharModal(); });

// ---------- render ----------
const TELAS = {}; // aba -> função que devolve HTML (registradas pelos outros arquivos)
const TITULOS = { casa: 'Casa', feira: 'Estoque & Feira', gastos: 'Gastos', nos: 'Nós dois', eu: 'Seu pessoal', ajustes: 'Ajustes', exportar: 'Check-up do app' };
let renderPend = false;
function render() {
  if (renderPend) return;
  renderPend = true;
  requestAnimationFrame(() => { renderPend = false; desenhar(); });
}
function desenhar() {
  const v = $('#view');
  const pronto = S.casaId && S.eu && S.casa;
  document.querySelector('.abas').hidden = !pronto;
  document.querySelector('.engrenagem').hidden = !pronto;
  const q = $('#quem');
  q.hidden = !pronto;
  if (pronto) { q.textContent = nomeP(S.eu); q.className = 'chip ' + pessoa(S.eu).cor; }
  if (!S.casaId || !S.eu || (S.casaId && !S.casa && S.pronto.casaFalhou)) { v.innerHTML = telaBoasVindas(); return; }
  if (!S.casa) { v.innerHTML = `<div class="carregando">Abrindo a casa…${navigator.onLine ? '' : '<br><small>Sem internet: na primeira vez é preciso estar online.</small>'}</div>`; return; }
  document.querySelectorAll('.abas button').forEach(b => b.classList.toggle('ativa', b.dataset.aba === aba));
  $('#titulo').textContent = TITULOS[aba] || 'MeloMy';
  $('#subtitulo').textContent = S.casa.nome || 'Minha Casa, Meu Casal';
  // não redesenha no meio de uma digitação na própria tela
  const foco = document.activeElement;
  if (foco && v.contains(foco) && /INPUT|TEXTAREA|SELECT/.test(foco.tagName)) { foco.addEventListener('blur', () => setTimeout(render, 30), { once: true }); return; }
  const y = window.scrollY;
  try { v.innerHTML = (TELAS[aba] || TELAS.casa)(); } catch (e) { console.error(e); v.innerHTML = `<div class="card">Ops, erro nesta tela: ${esc(e.message)}</div>`; }
  window.scrollTo(0, y);
}
function irPara(a) { aba = a; if (TELAS[a] && a !== 'ajustes' && a !== 'exportar') ls.set('aba', a); window.scrollTo(0, 0); desenhar(); }

// ---------- boas-vindas: criar casa / entrar com código / escolher quem é ----------
let boas = { passo: S.casaId ? 'quem' : 'inicio', criando: false };
function telaBoasVindas() {
  const logo = `<img src="icons/icon-512.png" alt="MeloMy">`;
  if (boas.passo === 'inicio') return `<div class="boas">${logo}
      <h2>MeloMy</h2><p class="fraco">Minha Casa, Meu Casal</p>
      <div class="card" style="text-align:left">
        <h3>Primeira vez aqui?</h3>
        <p class="fraco" style="margin-top:0">Um de vocês cria a casa. O outro entra com o código (ou o link) que aparece depois.</p>
        <button class="btn larga" data-acao="boasCriar">Criar nossa casa</button>
        <div style="height:10px"></div>
        <button class="btn sec larga" data-acao="boasEntrar">Já tenho o código</button>
      </div></div>`;
  if (boas.passo === 'codigo') return `<div class="boas">${logo}
      <div class="card" style="text-align:left"><h3>Código da casa</h3>
        <input id="inCodigo" placeholder="cole aqui o código" autocomplete="off" autocapitalize="off" spellcheck="false">
        <div style="height:10px"></div>
        <button class="btn larga" data-acao="boasUsarCodigo">Entrar</button>
        <div style="height:8px"></div><button class="btn sec larga" data-acao="boasVoltar">Voltar</button></div></div>`;
  // escolher quem é
  return `<div class="boas">${logo}
      <h2>Quem está usando este celular?</h2>
      <p class="fraco">Escolhe uma vez só. Dá para trocar depois em Ajustes.</p>
      <div class="quem">
        <button class="a" data-acao="souEu" data-p="arthur">Arthur<small>ArtMello</small></button>
        <button class="b" data-acao="souEu" data-p="andressa">Andressa<small>Chasmy</small></button>
      </div>
      ${S.pronto.casaFalhou ? `<p class="cor-verm">Não achei essa casa. Confira o código.</p><button class="btn sec" data-acao="boasVoltar">Voltar</button>` : ''}
    </div>`;
}

function novoId() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  const r = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(r, x => abc[x % abc.length]).join('');
}
function linkCasa() { return location.origin + location.pathname + '#casa=' + S.casaId; }

// ---------- ações (delegação de cliques) ----------
const ACOES = {
  boasCriar() { boas = { passo: 'quem', criando: true }; render(); },
  boasEntrar() { boas.passo = 'codigo'; render(); },
  boasVoltar() { S.casaId = null; ls.del('casa'); S.pronto.casaFalhou = false; boas = { passo: 'inicio' }; render(); },
  boasUsarCodigo() {
    let c = ($('#inCodigo').value || '').trim();
    const m = c.match(/casa=([a-z0-9]+)/i); if (m) c = m[1];
    c = c.replace(/[^a-z0-9]/gi, '').toLowerCase();
    if (c.length < 20) { toast('Código incompleto'); return; }
    S.casaId = c; ls.set('casa', c); boas.passo = 'quem'; render();
  },
  async souEu(el) {
    S.eu = el.dataset.p; ls.set('eu', S.eu);
    if (boas.criando && !S.casaId) {
      S.casaId = novoId(); ls.set('casa', S.casaId);
      await criarCasa(S.casaId);
      conectar();
      setTimeout(() => mostrarConvite(true), 600);
    } else conectar();
    render();
  },
  trocarQuem() { irPara('ajustes'); },
  fechar() { fecharModal(); },
};
function mostrarConvite(primeira) {
  abrirModal(`<h2>${primeira ? 'Casa criada!' : 'Convidar'}</h2>
    <p>Manda este link para ${primeira ? 'o seu amor' : esc(nomeP(outro()))}. Abrindo no celular, a casa já entra sozinha:</p>
    <div class="codigo">${esc(linkCasa())}</div>
    <p class="fraco">Ou o código: <b>${esc(S.casaId)}</b><br>Quem tem esse código entra na casa, então mande só para vocês dois.</p>
    <div class="acoes"><button class="btn" data-acao="copiarLink">Copiar link</button>${navigator.share ? '<button class="btn sec" data-acao="compartilharLink">Enviar…</button>' : ''}</div>
    <div class="acoes"><button class="btn sec" data-acao="fechar">Pronto</button></div>`);
}
ACOES.copiarLink = async () => { try { await navigator.clipboard.writeText(linkCasa()); toast('Link copiado ✔'); } catch (e) { toast('Não deu para copiar; segure o link para copiar'); } };
ACOES.compartilharLink = () => navigator.share({ title: 'MeloMy', text: 'Entra na nossa casa no MeloMy ♥', url: linkCasa() }).catch(() => {});

document.addEventListener('click', e => {
  const a = e.target.closest('[data-acao]');
  if (a) { e.preventDefault(); const f = ACOES[a.dataset.acao]; if (f) f(a, e); else console.warn('ação?', a.dataset.acao); return; }
  const ab = e.target.closest('[data-aba]'); if (ab) { irPara(ab.dataset.aba); return; }
  const ir = e.target.closest('[data-ir]'); if (ir) { irPara(ir.dataset.ir); return; }
});

// seleções simples (botões de segmento) sem redesenhar a tela
function segToggle(el, multi) {
  const g = el.closest('.seg');
  if (!multi) g.querySelectorAll('button').forEach(b => b !== el && b.classList.remove('sel'));
  el.classList.toggle('sel', multi ? !el.classList.contains('sel') : true);
}
const segValor = sel => { const b = document.querySelector(sel + ' button.sel'); return b ? b.dataset.v : null; };
const segValores = sel => Array.from(document.querySelectorAll(sel + ' button.sel')).map(b => b.dataset.v);
ACOES.seg = el => segToggle(el, false);
ACOES.segM = el => segToggle(el, true);

function iniciar() {
  const m = location.hash.match(/casa=([a-z0-9]+)/i);
  if (m) {
    const c = m[1].toLowerCase();
    if (c !== S.casaId) { S.casaId = c; ls.set('casa', c); S.casa = null; if (!S.eu) boas.passo = 'quem'; }
    history.replaceState(null, '', location.pathname);
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  if (S.casaId && S.eu) conectar();
  render();
  setInterval(() => { if (aba === 'casa' || aba === 'nos') render(); }, 60000); // vira o dia
}
