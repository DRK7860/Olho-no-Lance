// ============================================================================
// PAINEL ADM - GESTÃO COMPLETA DE JOGOS, APOSTADORES E CAMPEONATOS 🔒 (Refatorado)
// ============================================================================

const firebaseConfig = {
    apiKey: "AIzaSyCxWK8_GMj6K75p3_scifj5w5M42UrizoU",
    authDomain: "bolao-bec5c.firebaseapp.com",
    databaseURL: "https://bolao-bec5c-default-rtdb.firebaseio.com",
    projectId: "bolao-bec5c",
    storageBucket: "bolao-bec5c.firebasestorage.app",
    messagingSenderId: "852932005889",
    appId: "1:852932005889:web:136229dd5162783d963000",
    measurementId: "G-WLEEYS1EVQ"
};

if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

const SIGLAS_TIMES = Object.freeze({
    "Corinthians": "COR", "Grêmio": "GRE", "São Paulo": "SPO", "Botafogo": "BOT",
    "Fluminense": "FLU", "Flamengo": "FLA", "Palmeiras": "PAL", "Atlético-MG": "CAM",
    "Cruzeiro": "CRU", "Internacional": "INT", "Vasco da Gama": "VAS", "Vasco": "VAS",
    "Santos": "SAN", "Bahia": "BAH", "Fortaleza": "FOR", "Bragantino": "RBB",
    "Criciúma": "CRI", "Juventude": "JUV", "Vitória": "VIT", "Atlético-GO": "ACG", "Cuiabá": "CUI",
    "Coritiba": "CFC", "Remo": "REM", "Chapecoense": "CHA",
    "Athletico-PR": "CAP", "Atletico-PR": "CAP", "Atlético-PR": "CAP", "Atletico Paranaense": "CAP",
    "Ind Rivadavia": "IND", "Tolima": "TOL", "Ind. del Valle": "IDV",
    "Universidad Catolica": "UCA", "Estudiantes": "EST",
    "Cerro Porteno": "CER", "Coquimbo Unido": "COQ", "Platense": "PLA",
    "LDU Quito": "LDU", "Mirassol": "MIR", "Rosario Central": "ROS"
});

const MAPA_ESCUDOS_EXCECOES = Object.freeze({
    "atletico-mg": "atletico-mg",
    "atletico-pr": "atletico-paranaense",
    "atletico": "atletico-mg",
    "atletico-mineiro": "atletico-mg",
    "rb-bragantino": "red-bull",
    "bragantino": "red-bull",
    "ind-rivadavia": "independiente-rivadavia",
    "ind-del-valle": "independiente-del-valle",
    "rosario-central": "rosario"
});

const state = {
    salaAtual: localStorage.getItem('adm_sala_atual') || 'copa-brasil',
    listenersAtivos: {
        db: null,
        resultados: null,
        trava: null
    },
    refs: {
        db: null,
        resultados: null,
        statusAbertas: null,
        configGlobal: null,
        jogoDestaque: null
    },
    listaJogosAtual: [],
    ultimoEstadoDados: null,
    ultimoEstadoResultados: {}
};

// ============================================================================
// UTILITÁRIOS DE SANITIZAÇÃO, NORMALIZAÇÃO E ESCUDOS
// ============================================================================

const sanitizar = (texto) => {
    if (texto === undefined || texto === null) return '';
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
};

const normalizarNomeJogo = (nome) => {
    if (!nome) return '';
    return String(nome)
        .trim()
        .replace(/Athletico-PR|Atlético-PR/gi, 'Atletico-PR')
        .replace(/\s+/g, ' ');
};

const sanitizarChaveFirebase = (chave) => {
    const normalizada = normalizarNomeJogo(chave);
    if (!normalizada) return 'jogo_invalido';
    return normalizada.replace(/[.#$/\[\]]/g, '').trim();
};

const protegerArgumentoInline = (valor) => encodeURIComponent(String(valor ?? ''));

const abreviarNomeTime = (nome) => {
    if (!nome) return '';
    const limpo = String(nome).trim();
    return SIGLAS_TIMES[limpo] || limpo.substring(0, 3).toUpperCase();
};

const obterCaminhoEscudo = (nomeTime) => {
    if (!nomeTime) return 'Escudos/default.png';

    const formatado = String(nomeTime)
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s-]/g, "")
        .trim()
        .replace(/\s+/g, '-');

    const nomeArquivo = MAPA_ESCUDOS_EXCECOES[formatado] || formatado;
    return `Escudos/${nomeArquivo}.png`;
};

// ============================================================================
// EXTRAÇÃO E CÁLCULO DE PONTUAÇÃO
// ============================================================================

const formatarPlacarItem = (item) => {
    if (!item) return '-';
    if (typeof item === 'string') return item.trim() || '-';
    if (typeof item === 'object') {
        if (item.palpite !== undefined && item.palpite !== null && String(item.palpite).trim() !== '') {
            return String(item.palpite).trim();
        }
        if (item.golsA !== undefined && item.golsB !== undefined) {
            return `${item.golsA}x${item.golsB}`.trim();
        }
        if (item.placarA !== undefined && item.placarB !== undefined) {
            return `${item.placarA}x${item.placarB}`.trim();
        }
    }
    return '-';
};

const extrairArrayPalpites = (dadosPalpites) => {
    if (!dadosPalpites) return [];

    if (Array.isArray(dadosPalpites)) {
        return dadosPalpites
            .filter(p => p !== null && p !== undefined)
            .map(p => {
                if (typeof p === 'string') {
                    return { jogo: 'Jogo Geral', palpite: p.trim() };
                }
                return {
                    jogo: normalizarNomeJogo(p.jogo || p.jogoId || p.confronto || ''),
                    palpite: formatarPlacarItem(p)
                };
            })
            .filter(p => p.jogo !== '');
    }

    if (typeof dadosPalpites === 'object') {
        return Object.keys(dadosPalpites)
            .map(key => {
                const item = dadosPalpites[key];
                if (!item) return null;

                if (typeof item === 'string') {
                    return {
                        jogo: normalizarNomeJogo(key),
                        palpite: item.trim()
                    };
                }

                return {
                    jogo: normalizarNomeJogo(item.jogo || item.jogoId || item.confronto || key),
                    palpite: formatarPlacarItem(item)
                };
            })
            .filter(p => p !== null && p.jogo !== '');
    }

    return [];
};

const calcularPontuacaoPalpite = (gabaritoStr, palpiteObjOuStr) => {
    const palpiteStr = formatarPlacarItem(palpiteObjOuStr);

    if (!palpiteStr || palpiteStr === '-') {
        return { pontos: 0, tipo: 'vazio', display: '-' };
    }
    if (!gabaritoStr || String(gabaritoStr).trim() === '') {
        return { pontos: 0, tipo: 'pendente', display: palpiteStr };
    }

    const pParts = palpiteStr.replace(/\s/g, '').split(/x/i);
    const gParts = String(gabaritoStr).replace(/\s/g, '').split(/x/i);

    if (pParts.length !== 2 || gParts.length !== 2) {
        return { pontos: 0, tipo: 'pendente', display: palpiteStr };
    }

    const p1 = Number(pParts[0]);
    const p2 = Number(pParts[1]);
    const g1 = Number(gParts[0]);
    const g2 = Number(gParts[1]);

    if (Number.isNaN(p1) || Number.isNaN(p2) || Number.isNaN(g1) || Number.isNaN(g2)) {
        return { pontos: 0, tipo: 'pendente', display: palpiteStr };
    }

    const acertouPlacarExato = (p1 === g1 && p2 === g2);
    const acertouVencedor = ((g1 - g2) > 0 && (p1 - p2) > 0) || ((g1 - g2) < 0 && (p1 - p2) < 0);
    const acertouEmpate = (g1 === g2) && (p1 === p2);

    if (acertouPlacarExato) return { pontos: 15, tipo: 'exato', display: palpiteStr };
    if (acertouVencedor || acertouEmpate) return { pontos: 5, tipo: 'acerto', display: palpiteStr };
    return { pontos: 0, tipo: 'erro', display: palpiteStr };
};

// ============================================================================
// GERENCIAMENTO DE CONEXÕES E LISTENERS FIREBASE
// ============================================================================

const atualizarCaminhosFirebase = () => {
    const root = firebase.database();
    const baseSala = `salas/${state.salaAtual}`;

    state.refs.configGlobal = root.ref('config/campeonatoAtivo');
    state.refs.db = root.ref(`${baseSala}/apostadores`);
    state.refs.resultados = root.ref(`${baseSala}/resultados`);
    state.refs.statusAbertas = root.ref(`${baseSala}/config/apostas_abertas`);
    state.refs.jogoDestaque = root.ref(`${baseSala}/config/jogoDestaque`);
};

const desvincularListenersAtivos = () => {
    if (state.listenersAtivos.db && state.refs.db) {
        state.refs.db.off('value', state.listenersAtivos.db);
        state.listenersAtivos.db = null;
    }
    if (state.listenersAtivos.resultados && state.refs.resultados) {
        state.refs.resultados.off('value', state.listenersAtivos.resultados);
        state.listenersAtivos.resultados = null;
    }
    if (state.listenersAtivos.trava && state.refs.statusAbertas) {
        state.refs.statusAbertas.off('value', state.listenersAtivos.trava);
        state.listenersAtivos.trava = null;
    }
};

const carregarDadosSala = () => {
    desvincularListenersAtivos();
    atualizarCaminhosFirebase();

    state.ultimoEstadoDados = null;
    state.ultimoEstadoResultados = {};

    state.refs.configGlobal.set(state.salaAtual)
        .catch(err => console.error("Erro ao definir config global:", err));

    const callbackDb = (snapshot) => {
        state.ultimoEstadoDados = snapshot.val() || {};
        renderizarPainel(state.ultimoEstadoDados, state.ultimoEstadoResultados);
    };

    const callbackResultados = (snapRes) => {
        state.ultimoEstadoResultados = snapRes.val() || {};
        if (state.ultimoEstadoDados !== null) {
            renderizarPainel(state.ultimoEstadoDados, state.ultimoEstadoResultados);
        }
    };

    const callbackTrava = (snapshotTrava) => {
        atualizarBotaoTravaUI(snapshotTrava.val());
    };

    state.listenersAtivos = {
        db: callbackDb,
        resultados: callbackResultados,
        trava: callbackTrava
    };

    state.refs.db.on('value', callbackDb, (error) => console.error('Falha ao carregar apostadores:', error));
    state.refs.resultados.on('value', callbackResultados, (error) => console.error('Falha ao carregar resultados:', error));
    state.refs.statusAbertas.on('value', callbackTrava, (error) => console.error('Falha ao carregar status:', error));
};

const persistirPontuacoesNoFirebase = async (apostasArray) => {
    const updates = {};
    const prefixo = `salas/${state.salaAtual}/apostadores`;

    apostasArray.forEach(aposta => {
        if (aposta._pontosSalvosNoBanco !== aposta.pontos) {
            updates[`${prefixo}/${aposta.id}/pontos`] = aposta.pontos;
        }
    });

    if (Object.keys(updates).length === 0) return;

    try {
        await firebase.database().ref().update(updates);
    } catch (error) {
        console.error("Erro ao sincronizar pontos:", error);
    }
};

// ============================================================================
// RENDERIZAÇÃO DO PAINEL E RANKING
// ============================================================================

const renderizarPainel = (dados, resultadosOficiais = {}) => {
    const cabecalhoTabela = document.getElementById('cabecalho-tabela');
    const corpoTabela = document.getElementById('corpo-tabela');
    if (!corpoTabela || !cabecalhoTabela) return;

    const elementoAtivo = document.activeElement;
    const idAtivo = (elementoAtivo && elementoAtivo.id && elementoAtivo.id.startsWith('res_'))
        ? elementoAtivo.id
        : null;

    if (!dados || typeof dados !== 'object') {
        cabecalhoTabela.innerHTML = `<tr><th>POS</th><th>APOSTADOR</th><th>STATUS</th><th>🏆 PTS</th><th>AÇÃO</th></tr>`;
        corpoTabela.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #64748b; padding: 25px;">Nenhum competidor cadastrado.</td></tr>`;
        state.listaJogosAtual = [];
        atualizarSeletorJogosIsolados([]);
        return;
    }

    const apostasArray = [];
    Object.keys(dados).forEach(key => {
        if (['config', 'resultados', 'status', 'jogos'].includes(key)) return;
        const item = dados[key];
        if (item && typeof item === 'object') {
            const palpitesLimpos = extrairArrayPalpites(item.palpites);
            if (item.nome || item.usuario || item.nome_jogador || palpitesLimpos.length > 0) {
                apostasArray.push({
                    id: key,
                    ...item,
                    _pontosSalvosNoBanco: Number(item.pontos ?? -1),
                    _palpitesLimpos: palpitesLimpos
                });
            }
        }
    });

    const displayTitulo = document.getElementById('display-titulo-rodada');
    if (displayTitulo) {
        const tituloDetectado = (apostasArray.length > 0 && apostasArray[0].tituloRodada)
            ? `[ ${apostasArray[0].tituloRodada} ]`
            : "";
        displayTitulo.innerText = tituloDetectado;
    }

    if (apostasArray.length === 0) {
        cabecalhoTabela.innerHTML = `<tr><th>POS</th><th>APOSTADOR</th><th>STATUS</th><th>🏆 PTS</th><th>AÇÃO</th></tr>`;
        corpoTabela.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #64748b; padding: 25px;">Nenhum apostador encontrado.</td></tr>`;
        state.listaJogosAtual = [];
        atualizarSeletorJogosIsolados([]);
        return;
    }

    // Coleta jogos únicos tanto dos palpites quanto dos resultados já salvos
    const jogosUnicos = [];
    const chavesVistas = new Set();

    const registrarJogo = (nomeBruto) => {
        const nomeJogo = normalizarNomeJogo(nomeBruto);
        const chave = sanitizarChaveFirebase(nomeJogo);
        if (nomeJogo && !chavesVistas.has(chave)) {
            chavesVistas.add(chave);
            jogosUnicos.push(nomeJogo);
        }
    };

    apostasArray.forEach(aposta => {
        aposta._palpitesLimpos.forEach(p => registrarJogo(p.jogo));
    });
    Object.keys(resultadosOficiais).forEach(chaveRes => registrarJogo(chaveRes));

    state.listaJogosAtual = jogosUnicos;
    atualizarSeletorJogosIsolados(jogosUnicos);

    // Calcula pontos e métricas de desempate
    apostasArray.forEach(aposta => {
        let pontosTotais = 0;
        let qtdExatos = 0;
        let qtdAcertos = 0;
        const mapaPalpites = new Map();

        aposta._palpitesLimpos.forEach(p => {
            if (p && p.jogo) {
                mapaPalpites.set(sanitizarChaveFirebase(p.jogo), p);
            }
        });

        jogosUnicos.forEach(nomeJogo => {
            const chaveJogo = sanitizarChaveFirebase(nomeJogo);
            const gabarito = resultadosOficiais[chaveJogo];
            const { pontos, tipo } = calcularPontuacaoPalpite(gabarito, mapaPalpites.get(chaveJogo));

            pontosTotais += pontos;
            if (tipo === 'exato') qtdExatos++;
            if (tipo === 'acerto') qtdAcertos++;
        });

        aposta.pontos = pontosTotais;
        aposta.exatos = qtdExatos;
        aposta.acertos = qtdAcertos;
        aposta._mapaPalpites = mapaPalpites;
        aposta.nomeExibicao = String(aposta.nome_jogador || aposta.nome || aposta.usuario || 'Anônimo').trim();
    });

    // Ordenação: Pontos -> Placares Exatos -> Acertos Simples -> Ordem Alfabética
    apostasArray.sort((a, b) => {
        if (b.pontos !== a.pontos) return b.pontos - a.pontos;
        if (b.exatos !== a.exatos) return b.exatos - a.exatos;
        if (b.acertos !== a.acertos) return b.acertos - a.acertos;
        return a.nomeExibicao.localeCompare(b.nomeExibicao, 'pt-BR');
    });

    persistirPontuacoesNoFirebase(apostasArray);

    // Renderiza Cabeçalho
    let htmlCabecalho = `<tr><th>POS</th><th>APOSTADOR</th><th>STATUS</th><th>🏆 PTS</th>`;

    jogosUnicos.forEach(nomeJogo => {
        const partes = nomeJogo.split(/\s+X\s+|\s+x\s+/i);
        if (partes.length === 2) {
            const timeA = sanitizar(partes[0].trim());
            const timeB = sanitizar(partes[1].trim());
            htmlCabecalho += `
                <th class="th-confronto" style="padding: 8px; text-align: center; min-width: 110px;">
                    <div style="display: flex; justify-content: center; align-items: center; gap: 6px;">
                        <div style="display: flex; flex-direction: column; align-items: center; gap: 2px;">
                            <img src="${obterCaminhoEscudo(timeA)}" style="width: 22px; height: 22px; object-fit: contain;" onerror="this.src='Escudos/default.png'; this.onerror=null;">
                            <span style="font-size: 0.65rem; font-family: 'JetBrains Mono', monospace; font-weight: bold; color: #a7f3d0;">${abreviarNomeTime(timeA)}</span>
                        </div>
                        <span style="font-size: 0.7rem; color: #059669; font-weight: 900;">x</span>
                        <div style="display: flex; flex-direction: column; align-items: center; gap: 2px;">
                            <img src="${obterCaminhoEscudo(timeB)}" style="width: 22px; height: 22px; object-fit: contain;" onerror="this.src='Escudos/default.png'; this.onerror=null;">
                            <span style="font-size: 0.65rem; font-family: 'JetBrains Mono', monospace; font-weight: bold; color: #a7f3d0;">${abreviarNomeTime(timeB)}</span>
                        </div>
                    </div>
                </th>`;
        } else {
            htmlCabecalho += `<th>${sanitizar(nomeJogo)}</th>`;
        }
    });

    htmlCabecalho += `<th>AÇÃO</th></tr>`;
    cabecalhoTabela.innerHTML = htmlCabecalho;

    // Renderiza Linha de Gabarito Oficial
    let htmlCorpo = `
        <tr style="background: rgba(42, 129, 8, 0.5); border-bottom: 2px solid #eab308;">
            <td>🎯</td>
            <td style="font-weight: 900; color: #fff; text-align: left;">RESULTADO OFICIAL</td>
            <td>OFICIAL</td>
            <td></td>`;

    jogosUnicos.forEach((jogo, index) => {
        const valorSalvo = sanitizar(resultadosOficiais[sanitizarChaveFirebase(jogo)] || '');
        htmlCorpo += `<td><input type="text" id="res_${index}" value="${valorSalvo}" class="input-placar-gabarito" onkeydown="if(event.key==='Enter') salvarResultadosOficiais();"></td>`;
    });

    htmlCorpo += `<td><button onclick="salvarResultadosOficiais()" style="background: #eab308; border:none; padding:4px 8px; border-radius:4px; font-weight:bold; cursor:pointer;">Salvar</button></td></tr>`;

    // Renderiza Linhas dos Apostadores
    apostasArray.forEach((aposta, index) => {
        const statusPagamento = sanitizar(aposta.status || 'Pendente');
        const corBtn = statusPagamento === 'Pago' ? 'color: #34d399;' : 'color: #f87171;';

        htmlCorpo += `<tr>
            <td>#${index + 1}</td>
            <td style="text-align: left; font-weight: 600;">👤 ${sanitizar(aposta.nomeExibicao)}</td>
            <td><button onclick="alternarStatusPagamento('${protegerArgumentoInline(aposta.id)}', decodeURIComponent('${protegerArgumentoInline(statusPagamento)}'))" style="${corBtn} background:none; border:none; cursor:pointer; font-weight:bold;">${statusPagamento}</button></td>
            <td style="color: #fbbf24; font-weight: bold;">${aposta.pontos} pts</td>`;

        jogosUnicos.forEach(nomeJogo => {
            const chaveJogo = sanitizarChaveFirebase(nomeJogo);
            const gabarito = resultadosOficiais[chaveJogo];
            const { display, tipo } = calcularPontuacaoPalpite(gabarito, aposta._mapaPalpites.get(chaveJogo));

            let estilo = 'color: #94a3b8;';
            if (tipo === 'exato') estilo = 'background: rgba(16, 185, 38, 0.6); color: #d1fae5; font-weight: bold;';
            else if (tipo === 'acerto') estilo = 'background: rgba(241, 245, 11, 0.5); color: #fef3c7; font-weight: bold;';
            else if (tipo === 'erro') estilo = 'background: rgba(239, 68, 68, 0.5); color: #fee2e2;';

            htmlCorpo += `<td style="${estilo}">${sanitizar(display)}</td>`;
        });

        htmlCorpo += `<td><button onclick="removerApostador('${protegerArgumentoInline(aposta.id)}', decodeURIComponent('${protegerArgumentoInline(aposta.nomeExibicao)}'))" style="background:none; border:none; cursor:pointer;">❌</button></td></tr>`;
    });

    corpoTabela.innerHTML = htmlCorpo;

    if (idAtivo) {
        const inputRecriado = document.getElementById(idAtivo);
        if (inputRecriado) inputRecriado.focus();
    }
};

// ============================================================================
// CONTROLES ADMINISTRATIVOS (AÇÕES DO USUÁRIO)
// ============================================================================

const atualizarBotaoTravaUI = (aberto) => {
    const btnTravar = document.getElementById('btn-travar');
    if (!btnTravar) return;
    if (aberto === false) {
        btnTravar.innerHTML = "🔓 Destravar Palpites";
        btnTravar.style.color = "#f87171";
    } else {
        btnTravar.innerHTML = "🔒 Travar Palpites";
        btnTravar.style.color = "#f59e0b";
    }
};

window.mudarSalaAdm = async (novaSala) => {
    state.salaAtual = novaSala;
    localStorage.setItem('adm_sala_atual', novaSala);
    carregarDadosSala();
};

window.alternarTravaBolao = async () => {
    try {
        const snapshot = await state.refs.statusAbertas.once('value');
        const novoEstado = snapshot.val() === false;
        await state.refs.statusAbertas.set(novoEstado);
        alert(`✅ Apostas ${novoEstado ? 'ABERTAS' : 'ENCERRADAS'}!`);
    } catch (error) {
        alert("Erro: " + error.message);
    }
};

window.adicionarJogadorManual = async () => {
    const inputNome = prompt("Nome do novo apostador:");
    if (!inputNome || !inputNome.trim()) return;

    try {
        const listaJogosNomes = state.listaJogosAtual.map(jogo => ({
            jogo: normalizarNomeJogo(jogo),
            palpite: "0x0"
        }));

        await state.refs.db.push({
            nome: inputNome.trim(),
            palpites: listaJogosNomes,
            dataEnvio: new Date().toLocaleString('pt-BR'),
            status: 'Pendente',
            pontos: 0
        });
        alert("✅ Adicionado com sucesso!");
    } catch (error) {
        alert("Erro: " + error.message);
    }
};

window.salvarResultadosOficiais = async () => {
    const listaJogos = state.listaJogosAtual;
    if (!listaJogos || listaJogos.length === 0) return;

    const novosResultados = {};
    for (let index = 0; index < listaJogos.length; index++) {
        const jogo = listaJogos[index];
        const input = document.getElementById(`res_${index}`);
        if (input && input.value.trim() !== '') {
            const resultado = input.value.trim().replace(/\s+/g, '').toLowerCase();
            if (!/^\d+x\d+$/.test(resultado)) {
                input.focus();
                alert('Use o formato de placar válido, por exemplo: 2x1.');
                return;
            }
            novosResultados[sanitizarChaveFirebase(jogo)] = resultado;
        }
    }

    try {
        await state.refs.resultados.set(novosResultados);
        alert("🎯 Resultados oficiais salvos! O Ranking foi atualizado.");
    } catch (error) {
        alert("Erro: " + error.message);
    }
};

window.alternarStatusPagamento = async (idUnico, statusAtual) => {
    idUnico = decodeURIComponent(idUnico);
    const novoStatus = (statusAtual === 'Pago') ? 'Pendente' : 'Pago';
    try {
        await state.refs.db.child(idUnico).update({ status: novoStatus });
    } catch (error) {
        alert("Erro: " + error.message);
    }
};

window.removerApostador = async (idUnico, nomeApostador) => {
    idUnico = decodeURIComponent(idUnico);
    if (!confirm(`Deseja remover "${nomeApostador}"?`)) return;
    try {
        await state.refs.db.child(idUnico).remove();
    } catch (error) {
        alert("Erro: " + error.message);
    }
};

window.AppAdmin = {
    resetarRodada: async () => {
        if (confirm("🚨 ATENÇÃO EXTREMA: Deseja apagar todos os palpites e resultados desta competição?")) {
            try {
                await Promise.all([
                    state.refs.db.remove(),
                    state.refs.resultados.remove()
                ]);
                alert("✅ Competição limpa com sucesso!");
            } catch (error) {
                alert("❌ Erro ao limpar: " + error.message);
            }
        }
    }
};

// ============================================================================
// SELETOR DE JOGO EM DESTAQUE
// ============================================================================

const atualizarSeletorJogosIsolados = (jogosUnicos) => {
    const selectJogo = document.getElementById('seletor-jogo-especifico');
    if (!selectJogo) return;

    const valorAntigo = selectJogo.value;
    selectJogo.innerHTML = '<option value="">Selecione um jogo</option>';

    jogosUnicos.forEach(jogo => {
        const option = document.createElement('option');
        option.value = jogo;
        option.textContent = jogo;
        if (jogo === valorAntigo) option.selected = true;
        selectJogo.appendChild(option);
    });

    if (valorAntigo && jogosUnicos.includes(valorAntigo)) {
        mudarJogoSelecionado(valorAntigo);
    } else {
        const painelDetalhes = document.getElementById('painel-jogo-detalhes');
        if (painelDetalhes) painelDetalhes.style.display = 'none';
    }
};

window.mudarJogoSelecionado = async (nomeJogo) => {
    const painelDetalhes = document.getElementById('painel-jogo-detalhes');
    const infoConfronto = document.getElementById('info-confronto-selecionado');

    if (!nomeJogo) {
        if (painelDetalhes) painelDetalhes.style.display = 'none';
        if (state.refs.jogoDestaque) {
            await state.refs.jogoDestaque.set(null);
        }
        return;
    }

    if (painelDetalhes) painelDetalhes.style.display = 'block';
    if (infoConfronto) infoConfronto.textContent = `Confronto ativo: ${nomeJogo}`;

    if (state.refs.jogoDestaque) {
        try {
            await state.refs.jogoDestaque.set(nomeJogo);
        } catch (err) {
            console.error("Erro ao enviar jogo em destaque para o ranking:", err);
        }
    }
};

window.enviarParcialJogoWhatsApp = async () => {
    const selectJogo = document.getElementById('seletor-jogo-especifico');
    const jogoSelecionado = selectJogo ? selectJogo.value : '';

    if (!jogoSelecionado) {
        alert("Selecione um jogo para enviar ao ranking!");
        return;
    }

    try {
        if (state.refs.jogoDestaque) {
            await state.refs.jogoDestaque.set(jogoSelecionado);
            alert(`✅ Jogo "${jogoSelecionado}" enviado com sucesso para o ranking!`);
        }
    } catch (error) {
        alert("❌ Erro ao enviar jogo para o ranking: " + error.message);
    }
};

// ============================================================================
// INICIALIZAÇÃO
// ============================================================================

function iniciarEscutaGlobal() {
    atualizarCaminhosFirebase();
    const select = document.getElementById('seletor-sala');
    if (select) select.value = state.salaAtual;

    state.refs.configGlobal.on('value', (snapshot) => {
        const salaDoBanco = snapshot.val();
        if (salaDoBanco && salaDoBanco !== state.salaAtual) {
            state.salaAtual = salaDoBanco;
            localStorage.setItem('adm_sala_atual', state.salaAtual);
            if (select) select.value = state.salaAtual;
            carregarDadosSala();
        }
    }, error => console.error('Falha ao escutar config global:', error));

    carregarDadosSala();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciarEscutaGlobal);
} else {
    iniciarEscutaGlobal();
}