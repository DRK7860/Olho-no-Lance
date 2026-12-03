// ============================================================
// APP DE PALPITES - LIBERTADORES 🏆 (Padrão + Tema + Pix)
// ============================================================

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

    // Controle de Tema Claro / Escuro (padrão escuro de estádio)
    const btnTema = document.getElementById('btn-tema');
    const temaIcone = document.getElementById('tema-icone');
    const temaTexto = document.getElementById('tema-texto');

    function aplicarTema(escuro) {
        document.body.classList.toggle('dark-theme', escuro);
        if (temaIcone) temaIcone.textContent = escuro ? '☀️' : '🌙';
        if (temaTexto) temaTexto.textContent = escuro ? 'Modo Claro' : 'Modo Escuro';
    }

    const temaSalvo = localStorage.getItem('bolao_libertadores_tema');
    aplicarTema(temaSalvo === null ? true : temaSalvo === 'dark');

    if (btnTema) {
        btnTema.addEventListener('click', () => {
            const ativarEscuro = !document.body.classList.contains('dark-theme');
            aplicarTema(ativarEscuro);
            localStorage.setItem('bolao_libertadores_tema', ativarEscuro ? 'dark' : 'light');
        });
    }

    const db = window.firebase?.database();
    const dbRef = db ? db.ref('salas/libertadores/apostadores') : null;
    const statusRef = db ? db.ref('salas/libertadores/config/apostas_abertas') : null;

    const btnEnviar = document.getElementById('btn-enviar');
    const inputNome = document.getElementById('nome-apostador');
    const elementoStatus = document.getElementById('mensagem-status');
    const contadorProgresso = document.getElementById('contador-progresso');

    function mostrarMensagem(texto, tipo = 'info') {
        if (!elementoStatus) return;
        elementoStatus.textContent = texto;
        elementoStatus.style.color = tipo === 'erro' ? '#f87171' : (tipo === 'sucesso' ? '#4ade80' : '#f8fafc');

        if (tipo !== 'info') {
            setTimeout(() => {
                if (elementoStatus.textContent === texto) {
                    elementoStatus.textContent = '';
                }
            }, 5000);
        }
    }

    function atualizarClassePreenchido(input) {
        input.classList.toggle('preenchido', input.value.trim() !== '');
    }

    function atualizarContadorProgresso() {
        if (!contadorProgresso) return;
        const cards = document.querySelectorAll('.card-confronto');
        let preenchidos = 0;
        const total = cards.length;

        cards.forEach((card) => {
            const inputA = card.querySelector('input[data-time="A"]');
            const inputB = card.querySelector('input[data-time="B"]');
            if (inputA && inputB && inputA.value.trim() !== '' && inputB.value.trim() !== '') {
                preenchidos++;
            }
        });

        contadorProgresso.textContent = `${preenchidos}/${total} preenchido${total > 1 ? 's' : ''}`;
    }

    const inputsPalpites = document.querySelectorAll('.palpite-input');
    inputsPalpites.forEach((input) => {
        atualizarClassePreenchido(input);

        input.addEventListener('focus', (e) => {
            const card = e.target.closest('.card-confronto');
            if (card) card.classList.add('ativo');
        });

        input.addEventListener('blur', (e) => {
            const card = e.target.closest('.card-confronto');
            if (card) card.classList.remove('ativo');
        });

        input.addEventListener('input', () => {
            atualizarClassePreenchido(input);
            atualizarContadorProgresso();
        });
    });

    atualizarContadorProgresso();

    if (inputNome) {
        const nomeSalvo = localStorage.getItem('bolao_libertadores_nome') || '';
        inputNome.value = nomeSalvo;

        inputNome.addEventListener('input', () => {
            localStorage.setItem('bolao_libertadores_nome', inputNome.value.trim());
        });

        inputNome.addEventListener('blur', () => {
            carregarPalpitesUsuario();
        });

        if (nomeSalvo) {
            carregarPalpitesUsuario();
        }
    }

    function carregarPalpitesUsuario() {
        if (!inputNome || !dbRef) return;
        const nomeApostador = inputNome.value.trim();
        if (!nomeApostador) return;

        const userId = sanitizarNome(nomeApostador);

        dbRef.child(userId).once('value')
            .then((snapshot) => {
                const dados = snapshot.val();
                if (dados && Array.isArray(dados.palpites)) {
                    dados.palpites.forEach((p) => {
                        if (!p || !p.jogo || p.palpite === undefined || p.palpite === null) return;

                        const card = Array.from(document.querySelectorAll('.card-confronto')).find(
                            (c) => c.getAttribute('data-nome-jogo') === p.jogo || c.getAttribute('data-jogo-id') === p.jogo
                        );

                        if (card) {
                            const partesPlacar = String(p.palpite).split(/x/i);
                            if (partesPlacar.length === 2) {
                                const inputA = card.querySelector('input[data-time="A"]');
                                const inputB = card.querySelector('input[data-time="B"]');

                                if (inputA && partesPlacar[0].trim() !== '') {
                                    inputA.value = partesPlacar[0].trim();
                                    atualizarClassePreenchido(inputA);
                                }
                                if (inputB && partesPlacar[1].trim() !== '') {
                                    inputB.value = partesPlacar[1].trim();
                                    atualizarClassePreenchido(inputB);
                                }
                            }
                        }
                    });
                    atualizarContadorProgresso();
                    mostrarMensagem('Palpites anteriores carregados com sucesso!', 'sucesso');
                }
            })
            .catch((err) => {
                console.error('Erro ao carregar palpites:', err);
                mostrarMensagem('Não foi possível sincronizar os palpites salvos.', 'erro');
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
    }

    function atualizarEstadoInterface(abertas) {
        const inputs = document.querySelectorAll('.palpite-input, #nome-apostador');
        inputs.forEach((input) => {
            input.disabled = !abertas;
            input.style.opacity = abertas ? '1' : '0.5';
        });

        if (btnEnviar) {
            btnEnviar.disabled = !abertas;
            btnEnviar.innerText = abertas ? 'ENVIAR MEUS PALPITES' : '🔒 APOSTAS ENCERRADAS';
            if (!abertas) {
                btnEnviar.classList.add('encerrado');
            } else {
                btnEnviar.classList.remove('encerrado');
            }
        }
    }

    if (btnEnviar) {
        btnEnviar.addEventListener('click', () => {
            const nomeApostador = inputNome ? inputNome.value.trim() : '';

            if (!nomeApostador) {
                mostrarMensagem('Por favor, digite o seu nome antes de enviar os palpites!', 'erro');
                inputNome?.focus();
                return;
            }

            const cards = document.querySelectorAll('.card-confronto');
            const listaPalpitesArray = [];
            let preenchidos = 0;
            let erroValidacao = false;

            cards.forEach((card) => {
                if (erroValidacao) return;

                const nomeJogoFormatado = card.getAttribute('data-nome-jogo');
                const inputCasa = card.querySelector('input[data-time="A"]');
                const inputFora = card.querySelector('input[data-time="B"]');

                if (inputCasa && inputFora) {
                    const valCasa = inputCasa.value.trim();
                    const valFora = inputFora.value.trim();

                    if ((valCasa !== '' && valFora === '') || (valCasa === '' && valFora !== '')) {
                        mostrarMensagem(`Preencha ambos os placares para o jogo: ${nomeJogoFormatado}`, 'erro');
                        inputCasa.focus();
                        erroValidacao = true;
                        return;
                    }

                    if (valCasa !== '' && valFora !== '') {
                        const gA = parseInt(valCasa, 10);
                        const gB = parseInt(valFora, 10);

                        if (isNaN(gA) || isNaN(gB) || gA < 0 || gB > 20 || gA > 20 || gB < 0) {
                            mostrarMensagem(`Insira valores válidos de 0 a 20 para o jogo: ${nomeJogoFormatado}`, 'erro');
                            inputCasa.focus();
                            erroValidacao = true;
                            return;
                        }

                        listaPalpitesArray.push({
                            jogo: nomeJogoFormatado,
                            palpite: `${gA}x${gB}`
                        });
                        preenchidos++;
                    }
                }
            });

            if (erroValidacao) return;

            if (preenchidos === 0) {
                mostrarMensagem('Preencha o placar do confronto para enviar!', 'erro');
                return;
            }

            const userId = sanitizarNome(nomeApostador);

            const dadosEnvio = {
                user_id: userId,
                nome: nomeApostador,
                nome_jogador: nomeApostador,
                palpites: listaPalpitesArray,
                tituloRodada: 'Libertadores · Final',
                timestamp: window.firebase.database.ServerValue.TIMESTAMP,
                dataEnvio: new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
                status: 'Pendente',
                pontos: 0
            };

            btnEnviar.disabled = true;
            btnEnviar.innerText = 'ENVIANDO... ⏳';
            mostrarMensagem('Enviando seu palpite para o servidor...', 'info');

            if (dbRef) {
                dbRef.child(userId).set(dadosEnvio)
                    .then(() => {
                        mostrarMensagem('Palpite enviado com sucesso! A voltar ao início...', 'sucesso');
                        btnEnviar.disabled = true;
                        btnEnviar.innerText = 'ENVIADO!';
                        setTimeout(() => {
                            window.location.href = '../../index.html';
                        }, 1100);
                    })
                    .catch((erro) => {
                        console.error('Erro ao enviar:', erro);
                        mostrarMensagem('Erro ao enviar o palpite. Verifique a sua conexão.', 'erro');
                        btnEnviar.disabled = false;
                        btnEnviar.innerText = 'ENVIAR MEUS PALPITES';
                    });
            }
        });
    }

    function sanitizarNome(nome) {
        return 'usuario_' + nome
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]/g, '_');
    }
});