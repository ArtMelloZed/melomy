'use strict';
/* ===== Aba FEIRA: estoque, lista de compras automática, meta e data da feira ===== */

const CATS_ESTOQUE = { alimentos: '🍞 Alimentos', limpeza: '🧽 Limpeza', higiene: '🧴 Higiene', gato: '🐈‍⬛ Gato', outros: '📦 Outros' };
const CAT_GASTO_DO_ESTOQUE = { alimentos: 'Mercado', limpeza: 'Limpeza', higiene: 'Higiene', gato: 'Gato', outros: 'Mercado' };
const falta = it => Math.max(0, (it.alvo || 0) - (it.atual || 0));
const precisaComprar = it => falta(it) > 0 || (it.atual || 0) <= (it.min || 0) && (it.alvo || 0) > 0;
function listaCompras() { return S.estoque.filter(precisaComprar).sort((a, b) => (b.essencial - a.essencial) || ((a.atual || 0) - (b.atual || 0))); }
const gastosMes = (mk = mesAtual()) => S.gastos.filter(g => mesDe(g.dia) === mk);
function gastoFeiraMes(mk) { return gastosMes(mk).filter(g => g.tipo === 'feira').reduce((s, g) => s + (g.valor || 0), 0); }
const fmtQ = n => (Math.round((n || 0) * 100) / 100).toLocaleString('pt-BR');

TELAS.feira = () => {
  const s = sub.feira || 'lista';
  const f = proximaFeira(), dd = diasAte(f);
  const meta = S.casa.metas.feira || 0;
  const g = gastoFeiraMes();
  const porP = p => gastosMes().filter(x => x.tipo === 'feira' && x.quem === p).reduce((a, x) => a + x.valor, 0);
  const pct = meta ? Math.min(100, g / meta * 100) : 0;
  let h = `<div class="card destaque">
    <div class="entre"><div><h2>Feira</h2><div class="num">${dd === 0 ? 'É hoje!' : dd === 1 ? 'Amanhã' : `em ${dd} dias`}</div>
      <small>${DIAS_SEM[deIso(f).getDay()]} ${br(f)}${S.casa.feiraManual && S.casa.feiraManual[mesDe(f)] ? ' (ajustada)' : ' · 1º sábado após o 5º dia útil'}</small></div>
      <button class="btn sec mini" data-acao="ajustarFeira" data-f="${f}">Ajustar data</button></div>
    <div style="margin-top:12px" class="entre"><span>Gasto na feira de ${nomeMes(mesAtual())}</span><b>${reais(g)} <small class="fraco">/ ${reais(meta)}</small></b></div>
    <div class="barra ${g > meta ? 'estouro' : ''}" style="margin:6px 0"><i style="width:${pct}%"></i></div>
    <div class="entre fraco" style="font-size:.85rem"><span class="cor-a">${esc(nomeP('arthur'))}: ${reais(porP('arthur'))} / ${reais(S.casa.metas.cota.arthur)}</span>
      <span class="cor-b">${esc(nomeP('andressa'))}: ${reais(porP('andressa'))} / ${reais(S.casa.metas.cota.andressa)}</span></div>
    <small class="fraco">${g > meta ? `Passou ${reais(g - meta)} da meta.` : `Faltam ${reais(meta - g)} para a meta.`}</small>
  </div>
  <div class="sublinks">
    <button class="btn mini ${s === 'lista' ? '' : 'sec'}" data-acao="subFeira" data-s="lista">🛒 Lista (${listaCompras().length})</button>
    <button class="btn mini ${s === 'estoque' ? '' : 'sec'}" data-acao="subFeira" data-s="estoque">📦 Estoque</button>
    <button class="btn mini sec" data-acao="novoItem">＋ Item</button>
  </div>`;
  if (s === 'lista') {
    const l = listaCompras();
    const estim = l.reduce((a, it) => a + falta(it) * (it.preco || 0), 0);
    h += `<div class="card"><div class="entre"><h3>Comprar até ${brCurto(f)}</h3>${estim ? `<small class="fraco">≈ ${reais(estim)}</small>` : ''}</div>
      <p class="fraco" style="margin:0 0 8px;font-size:.84rem">A lista se monta sozinha: o que falta para completar o mês. Tocou em "comprei", volta para o estoque.</p>
      <div class="lista">${l.length ? l.map(it => `<div class="item ${it.essencial && (it.atual || 0) <= 0 ? 'alerta' : ''}">
        <div class="meio"><b>${it.essencial ? '❗ ' : ''}${esc(it.nome)}</b><small>tem ${fmtQ(it.atual)} ${esc(it.un)} · meta ${fmtQ(it.alvo)}/mês · <span class="cor-ouro">faltam ${fmtQ(falta(it) || 1)}</span></small></div>
        <button class="icone-btn" data-acao="editarItem" data-id="${it.id}" title="Editar">✏️</button><button class="btn mini" data-acao="comprei" data-id="${it.id}">Comprei</button></div>`).join('') : '<div class="vazio">✔ Tudo completo para o mês!</div>'}</div></div>
      <button class="btn sec larga" data-acao="compraAvulsa">＋ Compra fora da lista</button>`;
  } else {
    const porCat = {};
    S.estoque.forEach(it => (porCat[it.cat || 'outros'] ||= []).push(it));
    h += Object.keys(CATS_ESTOQUE).filter(c => porCat[c]).map(c => `<div class="card"><h3>${CATS_ESTOQUE[c]}</h3><div class="lista">${porCat[c].map(it => `
      <div class="item ${precisaComprar(it) ? 'alerta' : ''}"><div class="meio" data-acao="editarItem" data-id="${it.id}"><b>${esc(it.nome)}</b><small>meta ${fmtQ(it.alvo)} ${esc(it.un)}/mês · mín. ${fmtQ(it.min)}${it.preco ? ' · ' + reais(it.preco) : ''}</small></div>
        <div class="qtd"><button class="icone-btn" data-acao="qtd" data-id="${it.id}" data-d="-1">−</button><span data-acao="qtdExata" data-id="${it.id}" style="cursor:pointer;text-decoration:underline dotted" title="Toque para digitar a quantidade">${fmtQ(it.atual)}</span><button class="icone-btn" data-acao="qtd" data-id="${it.id}" data-d="1">＋</button>
        <button class="icone-btn" data-acao="editarItem" data-id="${it.id}" title="Editar">✏️</button><button class="icone-btn" data-acao="apagarItemLista" data-id="${it.id}" title="Retirar">🗑️</button></div></div>`).join('')}</div></div>`).join('');
    if (!S.estoque.length) h += '<div class="card"><div class="vazio">Estoque vazio. Toque em ＋ Item.</div></div>';
  }
  return h;
};
ACOES.subFeira = el => { sub.feira = el.dataset.s; render(); };
ACOES.qtd = el => {
  const it = S.estoque.find(x => x.id === el.dataset.id); if (!it) return;
  const d = Number(el.dataset.d);
  if (d < 0 && (it.atual || 0) <= 0) return;
  it.atual = (it.atual || 0) + d; render(); // resposta instantânea; o banco soma (não sobrescreve o outro)
  muda('estoque', it.id, { atual: inc(d), mudouPor: S.eu });
};

function formCompra(it) {
  const q = it ? (falta(it) || 1) : 1;
  const noDia = Math.abs(diasAte(proximaFeira())) <= 2 || diasAte(feiraDoMes(mesAtual())) >= -2 && diasAte(feiraDoMes(mesAtual())) <= 0;
  return `<h2>${it ? 'Comprei: ' + esc(it.nome) : 'Compra fora da lista'}</h2>
    ${it ? '' : `<div class="campo"><label>O que comprou</label><input id="cpDesc" placeholder="Ex.: pizza, lâmpada…" autofocus></div>`}
    <div class="duo">${it ? `<div class="campo"><label>Quantidade (${esc(it.un)})</label><input id="cpQ" inputmode="decimal" value="${fmtQ(q)}"></div>` : ''}
    <div class="campo"><label>Valor pago (R$, opcional)</label><input id="cpV" inputmode="decimal" placeholder="0,00" ${it ? 'autofocus' : ''}></div></div>
    <div class="campo"><label>Foi…</label><div class="seg" id="cpTipo"><button data-acao="seg" data-v="feira" class="${noDia || it ? 'sel' : ''}">da feira do mês</button><button data-acao="seg" data-v="fora" class="${noDia || it ? '' : 'sel'}">fora da feira</button></div></div>
    <div class="campo"><label>Quem pagou</label><div class="seg" id="cpQuem">${PESSOAS.map(p => `<button data-acao="seg" data-v="${p}" class="${p === S.eu ? 'sel' : ''}">${esc(nomeP(p))}</button>`).join('')}</div></div>
    <div class="campo"><label>Divide entre os dois?</label><div class="seg" id="cpDiv"><button data-acao="seg" data-v="1" class="sel">Dividido</button><button data-acao="seg" data-v="0">Só de quem pagou</button></div></div>
    <div class="acoes"><button class="btn sec" data-acao="fechar">Cancelar</button><button class="btn" data-acao="salvarCompra" data-id="${it ? it.id : ''}">Salvar</button></div>`;
}
ACOES.comprei = el => abrirModal(formCompra(S.estoque.find(x => x.id === el.dataset.id)));
ACOES.compraAvulsa = () => abrirModal(formCompra(null));
ACOES.salvarCompra = el => {
  const it = S.estoque.find(x => x.id === el.dataset.id);
  const v = numDec($('#cpV').value);
  const tipo = segValor('#cpTipo') || 'feira';
  if (it) {
    const q = numDec($('#cpQ').value) || 1;
    const campos = { atual: inc(q), mudouPor: S.eu, ultimaCompra: hoje() };
    if (v > 0) campos.preco = Math.round(v / q * 100) / 100;
    muda('estoque', it.id, campos);
  } else if (!$('#cpDesc').value.trim()) { toast('Diz o que comprou'); return; }
  if (v > 0) novo('gastos', {
    valor: v, cat: it ? CAT_GASTO_DO_ESTOQUE[it.cat] || 'Mercado' : 'Mercado', desc: it ? it.nome : $('#cpDesc').value.trim(),
    quem: segValor('#cpQuem') || S.eu, lancou: S.eu, dividido: segValor('#cpDiv') !== '0', tipo, dia: hoje(),
  });
  fecharModal(); toast(it ? `✔ ${esc(it.nome)} voltou para o estoque` : '✔ Compra lançada');
};

function formItem(it) {
  return `<h2>${it ? 'Editar item' : 'Item novo'}</h2>
    <div class="campo"><label>Nome</label><input id="itNome" value="${esc(it ? it.nome : '')}" ${it ? '' : 'autofocus'}></div>
    <div class="duo"><div class="campo"><label>Categoria</label><select id="itCat">${Object.entries(CATS_ESTOQUE).map(([k, v]) => `<option value="${k}" ${(it ? it.cat : 'alimentos') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="campo"><label>Unidade</label><input id="itUn" value="${esc(it ? it.un : 'un')}" placeholder="un, kg, L, pct"></div></div>
    <div class="duo"><div class="campo"><label>Tem em casa</label><input id="itAt" inputmode="decimal" value="${fmtQ(it ? it.atual : 0)}"></div>
    <div class="campo"><label>Usa por mês (meta)</label><input id="itAlvo" inputmode="decimal" value="${fmtQ(it ? it.alvo : 1)}"></div></div>
    <div class="duo"><div class="campo"><label>Mínimo p/ avisar</label><input id="itMin" inputmode="decimal" value="${fmtQ(it ? it.min : 0)}"></div>
    <div class="campo"><label>Preço médio (R$)</label><input id="itPreco" inputmode="decimal" value="${it && it.preco ? fmtQ(it.preco) : ''}" placeholder="opcional"></div></div>
    <label class="linha" style="font-size:.9rem"><input type="checkbox" id="itEss" style="width:auto" ${it && it.essencial ? 'checked' : ''}> Essencial (avisa quando zerar)</label>
    <div class="acoes">${it ? `<button class="btn sec" data-acao="apagarItem" data-id="${it.id}">Apagar</button>` : ''}<button class="btn sec" data-acao="fechar">Cancelar</button><button class="btn" data-acao="salvarItem" data-id="${it ? it.id : ''}">Salvar</button></div>`;
}
ACOES.novoItem = () => abrirModal(formItem(null));
ACOES.editarItem = el => abrirModal(formItem(S.estoque.find(x => x.id === el.dataset.id)));
ACOES.salvarItem = el => {
  const nome = $('#itNome').value.trim(); if (!nome) { toast('Coloca o nome'); return; }
  const d = { nome, cat: $('#itCat').value, un: $('#itUn').value.trim() || 'un', alvo: numDec($('#itAlvo').value), min: numDec($('#itMin').value), preco: numDec($('#itPreco').value), essencial: $('#itEss').checked };
  const id = el.dataset.id;
  if (id) {
    const it = S.estoque.find(x => x.id === id);
    const at = numDec($('#itAt').value);
    if (at !== (it.atual || 0)) d.atual = inc(at - (it.atual || 0)); // ajuste por diferença: não apaga o que o outro somou agora
    muda('estoque', id, d);
  } else col('estoque').doc().set({ ...d, atual: numDec($('#itAt').value), em: agora() }).catch(falhaEscrita);
  fecharModal(); toast('Salvo ✔');
};
ACOES.apagarItemLista = el => {
  const it = S.estoque.find(x => x.id === el.dataset.id); if (!it) return;
  if (confirm(`Retirar "${it.nome}" do estoque?`)) { apaga('estoque', it.id); toast('Item retirado'); }
};
ACOES.qtdExata = el => {
  const it = S.estoque.find(x => x.id === el.dataset.id); if (!it) return;
  abrirModal(`<h2>${esc(it.nome)}</h2>
    <div class="campo"><label>Quantidade em casa (${esc(it.un)})</label><input id="qeV" inputmode="decimal" value="${fmtQ(it.atual)}" autofocus></div>
    <div class="acoes"><button class="btn sec" data-acao="fechar">Cancelar</button><button class="btn" data-acao="salvarQtdExata" data-id="${it.id}">Salvar</button></div>`);
};
ACOES.salvarQtdExata = el => {
  const it = S.estoque.find(x => x.id === el.dataset.id); if (!it) return;
  const n = Math.max(0, numDec($('#qeV').value)), dif = n - (it.atual || 0);
  if (dif) { it.atual = n; muda('estoque', it.id, { atual: inc(dif), mudouPor: S.eu }); }
  fecharModal(); render();
};
ACOES.apagarItem = el => { if (confirm('Apagar este item do estoque?')) { apaga('estoque', el.dataset.id); fecharModal(); } };

ACOES.ajustarFeira = el => {
  const f = el.dataset.f, mk = mesDe(f);
  abrirModal(`<h2>Data da feira de ${nomeMes(mk)}</h2><p class="fraco">Calculada: ${br(feiraCalculada(mk))} (1º sábado depois do 5º dia útil, que é ${br(quintoDiaUtil(mk))}).</p>
    <div class="campo"><label>Nova data</label><input type="date" id="fdData" value="${f}"></div>
    <div class="acoes"><button class="btn sec" data-acao="feiraVoltar" data-m="${mk}">Usar a calculada</button><button class="btn" data-acao="feiraSalvar" data-m="${mk}">Salvar</button></div>`);
};
ACOES.feiraSalvar = el => { const v = $('#fdData').value; if (v) mudaCasa({ ['feiraManual.' + el.dataset.m]: v }); fecharModal(); };
ACOES.feiraVoltar = el => { mudaCasa({ ['feiraManual.' + el.dataset.m]: FV().delete() }); fecharModal(); };
