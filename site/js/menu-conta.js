// Botão da conta, no canto superior direito de todas as páginas.
// Fora da conta: Entrar e Cadastre-se. Dentro: quem está logado e como sair.
// Só mostra o que está guardado neste aparelho; quem libera acesso é o banco.
(function () {
  const VERSAO = '20261222a';
  const ler = (chave) => { try { return JSON.parse(localStorage.getItem(chave)); } catch { return null; } };
  const chaveSessao = () => {
    try { return Object.keys(localStorage).find((k) => /^sb-.+-auth-token$/.test(k)); } catch { return undefined; }
  };
  const cliente = () => import(`/js/sessao.js?v=${VERSAO}`);
  const icone = (id) => `<svg class="icone" aria-hidden="true"><use href="/img/icones.svg#${id}"/></svg>`;

  // Some sozinho para quem já está no aplicativo (classe no-app, em app.js).
  const instalar = `<a href="/instalar/" data-instalar class="so-site"><svg class="icone" aria-hidden="true"><use href="/img/icones-app.svg#celular"/></svg>Instalar aplicativo</a>`;

  // O nome vem do cadastro; antes de ele carregar, usa o começo do e-mail.
  util.lembrarNome = (email, nome) => {
    try { localStorage.setItem('lulu-nome', JSON.stringify({ email, nome })); } catch { /* sem localStorage */ }
    util.desenharConta();
  };

  // Sai só deste aparelho: o celular da dona não cai se ela sair no computador.
  util.sairDaConta = async (destino) => {
    // Desliga as notificações antes; se a internet travar, sai mesmo assim.
    await Promise.race([util.desligarAparelho?.(), new Promise((r) => setTimeout(r, 3000))]);
    try { await (await cliente()).sb.auth.signOut({ scope: 'local' }); } catch { /* sem internet: apaga abaixo */ }
    try { [chaveSessao(), 'lulu-dona', 'lulu-nome'].forEach((k) => k && localStorage.removeItem(k)); } catch { /* sem localStorage */ }
    if (destino) location.replace(destino); else location.reload();
  };

  util.desenharConta = () => {
    const chave = chaveSessao();
    const email = chave ? ler(chave)?.user?.email || '' : '';
    const salvo = ler('lulu-nome');
    const nome = salvo?.nome && salvo.email === email ? salvo.nome : '';
    let dona = false;
    try { dona = !!chave && localStorage.getItem('lulu-dona') === '1'; } catch { /* sem localStorage */ }

    document.querySelectorAll('[data-conta]').forEach((caixa) => {
      const noPainel = caixa.dataset.conta === 'painel';
      caixa.classList.toggle('conta-menu--logado', !!chave);
      if (!chave) {
        // No painel deslogado já aparece o formulário de entrada.
        if (noPainel) { caixa.innerHTML = ''; return; }
        const aqui = location.pathname + location.search;
        const volta = location.pathname.startsWith('/agendar') ? `volta=${encodeURIComponent(aqui)}` : '';
        const entrar = `/entrar/${volta ? '?' + volta : ''}`;
        const criar = `/entrar/?${volta ? volta + '&' : ''}modo=criar`;
        caixa.innerHTML = `
          <a class="conta-menu__link" href="${entrar}">Entrar</a>
          <a class="botao botao--secundario botao--pequeno conta-menu__criar" href="${criar}">Cadastre-se</a>
          <button class="conta-menu__botao conta-menu__botao--fora" type="button" aria-expanded="false">Entrar</button>
          <div class="conta-menu__lista" hidden>
            <a href="${entrar}">${icone('pessoa')}Já tenho conta</a>
            <a href="${criar}">${icone('mais')}Cadastre-se agora</a>
            ${instalar}
          </div>`;
        return;
      }
      const curto = nome ? nome.split(' ')[0] : email.split('@')[0] || 'Conta';
      caixa.innerHTML = `
        <button class="conta-menu__botao" type="button" aria-expanded="false" aria-label="Sua conta: ${util.esc(nome || email)}">
          <span class="conta-menu__letra" aria-hidden="true">${util.esc(curto.charAt(0).toUpperCase())}</span>
          <span class="conta-menu__nome">${util.esc(curto)}</span>
          <svg class="icone conta-menu__seta" aria-hidden="true"><use href="/img/icones.svg#direita"/></svg>
        </button>
        <div class="conta-menu__lista" hidden>
          <p><small>Você está na conta de</small><strong>${util.esc(nome || curto)}</strong><span>${util.esc(email)}</span></p>
          ${dona && !noPainel ? `<a href="/painel/">${icone('grafico')}Painel da loja</a>` : ''}
          ${noPainel ? `<a href="/">${icone('pata')}Ver o site</a>` : `<a href="/conta/">${icone('calendario')}Meus horários e dados</a>`}
          ${instalar}
          <button type="button" data-sair>${icone('sair')}Sair da conta</button>
        </div>`;
    });

    // Para a dona, o "Agendar" do topo vira um atalho direto para o painel.
    document.querySelectorAll('.topo .menu > a.botao[href="/agendar/"], .topo .menu > a[data-painel]').forEach((a) => {
      if (!dona) return;
      a.textContent = 'Painel'; a.href = '/painel/'; a.dataset.painel = '';
    });
  };

  function fechar(devolverFoco) {
    document.querySelectorAll('.conta-menu__botao[aria-expanded="true"]').forEach((b) => {
      b.setAttribute('aria-expanded', 'false');
      b.parentElement.querySelector('.conta-menu__lista').hidden = true;
      if (devolverFoco) b.focus();
    });
  }
  document.addEventListener('click', (e) => {
    const botao = e.target.closest('.conta-menu__botao');
    const abrir = botao && botao.getAttribute('aria-expanded') === 'false';
    if (!e.target.closest('.conta-menu__lista')) fechar();
    if (abrir) {
      botao.setAttribute('aria-expanded', 'true');
      botao.parentElement.querySelector('.conta-menu__lista').hidden = false;
    }
    const sair = e.target.closest('[data-sair]');
    if (sair) {
      sair.disabled = true;
      const interna = /^\/(painel|conta)\//.test(location.pathname);
      util.sairDaConta(interna ? '/' : null);
    }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(true); });

  document.addEventListener('DOMContentLoaded', () => {
    util.desenharConta();
    // Login vencido: tenta renovar e mostra a verdade se não der.
    const chave = chaveSessao();
    if (chave && (ler(chave)?.expires_at || Infinity) * 1000 < Date.now()) {
      cliente().then((m) => m.sessaoAtual()).then(util.desenharConta).catch(() => { /* sem internet: deixa como está */ });
    }
  });
})();
