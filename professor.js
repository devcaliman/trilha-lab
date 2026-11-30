const PAGINA = 20, BONUS_DESTAQUE = 3, MAX_DESTAQUES = 5;
const SEL = 'id,titulo,descricao,status,grupo_id,professor_id,criado_em,etapas_projeto(id,tipo_etapa,titulo,status,ordem)';
const SEL_ENTREGAS = 'id,etapa_id,titulo,descricao,tipo_entrega,url,status,versao,enviado_em,enviado_por,arquivos_entrega(id,nome_arquivo,storage_path)';
let eu, cursos = [], turmas = [], projetos = [], grupos = {}, nomes = {}, entregas = {}, pontos = {};
let filtro = 'todos', fim = false, totais = { projetos: 0, aguardando: 0 }, outras = [], outrasFim = false, outrasCarregadas = false;

(async () => {
  eu = await exigir('professor');
  if (!eu) return;
  el('saudacao').textContent = eu.nome.split(' ')[0];
  el('saudacao-hora').textContent = saudacaoHora();
  try { await Promise.all([carregarTurmas(), carregarCursos(), contagens()]); await carregarPagina(true); } catch (e) { falha(e); }
  desenhar();
  abrir(location.hash.slice(1) || 'projetos');
})();

const alunosDaTurma = t => (t?.turma_membros || []).filter(m => m.papel === 'aluno').map(m => m.usuario_id);
const turmaDoGrupo = g => turmas.find(t => t.id === g?.turma_id);

async function carregarTurmas() {
  const { data: v } = await sb.from('turma_membros').select('turma_id').eq('usuario_id', eu.id).eq('papel', 'professor');
  const ids = (v || []).map(x => x.turma_id);
  if (!ids.length) { turmas = []; return; }
  const { data } = await sb.from('turmas').select('id,nome,ano,periodo,cursos(nome),turma_membros(id,usuario_id,papel,perfis!usuario_id(nome,email))').in('id', ids).order('nome');
  turmas = data || [];
  turmas.forEach(t => t.turma_membros.forEach(m => { if (m.perfis) nomes[m.usuario_id] = m.perfis.nome; }));
}
async function carregarCursos() { const { data } = await sb.from('cursos').select('id,nome').order('nome'); cursos = data || []; }
async function contagens() {
  const [a, b] = await Promise.all([
    sb.from('projetos').select('id', { count: 'exact', head: true }).eq('professor_id', eu.id),
    sb.from('etapas_projeto').select('id', { count: 'exact', head: true }).eq('status', 'em_validacao')]);
  totais = { projetos: a.count || 0, aguardando: b.count || 0 };
}

async function carregarLote(rows) {
  const gids = [...new Set(rows.map(p => p.grupo_id))], etapas = rows.flatMap(p => p.etapas_projeto.map(e => e.id)), pids = rows.map(p => p.id);
  const [g, en, pt] = await Promise.all([
    gids.length ? sb.from('grupos').select('id,nome,turma_id,grupo_membros(aluno_id,papel)').in('id', gids) : { data: [] },
    etapas.length ? sb.from('entregas').select(SEL_ENTREGAS).in('etapa_id', etapas).order('enviado_em') : { data: [] },
    pids.length ? sb.from('pontuacoes').select('id,projeto_id,aluno_id,tipo,pontos,justificativa,criado_em,anulado_em,anulado_motivo').in('projeto_id', pids).order('criado_em') : { data: [] }
  ]);
  (g.data || []).forEach(x => { grupos[x.id] = x; });
  etapas.forEach(id => { entregas[id] = []; }); (en.data || []).forEach(x => entregas[x.etapa_id].push(x));
  pids.forEach(id => { pontos[id] = []; }); (pt.data || []).forEach(x => pontos[x.projeto_id].push(x));
  const falta = [...(g.data || []).flatMap(x => x.grupo_membros.map(m => m.aluno_id)), ...(en.data || []).map(x => x.enviado_por)].filter(id => !nomes[id]);
  Object.assign(nomes, await nomesPerfis(falta));
}
async function carregarPagina(reiniciar = false) {
  if (reiniciar) { projetos = []; fim = false; }
  let q = sb.from('projetos').select(SEL).eq('professor_id', eu.id).order('criado_em', { ascending: false }).range(projetos.length, projetos.length + PAGINA - 1);
  if (filtro !== 'todos') q = q.eq('status', filtro);
  const { data, error } = await q;
  if (error) throw error;
  const rows = data || [];
  fim = rows.length < PAGINA;
  await carregarLote(rows);
  projetos.push(...rows);
}
async function atualizarProjeto(id) {
  const { data } = await sb.from('projetos').select(SEL).eq('id', id).single();
  if (data) {
    await carregarLote([data]);
    const i = projetos.findIndex(p => p.id === id); if (i >= 0) projetos[i] = data;
    const no = el('proj-' + id), ab = abertos();
    if (no) { no.outerHTML = cartao(data); reabrir(ab); hidratarIcones(); }
  }
  await contagens(); desenharStats();
}

function abrir(aba) {
  if (!el('aba-' + aba)) aba = 'projetos';
  ['projetos', 'outras', 'turmas'].forEach(n => { el('aba-' + n).hidden = n !== aba; });
  document.querySelectorAll('.aba').forEach(b => b.setAttribute('aria-selected', b.dataset.aba === aba));
  const sel = document.querySelector('.aba[aria-selected=true]'), ind = document.querySelector('.aba-ind');
  if (sel && ind) { ind.style.width = sel.offsetWidth + 'px'; ind.style.transform = `translateX(${sel.offsetLeft}px)`; }
  history.replaceState(null, '', '#' + aba);
  if (aba === 'outras' && !outrasCarregadas) carregarOutras();
  revelar();
}

function desenharStats() {
  const alunos = new Set(turmas.flatMap(alunosDaTurma));
  el('stats').innerHTML = [['Turmas', turmas.length], ['Alunos', alunos.size], ['Projetos', totais.projetos], ['Para validar', totais.aguardando]]
    .map(([nome, n]) => `<div class="stat"><b data-contar="${n}">0</b><span>${nome}</span></div>`).join('');
  contar();
}
function desenhar() {
  desenharStats();
  el('aba-projetos').innerHTML = '<div id="novoProjeto"></div><div id="listaProjetos"></div>';
  desenharNovo(); desenharLista(); desenharTurmas();
  hidratarIcones(); revelar();
}

const chipsAlunos = turmaId => alunosDaTurma(turmas.find(t => t.id === turmaId))
  .map(id => `<label class="chip-opcao"><input type="checkbox" value="${id}">${avatar(nomes[id], 'mini')}${esc(nomes[id])}</label>`).join('')
  || '<span class="mudo">Esta turma ainda não tem alunos.</span>';

function desenharNovo() {
  el('novoProjeto').innerHTML = `<details class="card novo reveal" id="det-novo"><summary>${icone('plus', 18)} Novo projeto</summary>
    ${turmas.length ? `<form id="fProjeto" class="grade-form">
      <div class="linha-campos">
        <label class="campo">Turma<select name="turma" id="npTurma">${turmas.map(t => `<option value="${t.id}">${esc(t.nome)}</option>`).join('')}</select></label>
        <label class="campo">Título do projeto<input name="titulo" required></label>
        <label class="campo">Prazo final (opcional)<input name="prazo" type="date"></label>
      </div>
      <label class="campo">Descrição<textarea name="descricao" rows="2"></textarea></label>
      <div><span class="rotulo">Integrantes do grupo (o primeiro marcado será o líder)</span><div class="chips" id="npAlunos">${chipsAlunos(turmas[0].id)}</div></div>
      <div><button>${icone('flag', 16)} Criar projeto</button></div></form>`
      : `<div class="vazio">${icone('users', 34)}<p>Crie uma turma na aba "Minhas turmas" antes de cadastrar projetos.</p></div>`}</details>`;
}

function desenharLista() {
  const ab = abertos();
  el('listaProjetos').innerHTML = `<div class="card reveal">
    <div class="card-topo"><h2>${icone('folder', 20)} Projetos dos meus alunos</h2>
      <select id="filtro" aria-label="Filtrar por status">${[['todos', 'Todos'], ['em_andamento', 'Em andamento'], ['concluido', 'Concluídos'], ['cancelado', 'Cancelados']]
        .map(([v, n]) => `<option value="${v}" ${v === filtro ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    ${projetos.length ? projetos.map(cartao).join('') : `<div class="vazio">${icone('folder', 34)}<p>Nenhum projeto encontrado. Use "Novo projeto" para cadastrar o primeiro.</p></div>`}
    ${fim ? '' : `<div class="mais"><button class="sec" id="mais-projetos">Carregar mais projetos</button></div>`}</div>`;
  reabrir(ab); hidratarIcones(); revelar();
}

function cartao(p) {
  const g = grupos[p.grupo_id], etapas = etapasOrdenadas(p.etapas_projeto), membros = g?.grupo_membros || [];
  const aguardando = etapas.some(e => e.status === 'em_validacao');
  return `<article class="projeto ${aguardando ? 'atencao' : ''}" id="proj-${p.id}">
    <div class="projeto-topo"><div><h3>${esc(p.titulo)}</h3><p class="mudo">${esc(turmaDoGrupo(g)?.nome)} · criado em ${fmt(p.criado_em)}</p></div>
      <div class="acoes-topo">${aguardando ? `<span class="tag alerta pulsa">Aguardando validação</span>` : ''}${tag(p.status)}</div></div>
    <div class="grupo-lista">${membros.map(m => avatar(nomes[m.aluno_id])).join('')}<span class="mudo">${membros.map(m => esc(nomes[m.aluno_id])).join(', ') || '—'}</span></div>
    ${trilha(etapas)}<div class="progresso">${progresso(etapas)}</div>
    <details id="det-et-${p.id}"><summary>Etapas e entregas</summary>${etapas.map(e => blocoEtapa(p, e)).join('')}</details>
    <details id="det-pt-${p.id}"><summary>Pontuação dos integrantes</summary>${membros.map(m => blocoAluno(p, m.aluno_id)).join('')}</details>
    <div class="acoes">${p.status === 'cancelado'
      ? `<button class="sec sm" data-proj-status="em_andamento" data-id="${p.id}">Reativar projeto</button>`
      : p.status !== 'concluido' ? `<button class="sec sm perigo" data-proj-status="cancelado" data-id="${p.id}">Cancelar projeto</button>` : ''}</div>
  </article>`;
}

function blocoEtapa(p, e) {
  const lista = entregas[e.id] || [];
  return `<div class="etapa-bloco"><div class="card-topo"><h4>${NOME_ETAPA[e.tipo_etapa]}</h4>${tag(e.status)}</div>
    ${lista.length ? lista.map(linhaEntrega).join('') : '<p class="mudo">Nenhuma entrega nesta etapa.</p>'}
    ${e.status === 'em_validacao' ? `<form class="validar fValidar" data-projeto="${p.id}" data-etapa="${e.id}">
      <input name="nota" type="number" min="0" max="10" step="0.1" placeholder="Nota (0 a 10)" aria-label="Nota">
      <input name="parecer" placeholder="Parecer para o grupo" aria-label="Parecer">
      <button class="sm" name="d" value="validada">Validar etapa</button>
      <button class="ruim sm" name="d" value="ajustes_solicitados">Pedir ajustes</button></form>` : ''}</div>`;
}
const linhaEntrega = x => `<div class="entrega"><div class="entrega-ic">${icone(x.tipo_entrega === 'link' ? 'link' : 'file', 18)}</div><div class="entrega-info"><b>${esc(x.titulo)}</b>
    <span class="mudo">v${x.versao} · ${esc(nomes[x.enviado_por])} · ${fmt(x.enviado_em)}</span>${x.descricao ? `<p class="mudo">${esc(x.descricao)}</p>` : ''}</div>
  <div class="acoes">${tag(x.status)}
    ${x.tipo_entrega === 'link' && x.url ? `<a class="btn sec sm" href="${esc(urlSegura(x.url))}" target="_blank" rel="noopener noreferrer">Abrir link</a>` : ''}
    ${x.arquivos_entrega.map(a => `<button class="sec sm" data-arquivo="${esc(a.storage_path)}">${esc(a.nome_arquivo)}</button>`).join('')}</div></div>`;

const chipLanc = x => `<span class="lanc ${x.anulado_em ? 'anulado' : ''} ${x.pontos < 0 ? 'neg' : 'pos'}" title="${esc(x.justificativa)}${x.anulado_em ? ' — anulado: ' + esc(x.anulado_motivo) : ''}"><b class="mono">${x.pontos > 0 ? '+' : ''}${x.pontos}</b> ${TIPO_PONTO[x.tipo]}${x.anulado_em ? '' : `<button type="button" class="x" data-anular="${x.id}" aria-label="Anular lançamento">${icone('x', 12)}</button>`}</span>`;

function blocoAluno(p, alunoId) {
  const todos = pontos[p.id] || [], lista = todos.filter(x => x.aluno_id === alunoId), ativos = lista.filter(x => !x.anulado_em);
  const total = ativos.reduce((s, x) => s + x.pontos, 0), tem = t => ativos.some(x => x.tipo === t);
  const destaques = todos.filter(x => x.tipo === 'destaque' && !x.anulado_em).length;
  const opcao = (v, rot, off, nota) => `<option value="${v}" ${off ? 'disabled' : ''}>${rot}${off ? ` — ${nota}` : ''}</option>`;
  return `<div class="aluno-pts"><div class="aluno-cab">${avatar(nomes[alunoId])}<b>${esc(nomes[alunoId])}</b><span class="total mono ${total < 0 ? 'neg' : 'pos'}">${total > 0 ? '+' : ''}${total} pts</span></div>
    <div class="lancs">${lista.map(chipLanc).join('') || '<span class="mudo">Nenhum lançamento ainda.</span>'}</div>
    <form class="ponto fPonto" data-projeto="${p.id}" data-aluno="${alunoId}">
      <select name="tipo" aria-label="Tipo de pontuação">
        ${opcao('participacao', 'Participação (+1 a +2)', tem('participacao'), 'já lançada')}
        ${opcao('destaque', `Destaque (+${BONUS_DESTAQUE}) · ${destaques}/${MAX_DESTAQUES}`, tem('destaque') || destaques >= MAX_DESTAQUES, tem('destaque') ? 'já lançado' : 'limite')}
        ${opcao('penalizacao', 'Penalização (−1 a −5)', false, '')}</select>
      <input name="valor" type="number" min="1" max="5" value="1" aria-label="Pontos">
      <input name="justificativa" placeholder="Justificativa (obrigatória)" required>
      <button class="sm">Lançar</button></form></div>`;
}

async function carregarOutras(mais = false) {
  const { data, error } = await sb.rpc('app_outras_turmas', { p_limite: 20, p_offset: mais ? outras.length : 0 });
  if (error) return falha(error);
  outras = mais ? outras.concat(data || []) : (data || []);
  outrasFim = (data || []).length < 20; outrasCarregadas = true;
  desenharOutras();
}
function desenharOutras() {
  el('aba-outras').innerHTML = `<div class="card reveal"><h2>${icone('users', 20)} Projetos de outras turmas</h2>
    <p class="mudo nota">Visão só de leitura: título, turma, professor e andamento. Os detalhes são visíveis apenas ao professor responsável.</p>
    ${outras.length ? `<div class="tabela"><table>
      <tr><th>Projeto</th><th>Turma</th><th>Professor</th><th>Andamento</th><th>Criado em</th><th>Status</th></tr>
      ${outras.map(p => `<tr><td><b>${esc(p.titulo)}</b></td><td>${esc(p.turma)}</td><td>${esc(p.professor)}</td>
        <td><div class="mini-barra larga"><i style="width:${p.etapas_total ? p.etapas_validadas / p.etapas_total * 100 : 0}%"></i></div><span class="mini-n">${p.etapas_validadas}/${p.etapas_total}</span></td><td>${fmt(p.criado_em)}</td><td>${tag(p.status)}</td></tr>`).join('')}
    </table></div>` : `<div class="vazio">${icone('users', 34)}<p>Nenhum projeto de outras turmas por enquanto.</p></div>`}
    ${outrasFim ? '' : `<div class="mais"><button class="sec" id="mais-outras">Carregar mais</button></div>`}</div>`;
  hidratarIcones(); revelar();
}

function desenharTurmas() {
  const ab = abertos(), ano = new Date().getFullYear();
  el('aba-turmas').innerHTML = `<div class="card reveal"><h2>${icone('plus', 20)} Adicionar turma</h2>
    <form id="fTurma" class="grade-form">
      <div class="linha-campos">
        <label class="campo">Curso<input name="curso" list="listaCursos" required placeholder="Digite ou escolha"></label>
        <label class="campo">Nome da turma<input name="nome" required></label>
      </div>
      <div class="linha-campos">
        <label class="campo">Ano<input name="ano" type="number" min="2000" max="2100" value="${ano}" required></label>
        <label class="campo">Período<select name="periodo"><option value="matutino">Matutino</option><option value="vespertino">Vespertino</option><option value="noturno">Noturno</option></select></label>
      </div>
      <datalist id="listaCursos">${cursos.map(c => `<option value="${esc(c.nome)}">`).join('')}</datalist>
      <label class="campo">E-mails dos alunos<textarea name="emails" rows="3" placeholder="Um por linha ou separados por vírgula. Os alunos precisam ter criado conta."></textarea></label>
      <div><button>Criar turma</button></div></form></div>
    ${turmas.map(t => `<div class="card reveal"><div class="card-topo"><h2>${esc(t.nome)}</h2>
        <span class="mudo">${esc(t.cursos?.nome)} · ${t.ano} · ${t.periodo} · ${alunosDaTurma(t).length} aluno(s)</span></div>
      <div class="chips">${t.turma_membros.filter(m => m.papel === 'aluno').map(m => `<span class="chip claro">${avatar(nomes[m.usuario_id], 'mini')}${esc(nomes[m.usuario_id])}<button class="x" data-remover="${m.id}" aria-label="Remover ${esc(nomes[m.usuario_id])} da turma">${icone('x', 12)}</button></span>`).join('') || '<span class="mudo">Nenhum aluno ainda.</span>'}</div>
      <form class="linha fAluno" data-turma="${t.id}"><input name="email" type="email" placeholder="E-mail do aluno" required aria-label="E-mail do aluno">
        <button class="sec sm">Adicionar aluno</button><button type="button" class="sec sm" data-renomear="${t.id}">${icone('edit', 14)} Renomear</button></form></div>`).join('')}`;
  reabrir(ab); hidratarIcones();
}

async function reler() { await carregarTurmas(); await contagens(); desenharStats(); desenharNovo(); desenharTurmas(); hidratarIcones(); revelar(); }

async function criarTurma(f) {
  const nomeCurso = f.elements.curso.value.trim();
  let curso = cursos.find(c => c.nome.toLowerCase() === nomeCurso.toLowerCase());
  if (!curso) {
    const r = await sb.from('cursos').insert({ nome: nomeCurso, ativo: true }).select().single();
    if (r.error) return falha(r.error);
    curso = r.data; cursos.push(curso);
  }
  const { data: turma, error } = await sb.from('turmas').insert({ curso_id: curso.id, nome: f.elements.nome.value.trim(), ano: +f.elements.ano.value, periodo: f.elements.periodo.value }).select().single();
  if (error) return falha(error);
  const vinculo = await sb.from('turma_membros').insert({ turma_id: turma.id, usuario_id: eu.id, papel: 'professor' });
  if (vinculo.error) return falha(vinculo.error);
  const emails = [...new Set(f.elements.emails.value.toLowerCase().split(/[\s,;]+/).filter(Boolean))];
  let semConta = [];
  if (emails.length) {
    const { data: alunos, error: e2 } = await sb.rpc('app_buscar_alunos', { p_emails: emails });
    if (e2) return falha(e2);
    if (alunos.length) { const r = await sb.from('turma_membros').insert(alunos.map(a => ({ turma_id: turma.id, usuario_id: a.id, papel: 'aluno' }))); if (r.error) falha(r.error); }
    const achados = new Set(alunos.map(a => a.email.toLowerCase()));
    semConta = emails.filter(e => !achados.has(e));
  }
  aviso(semConta.length ? `Turma criada. Sem conta de aluno: ${semConta.join(', ')}` : 'Turma criada com sucesso.', semConta.length > 0);
  await reler(); abrir('turmas');
}
async function adicionarAluno(f) {
  const { data: [aluno] = [], error: e1 } = await sb.rpc('app_buscar_alunos', { p_emails: [f.elements.email.value.trim().toLowerCase()] });
  if (e1) return falha(e1);
  if (!aluno) return aviso('Aluno não encontrado. Ele precisa criar a conta de aluno primeiro.', true);
  const { error } = await sb.from('turma_membros').insert({ turma_id: f.dataset.turma, usuario_id: aluno.id, papel: 'aluno' });
  if (error) return aviso(error.code === '23505' ? 'Este aluno já está na turma.' : traduzirErro(error), true);
  aviso('Aluno adicionado.'); await reler(); abrir('turmas');
}
async function removerAluno(id) {
  if (!confirm('Remover este aluno da turma?')) return;
  const { data, error } = await sb.from('turma_membros').delete().eq('id', id).select();
  if (error) return falha(error);
  if (!data?.length) return aviso('Não foi possível remover este aluno.', true);
  aviso('Aluno removido da turma.'); await reler(); abrir('turmas');
}
async function renomearTurma(id) {
  const atual = turmas.find(t => t.id === id)?.nome, nome = prompt('Novo nome da turma:', atual);
  if (!nome || !nome.trim() || nome.trim() === atual) return;
  const { data, error } = await sb.from('turmas').update({ nome: nome.trim() }).eq('id', id).select();
  if (error) return falha(error);
  if (!data?.length) return aviso('Não foi possível renomear a turma.', true);
  aviso('Turma renomeada.'); await reler(); desenharNovo(); abrir('turmas'); await carregarPagina(true); desenharLista();
}

async function criarProjeto(f) {
  const turmaId = f.elements.turma.value, titulo = f.elements.titulo.value.trim();
  const alunos = [...el('npAlunos').querySelectorAll('input:checked')].map(c => c.value);
  if (!alunos.length) return aviso('Marque ao menos um aluno para o grupo.', true);
  const descricao = f.elements.descricao.value.trim() || null;
  const g = await sb.from('grupos').insert({ turma_id: turmaId, nome: titulo, descricao, criado_por: eu.id }).select().single();
  if (g.error) return falha(g.error);
  const m = await sb.from('grupo_membros').insert(alunos.map((id, i) => ({ grupo_id: g.data.id, turma_id: turmaId, aluno_id: id, papel: i === 0 ? 'lider' : 'integrante', entrou_em: new Date().toISOString() })));
  const p = m.error ? m : await sb.from('projetos').insert({ grupo_id: g.data.id, professor_id: eu.id, titulo, descricao, status: 'em_andamento', prazo_final: f.elements.prazo.value || null }).select().single();
  if (p.error) { await sb.from('grupos').delete().eq('id', g.data.id); return falha(p.error); }
  const { data: etapas } = await sb.from('etapas_projeto').select('id,tipo_etapa,ordem,status').eq('projeto_id', p.data.id);
  const lista = etapasOrdenadas(etapas);
  if (lista.length && !lista.some(e => e.status === 'em_andamento')) await sb.from('etapas_projeto').update({ status: 'em_andamento' }).eq('id', lista[0].id);
  aviso('Projeto criado. O grupo já pode enviar a primeira etapa.');
  await contagens(); await carregarPagina(true); desenharStats(); desenharNovo(); desenharLista();
}

async function decidirEtapa(f, decisao) {
  const projetoId = f.dataset.projeto, etapaId = f.dataset.etapa, nota = f.elements.nota.value, parecer = f.elements.parecer.value.trim();
  if (decisao === 'validada' && nota === '') return aviso('Informe a nota para validar a etapa.', true);
  if (decisao === 'ajustes_solicitados' && !parecer) return aviso('Explique no parecer o que precisa ser ajustado.', true);
  if (nota !== '') {
    const a = await sb.from('avaliacoes').insert({ projeto_id: projetoId, etapa_id: etapaId, professor_id: eu.id, nota: +nota, parecer: parecer || null, avaliado_em: new Date().toISOString() });
    if (a.error) return falha(a.error);
  }
  const campos = decisao === 'validada' ? { status: 'validada', validado_por: eu.id, validado_em: new Date().toISOString() } : { status: 'ajustes_solicitados', validado_por: null, validado_em: null };
  const u = await sb.from('etapas_projeto').update(campos).eq('id', etapaId).select();
  if (u.error) return falha(u.error);
  if (!u.data?.length) return aviso('Não foi possível atualizar a etapa.', true);
  await sb.from('entregas').update({ status: decisao === 'validada' ? 'aprovada' : 'ajustes_solicitados' }).eq('etapa_id', etapaId).eq('status', 'em_avaliacao');
  if (decisao === 'validada') {
    const etapas = etapasOrdenadas(projetos.find(x => x.id === projetoId).etapas_projeto);
    const restantes = etapas.filter(e => e.id !== etapaId && e.status !== 'validada');
    if (!restantes.length) await sb.from('projetos').update({ status: 'concluido' }).eq('id', projetoId);
    else { const proxima = etapas[etapas.findIndex(e => e.id === etapaId) + 1]; if (proxima?.status === 'bloqueada') await sb.from('etapas_projeto').update({ status: 'em_andamento' }).eq('id', proxima.id); }
  }
  aviso(decisao === 'validada' ? 'Etapa validada.' : 'Ajustes solicitados ao grupo.');
  if (decisao === 'validada' && !projetos.find(x => x.id === projetoId).etapas_projeto.some(e => e.id !== etapaId && e.status !== 'validada')) confete();
  await atualizarProjeto(projetoId);
}

async function lancarPonto(f) {
  const tipo = f.elements.tipo.value, valor = Math.abs(+f.elements.valor.value), projeto = f.dataset.projeto, justificativa = f.elements.justificativa.value.trim();
  let total;
  if (tipo === 'participacao') { if (valor < 1 || valor > 2) return aviso('Participação vale de 1 a 2 pontos.', true); total = valor; }
  else if (tipo === 'penalizacao') { if (valor < 1 || valor > 5) return aviso('Penalização vale de 1 a 5 pontos.', true); total = -valor; }
  else total = BONUS_DESTAQUE;
  if (!justificativa) return aviso('A justificativa é obrigatória.', true);
  const { error } = await sb.from('pontuacoes').insert({ projeto_id: projeto, aluno_id: f.dataset.aluno, professor_id: eu.id, tipo, pontos: total, justificativa });
  if (error) return falha(error);
  aviso('Pontuação registrada.'); await atualizarProjeto(projeto);
}
async function anularPonto(id) {
  const motivo = prompt('Motivo da anulação (obrigatório):');
  if (!motivo || motivo.trim().length < 3) return;
  const { error } = await sb.rpc('app_anular_pontuacao', { p_id: id, p_motivo: motivo.trim() });
  if (error) return falha(error);
  const projeto = projetos.find(p => (pontos[p.id] || []).some(x => x.id === id));
  aviso('Lançamento anulado.'); if (projeto) await atualizarProjeto(projeto.id);
}
async function mudarStatusProjeto(id, status) {
  if (status === 'cancelado' && !confirm('Cancelar este projeto? Ele sai da lista de andamento, mas os dados são mantidos.')) return;
  const { data, error } = await sb.from('projetos').update({ status }).eq('id', id).select();
  if (error) return falha(error);
  if (!data?.length) return aviso('Não foi possível alterar o projeto.', true);
  aviso(status === 'cancelado' ? 'Projeto cancelado.' : 'Projeto reativado.'); await atualizarProjeto(id);
}

document.addEventListener('click', async e => {
  const t = e.target.closest.bind(e.target);
  if (t('[data-aba]')) return abrir(t('[data-aba]').dataset.aba);
  if (t('[data-arquivo]')) return abrirArquivo(t('[data-arquivo]').dataset.arquivo);
  if (t('#mais-projetos')) { t('#mais-projetos').disabled = true; try { await carregarPagina(); } catch (er) { falha(er); } return desenharLista(); }
  if (t('#mais-outras')) { t('#mais-outras').disabled = true; return carregarOutras(true); }
  if (t('[data-anular]')) return anularPonto(t('[data-anular]').dataset.anular);
  if (t('[data-proj-status]')) return mudarStatusProjeto(t('[data-proj-status]').dataset.id, t('[data-proj-status]').dataset.projStatus);
  if (t('[data-remover]')) return removerAluno(t('[data-remover]').dataset.remover);
  if (t('[data-renomear]')) return renomearTurma(t('[data-renomear]').dataset.renomear);
});
document.addEventListener('change', async e => {
  if (e.target.id === 'filtro') { filtro = e.target.value; try { await carregarPagina(true); } catch (er) { falha(er); } desenharLista(); }
  if (e.target.id === 'npTurma') el('npAlunos').innerHTML = chipsAlunos(e.target.value);
  if (e.target.name === 'tipo' && e.target.form?.classList.contains('fPonto')) {
    const v = e.target.form.elements.valor, t = e.target.value;
    v.disabled = t === 'destaque'; v.max = t === 'participacao' ? 2 : 5; v.value = t === 'destaque' ? BONUS_DESTAQUE : 1;
  }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, botao = e.submitter;
  if (botao) botao.disabled = true;
  try {
    if (f.id === 'fTurma') await criarTurma(f);
    else if (f.id === 'fProjeto') await criarProjeto(f);
    else if (f.classList.contains('fAluno')) await adicionarAluno(f);
    else if (f.classList.contains('fPonto')) await lancarPonto(f);
    else if (f.classList.contains('fValidar')) await decidirEtapa(f, botao?.value);
  } catch (er) { falha(er); } finally { if (botao) botao.disabled = false; }
});
