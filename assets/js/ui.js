(function () {
  function mostrarAviso(mensagem, tipo = "info") {
    let container = document.getElementById("bolao-toast");
    if (!container) {
      container = document.createElement("div");
      container.id = "bolao-toast";
      container.className = "toast-container";
      container.setAttribute("aria-live", "polite");
      document.body.appendChild(container);
    }

    const item = document.createElement("div");
    item.className = `toast toast--${tipo}`;
    item.textContent = mensagem;
    container.appendChild(item);

    requestAnimationFrame(() => item.classList.add("is-visible"));

    setTimeout(() => {
      item.classList.remove("is-visible");
      setTimeout(() => item.remove(), 220);
    }, 2800);
  }

  function formatarDataHora(data = new Date()) {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short"
    }).format(data);
  }

  window.BolaoUI = {
    mostrarAviso,
    formatarDataHora
  };
})();