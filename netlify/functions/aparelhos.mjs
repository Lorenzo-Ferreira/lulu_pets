// /api/aparelhos — liga e desliga as notificações em um celular ou computador.
// GET                      chave pública usada pelo navegador
// POST   {endpoint, keys}  liga neste aparelho (precisa estar logado)
// DELETE {endpoint}        desliga (o endereço é secreto: só o aparelho sabe)
import { supabase, json, erro, usuarioLogado } from '../lib/comum.mjs';
import { chavePublica, enderecoValido } from '../lib/push.mjs';

const MAXIMO = 10; // aparelhos por pessoa

export default async (req) => {
  try {
    if (req.method === 'GET') return json({ chave: chavePublica() });

    let d;
    try { d = await req.json(); } catch { return erro('Dados inválidos.'); }
    const endpoint = String(d.endpoint || '');
    if (!enderecoValido(endpoint)) return erro('Este navegador não é compatível com as notificações.');

    if (req.method === 'DELETE') {
      await supabase(`aparelhos?endpoint=eq.${encodeURIComponent(endpoint)}`, { method: 'DELETE' });
      return json({ ok: true });
    }

    if (req.method === 'POST') {
      const usuario = await usuarioLogado(req);
      if (!usuario) return erro('Entre na sua conta para ativar os avisos.', 401);
      const { p256dh = '', auth = '' } = d.keys || {};
      if (!/^[\w-]{20,200}={0,2}$/.test(p256dh) || !/^[\w-]{8,100}={0,2}$/.test(auth)) return erro('Dados inválidos.');

      // O mesmo aparelho pode trocar de conta: fica valendo a última.
      await supabase('aparelhos?on_conflict=endpoint', {
        method: 'POST', prefer: 'resolution=merge-duplicates',
        body: { user_id: usuario.id, endpoint, p256dh, auth },
      });
      const antigos = await supabase(`aparelhos?select=id&user_id=eq.${usuario.id}&order=id.desc&offset=${MAXIMO}`);
      if (antigos.length) await supabase(`aparelhos?id=in.(${antigos.map((a) => a.id).join(',')})`, { method: 'DELETE' });
      return json({ ok: true }, 201);
    }
    return erro('Método não permitido.', 405);
  } catch (e) {
    console.error(e);
    return erro('Não deu para mudar os avisos agora. Tente de novo em instantes.', 500);
  }
};

export const config = { path: '/api/aparelhos' };
