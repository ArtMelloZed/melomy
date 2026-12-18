'use strict';
/* ===== Aba GASTOS: lançamento rápido, resumo do mês, categorias, quem pagou mais ===== */

const CATS_GASTO = { Mercado: '🛒', Limpeza: '🧽', Higiene: '🧴', Gato: '🐈‍⬛', Contas: '💡', Casa: '🏠', Delivery: '🍕', Lazer: '🎬', Transporte: '🚗', Saúde: '💊', Outros: '✦' };
const TIPOS_GASTO = { feira: 'Feira do mês', fora: 'Fora da feira', casa: 'Geral da casa' };

function saldoMes(mk = mesAtual()) {
  // dividido: cada um deve metade. saldo > 0 = Arthur pagou a mais
  let s = 0;
  for (const g of gastosMes(mk)) {
    if (!g.dividido) continue;
    s += g.quem === 'arthur' ? g.valor / 2 : -g.valor / 2;
  }
  return s;
}

TELAS.gastos = () => {
  const mk = sub.gastosMes || mesAtual();
  const gs = gastosMes(mk).sort((a, b) => (b.dia.localeCompare(a.dia)) || (quandoMs(b) - quandoMs(a)));
  const tot = gs.reduce((s, g) => s + g.valor, 0);
  const porTipo = t => gs.filter(g => g.tipo === t).reduce((s, g) => s + g.valor, 0);
  const porQuem = p => gs.filter(g => g.quem === p).reduce((s, g) => s + g.valor, 0);
  const porCat = {};
  gs.forEach(g => porCat[g.cat] = (porCat[g.cat] || 0) + g.valor);
  const maxCat = Math.max(1, ...Object.values(porCat));
  const sal = saldoMes(mk);
  const meta = S.casa.metas.feira;
  let h = `<button class="btn larga" data-acao="novoGasto" style="margin-bottom:12px;padding:16px">＋ Lançar gasto</button>
  <div class="sublinks"><button class="btn mini ${mk === mesAtual() ? '' : 'sec'}" data-acao="gastosMes" data-m="${mesAtual()}">${nomeMes(mesAtual())}</button>
    <button class="btn mini ${mk === mesAnterior() ? '' : 'sec'}" data-acao="gastosMes" data-m="${mesAnterior()}">${nomeMes(mesAnterior())}</button></div>
  <div class="card destaque"><div class="entre"><h2>Total de ${nomeMes(mk)}</h2><span class="num">${reais(tot)}</span></div>
    <div class="hbar"><span>🛒 Feira</span><div class="barra ${porTipo('feira') > meta ? 'estouro' : ''}"><i style="width:${Math.min(100, porTipo('feira') / Math.max(1, meta) * 100)}%"></i></div><span>${reais(porTipo('feira'))}</span></div>
    <div class="hbar"><span>🧾 Fora</span><div class="barra ouro"><i style="width:${Math.min(100, porTipo('fora') / Math.max(1, tot) * 100)}%"></i></div><span>${reais(porTipo('fora'))}</span></div>
    <div class="hbar"><span>🏠 Casa</span><div class="barra ouro"><i style="width:${Math.min(100, porTipo('casa') / Math.max(1, tot) * 100)}%"></i></div><span>${reais(porTipo('casa'))}</span></div>
    <small class="fraco">Meta da feira: ${reais(meta)} · ${porTipo('feira') <= meta ? `<span style="color:var(--ok)">dentro da meta</span>` : '<span class="cor-verm">passou da meta</span>'}</small>
  </div>
  <div class="card"><h3>Quem pagou</h3>${barraDupla(Math.round(porQuem('arthur')), Math.round(porQuem('andressa'))).replace(/<b>(\d+)<\/b>/g, (m, n) => `<b>${reais(n)}</b>`)}
    <p style="margin:10px 0 0;font-size:.9rem">${Math.abs(sal) < 1 ? '⚖️ Nos gastos divididos, está tudo equilibrado.' : `⚖️ Nos divididos, ${esc(nomeP(sal > 0 ? 'andressa' : 'arthur'))} fica devendo <b>${reais(Math.abs(sal))}</b> para ${esc(nomeP(sal > 0 ? 'arthur' : 'andressa'))}.`}</p></div>
  <div class="card"><h3>Por categoria</h3>${Object.keys(porCat).length ? Object.entries(porCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<div class="hbar"><span>${CATS_GASTO[c] || '✦'} ${esc(c)}</span><div class="barra"><i style="width:${v / maxCat * 100}%"></i></div><span>${reais(v)}</span></div>`).join('') : '<div class="vazio">Nenhum gasto neste mês.</div>'}</div>
  <div class="card"><h3>Lançamentos</h3><div class="lista hist">${gs.length ? gs.map(g => `<div class="item"><span style="font-size:1.2rem">${CATS_GASTO[g.cat] || '✦'}</span>
    <div class="meio"><b>${esc(g.desc || g.cat)} · ${reais(g.valor)}</b><small>${tagP(g.quem)} ${brCurto(g.dia)} · ${TIPOS_GASTO[g.tipo] || ''}${g.dividido ? ' · dividido' : ' · individual'}</small></div>
    ${g.lancou === S.eu || g.quem === S.eu ? `<button class="icone-btn" data-acao="apagarGasto" data-id="${g.id}">✕</button>` : ''}</div>`).join('') : '<div class="vazio">—</div>'}</div></div>`;
  return h;
};
ACOES.gastosMes = el => { sub.gastosMes = el.dataset.m; render(); };

ACOES.novoGasto = () => abrirModal(`<h2>Novo gasto</h2>
  <div class="campo"><label>Valor (R$)</label><input id="gV" inputmode="decimal" placeholder="0,00" autofocus style="font-size:1.6rem;text-align:center"></div>
  <div class="campo"><label>Categoria</label><div class="seg" id="gCat">${Object.entries(CATS_GASTO).map(([c, ic], i) => `<button data-acao="seg" data-v="${c}" class="${i === 0 ? 'sel' : ''}">${ic} ${c}</button>`).join('')}</div></div>
  <div class="campo"><label>Descrição (opcional)</label><input id="gD" placeholder="Ex.: conta de luz"></div>
  <div class="campo"><label>Tipo</label><div class="seg" id="gTipo">${Object.entries(TIPOS_GASTO).map(([k, v], i) => `<button data-acao="seg" data-v="${k}" class="${i === 1 ? 'sel' : ''}">${v}</button>`).join('')}</div></div>
  <div class="duo"><div class="campo"><label>Quem pagou</label><div class="seg" id="gQuem">${PESSOAS.map(p => `<button data-acao="seg" data-v="${p}" class="${p === S.eu ? 'sel' : ''}">${esc(nomeP(p))}</button>`).join('')}</div></div>
  <div class="campo"><label>Divide?</label><div class="seg" id="gDiv"><button data-acao="seg" data-v="1" class="sel">Dividido</button><button data-acao="seg" data-v="0">Individual</button></div></div></div>
  <div class="campo"><label>Data</label><input type="date" id="gDia" value="${hoje()}"></div>
  <div class="acoes"><button class="btn sec" data-acao="fechar">Cancelar</button><button class="btn" data-acao="salvarGasto">Salvar</button></div>`);
ACOES.salvarGasto = () => {
  const v = numDec($('#gV').value);
  if (!(v > 0)) { toast('Coloca o valor'); return; }
  novo('gastos', { valor: Math.round(v * 100) / 100, cat: segValor('#gCat') || 'Outros', desc: $('#gD').value.trim(), tipo: segValor('#gTipo') || 'fora',
    quem: segValor('#gQuem') || S.eu, lancou: S.eu, dividido: segValor('#gDiv') !== '0', dia: $('#gDia').value || hoje() });
  fecharModal(); toast('✔ Gasto lançado');
};
ACOES.apagarGasto = el => { if (confirm('Apagar este gasto?')) apaga('gastos', el.dataset.id); };
