// ============================================================
// APP DE PALPITES - COPA DO BRASIL (CONTROLE PELO PAINEL ADM)
// ============================================================

const GOLS_MIN = 0;
const GOLS_MAX = 20;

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

    const db = window.firebase?.database();
    const dbRef = db ? db.ref('salas/copa-brasil/apostadores') : null;
    const statusRef = db ? db.ref('salas/copa-brasil/config/apostas_abertas') : null;

    // Controle de Tema Claro / Escuro
    const btnTema = document.getElementById('btn-tema');
    const temaIcone = document.getElementById('tema-icone');
    const temaTexto = document.getElementById('tema-texto');

    function aplicarTema(escuro) {
        document.body.classList.toggle('dark-theme', escuro);
        if (temaIcone) temaIcone.textContent = escuro ? '☀️' : '🌙';
        if (temaTexto) temaTexto.textContent = escuro ? 'Modo Claro' : 'Modo Escuro';
    }

    const temaSalvo = localStorage.getItem('bolao_copa_brasil_tema') === 'dark';
    aplicarTema(temaSalvo);

    if (btnTema) {
        btnTema.addEventListener('click', () => {
            const ativarEscuro = !document.body.classList.contains('dark-theme');
            aplicarTema(ativarEscuro);
            localStorage.setItem('bolao_copa_brasil_tema', ativarEscuro ? 'dark' : 'light');
        });
    }

    const btnEnviar = document.getElementById('btn-enviar');
    const inputNome = document.getElementById('nome-apostador');
    const elementoStatus = document.getElementById('mensagem-status');
    const cardsConfronto = Array.from(document.querySelectorAll('.card-confronto'));
    const inputsPlacar = Array.from(document.querySelectorAll('.palpite-input'));
    const temJogosDisponiveis = cardsConfronto.length > 0;

    let timeoutStatus = null;
    let apostasAbertasAdm = false;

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
            elementoStatus.style.color = '#e2e8f0';
        }

        if (tipo !== 'info') {
            timeoutStatus = setTimeout(() => {
                if (elementoStatus.textContent === texto) {
                    elementoStatus.textContent = '';
                }
            }, 5000);
        }
    }

    function atualizarClassePreenchido(input) {
        input.classList.toggle('preenchido', input.value.trim() !== '');
    }

    inputsPlacar.forEach((input) => {
        atualizarClassePreenchido(input);
        input.addEventListener('input', () => atualizarClassePreenchido(input));
    });

    function sanitizarNome(nome) {
        const base = String(nome ?? '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]/g, '_')
            .replace(/^_+|_+$/g, '');

        return 'usuario_' + (base || 'apostador');
    }

    function aplicarTrava(travado, textoBotao, classeBotao = '') {
        const campos = [...inputsPlacar, inputNome].filter(Boolean);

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

        if (!temJogosDisponiveis) {
            aplicarTrava(true, 'AGUARDANDO JOGOS', 'aguardando');
            mostrarMensagem('Aguardando a liberação dos confrontos da rodada.', 'info');
            return;
        }

        aplicarTrava(false, 'REGISTRAR PALPITES');
        if (elementoStatus && (
            elementoStatus.textContent === 'As apostas estão fechadas pelo administrador.' ||
            elementoStatus.textContent === 'Aguardando a liberação dos confrontos da rodada.'
        )) {
            elementoStatus.textContent = '';
        }
    }

    function carregarPalpitesUsuario() {
        if (!inputNome || !dbRef || !temJogosDisponiveis) return;
        const nomeApostador = inputNome.value.trim();
        if (!nomeApostador) return;

        const userId = sanitizarNome(nomeApostador);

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

                    const partesPlacar = String(p.palpite).split(/x/i);
                    if (partesPlacar.length !== 2) return;

                    const valA = partesPlacar[0].trim();
                    const valB = partesPlacar[1].trim();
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
        const nomeSalvo = localStorage.getItem('bolao_copa_brasil_nome') || '';
        inputNome.value = nomeSalvo;

        inputNome.addEventListener('input', () => {
            localStorage.setItem('bolao_copa_brasil_nome', inputNome.value.trim());
        });

        inputNome.addEventListener('blur', () => {
            carregarPalpitesUsuario();
        });

        if (nomeSalvo && temJogosDisponiveis) {
            carregarPalpitesUsuario();
        }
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
            mostrarMensagem('Preencha o placar de pelo menos um confronto para registrar!', 'erro');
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

            if (!temJogosDisponiveis) {
                mostrarMensagem('Ainda não há jogos disponíveis para registrar palpites.', 'info');
                return;
            }

            const nomeApostador = inputNome ? inputNome.value.trim() : '';
            if (!nomeApostador) {
                mostrarMensagem('Por favor, digite o seu nome antes de registrar os palpites!', 'erro');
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
                tituloRodada: 'Copa do Brasil',
                timestamp: window.firebase.database.ServerValue.TIMESTAMP,
                dataEnvio: new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
                status: 'Pendente',
                pontos: 0
            };

            btnEnviar.disabled = true;
            btnEnviar.innerText = 'REGISTRANDO...';
            mostrarMensagem('Enviando seus palpites para o servidor...', 'info');

            if (!dbRef) {
                mostrarMensagem('Banco de dados indisponível no momento.', 'erro');
                btnEnviar.disabled = false;
                btnEnviar.innerText = 'REGISTRAR PALPITES';
                return;
            }

            dbRef.child(userId).set(dadosEnvio)
                .then(() => {
                    mostrarMensagem('Palpites registrados com sucesso! A voltar ao início...', 'sucesso');
                    btnEnviar.disabled = true;
                    btnEnviar.innerText = 'REGISTRADO!';
                    setTimeout(() => {
                        window.location.href = '../../index.html';
                    }, 1100);
                })
                .catch((erro) => {
                    console.error('Erro ao enviar:', erro);
                    mostrarMensagem('Erro ao registrar os palpites. Verifique sua conexão.', 'erro');
                    btnEnviar.disabled = false;
                    btnEnviar.innerText = 'REGISTRAR PALPITES';
                });
        });
    }
});