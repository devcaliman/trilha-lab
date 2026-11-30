let eu, resumo = [], codigos = [];

(async () => {
  eu = await exigir('gestor');
  if (!eu) return;
  el('saudacao').textContent = eu.nome.split(' ')[0];
  el('saudacao-hora').textContent = saudacaoHora();
  await recarregar();
  abrir(location.hash.slice(1) || 'geral');
})();

async function recarregar() {
  const [r, c] = await Promise.all([sb.rpc('app_gestor_resumo'), sb.rpc('app_codigos_listar')]);
  if (r.error) falha(r.error); if (c.error) falha(c.error);
  resumo = r.data || []; codigos = c.data || [];
  desenhar();
}
function abrir(aba) {
  if (!el('aba-' + aba)) aba = 'geral';
  ['geral', 'codigos'].forEach(n => { el('aba-' + n).hidden = n !== aba; });
  document.querySelectorAll('.aba').forEach(b => b.setAttribute('aria-selected', b.dataset.aba === aba));
  const sel = document.querySelector('.aba[aria-selected=true]'), ind = document.querySelector('.aba-ind');
  if (sel && ind) { ind.style.width = sel.offsetWidth + 'px'; ind.style.transform = `translateX(${sel.offsetLeft}px)`; }
  history.replaceState(null, '', '#' + aba); revelar();
}

const estadoCodigo = c => (c.revogado ? ['Revogado', 'neutro'] : new Date(c.expira_em) < new Date() ? ['Expirado', 'neutro'] : c.usos >= c.usos_max ? ['Esgotado', 'alerta'] : ['Ativo', 'ok']);

function desenhar() {
  const soma = k => resumo.reduce((s, r) => s + Number(r[k]), 0);
  el('stats').innerHTML = [['Turmas', resumo.length], ['Alunos', soma('alunos')], ['Projetos', soma('projetos')], ['Concluídos', soma('concluidos')]]
    .map(([nome, n]) => `<div class="stat"><b data-contar="${n}">0</b><span>${nome}</span></div>`).join('');
  el('aba-geral').innerHTML = `<div class="card reveal"><div class="card-topo"><h2>${icone('users', 20)} Turmas e projetos</h2>
      <button class="sec sm" id="exportar" ${resumo.length ? '' : 'disabled'}>${icone('download', 15)} Exportar CSV</button></div>
    ${resumo.length ? `<div class="tabela"><table>
      <tr><th>Turma</th><th>Curso</th><th>Professores</th><th>Alunos</th><th>Projetos</th><th>Concluídos</th></tr>
      ${resumo.map(r => `<tr><td><b>${esc(r.turma)}</b></td><td>${esc(r.curso)}</td><td>${esc(r.professores)}</td><td class="mono">${r.alunos}</td><td class="mono">${r.projetos}</td>
        <td><div class="mini-barra larga"><i style="width:${r.projetos ? r.concluidos / r.projetos * 100 : 0}%"></i></div><span class="mini-n">${r.concluidos}/${r.projetos}</span></td></tr>`).join('')}
    </table></div>` : `<div class="vazio">${icone('users', 34)}<p>Ainda não há turmas cadastradas.</p></div>`}</div>`;
  el('aba-codigos').innerHTML = `<div class="card reveal"><h2>${icone('shield', 20)} Gerar código de professor</h2>
      <p class="mudo nota">Cada código tem validade e limite de usos. Entregue-o ao professor para o cadastro. Revogue códigos que não são mais necessários.</p>
      <form id="fCodigo" class="linha"><label class="campo inline">Usos<input name="usos" type="number" min="1" max="200" value="1" required></label>
        <label class="campo inline">Validade (dias)<input name="dias" type="number" min="1" max="90" value="7" required></label><button>${icone('plus', 16)} Gerar código</button></form>
      <div id="codigoNovo"></div></div>
    <div class="card reveal"><h2>Códigos existentes</h2>${codigos.length ? `<div class="tabela"><table>
      <tr><th>Código</th><th>Usos</th><th>Expira em</th><th>Estado</th><th></th></tr>
      ${codigos.map(c => { const [rot, tom] = estadoCodigo(c); return `<tr><td class="mono">${esc(c.codigo)}</td><td class="mono">${c.usos}/${c.usos_max}</td><td>${fmt(c.expira_em)}</td><td><span class="tag ${tom}">${rot}</span></td>
        <td>${rot === 'Ativo' ? `<button class="sec sm perigo" data-revogar="${esc(c.codigo)}">Revogar</button>` : ''}</td></tr>`; }).join('')}
    </table></div>` : '<div class="vazio"><p>Nenhum código ainda.</p></div>'}</div>`;
  hidratarIcones(); contar(); revelar();
}

function exportarCsv() {
  const linhas = [['Turma', 'Curso', 'Professores', 'Alunos', 'Projetos', 'Concluídos'], ...resumo.map(r => [r.turma, r.curso, r.professores, r.alunos, r.projetos, r.concluidos])];
  const csv = '\ufeff' + linhas.map(l => l.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'trilha-lab-turmas.csv'; document.body.appendChild(a); a.click(); a.remove();
}

document.addEventListener('click', async e => {
  const t = e.target.closest.bind(e.target);
  if (t('[data-aba]')) return abrir(t('[data-aba]').dataset.aba);
  if (t('#exportar')) return exportarCsv();
  if (t('[data-copiar]')) { await navigator.clipboard?.writeText(t('[data-copiar]').dataset.copiar); return aviso('Código copiado.'); }
  if (t('[data-revogar]')) {
    if (!confirm('Revogar este código? Ele deixa de funcionar imediatamente.')) return;
    const { error } = await sb.rpc('app_codigo_revogar', { p_codigo: t('[data-revogar]').dataset.revogar });
    if (error) return falha(error); aviso('Código revogado.'); await recarregar(); abrir('codigos');
  }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id !== 'fCodigo') return;
  const f = e.target, { data, error } = await sb.rpc('app_codigo_criar', { p_usos: +f.elements.usos.value, p_dias: +f.elements.dias.value });
  if (error) return falha(error);
  await recarregar(); abrir('codigos');
  el('codigoNovo').innerHTML = `<div class="codigo-novo"><span class="mudo">Novo código (anote agora):</span><b class="mono">${esc(data)}</b><button class="sec sm" data-copiar="${esc(data)}">${icone('copy', 15)} Copiar</button></div>`;
  hidratarIcones();
});
