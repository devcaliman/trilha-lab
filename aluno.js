const PONTOS_POR_NIVEL = 15, CIRC = 2 * Math.PI * 54;
const SELECT_PROJETOS = 'id,titulo,descricao,status,grupo_id,professor_id,prazo_final,criado_em,'
  + 'etapas_projeto(id,tipo_etapa,titulo,descricao,status,ordem,prazo,'
  + 'entregas(id,titulo,descricao,tipo_entrega,url,status,versao,enviado_em,enviado_por,arquivos_entrega(id,nome_arquivo,storage_path)))';
let eu, projetos = [], grupos = {}, nomes = {}, avaliacoes = {}, historico = [];

const calcNivel = saldo => Math.max(1, Math.floor(Math.max(saldo, 0) / PONTOS_POR_NIVEL) + 1);

(async () => {
  eu = await exigir('aluno');
  if (!eu) return;
  el('saudacao').textContent = eu.nome.split(' ')[0];
  el('saudacao-hora').textContent = saudacaoHora();
  carregar().catch(falha);
})();

async function carregar() {
  const { data: gm } = await sb.from('grupo_membros').select('grupo_id').eq('aluno_id', eu.id);
  const idsGrupos = [...new Set((gm || []).map(x => x.grupo_id))];
  const [pr, gr, pt] = await Promise.all([
    idsGrupos.length ? sb.from('projetos').select(SELECT_PROJETOS).in('grupo_id', idsGrupos).order('criado_em', { ascending: false }).range(0, 49) : { data: [] },
    idsGrupos.length ? sb.from('grupos').select('id,nome,turmas(nome),grupo_membros(aluno_id)').in('id', idsGrupos) : { data: [] },
    sb.from('pontuacoes').select('*').eq('aluno_id', eu.id).order('criado_em', { ascending: false }).range(0, 199)
  ]);
  projetos = (pr.data || []).sort((p, q) => (p.status === 'concluido' || p.status === 'cancelado') - (q.status === 'concluido' || q.status === 'cancelado'));
  grupos = Object.fromEntries((gr.data || []).map(x => [x.id, x]));
  historico = pt.data || [];
  const av = projetos.length ? await sb.from('avaliacoes').select('etapa_id,nota,parecer,avaliado_em').in('projeto_id', projetos.map(p => p.id)).order('avaliado_em', { ascending: false }) : { data: [] };
  avaliacoes = {};
  (av.data || []).forEach(a => { avaliacoes[a.etapa_id] ??= a; });
  nomes = await nomesPerfis([
    ...projetos.map(p => p.professor_id), ...Object.values(grupos).flatMap(g => g.grupo_membros.map(m => m.aluno_id)),
    ...historico.map(h => h.professor_id), ...projetos.flatMap(p => p.etapas_projeto.flatMap(e => e.entregas.map(x => x.enviado_por)))
  ]);
  desenhar();
}

const hexagono = '<svg class="hex-svg" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4 90 27v46L50 96 10 73V27z"/></svg>';
const emblema = ({ ok, icon, titulo, desc, prog, meta }) => `
  <div class="emblema ${ok ? 'on' : ''}" tabindex="0" title="${esc(desc)}">
    <div class="hex">${hexagono}<span class="hex-ic">${icone(ok ? icon : 'lock', 28)}</span></div>
    <b>${titulo}</b><small>${desc}</small>
    <div class="mini-barra"><i style="width:${Math.min(prog, meta) / meta * 100}%"></i></div><span class="mini-n">${Math.min(prog, meta)}/${meta}</span>
  </div>`;

function conquistas(nivel, estrela, trofeu) {
  const chave = 'trilhalab:' + eu.id, antes = JSON.parse(localStorage.getItem(chave) || 'null');
  localStorage.setItem(chave, JSON.stringify({ nivel, estrela, trofeu }));
  if (!antes) return;
  if (nivel > antes.nivel) celebrar({ titulo: `Nível ${nivel}!`, texto: 'Você subiu de nível. Continue na trilha!', icon: 'bolt' });
  else if (estrela && !antes.estrela) celebrar({ titulo: 'Estrela Dourada', texto: 'Você concluiu 3 projetos integradores.', icon: 'star' });
  else if (trofeu && !antes.trofeu) celebrar({ titulo: 'Troféu de Destaque', texto: 'Você foi destaque em 2 projetos. Excelente!', icon: 'trophy' });
}

function desenhar() {
  const ab = abertos(), validos = historico.filter(h => !h.anulado_em);
  const saldo = validos.reduce((s, p) => s + p.pontos, 0), nivel = calcNivel(saldo), resto = Math.max(saldo, 0) % PONTOS_POR_NIVEL;
  const concluidos = projetos.filter(p => p.status === 'concluido').length;
  const destaques = new Set(validos.filter(p => p.tipo === 'destaque').map(p => p.projeto_id)).size;
  const soma = t => validos.filter(p => p.tipo === t).reduce((s, p) => s + p.pontos, 0);
  const tituloProjeto = Object.fromEntries(projetos.map(p => [p.id, p.titulo]));

  el('stats').innerHTML = [['Nível', nivel], ['Pontos', saldo], ['Concluídos', concluidos]]
    .map(([nome, n]) => `<div class="stat"><b data-contar="${n}">0</b><span>${nome}</span></div>`).join('');

  el('app').innerHTML = `
    <div class="grade2">
      <div class="card reveal"><h2>${icone('bolt', 20)} Seu progresso</h2>
        <div class="nivel">
          <div class="anel-wrap"><svg class="anel" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="gAnel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4da3ff"/><stop offset="1" stop-color="#f7941d"/></linearGradient></defs>
            <circle class="anel-fundo" cx="60" cy="60" r="54"/><circle class="anel-valor" cx="60" cy="60" r="54" stroke="url(#gAnel)" stroke-dasharray="${CIRC}" stroke-dashoffset="${CIRC}" data-alvo="${CIRC * (1 - resto / PONTOS_POR_NIVEL)}" transform="rotate(-90 60 60)"/></svg>
            <div class="anel-centro"><small>NÍVEL</small><b>${nivel}</b></div></div>
          <div class="nivel-info"><b>${saldo} pontos acumulados</b>
            <span class="mudo">${PONTOS_POR_NIVEL - resto} pontos para o nível ${nivel + 1}</span>
            <div class="mini-stats"><span><i class="pos">+${soma('participacao')}</i>participação</span><span><i class="pos">+${soma('destaque')}</i>destaque</span><span><i class="neg">${soma('penalizacao')}</i>penalização</span></div></div>
        </div></div>
      <div class="card reveal"><h2>${icone('trophy', 20)} Emblemas</h2><div class="emblemas">
        ${emblema({ ok: concluidos >= 3, icon: 'star', titulo: 'Estrela Dourada', desc: 'Conclua 3 projetos integradores', prog: concluidos, meta: 3 })}
        ${emblema({ ok: destaques >= 2, icon: 'trophy', titulo: 'Troféu de Destaque', desc: 'Seja destaque em 2 projetos', prog: destaques, meta: 2 })}
      </div></div>
    </div>
    <div class="card reveal"><h2>${icone('folder', 20)} Meus projetos</h2>
      ${projetos.length ? projetos.map(cartao).join('') : `<div class="vazio">${icone('folder', 34)}<p>Você ainda não faz parte de nenhum projeto.<br>Quando o professor montar o seu grupo, ele aparece aqui.</p></div>`}</div>
    <div class="card reveal"><h2>${icone('clock', 20)} Histórico de pontos</h2>
      ${historico.length ? `<div class="tabela"><table>
        <tr><th>Data</th><th>Projeto</th><th>Tipo</th><th>Pontos</th><th>Professor</th><th>Justificativa</th></tr>
        ${historico.map(h => `<tr class="${h.anulado_em ? 'anulado' : ''}"><td>${fmt(h.criado_em)}</td><td>${esc(tituloProjeto[h.projeto_id])}</td><td>${TIPO_PONTO[h.tipo]}</td>
          <td class="${h.pontos > 0 ? 'pos' : 'neg'} mono">${h.pontos > 0 ? '+' : ''}${h.pontos}</td><td>${esc(nomes[h.professor_id])}</td>
          <td>${esc(h.justificativa)}${h.anulado_em ? `<em class="motivo">Anulado: ${esc(h.anulado_motivo)}</em>` : ''}</td></tr>`).join('')}
      </table></div>` : `<div class="vazio">${icone('bolt', 34)}<p>Ainda não há lançamentos de pontos.</p></div>`}</div>`;
  reabrir(ab); revelar(); contar(); hidratarIcones();
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll('.anel-valor').forEach(c => { c.style.strokeDashoffset = c.dataset.alvo; })));
  conquistas(nivel, concluidos >= 3, destaques >= 2);
}

function cartao(p) {
  const g = grupos[p.grupo_id], etapas = etapasOrdenadas(p.etapas_projeto);
  const atual = etapas.find(e => e.status === 'em_andamento' || e.status === 'ajustes_solicitados');
  const dica = atual ? `Etapa atual: <b>${NOME_ETAPA[atual.tipo_etapa]}</b>${atual.status === 'ajustes_solicitados' ? ' — o professor pediu ajustes.' : ' — adicione as entregas e envie para validação.'}`
    : etapas.some(e => e.status === 'em_validacao') ? 'Aguardando a validação do professor.' : p.status === 'concluido' ? 'Projeto concluído. Parabéns!' : '';
  return `<article class="projeto" id="proj-${p.id}">
    <div class="projeto-topo"><div><h3>${esc(p.titulo)}</h3>
      <p class="mudo">${esc(g?.turmas?.nome)} · Professor: ${esc(nomes[p.professor_id])}${p.prazo_final ? ` · Prazo: ${fmt(p.prazo_final)}` : ''}</p></div>${tag(p.status)}</div>
    ${p.descricao ? `<p class="desc">${esc(p.descricao)}</p>` : ''}
    <div class="grupo-lista">${(g?.grupo_membros || []).map(m => avatar(nomes[m.aluno_id])).join('')}<span class="mudo">${(g?.grupo_membros || []).map(m => esc(nomes[m.aluno_id])).join(', ')}</span></div>
    ${trilha(etapas)}${dica ? `<p class="dica">${dica}</p>` : ''}
    ${etapas.map(blocoEtapa).join('')}</article>`;
}

function blocoEtapa(e) {
  const aberta = e.status === 'em_andamento' || e.status === 'ajustes_solicitados';
  const lista = [...e.entregas].sort((a, b) => a.enviado_em.localeCompare(b.enviado_em)), av = avaliacoes[e.id];
  return `<details id="det-etapa-${e.id}" ${aberta ? 'open' : ''}><summary>${NOME_ETAPA[e.tipo_etapa]} ${tag(e.status)}</summary>
    <div class="etapa-bloco">
      ${e.status === 'bloqueada' ? `<p class="mudo">${icone('lock', 14)} Esta etapa será liberada quando a anterior for validada pelo professor.</p>` : ''}
      ${av ? `<div class="parecer"><b>Nota ${av.nota}</b>${av.parecer ? ` — ${esc(av.parecer)}` : ''}</div>` : ''}
      ${lista.length ? lista.map(linhaEntrega).join('') : (e.status === 'bloqueada' ? '' : '<p class="mudo">Nenhuma entrega ainda.</p>')}
      ${aberta ? formEntrega(e) : ''}
      ${aberta && lista.length ? `<div class="enviar-etapa"><p>Terminou as entregas desta etapa? Envie para o professor validar.</p><button data-enviar="${e.id}">${icone('send', 16)} Enviar etapa para validação</button></div>` : ''}
    </div></details>`;
}

const linhaEntrega = x => `<div class="entrega"><div class="entrega-ic">${icone(x.tipo_entrega === 'link' ? 'link' : 'file', 18)}</div><div class="entrega-info"><b>${esc(x.titulo)}</b>
    <span class="mudo">v${x.versao} · ${esc(nomes[x.enviado_por])} · ${fmt(x.enviado_em)}</span>${x.descricao ? `<p class="mudo">${esc(x.descricao)}</p>` : ''}</div>
  <div class="acoes">${tag(x.status)}
    ${x.tipo_entrega === 'link' && x.url ? `<a class="btn sec sm" href="${esc(urlSegura(x.url))}" target="_blank" rel="noopener noreferrer">Abrir link</a>` : ''}
    ${x.arquivos_entrega.map(a => `<button class="sec sm" data-arquivo="${esc(a.storage_path)}">${esc(a.nome_arquivo)}</button>`).join('')}</div></div>`;

const formEntrega = e => `<form class="fEntrega grade-form" data-etapa="${e.id}">
  <div class="linha-campos">
    <label class="campo">Título da entrega<input name="titulo" required placeholder="Ex.: Relatório de diagnóstico"></label>
    <label class="campo">Tipo<select name="tipo"><option value="arquivo">Arquivo</option><option value="link">Link</option><option value="texto">Texto</option></select></label>
  </div>
  <label class="campo c-arquivo">Arquivo <small class="mudo">(até 25 MB: PDF, imagem, Office, ZIP, TXT, CSV ou MP4)</small><input name="arquivo" type="file"></label>
  <label class="campo c-url" hidden>Link<input name="url" type="url" placeholder="https://"></label>
  <label class="campo">Descrição (opcional)<textarea name="descricao" rows="2"></textarea></label>
  <div><button class="sm">${icone('upload', 15)} Adicionar entrega</button></div></form>`;

async function enviarEntrega(f) {
  const etapa = projetos.flatMap(p => p.etapas_projeto.map(e => ({ ...e, projeto_id: p.id }))).find(e => e.id === f.dataset.etapa);
  const tipo = f.elements.tipo.value, arquivo = f.elements.arquivo.files[0], titulo = f.elements.titulo.value.trim();
  const url = f.elements.url.value.trim();
  if (tipo === 'arquivo') { const problema = validarArquivo(arquivo); if (problema) return aviso(problema, true); }
  if (tipo === 'link' && urlSegura(url) === '#') return aviso('Informe um link começando com http:// ou https://', true);
  if (tipo === 'texto' && !f.elements.descricao.value.trim()) return aviso('Escreva o texto da entrega na descrição.', true);

  let caminho = null;
  if (tipo === 'arquivo') {
    caminho = `${etapa.projeto_id}/${etapa.id}/${Date.now()}-${arquivo.name.replace(/[^\w.-]/g, '_')}`;
    const up = await sb.storage.from('entregas').upload(caminho, arquivo);
    if (up.error) return falha(up.error);
  }
  const versao = etapa.entregas.filter(x => x.titulo.toLowerCase() === titulo.toLowerCase()).length + 1;
  const { data: entrega, error } = await sb.from('entregas').insert({
    etapa_id: etapa.id, enviado_por: eu.id, titulo, descricao: f.elements.descricao.value.trim() || null,
    tipo_entrega: tipo, url: tipo === 'link' ? url : null, status: 'enviada', versao, enviado_em: new Date().toISOString()
  }).select().single();
  if (error) return falha(error);
  if (caminho) {
    const r = await sb.from('arquivos_entrega').insert({ entrega_id: entrega.id, nome_arquivo: arquivo.name, storage_path: caminho, mime_type: arquivo.type || null, tamanho_bytes: arquivo.size, enviado_em: new Date().toISOString() });
    if (r.error) return falha(r.error);
  }
  aviso('Entrega adicionada.');
  await carregar();
}

async function enviarEtapa(id) {
  const { error } = await sb.rpc('app_enviar_etapa', { p_etapa: id });
  if (error) return falha(error);
  aviso('Etapa enviada para validação do professor.');
  await carregar();
}

document.addEventListener('click', e => {
  const arq = e.target.closest('[data-arquivo]');
  if (arq) return abrirArquivo(arq.dataset.arquivo);
  const env = e.target.closest('[data-enviar]');
  if (env) { env.disabled = true; enviarEtapa(env.dataset.enviar); }
});
document.addEventListener('change', e => {
  if (e.target.name !== 'tipo') return;
  const f = e.target.form, t = e.target.value;
  f.querySelector('.c-arquivo').hidden = t !== 'arquivo'; f.querySelector('.c-url').hidden = t !== 'link';
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  if (!e.target.classList.contains('fEntrega')) return;
  if (e.submitter) e.submitter.disabled = true;
  try { await enviarEntrega(e.target); } finally { if (e.submitter) e.submitter.disabled = false; }
});
