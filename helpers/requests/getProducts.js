import http from 'k6/http';
import baseUrl from '../baseUrl.js';

function listarProdutos(pagina) {
  return http.get(`${baseUrl}/products?page=${pagina}&limit=20`);
}

export default listarProdutos;
