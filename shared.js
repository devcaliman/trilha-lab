const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const el = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = d => (d ? new Date(d).toLocaleDateString('pt-BR') : '—');
const fmtHora = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const urlSegura = u => (/^https?:\/\//i.test(u || '') ? u : '#');
const reduzMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;
const painel = tipo => (tipo === 'gestor' ? 'gestor.html' : tipo === 'professor' ? 'professor.html' : 'aluno.html');

const ORDEM = ['diagnostico', 'planejamento', 'desenvolvimento', 'apresentacao_final'];
const NOME_ETAPA = { diagnostico: 'Diagnóstico', planejamento: 'Planejamento', desenvolvimento: 'Desenvolvimento', apresentacao_final: 'Apresentação final' };
const ordemEtapa = e => e.ordem ?? ORDEM.indexOf(e.tipo_etapa);
const etapasOrdenadas = lista => [...(lista || [])].sort((a, b) => ordemEtapa(a) - ordemEtapa(b));
const ROTULO = {
  rascunho: 'Rascunho', em_andamento: 'Em andamento', em_revisao: 'Em revisão', concluido: 'Concluído', cancelado: 'Cancelado',
  bloqueada: 'Bloqueada', em_validacao: 'Em validação', ajustes_solicitados: 'Ajustes solicitados', validada: 'Validada',
  enviada: 'Enviada', em_avaliacao: 'Em avaliação', aprovada: 'Aprovada'
};
const TOM = { validada: 'ok', aprovada: 'ok', concluido: 'ok', em_validacao: 'alerta', em_avaliacao: 'alerta', em_revisao: 'alerta', ajustes_solicitados: 'alerta', em_andamento: 'info', enviada: 'info', cancelado: 'neutro' };
const TIPO_PONTO = { participacao: 'Participação', destaque: 'Destaque', penalizacao: 'Penalização' };
const tag = s => `<span class="tag ${TOM[s] || ''}">${ROTULO[s] || esc(s)}</span>`;

const ICONES = {
  check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
  bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>', clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>', edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M14.12 14.12a3 3 0 1 1-4.24-4.24M1 1l22 22"/>',
  trash: '<path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>', copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>', flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>'
};
const icone = (n, t = 18) => `<svg class="ic" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[n] || ''}</svg>`;
const hidratarIcones = (raiz = document) => raiz.querySelectorAll('[data-icone]').forEach(n => { n.innerHTML = icone(n.dataset.icone, +n.dataset.tam || 18); });

const iniciais = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
const matiz = n => [...String(n || '')].reduce((s, c) => s + c.charCodeAt(0), 0) % 5;
const avatar = (nome, extra = '') => `<span class="avatar av${matiz(nome)} ${extra}" title="${esc(nome)}">${esc(iniciais(nome))}</span>`;
const saudacaoHora = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
const esqueleto = (n = 3) => Array.from({ length: n }, () => '<div class="esq"></div>').join('');

const ESTADO_ETAPA = { validada: 'feito', em_andamento: 'atual', ajustes_solicitados: 'atual', em_validacao: 'validacao', bloqueada: 'bloq' };
const trilha = etapas => `<ol class="trilha">${etapasOrdenadas(etapas).map((e, i) => {
  const est = ESTADO_ETAPA[e.status] || 'bloq';
  const ic = est === 'feito' ? icone('check', 16) : est === 'bloq' ? icone('lock', 14) : est === 'validacao' ? icone('clock', 16) : `<span>${i + 1}</span>`;
  return `<li class="no ${est}"><span class="bolinha">${ic}</span><span class="rot">${NOME_ETAPA[e.tipo_etapa] || esc(e.titulo)}</span><span class="sub">${ROTULO[e.status]}</span></li>`;
}).join('')}</ol>`;
const progresso = etapas => { const ok = etapas.filter(e => e.status === 'validada').length; return `<span class="mudo">${ok} de ${etapas.length} etapas validadas</span>`; };

function traduzirErro(e) {
  const m = String(e?.message || e || '');
  if (e?.code === '42501' || /row-level security|permission denied/i.test(m)) return 'Sem permissão para esta ação. Confira se o atualizacao.sql foi executado no Supabase.';
  if (/failed to fetch|networkerror|load failed/i.test(m)) return 'Sem conexão com o servidor. Verifique sua internet.';
  if (e?.code === '23505') return 'Este registro já existe.';
  if (e?.code === '23503') return 'Este registro está em uso (por exemplo, em um grupo ou projeto) e não pode ser removido.';
  if (/exceeded the maximum allowed size/i.test(m)) return 'O arquivo é grande demais (máximo de 25 MB).';
  if (/mime type/i.test(m)) return 'Tipo de arquivo não permitido.';
  return m || 'Ocorreu um erro inesperado.';
}
function aviso(texto, erro = false) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast' + (erro ? ' erro' : '');
  t.setAttribute('role', erro ? 'alert' : 'status');
  t.innerHTML = `${icone(erro ? 'x' : 'check', 18)}<span>${esc(texto)}</span><i class="toast-barra"></i>`;
  document.body.appendChild(t);
  setTimeout(() => { t.classList.add('saindo'); setTimeout(() => t.remove(), 300); }, 4200);
}
const falha = e => aviso(traduzirErro(e), true);

const MAX_ARQ = 25 * 1024 * 1024, EXT_OK = /\.(pdf|png|jpe?g|webp|gif|zip|txt|csv|docx?|pptx?|xlsx?|mp4)$/i;
const validarArquivo = f => (!f ? 'Selecione o arquivo.' : f.size > MAX_ARQ ? 'O arquivo passa de 25 MB.' : !EXT_OK.test(f.name) ? 'Tipo de arquivo não permitido. Use PDF, imagem, Office, ZIP, TXT, CSV ou MP4.' : null);

/* ---------- tema ---------- */
const temaAtual = () => document.documentElement.dataset.tema || 'claro';
function aplicarTema(t) {
  document.documentElement.dataset.tema = t; localStorage.setItem('tema', t);
  const b = el('btn-tema'); if (b) b.innerHTML = icone(t === 'escuro' ? 'sun' : 'moon', 20);
}

/* ---------- animações ---------- */
function contar(raiz = document) {
  raiz.querySelectorAll('[data-contar]').forEach(n => {
    const alvo = +n.dataset.contar; delete n.dataset.contar;
    if (reduzMovimento || !alvo) { n.textContent = alvo; return; }
    const t0 = performance.now(), dur = 900;
    const passo = t => { const p = Math.min(1, (t - t0) / dur); n.textContent = Math.round(alvo * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  });
}
let observador;
function revelar(raiz = document) {
  const itens = [...raiz.querySelectorAll('.reveal:not(.visivel)')];
  if (reduzMovimento || !('IntersectionObserver' in window)) { itens.forEach(i => i.classList.add('visivel')); return; }
  observador ||= new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visivel'); observador.unobserve(e.target); } }), { threshold: 0.06 });
  itens.forEach((i, k) => { i.style.setProperty('--atraso', Math.min(k, 6) * 70 + 'ms'); observador.observe(i); });
  setTimeout(() => itens.forEach(i => i.classList.add('visivel')), 2500);
}
function confete(ms = 2600) {
  if (reduzMovimento) return;
  const c = document.createElement('canvas'); c.className = 'confete'; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
  const ctx = c.getContext('2d'), cores = ['#f7941d', '#fbb040', '#004a8d', '#4da3ff', '#ffffff'];
  const ps = Array.from({ length: 140 }, () => ({ x: Math.random() * c.width, y: -20 - Math.random() * c.height * 0.4, vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 4, s: 5 + Math.random() * 7, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3, cor: cores[Math.floor(Math.random() * cores.length)] }));
  const t0 = performance.now();
  (function quadro(t) {
    ctx.clearRect(0, 0, c.width, c.height);
    ps.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.cor; ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.6); ctx.restore(); });
    if (t - t0 < ms) requestAnimationFrame(quadro); else c.remove();
  })(t0);
}
function celebrar({ titulo, texto, icon = 'trophy' }) {
  const d = document.createElement('dialog'); d.className = 'celebra';
  d.innerHTML = `<div class="celebra-emb">${icone(icon, 46)}</div><h2>${esc(titulo)}</h2><p>${esc(texto)}</p><button autofocus>Continuar</button>`;
  document.body.appendChild(d);
  d.querySelector('button').onclick = () => { d.close(); d.remove(); };
  d.addEventListener('cancel', () => d.remove());
  d.showModal ? d.showModal() : d.setAttribute('open', '');
  confete();
}

/* ---------- sessão, cabeçalho e notificações ---------- */
async function perfilAtual() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return null;
  const { data } = await sb.from('perfis').select('*').eq('id', session.user.id).maybeSingle();
  return data;
}
const ROTULO_PAPEL = { aluno: 'Aluno', professor: 'Professor', gestor: 'Gestor' };
const ICONE_NOTIF = { etapa_enviada: 'send', validada: 'check', ajustes_solicitados: 'edit', pontuacao: 'bolt' };

async function exigir(papel) {
  const perfil = await perfilAtual();
  if (!perfil) { await sb.auth.signOut(); location.replace('login.html'); return null; }
  if (perfil.tipo_usuario !== papel) { location.replace(painel(perfil.tipo_usuario)); return null; }
  el('usuario').innerHTML = `
    <button class="icone-btn" id="btn-tema" aria-label="Alternar entre tema claro e escuro"></button>
    <div class="notif"><button class="icone-btn" id="btn-notif" aria-label="Notificações" aria-expanded="false">${icone('bell', 20)}<span class="notif-n" id="notif-n" hidden>0</span></button><div class="notif-painel" id="notif-painel" hidden></div></div>
    <span class="usuario-id">${avatar(perfil.nome)}<span class="nome">${esc(perfil.nome)}<small>${ROTULO_PAPEL[perfil.tipo_usuario]}</small></span></span>
    <button class="sec sm" id="sair">Sair</button>`;
  aplicarTema(temaAtual());
  el('btn-tema').onclick = () => aplicarTema(temaAtual() === 'escuro' ? 'claro' : 'escuro');
  el('sair').onclick = async () => { await sb.auth.signOut(); location.replace('login.html'); };
  iniciarNotificacoes();
  const ajustar = () => document.documentElement.style.setProperty('--alt-topo', (document.querySelector('.topo')?.offsetHeight || 70) + 'px');
  ajustar(); addEventListener('resize', ajustar);
  hidratarIcones();
  return perfil;
}

function iniciarNotificacoes() {
  const btn = el('btn-notif'), caixa = el('notif-painel'), selo = el('notif-n');
  const carregar = async () => {
    const { data } = await sb.from('notificacoes').select('id,tipo,titulo,mensagem,lida,criada_em').order('criada_em', { ascending: false }).limit(15);
    const lista = data || [], novas = lista.filter(n => !n.lida).length;
    selo.hidden = !novas; selo.textContent = novas > 9 ? '9+' : novas; btn.classList.toggle('tem-novas', novas > 0);
    caixa.innerHTML = `<div class="notif-topo"><b>Notificações</b><button class="link" id="notif-todas" ${novas ? '' : 'disabled'}>Marcar todas como lidas</button></div>`
      + (lista.length ? lista.map(n => `<button class="notif-item ${n.lida ? '' : 'nova'}" data-notif="${n.id}"><span class="notif-ic">${icone(ICONE_NOTIF[n.tipo] || 'bell', 16)}</span><span class="notif-txt"><b>${esc(n.titulo)}</b><small>${esc(n.mensagem)}</small><em>${fmtHora(n.criada_em)}</em></span></button>`).join('') : '<p class="vazio-mini">Nenhuma notificação por enquanto.</p>');
  };
  const abrir = abrir => { caixa.hidden = !abrir; btn.setAttribute('aria-expanded', abrir); };
  btn.onclick = e => { e.stopPropagation(); abrir(caixa.hidden); };
  caixa.onclick = async e => {
    e.stopPropagation();
    const item = e.target.closest('[data-notif]'), todas = e.target.closest('#notif-todas');
    if (item) { await sb.from('notificacoes').update({ lida: true }).eq('id', item.dataset.notif); await carregar(); }
    if (todas) { await sb.from('notificacoes').update({ lida: true }).eq('lida', false); await carregar(); }
  };
  document.addEventListener('click', () => abrir(false));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') abrir(false); });
  carregar(); setInterval(carregar, 45000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) carregar(); });
}

async function nomesPerfis(ids) {
  const lista = [...new Set(ids.filter(Boolean))];
  if (!lista.length) return {};
  const { data } = await sb.from('perfis').select('id,nome').in('id', lista);
  return Object.fromEntries((data || []).map(p => [p.id, p.nome]));
}
async function abrirArquivo(caminho) {
  const aba = window.open('', '_blank');
  const { data, error } = await sb.storage.from('entregas').createSignedUrl(caminho, 3600);
  if (error) { aba?.close(); return aviso('Não foi possível abrir o arquivo.', true); }
  if (aba) { aba.opener = null; aba.location = data.signedUrl; }
}
const abertos = () => [...document.querySelectorAll('details[open][id]')].map(d => d.id);
const reabrir = ids => ids.forEach(id => { const d = el(id); if (d) d.open = true; });
hidratarIcones();
