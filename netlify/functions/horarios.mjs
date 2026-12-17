// GET /api/horarios?servico=cao_banho&data=2026-12-17[&adicional=cao_combo]
// Devolve os horários de início livres naquele dia.
import { supabase, json, erro } from '../lib/comum.mjs';

const ID = /^[a-z_]{2,40}$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;

export default async (req) => {
  const url = new URL(req.url);
  const servico = url.searchParams.get('servico') || '';
  const data = url.searchParams.get('data') || '';
  const adicional = url.searchParams.get('adicional') || null;

  if (!ID.test(servico) || !DATA.test(data) || (adicional && !ID.test(adicional))) {
    return erro('Parâmetros inválidos.');
  }
  try {
    const linhas = await supabase('rpc/horarios_livres', {
      method: 'POST',
      body: { p_servico: servico, p_data: data, p_adicional: adicional },
    });
    return json(
      { data, horarios: linhas.map((l) => l.hora.slice(0, 5)) },
      200,
      { 'Cache-Control': 'no-store' },
    );
  } catch (e) {
    console.error(e);
    return erro('Não foi possível consultar os horários agora.', 500);
  }
};

export const config = { path: '/api/horarios' };
