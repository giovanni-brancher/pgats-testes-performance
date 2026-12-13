import http from 'k6/http';
import baseUrl from '../baseUrl.js';

function realizarLogin(email, senha) {
  return http.post(`${baseUrl}/auth/login`,
    JSON.stringify({ email: email, password: senha }),
    { headers: { 'Content-Type': 'application/json' } }
  );
}

export default realizarLogin;
