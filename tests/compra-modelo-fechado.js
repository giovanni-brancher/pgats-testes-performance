import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { Counter } from 'k6/metrics';

import cadastrarUsuario from '../helpers/requests/postRegister.js';
import realizarLogin from '../helpers/requests/postLogin.js';
import listarProdutos from '../helpers/requests/getProducts.js';
import buscarProdutos from '../helpers/requests/getSearchProducts.js';
import adicionarItemCarrinho from '../helpers/requests/postCartItems.js';
import finalizarPedido from '../helpers/requests/postOrders.js';
import listarPedidos from '../helpers/requests/getOrders.js';
import MetricasEndpoint from '../helpers/metricas.js';
import { itemAleatorio, sufixoUnico } from '../helpers/utils.js';

// Massa de dados lida dos arquivos da pasta fixtures (data driven test)
const clientes = new SharedArray('clientes', () => JSON.parse(open('../fixtures/clientes.json')));
const termosBusca = new SharedArray('termos_busca', () => JSON.parse(open('../fixtures/termos_busca.json')));

// Métricas customizadas por endpoint
const postRegisterMetricas = new MetricasEndpoint('post_register');
const postLoginMetricas = new MetricasEndpoint('post_login');
const getProductsMetricas = new MetricasEndpoint('get_products');
const getSearchProductsMetricas = new MetricasEndpoint('get_search_products');
const postCartItemsMetricas = new MetricasEndpoint('post_cart_items');
const postOrdersMetricas = new MetricasEndpoint('post_orders');
const getOrdersMetricas = new MetricasEndpoint('get_orders');
const pedidosCriados = new Counter('pedidos_criados');

export const options = {
  scenarios: {
    // Modelo fechado: a carga é definida pela quantidade de usuários virtuais
    compra_modelo_fechado: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 20 },   // ramp up
        { duration: '2m30s', target: 20 }, // platô
        { duration: '30s', target: 0 },    // ramp down
      ],
      gracefulRampDown: '10s',
    },
  },
  // SLO da API: duração média de até 400ms e no máximo 1% de erros, para todos os endpoints
  thresholds: {
    http_req_duration: ['avg<400'],
    http_req_failed: ['rate<0.01'],
    post_register_duration: ['avg<400'],
    post_register_failed: ['rate<0.01'],
    post_login_duration: ['avg<400'],
    post_login_failed: ['rate<0.01'],
    get_products_duration: ['avg<400'],
    get_products_failed: ['rate<0.01'],
    get_search_products_duration: ['avg<400'],
    get_search_products_failed: ['rate<0.01'],
    post_cart_items_duration: ['avg<400'],
    post_cart_items_failed: ['rate<0.01'],
    post_orders_duration: ['avg<400'],
    post_orders_failed: ['rate<0.01'],
    get_orders_duration: ['avg<400'],
    get_orders_failed: ['rate<0.01'],
  },
};

export default function () {
  // Cadastro de cliente novo: o nome vem da massa de dados e o e-mail recebe um sufixo único,
  // porque a API não aceita e-mail repetido (409)
  const cliente = itemAleatorio(clientes);
  const email = cliente.email.replace('@', `_${sufixoUnico()}@`);

  let resRegister = cadastrarUsuario(cliente.name, email, cliente.password);
  postRegisterMetricas.alimentar(resRegister);
  check(resRegister, { 'Post Register - status code deve ser 201': (r) => r.status === 201 });

  // Login com o e-mail e a senha que acabaram de ser cadastrados
  let resLogin = realizarLogin(email, cliente.password);
  postLoginMetricas.alimentar(resLogin);
  check(resLogin, {
    'Post Login - status code deve ser 200': (r) => r.status === 200,
    'Post Login - deve retornar o token': (r) => r.json('token') !== undefined,
  });
  const token = resLogin.json('token');

  sleep(Math.random() * 2 + 1); // think time entre 1 e 3 segundos

  // Navega numa página aleatória do catálogo (são 5000 produtos, 20 por página)
  const pagina = Math.floor(Math.random() * 250) + 1;
  let resProducts = listarProdutos(pagina);
  getProductsMetricas.alimentar(resProducts);
  check(resProducts, { 'Get Products - status code deve ser 200': (r) => r.status === 200 });

  sleep(Math.random() * 2 + 1);

  const termo = itemAleatorio(termosBusca).q;
  let resSearch = buscarProdutos(termo);
  getSearchProductsMetricas.alimentar(resSearch);
  check(resSearch, { 'Get Search Products - status code deve ser 200': (r) => r.status === 200 });

  sleep(Math.random() * 2 + 1);

  // Escolhe um dos produtos que vieram na listagem e coloca no carrinho
  const idProduto = itemAleatorio(resProducts.json('items')).id;
  let resCart = adicionarItemCarrinho(idProduto, 1, token);
  postCartItemsMetricas.alimentar(resCart);
  check(resCart, { 'Post Cart Items - status code deve ser 201': (r) => r.status === 201 });

  let resOrder = finalizarPedido(token);
  postOrdersMetricas.alimentar(resOrder);
  check(resOrder, { 'Post Orders - status code deve ser 201': (r) => r.status === 201 });
  if (resOrder.status === 201) {
    pedidosCriados.add(1);
  }

  sleep(Math.random() * 2 + 1);

  let resOrders = listarPedidos(token);
  getOrdersMetricas.alimentar(resOrders);
  check(resOrders, { 'Get Orders - status code deve ser 200': (r) => r.status === 200 });

  sleep(Math.random() * 2 + 1);
}
