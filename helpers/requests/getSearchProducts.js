import http from 'k6/http';
import baseUrl from '../baseUrl.js';

function buscarProdutos(termo) {
  return http.get(`${baseUrl}/search/products?q=${termo}&limit=20`);
}

export default buscarProdutos;
