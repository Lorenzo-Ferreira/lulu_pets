// Carrossel de clientes: setas, pontos, arrastar com o dedo e troca automática.
document.querySelectorAll('[data-carrossel]').forEach((c) => {
  const trilho = c.querySelector('.carrossel__trilho');
  const slides = [...trilho.children];
  const pontos = c.querySelector('.carrossel__pontos');
  const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let atual = 0;
  let timer;

  const porVez = () => Number(getComputedStyle(c).getPropertyValue('--por-vez')) || 1;
  const ultimo = () => Math.max(0, slides.length - porVez());

  function desenharPontos() {
    const total = ultimo() + 1;
    pontos.innerHTML = Array.from({ length: total }, (_, i) =>
      `<button type="button" aria-label="Ir para a foto ${i + 1}"></button>`).join('');
    [...pontos.children].forEach((b, i) => b.addEventListener('click', () => { ir(i); reiniciar(); }));
  }

  function ir(i) {
    const fim = ultimo();
    atual = i > fim ? 0 : i < 0 ? fim : i;            // dá a volta nas pontas
    const passo = slides[0].getBoundingClientRect().width + parseFloat(getComputedStyle(trilho).columnGap || 0);
    trilho.style.transform = `translateX(${-atual * passo}px)`;
    [...pontos.children].forEach((b, n) => b.setAttribute('aria-current', n === atual ? 'true' : 'false'));
    slides.forEach((s, n) => s.setAttribute('aria-hidden', n < atual || n >= atual + porVez() ? 'true' : 'false'));
  }

  function reiniciar() {
    clearInterval(timer);
    if (!parado) timer = setInterval(() => ir(atual + 1), 4500);
  }

  c.querySelector('[data-anterior]').addEventListener('click', () => { ir(atual - 1); reiniciar(); });
  c.querySelector('[data-proximo]').addEventListener('click', () => { ir(atual + 1); reiniciar(); });

  // Pausa quando a pessoa está olhando ou usando o teclado.
  c.addEventListener('mouseenter', () => clearInterval(timer));
  c.addEventListener('mouseleave', reiniciar);
  c.addEventListener('focusin', () => clearInterval(timer));
  c.addEventListener('focusout', reiniciar);

  // Arrastar com o dedo.
  let x0 = null;
  trilho.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  trilho.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) { ir(atual + (dx < 0 ? 1 : -1)); reiniciar(); }
  });
  trilho.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  trilho.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) { ir(atual + (dx < 0 ? 1 : -1)); reiniciar(); }
  });

  let largura = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === largura) return;
    largura = innerWidth; desenharPontos(); ir(Math.min(atual, ultimo()));
  });

  desenharPontos();
  ir(0);
  reiniciar();
});

(async function () {
  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const hora = (t) => {
    const [h, m] = t.split(':');
    return m === '00' ? `${Number(h)}h` : `${Number(h)}h${m}`;
  };

  let cat;
  try {
    cat = await util.api('/api/catalogo');
  } catch {
    return; // sem internet ou API fora: fica o texto que já está no HTML
  }

  // ---- Serviços e preços ----
  const icone = (n) => `<svg class="icone" aria-hidden="true"><use href="/img/icones.svg#${n}"/></svg>`;
  const nomeEspecie = { cao: 'Cães', gato: 'Gatos' };
  if (cat.servicos.length) {
    // Pet recortado e cor de cada cartão. Serviço novo, criado no painel, usa a
    // foto site/img/fotos/ID.jpg se ela existir; senão, um recorte da espécie.
    const RECORTES = {
      cao_banho: ['corgi', 'laranja'],
      cao_banho_tosa: ['terrier', 'rosa'],
      gato_banho: ['gato-tigrado', 'turquesa'],
      cao_limpeza_dental: ['golden', 'roxo'],
    };
    const CORES = ['roxo', 'laranja', 'turquesa', 'rosa'];
    const daEspecie = { cao: 'golden', gato: 'gato-laranja' };
    document.getElementById('lista-servicos').innerHTML = cat.servicos.map((s, i) => {
      const [pet, cor] = RECORTES[s.id] || [null, CORES[i % CORES.length]];
      const reserva = `/img/recortes/${daEspecie[s.especie]}.webp`;
      const imagem = pet
        ? `<img class="servico__pet" src="/img/recortes/${pet}.webp" alt="" loading="lazy">`
        : `<img class="servico__pet servico__pet--foto" src="/img/fotos/${encodeURIComponent(s.id)}.jpg" alt="" loading="lazy" onerror="this.onerror=null;this.classList.remove('servico__pet--foto');this.src='${reserva}'">`;
      return `
      <article class="servico servico--${cor}">
        ${imagem}
        <div class="servico__corpo">
          <span class="servico__especie">${icone(s.especie)}${nomeEspecie[s.especie]}</span>
          <h3>${util.esc(s.nome)}</h3>
          <p class="servico__desc">${util.esc(s.descricao)}</p>
          <div class="servico__rodape">
            <span class="servico__preco">${util.reais(s.preco)}</span>
            <a class="botao botao--escuro botao--pequeno" href="/agendar/?servico=${encodeURIComponent(s.id)}">Agendar</a>
          </div>
        </div>
      </article>`;
    }).join('');
    const menor = Math.min(...cat.servicos.map((s) => Number(s.preco)));
    document.getElementById('preco-minimo').textContent = util.reais(menor);
  }
  document.getElementById('lista-extras').innerHTML = cat.adicionais.map((a) => `
    <div class="extra"><span class="extra__mais">${icone('mais')}</span>
      <span class="extra__texto"><strong>${util.esc(a.nome)} para ${a.especie === 'cao' ? 'cães' : 'gatos'}</strong>
      <span>${util.esc(a.descricao)}</span></span>
      <span class="extra__preco">${util.reais(a.preco)}</span></div>`).join('');

  // ---- Próximo horário livre (do serviço mais rápido) ----
  (async () => {
    const rapido = [...cat.servicos].sort((a, b) => a.duracao_min - b.duracao_min)[0];
    if (!rapido) return;
    const hoje = util.hojeISO();
    for (let i = 0; i < 10; i++) {
      const dia = util.somaDias(hoje, i);
      if (!cat.horario.find((h) => h.dia_semana === util.diaSemana(dia))?.aberto) continue;
      try {
        const { horarios } = await util.api(`/api/horarios?servico=${rapido.id}&data=${dia}`);
        if (horarios.length) {
          const quando = i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : util.dataLonga(dia).split(',')[0].replace(/^./, (c) => c.toUpperCase());
          document.getElementById('proximo-horario-texto').textContent = `${quando}, ${horarios[0]}`;
          document.getElementById('proximo-horario').hidden = false;
          return;
        }
      } catch { return; }
    }
  })();

  // ---- Horário ----
  const ordem = [1, 2, 3, 4, 5, 6, 0];
  const porDia = Object.fromEntries(cat.horario.map((h) => [h.dia_semana, h]));
  const hoje = util.diaSemana(util.hojeISO());
  document.querySelector('#tabela-horario tbody').innerHTML = ordem.map((d) => {
    const h = porDia[d];
    const texto = h && h.aberto ? `${hora(h.abre)} às ${hora(h.fecha)}` : 'Fechado';
    return `<tr${d === hoje ? ' class="hoje"' : ''}><th scope="row">${DIAS[d]}${d === hoje ? ' (hoje)' : ''}</th><td>${texto}</td></tr>`;
  }).join('');

  // Resumo do horário no topo (ex.: "Seg a sex, 8h às 18h30")
  const abertos = ordem.filter((d) => porDia[d]?.aberto);
  if (abertos.length) {
    const curto = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const mesmos = abertos.every((d) => porDia[d].abre === porDia[abertos[0]].abre && porDia[d].fecha === porDia[abertos[0]].fecha);
    const seguidos = abertos.every((d, i) => i === 0 || ordem.indexOf(d) === ordem.indexOf(abertos[i - 1]) + 1);
    if (mesmos) {
      const dias = seguidos && abertos.length > 2
        ? `${curto[abertos[0]]} a ${curto[abertos.at(-1)].toLowerCase()}`
        : abertos.map((d) => curto[d]).join(', ');
      const h = porDia[abertos[0]];
      document.getElementById('fato-horario').textContent = `${dias}, ${hora(h.abre)} às ${hora(h.fecha)}`;
    }
  }
})();
