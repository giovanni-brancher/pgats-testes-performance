import http from 'k6/http';
import baseUrl from '../baseUrl.js';

// O pedido é criado a partir do carrinho do usuário, por isso não tem body.
function finalizarPedido(token) {
  return http.post(`${baseUrl}/orders`, null,
    { headers: { Authorization: `Bearer ${token}` } }
  );
}

export default finalizarPedido;
