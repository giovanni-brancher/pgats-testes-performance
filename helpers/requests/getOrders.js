import http from 'k6/http';
import baseUrl from '../baseUrl.js';

function listarPedidos(token) {
  return http.get(`${baseUrl}/orders`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
}

export default listarPedidos;
