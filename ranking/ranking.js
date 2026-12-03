// ============================================================
// RANKING BOLÃO FC - LISTA DE JOGADORES, PALPITES E PONTUAÇÃO
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
    const db = window.firebase?.database();
    if (!db) {
        console.error('Firebase não inicializado. Verifique o firebase-config.js.');
        return;
    }

    const podiumContainer = document.getElementById('podium-container');
    const tabelaClassificacaoCard = document.getElementById('tabela-classificacao-card');
    const avisoAguardandoInicio = document.getElementById('aviso-aguardando-inicio');
    const rankingLista = document.getElementById('ranking-lista');
    const badgeAtivo = document.getElementById('badge-campeonato-ativo');
    const statusAoVivo = document.getElementById('status-ao-vivo');
    const tituloTabelaCard = document.getElementById('titulo-tabela-card');
    const contadorApostadores = document.getElementById('contador-apostadores');
    const inputBuscaJogador = document.getElementById('filtro-busca-jogador');
    const botoesFiltro = document.querySelectorAll('#filtros-desempenho .filtro-btn');

    const configCampeonatoRef = db.ref('config/campeonatoAtivo');
    let salaRefAtiva = null;
    let listenerSalaAtivo = null;
    let torneioAtualId = 'copa-brasil';

    let estadoAtual = {
        listaOrdenada: [],
        jogoDestaque: null,
        rodadaIniciada: false,
        termoBusca: '',
        filtroTipo: 'todos'
    };

    inputBuscaJogador?.addEventListener('input', (e) => {
        estadoAtual.termoBusca = e.target.value.trim().toLowerCase();
        aplicarFiltrosERenderizarLista();
    });

    botoesFiltro.forEach((btn) => {
        btn.addEventListener('click', () => {
            botoesFiltro.forEach((b) => b.classList.remove('ativo'));
            btn.classList.add('ativo');
            estadoAtual.filtroTipo = btn.dataset.filtro || 'todos';
            aplicarFiltrosERenderizarLista();
        });
    });

    configCampeonatoRef.on('value', (snapshot) => {
        const valorAdm = snapshot.val();
        const campeonatoAtual = valorAdm
            ? sanitizarChaveTorneio(String(valorAdm))
            : 'copa-brasil';

        torneioAtualId = campeonatoAtual;
        atualizarCabecalhos(campeonatoAtual);
        observarDadosTorneio(campeonatoAtual);
    });

    function sanitizarChaveTorneio(texto) {
        return texto
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, '-')
            .replace(/[^a-z0-9\-]/g, '');
    }

    function sanitizarChaveFirebase(chave) {
        if (!chave) return 'jogo_invalido';
        return String(chave).replace(/[.#$/\[\]]/g, '').trim();
    }

    function normalizarNomeJogo(nome) {
        if (!nome) return '';
        return String(nome)
            .trim()
            .replace(/Athletico-PR|Atlético-PR/gi, 'Atletico-PR')
            .replace(/\s+/g, ' ');
    }

    function normalizarChaveComparacao(valor) {
        return sanitizarChaveFirebase(normalizarNomeJogo(valor))
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]/g, '');
    }

    function escapeHTML(valor) {
        return String(valor ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function piscarIndicadorAoVivo() {
        if (!statusAoVivo) return;
        statusAoVivo.classList.add('atualizado');
        window.setTimeout(() => {
            statusAoVivo.classList.remove('atualizado');
        }, 700);
    }

    function obterTagEstadoJogo(placarRes) {
        if (!placarRes) {
            return `<span class="jogo-rolando-tag aguardando">AGUARDANDO</span>`;
        }
        return `<span class="jogo-rolando-tag em-jogo">EM JOGO · ${escapeHTML(placarRes.formatado)}</span>`;
    }

    function obterJogoRolandoTexto(jogoDestaque, jogosConfigurados, resultadosOficiais) {
        let nomeJogo = '';

        if (jogoDestaque && typeof jogoDestaque === 'object') {
            nomeJogo = jogoDestaque.nome || jogoDestaque.titulo || jogoDestaque.partida || jogoDestaque.jogo || '';
        } else if (typeof jogoDestaque === 'string') {
            nomeJogo = jogoDestaque.trim();
        }

        if (!nomeJogo && jogosConfigurados && typeof jogosConfigurados === 'object') {
            const jogoEmAndamento = Object.values(jogosConfigurados).find((info) => {
                if (!info || typeof info !== 'object') return false;
                return info.emAndamento === true || info.aoVivo === true || info.status === 'ao_vivo';
            });
            if (jogoEmAndamento) {
                nomeJogo = jogoEmAndamento.nome || jogoEmAndamento.titulo || jogoEmAndamento.partida || '';
            }
        }

        if (!nomeJogo) return '';

        const jogoInfo = localizarJogoConfig(nomeJogo, nomeJogo, jogosConfigurados);
        const nomeDisplay = jogoInfo.nome || jogoInfo.titulo || jogoInfo.partida || nomeJogo;
        const resBruto = localizarResultadoOficial(nomeJogo, nomeJogo, nomeDisplay, resultadosOficiais);
        const placarRes = parsePlacar(extrairTextoPlacar(resBruto));

        return `${escapeHTML(nomeDisplay)} ${obterTagEstadoJogo(placarRes)}`;
    }

    function atualizarCabecalhos(torneioId, jogoDestaque = null, jogosConfigurados = {}, resultadosOficiais = {}) {
        const nomeFormatado = torneioId.replace(/-/g, ' ').toUpperCase();
        if (badgeAtivo) badgeAtivo.textContent = `TORNEIO ATIVO: ${nomeFormatado}`;
        if (tituloTabelaCard) {
            const infoJogoRolando = obterJogoRolandoTexto(jogoDestaque, jogosConfigurados, resultadosOficiais);
            if (infoJogoRolando) {
                tituloTabelaCard.innerHTML = infoJogoRolando;
            } else {
                tituloTabelaCard.textContent = `Jogadores na Rodada - ${nomeFormatado}`;
            }
        }
    }

    function atualizarContador(exibidos, total) {
        if (!contadorApostadores) return;
        if (exibidos !== total) {
            contadorApostadores.textContent = `${exibidos} de ${total} jogadores`;
            return;
        }
        contadorApostadores.textContent = total === 1 ? '1 jogador' : `${total} jogadores`;
    }

    function observarDadosTorneio(torneioId) {
        if (salaRefAtiva && listenerSalaAtivo) {
            salaRefAtiva.off('value', listenerSalaAtivo);
        }

        salaRefAtiva = db.ref(`salas/${torneioId}`);
        listenerSalaAtivo = (snap) => {
            const dadosSala = snap.val() || {};
            const apostadoresRaw = dadosSala.apostadores || {};
            const resultadosOficiais = dadosSala.resultados || {};
            const jogosConfigurados = dadosSala.jogos || {};
            const jogoDestaque = dadosSala.config?.jogoDestaque || null;

            atualizarCabecalhos(torneioId, jogoDestaque, jogosConfigurados, resultadosOficiais);
            piscarIndicadorAoVivo();
            processarEExibirRanking(apostadoresRaw, resultadosOficiais, jogosConfigurados, jogoDestaque);
        };

        salaRefAtiva.on('value', listenerSalaAtivo);
    }

    function extrairTextoPlacar(valorObjOuStr) {
        if (valorObjOuStr === null || valorObjOuStr === undefined) return '';

        if (typeof valorObjOuStr === 'string' || typeof valorObjOuStr === 'number') {
            return String(valorObjOuStr).trim();
        }

        if (typeof valorObjOuStr === 'object') {
            if (valorObjOuStr.finalizado === false || valorObjOuStr.encerrado === false) {
                return '';
            }
            if (valorObjOuStr.palpite !== undefined && valorObjOuStr.palpite !== null) {
                return String(valorObjOuStr.palpite).trim();
            }
            if (valorObjOuStr.resultado !== undefined && valorObjOuStr.resultado !== null) {
                return String(valorObjOuStr.resultado).trim();
            }
            if (valorObjOuStr.placar !== undefined && valorObjOuStr.placar !== null) {
                return String(valorObjOuStr.placar).trim();
            }

            const gA = valorObjOuStr.golsA ?? valorObjOuStr.timeA ?? valorObjOuStr.placarA ?? valorObjOuStr.golsCasa;
            const gB = valorObjOuStr.golsB ?? valorObjOuStr.timeB ?? valorObjOuStr.placarB ?? valorObjOuStr.golsVisitante;

            if (
                gA !== undefined && gA !== null && String(gA).trim() !== '' &&
                gB !== undefined && gB !== null && String(gB).trim() !== ''
            ) {
                return `${String(gA).trim()} x ${String(gB).trim()}`;
            }
        }

        return '';
    }

    function parsePlacar(texto) {
        const limpo = String(texto ?? '').trim();
        if (!limpo) return null;

        const match = limpo.match(/^(\d+)\s*[xX×-]\s*(\d+)$/);
        if (!match) return null;

        const a = Number(match[1]);
        const b = Number(match[2]);
        if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) {
            return null;
        }

        return { a, b, formatado: `${a} x ${b}` };
    }

    function localizarJogoConfig(jogoId, nomeJogoRef, jogosConfigurados) {
        if (!jogosConfigurados || typeof jogosConfigurados !== 'object') return {};
        if (jogosConfigurados[jogoId]) return jogosConfigurados[jogoId];

        const chaveSanitizada = sanitizarChaveFirebase(normalizarNomeJogo(nomeJogoRef));
        if (jogosConfigurados[chaveSanitizada]) return jogosConfigurados[chaveSanitizada];

        const alvo = normalizarNomeJogo(nomeJogoRef).toLowerCase();
        const encontrada = Object.values(jogosConfigurados).find((info) => {
            if (!info || typeof info !== 'object') return false;
            const rotulo = normalizarNomeJogo(info.nome || info.titulo || info.partida || '').toLowerCase();
            return rotulo && rotulo === alvo;
        });

        return encontrada || {};
    }

    function localizarResultadoOficial(jogoId, nomeJogoRef, nomeJogoDisplay, resultadosOficiais) {
        if (!resultadosOficiais || typeof resultadosOficiais !== 'object') return null;

        const candidatosChave = [
            jogoId,
            sanitizarChaveFirebase(normalizarNomeJogo(jogoId)),
            sanitizarChaveFirebase(normalizarNomeJogo(nomeJogoRef)),
            sanitizarChaveFirebase(normalizarNomeJogo(nomeJogoDisplay))
        ].filter(Boolean);

        for (const chave of candidatosChave) {
            if (resultadosOficiais[chave] !== undefined && resultadosOficiais[chave] !== null) {
                return resultadosOficiais[chave];
            }
        }

        const alvosNorm = new Set(
            [jogoId, nomeJogoRef, nomeJogoDisplay]
                .map(normalizarChaveComparacao)
                .filter(Boolean)
        );

        for (const [chaveRes, valRes] of Object.entries(resultadosOficiais)) {
            if (alvosNorm.has(normalizarChaveComparacao(chaveRes))) {
                return valRes;
            }
            if (valRes && typeof valRes === 'object') {
                const nomeNoObjeto = valRes.jogo || valRes.jogoId || valRes.partida || valRes.nome || '';
                if (nomeNoObjeto && alvosNorm.has(normalizarChaveComparacao(nomeNoObjeto))) {
                    return valRes;
                }
            }
        }

        return null;
    }

    function mapearPalpiteRegistrado(itemP, jogosConfigurados) {
        const { jogoId, dadosPalpite } = itemP;
        const nomeJogoRef = typeof dadosPalpite === 'object' && dadosPalpite !== null
            ? (dadosPalpite.jogo || dadosPalpite.jogoId || jogoId)
            : jogoId;

        const jogoInfo = localizarJogoConfig(jogoId, nomeJogoRef, jogosConfigurados);
        const nomeJogoDisplay = jogoInfo.nome || jogoInfo.titulo || jogoInfo.partida || nomeJogoRef;
        const placarPalpite = parsePlacar(extrairTextoPlacar(dadosPalpite));

        return {
            jogoId,
            nomeJogoRef,
            nomeJogoDisplay,
            palpiteFormatado: placarPalpite ? placarPalpite.formatado : '—'
        };
    }

    function avaliarItemOficial(itemP, resultadosOficiais, jogosConfigurados) {
        const { jogoId, dadosPalpite } = itemP;
        const nomeJogoRef = typeof dadosPalpite === 'object' && dadosPalpite !== null
            ? (dadosPalpite.jogo || dadosPalpite.jogoId || jogoId)
            : jogoId;

        const jogoInfo = localizarJogoConfig(jogoId, nomeJogoRef, jogosConfigurados);
        const nomeJogoDisplay = jogoInfo.nome || jogoInfo.titulo || jogoInfo.partida || nomeJogoRef;

        const gabaritoBruto = localizarResultadoOficial(jogoId, nomeJogoRef, nomeJogoDisplay, resultadosOficiais);
        const placarGabarito = parsePlacar(extrairTextoPlacar(gabaritoBruto));

        if (!placarGabarito) return null;

        const placarPalpite = parsePlacar(extrairTextoPlacar(dadosPalpite));
        const palpiteFormatado = placarPalpite ? placarPalpite.formatado : '—';

        if (!placarPalpite) {
            return {
                jogoId,
                nomeJogoRef,
                nomeJogoDisplay,
                palpiteFormatado,
                gabaritoFormatado: placarGabarito.formatado,
                pontos: 0,
                tipo: 'erro'
            };
        }

        if (placarPalpite.a === placarGabarito.a && placarPalpite.b === placarGabarito.b) {
            return {
                jogoId,
                nomeJogoRef,
                nomeJogoDisplay,
                palpiteFormatado,
                gabaritoFormatado: placarGabarito.formatado,
                pontos: 15,
                tipo: 'exato'
            };
        }

        const difPalpite = placarPalpite.a - placarPalpite.b;
        const difGabarito = placarGabarito.a - placarGabarito.b;
        const acertouVencedor = (difPalpite > 0 && difGabarito > 0) || (difPalpite < 0 && difGabarito < 0);
        const acertouEmpate = difPalpite === 0 && difGabarito === 0;

        if (acertouVencedor || acertouEmpate) {
            return {
                jogoId,
                nomeJogoRef,
                nomeJogoDisplay,
                palpiteFormatado,
                gabaritoFormatado: placarGabarito.formatado,
                pontos: 5,
                tipo: 'acerto'
            };
        }

        return {
            jogoId,
            nomeJogoRef,
            nomeJogoDisplay,
            palpiteFormatado,
            gabaritoFormatado: placarGabarito.formatado,
            pontos: 0,
            tipo: 'erro'
        };
    }

    function existeResultadoOficialValido(resultadosOficiais) {
        if (!resultadosOficiais || typeof resultadosOficiais !== 'object') return false;
        return Object.values(resultadosOficiais).some((val) => Boolean(parsePlacar(extrairTextoPlacar(val))));
    }

    function calcularVariacoesPosicao(listaOrdenada, rodadaIniciada) {
        if (!rodadaIniciada || listaOrdenada.length === 0) return;

        const storageKey = `bolao_fc_posicoes_${torneioAtualId}`;
        let historicoSalvo = {};
        try {
            historicoSalvo = JSON.parse(localStorage.getItem(storageKey) || '{}');
        } catch {
            historicoSalvo = {};
        }

        const assinaturaAtual = listaOrdenada.map((a) => `${a.id}:${a.pontos ?? 0}`).join('|');
        const assinaturaAnterior = historicoSalvo.assinatura || '';
        const mapaAnterior = historicoSalvo.posicoes || {};
        const mapaAtual = {};

        listaOrdenada.forEach((apostador, idx) => {
            const posAtual = idx + 1;
            mapaAtual[apostador.id] = posAtual;

            if (Object.keys(mapaAnterior).length === 0 || assinaturaAtual === assinaturaAnterior) {
                apostador.deltaPosicao = 0;
            } else if (mapaAnterior[apostador.id] !== undefined) {
                apostador.deltaPosicao = mapaAnterior[apostador.id] - posAtual;
            } else {
                apostador.deltaPosicao = 0;
            }
        });

        if (assinaturaAtual !== assinaturaAnterior) {
            try {
                localStorage.setItem(storageKey, JSON.stringify({
                    assinatura: assinaturaAtual,
                    posicoes: mapaAtual
                }));
            } catch {
                // Ignora caso o navegador bloqueie storage
            }
        }
    }

    function marcarEmpatesPontuacao(listaOrdenada, rodadaIniciada) {
        if (!rodadaIniciada) return;
        const contagemPontos = {};
        listaOrdenada.forEach((a) => {
            const pts = a.pontos ?? 0;
            contagemPontos[pts] = (contagemPontos[pts] || 0) + 1;
        });

        listaOrdenada.forEach((a) => {
            const pts = a.pontos ?? 0;
            a.empatado = (contagemPontos[pts] || 0) > 1;
        });
    }

    function processarEExibirRanking(apostadoresRaw, resultadosOficiais, jogosConfigurados, jogoDestaque) {
        const rodadaIniciada = existeResultadoOficialValido(resultadosOficiais);
        const chavesReservadas = new Set(['config', 'resultados', 'status', 'jogos']);
        const listaApostadores = [];

        if (apostadoresRaw && typeof apostadoresRaw === 'object') {
            Object.keys(apostadoresRaw).forEach((key) => {
                if (chavesReservadas.has(key)) return;

                const item = apostadoresRaw[key];
                if (!item || typeof item !== 'object') return;

                try {
                    const nomeUser = String(item.nome_jogador || item.nome || item.usuario || key).trim();
                    const palpitesUser = item.palpites || {};
                    const listaBruta = [];

                    if (Array.isArray(palpitesUser)) {
                        palpitesUser.forEach((p, idx) => {
                            if (p !== null && p !== undefined) {
                                listaBruta.push({ jogoId: p.jogoId || p.jogo || idx, dadosPalpite: p });
                            }
                        });
                    } else if (typeof palpitesUser === 'object') {
                        Object.keys(palpitesUser).forEach((jogoId) => {
                            listaBruta.push({ jogoId, dadosPalpite: palpitesUser[jogoId] });
                        });
                    }

                    const palpitesRegistrados = listaBruta.map((itemP) =>
                        mapearPalpiteRegistrado(itemP, jogosConfigurados)
                    );

                    const resultadosAvaliados = rodadaIniciada
                        ? listaBruta
                            .map((itemP) => avaliarItemOficial(itemP, resultadosOficiais, jogosConfigurados))
                            .filter(Boolean)
                        : [];

                    const pontosCalculados = rodadaIniciada
                        ? resultadosAvaliados.reduce((total, p) => total + p.pontos, 0)
                        : null;

                    const resumo = {
                        exatos: resultadosAvaliados.filter((r) => r.tipo === 'exato').length,
                        acertos: resultadosAvaliados.filter((r) => r.tipo === 'acerto').length,
                        erros: resultadosAvaliados.filter((r) => r.tipo === 'erro').length
                    };

                    listaApostadores.push({
                        id: key,
                        nome: nomeUser,
                        pontos: pontosCalculados,
                        palpitesRegistrados,
                        resultadosAvaliados,
                        resumo,
                        deltaPosicao: 0,
                        empatado: false
                    });
                } catch (err) {
                    console.warn(`Erro ao processar jogador "${key}":`, err);
                }
            });
        }

        tabelaClassificacaoCard?.classList.remove('oculto');
        avisoAguardandoInicio?.classList.toggle('oculto', listaApostadores.length > 0);
        podiumContainer?.classList.toggle('oculto', !rodadaIniciada || listaApostadores.length === 0);

        if (listaApostadores.length === 0) {
            atualizarContador(0, 0);
            if (podiumContainer) podiumContainer.innerHTML = '';
            if (rankingLista) {
                rankingLista.innerHTML = `<div class="estado-vazio">Nenhum jogador na rodada ainda.</div>`;
            }
            return;
        }

        if (rodadaIniciada) {
            listaApostadores.sort((a, b) => {
                if ((b.pontos ?? 0) !== (a.pontos ?? 0)) return (b.pontos ?? 0) - (a.pontos ?? 0);
                if (b.resumo.exatos !== a.resumo.exatos) return b.resumo.exatos - a.resumo.exatos;
                return a.nome.localeCompare(b.nome, 'pt-BR');
            });

            calcularVariacoesPosicao(listaApostadores, rodadaIniciada);
            marcarEmpatesPontuacao(listaApostadores, rodadaIniciada);
            renderizarPodium(listaApostadores.slice(0, 3));
        } else {
            listaApostadores.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
            if (podiumContainer) podiumContainer.innerHTML = '';
        }

        listaApostadores.forEach((apostador, idx) => {
            apostador.posicaoGeral = idx + 1;
        });

        estadoAtual.listaOrdenada = listaApostadores;
        estadoAtual.jogoDestaque = jogoDestaque;
        estadoAtual.rodadaIniciada = rodadaIniciada;

        aplicarFiltrosERenderizarLista();
    }

    function aplicarFiltrosERenderizarLista() {
        const { listaOrdenada, jogoDestaque, rodadaIniciada, termoBusca, filtroTipo } = estadoAtual;

        const filtrada = listaOrdenada.filter((apostador) => {
            const bateNome = !termoBusca || apostador.nome.toLowerCase().includes(termoBusca);
            if (!bateNome) return false;

            if (!rodadaIniciada || filtroTipo === 'todos') return true;
            if (filtroTipo === 'exato') return apostador.resumo.exatos > 0;
            if (filtroTipo === 'acerto') return apostador.resumo.acertos > 0;
            return true;
        });

        atualizarContador(filtrada.length, listaOrdenada.length);
        renderizarListaParticipantes(filtrada, jogoDestaque, rodadaIniciada);
    }

    function renderizarPodium(top3) {
        if (!podiumContainer) return;
        podiumContainer.innerHTML = '';
        podiumContainer.classList.remove('podium-parcial', 'podium-cols-1', 'podium-cols-2');

        if (top3.length === 0) return;
        if (top3.length < 3) {
            podiumContainer.classList.add('podium-parcial', `podium-cols-${top3.length}`);
        }

        const classesPosicao = ['primeiro', 'segundo', 'terceiro'];
        const rotulosPosicao = ['1º LUGAR', '2º LUGAR', '3º LUGAR'];

        top3.forEach((apostador, index) => {
            const card = document.createElement('div');
            card.className = `podium-card ${classesPosicao[index] || ''}`;
            const nomeSeguro = escapeHTML(apostador.nome);
            const tagEmpate = apostador.empatado
                ? `<span class="podium-empate-tag">Empate</span>`
                : '';

            card.innerHTML = `
                <span class="posicao-badge">${rotulosPosicao[index]}</span>
                <span class="podium-nome" title="${nomeSeguro}">${nomeSeguro}</span>
                ${tagEmpate}
                <div class="podium-score-box">
                    <div class="podium-pontos">${apostador.pontos ?? 0}</div>
                    <div class="podium-pontos-label">pontos</div>
                </div>
            `;
            podiumContainer.appendChild(card);
        });
    }

    function renderizarDeltaHTML(delta) {
        if (!delta) {
            return `<span class="pos-delta manteve" title="Posição mantida">•</span>`;
        }
        if (delta > 0) {
            return `<span class="pos-delta subiu" title="Subiu ${delta} posição(ões)">▲${delta}</span>`;
        }
        const queda = Math.abs(delta);
        return `<span class="pos-delta caiu" title="Caiu ${queda} posição(ões)">▼${queda}</span>`;
    }

    function renderizarListaParticipantes(lista, jogoDestaque, rodadaIniciada) {
        if (!rankingLista) return;
        rankingLista.innerHTML = '';

        if (lista.length === 0) {
            rankingLista.innerHTML = `<div class="estado-vazio">Nenhum jogador encontrado para esse filtro.</div>`;
            return;
        }

        const destaqueNormalizado = jogoDestaque ? normalizarChaveComparacao(jogoDestaque) : null;

        lista.forEach((apostador) => {
            try {
                const posicao = apostador.posicaoGeral;
                const itemElement = document.createElement('div');
                const classePosicao = rodadaIniciada && posicao <= 3 ? ` pos-${posicao}` : '';
                itemElement.className = `ranking-item-container${classePosicao}`;

                const colunaEsquerda = rodadaIniciada
                    ? `
                        <span class="ranking-pos">${posicao}º</span>
                        ${renderizarDeltaHTML(apostador.deltaPosicao)}
                    `
                    : `<span class="ranking-pos">•</span>`;

                const badgeEmpate = rodadaIniciada && apostador.empatado
                    ? `<span class="empate-pill">Empate</span>`
                    : '';

                const colunaDireita = rodadaIniciada
                    ? `
                        <div class="ranking-pontos-container">
                            <div class="ranking-pontos">${apostador.pontos ?? 0}</div>
                            <div class="ranking-pontos-legenda">pts ▾</div>
                        </div>
                    `
                    : `
                        <div class="ranking-pontos-container">
                            <div class="ranking-pontos-legenda">Palpites ▾</div>
                        </div>
                    `;

                let htmlDetalhes = '';

                if (rodadaIniciada) {
                    let itensFiltrados = apostador.resultadosAvaliados || [];
                    if (destaqueNormalizado) {
                        itensFiltrados = itensFiltrados.filter((p) =>
                            normalizarChaveComparacao(p.nomeJogoDisplay) === destaqueNormalizado ||
                            normalizarChaveComparacao(p.nomeJogoRef) === destaqueNormalizado ||
                            normalizarChaveComparacao(p.jogoId) === destaqueNormalizado
                        );
                    }

                    const barraResumo = `
                        <div class="resumo-jogador-bar">
                            <span class="resumo-chip exato">${apostador.resumo?.exatos ?? 0} exato(s)</span>
                            <span class="resumo-chip acerto">${apostador.resumo?.acertos ?? 0} acerto(s)</span>
                            <span class="resumo-chip erro">${apostador.resumo?.erros ?? 0} erro(s)</span>
                        </div>
                    `;

                    if (itensFiltrados.length === 0) {
                        htmlDetalhes = `${barraResumo}<div class="sem-palpites">Nenhum resultado oficial registrado para este filtro.</div>`;
                    } else {
                        const cardsHTML = itensFiltrados.map((p) => `
                            <div class="palpite-card-mini palpite-${p.tipo}">
                                <div class="mini-jogo-info">
                                    <span class="mini-jogo-nome">${escapeHTML(p.nomeJogoDisplay)}</span>
                                    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                                        <span class="badge-resultado">Palpite: <strong>${escapeHTML(p.palpiteFormatado)}</strong></span>
                                        <span class="badge-resultado">Oficial: <strong>${escapeHTML(p.gabaritoFormatado)}</strong></span>
                                    </div>
                                </div>
                                <span class="mini-pts-tag">+${p.pontos} pts</span>
                            </div>
                        `).join('');

                        htmlDetalhes = `${barraResumo}<div class="detalhes-palpites-grid">${cardsHTML}</div>`;
                    }
                } else {
                    let palpitesFiltrados = apostador.palpitesRegistrados || [];
                    if (destaqueNormalizado) {
                        palpitesFiltrados = palpitesFiltrados.filter((p) =>
                            normalizarChaveComparacao(p.nomeJogoDisplay) === destaqueNormalizado ||
                            normalizarChaveComparacao(p.nomeJogoRef) === destaqueNormalizado ||
                            normalizarChaveComparacao(p.jogoId) === destaqueNormalizado
                        );
                    }

                    if (palpitesFiltrados.length === 0) {
                        htmlDetalhes = `<div class="sem-palpites">Nenhum palpite registrado para este filtro.</div>`;
                    } else {
                        const cardsHTML = palpitesFiltrados.map((p) => `
                            <div class="palpite-card-mini">
                                <div class="mini-jogo-info">
                                    <span class="mini-jogo-nome">${escapeHTML(p.nomeJogoDisplay)}</span>
                                    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                                        <span class="badge-resultado">Palpite: <strong>${escapeHTML(p.palpiteFormatado)}</strong></span>
                                    </div>
                                </div>
                                <span class="mini-pts-tag">Aguardando</span>
                            </div>
                        `).join('');

                        htmlDetalhes = `<div class="detalhes-palpites-grid">${cardsHTML}</div>`;
                    }
                }

                itemElement.innerHTML = `
                    <div class="ranking-item" role="button" tabindex="0" aria-expanded="false">
                        <div class="ranking-info-esq">
                            ${colunaEsquerda}
                            <div class="ranking-nome-bloco">
                                <span class="ranking-nome">${escapeHTML(apostador.nome)}</span>
                                ${badgeEmpate}
                            </div>
                        </div>
                        ${colunaDireita}
                    </div>
                    <div class="ranking-detalhes-expansivel">${htmlDetalhes}</div>
                `;

                const linhaClicavel = itemElement.querySelector('.ranking-item');
                const alternarGaveta = () => {
                    const aberto = itemElement.classList.toggle('ativo');
                    linhaClicavel?.setAttribute('aria-expanded', aberto ? 'true' : 'false');
                };

                linhaClicavel?.addEventListener('click', alternarGaveta);
                linhaClicavel?.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        alternarGaveta();
                    }
                });

                rankingLista.appendChild(itemElement);
            } catch (err) {
                console.warn(`Erro ao renderizar linha de "${apostador?.nome}":`, err);
            }
        });
    }
});