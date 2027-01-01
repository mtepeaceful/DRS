// Relação das 8 marchas medida na telemetria de 2026 (km/h por rpm, mediana das 22 poles):
// a 12 500 rpm a 1ª vai a ~106 km/h e a 8ª a ~362. Os motores de 2026 trocam a
// ~12 000–12 500 rpm, e na freada reduzem uma marcha por vez.
export const CORTE = [0, 106, 140, 171, 205, 245, 278, 323, 362];
export const RPM_MAX = 12500;
export const RPM_SOBE = 12100;
export const rpmDe = (kmh: number, m: number) =>
  Math.max(4200, (kmh / (CORTE[m] ?? CORTE[8] ?? 362)) * RPM_MAX);
/** A marcha certa para um km/h (a mais baixa que ainda não passa do ponto de troca). */
export const marchaCerta = (kmh: number) => {
  const m = CORTE.findIndex((_, k) => k > 0 && rpmDe(kmh, k) <= RPM_SOBE);
  return m < 1 ? 8 : m;
};

/** O giro do kart sobe direto com a velocidade, sem trocas (150 km/h é o corte). */
export const rpmDoKart = (kmh: number) => Math.min(RPM_MAX, Math.max(4200, (kmh / 150) * RPM_MAX));
