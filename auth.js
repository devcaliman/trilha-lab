const mensagem = (form, texto, ok = false) => { const m = form.querySelector('.msg'); m.textContent = texto; m.className = 'msg' + (ok ? ' ok' : ''); };
const ocupado = (form, on) => { const b = form.querySelector('button.cheio'); b.disabled = on; b.classList.toggle('carregando', on); };
const forcaDe = s => (s.length >= 8) + (/[a-z]/.test(s) && /[A-Z]/.test(s)) + /\d/.test(s) + /[^A-Za-z0-9]/.test(s);

if (!el('fNovaSenha')) perfilAtual().then(p => { if (p) location.replace(painel(p.tipo_usuario)); });

document.querySelectorAll('.olho').forEach(b => b.onclick = () => {
  const campo = b.parentElement.querySelector('input'), ver = campo.type === 'password';
  campo.type = ver ? 'text' : 'password'; b.dataset.icone = ver ? 'eyeoff' : 'eye';
  b.setAttribute('aria-label', ver ? 'Ocultar senha' : 'Mostrar senha'); hidratarIcones(b.parentElement);
});

if (el('fLogin')) {
  const login = el('fLogin'), esqueci = el('fEsqueci');
  login.onsubmit = async e => {
    e.preventDefault(); ocupado(login, true); mensagem(login, 'Entrando...');
    const { error } = await sb.auth.signInWithPassword({ email: el('email').value.trim(), password: el('senha').value });
    if (error) { ocupado(login, false); return mensagem(login, error.message.includes('Invalid login') ? 'E-mail ou senha incorretos.' : traduzirErro(error)); }
    const perfil = await perfilAtual();
    if (!perfil) { ocupado(login, false); return mensagem(login, 'Perfil não encontrado. Rode o atualizacao.sql no Supabase.'); }
    location.replace(painel(perfil.tipo_usuario));
  };
  el('esqueci').onclick = e => { e.preventDefault(); login.hidden = true; esqueci.hidden = false; el('email-esq').value = el('email').value; el('email-esq').focus(); };
  el('voltar').onclick = e => { e.preventDefault(); esqueci.hidden = true; login.hidden = false; };
  esqueci.onsubmit = async e => {
    e.preventDefault(); ocupado(esqueci, true);
    const { error } = await sb.auth.resetPasswordForEmail(el('email-esq').value.trim(), { redirectTo: new URL('redefinir-senha.html', location.href).href });
    ocupado(esqueci, false);
    mensagem(esqueci, error ? traduzirErro(error) : 'Se o e-mail estiver cadastrado, você receberá um link em instantes.', !error);
  };
}

if (el('fCadastro')) {
  const cad = el('fCadastro'), papel = () => document.querySelector('input[name=papel]:checked').value;
  document.querySelectorAll('input[name=papel]').forEach(r => r.onchange = () => {
    const prof = papel() === 'professor'; el('boxCodigo').hidden = !prof; el('codigo').required = prof;
  });
  const NIVEIS = ['Muito fraca', 'Fraca', 'Razoável', 'Boa', 'Forte'];
  el('senha').oninput = () => { const n = forcaDe(el('senha').value), f = el('forca'); f.className = 'forca f' + n; f.querySelector('span').textContent = el('senha').value ? NIVEIS[n] : 'Use letras, números e símbolos'; };
  cad.onsubmit = async e => {
    e.preventDefault();
    if (el('site').value) return mensagem(cad, 'Conta criada! Confirme seu e-mail e depois faça login.', true);
    ocupado(cad, true); mensagem(cad, 'Criando conta...');
    const { data, error } = await sb.auth.signUp({
      email: el('email').value.trim(), password: el('senha').value,
      options: { data: { nome: el('nome').value.trim(), papel: papel(), codigo: el('codigo').value.trim() } }
    });
    if (error) { ocupado(cad, false); return mensagem(cad, papel() === 'professor' && /database error/i.test(error.message) ? 'Código de professor inválido, expirado ou esgotado.' : traduzirErro(error)); }
    if (!data.session) { ocupado(cad, false); return mensagem(cad, 'Conta criada! Confirme seu e-mail e depois faça login.', true); }
    const perfil = await perfilAtual();
    if (!perfil) { ocupado(cad, false); return mensagem(cad, 'Conta criada, mas sem perfil. Rode o atualizacao.sql no Supabase.'); }
    if (perfil.tipo_usuario !== papel()) {
      await sb.auth.signOut(); ocupado(cad, false);
      return mensagem(cad, 'A conta foi criada como aluno: o banco está desatualizado. Rode o atualizacao.sql no Supabase e crie a conta de novo.');
    }
    location.replace(painel(perfil.tipo_usuario));
  };
}

if (el('fNovaSenha')) {
  const f = el('fNovaSenha');
  let pronto = false;
  const mostrar = () => { pronto = true; el('aguarde').hidden = true; f.hidden = false; };
  sb.auth.onAuthStateChange(evento => { if (evento === 'PASSWORD_RECOVERY') mostrar(); });
  setTimeout(() => { if (!pronto) { el('aguarde').querySelector('h1').textContent = 'Link inválido'; el('aguarde-msg').textContent = 'O link expirou ou já foi usado. Peça um novo na tela de login.'; } }, 4000);
  f.onsubmit = async e => {
    e.preventDefault();
    if (el('nova').value !== el('nova2').value) return mensagem(f, 'As senhas não são iguais.');
    ocupado(f, true);
    const { error } = await sb.auth.updateUser({ password: el('nova').value });
    if (error) { ocupado(f, false); return mensagem(f, traduzirErro(error)); }
    mensagem(f, 'Senha alterada! Redirecionando para o login...', true);
    await sb.auth.signOut(); setTimeout(() => location.replace('login.html'), 1600);
  };
}
