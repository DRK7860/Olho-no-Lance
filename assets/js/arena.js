(function () {
  const TEMA_KEY = "olho_no_lance_tema";
  const TEMAS = [
    { id: "padrao", rotulo: "🏟️ Arena" },
    { id: "gala", rotulo: "🏆 Gala" },
    { id: "brasil", rotulo: "🇧🇷 Seleção" }
  ];

  // 1. Brilho dinâmico seguindo o cursor/toque nos cards
  function ativarHolofoteCursor() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    document.addEventListener("pointermove", (e) => {
      const alvo = e.target.closest(".card, .torneio-card, .outlet-card");
      if (!alvo) return;
      const rect = alvo.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      alvo.style.setProperty("--mx", `${x.toFixed(1)}%`);
      alvo.style.setProperty("--my", `${y.toFixed(1)}%`);
    });
  }

  // 2. Seletor rápido de atmosfera no topo (salvo no navegador)
  function iniciarSeletorTema() {
    const nav = document.querySelector(".nav-acoes");
    if (!nav || document.getElementById("btn-tema-arena")) return;

    let indiceAtual = Math.max(
      0,
      TEMAS.findIndex((t) => t.id === localStorage.getItem(TEMA_KEY))
    );

    const aplicarTema = (idx) => {
      const tema = TEMAS[idx];
      if (tema.id === "padrao") {
        document.documentElement.removeAttribute("data-tema");
      } else {
        document.documentElement.setAttribute("data-tema", tema.id);
      }
      localStorage.setItem(TEMA_KEY, tema.id);
      btn.textContent = tema.rotulo;
    };

    const btn = document.createElement("button");
    btn.id = "btn-tema-arena";
    btn.type = "button";
    btn.className = "btn btn--secundario btn--icone";
    btn.title = "Trocar clima visual da arena";

    aplicarTema(indiceAtual);

    btn.addEventListener("click", () => {
      indiceAtual = (indiceAtual + 1) % TEMAS.length;
      aplicarTema(indiceAtual);
      if (window.BolaoUI?.mostrarAviso) {
        window.BolaoUI.mostrarAviso(`Visual alterado para ${TEMAS[indiceAtual].rotulo}`, "info");
      }
    });

    nav.prepend(btn);
  }

  // 3. Compartilhamento nativo no celular (WhatsApp/Telegram direto)
  function ativarShareNativo() {
    const btn = document.getElementById("btn-copiar-link");
    if (!btn) return;

    btn.addEventListener(
      "click",
      async (e) => {
        if (navigator.share && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          try {
            await navigator.share({
              title: "Olho no Lance — Bolão FC",
              text: "Bora palpitar na rodada e disputar o topo do ranking!",
              url: window.location.href
            });
          } catch {
            // Cancelado pelo usuário
          }
        }
      },
      true
    );
  }

  document.addEventListener("DOMContentLoaded", () => {
    ativarHolofoteCursor();
    iniciarSeletorTema();
    ativarShareNativo();
  });
})();