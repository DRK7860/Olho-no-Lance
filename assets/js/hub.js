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
      subtitulo: "Mata-mata • Ida e volta",
      status: "Acompanhamento ativo",
      badgeClass: "badge--neutro",
      url: rotas.copaBrasil,
      escudos: ["atletico-mg", "gremio", "cruzeiro", "botafogo"]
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

  document.addEventListener("DOMContentLoaded", () => {
    configurarLinksFixos();
    renderizarTorneios();
    configurarRegras();
  });
})();