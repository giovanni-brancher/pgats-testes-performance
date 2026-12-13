import http from 'k6/http';
import baseUrl from '../baseUrl.js';

function cadastrarUsuario(nome, email, senha) {
  return http.post(`${baseUrl}/auth/register`,
    JSON.stringify({ name: nome, email: email, password: senha }),
    { headers: { 'Content-Type': 'application/json' } }
  );
}

export default cadastrarUsuario;
