(function () {
  const ROOT_PREFIX = "./";
  const ESCUDOS_DIR = `${ROOT_PREFIX}assets/Escudos/`;

  function resolverCaminho(caminhoRelativo = "") {
    const limpo = String(caminhoRelativo).replace(/^\/+/, "");
    return `${ROOT_PREFIX}${limpo}`;
  }

  function obterEscudo(slugOuArquivo, fallback = "trofeu.png") {
    if (!slugOuArquivo) {
      return `${ESCUDOS_DIR}${fallback}`;
    }
    const nomeArquivo = slugOuArquivo.includes(".")
      ? slugOuArquivo
      : `${slugOuArquivo}.png`;
    return `${ESCUDOS_DIR}${nomeArquivo}`;
  }

  window.BolaoCaminho = {
    resolverCaminho,
    obterEscudo,
    rotas: {
      home: resolverCaminho("index.html"),
      brasileirao: resolverCaminho("palpites/brasileirao/index.html"),
      copaBrasil: resolverCaminho("palpites/copa-brasil/index.html"),
      libertadores: resolverCaminho("palpites/Libertadores/index.html"),
      ranking: resolverCaminho("ranking/index.html"),
      adm: resolverCaminho("adm/index.html"),
      auditoria: resolverCaminho("adm/auditoria.html")
    }
  };
})();