# Minha Vida — MVP (etapa 1)

Aplicativo pessoal local-first (PWA): agenda com visões dia/semana/mês/lista, tarefas, finanças, oportunidades, vida acadêmica, notas, hábitos e metas, caixa de entrada e um assistente que entende comandos em português, tudo processado no próprio aparelho.

## Publicar pelo GitHub + Cloudflare Pages (atualiza sozinho a cada envio)

1. No GitHub, crie um repositório (ex.: `minha-vida`, pode ser **privado**).
2. **Add file → Upload files** e arraste **o conteúdo desta pasta** (o `index.html` precisa ficar na raiz do repositório, não dentro de uma subpasta). Clique em **Commit changes**.
3. No Cloudflare: **Workers & Pages → Create → Pages → Connect to Git**, autorize o GitHub e escolha o repositório.
4. Configuração do build: **Framework preset: None**, **Build command: (vazio)**, **Build output directory: `/`**. Salve e publique.
5. Endereço: `https://NOME-DO-PROJETO.pages.dev`. No iPhone, abra no **Safari → Compartilhar → Adicionar à Tela de Início**.

Para atualizar depois: suba os arquivos novos no mesmo repositório (substituindo os antigos). O Cloudflare publica sozinho em ~1 minuto e o app instalado se atualiza ao abrir.

## Ou: publicar no Cloudflare Pages sem GitHub

1. Crie uma conta gratuita em https://dash.cloudflare.com.
2. Vá em **Workers & Pages → Create → Pages → Upload assets**.
3. Dê um nome ao projeto (ex.: `minha-vida`) e arraste **o conteúdo desta pasta** (o `index.html` precisa ficar na raiz).
4. Publique. O endereço será algo como `https://minha-vida.pages.dev`.
5. No iPhone, abra esse endereço no **Safari** → **Compartilhar → Adicionar à Tela de Início**.

Para atualizar: envie uma nova versão dos arquivos e troque `CACHE` em `sw.js` e `APP_VERSION` em `js/core.js` (ex.: `1.0.1`). O app avisa "Nova versão disponível".

O arquivo `_headers` aplica cabeçalhos de segurança (CSP, nosniff, sem iframe) no Cloudflare Pages.

## Seus dados

- Ficam no IndexedDB do Safari, neste aparelho. Nada é enviado para servidores.
- **Faça backup** em Configurações → Exportar backup (.json) e guarde em Arquivos/iCloud. O iOS pode apagar dados de sites pouco usados, e limpar o histórico do Safari apaga tudo.
- A importação mostra uma prévia, ignora registros iguais ou mais antigos e não duplica.

## O que está pronto (etapa 1)

- Navegação: Hoje, Agenda, Adicionar, Assistente e Mais; busca global; tema claro/escuro.
- Assistente por regras: datas relativas ("quinta", "amanhã", "dia 15", "daqui a 3 dias"), horários, duração, lembretes, recorrência, valores, parcelas e categorias que aprendem com as correções. Sempre com prévia editável, campos faltantes destacados, conflitos de horário e Desfazer.
- Consultas aos registros reais: "o que tenho quinta?", "quanto gastei com alimentação este mês?", "quais editais encerram esta semana?".
- Agenda semanal e mensal com cores por categoria, conflitos, filtros, botão Hoje, gesto de deslizar e toque para criar.
- Finanças em centavos, transferências fora das despesas (fatura do cartão), previsto x realizado, orçamento, CSV.
- Oportunidades: extração de prazo, instituição, modalidade, custo e link de texto colado; detecção de duplicatas; criação opcional de prazos e tarefas.
- Histórico de alterações com restauração e proteção contra gravações duplicadas.

## Inteligência artificial (Gemini, camada gratuita)

1. Abra aistudio.google.com com sua conta Google → **Get API key → Create API key** (sem cartão).
2. No app: Configurações → Inteligência artificial → colar a chave → **Testar chave**. O app escolhe sozinho o melhor modelo “flash” disponível.

Com a IA ligada:
- o assistente entende pedidos mais soltos e cria várias coisas de uma mensagem só;
- a captura e a caixa de entrada leem editais e textos longos;
- perguntas abertas (“o que devo priorizar esta semana?”) são respondidas com um resumo dos seus registros (dá para desligar);
- a revisão semanal ganha uma análise com sugestões.
- prints de posts, cartazes, comprovantes e PDFs são lidos pela IA (anexe ou cole a imagem); o texto lido fica guardado como evidência. Links do Instagram e outras redes não podem ser lidos por apps — use o print.

Garantias: a IA nunca grava nada. Ela devolve dados estruturados, o app confere datas, horários e valores (e avisa quando a IA e as regras discordam) e mostra a prévia de sempre.
A chave fica só no aparelho e não vai para o backup. Sem internet ou se o limite gratuito acabar, o app usa as regras locais.
Privacidade: na camada gratuita o Google pode usar o conteúdo enviado para melhorar os produtos dele, e pessoas podem revisar.

## Leituras (Mais → Leituras)

- **Esta semana:** lista curada que chega pelo arquivo `leituras/lista.json` do repositório. Uma tarefa agendada do Claude acrescenta uma semana nova todo domingo, só com artigos de **acesso aberto**. Quando chega lista nova, o app avisa ao abrir.
- **Leitor estilo Kindle:** o texto completo vem do PubMed Central ou da Europe PMC (o que responder primeiro), e os artigos da semana são baixados em segundo plano. As figuras vêm do acervo aberto do PubMed Central (com a Europe PMC como reserva), e as tabelas aparecem no próprio texto; toque numa figura para ampliar e fica salvo no aparelho para ler offline. Aa muda o tamanho da letra, a fonte e o tema. A posição de leitura é lembrada.
- **Traduzir (ícone do globo):** a IA traduz o artigo por trechos, conforme você avança. A tradução fica guardada, então reabrir o artigo não gasta cota.
- **Glossário:** selecione uma palavra ou expressão (ou ligue o modo toque, ícone da mão, e toque na palavra). A IA explica o sentido naquele contexto e a palavra vai para Leituras → Glossário, com a frase de origem, a pronúncia e a exportação em CSV (serve para o Anki). Sem IA, a palavra fica salva e é pesquisada depois.
- **Trocou de endereço ou de aparelho?** Na primeira tela, toque em **Restaurar backup (.json)** e escolha o arquivo em Arquivos/iCloud. As configurações vêm junto; só a chave da IA precisa ser colada de novo.
- **Anteriores:** semanas passadas e qualquer artigo de acesso aberto que você abrir colando o link, o PMCID ou o DOI.
- O glossário e o progresso entram no backup. O texto dos artigos, não (é baixado de novo quando preciso).

Formato de `leituras/lista.json`: `{"semanas":[{"semana":"AAAA-MM-DD","titulo":"…","nota":"…","artigos":[{"pmcid":"PMC…","doi":"…","titulo":"…","autores":"…","revista":"…","ano":"…","tema":"…","porque":"…"}]}]}` (semana mais nova primeiro).

## Google Agenda (opcional, exige Google Cloud)

O app cria no seu Google um calendário próprio, **“Minha Vida”**, e mantém os eventos sincronizados nos dois sentidos:
envio de novos e editados, exclusão com confirmação, eventos criados direto nesse calendário pelo Google, fila quando estiver sem internet e escolha manual em caso de conflito.
Opcionalmente, mostra seus outros eventos do Google aqui como somente leitura.

Configuração única (cerca de 10 minutos), depois de publicar o app:
1. Em console.cloud.google.com, crie um projeto (ex.: “Minha Vida”).
2. APIs e serviços → Biblioteca → ative a **Google Calendar API**.
3. Google Auth Platform (tela de consentimento OAuth): nome, e-mail, público **Externo**, app em **Teste**.
4. Público → Usuários de teste → adicione seu Gmail.
5. Clientes → Criar cliente → **Aplicativo da Web**:
   - Origens JavaScript autorizadas: `https://SEU-PROJETO.pages.dev`
   - URIs de redirecionamento autorizados: `https://SEU-PROJETO.pages.dev/`
6. Copie o ID do cliente → no app, Configurações → Google Agenda → colar → Conectar.
   Na primeira vez o Google avisa “app não verificado”: Avançado → Acessar (é o seu próprio app).

Permissões pedidas: `calendar.app.created` (só o calendário que o app cria) e, se você marcar a opção, `calendar.events.readonly`.
Nenhum segredo fica no código. O acesso do Google dura 1 hora; depois disso, “Sincronizar agora” renova com um toque.

**Widget e alarmes no iPhone:** Ajustes → Apps → Calendário → Contas de Calendário → Adicionar Conta → Google.
No app Calendário, deixe “Minha Vida” marcado e adicione o widget do Calendário na Tela de Início ou na Tela Bloqueada.
Os lembretes de cada evento viram alertas do iPhone, mesmo com o Minha Vida fechado.

## Ainda não ativado

- **OCR de prints/PDF e transcrição de áudio (etapa 3):** imagens e PDFs ficam na caixa de entrada; use o ditado do teclado do iPhone para voz.
- **Avisos de tarefas com o app fechado:** exigem Web Push e um pequeno servidor; eventos já resolvem isso pelo Google Agenda.
- **Renovação automática do acesso ao Google** sem toque: exigiria uma função no servidor guardando um token de longo prazo.

## Estrutura

```
index.html            estrutura e política de segurança
styles.css            visual (verde profundo, modo escuro)
js/parser.js          interpretador de comandos (regras, sem rede)
js/ai.js              integração com a IA (Gemini)
js/gcal.js            sincronização com o Google Agenda
js/core.js            banco local, registros, formulários, ações seguras
js/views.js           telas e inicialização
js/leituras.js        leituras: lista semanal, leitor, tradução e glossário
leituras/lista.json   lista semanal de artigos (atualizada pela tarefa agendada)
sw.js                 cache offline do app
manifest.webmanifest  instalação na Tela de Início
icons/                ícones
```
