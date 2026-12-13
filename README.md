# Desafio de testes de performance com k6: API de eCommerce

Projeto de teste de performance feito com [k6](https://grafana.com/docs/k6/latest/) para o trabalho de conclusão da disciplina de Automação de Testes de Performance (PGATS).

A API testada é a [E-commerce Performance Lab API](https://github.com/tiagotaq/ecommerce_performance_lab_api), disponibilizada pelo professor. Ela roda local em `http://localhost:3000` e guarda tudo em memória.

Separei o teste em dois scripts, como o professor permitiu na aula 9:

- `tests/compra-modelo-fechado.js`: jornada de compra de um cliente novo (cadastro, login, catálogo, busca, carrinho, pedido). Usa **modelo fechado**, com ramp up, ramp down e think time.
- `tests/catalogo-modelo-aberto.js`: navegação no catálogo e consulta de pedidos. Usa **modelo aberto** (taxa de iterações por segundo), sem think time.

Dividi assim porque o modelo aberto não deve ter think time (aula 6 e aula 9: o `sleep` atrapalha manter a taxa), e a jornada de compra precisa dele para simular o tempo que o usuário leva entre uma ação e outra.

## Estrutura

```
desafio-k6-ecommerce/
├── tests/
│   ├── compra-modelo-fechado.js     # cenário com ramping-vus (modelo fechado)
│   └── catalogo-modelo-aberto.js    # cenário com ramping-arrival-rate (modelo aberto) + setup
├── helpers/
│   ├── baseUrl.js                   # BASE_URL lida da variável de ambiente
│   ├── metricas.js                  # classe que cria e alimenta as métricas customizadas
│   ├── utils.js                     # item aleatório de uma lista e sufixo único
│   └── requests/                    # uma requisição por arquivo (verbo + caminho)
│       ├── postRegister.js
│       ├── postLogin.js
│       ├── getProducts.js
│       ├── getProductById.js
│       ├── getSearchProducts.js
│       ├── postCartItems.js
│       ├── postOrders.js
│       └── getOrders.js
├── fixtures/
│   ├── clientes.json                # massa de dados para o cadastro de clientes
│   └── termos_busca.json            # termos usados na busca de produtos
├── reports/                         # HTML do web dashboard de cada execução
└── evidencias/                      # documento do bônus, prints e saída do terminal
```

## Como executar

### 1. Subir a API

Precisa de Node.js 18 ou superior.

```bash
git clone https://github.com/tiagotaq/ecommerce_performance_lab_api.git
cd ecommerce_performance_lab_api
npm install
npm start
```

A API sobe em `http://localhost:3000` (Swagger em `/api-docs`). Como os dados ficam em memória, reinicie a API antes de cada execução para começar com a base limpa.

### 2. Rodar os testes

Com o [k6 instalado](https://grafana.com/docs/k6/latest/set-up/install-k6/) (usei a versão 2.4.0), rode a partir da raiz deste projeto:

```bash
k6 run tests/compra-modelo-fechado.js
k6 run tests/catalogo-modelo-aberto.js
```

Para apontar para outra URL ou trocar o usuário admin, passe as variáveis de ambiente com `-e`:

```bash
k6 run -e BASE_URL=http://localhost:3000 tests/compra-modelo-fechado.js
k6 run -e BASE_URL=http://localhost:3000 -e EMAIL_ADMIN=admin@ecommerce.local -e SENHA_ADMIN=123456 tests/catalogo-modelo-aberto.js
```

Para um smoke test rápido antes da carga, dá para sobrescrever VUs e duração pela linha de comando:

```bash
k6 run --vus 2 --duration 15s tests/compra-modelo-fechado.js
```

### 3. Gerar o web dashboard em HTML

Git Bash:

```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_PERIOD=2s K6_WEB_DASHBOARD_EXPORT=reports/relatorio-modelo-fechado.html k6 run tests/compra-modelo-fechado.js
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_PERIOD=2s K6_WEB_DASHBOARD_EXPORT=reports/relatorio-modelo-aberto.html k6 run tests/catalogo-modelo-aberto.js
```

PowerShell:

```powershell
$env:K6_WEB_DASHBOARD="true"; $env:K6_WEB_DASHBOARD_PERIOD="2s"; $env:K6_WEB_DASHBOARD_EXPORT="reports/relatorio-modelo-fechado.html"; k6 run tests/compra-modelo-fechado.js
$env:K6_WEB_DASHBOARD_EXPORT="reports/relatorio-modelo-aberto.html"; k6 run tests/catalogo-modelo-aberto.js
```

No PowerShell as variáveis continuam valendo enquanto o terminal estiver aberto, por isso na segunda linha só troco o nome do arquivo.

Os relatórios da minha execução estão em [reports/relatorio-modelo-fechado.html](reports/relatorio-modelo-fechado.html) e [reports/relatorio-modelo-aberto.html](reports/relatorio-modelo-aberto.html).

> **Os thresholds vão falhar e o k6 vai terminar com código 99.** Isso é esperado: os thresholds seguem o SLO da API (média de até 400 ms e até 1% de erros), e alguns endpoints da API não cumprem esse SLO quando recebem carga. Eu não afrouxei os limites para o teste passar. Documentei os endpoints que estouram em [evidencias/relatorio-bonus.md](evidencias/relatorio-bonus.md).

## Onde apliquei cada conceito

### Ramp up e ramp down (stages)

[tests/compra-modelo-fechado.js, linhas 35 a 39](tests/compra-modelo-fechado.js#L35-L39)

O cenário sobe de 0 para 20 usuários virtuais em 30 segundos (ramp up), mantém os 20 por 2m30s (platô) e desce para 0 em 30 segundos (ramp down). Deixei o platô cinco vezes maior que a rampa, como o slide de teste de carga média recomenda, para ver o comportamento da API depois que a carga estabiliza. O `gracefulRampDown` (linha 40) dá 10 segundos para os VUs terminarem a iteração em andamento durante a descida.

O script do modelo aberto também tem rampa, só que de taxa: sobe de 5 para 20 iterações por segundo, mantém e desce ([tests/catalogo-modelo-aberto.js, linhas 32 a 36](tests/catalogo-modelo-aberto.js#L32-L36)).

### Think time (sleep)

[tests/compra-modelo-fechado.js, linhas 83, 91, 98, 113 e 119](tests/compra-modelo-fechado.js#L83)

Entre as etapas da compra o VU espera um tempo aleatório entre 1 e 3 segundos com `sleep(Math.random() * 2 + 1)`, simulando o tempo que o cliente leva olhando o catálogo e decidindo antes da próxima ação. Usei `Math.random()` para o tempo não ser sempre igual, como sugere a apostila (seção 3.5).

No script do modelo aberto não tem `sleep` de propósito (comentário na [linha 81](tests/catalogo-modelo-aberto.js#L81)). Ali a taxa define a carga, e o think time só obrigaria o k6 a usar mais VUs para manter a mesma taxa.

### Checks

- [tests/compra-modelo-fechado.js, linhas 72, 77 a 80, 89, 96, 104, 108 e 117](tests/compra-modelo-fechado.js#L72)
- [tests/catalogo-modelo-aberto.js, linhas 64, 70, 75 e 79](tests/catalogo-modelo-aberto.js#L64)

Cada requisição tem um check do status code esperado (200 ou 201). No login também confiro se a resposta trouxe o token. Mantive as validações mínimas, porque o objetivo aqui é medir performance. A parte funcional fica com os testes funcionais.

### Thresholds

- [tests/compra-modelo-fechado.js, linhas 44 a 61](tests/compra-modelo-fechado.js#L44-L61)
- [tests/catalogo-modelo-aberto.js, linhas 39 a 50](tests/catalogo-modelo-aberto.js#L39-L50)

Os thresholds são o SLO passado no enunciado:

- `http_req_duration: ['avg<400']` e `http_req_failed: ['rate<0.01']` valem para o teste inteiro;
- os mesmos limites se repetem para cada endpoint, usando as métricas customizadas (`get_products_duration`, `post_orders_failed` etc.). Assim o resultado mostra qual endpoint cruzou o limite.

Não usei `abortOnFail` porque eu queria ver o teste até o fim, inclusive a rampa de descida, para comparar o comportamento da API com e sem carga.

### Geração dinâmica de dados únicos para cadastro

- [tests/compra-modelo-fechado.js, linhas 67 a 70](tests/compra-modelo-fechado.js#L67-L70)
- [helpers/utils.js, linhas 8 a 11](helpers/utils.js#L8-L11)

A cada iteração o script cadastra um cliente novo em `POST /auth/register`. A API devolve 409 se o e-mail já existir, então o e-mail precisa ser único. Pego um cliente da massa de dados e coloco um sufixo antes do `@`:

```js
`${exec.vu.idInTest}_${exec.vu.iterationInInstance}_${Date.now()}`
```

Exemplo de e-mail gerado: `ana.souza_7_3_1797169732171@teste.com`. O id do VU e a iteração não se repetem dentro da mesma execução, e o `Date.now()` evita repetição entre execuções diferentes. Usei o módulo `k6/execution` em vez de `__VU` e `__ITER`, que a documentação do k6 não recomenda mais.

### Reaproveitamento de dados de outra request

- **Token do login:** [tests/compra-modelo-fechado.js, linha 81](tests/compra-modelo-fechado.js#L81) pega o token com `resLogin.json('token')`. As linhas 102, 106 e 115 usam esse token no carrinho e nos pedidos. Os helpers montam o header `Authorization: Bearer <token>` ([helpers/requests/postCartItems.js, linha 7](helpers/requests/postCartItems.js#L7), [helpers/requests/postOrders.js, linha 7](helpers/requests/postOrders.js#L7) e [helpers/requests/getOrders.js, linha 6](helpers/requests/getOrders.js#L6)).
- **Dados do cadastro no login:** o login da [linha 75](tests/compra-modelo-fechado.js#L75) usa o e-mail gerado no cadastro (linha 68) e a senha do cliente.
- **Id do produto:** o id que vai para o carrinho sai da resposta do `GET /products` ([tests/compra-modelo-fechado.js, linhas 101 e 102](tests/compra-modelo-fechado.js#L101-L102)). No modelo aberto, o mesmo acontece para abrir o detalhe do produto em `GET /products/:id` ([tests/catalogo-modelo-aberto.js, linhas 67 e 68](tests/catalogo-modelo-aberto.js#L67-L68)).
- **Token do setup:** o token que o `setup` devolve chega na função principal pelo parâmetro `data`, e o `GET /orders` usa esse token ([tests/catalogo-modelo-aberto.js, linhas 56, 60 e 77](tests/catalogo-modelo-aberto.js#L56)).

### Variáveis de ambiente

- [helpers/baseUrl.js, linha 2](helpers/baseUrl.js#L2): `BASE_URL`, com `http://localhost:3000` como padrão quando não for informada.
- [tests/catalogo-modelo-aberto.js, linhas 12 e 13](tests/catalogo-modelo-aberto.js#L12-L13): `EMAIL_ADMIN` e `SENHA_ADMIN`, usadas no login do `setup`, com o usuário de demonstração da API como padrão.

O código lê as variáveis com `__ENV`, e os valores entram na execução com `-e NOME=valor` (exemplos na seção [Como executar](#como-executar)). O web dashboard também é configurado por variáveis de ambiente (`K6_WEB_DASHBOARD`, `K6_WEB_DASHBOARD_EXPORT` e `K6_WEB_DASHBOARD_PERIOD`).

### Massa de dados em arquivo externo com SharedArray (data driven test)

- [tests/compra-modelo-fechado.js, linhas 16 e 17](tests/compra-modelo-fechado.js#L16-L17)
- [tests/catalogo-modelo-aberto.js, linha 15](tests/catalogo-modelo-aberto.js#L15)

Os scripts leem os arquivos da pasta `fixtures` com `open()` e guardam o conteúdo em um `SharedArray`. Os VUs compartilham a mesma cópia dos dados, o que economiza memória:

- [fixtures/clientes.json](fixtures/clientes.json) tem 50 clientes com `name`, `email` e `password`, as mesmas chaves do body do `POST /auth/register`;
- [fixtures/termos_busca.json](fixtures/termos_busca.json) tem 15 termos para o `GET /search/products`, todos tirados dos nomes de produtos da API.

Cada iteração sorteia uma posição da lista com a função `itemAleatorio` ([helpers/utils.js, linhas 3 a 6](helpers/utils.js#L3-L6)).

### Função setup

[tests/catalogo-modelo-aberto.js, linhas 53 a 57](tests/catalogo-modelo-aberto.js#L53-L57)

O `setup` roda uma vez antes dos VUs começarem. Ele faz o login do admin e devolve o token. A função principal recebe esse token no parâmetro `data` ([linha 60](tests/catalogo-modelo-aberto.js#L60)). Nesse script o login não é o que estou testando, então ele acontece uma vez só e não entra na carga.

### Métricas customizadas

- [helpers/metricas.js](helpers/metricas.js)
- [tests/compra-modelo-fechado.js, linhas 20 a 27](tests/compra-modelo-fechado.js#L20-L27)
- [tests/catalogo-modelo-aberto.js, linhas 17 a 20](tests/catalogo-modelo-aberto.js#L17-L20)

Criei a classe `MetricasEndpoint`, que recebe o nome do endpoint e cria três métricas com ele:

- `<endpoint>_duration` (Trend): duração de cada requisição (`res.timings.duration`);
- `<endpoint>_failed` (Rate): se a requisição falhou (status fora da faixa 2xx/3xx);
- `<endpoint>_reqs` (Counter): quantidade de requisições.

Depois de cada requisição o teste chama `alimentar(res)` (por exemplo, [tests/compra-modelo-fechado.js, linha 71](tests/compra-modelo-fechado.js#L71)). Fiz isso para ter a duração e a taxa de erro separadas por endpoint e poder colocar threshold em cada um. As métricas padrão do k6 misturam todas as requisições.

Também criei o Counter `pedidos_criados` ([tests/compra-modelo-fechado.js, linha 27](tests/compra-modelo-fechado.js#L27), alimentado nas linhas 109 a 111), que conta só os pedidos que a API criou com sucesso.

### Carga com modelo fechado (quantidade de usuários virtuais)

[tests/compra-modelo-fechado.js, linhas 30 a 42](tests/compra-modelo-fechado.js#L30-L42)

O cenário `compra_modelo_fechado` usa o executor `ramping-vus`. A quantidade de VUs define a carga, e cada VU só manda a próxima requisição depois de receber a resposta da anterior. Se a API ficar lenta, a quantidade de requisições por segundo cai junto. Esse modelo combina com um cliente logado fazendo uma compra, que espera cada tela carregar.

### Carga com modelo aberto (throughput)

[tests/catalogo-modelo-aberto.js, linhas 23 a 38](tests/catalogo-modelo-aberto.js#L23-L38)

O cenário `catalogo_modelo_aberto` usa o executor `ramping-arrival-rate`. Aqui a taxa define a carga: `startRate: 5` com `timeUnit: '1s'` começa em 5 iterações por segundo e os stages levam até 20 iterações por segundo. Como cada iteração faz 4 requisições, isso dá cerca de 80 requisições por segundo no platô. O k6 inicia as iterações nessa taxa mesmo que a API demore a responder, como acontece com visitantes chegando no catálogo de uma loja.

Para manter a taxa o k6 precisa de VUs livres, por isso deixei `preAllocatedVUs: 60` e `maxVUs: 100`. Cheguei nesse número pela conta taxa × duração da iteração: no pico cada iteração levou cerca de 2,9 s, e 20 × 2,9 ≈ 58 VUs. Os 60 pré-alocados deram conta, e o `maxVUs` fica de reserva.

### Modularização

- [helpers/requests/](helpers/requests/): cada requisição tem seu próprio arquivo, nomeado com verbo + caminho (`postLogin.js`, `getProducts.js`...). Cada arquivo exporta por padrão uma função com nome de ação (`realizarLogin`, `cadastrarUsuario`, `listarProdutos`, `buscarProdutos`, `adicionarItemCarrinho`, `finalizarPedido`, `listarPedidos`, `consultarProduto`).
- [helpers/baseUrl.js](helpers/baseUrl.js): a URL base fica num lugar só, em vez de repetida em cada request.
- [helpers/utils.js](helpers/utils.js) e [helpers/metricas.js](helpers/metricas.js): funções e classe reaproveitadas pelos dois scripts.
- Os scripts só importam o que usam ([tests/compra-modelo-fechado.js, linhas 5 a 13](tests/compra-modelo-fechado.js#L5-L13) e [tests/catalogo-modelo-aberto.js, linhas 4 a 10](tests/catalogo-modelo-aberto.js#L4-L10)). Os dois testes usam os mesmos helpers de login, produtos, busca e pedidos.

## Resultado e bônus

Com a carga destes testes, encontrei quatro endpoints que não cumprem o SLO (média de até 400 ms e até 1% de erros):

| Endpoint | Problema | Valor medido | Execução |
|---|---|---|---|
| `POST /orders` | taxa de erros (503) | 75,28% | modelo fechado, ~11 req/s |
| `GET /orders` | taxa de erros (503) | 26,87% | modelo aberto, ~66 req/s |
| `GET /products` | duração média | 707,86 ms | modelo aberto, ~66 req/s |
| `GET /search/products` | duração média | 1,69 s | modelo aberto, ~66 req/s |

Os demais endpoints ficaram dentro do SLO nas duas execuções. `GET /products/:id`, por exemplo, teve média de 1,59 ms no mesmo teste em que a listagem passou de 700 ms.

O documento com as evidências (requisições, saída do terminal, prints do dashboard e a análise por faixa de carga) está em [evidencias/relatorio-bonus.md](evidencias/relatorio-bonus.md). A mesma versão em HTML, com os prints e a saída do terminal embutidos num arquivo só, está em [evidencias/relatorio-bonus.html](evidencias/relatorio-bonus.html).

## Referências

- Apostila da disciplina: seções 2.5 (User Think Time), 3.12 (variáveis de ambiente), 3.13 (Checks), 3.14 (Thresholds), 3.18 (Stages), 3.19 (Scenarios) e 3.20 (Data-Driven Testing).
- Slides da disciplina: tipos de teste de carga (teste de carga média, ramp up e ramp down), SLI/SLO/SLA, média e percentil.
- Aula 6: modelo fechado e modelo aberto. Aula 7: estrutura do script, checks, thresholds, stages e tipos de métrica. Aula 8: POST com body e headers, dados únicos com `k6/execution`, token, variáveis de ambiente, `setup` e `SharedArray`. Aula 9: métricas customizadas, cenários, web dashboard e modularização.
- Documentação do k6: [scenarios](https://grafana.com/docs/k6/latest/using-k6/scenarios/), [thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/), [execution context variables](https://grafana.com/docs/k6/latest/using-k6/execution-context-variables/), [SharedArray](https://grafana.com/docs/k6/latest/javascript-api/k6-data/sharedarray/), [métricas customizadas](https://grafana.com/docs/k6/latest/using-k6/metrics/create-custom-metrics/), [web dashboard](https://grafana.com/docs/k6/latest/results-output/web-dashboard/).
