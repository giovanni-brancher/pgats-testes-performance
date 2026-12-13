// URL da API vem da variável de ambiente BASE_URL. Se não for passada, usa a API local.
const baseUrl = __ENV.BASE_URL || 'http://localhost:3000';

export default baseUrl;
