# JARVIS Desktop para Windows

O companion nativo usa a interface autenticada existente do JARVIS em `https://jarvis.juninnzxtec.com.br`. O atalho global `Ctrl+Shift+J` mostra a janela e o ícone de bandeja permite abri-la ou sair. Fechar a janela a oculta na bandeja; o microfone nao inicia sozinho.

## Comandos locais desta versao

- Abrir Calculadora, Bloco de Notas e Explorador de Arquivos.
- Abrir atalhos web aprovados no navegador: Google, YouTube, Gmail, Codex e o próprio JARVIS.
- Abrir pastas pessoais conhecidas: Documentos, Downloads, Area de Trabalho, Imagens, Musicas e Videos.
- Iniciar um aplicativo/jogo quando existe um unico atalho com nome exato no menu Iniciar. O Windows pede confirmacao antes de abrir.
- Mostrar a lista de arquivos diretamente em uma janela nativa local, sem enviar os nomes a API.
- Criar pasta ou arquivo `.txt` diretamente em uma pasta pessoal. O Windows pede confirmacao; arquivo existente nunca e sobrescrito.
- Editar `.txt` com confirmacao, previa do texto e backup `.bak` do original.
- Abrir um arquivo pessoal nao executavel no aplicativo associado, com confirmacao.
- Mover arquivo pessoal para a Lixeira, com confirmacao do Windows. Pastas, links, executaveis e scripts nao sao removidos ou executados.

O companion nao oferece terminal, PowerShell, acesso administrativo, automacao arbitraria, controle de arquivos fora das pastas pessoais permitidas ou hotword permanente. Pedidos nao reconhecidos seguem para a conversa normal do JARVIS e nao causam acao local.

As telas Voz, Modo JARVIS, Chat e Cerebro tentam primeiro o companion quando ele esta instalado e autenticado. Comandos locais reconhecidos nao sao enviados ao backend; perguntas e pedidos fora da lista continuam usando o Brain com o indicador de que o companion esta conectado.

## Permissoes no primeiro acesso

Na primeira abertura do aplicativo (logo depois da instalação, antes do login), o JARVIS mostra a **Central de Permissoes** antes de habilitar recursos locais:

- **Microfone**: o botao **Permitir microfone** chama a confirmacao do Windows e faz uma captura curta apenas para validar o dispositivo; o stream e encerrado imediatamente. A escuta continua desligada ate o usuario clicar em **Ativar conversa por voz**.
- **Comandos locais seguros**: o botao **Permitir comandos locais** habilita somente a lista segura do companion (aplicativos conhecidos, pastas pessoais e atalhos aprovados). Nao existe shell, PowerShell, acesso administrativo ou exclusao arbitraria.

O Windows nao possui um dialogo generico de “controle total do PC”; por isso o consentimento de comandos locais e explicado e registrado pelo proprio JARVIS. Se o usuario pular a tela, qualquer tentativa de comando local reabre a Central de Permissoes. Fora da conversa iniciada manualmente, nao ha escuta.

## Desenvolvimento e empacotamento

```powershell
cd E:\jarvis-home-assistant\desktop
npm install
npm run validate
npm run dist:win
```

O instalador x64 NSIS aparece em `desktop/release/` e tambem e distribuido em `https://jarvis.juninnzxtec.com.br/downloads/JARVIS-Desktop-Setup-x64.exe`; o checksum SHA-256 fica ao lado do arquivo. A versao atual e um instalador por usuario, sem assinatura de codigo, e pode mostrar aviso SmartScreen. A janela usa HTTPS no dominio oficial, sem Node.js no renderer, com sandbox, context isolation, navegacao restrita, IPC tipado e confirmacoes nativas. O companion requer conexao com a internet para autenticar e usar a IA do JARVIS.
# Microsoft Store — estado local 2026-10-14

O instalador JARVIS 2.0.0 é gerado localmente, mas ainda não está assinado por certificado confiável e não foi enviado ao Partner Center. Para publicar como EXE/MSI, a Microsoft exige que o publicador hospede um instalador offline em URL HTTPS estável e assine o binário com certificado de autoridade confiável. A alternativa MSIX exige que o `Identity Name` e o `Publisher` venham da identidade reservada na conta Partner Center; o Store assina o pacote após a submissão. Não invente esses valores antes da reserva do app.

