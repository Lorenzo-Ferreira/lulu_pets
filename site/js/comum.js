// Pequenas funções usadas em várias páginas.
(function () {
  const L = window.LULU;
  const FUSO = 'America/Sao_Paulo';

  window.util = {
    FUSO,
    reais: (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
    linkWhats: (texto) =>
      `https://wa.me/${L.whatsapp}${texto ? '?text=' + encodeURIComponent(texto) : ''}`,
    hojeISO: () => new Date().toLocaleDateString('en-CA', { timeZone: FUSO }),
    somaDias(iso, n) {
      const d = new Date(iso + 'T12:00:00Z');
      d.setUTCDate(d.getUTCDate() + n);
      return d.toISOString().slice(0, 10);
    },
    diaSemana: (iso) => new Date(iso + 'T12:00:00Z').getUTCDay(),
    dataLonga: (iso) =>
      new Date(iso + 'T12:00:00Z').toLocaleDateString('pt-BR', {
        timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long',
      }),
    horaDe: (isoTs) =>
      new Date(isoTs).toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }),
    dataDe: (isoTs) => new Date(isoTs).toLocaleDateString('en-CA', { timeZone: FUSO }),
    duracao(min) {
      const h = Math.floor(min / 60), m = min % 60;
      return h && m ? `${h}h${String(m).padStart(2, '0')}` : h ? `${h}h` : `${m} min`;
    },
    esc: (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    // Formas de pagamento: o código que vai para o banco e o nome na tela.
    // Mantenha igual a PAGAMENTOS em netlify/lib/comum.mjs.
    PAGAMENTOS: { credito: 'Crédito', debito: 'Débito', dinheiro: 'Dinheiro', pix: 'Pix' },
    // Caixa com a chave Pix e o botão de copiar. O valor é opcional.
    caixaPix(chave, valor) {
      if (!chave) return '<p class="pix">A LuLu Pets passa a chave Pix na hora de pagar.</p>';
      // Chave de telefone, ex.: (31) 91234-5678: os bancos esperam +55 e só números.
      const copia = chave.startsWith('(') ? `+55${chave.replace(/\D/g, '')}` : chave;
      return `<div class="pix">
        <div><small>${valor ? `Pague ${util.reais(valor)} com a chave Pix` : 'Pagar com Pix'}</small><strong>${util.esc(chave)}</strong></div>
        <button class="botao botao--secundario botao--pequeno" type="button" data-copiar="${util.esc(copia)}" aria-live="polite">Copiar chave</button>
      </div>`;
    },
    // Lembra neste aparelho que quem entrou é a dona, só para o menu mostrar
    // "Painel". Não dá acesso a nada: quem decide isso é o banco.
    lembrarDona(sim) {
      try { if (sim) localStorage.setItem('lulu-dona', '1'); else localStorage.removeItem('lulu-dona'); } catch { /* sem localStorage */ }
    },
    async api(caminho, opcoes = {}) {
      const resp = await fetch(caminho, {
        ...opcoes,
        headers: { 'Content-Type': 'application/json', ...(opcoes.headers || {}) },
      });
      const dados = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(dados.erro || 'Algo deu errado. Tente de novo.');
      return dados;
    },
  };

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copiar]');
    if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copiar); b.textContent = 'Copiada!'; }
    catch { b.textContent = 'Não deu para copiar'; }
    setTimeout(() => { b.textContent = 'Copiar chave'; }, 2500);
  });

  // Preenche links de WhatsApp, Instagram e endereço marcados no HTML.
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-whats]').forEach((a) => {
      a.href = util.linkWhats(a.dataset.whats || 'Olá, LuLu Pets! Vim pelo site.');
      a.target = '_blank'; a.rel = 'noopener';
    });
    document.querySelectorAll('[data-insta]').forEach((a) => {
      a.href = `https://www.instagram.com/${L.instagram}/`;
      a.target = '_blank'; a.rel = 'noopener';
    });
    document.querySelectorAll('[data-endereco]').forEach((el) => { el.textContent = L.endereco; });
    document.querySelectorAll('[data-mapa]').forEach((a) => {
      a.href = L.linkMapa; a.target = '_blank'; a.rel = 'noopener';
    });
    document.querySelectorAll('[data-ano]').forEach((el) => { el.textContent = new Date().getFullYear(); });
  });
})();
