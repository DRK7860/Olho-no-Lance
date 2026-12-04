(function () {
  const { rotas, obterEscudo } = window.BolaoCaminho;
  const { mostrarAviso, formatarDataHora } = window.BolaoUI;

  const TORNEIOS = [
    {
      id: "brasileirao",
      nome: "Brasileirão",
      subtitulo: "Pontos corridos • Grade por rodada",
      status: "Aberto para palpites",
      badgeClass: "badge--ativo",
      url: rotas.brasileirao,
      escudos: ["flamengo", "palmeiras", "corinthians", "sao-paulo"]
    },
    {
      id: "copa-brasil",
      nome: "Copa do Brasil",
      subtitulo: "Grande Final • Palmeiras x Grêmio",
      status: "Final em destaque",
      badgeClass: "badge--ativo",
      url: rotas.copaBrasil,
      escudos: ["palmeiras", "gremio"]
    },
    {
      id: "libertadores",
      nome: "Libertadores",
      subtitulo: "Confrontos continentais",
      status: "Acompanhamento ativo",
      badgeClass: "badge--neutro",
      url: rotas.libertadores,
      escudos: ["fluminense", "internacional", "vasco", "bahia"]
    }
  ];

  function criarTiraEscudos(listaEscudos) {
    const wrapper = document.createElement("div");
    wrapper.className = "card-escudos";

    listaEscudos.forEach((slug) => {
      const img = document.createElement("img");
      img.src = obterEscudo(slug);
      img.alt = `Escudo ${slug}`;
      img.loading = "lazy";
      img.onerror = () => {
        img.src = obterEscudo("trofeu.png");
      };
      wrapper.appendChild(img);
    });

    return wrapper;
  }

  function renderizarTorneios() {
    const grid = document.getElementById("torneios-grid");
    if (!grid) return;

    grid.innerHTML = "";

    TORNEIOS.forEach((torneio) => {
      const card = document.createElement("article");
      card.className = "card torneio-card";
      card.dataset.torneio = torneio.id;

      const topo = document.createElement("div");
      topo.className = "torneio-card__topo";

      const badge = document.createElement("span");
      badge.className = `badge ${torneio.badgeClass}`;
      badge.textContent = torneio.status;

      topo.appendChild(criarTiraEscudos(torneio.escudos));
      topo.appendChild(badge);

      const titulo = document.createElement("h3");
      titulo.className = "torneio-card__titulo";
      titulo.textContent = torneio.nome;

      const desc = document.createElement("p");
      desc.className = "torneio-card__desc";
      desc.textContent = torneio.subtitulo;

      const acao = document.createElement("a");
      acao.className = "btn btn--primario btn--bloco";
      acao.href = torneio.url;
      acao.textContent = `Acessar ${torneio.nome}`;

      card.append(topo, titulo, desc, acao);
      grid.appendChild(card);
    });
  }

  function configurarLinksFixos() {
    const mapaIds = {
      "link-ranking-topo": rotas.ranking,
      "link-ranking-hero": rotas.ranking,
      "link-palpites-hero": rotas.brasileirao,
      "link-adm-rodape": rotas.adm,
      "link-auditoria-rodape": rotas.auditoria
    };

    Object.entries(mapaIds).forEach(([id, destino]) => {
      const el = document.getElementById(id);
      if (el) el.setAttribute("href", destino);
    });

    const trofeuHero = document.getElementById("img-trofeu-hero");
    if (trofeuHero) {
      trofeuHero.src = obterEscudo("trofeu.png");
      trofeuHero.onerror = () => {
        trofeuHero.style.display = "none";
      };
    }

    const syncEl = document.getElementById("status-atualizacao");
    if (syncEl) {
      syncEl.textContent = `Hub atualizado • ${formatarDataHora()}`;
    }
  }

  function configurarRegras() {
    const btnCopiarLink = document.getElementById("btn-copiar-link");
    if (!btnCopiarLink) return;

    btnCopiarLink.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        mostrarAviso("Link do Bolão FC copiado!", "sucesso");
      } catch {
        mostrarAviso("Copie o link direto pela barra do navegador.", "info");
      }
    });
  }

  function configurarEsteiraOutlet() {
    const marquee = document.getElementById("outlet-marquee");
    const track = document.getElementById("outlet-track");
    if (!marquee || !track) return;

    const itensOriginais = Array.from(track.children);
    itensOriginais.forEach((item) => {
      const clone = item.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      track.appendChild(clone);
    });

    let isPointerDown = false;
    let startX = 0;
    let scrollStart = 0;
    let arrastou = false;
    const velocidade = 0.65;

    marquee.addEventListener("pointerdown", (e) => {
      isPointerDown = true;
      arrastou = false;
      marquee.classList.add("is-dragging");
      startX = e.clientX;
      scrollStart = marquee.scrollLeft;
    });

    window.addEventListener("pointerup", () => {
      isPointerDown = false;
      marquee.classList.remove("is-dragging");
    });

    marquee.addEventListener("pointermove", (e) => {
      if (!isPointerDown) return;
      const deltaX = e.clientX - startX;
      if (Math.abs(deltaX) > 6) {
        arrastou = true;
      }
      marquee.scrollLeft = scrollStart - deltaX * 1.25;
    });

    marquee.addEventListener(
      "click",
      (e) => {
        if (arrastou) {
          e.preventDefault();
          e.stopPropagation();
          arrastou = false;
        }
      },
      true
    );

    function animarEsteira() {
      const metade = track.scrollWidth / 2;

      if (!isPointerDown && metade > 0) {
        marquee.scrollLeft += velocidade;
      }

      if (metade > 0) {
        if (marquee.scrollLeft >= metade) {
          marquee.scrollLeft -= metade;
        } else if (marquee.scrollLeft <= 0) {
          marquee.scrollLeft += metade;
        }
      }

      requestAnimationFrame(animarEsteira);
    }

    requestAnimationFrame(animarEsteira);
  }

  document.addEventListener("DOMContentLoaded", () => {
    configurarLinksFixos();
    renderizarTorneios();
    configurarRegras();
    configurarEsteiraOutlet();
  });
})();