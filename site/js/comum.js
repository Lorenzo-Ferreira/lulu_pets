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
    // "Entrar" vira "Minha conta" quando a pessoa já está logada.
    let logado = false;
    try { logado = Object.keys(localStorage).some((k) => /^sb-.+-auth-token$/.test(k)); } catch { /* sem localStorage */ }
    document.querySelectorAll('[data-conta]').forEach((a) => {
      a.innerHTML = logado ? '<span class="menu__longo">Minha conta</span><span class="menu__curto">Conta</span>' : 'Entrar';
      a.href = logado ? '/conta/' : '/entrar/';
    });
    document.querySelectorAll('[data-ano]').forEach((el) => { el.textContent = new Date().getFullYear(); });
  });
})();
