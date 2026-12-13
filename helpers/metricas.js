import { Trend, Rate, Counter } from 'k6/metrics';

// Agrupa as métricas customizadas de um endpoint. O nome passado vira o prefixo
// (ex.: get_products -> get_products_duration, get_products_failed, get_products_reqs).
// Com isso consigo colocar threshold separado para cada endpoint.
class MetricasEndpoint {
  constructor(nome) {
    this.duration = new Trend(`${nome}_duration`, true);
    this.failed = new Rate(`${nome}_failed`);
    this.reqs = new Counter(`${nome}_reqs`);
  }

  alimentar(res) {
    this.duration.add(res.timings.duration);
    this.failed.add(res.status < 200 || res.status >= 400);
    this.reqs.add(1);
  }
}

export default MetricasEndpoint;
