// Conversa com o banco (Supabase). As chaves ficam nas variáveis de ambiente
// do Netlify, nunca no navegador.
export function env(nome) {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Variável de ambiente ${nome} não configurada no Netlify`);
  return valor;
}

// Chama o banco (Supabase) com a chave secreta.
// prefer: 'return=representation' faz o PATCH devolver as linhas alteradas.
export async function supabase(caminho, { method = 'GET', body, prefer } = {}) {
  const chave = env('SUPABASE_SERVICE_KEY');
  const headers = { apikey: chave, 'Content-Type': 'application/json' };
  if (prefer) headers.Prefer = prefer;
  // Chaves antigas (JWT) também precisam ir no Authorization.
  if (chave.startsWith('eyJ')) headers.Authorization = `Bearer ${chave}`;

  const resp = await fetch(`${env('SUPABASE_URL')}/rest/v1/${caminho}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const texto = await resp.text();
  const dados = texto ? JSON.parse(texto) : null;
  if (!resp.ok) {
    const erro = new Error(dados?.message || `Erro ${resp.status} no banco`);
    erro.codigo = dados?.message;
    throw erro;
  }
  return dados;
}
