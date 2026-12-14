# Auditoria e viabilidade da IA local do JARVIS — 2026-10-14

## Recursos medidos

- PC: Windows 11 Pro, AMD Ryzen 5 5600G (6 núcleos/12 threads), 31,37 GiB de RAM total (8,77 GiB livres no momento), NVIDIA RTX 2060 com 6 GiB de VRAM e driver 591.86. O SSD G: Kingston está saudável e tem 275,5 GB livres. C: tem 1,4 GB livres e não comporta instalação/modelo com segurança. Ollama não está instalado.
- VPS: Ubuntu 24.04.5 LTS, 4 vCPU, 7,8 GiB RAM total (3,4 GiB disponíveis, 522 MiB realmente livres no momento), swap 4 GiB com 1,8 GiB em uso e 37 GB livres em disco. Vários containers estão ativos. Ollama não está instalado. Tailscale também não está instalado no PC ou na VPS.

## Viabilidade

Arquitetura recomendada: inferência no PC, coordenador/backend na VPS e comunicação apenas por VPN privada. Não é recomendável manter LLM residente na VPS: sua RAM disponível e swap em uso mostram pressão relevante. O PC tem recursos adequados para testar um modelo quantizado de 3B. Começar com `llama3.2:3b` é compatível com o objetivo e evita começar por um modelo maior; confirmar qualidade em português e consumo no próprio PC antes de fixá-lo como padrão. Modelos e runtimes têm licenças próprias; revisar licença do modelo antes de redistribuir dentro dos instaladores.

O endpoint nativo Ollama não implementa autenticação. A porta 11434 deve permanecer limitada ao loopback/rede VPN por firewall e ACL da VPN; não criar port-forward público ou registro DNS público para ela. A configuração no painel aceita somente localhost ou IP privado literal e requests desabilitam redirects. Uma VPN ainda precisa ser instalada/autenticada em ambos os dispositivos antes de existir URL privada alcançável pela VPS.

## Código preparado

A tela `/integrations` agora contém configuração de Ollama, modelo, descoberta de modelos, teste e seletor de provedor. O roteador compartilhado pelo Brain/chat/voz tenta Ollama primeiro no modo automático e tenta OpenAI/Gemini como fallback se o endpoint local falhar ou estiver ausente. O contexto de geração fica limitado a 4096 tokens e a chamada tem timeout de 90 s. Os erros registrados omitem prompt, resposta, URL e credenciais.

A instalação oficial do runtime e dos pesos no volume G: foi tentada, mas a revisão automática de execução rejeitou a operação antes de criar arquivos. Essa restrição não foi contornada; a instalação está pendente. Sem runtime, modelo e VPN, não é possível afirmar que o Ollama responde, que a GPU será usada, ou informar latência/consumo observados.

## Pesquisa na web

O Brain existente usa Google Search Grounding pelo Gemini para pesquisas que necessitam de fontes. Isso comprova um caminho de pesquisa configurado no código, mas não comprova que seja gratuito ou sem limite de uso. SearXNG ainda não está integrado nem implantado. A pesquisa recuperada deve continuar tratada como conteúdo não confiável; páginas não autorizam ferramentas do JARVIS. Uma integração SearXNG pode ser fase seguinte, preferencialmente em serviço restrito e com bloqueio de endereços privados, redirecionamentos e downloads.

## Verificação posterior necessária

1. Instalar Ollama no SSD G: e configurar o diretório de modelos também em G:.
2. Baixar `llama3.2:3b` e confirmar licença, tamanho, carregamento e uso GPU/CPU com `ollama ps`.
3. Instalar/configurar uma VPN privada no PC e VPS, aplicar ACL/firewall e verificar que a porta 11434 não responde pela internet pública.
4. Salvar o IP VPN privado e modelo no painel `/integrations`, listar modelos e usar “Testar conexão”.
5. Testar prompts reais em português, latência, memória e fallback com o PC desligado; validar também conversa por voz.
6. Somente após esses testes, decidir se Ollama deve permanecer como padrão automático.

## Limitações de publicação

Esta cópia local não contém `.git` nem remoto. A integração não foi publicada na VPS/GitHub. Não foi alterada a VPS. O projeto exige validação backend/frontend; o backend completo depende de banco de teste e segredos locais, e nenhum segredo foi recuperado ou exposto durante a auditoria.


## Decisão atualizada para centralizar na VPS — 2026-10-14

Nova leitura somente de consulta em 2026-10-14 confirmou Ubuntu 24.04.5, 4 vCPU, RAM 7,8 GiB (4,4 GiB usados, 606 MiB livres, 3,4 GiB available), swap 4 GiB com 1,8 GiB usado, raiz 96 GB com 37 GB livres. Docker reportou 52 containers (51 ativos), imagens 15,33 GB, volumes 1,675 GB e cache de build 3,915 GB. Não removi cache, volumes ou containers. Ollama continua ausente.

O usuário prefere agora concentrar a inferência na VPS. O Llama 3.2 1B quantizado é listado pelo catálogo entre cerca de 808 MB e 1,3 GB, enquanto o 3B padrão aparece em torno de 2 GB; são tamanhos de pesos, não a memória total de execução. Contexto e concorrência aumentam a RAM necessária. Com swap já ocupado e 51 containers ativos, não considero demonstrada margem segura para adicionar outro serviço de inferência ao host. Nenhum runtime ou modelo foi instalado. A opção segura é manter GPT/Gemini como motores centrais até ampliar a RAM da VPS; reavaliar o 1B com limite rígido e teste após a expansão. O 3B requer uma margem ainda maior.

A configuração local do JARVIS agora permite o hostname Compose exato `ollama` para comunicação somente dentro de uma rede Docker privada e envia `keep_alive: "30s"`, mantendo contexto 4096 e geração serializada pela configuração recomendada do serviço. Isso prepara o código, não cria nem inicia o container. A porta 11434 não deve ser publicada ao host nem à internet porque Ollama não possui autenticação nativa. Fontes de sizing/contexto: [catálogo Llama 3.2](https://ollama.com/library/llama3.2) e [FAQ oficial do Ollama](https://docs.ollama.com/faq).

