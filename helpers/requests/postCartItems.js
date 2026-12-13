import http from 'k6/http';
import baseUrl from '../baseUrl.js';

function adicionarItemCarrinho(idProduto, quantidade, token) {
  return http.post(`${baseUrl}/cart/items`,
    JSON.stringify({ productId: idProduto, quantity: quantidade }),
    { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
  );
}

export default adicionarItemCarrinho;
