// ============================================================
// APP DE PALPITES - BRASILEIRÃO (CONTROLE PELO PAINEL ADM)
// ============================================================

const GOLS_MIN = 0;
const GOLS_MAX = 20;
const SALA_PATH = 'salas/brasileirao_atual';
const ESCUDOS_PATH = '../../assets/Escudos/';

document.addEventListener('DOMContentLoaded', () => {
    // Lógica do Botão Copiar Chave Pix (CPF oculto na tela)
    const btnCopiarPix = document.getElementById('btn-copiar-pix');
    const pixFeedback = document.getElementById('pix-feedback');

    if (btnCopiarPix) {
        btnCopiarPix.addEventListener('click', () => {
            const chavePix = (btnCopiarPix.dataset.pix || '').trim();
            if (!chavePix) return;

            navigator.clipboard.writeText(chavePix).then(() => {
                if (pixFeedback) {
                    pixFeedback.textContent = '✓ Chave Pix copiada!';
                    setTimeout(() => {
                        if (pixFeedback.textContent === '✓ Chave Pix copiada!') {
                            pixFeedback.textContent = '';
                        }
                    }, 3000);
                }
            }).catch((err) => {
                console.error('Erro ao copiar chave Pix:', err);
                if (pixFeedback) {
                    pixFeedback.textContent = 'Não foi possível copiar automaticamente.';
                }
            });
        });
    }

    // Controle de Tema Claro / Escuro (padrão escuro de barzinho)
    const btnTema = document.getElementById('btn-tema');
    const temaIcone = document.getElementById('tema-icone');
    const temaTexto = document.getElementById('tema-texto');

    function aplicarTema(escuro) {
        document.body.classList.toggle('dark-theme', escuro);
        if (temaIcone) temaIcone.textContent = escuro ? '☀️' : '🌙';
        if (temaTexto) temaTexto.textContent = escuro ? 'Modo Claro' : 'Modo Escuro';
    }

    const temaSalvo = localStorage.getItem('bolao_brasileirao_tema');
    aplicarTema(temaSalvo === null ? true : temaSalvo === 'dark');

    if (btnTema) {
        btnTema.addEventListener('click', () => {
            const ativarEscuro = !document.body.classList.contains('dark-theme');
            aplicarTema(ativarEscuro);
            localStorage.setItem('bolao_brasileirao_tema', ativarEscuro ? 'dark' : 'light');
        });
    }

    const db = window.firebase?.database();
    const dbRef = db ? db.ref(`${SALA_PATH}/apostadores`) : null;
    const jogosRef = db ? db.ref(`${SALA_PATH}/jogos`) : null;
    const statusRef = db ? db.ref(`${SALA_PATH}/config/apostas_abertas`) : null;

    const btnEnviar = document.getElementById('btn-enviar');
    const inputNome = document.getElementById('nome-apostador');
    const elementoStatus = document.getElementById('mensagem-status');
    const listaJogosEl = document.getElementById('lista-jogos');

    let timeoutStatus = null;
    let apostasAbertasAdm = false;

    function obterCardsConfronto() {
        return Array.from(document.querySelectorAll('.card-confronto'));
    }

    function obterInputsPlacar() {
        return Array.from(document.querySelectorAll('.palpite-input'));
    }

    function temJogosDisponiveis() {
        return obterCardsConfronto().length > 0;
    }

    function atualizarClassePreenchido(input) {
        input.classList.toggle('preenchido', input.value.trim() !== '');
    }

    function bindInputsPlacar() {
        obterInputsPlacar().forEach((input) => {
            atualizarClassePreenchido(input);
            input.addEventListener('input', () => atualizarClassePreenchido(input));
        });
    }

    bindInputsPlacar();

    function mostrarMensagem(texto, tipo = 'info') {
        if (!elementoStatus) return;

        if (timeoutStatus) {
            clearTimeout(timeoutStatus);
            timeoutStatus = null;
        }

        elementoStatus.textContent = texto;
        if (tipo === 'erro') {
            elementoStatus.style.color = '#f87171';
        } else if (tipo === 'sucesso') {
            elementoStatus.style.color = '#34d399';
        } else {
            elementoStatus.style.color = '#e5e7eb';
        }

        if (tipo !== 'info') {
            timeoutStatus = setTimeout(() => {
                if (elementoStatus.textContent === texto) {
                    elementoStatus.textContent = '';
                }
            }, 5000);
        }
    }

    function sanitizarNome(nome) {
        const base = String(nome ?? '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]/g, '_')
            .replace(/^_+|_+$/g, '');

        return 'usuario_' + (base || 'apostador');
    }

    function slugTime(nomeTime) {
        const normalizado = String(nomeTime ?? '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim();

        const mapa = {
            'athletico': 'atletico-paranaense',
            'athletico-pr': 'atletico-paranaense',
            'atletico-pr': 'atletico-paranaense',
            'atletico-mg': 'atletico-mg',
            'atletico mineiro': 'atletico-mg',
            'bragantino': 'red-bull',
            'red bull bragantino': 'red-bull',
            'rb bragantino': 'red-bull',
            'sao paulo': 'sao-paulo'
        };

        if (mapa[normalizado]) return mapa[normalizado];

        return normalizado
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '') || 'trofeu';
    }

    function montarCardAguardando() {
        if (!listaJogosEl) return;
        listaJogosEl.innerHTML = `
            <div class="card-aguardando" role="status">
                <span class="icone-balcao" aria-hidden="true">🍻🎄⚽</span>
                <h2 class="titulo-aguardando">Esperando os jogos da rodada</h2>
                <p class="texto-aguardando">
                    As luzes do bar já estão acesas e a rodada tá no clima, mas os confrontos ainda não saíram no quadro. Assim que abrir, já dá pra soltar seu palpite!
                </p>
            </div>
        `;
    }

    function renderizarJogos(jogosDados) {
        if (!listaJogosEl) return;

        if (!jogosDados) {
            if (!temJogosDisponiveis()) {
                montarCardAguardando();
            }
            atualizarEstadoInterface(apostasAbertasAdm);
            return;
        }

        const lista = Array.isArray(jogosDados)
            ? jogosDados.filter(Boolean)
            : Object.entries(jogosDados).map(([id, item]) => ({ id, ...item }));

        if (lista.length === 0) {
            montarCardAguardando();
            atualizarEstadoInterface(apostasAbertasAdm);
            return;
        }

        listaJogosEl.innerHTML = '';

        lista.forEach((jogo, idx) => {
            const timeA = jogo.timeA || jogo.casa || jogo.mandante || 'Time A';
            const timeB = jogo.timeB || jogo.fora || jogo.visitante || 'Time B';
            const nomeJogo = jogo.jogo || jogo.nome || `${timeA} x ${timeB}`;
            const jogoId = String(jogo.id || `jogo_${idx + 1}`);
            const dataInfo = jogo.data || jogo.horario || jogo.rodada || 'Rodada Atual';

            const escudoA = jogo.escudoA
                ? `${ESCUDOS_PATH}${String(jogo.escudoA).replace(/^.*Escudos\//i, '')}`
                : `${ESCUDOS_PATH}${slugTime(timeA)}.png`;

            const escudoB = jogo.escudoB
                ? `${ESCUDOS_PATH}${String(jogo.escudoB).replace(/^.*Escudos\//i, '')}`
                : `${ESCUDOS_PATH}${slugTime(timeB)}.png`;

            const card = document.createElement('article');
            card.className = 'card-confronto';
            card.setAttribute('data-jogo-id', jogoId);
            card.setAttribute('data-nome-jogo', nomeJogo);

            card.innerHTML = `
                <div class="card-topo-info">
                    <span class="data-badge">${dataInfo}</span>
                </div>
                <div class="card-corpo-confronto">
                    <div class="team-group">
                        <img src="${escudoA}" alt="${timeA}" class="team-logo-img" onerror="this.src='${ESCUDOS_PATH}trofeu.png'">
                        <span class="team-name" title="${timeA}">${timeA}</span>
                    </div>

                    <div class="placar-box">
                        <input type="number" inputmode="numeric" min="${GOLS_MIN}" max="${GOLS_MAX}" class="palpite-input" data-time="A" aria-label="Gols ${timeA}" placeholder="-">
                        <span class="vs-confronto">X</span>
                        <input type="number" inputmode="numeric" min="${GOLS_MIN}" max="${GOLS_MAX}" class="palpite-input" data-time="B" aria-label="Gols ${timeB}" placeholder="-">
                    </div>

                    <div class="team-group">
                        <img src="${escudoB}" alt="${timeB}" class="team-logo-img" onerror="this.src='${ESCUDOS_PATH}trofeu.png'">
                        <span class="team-name" title="${timeB}">${timeB}</span>
                    </div>
                </div>
            `;

            listaJogosEl.appendChild(card);
        });

        bindInputsPlacar();
        atualizarEstadoInterface(apostasAbertasAdm);
        if (inputNome && inputNome.value.trim()) {
            carregarPalpitesUsuario();
        }
    }

    function aplicarTrava(travado, textoBotao, classeBotao = '') {
        const campos = [...obterInputsPlacar(), inputNome].filter(Boolean);
        campos.forEach((campo) => {
            campo.disabled = travado;
        });

        if (btnEnviar) {
            btnEnviar.disabled = travado;
            btnEnviar.innerText = textoBotao;
            btnEnviar.classList.remove('encerrado', 'aguardando');
            if (travado && classeBotao) {
                btnEnviar.classList.add(classeBotao);
            }
        }
    }

    function atualizarEstadoInterface(abertas) {
        apostasAbertasAdm = abertas;

        if (!abertas) {
            aplicarTrava(true, 'APOSTAS ENCERRADAS', 'encerrado');
            mostrarMensagem('As apostas estão fechadas pelo administrador.', 'info');
            return;
        }

        if (!temJogosDisponiveis()) {
            aplicarTrava(true, 'AGUARDANDO JOGOS', 'aguardando');
            mostrarMensagem('Aguardando a definição dos jogos da rodada.', 'info');
            return;
        }

        aplicarTrava(false, 'ENVIAR PALPITES');
        if (elementoStatus && (
            elementoStatus.textContent === 'As apostas estão fechadas pelo administrador.' ||
            elementoStatus.textContent === 'Aguardando a definição dos jogos da rodada.'
        )) {
            elementoStatus.textContent = '';
        }
    }

    function carregarPalpitesUsuario() {
        if (!inputNome || !dbRef || !temJogosDisponiveis()) return;
        const nomeApostador = inputNome.value.trim();
        if (!nomeApostador) return;

        const userId = sanitizarNome(nomeApostador);
        const cardsConfronto = obterCardsConfronto();

        dbRef.child(userId).once('value')
            .then((snapshot) => {
                const dados = snapshot.val();
                if (!dados || !Array.isArray(dados.palpites)) return;

                let carregouAlgum = false;

                dados.palpites.forEach((p) => {
                    if (!p || !p.jogo || p.palpite === undefined || p.palpite === null) return;

                    const card = cardsConfronto.find(
                        (c) => c.getAttribute('data-nome-jogo') === p.jogo || c.getAttribute('data-jogo-id') === p.jogo
                    );
                    if (!card) return;

                    const partes = String(p.palpite).split(/x/i);
                    if (partes.length !== 2) return;

                    const valA = partes[0].trim();
                    const valB = partes[1].trim();
                    const inputA = card.querySelector('input[data-time="A"]');
                    const inputB = card.querySelector('input[data-time="B"]');

                    if (inputA && valA !== '') {
                        inputA.value = valA;
                        atualizarClassePreenchido(inputA);
                        carregouAlgum = true;
                    }
                    if (inputB && valB !== '') {
                        inputB.value = valB;
                        atualizarClassePreenchido(inputB);
                        carregouAlgum = true;
                    }
                });

                if (carregouAlgum) {
                    mostrarMensagem('Palpites anteriores carregados com sucesso!', 'sucesso');
                }
            })
            .catch((err) => {
                console.error('Erro ao carregar palpites:', err);
                mostrarMensagem('Não foi possível sincronizar os palpites salvos.', 'erro');
            });
    }

    if (inputNome) {
        const nomeSalvo = localStorage.getItem('bolao_brasileirao_nome') || '';
        inputNome.value = nomeSalvo;

        inputNome.addEventListener('input', () => {
            localStorage.setItem('bolao_brasileirao_nome', inputNome.value.trim());
        });

        inputNome.addEventListener('blur', () => {
            carregarPalpitesUsuario();
        });
    }

    if (jogosRef) {
        jogosRef.on('value', (snapshot) => {
            renderizarJogos(snapshot.val());
        }, (error) => {
            console.error('Erro ao carregar jogos do Brasileirão:', error);
            atualizarEstadoInterface(apostasAbertasAdm);
        });
    }

    if (statusRef) {
        statusRef.on('value', (snapshot) => {
            const apostasAbertas = snapshot.val() !== false;
            atualizarEstadoInterface(apostasAbertas);
        }, (error) => {
            console.error('Erro ao escutar status de apostas:', error);
            atualizarEstadoInterface(true);
        });
    } else {
        atualizarEstadoInterface(true);
    }

    function coletarEValidarPalpites() {
        const listaPalpitesArray = [];
        const cardsConfronto = obterCardsConfronto();

        for (const card of cardsConfronto) {
            const nomeJogoFormatado = card.getAttribute('data-nome-jogo') || card.getAttribute('data-jogo-id') || 'Confronto';
            const inputCasa = card.querySelector('input[data-time="A"]');
            const inputFora = card.querySelector('input[data-time="B"]');

            if (!inputCasa || !inputFora) continue;

            const valCasa = inputCasa.value.trim();
            const valFora = inputFora.value.trim();

            if (valCasa === '' && valFora === '') continue;

            if (valCasa === '' || valFora === '') {
                mostrarMensagem(`Preencha ambos os placares para o jogo: ${nomeJogoFormatado}`, 'erro');
                (valCasa === '' ? inputCasa : inputFora).focus();
                return null;
            }

            const gA = Number(valCasa);
            const gB = Number(valFora);

            const validoA = Number.isInteger(gA) && gA >= GOLS_MIN && gA <= GOLS_MAX;
            const validoB = Number.isInteger(gB) && gB >= GOLS_MIN && gB <= GOLS_MAX;

            if (!validoA || !validoB) {
                mostrarMensagem(`Digite placares inteiros de ${GOLS_MIN} a ${GOLS_MAX} em: ${nomeJogoFormatado}`, 'erro');
                (!validoA ? inputCasa : inputFora).focus();
                return null;
            }

            listaPalpitesArray.push({
                jogo: nomeJogoFormatado,
                palpite: `${gA}x${gB}`
            });
        }

        if (listaPalpitesArray.length === 0) {
            mostrarMensagem('Preencha o placar de pelo menos um confronto para enviar!', 'erro');
            return null;
        }

        return listaPalpitesArray;
    }

    if (btnEnviar) {
        btnEnviar.addEventListener('click', () => {
            if (!apostasAbertasAdm) {
                mostrarMensagem('As apostas estão fechadas pelo administrador.', 'erro');
                return;
            }

            if (!temJogosDisponiveis()) {
                mostrarMensagem('Ainda não há jogos disponíveis para enviar palpites.', 'info');
                return;
            }

            const nomeApostador = inputNome ? inputNome.value.trim() : '';
            if (!nomeApostador) {
                mostrarMensagem('Digite o seu nome antes de enviar os palpites!', 'erro');
                inputNome?.focus();
                return;
            }

            const listaPalpitesArray = coletarEValidarPalpites();
            if (!listaPalpitesArray) return;

            const userId = sanitizarNome(nomeApostador);

            const dadosEnvio = {
                user_id: userId,
                nome: nomeApostador,
                nome_jogador: nomeApostador,
                palpites: listaPalpitesArray,
                tituloRodada: 'Brasileirão',
                timestamp: window.firebase.database.ServerValue.TIMESTAMP,
                dataEnvio: new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
                status: 'Pendente',
                pontos: 0
            };

            btnEnviar.disabled = true;
            btnEnviar.innerText = 'ENVIANDO...';
            mostrarMensagem('Enviando seus palpites para o servidor...', 'info');

            if (!dbRef) {
                mostrarMensagem('Banco de dados indisponível no momento.', 'erro');
                btnEnviar.disabled = false;
                btnEnviar.innerText = 'ENVIAR PALPITES';
                return;
            }

            dbRef.child(userId).set(dadosEnvio)
                .then(() => {
                    mostrarMensagem('Palpites enviados com sucesso! Voltando ao início...', 'sucesso');
                    btnEnviar.disabled = true;
                    btnEnviar.innerText = 'ENVIADO!';
                    setTimeout(() => {
                        window.location.href = '../../index.html';
                    }, 1100);
                })
                .catch((erro) => {
                    console.error('Erro ao enviar:', erro);
                    mostrarMensagem('Erro ao enviar os palpites. Verifique sua conexão.', 'erro');
                    btnEnviar.disabled = false;
                    btnEnviar.innerText = 'ENVIAR PALPITES';
                });
        });
    }
});