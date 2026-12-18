'use strict';
/* ===== Check-up do desenvolvedor: exporta um resumo (.md) para o Claude analisar.
   Dado pessoal só entra no nível que CADA pessoa autorizou; mostra a prévia antes;
   cada exportação fica registrada com data e quem pediu. ===== */

const AUT = { nada: 'Nada do meu pessoal', resumo: 'Só resumo (médias, sem detalhes)', completo: 'Detalhado (o que eu compartilhei)' };

TELAS.exportar = () => {
  const aut = S.casa.exportAut || {};
  return `<div class="card destaque"><h2>Check-up do app</h2>
    <p style="margin:0 0 8px;font-size:.9rem">Gera um arquivo com tarefas, pontos, estoque, feira e gastos para entregar ao Claude melhorar o app. O Claude não acessa o banco sozinho, só lê o arquivo que vocês entregarem.</p></div>
    <div class="card"><h3>Minha autorização (${esc(nomeP(S.eu))})</h3>
      <div class="seg ouro">${Object.entries(AUT).map(([k, v]) => `<button data-acao="autExport" data-v="${k}" class="${(aut[S.eu] || 'nada') === k ? 'sel' : ''}">${v}</button>`).join('')}</div>
      <p class="fraco" style="font-size:.85rem;margin:8px 0 0">${esc(nomeP(outro()))} autorizou: <b>${AUT[aut[outro()] || 'nada']}</b>. Só ${pron(outro(), 'ele', 'ela')} muda isso no celular ${pron(outro(), 'dele', 'dela')}.</p></div>
    <button class="btn larga" data-acao="previaExport">Ver prévia do arquivo</button>
    <div class="card" style="margin-top:12px"><h3>Exportações feitas</h3>${S.exportacoes.length ? S.exportacoes.map(e => `<div class="item"><div class="meio"><b>${br(iso(new Date(e.emMs)))} ${hora(e.emMs)}</b><small>pedida por ${tagP(e.quem)} · pessoal: ${PESSOAS.map(p => esc(nomeP(p)) + ' ' + (e.aut && e.aut[p] || 'nada')).join(', ')}</small></div></div>`).join('') : '<div class="vazio">Nenhuma ainda.</div>'}</div>
    <button class="btn sec larga" data-aba="eu">Voltar</button>`;
};
ACOES.autExport = el => mudaCasa({ ['exportAut.' + S.eu]: el.dataset.v });

async function montarExport() {
  const aut = S.casa.exportAut || {};
  const L = [];
  const dt = new Date();
  L.push(`# MeloMy: check-up do app`, ``, `Gerado em ${br(hoje())} ${hora(dt)} por ${nomeP(S.eu)}. Versão do banco: ${S.casa.versao || 1}.`, ``);
  L.push(`## Pontos e nível`, `- Nível do casal: ${nivelDe(xpCasal())} (${xpCasal()} pts, ${nTarefas()} tarefas no total)`);
  for (const p of PESSOAS) L.push(`- ${nomeP(p)}: total ${S.casa.tot[p].pts} pts / ${S.casa.tot[p].n} tarefas · semana ${ptsSemana(p)} · mês ${ptsMes(p)} (meta ${S.casa.metas.pontosMes[p]})`);
  L.push(`- Sequência de dias do casal: ${sequenciaCasal()}`, `- Conquistas: ${Object.keys(S.casa.conquistas || {}).join(', ') || 'nenhuma'}`, ``);
  L.push(`## Tarefas (últimos 30 dias)`);
  const desde = somaDias(hoje(), -30);
  const cont = {};
  S.feitos.filter(f => f.dia >= desde).forEach(f => { const k = `${f.nome}: ${(f.opsNomes || []).join(', ')}`; cont[k] ||= { arthur: 0, andressa: 0 }; cont[k][f.quem]++; });
  Object.entries(cont).sort((a, b) => (b[1].arthur + b[1].andressa) - (a[1].arthur + a[1].andressa)).forEach(([k, v]) => L.push(`- ${k}: ${nomeP('arthur')} ${v.arthur} · ${nomeP('andressa')} ${v.andressa}`));
  L.push(``, `## Estoque e feira`, `- Próxima feira: ${br(proximaFeira())} · meta ${reais(S.casa.metas.feira)} · gasto na feira este mês ${reais(gastoFeiraMes())} · mês passado ${reais(gastoFeiraMes(mesAnterior()))}`);
  L.push(`- Lista de compras agora (${listaCompras().length}): ${listaCompras().map(i => `${i.nome} (tem ${fmtQ(i.atual)}/${fmtQ(i.alvo)} ${i.un})`).join('; ') || 'vazia'}`);
  L.push(`- Itens no estoque: ${S.estoque.length}`, ``, `## Gastos`);
  for (const mk of [mesAtual(), mesAnterior()]) {
    const gs = gastosMes(mk), cat = {};
    gs.forEach(g => cat[g.cat] = (cat[g.cat] || 0) + g.valor);
    L.push(`- ${nomeMes(mk)}: ${reais(gs.reduce((s, g) => s + g.valor, 0))} em ${gs.length} lançamentos · ${Object.entries(cat).map(([c, v]) => `${c} ${reais(v)}`).join(', ')}`);
  }
  L.push(``, `## Uso`, `- Bilhetes (últimos 60): ${S.bilhetes.length} · vales ativos: ${S.vales.filter(v => !v.usado).length} · votos nas dicas: ${JSON.stringify(S.casa.dicasPeso || {})}`, ``);
  L.push(`## Pessoal (só o autorizado por cada um)`);
  for (const p of PESSOAS) {
    const a = aut[p] || 'nada';
    L.push(``, `### ${nomeP(p)}: ${AUT[a]}`);
    if (a === 'nada') { L.push(`(não autorizado)`); continue; }
    const cs = S.checkins.filter(c => c.pessoa === p && c.dia >= desde).sort((x, y) => x.dia.localeCompare(y.dia));
    const ds = [];
    for (const c of cs) {
      // da outra pessoa só entra o compartilhado; da própria pessoa, o que ela consegue abrir
      const d = p === S.eu ? await dadosDe(c) : (c.nivel === 'compart' ? c.dados : null);
      ds.push([c, d]);
    }
    const comDados = ds.filter(x => x[1]);
    L.push(`- Check-ins nos últimos 30 dias: ${cs.length}${comDados.length < cs.length ? ` (${cs.length - comDados.length} privados não incluídos)` : ''}`);
    if (comDados.length) L.push(`- Termômetro médio: ${Math.round(comDados.reduce((s, x) => s + termometro(x[1]).nota, 0) / comDados.length)}%`);
    if (a === 'completo') comDados.forEach(([c, d]) => L.push(`- ${br(c.dia)}: ${resumoCheckin(d).replace(/&[a-z#0-9]+;/g, '')}`));
  }
  L.push(``, `---`, `Arquivo gerado pelo próprio app, com prévia e autorização de cada pessoa.`);
  return L.join('\n');
}
let exportTxt = '';
ACOES.previaExport = async () => {
  exportTxt = await montarExport();
  abrirModal(`<h2>Prévia do arquivo</h2><p class="fraco" style="font-size:.85rem">É exatamente isto que vai sair.</p><pre class="prev">${esc(exportTxt)}</pre>
    <div class="acoes"><button class="btn sec" data-acao="fechar">Cancelar</button><button class="btn" data-acao="baixarExport">Baixar .md</button></div>`);
};
ACOES.baixarExport = () => {
  const blob = new Blob([exportTxt], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `melomy-checkup-${hoje()}.md`;
  document.body.appendChild(a); a.click(); a.remove();
  novo('exportacoes', { aut: { ...(S.casa.exportAut || {}) } });
  fecharModal(); toast('✔ Arquivo gerado e registrado');
};
