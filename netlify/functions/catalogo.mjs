// GET /api/catalogo — serviços, preços e horário de funcionamento (para o site).
import { supabase, json, erro } from '../lib/comum.mjs';

export default async () => {
  try {
    const [servicos, adicionais, horario, config] = await Promise.all([
      supabase('servicos?select=id,especie,nome,descricao,preco,duracao_min&ativo=eq.true&order=ordem'),
      supabase('adicionais?select=id,especie,nome,descricao,preco,duracao_min,servicos&ativo=eq.true'),
      supabase('horario_funcionamento?select=dia_semana,aberto,abre,fecha&order=dia_semana'),
      supabase('configuracoes?select=dias_a_frente,chave_pix&id=eq.1'),
    ]);
    return json(
      { servicos, adicionais, horario, dias_a_frente: config[0]?.dias_a_frente ?? 30, chave_pix: config[0]?.chave_pix || '' },
      200,
      { 'Cache-Control': 'public, max-age=60' },
    );
  } catch (e) {
    console.error(e);
    return erro('Não foi possível carregar os serviços agora.', 500);
  }
};

export const config = { path: '/api/catalogo' };
