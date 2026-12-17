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
  return util.api(caminho, {
    ...opcoes,
    headers: { ...(opcoes.headers || {}), ...(s ? { Authorization: `Bearer ${s.access_token}` } : {}) },
  });
}

// Para onde voltar depois de entrar (só caminhos deste site).
export function destino(padrao = '/conta/') {
  const v = new URLSearchParams(location.search).get('volta') || '';
  return /^\/(?!\/)[\w\-/?=&.%]*$/.test(v) ? v : padrao;
}

export const linkEntrar = (volta = location.pathname + location.search) =>
  `/entrar/?volta=${encodeURIComponent(volta)}`;
