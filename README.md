# Estúdio Mima Vasconcelos — app de gestão do salão

App web para celular (PWA), inspirado nas funções do Minha Agenda, com a identidade visual do Estúdio Mima Vasconcelos: rosé, branco pérola e dourado, a assinatura em script "Mima" e a tipografia Montserrat.

Funciona direto no navegador e pode ser instalado na tela inicial do celular como um aplicativo. Também funciona sem internet.

## O que o app faz

| Área | Funções |
|---|---|
| **Pedidos de agendamento** | Pré-agendamentos feitos pelas clientes no catálogo: serviço e comprimento, dia e período de preferência, forma de pagamento e observações sobre o cabelo. Botão de WhatsApp com resposta pronta e botão **Agendar**, que cria a ficha da cliente e abre a agenda já preenchida, com o primeiro horário livre. |
| **Agenda** | Visão diária por profissional, faixa da semana, chips Todas / Mima / Lorena, toque num horário livre para agendar. Calendário **Semanal / Mensal** com **Visão Contador** e **Visão Nomes**. Bloqueios de horário, repetição de agendamentos, aniversariantes, busca, lembretes de amanhã pelo WhatsApp e feriados nacionais calculados. No agendamento, o **valor de cada serviço escolhido pode ser ajustado individualmente** (preço final diferente do tabelado). |
| **Cobranças** | Valores em aberto (fiado), pagamento parcial, cobrança pelo WhatsApp e histórico. |
| **Comandas** | Abertas a partir do agendamento ou avulsas. Serviços, produtos (baixa no estoque), pacotes, desconto, várias formas de pagamento e taxa de cartão. Ao fechar, o que faltar vira cobrança. Recibo pelo WhatsApp. Reabrir desfaz tudo. |
| **Msgs Pré-definidas** | Confirmação, lembrete, agradecimento, aniversário, cobrança, "saudade", link de agendamento e pós-química, com variáveis como {cliente}, {data}, {hora} e {servicos}. |
| **Clientes & Anamnese** | Ficha com histórico, comandas, pacotes e cobranças. Anamnese capilar configurável, com alertas (alergias etc.) e termo assinado com o dedo na tela. Filtros (aniversariantes, com débito, sumidas, novas), importação de contatos e exportação em CSV. |
| **Serviços & Pacotes** | Catálogo do Studio já cadastrado (Progressiva ácida, Progressiva formol, Cristalização, Botox, Tratamento com vapor de ozônio, Moreno iluminado e Corte) com fotos, descrição e **preço por comprimento** (Curto, Médio, Longo, Super longo). O valor do comprimento escolhido vai para a agenda e a comanda. Foto e fotos de resultado podem ser trocadas pelo celular. Pacotes com sessões e validade. |
| **Produtos & Estoque** | Revenda e uso profissional, estoque mínimo, entradas, saídas e ajustes. A entrada pode lançar a despesa automaticamente. |
| **Despesas** | Por mês e categoria, pagas ou a pagar, repetição mensal e vales para profissionais. |
| **Profissionais & Comissão** | Cor, horários próprios, **intervalos de atendimento** (quantos precisar: almoço, pausas...), serviços que faz, % de comissão em serviços e em produtos. Extrato de comissão, saldo (gerado − pago − vales) e pagamento. |
| **Sua Página & Link Online** | Link e QR Code do catálogo da cliente, mais o texto pronto da **mensagem automática do WhatsApp Business**, com o passo a passo para ativar. |
| **Área da cliente** (`#agendar`) | Catálogo com fotos na paleta do estúdio, detalhe de cada serviço com resultados e preços por comprimento e pré-agendamento em 3 passos, sem cadastro. Ao terminar, a cliente manda o pedido no WhatsApp da Mima com um toque. Na **Minha área** ela acompanha o status (aguardando, em conversa, agendado) e salva o horário confirmado na agenda do celular. |
| **Relatórios** | **Performance** (faturamento, atendimentos, ticket médio, ocupação, faltas, top serviços, profissionais e produtos), **Resumo Financeiro** (entradas − taxas − despesas = lucro, **previsão de receita pelos agendamentos futuros**, extrato e CSV) e **Melhores Clientes**. |
| **Configurações** | Dados do salão, horários, dias fechados e feriados extras, formas de pagamento e taxas, anamnese, categorias, PIN, backup e restauração. |
| **Suporte / Ajuda** | Perguntas frequentes. |

## Como funciona o pré-agendamento

1. **Mensagem automática.** A cliente manda "bom dia" no WhatsApp. A mensagem de saudação do WhatsApp Business responde com o link do catálogo. O texto pronto e o passo a passo ficam em **Sua Página & Link Online**.
2. **Pedido.** No catálogo, a cliente escolhe:
   - o serviço e o comprimento do cabelo;
   - o dia e o período (ou horário) de preferência, ou "combinar pelo WhatsApp";
   - a forma de pagamento.

   Depois envia o pedido e toca em **Enviar pedido no WhatsApp**.
3. **Conversa.** O pedido aparece para a Mima em **Pedidos de agendamento**, com aviso na agenda. O botão de WhatsApp abre a conversa com uma resposta pronta, e o pedido fica "em conversa".
4. **Agendamento.** Combinado o horário, a Mima toca em **Agendar**: a ficha da cliente é criada e o agendamento abre já preenchido. A cliente vê "Agendado" com dia e hora na **Minha área**.

## Como usar agora (modo local)

1. Abra o `docs/index.html` publicado. Veja "Publicar no GitHub Pages" abaixo.
2. Na primeira tela, escolha (os dois já vêm com o catálogo do Studio):
   - **Ver com dados de exemplo**: carrega clientes, agenda e financeiro fictícios para explorar o app. Dá para apagar depois em Configurações → "Apagar dados de exemplo".
   - **Começar do zero**: já vem com as profissionais Mima e Lorena, os 7 serviços do catálogo (fotos e preços por comprimento) e as mensagens prontas.
3. No modo local, os dados ficam **só neste aparelho** (IndexedDB do navegador). Faça backup em Configurações → Backup.

## Instalar no celular

- **iPhone (Safari):** abra o link, toque em Compartilhar e depois em **Adicionar à Tela de Início**.
- **Android (Chrome):** abra o link, toque em ⋮ e depois em **Instalar app**. Também dá para usar o botão "Instalar" em Configurações.

## Publicar no GitHub Pages

1. Junte esta branch na `main`.
2. No GitHub, abra **Settings → Pages**. Em *Source*, escolha **Deploy from a branch** → `main` → pasta **`/docs`**.
3. O app fica em `https://<usuario>.github.io/Studio-mima-vasconcelos/`.
4. O link de agendamento para as clientes é o mesmo endereço terminando em `#agendar`. Ele aparece pronto em **Sua Página & Link Online**.

## Modo nuvem (vários aparelhos sincronizados) com Supabase

O modo local serve para uma pessoa num aparelho só. Para Mima e Lorena usarem a mesma agenda em celulares diferentes, e para a página de agendamento online receber pedidos de verdade, ligue a nuvem. O plano gratuito do Supabase basta.

1. Crie um projeto em [supabase.com](https://supabase.com).
2. Abra **SQL Editor**, cole todo o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**. O script cria:
   - a tabela `records`, com todos os dados do app;
   - a tabela `staff`, com quem pode entrar;
   - as regras de segurança;
   - a sincronização em tempo real;
   - as funções `public_agenda`, `public_request`, `public_my` e `public_cancel`, usadas pela área da cliente.
3. Em **Authentication → Users → Add user**, crie o login (e-mail e senha) de cada pessoa.
4. De volta ao SQL Editor, cadastre a equipe:

   ```sql
   insert into public.staff (email, pro_id, role, name) values
     ('email-da-mima@exemplo.com',   'mima',   'admin',        'Mima Vasconcelos'),
     ('email-da-lorena@exemplo.com', 'lorena', 'profissional', 'Lorena');
   ```

   - `admin` vê tudo.
   - `profissional` não vê despesas nem pagamentos de comissão, nem as telas de administração.
   - `pro_id` é o id da profissional no app: `mima` e `lorena` já vêm prontos.
5. Em **Project Settings → API**, copie a *Project URL* e a chave *anon public* para `docs/js/config.js`:

   ```js
   window.MIMA_CONFIG = {
     SUPABASE_URL: "https://xxxxxxxx.supabase.co",
     SUPABASE_ANON_KEY: "eyJhbGciOi..."
   };
   ```

6. Publique de novo. O app passa a pedir login. Para levar os dados que já estão no aparelho:
   - antes de ligar a nuvem, baixe um backup em Configurações → Backup;
   - depois de entrar como admin, restaure esse backup.
7. Em **Authentication → URL Configuration**, coloque o endereço do GitHub Pages em *Site URL*. Isso faz o "Esqueci a senha" funcionar.

### Como funciona a sincronização

- Cada aparelho guarda uma cópia local. O app abre na hora e funciona sem internet.
- As alterações feitas offline entram numa fila e são enviadas quando a conexão volta. O indicador fica em Configurações.
- As mudanças de um aparelho aparecem nos outros em tempo real.

## Segurança

- A chave `anon` do Supabase **pode** ficar no `config.js`: ela é pública por natureza. A proteção vem das regras RLS do `schema.sql`. Sem login cadastrado em `staff`, ninguém lê nem grava nada.
- A área da cliente só consegue chamar quatro funções:
  - **`public_agenda`** devolve o catálogo, os horários de funcionamento e os horários ocupados, **sem nomes de clientes**.
  - **`public_request`** grava o pré-agendamento. Os preços são **recalculados no servidor**, não pelo que o navegador manda. Também limita os pedidos: até 3 em aberto por telefone e até 40 por hora no total.
  - **`public_my`** devolve o status de um pedido para quem tem o código secreto dele. Esse código é gerado na hora do pedido e fica só no celular da cliente.
  - **`public_cancel`** deixa a cliente cancelar o próprio pedido enquanto ele não foi agendado.
- **Nunca** coloque a chave `service_role` no app.
- O PIN de bloqueio (Configurações) protege o app aberto no aparelho e é guardado como hash SHA-256.
- O app usa Content-Security-Policy: só carrega scripts próprios e só conecta ao Supabase.

## Estrutura

```
docs/                  ← o app (publicado pelo GitHub Pages)
  index.html
  manifest.webmanifest, sw.js   ← PWA e modo offline
  css/app.css          ← identidade visual / design system
  js/config.js         ← liga o modo nuvem (Supabase)
  js/store.js          ← dados: local (IndexedDB) ou nuvem (Supabase)
  js/core.js           ← utilidades, menu, folhas, formulários
  js/agenda.js, clientes.js, financeiro.js, catalogo.js, pedidos.js,
     equipe.js, relatorios.js, ajustes.js, publico.js, main.js
  fonts/               ← Montserrat e Mrs Saint Delafield (licença OFL)
  img/                 ← ícones do app, imagem de compartilhamento e fotos do catálogo (img/servicos/)
supabase/schema.sql    ← banco de dados da nuvem
```

O app não precisa de build: é HTML, CSS e JavaScript puros. Para atualizar, edite os arquivos em `docs/` e publique. Ao mudar arquivos, aumente a versão (`?v=` no `index.html`, `CACHE` no `sw.js` e `M.VERSION` no `main.js`) para os celulares baixarem a versão nova.

## Créditos

- Fontes: [Montserrat](https://github.com/JulietaUla/Montserrat) e [Mrs Saint Delafield](https://fonts.google.com/specimen/Mrs+Saint+Delafield), licença SIL Open Font License (`docs/fonts/OFL.txt`).
- [supabase-js](https://github.com/supabase/supabase-js) (MIT) e [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT), em `docs/js/vendor/`.
