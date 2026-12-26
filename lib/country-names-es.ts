/** Spanische Ländernamen (wie auf aapolo.com) → englische Standardnamen. Unbekannte Namen bleiben unverändert; "No informado" = keine Angabe. */
const ES_TO_EN: Record<string, string> = {
  "Alemania": "Germany", "Arabia Saudí": "Saudi Arabia", "Bielorrusia": "Belarus", "Brasil": "Brazil", "Bélgica": "Belgium", "Canadá": "Canada",
  "Corea del Norte": "North Korea", "Corea del Sur": "South Korea", "Emiratos Árabes Unidos": "United Arab Emirates", "España": "Spain",
  "Estados Unidos": "United States", "Francia": "France", "Grecia": "Greece", "Hungría": "Hungary", "Irlanda": "Ireland", "Italia": "Italy",
  "Líbano": "Lebanon", "Malasia": "Malaysia", "México": "Mexico", "Noruega": "Norway", "Nueva Zelanda": "New Zealand", "Pakistán": "Pakistan",
  "Panamá": "Panama", "Países Bajos": "Netherlands", "Perú": "Peru", "Polonia": "Poland", "Reino Unido": "United Kingdom",
  "República Checa": "Czech Republic", "República Dominicana": "Dominican Republic", "Rusia": "Russia", "Singapur": "Singapore", "Siria": "Syria",
  "Sudáfrica": "South Africa", "Suecia": "Sweden", "Suiza": "Switzerland", "Tailandia": "Thailand", "Turquía": "Turkey", "Ucrania": "Ukraine",
};

export function countryToEnglish(name: string | null | undefined): string {
  const s = (name ?? "").trim();
  if (!s || /^no informado$/i.test(s)) return "";
  return ES_TO_EN[s] ?? s;
}
