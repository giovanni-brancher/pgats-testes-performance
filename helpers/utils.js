import exec from 'k6/execution';

// Pega uma posição aleatória de um array (usado com os dados do SharedArray e com listas da resposta).
export function itemAleatorio(lista) {
  return lista[Math.floor(Math.random() * lista.length)];
}

// id do VU + iteração + timestamp: a combinação não se repete nem entre execuções diferentes do teste.
export function sufixoUnico() {
  return `${exec.vu.idInTest}_${exec.vu.iterationInInstance}_${Date.now()}`;
}
