// Página /entrar: login, criar conta e recuperar a senha do cliente.
import { sb, configurado, sessaoAtual, destino, destinoDepoisDeEntrar } from './sessao.js?v=20261221f';

const $ = (s) => document.querySelector(s);
const MODOS = ['entrar', 'criar', 'confira', 'esqueci', 'nova'];

function ir(modo) {
  MODOS.forEach((m) => $(`#modo-${m}`).classList.toggle('escondido', m !== modo));
  const alvo = $(`#modo-${modo}`);
  (alvo.querySelector('input') || alvo).focus();
}
document.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => ir(b.dataset.ir)));

// Mensagens do Supabase em português.
function traduz(erro) {
  const m = String(erro?.message || erro || '');
  if (/invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/email not confirmed/i.test(m)) return 'Falta confirmar seu e-mail: abra o link que mandamos quando você criou a conta.';
  if (/already registered|already been registered/i.test(m)) return 'Esse e-mail já tem conta. Entre com sua senha.';
  if (/password.*(at least|characters|weak)/i.test(m)) return 'Escolha uma senha mais forte, com pelo menos 8 caracteres.';
  if (/rate limit|too many|seconds/i.test(m)) return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
  if (/invalid.*email|email.*invalid/i.test(m)) return 'Esse e-mail não parece válido.';
  if (/signups? not allowed|disabled/i.test(m)) return 'O cadastro está fechado no momento. Fale com a LuLu Pets pelo WhatsApp.';
  return 'Não deu certo agora. Tente de novo em instantes.';
}

const emailValido = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);

async function ocupado(form, fn) {
  const botao = form.querySelector('[type="submit"]');
  const texto = botao.textContent;
  botao.disabled = true; botao.textContent = 'Aguarde...';
  try { await fn(); } finally { botao.disabled = false; botao.textContent = texto; }
}

if (!configurado) {
  $('#erro-config').textContent = 'O login ainda não foi ligado ao banco. Preencha supabaseUrl e supabaseChavePublica em site/js/config.js.';
  document.querySelectorAll('form button').forEach((b) => { b.disabled = true; });
} else {
  const params = new URLSearchParams(location.search);

  // Chegou pelo link "esqueci minha senha": mostra o campo de senha nova.
  sb.auth.onAuthStateChange((evento) => { if (evento === 'PASSWORD_RECOVERY') ir('nova'); });
  const sessao = await sessaoAtual();
  if (params.has('nova-senha') && sessao) ir('nova');
  else if (sessao) location.replace(await destinoDepoisDeEntrar());
  else if (params.get('modo') === 'criar') ir('criar');

  // ---------- Entrar ----------
  $('#form-entrar').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const erro = $('#e-erro'); erro.textContent = '';
    const email = $('#e-email').value.trim(), senha = $('#e-senha').value;
    if (!emailValido(email) || !senha) { erro.textContent = 'Preencha seu e-mail e sua senha.'; return; }
    ocupado(ev.target, async () => {
      const { error } = await sb.auth.signInWithPassword({ email, password: senha });
      if (error) { erro.textContent = traduz(error); return; }
      location.replace(await destinoDepoisDeEntrar());
    });
  });

  // ---------- Criar conta ----------
  $('#form-criar').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const erro = $('#c-erro'); erro.textContent = '';
    const email = $('#c-email').value.trim(), senha = $('#c-senha').value;
    if (!emailValido(email)) { erro.textContent = 'Informe um e-mail válido.'; return; }
    if (senha.length < 8) { erro.textContent = 'A senha precisa ter pelo menos 8 caracteres.'; return; }
    ocupado(ev.target, async () => {
      const volta = encodeURIComponent(destino());
      const { data, error } = await sb.auth.signUp({
        email, password: senha,
        options: { emailRedirectTo: `${location.origin}/conta/?volta=${volta}` },
      });
      if (error) { erro.textContent = traduz(error); return; }
      // Se a confirmação por e-mail estiver desligada, já entra direto.
      if (data.session) { location.replace(`/conta/?volta=${volta}`); return; }
      // O Supabase não conta se o e-mail já existe; esse é o sinal.
      if (data.user && data.user.identities?.length === 0) {
        erro.textContent = 'Esse e-mail já tem conta. Entre com sua senha ou use "Esqueci minha senha".';
        return;
      }
      $('#confira-email').textContent = email;
      ir('confira');
    });
  });

  // ---------- Esqueci a senha ----------
  $('#form-esqueci').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const erro = $('#r-erro'), ok = $('#r-ok'); erro.textContent = ''; ok.textContent = '';
    const email = $('#r-email').value.trim();
    if (!emailValido(email)) { erro.textContent = 'Informe um e-mail válido.'; return; }
    ocupado(ev.target, async () => {
      const { error } = await sb.auth.resetPasswordForEmail(email, {
        redirectTo: `${location.origin}/entrar/?nova-senha=1`,
      });
      if (error) { erro.textContent = traduz(error); return; }
      ok.textContent = 'Se esse e-mail tiver conta, o link chega em instantes. Olhe também o spam.';
    });
  });

  // ---------- Senha nova ----------
  $('#form-nova').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const erro = $('#n-erro'); erro.textContent = '';
    const senha = $('#n-senha').value;
    if (senha.length < 8) { erro.textContent = 'A senha precisa ter pelo menos 8 caracteres.'; return; }
    ocupado(ev.target, async () => {
      const { error } = await sb.auth.updateUser({ password: senha });
      if (error) { erro.textContent = traduz(error); return; }
      location.replace('/conta/');
    });
  });
}
