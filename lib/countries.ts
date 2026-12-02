/**
 * Position der Marker auf der Weltkugel und ID im Weltkarten-Datensatz (ISO-3166 numerisch).
 * Bewusst von Hand gepflegt: Mittelpunkte per Rechnung wären bei Ländern mit Übersee-Gebieten
 * (USA, Frankreich, Spanien …) verschoben. Neue Länder hier ergänzen.
 */
export type CountryGeo = { lon: number; lat: number; id: string };

export const COUNTRY_GEO: Record<string, CountryGeo> = {
  AR: { lon: -64.2, lat: -34.6, id: "032" },
  US: { lon: -98.5, lat: 39.5, id: "840" },
  GB: { lon: -1.5, lat: 52.8, id: "826" },
  IE: { lon: -8.0, lat: 53.2, id: "372" },
  ES: { lon: -3.7, lat: 40.2, id: "724" },
  PT: { lon: -8.0, lat: 39.6, id: "620" },
  FR: { lon: 2.4, lat: 46.6, id: "250" },
  DE: { lon: 10.4, lat: 51.1, id: "276" },
  CH: { lon: 8.2, lat: 46.8, id: "756" },
  AT: { lon: 14.1, lat: 47.6, id: "040" },
  IT: { lon: 12.5, lat: 42.8, id: "380" },
  NL: { lon: 5.3, lat: 52.2, id: "528" },
  BE: { lon: 4.6, lat: 50.6, id: "056" },
  AU: { lon: 134.0, lat: -25.7, id: "036" },
  NZ: { lon: 172.0, lat: -41.5, id: "554" },
  BR: { lon: -52.0, lat: -10.8, id: "076" },
  CL: { lon: -71.0, lat: -33.5, id: "152" },
  UY: { lon: -56.0, lat: -32.8, id: "858" },
  MX: { lon: -102.5, lat: 23.6, id: "484" },
  CA: { lon: -100.0, lat: 56.0, id: "124" },
  ZA: { lon: 24.5, lat: -29.0, id: "710" },
  IN: { lon: 78.9, lat: 22.5, id: "356" },
  PK: { lon: 69.3, lat: 30.0, id: "586" },
  AE: { lon: 54.4, lat: 23.9, id: "784" },
  SA: { lon: 45.0, lat: 24.0, id: "682" },
};
