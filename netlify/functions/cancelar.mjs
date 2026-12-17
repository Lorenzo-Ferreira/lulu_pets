// /api/cancelar — o cliente cancela pelo link que recebeu ao agendar.
// GET ?token=...  mostra os dados do agendamento
// POST {token}    cancela e avisa a dona
import { supabase, json, erro, avisarDona } from '../lib/comum.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async (req) => {
  try {
    if (req.method === 'GET') {
      const token = new URL(req.url).searchParams.get('token') || '';
      if (!UUID.test(token)) return erro('Link inválido.');
      const linhas = await supabase(
        `agendamentos?select=servico_nome,adicional_nome,nome_pet,inicio,status&token_cancelamento=eq.${token}`,
      );
      if (!linhas.length) return erro('Agendamento não encontrado.', 404);
      return json(linhas[0], 200, { 'Cache-Control': 'no-store' });
    }

    if (req.method === 'POST') {
      let d;
      try { d = await req.json(); } catch { return erro('Dados inválidos.'); }
      if (!UUID.test(d.token || '')) return erro('Link inválido.');
      const ag = await supabase('rpc/cancelar_por_token', { method: 'POST', body: { p_token: d.token } });
      await avisarDona('cancelado', ag);
      return json({ ok: true });
    }

    return erro('Método não permitido.', 405);
  } catch (e) {
    if (e.codigo === 'nao_cancelavel') {
      return erro('Esse agendamento já foi cancelado ou já passou. Fale com a LuLu Pets pelo WhatsApp.', 409);
    }
    console.error(e);
    return erro('Não foi possível cancelar agora. Tente de novo ou chame no WhatsApp.', 500);
  }
};

export const config = { path: '/api/cancelar' };
