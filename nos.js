'use strict';
/* ===== Aba NÓS: pontos, gráfico, metas, vales, nível do casal, conquistas, bilhetes ===== */

const xpCasal = () => PESSOAS.reduce((s, p) => s + ((S.casa.tot && S.casa.tot[p] && S.casa.tot[p].pts) || 0), 0);
const nTarefas = () => PESSOAS.reduce((s, p) => s + ((S.casa.tot && S.casa.tot[p] && S.casa.tot[p].n) || 0), 0);
const nivelDe = xp => Math.floor(Math.sqrt(xp / 40)) + 1;
const xpDoNivel = n => 40 * (n - 1) * (n - 1);
const NOMES_NIVEL = ['Casinha nova', 'Lar aconchegante', 'Casa em ordem', 'Time da faxina', 'Castelo arrumado', 'Mansão do casal', 'Fortaleza do amor', 'Reino MeloMy'];

function conquistas() {
  const metaP = S.casa.metas.pontosMes;
  const gAnt = gastoFeiraMes(mesAnterior());
  return [
    ['primeira', '✦', 'Primeira tarefa', 'Marcar a primeira tarefa da casa', nTarefas() >= 1],
    ['t10', '🧹', '10 tarefas', 'Juntos, 10 tarefas feitas', nTarefas() >= 10],
    ['t100', '🏠', '100 tarefas', 'Juntos, 100 tarefas feitas', nTarefas() >= 100],
    ['t500', '🏰', '500 tarefas', 'Juntos, 500 tarefas feitas', nTarefas() >= 500],
    ['semana', '🔥', 'Primeira semana completa', '7 dias seguidos com tarefa', sequenciaCasal() >= 7],
    ['mes30', '🌕', 'Um mês sem falhar', '30 dias seguidos com tarefa', sequenciaCasal() >= 30],
    ['mil', '⭐', '1.000 pontos', 'Os dois somam 1.000 pontos', xpCasal() >= 1000],
    ['metaDupla', '♥', 'Mês forte', 'Os dois bateram a meta de pontos no mesmo mês', PESSOAS.every(p => ptsMes(p) >= metaP[p])],
    ['feiraMeta', '🛒', 'Feira dentro da meta', 'Fechar o mês com a feira dentro da meta', gAnt > 0 && gAnt <= S.casa.metas.feira],
    ['estoque', '📦', 'Despensa cheia', 'Lista de compras zerada', S.estoque.length > 0 && listaCompras().length === 0],
    ['bilhete', '💌', 'Primeiro bilhete', 'Mandar um bilhete carinhoso', S.bilhetes.length > 0],
  ];
}
function registrarConquistas() {
  const ja = S.casa.conquistas || {};
  for (const [id, , nome, , ok] of conquistas()) if (ok && !ja[id]) {
    mudaCasa({ ['conquistas.' + id]: hoje() });
    avisar('cq:' + id, 'Conquista do casal 🏆', nome);
  }
}

TELAS.nos = () => {
  registrarConquistas();
  const xp = xpCasal(), nv = nivelDe(xp), ini = xpDoNivel(nv), fim = xpDoNivel(nv + 1);
  const metaP = S.casa.metas.pontosMes;
  const ja = S.casa.conquistas || {};
  let h = `<div class="card destaque" style="text-align:center">
    <h2>Nível ${nv} do casal</h2><div class="num" style="font-size:1.2rem">${NOMES_NIVEL[Math.min(nv - 1, NOMES_NIVEL.length - 1)]}</div>
    <div class="barra ouro" style="margin:10px 0 4px"><i style="width:${(xp - ini) / (fim - ini) * 100}%"></i></div>
    <small class="fraco">${xp} pts · faltam ${fim - xp} para o nível ${nv + 1}</small></div>`;
  h += sugestoesNos();
  // metas do mês
  h += `<div class="card"><div class="entre"><h3>Meta de ${nomeMes(mesAtual())}</h3><button class="btn sec mini" data-ir="ajustes">metas</button></div>
    ${PESSOAS.map(p => { const v = ptsMes(p), m = metaP[p] || 1; return `<div style="margin:8px 0"><div class="entre"><span class="cor-${pessoa(p).cor}">${esc(nomeP(p))}</span><small>${v} / ${m} pts${v >= m ? ' ✔' : ''}</small></div>
      <div class="barra" style="background:#2a1418"><i style="width:${Math.min(100, v / m * 100)}%;background:var(--${pessoa(p).cor});box-shadow:0 0 8px var(--${pessoa(p).cor})"></i></div></div>`; }).join('')}</div>`;
  // gráfico 7 dias
  const dias = Array.from({ length: 7 }, (_, i) => somaDias(hoje(), i - 6));
  const vals = dias.map(d => [ptsDe('arthur', d, d), ptsDe('andressa', d, d)]);
  const mx = Math.max(10, ...vals.flat());
  h += `<div class="card"><div class="entre"><h3>Últimos 7 dias</h3><small><span class="cor-a">■ ${esc(nomeP('arthur'))}</span> <span class="cor-b">■ ${esc(nomeP('andressa'))}</span></small></div>
    <div class="graf">${dias.map((d, i) => `<div class="col"><div class="par"><i class="a" style="height:${vals[i][0] / mx * 100}%"></i><i class="b" style="height:${vals[i][1] / mx * 100}%"></i></div><small>${DIAS_SEM[deIso(d).getDay()]}</small></div>`).join('')}</div>
    <div class="entre fraco" style="font-size:.85rem;margin-top:6px"><span>Mês: <span class="cor-a">${ptsMes('arthur')}</span> · <span class="cor-b">${ptsMes('andressa')}</span></span><span>Total: ${S.casa.tot.arthur.pts} · ${S.casa.tot.andressa.pts}</span></div></div>`;
  // vales
  const vales = S.vales.filter(v => !v.usado).sort((a, b) => quandoMs(b) - quandoMs(a));
  h += `<div class="card ouro"><div class="entre"><h3>🎟️ Vales-recompensa</h3><button class="btn sec mini" data-acao="editarRecompensas">recompensas</button></div>
    ${vales.length ? vales.map(v => `<div class="item"><div class="meio"><b>${esc(v.recompensa)}</b><small>de ${tagP(v.dono)} · ganho em ${nomeMes(v.mes)}</small></div>
      ${v.dono === S.eu ? `<button class="btn mini ouro" data-acao="usarVale" data-id="${v.id}">Usar</button>` : `<small class="cor-ouro">entregar com carinho ♥</small>`}</div>`).join('') : '<div class="vazio">Batendo a meta do mês, a pessoa ganha um vale para usar quando quiser.</div>'}</div>`;
  // bilhetes
  const meus = S.bilhetes.filter(b => b.para === S.eu).slice(0, 8);
  meus.filter(b => !b.lido).forEach(b => muda('bilhetes', b.id, { lido: true }));
  h += `<div class="card"><div class="entre"><h3>💌 Bilhetes</h3><button class="btn mini" data-acao="novoBilhete">Escrever</button></div>
    ${meus.length ? meus.map(b => `<div class="bilhete">${esc(b.texto)}<br><small class="fraco">${esc(nomeP(b.quem))} · ${b.emMs ? br(iso(new Date(b.emMs))) + ' ' + hora(b.emMs) : ''}</small></div>`).join('') : '<div class="vazio">Nenhum bilhete ainda.</div>'}</div>`;
  // conquistas
  h += `<div class="card"><h3>🏆 Conquistas (${Object.keys(ja).length}/${conquistas().length})</h3>${conquistas().map(([id, ic, nome, desc]) => `<div class="conquista ${ja[id] ? '' : 'off'}"><span class="ic">${ic}</span><div><b>${nome}</b><br><small class="fraco">${desc}${ja[id] ? ' · ' + br(ja[id]) : ''}</small></div></div>`).join('')}</div>`;
  return h;
};

function sugestoesNos() {
  let h = '';
  const mk = mesAtual(), metaP = S.casa.metas.pontosMes;
  for (const p of PESSOAS) {
    const bateu = ptsMes(p) >= metaP[p];
    const temVale = S.vales.some(v => v.dono === p && v.mes === mk);
    if (!bateu || temVale) continue;
    if (p === S.eu) h += `<div class="card ouro"><h3>🏆 Você bateu a meta de ${nomeMes(mk)}!</h3><p style="margin:4px 0 8px">Escolha sua recompensa. Vira um vale para usar quando quiser:</p>
      <div class="seg ouro">${(S.casa.recompensas || []).map((r, i) => `<button data-acao="ganharVale" data-i="${i}">${esc(r)}</button>`).join('')}</div></div>`;
    else h += `<div class="dica">🏆 <b>${esc(nomeP(p))} bateu a meta de ${nomeMes(mk)}!</b> Dê parabéns: ${pron(p, 'ele', 'ela')} fez mais atividades e está se empenhando para melhorar a casa. Seja gentil, seja legal: ${pron(p, 'ele', 'ela')} merece uma recompensa.
      <div style="margin-top:6px"><button class="btn mini" data-acao="novoBilhete" data-t="Parabéns pela meta do mês! Você merece ♥">Mandar parabéns</button></div></div>`;
  }
  // um muito atrás: nunca cobra, sugere ajuda
  const a = ptsSemana(S.eu), b = ptsSemana(outro());
  if (a > 40 && b < a * 0.35) h += `<div class="dica">🤝 A semana ficou mais pesada para você. Que tal combinarem de fazer uma tarefa pesada juntos? Dividir deixa leve.</div>`;
  if (b > 40 && a < b * 0.35) h += `<div class="dica">🤝 ${esc(nomeP(outro()))} segurou bastante coisa nesta semana. Que tal pegar uma tarefa pesada ou fazerem uma juntos?</div>`;
  return h;
}
ACOES.ganharVale = el => {
  const r = S.casa.recompensas[Number(el.dataset.i)];
  novo('vales', { dono: S.eu, recompensa: r, mes: mesAtual(), usado: false });
  toast('🎟️ Vale guardado! Use quando quiser.');
};
ACOES.usarVale = el => { muda('vales', el.dataset.id, { usado: true, usadoEm: hoje() }); toast('Vale usado. Aproveita! ♥'); };
ACOES.editarRecompensas = () => abrirModal(`<h2>Recompensas do casal</h2><p class="fraco">Uma por linha. Quem bate a meta escolhe uma.</p>
  <textarea id="recs" rows="8">${esc((S.casa.recompensas || []).join('\n'))}</textarea>
  <div class="acoes"><button class="btn sec" data-acao="fechar">Cancelar</button><button class="btn" data-acao="salvarRecs">Salvar</button></div>`);
ACOES.salvarRecs = () => { mudaCasa({ recompensas: $('#recs').value.split('\n').map(s => s.trim()).filter(Boolean) }); fecharModal(); };

// ---------- bilhetes (a pessoa sempre revisa antes de enviar) ----------
ACOES.novoBilhete = el => {
  const pre = el && el.dataset.t ? el.dataset.t : '';
  abrirModal(`<h2>Bilhete para ${esc(nomeP(outro()))}</h2>
    <textarea id="bTxt" rows="4" placeholder="Escreve algo carinhoso…" autofocus>${esc(pre)}</textarea>
    <p class="fraco" style="font-size:.8rem;margin:8px 0 4px">Frases prontas (toque para usar, dá para editar):</p>
    <div class="seg">${(S.casa.frases || []).map((f, i) => `<button data-acao="usarFrase" data-i="${i}">${esc(f)}</button>`).join('')}</div>
    <div class="acoes"><button class="btn sec" data-acao="fechar">Cancelar</button><button class="btn" data-acao="enviarBilhete">Enviar ♥</button></div>`);
};
ACOES.usarFrase = el => { $('#bTxt').value = S.casa.frases[Number(el.dataset.i)]; };
ACOES.enviarBilhete = () => {
  const t = $('#bTxt').value.trim(); if (!t) return;
  novo('bilhetes', { para: outro(), texto: t.slice(0, 600), lido: false });
  fecharModal(); toast('💌 Bilhete enviado');
};
