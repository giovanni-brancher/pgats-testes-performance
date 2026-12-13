import http from 'k6/http';
import baseUrl from '../baseUrl.js';

function consultarProduto(idProduto) {
  return http.get(`${baseUrl}/products/${idProduto}`);
}

export default consultarProduto;
