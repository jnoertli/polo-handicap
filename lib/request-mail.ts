/** Entwurf einer Anfrage an einen Verband (nur Text, es wird nichts verschickt). */
type Lang = "en" | "es" | "pt" | "fr" | "de" | "it";

const LANG_BY_COUNTRY: Record<string, Lang> = {
  AR: "es", MX: "es", ES: "es", UY: "es", PY: "es", PE: "es", CL: "es", CO: "es", GT: "es", EC: "es",
  CR: "es", NI: "es", DO: "es", VE: "es", BO: "es", SV: "es",
  BR: "pt", PT: "pt", FR: "fr", MC: "fr", DE: "de", AT: "de", CH: "de", LI: "de", IT: "it", SM: "it",
};

export const LANG_LABEL: Record<Lang, string> = { en: "English", es: "Español", pt: "Português", fr: "Français", de: "Deutsch", it: "Italiano" };
export const langFor = (code: string | null): Lang => (code && LANG_BY_COUNTRY[code]) || "en";

const T: Record<Lang, { subject: (n: string) => string; body: (n: string, site: string) => string }> = {
  en: {
    subject: (n) => `Request: current handicap list of ${n}`,
    body: (n, site) => `Dear Sir or Madam,

I am writing on behalf of HandicAPP, by Standing Rock, a free web app that brings the handicap lists of national polo associations together in one search. Where a player holds handicaps in several countries, the app shows them side by side, always with the list and the date each value comes from.

Could you please send us the current official handicap list of ${n}, as Excel, CSV, PDF or Word? Please include the date from which it applies and, if possible, whether it is a full list or a list of changes.

What we do with it:
- Each handicap is stored with its source (your association, file and date) and counts only for your country.
- We do not alter or estimate values. Anything we cannot read is left out.
- Handicap values are visible to registered members only.
- If you want the list removed or corrected, tell us and we will do it.

More about our sources: ${site}

If you prefer to send updates regularly, we are glad to receive them. Please tell us whom to contact for future lists.

Thank you very much.

Kind regards,
[Your name]
HandicAPP, by Standing Rock`,
  },
  es: {
    subject: (n) => `Solicitud: lista de handicaps vigente de ${n}`,
    body: (n, site) => `Estimados señores:

Les escribo en nombre de HandicAPP, by Standing Rock, una aplicación web gratuita que reúne en una sola búsqueda las listas de handicap de las asociaciones nacionales de polo. Si un jugador tiene handicaps en varios países, la aplicación los muestra uno al lado del otro, siempre con la lista y la fecha de cada valor.

¿Podrían enviarnos la lista oficial de handicaps vigente de ${n} en Excel, CSV, PDF o Word? Les pedimos indicar la fecha desde la que rige y, si es posible, si es una lista completa o solo de cambios.

Qué hacemos con ella:
- Cada handicap se guarda con su fuente (su asociación, archivo y fecha) y vale solo para su país.
- No modificamos ni estimamos valores. Lo que no podemos leer se omite.
- Los valores de handicap solo los ven los miembros registrados.
- Si desean que retiremos o corrijamos la lista, nos lo dicen y lo hacemos.

Más sobre nuestras fuentes: ${site}

Si prefieren enviarnos las actualizaciones periódicamente, será un gusto. Indíquennos a quién dirigirnos para próximas listas.

Muchas gracias.

Saludos cordiales,
[Su nombre]
HandicAPP, by Standing Rock`,
  },
  pt: {
    subject: (n) => `Pedido: lista de handicaps atual de ${n}`,
    body: (n, site) => `Prezados senhores,

escrevo em nome da HandicAPP, by Standing Rock, um aplicativo web gratuito que reúne, numa única busca, as listas de handicap das associações nacionais de polo. Quando um jogador tem handicaps em vários países, o aplicativo os mostra lado a lado, sempre com a lista e a data de cada valor.

Poderiam enviar-nos a lista oficial de handicaps em vigor de ${n}, em Excel, CSV, PDF ou Word? Pedimos que indiquem a data a partir da qual vale e, se possível, se é uma lista completa ou apenas de alterações.

O que fazemos com ela:
- Cada handicap é guardado com a sua fonte (a vossa associação, ficheiro e data) e vale apenas para o vosso país.
- Não alteramos nem estimamos valores. O que não conseguimos ler fica de fora.
- Os valores de handicap são visíveis apenas para membros registados.
- Se quiserem que removamos ou corrijamos a lista, basta avisar.

Mais sobre as nossas fontes: ${site}

Se preferirem enviar atualizações regularmente, teremos todo o gosto. Indiquem-nos a quem nos dirigir para as próximas listas.

Muito obrigado.

Com os melhores cumprimentos,
[O seu nome]
HandicAPP, by Standing Rock`,
  },
  fr: {
    subject: (n) => `Demande : liste de handicaps actuelle de ${n}`,
    body: (n, site) => `Madame, Monsieur,

je vous écris au nom de HandicAPP, by Standing Rock, une application web gratuite qui réunit en une seule recherche les listes de handicaps des fédérations nationales de polo. Lorsqu'un joueur a des handicaps dans plusieurs pays, l'application les affiche côte à côte, toujours avec la liste et la date de chaque valeur.

Pourriez-vous nous envoyer la liste officielle de handicaps en vigueur de ${n}, en Excel, CSV, PDF ou Word ? Merci d'indiquer la date à partir de laquelle elle s'applique et, si possible, s'il s'agit d'une liste complète ou d'une liste de changements.

Ce que nous en faisons :
- Chaque handicap est enregistré avec sa source (votre fédération, fichier et date) et ne vaut que pour votre pays.
- Nous ne modifions ni n'estimons aucune valeur. Ce que nous ne pouvons pas lire est omis.
- Les valeurs de handicap ne sont visibles que par les membres inscrits.
- Si vous souhaitez que nous retirions ou corrigions la liste, dites-le-nous et nous le ferons.

Plus d'informations sur nos sources : ${site}

Si vous préférez nous envoyer les mises à jour régulièrement, nous en serons ravis. Indiquez-nous la personne à contacter pour les prochaines listes.

Merci beaucoup.

Cordialement,
[Votre nom]
HandicAPP, by Standing Rock`,
  },
  de: {
    subject: (n) => `Anfrage: aktuelle Handicap-Liste von ${n}`,
    body: (n, site) => `Sehr geehrte Damen und Herren

ich schreibe im Namen von HandicAPP, by Standing Rock, einer kostenlosen Web-App, die die Handicap-Listen der nationalen Polo-Verbände in einer Suche vereint. Hat ein Spieler in mehreren Ländern Handicaps, zeigt die App sie nebeneinander, immer mit Liste und Datum des jeweiligen Wertes.

Könnten Sie uns die aktuelle offizielle Handicap-Liste von ${n} als Excel, CSV, PDF oder Word senden? Bitte geben Sie an, ab wann sie gilt und, wenn möglich, ob es eine vollständige Liste oder eine Änderungsliste ist.

Was wir damit tun:
- Jedes Handicap wird mit seiner Quelle (Ihr Verband, Datei und Datum) gespeichert und gilt nur für Ihr Land.
- Wir ändern oder schätzen keine Werte. Was wir nicht lesen können, lassen wir weg.
- Die Handicap-Werte sehen nur registrierte Mitglieder.
- Wenn Sie die Liste entfernt oder korrigiert haben möchten, genügt ein Hinweis.

Mehr zu unseren Quellen: ${site}

Wenn Sie uns Aktualisierungen regelmässig senden möchten, freuen wir uns. Nennen Sie uns bitte die Ansprechperson für künftige Listen.

Vielen Dank.

Freundliche Grüsse
[Ihr Name]
HandicAPP, by Standing Rock`,
  },
  it: {
    subject: (n) => `Richiesta: lista handicap attuale di ${n}`,
    body: (n, site) => `Gentili signore e signori,

vi scrivo a nome di HandicAPP, by Standing Rock, un'app web gratuita che riunisce in un'unica ricerca le liste handicap delle federazioni nazionali di polo. Se un giocatore ha handicap in più paesi, l'app li mostra affiancati, sempre con la lista e la data di ogni valore.

Potreste inviarci la lista ufficiale degli handicap in vigore di ${n}, in Excel, CSV, PDF o Word? Vi chiediamo di indicare la data da cui vale e, se possibile, se è una lista completa o solo di variazioni.

Cosa ne facciamo:
- Ogni handicap viene salvato con la sua fonte (la vostra federazione, file e data) e vale solo per il vostro paese.
- Non modifichiamo né stimiamo i valori. Ciò che non riusciamo a leggere viene omesso.
- I valori degli handicap sono visibili solo ai membri registrati.
- Se desiderate che rimuoviamo o correggiamo la lista, basta dircelo.

Maggiori informazioni sulle nostre fonti: ${site}

Se preferite inviarci gli aggiornamenti regolarmente, ne saremo lieti. Indicateci a chi rivolgerci per le prossime liste.

Grazie mille.

Cordiali saluti,
[Il suo nome]
HandicAPP, by Standing Rock`,
  },
};

export function requestMail(lang: Lang, assocName: string, sourcesUrl: string) {
  return { subject: T[lang].subject(assocName), body: T[lang].body(assocName, sourcesUrl) };
}
