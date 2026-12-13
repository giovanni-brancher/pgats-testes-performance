import { check } from 'k6';
import { SharedArray } from 'k6/data';

import realizarLogin from '../helpers/requests/postLogin.js';
import listarProdutos from '../helpers/requests/getProducts.js';
import consultarProduto from '../helpers/requests/getProductById.js';
import buscarProdutos from '../helpers/requests/getSearchProducts.js';
import listarPedidos from '../helpers/requests/getOrders.js';
import MetricasEndpoint from '../helpers/metricas.js';
import { itemAleatorio } from '../helpers/utils.js';

const emailAdmin = __ENV.EMAIL_ADMIN || 'admin@ecommerce.local';
const senhaAdmin = __ENV.SENHA_ADMIN || '123456';

const termosBusca = new SharedArray('termos_busca', () => JSON.parse(open('../fixtures/termos_busca.json')));

const getProductsMetricas = new MetricasEndpoint('get_products');
const getProductByIdMetricas = new MetricasEndpoint('get_product_by_id');
const getSearchProductsMetricas = new MetricasEndpoint('get_search_products');
const getOrdersMetricas = new MetricasEndpoint('get_orders');

export const options = {
  scenarios: {
    // Modelo aberto: a carga é definida pela taxa de iterações por segundo (throughput),
    // independente de quanto a API demora para responder
    catalogo_modelo_aberto: {
      executor: 'ramping-arrival-rate',
      startRate: 5,
      timeUnit: '1s',
      preAllocatedVUs: 60,
      maxVUs: 100,
      stages: [
        { duration: '30s', target: 20 },   // sobe de 5 para 20 iterações por segundo
        { duration: '1m30s', target: 20 }, // mantém 20 iterações por segundo
        { duration: '30s', target: 0 },    // desce
      ],
    },
  },
  thresholds: {
    http_req_duration: ['avg<400'],
    http_req_failed: ['rate<0.01'],
    get_products_duration: ['avg<400'],
    get_products_failed: ['rate<0.01'],
    get_product_by_id_duration: ['avg<400'],
    get_product_by_id_failed: ['rate<0.01'],
    get_search_products_duration: ['avg<400'],
    get_search_products_failed: ['rate<0.01'],
    get_orders_duration: ['avg<400'],
    get_orders_failed: ['rate<0.01'],
  },
};

// Executa uma vez antes do teste: faz o login do admin e devolve o token para os VUs
export function setup() {
  let resLogin = realizarLogin(emailAdmin, senhaAdmin);
  return resLogin.json('token');
}

// "data" recebe o token retornado pelo setup
export default function (data) {
  const pagina = Math.floor(Math.random() * 250) + 1;
  let resProducts = listarProdutos(pagina);
  getProductsMetricas.alimentar(resProducts);
  check(resProducts, { 'Get Products - status code deve ser 200': (r) => r.status === 200 });

  // Abre o detalhe de um produto que veio na listagem
  const idProduto = itemAleatorio(resProducts.json('items')).id;
  let resProduct = consultarProduto(idProduto);
  getProductByIdMetricas.alimentar(resProduct);
  check(resProduct, { 'Get Product By Id - status code deve ser 200': (r) => r.status === 200 });

  const termo = itemAleatorio(termosBusca).q;
  let resSearch = buscarProdutos(termo);
  getSearchProductsMetricas.alimentar(resSearch);
  check(resSearch, { 'Get Search Products - status code deve ser 200': (r) => r.status === 200 });

  let resOrders = listarPedidos(data);
  getOrdersMetricas.alimentar(resOrders);
  check(resOrders, { 'Get Orders - status code deve ser 200': (r) => r.status === 200 });

  // Sem think time aqui: no modelo aberto o sleep atrapalharia manter a taxa definida
}
