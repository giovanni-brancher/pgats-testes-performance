# Bônus: endpoints da API de eCommerce fora do SLO

Reuni aqui as evidências dos endpoints da [E-commerce Performance Lab API](https://github.com/tiagotaq/ecommerce_performance_lab_api) que não cumpriram o SLO durante os testes de carga deste projeto.

**SLO (enunciado do trabalho), para todos os endpoints:**

- duração média das requisições de até 400 ms;
- no máximo 1% de erros da aplicação.

**Ambiente:** API rodando local com `npm start` (`http://localhost:3000`), k6 v2.4.0, Windows 11, gerador de carga e API na mesma máquina. Reiniciei a API antes de cada execução para começar com a base limpa.

## Resumo

Encontrei quatro endpoints fora do SLO:

| # | Endpoint | Problema | Valor medido | SLO | Execução |
|---|---|---|---|---|---|
| 1 | `POST /orders` | taxa de erros | **75,28%** (268 de 356) | até 1% | modelo fechado, ~11 req/s |
| 2 | `GET /orders` | taxa de erros | **26,87%** (665 de 2474) | até 1% | modelo aberto, ~66 req/s |
| 3 | `GET /products` | duração média | **707,86 ms** | até 400 ms | modelo aberto, ~66 req/s |
| 4 | `GET /search/products` | duração média | **1,69 s** | até 400 ms | modelo aberto, ~66 req/s |

Todos os erros são `503` gerados pela própria API. Nenhuma requisição recebeu 4xx, ou seja, o teste não enviou nenhuma requisição inválida (detalhes na seção [Os erros são da aplicação](#os-erros-são-da-aplicação)).

Arquivos usados como evidência:

- saída do terminal: [saida-terminal-modelo-fechado.txt](saida-terminal-modelo-fechado.txt) e [saida-terminal-modelo-aberto.txt](saida-terminal-modelo-aberto.txt);
- web dashboard: [../reports/relatorio-modelo-fechado.html](../reports/relatorio-modelo-fechado.html) e [../reports/relatorio-modelo-aberto.html](../reports/relatorio-modelo-aberto.html);
- prints do dashboard: pasta [prints](prints/).

## Como reproduzir

```bash
# terminal 1, na pasta da API
npm install
npm start

# terminal 2, na raiz deste projeto (reiniciar a API entre uma execução e outra)
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_PERIOD=2s K6_WEB_DASHBOARD_EXPORT=reports/relatorio-modelo-fechado.html k6 run --out csv=reports/resultado-modelo-fechado.csv tests/compra-modelo-fechado.js
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_PERIOD=2s K6_WEB_DASHBOARD_EXPORT=reports/relatorio-modelo-aberto.html k6 run --out csv=reports/resultado-modelo-aberto.csv tests/catalogo-modelo-aberto.js
```

O `--out csv` grava cada requisição com o status code e o horário. Usei esse arquivo para contar os status por endpoint e montar a tabela por faixa de tempo mais abaixo. Os CSVs não estão no repositório porque passam de 4 MB, mas o comando acima gera os dois de novo.

Para cada endpoint criei métricas customizadas com o nome do endpoint (`post_orders_duration`, `post_orders_failed`, `post_orders_reqs` etc.) e thresholds com os valores do SLO. Quando o endpoint não cumpre o SLO, o k6 marca o threshold com ✗ no final da execução.

---

## 1. `POST /orders`: 75,28% de erros

**Requisição** ([helpers/requests/postOrders.js](../helpers/requests/postOrders.js)):

```js
function finalizarPedido(token) {
  return http.post(`${baseUrl}/orders`, null,
    { headers: { Authorization: `Bearer ${token}` } }
  );
}
```

O teste chama essa função na jornada de compra, depois de colocar um produto no carrinho, com o token do cliente que acabou de fazer login ([tests/compra-modelo-fechado.js, linhas 106 a 111](../tests/compra-modelo-fechado.js#L106-L111)):

```js
let resOrder = finalizarPedido(token);
postOrdersMetricas.alimentar(resOrder);
check(resOrder, { 'Post Orders - status code deve ser 201': (r) => r.status === 201 });
if (resOrder.status === 201) {
  pedidosCriados.add(1);
}
```

**Carga:** modelo fechado, 0 → 20 VUs em 30 s, 20 VUs por 2m30s, 20 → 0 em 30 s, com think time de 1 a 3 s entre as etapas. A média da execução foi de 11,36 requisições por segundo, somando todos os endpoints.

**Resultado** ([saida-terminal-modelo-fechado.txt](saida-terminal-modelo-fechado.txt)):

```
    post_orders_failed
    ✗ 'rate<0.01' rate=75.28%

    ✗ Post Orders - status code deve ser 201
      ↳  24% — ✓ 88 / ✗ 268

    pedidos_criados................: 88     0.401045/s
    post_orders_duration...........: avg=59.63ms min=51.35ms med=58.99ms max=78.96ms p(90)=66.16ms p(95)=67.09ms
    post_orders_failed.............: 75.28% 268 out of 356
    post_orders_reqs...............: 356    1.622407/s
```

De 356 tentativas de fechar pedido, só 88 deram certo. As outras 268 voltaram com `503`. A duração ficou baixa (59,63 ms em média): o endpoint falha rápido, sem demorar.

Na mesma execução, os outros seis endpoints da jornada ficaram com 0% de erro e média abaixo de 65 ms. Isso inclui `POST /cart/items`, que roda logo antes, com o mesmo token e o mesmo carrinho.

![Resumo do dashboard do modelo fechado: post_orders_failed em 75,3% e todas as outras taxas de falha em 0%](prints/fechado-02-summary.png)

O erro aparece mesmo com pouca carga. Nos primeiros 30 segundos, ainda subindo os VUs, a API recebia 7,6 req/s e o `POST /orders` já falhava em 44% das vezes:

| Faixa | req/s (todos os endpoints) | `POST /orders` erro | `POST /orders` média |
|---|---|---|---|
| 0–30 s | 7,6 | 44% | 60 ms |
| 30–60 s | 14,0 | 80% | 59 ms |
| 60–90 s | 13,1 | 84% | 60 ms |
| 90–120 s | 13,8 | 86% | 59 ms |
| 120–150 s | 13,6 | 79% | 60 ms |
| 150–180 s | 13,3 | 78% | 60 ms |
| 180–210 s | 7,5 | 51% | 59 ms |

![HTTP Performance overview do modelo fechado: a taxa de falha (roxo) fica com picos perto de 20% durante todo o platô, enquanto o p(95) da duração fica abaixo de 80 ms](prints/fechado-01-http-overview.png)

---

## 2. `GET /orders`: 26,87% de erros

**Requisição** ([helpers/requests/getOrders.js](../helpers/requests/getOrders.js)):

```js
function listarPedidos(token) {
  return http.get(`${baseUrl}/orders`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
}
```

O script do modelo aberto chama essa função com o token do admin, que vem do `setup` ([tests/catalogo-modelo-aberto.js, linhas 77 a 79](../tests/catalogo-modelo-aberto.js#L77-L79)):

```js
let resOrders = listarPedidos(data);
getOrdersMetricas.alimentar(resOrders);
check(resOrders, { 'Get Orders - status code deve ser 200': (r) => r.status === 200 });
```

**Carga:** modelo aberto (`ramping-arrival-rate`), de 5 até 20 iterações por segundo em 30 s, 20 it/s por 1m30s e descida para 0 em 30 s. Cada iteração faz 4 requisições, então o platô fica em torno de 80 req/s. A média da execução foi de 65,97 req/s.

**Resultado** ([saida-terminal-modelo-aberto.txt](saida-terminal-modelo-aberto.txt)):

```
    get_orders_failed
    ✗ 'rate<0.01' rate=26.87%

    ✗ Get Orders - status code deve ser 200
      ↳  73% — ✓ 1809 / ✗ 665

    get_orders_duration............: avg=58.3ms   min=49.31ms  med=58.71ms  max=75.44ms  p(90)=62.43ms  p(95)=63.81ms
    get_orders_failed..............: 26.87% 665 out of 2474
```

665 das 2474 consultas de pedidos voltaram com `503`. A taxa de erro sobe junto com a carga: 12% com 31 req/s, 17% com 57 req/s e entre 26% e 35% no platô de 80 req/s (tabela completa na seção [Degradação conforme a vazão](#degradação-conforme-a-vazão)).

Na execução do modelo fechado, com cerca de 11 req/s, esse mesmo endpoint teve 0% de erro (356 de 356 com 200). O problema só aparece com mais carga.

---

## 3. `GET /products`: média de 707,86 ms

**Requisição** ([helpers/requests/getProducts.js](../helpers/requests/getProducts.js)):

```js
function listarProdutos(pagina) {
  return http.get(`${baseUrl}/products?page=${pagina}&limit=20`);
}
```

O modelo aberto chama essa função no início de cada iteração, com uma página aleatória entre 1 e 250 ([tests/catalogo-modelo-aberto.js, linhas 61 a 64](../tests/catalogo-modelo-aberto.js#L61-L64)).

**Resultado:**

```
    get_products_duration
    ✗ 'avg<400' avg=707.86ms

    get_products_duration..........: avg=707.86ms min=50.73ms  med=801.57ms max=817.87ms p(90)=809.57ms p(95)=812.3ms
    get_products_failed............: 0.00%  0 out of 2474
```

A média ficou em 707,86 ms, quase o dobro do SLO. A mediana (801,57 ms) e o p(95) (812,3 ms) mostram que a lentidão não vem de poucos casos fora da curva: a maior parte das requisições levou cerca de 800 ms. O endpoint não retornou erro.

Com pouca carga ele é rápido. No modelo fechado (~11 req/s), a média foi de 59,96 ms. No modelo aberto, a média foi de 156 ms com 31 req/s, 408 ms com 57 req/s e travou em ~802 ms a partir de ~78 req/s.

---

## 4. `GET /search/products`: média de 1,69 s

**Requisição** ([helpers/requests/getSearchProducts.js](../helpers/requests/getSearchProducts.js)):

```js
function buscarProdutos(termo) {
  return http.get(`${baseUrl}/search/products?q=${termo}&limit=20`);
}
```

O termo sai da massa de dados `fixtures/termos_busca.json` ([tests/catalogo-modelo-aberto.js, linhas 72 a 75](../tests/catalogo-modelo-aberto.js#L72-L75)).

**Resultado:**

```
    get_search_products_duration
    ✗ 'avg<400' avg=1.69s

    get_search_products_duration...: avg=1.69s    min=51.16ms  med=2s       max=2.02s    p(90)=2.01s    p(95)=2.01s
    get_search_products_failed.....: 0.00%  0 out of 2474
```

Foi o pior caso de latência, com média de 1,69 s e mediana de 2 s. A degradação é brusca: com 31 req/s a busca respondia em 62 ms. Na faixa seguinte, com 56,8 req/s, a média subiu para 498 ms, e a partir de ~78 req/s praticamente todas as buscas levaram 2 s. No modelo fechado (~11 req/s), a média foi de 63,46 ms.

![HTTP Performance overview do modelo aberto: request rate subindo até 80/s e p(95) da duração indo para 2 s](prints/aberto-01-http-overview.png)

![Resumo do dashboard do modelo aberto: get_products_duration com média de 707 ms, get_search_products_duration com média acima de 1 s e get_orders_failed em 26,9%](prints/aberto-02-summary.png)

No print acima, o dashboard arredonda a média de `get_search_products_duration` para "1s". O valor exato (1,69 s) está na saída do terminal.

---

## Degradação conforme a vazão

Montei a tabela a partir do CSV do modelo aberto (`--out csv`), em faixas de 15 segundos. A coluna "req/s" soma todos os endpoints.

| Faixa | req/s | `GET /products` média | `GET /search/products` média | `GET /orders` erro | `GET /products/:id` média |
|---|---|---|---|---|---|
| 0–15 s | 31,5 | 156 ms | 62 ms | 12% | 1 ms |
| 15–30 s | 56,8 | 408 ms | 498 ms | 17% | 2 ms |
| 30–45 s | 77,7 | 801 ms | 1989 ms | 35% | 2 ms |
| 45–60 s | 80,0 | 802 ms | 2008 ms | 26% | 1 ms |
| 60–75 s | 79,9 | 802 ms | 2008 ms | 30% | 2 ms |
| 75–90 s | 79,9 | 803 ms | 2008 ms | 35% | 2 ms |
| 90–105 s | 80,0 | 803 ms | 2009 ms | 28% | 2 ms |
| 105–120 s | 80,0 | 803 ms | 2009 ms | 27% | 2 ms |
| 120–135 s | 69,0 | 746 ms | 1791 ms | 23% | 2 ms |
| 135–150 s | 24,9 | 188 ms | 205 ms | 12% | 2 ms |

Os três endpoints pioram quando a vazão sobe e melhoram de novo na rampa de descida. Na última faixa, com 24,9 req/s, a listagem já tinha voltado para 188 ms e a busca para 205 ms.

## Endpoint de controle

Para descartar gargalo na máquina, usei `GET /products/:id` como controle. Na mesma execução do modelo aberto, ele teve média de **1,59 ms** e 0% de erro (2474 requisições), inclusive no platô de 80 req/s. No modelo fechado, `POST /auth/register`, `POST /auth/login` e `POST /cart/items` tiveram média abaixo de 25 ms em todas as faixas de 30 segundos do teste. Se o gargalo fosse a máquina ou o gerador de carga, esses endpoints também teriam piorado.

O k6 também não ficou sem VUs: no pico usou 58 dos 60 pré-alocados (`vus max=58`) e não mostrou o aviso de "Insufficient VUs". A taxa planejada foi mantida.

## Os erros são da aplicação

Contei os status por endpoint nos CSVs das duas execuções:

| Endpoint | Modelo fechado | Modelo aberto |
|---|---|---|
| `POST /auth/register` | 201 × 356 | - |
| `POST /auth/login` | 200 × 356 | 200 × 1 (setup) |
| `GET /products` | 200 × 356 | 200 × 2474 |
| `GET /products/:id` | - | 200 × 2474 |
| `GET /search/products` | 200 × 356 | 200 × 2474 |
| `POST /cart/items` | 201 × 356 | - |
| `POST /orders` | 201 × 88, **503 × 268** | - |
| `GET /orders` | 200 × 356 | 200 × 1809, **503 × 665** |

Não houve nenhum 400, 401, 404 ou 409. Como os cadastros usam e-mail único e o token vem de um login válido, todas as requisições enviadas estavam corretas. Os únicos erros foram `503`.

O log da API registra cada um desses erros com a mensagem abaixo, e a quantidade bate com o k6: 268 linhas na execução do modelo fechado e 665 na do aberto.

```
[2026-12-13T13:50:58.332Z] Error: Falha temporária ao processar a solicitação
```

## Observação sobre modelo fechado e modelo aberto

Com 20 VUs e think time, o modelo fechado ficou entre 11 e 14 req/s. Nessa carga só o `POST /orders` apareceu, porque ele já falha com pouca carga. A lentidão de `GET /products` e `GET /search/products` e os erros de `GET /orders` só apareceram no modelo aberto, que manteve 80 req/s mesmo com a API respondendo devagar.

No modelo fechado, se a busca passa a levar 2 s, cada VU demora mais para mandar a próxima requisição e a carga cai sozinha, como vimos na aula 6. No modelo aberto o k6 mantém a taxa e coloca mais VUs para isso: no pico foram 58 VUs ativos para sustentar 20 iterações por segundo.
