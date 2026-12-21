// Login do cliente (conta com e-mail e senha no Supabase).
// Usado pelas páginas /entrar, /conta e /agendar.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const L = window.LULU;
export const configurado = !L.supabaseUrl.includes('SEU-PROJETO');
export const sb = configurado ? createClient(L.supabaseUrl, L.supabaseChavePublica) : null;

export async function sessaoAtual() {
  if (!sb) return null;
  const { data: { session } } = await sb.auth.getSession();
  return session;
}

// Chama a API do site mandando o login junto.
export async function apiLogado(caminho, opcoes = {}) {
  const s = await sessaoAtual();
  const dados = await util.api(caminho, {
    ...opcoes,
    headers: { ...(opcoes.headers || {}), ...(s ? { Authorization: `Bearer ${s.access_token}` } : {}) },
  });
  if (dados.perfil) util.lembrarNome(dados.email, dados.perfil.nome); // para o botão da conta, no topo
  return dados;
}

// Para onde voltar depois de entrar (só caminhos deste site).
export function destino(padrao = '/conta/') {
  const v = new URLSearchParams(location.search).get('volta') || '';
  return /^\/(?!\/)[\w\-/?=&.%]*$/.test(v) ? v : padrao;
}

export const linkEntrar = (volta = location.pathname + location.search) =>
  `/entrar/?volta=${encodeURIComponent(volta)}`;

// Para onde ir depois de entrar: a dona vai direto para o painel, a não ser
// que ela estivesse no meio de outra página (ex.: agendando).
export async function destinoDepoisDeEntrar() {
  const s = await sessaoAtual();
  if (!s) return destino();
  const { data } = await sb.from('admins').select('user_id').eq('user_id', s.user.id).maybeSingle();
  util.lembrarDona(!!data);
  return data && !new URLSearchParams(location.search).has('volta') ? '/painel/' : destino();
}
