// edition.ts
var empty = () => ({ version: 1, revision: 0, checkedAt: "", news: [], quotes: {}, feeds: {}, errors: [] });
var symbolKeys = ["ibov", "usd", "eur", "petr4", "vale3", "itub4", "bbdc4", "abev3", "mglu3", "btc", "eth", "sol", "xrp"];
var photoKeys = ["bolsa", "bitcoin", "petroleo", "dolar", "congresso", "trader", "celular", "real", "ny", "saopaulo", "compras", "varejo", "casa"];
var topicKeys = ["economia", "negocios", "mercados", "politica", "investimentos", "financas", "mundo", "cripto"];
var hosts = ["agenciabrasil.ebc.com.br", "www.camara.leg.br", "agenciadenoticias.ibge.gov.br", "brapi.dev", "olinda.bcb.gov.br", "data-api.binance.vision", "www12.senado.leg.br", "www.bcb.gov.br", "conteudo.cvm.gov.br", "www.cvm.gov.br", "www.gov.br", "www.ipea.gov.br", "noticias.stf.jus.br", "economia.awesomeapi.com.br", "news.un.org", "www.ecb.europa.eu", "www.federalreserve.gov", "agenciasebrae.com.br"];
function allowed(url, host) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.username && !u.password && !u.port && hosts.includes(u.hostname) && (!host || u.hostname === host);
  } catch {
    return false;
  }
}
var isPrice = (v) => typeof v === "number" && Number.isFinite(v) && v > 0 && v < 1e11;
function isEdition(e) {
  if (!e || typeof e !== "object" || e.version !== 1 || !Number.isInteger(e.revision) || e.revision < 1 || !Number.isFinite(Date.parse(e.checkedAt)) || Date.parse(e.checkedAt) > Date.now() + 3e5 || !e.quotes || !Object.keys(e.quotes).length || !e.feeds || !Array.isArray(e.errors) || !Array.isArray(e.news) || !e.news.length || e.news.length > 160) return false;
  if (e.errors.some((x) => typeof x !== "string" || x.length > 60) || typeof e.checkedAt !== "string" || !Object.values(e.feeds).every((f) => typeof f === "string" && Date.parse(f) <= Date.parse(e.checkedAt))) return false;
  if (!e.news.every((n) => n && /^ext-[a-z0-9-]+$/.test(n.id) && typeof n.title === "string" && n.title.length <= 200 && typeof n.intro === "string" && n.intro.length <= 350 && Array.isArray(n.body) && n.body.length === 0 && typeof n.url === "string" && allowed(n.url) && typeof n.date === "string" && topicKeys.includes(n.cat) && photoKeys.includes(n.pic) && Date.parse(n.date) <= Date.parse(e.checkedAt) && typeof n.tag === "string" && typeof n.source === "string")) return false;
  return Object.entries(e.quotes).every(([k, q]) => symbolKeys.includes(k) && q && typeof q.source === "string" && typeof q.url === "string" && allowed(q.url) && typeof q.readAt === "string" && Date.parse(q.readAt) <= Date.parse(e.checkedAt) && ["dia", "ptax", "15min", "tempo"].includes(q.kind) && Array.isArray(q.points) && q.points.length >= 5 && q.points.length <= 110 && (q.kind !== "15min" || q.points.length === 97) && (["btc", "eth", "sol", "xrp"].includes(k) ? q.kind === "15min" && allowed(q.url, "data-api.binance.vision") : ["usd", "eur"].includes(k) ? q.kind === "ptax" && allowed(q.url, "olinda.bcb.gov.br") || q.kind === "tempo" && allowed(q.url, "economia.awesomeapi.com.br") : q.kind === "dia" && allowed(q.url, "brapi.dev")) && q.points.every((p, i, a) => Array.isArray(p) && typeof p[0] === "string" && isPrice(p[1]) && Date.parse(p[0]) <= Date.parse(e.checkedAt) && (!i || Date.parse(a[i - 1][0]) < Date.parse(p[0]))));
}
var ms15 = 9e5;
var brDay = (at) => new Date(at - 108e5).toISOString().slice(0, 10);

// collector.ts
var ebc = "https://agenciabrasil.ebc.com.br/rss/";
var gov = (orgao) => "https://www.gov.br/" + orgao + "/rss.xml";
var channels = [
  { key: "economia", url: ebc + "economia/feed.xml", source: "Ag\xEAncia Brasil", section: "economia" },
  { key: "ultimas", url: ebc + "ultimasnoticias/feed.xml", source: "Ag\xEAncia Brasil", section: "economia", filtro: true },
  { key: "mundo", url: ebc + "internacional/feed.xml", source: "Ag\xEAncia Brasil", section: "mundo", filtro: true },
  { key: "politica", url: ebc + "politica/feed.xml", source: "Ag\xEAncia Brasil", section: "politica", filtro: true },
  { key: "camara", url: "https://www.camara.leg.br/noticias/rss/dinamico/ECONOMIA", source: "Ag\xEAncia C\xE2mara", section: "politica" },
  { key: "senado", url: "https://www12.senado.leg.br/noticias/rss.xml", source: "Ag\xEAncia Senado", section: "politica", filtro: true },
  { key: "ibge", url: "https://agenciadenoticias.ibge.gov.br/agencia-rss", source: "IBGE", section: "economia" },
  { key: "bcb", url: "https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/notasImprensa", source: "Banco Central", section: "mercados" },
  { key: "cvm-decisoes", url: "https://conteudo.cvm.gov.br/feed/decisoes.xml", source: "CVM", section: "mercados" },
  { key: "cvm-legislacao", url: "https://conteudo.cvm.gov.br/feed/legislacao.xml", source: "CVM", section: "mercados" },
  { key: "receita", url: "https://www.gov.br/receitafederal/pt-br/assuntos/noticias/ultimas-noticias/RSS", source: "Receita Federal", section: "financas" },
  { key: "fazenda", url: gov("fazenda"), source: "Minist\xE9rio da Fazenda", section: "economia", caminho: "/noticias|/imprensa/" },
  { key: "planalto", url: gov("planalto"), source: "Planalto", section: "politica", filtro: true, caminho: "/noticias|/imprensa/" },
  { key: "secom", url: gov("secom"), source: "Secom", section: "politica", filtro: true, caminho: "/noticias|/imprensa/" },
  { key: "mdic", url: gov("mdic"), source: "MDIC", section: "negocios", caminho: "/noticias|/imprensa/" },
  { key: "anp", url: gov("anp"), source: "ANP", section: "negocios", caminho: "noticias-comunicados" },
  { key: "trabalho", url: gov("trabalho-e-emprego"), source: "Minist\xE9rio do Trabalho", section: "economia", filtro: true, caminho: "/noticias|/imprensa/" },
  { key: "previdencia", url: gov("previdencia"), source: "Previd\xEAncia Social", section: "financas", filtro: true, caminho: "/noticias|/imprensa/" },
  { key: "ipea", url: "https://www.ipea.gov.br/portal/categorias/45-todas-as-noticias/noticias?format=feed&type=rss", source: "Ipea", section: "economia" },
  { key: "stf", url: "https://noticias.stf.jus.br/feed/?post_type=postsnoticias", source: "STF", section: "politica", filtro: true },
  { key: "siscomex-exp", url: "https://www.gov.br/siscomex/pt-br/noticias/noticias-siscomex-exportacao/noticias-siscomex-exportacao/RSS", source: "Siscomex", section: "negocios" },
  { key: "onu", url: "https://news.un.org/feed/subscribe/pt/news/all/rss.xml", source: "ONU News", section: "mundo", filtro: true },
  { key: "bce", url: "https://www.ecb.europa.eu/rss/press.xml", source: "Banco Central Europeu", section: "mercados" },
  { key: "fed", url: "https://www.federalreserve.gov/feeds/press_all.xml", source: "Federal Reserve", section: "mercados" },
  { key: "sebrae", url: "https://agenciasebrae.com.br/feed/", source: "Ag\xEAncia Sebrae", section: "negocios" },
  { key: "siscomex-imp", url: "https://www.gov.br/siscomex/pt-br/noticias/noticias-siscomex-importacao/noticias-siscomex-importacao/RSS", source: "Siscomex", section: "negocios" }
];
var plain = (s) => {
  const char = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "\u2013", mdash: "\u2014", hellip: "\u2026", rsquo: "\u2019", lsquo: "\u2018", ldquo: "\u201C", rdquo: "\u201D" };
  const decode = (x) => x.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (all, key) => {
    if (key[0] !== "#") return Object.hasOwn(char, key) ? char[key] : all;
    const n = key[1] === "x" ? parseInt(key.slice(2), 16) : parseInt(key.slice(1), 10);
    return n > 0 && n <= 1114111 ? String.fromCodePoint(n) : " ";
  });
  return decode(decode(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1"))).replace(/<[^>]{0,1800}>/g, " ").replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, " ").replace(/\s+/g, " ").trim();
};
var fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function keyOf(s) {
  let a = 2166136261, b = 5381;
  for (const c of s) {
    a = Math.imul(a ^ c.charCodeAt(0), 16777619);
    b = Math.imul(b, 33) ^ c.charCodeAt(0);
  }
  return "ext-" + (a >>> 0).toString(36) + "-" + (b >>> 0).toString(36);
}
var finances = /econom|empres|credito|energia|consumid|preco|divida|selic|dolar|comerc|petrole|tribut|renda|orcamento|invest|emprego|pib\b|salar|arrecada|impost|inflac|exporta|financ|petrobras|combust|juros|tarifa|aposent|inss|pix\b|bolsa|pagamento|mercado|previdenc|fiscal|agro|industr|banco|\bmei\b|bovespa|moeda|varejo|bitcoin|cripto|trabalh|imoveis/;
function classify(headline, section) {
  const t = fold(headline);
  let cat = section, pic = section === "politica" ? "congresso" : "saopaulo";
  if (/bitcoin|criptomoe|ethereum|solana|stablecoin|\bxrp\b/.test(t)) {
    cat = "cripto";
    pic = "bitcoin";
  } else if (/petrole|petrobras|plataforma p |gasolina|refinaria|combust/.test(t)) {
    pic = "petroleo";
    cat = "negocios";
  } else if (/\bdolar|cambio|moeda|\beuro\b/.test(t)) {
    pic = "dolar";
    cat = "mercados";
  } else if (/esim|aplicativo/.test(t)) {
    pic = "celular";
    cat = "negocios";
  } else if (/eletric|energia a consum/.test(t)) {
    pic = "casa";
  } else if (/ipca|infla|alimento|compras|cesta basica/.test(t)) {
    pic = "compras";
  } else if (/\bacoes\b|ibovespa|bovespa|bolsa de valores|bolsa brasileira/.test(t)) {
    cat = "mercados";
    pic = "bolsa";
  } else if (/fundos|renda fixa|poupanca|tesouro direto|investidor|dividendo|debenture|\betf\b|\bfii\b|previdencia privada/.test(t)) {
    cat = "investimentos";
    pic = "trader";
  } else if (/imovel|imoveis|habitacao|minha casa/.test(t)) {
    cat = "financas";
    pic = "casa";
  } else if (/cartao|pix\b|pagamento digital/.test(t)) {
    cat = "financas";
    pic = "celular";
  } else if (/comerc|export|varejo|produto|devolver|encomenda/.test(t)) {
    pic = "varejo";
    cat = "negocios";
  } else if (/fgts|aposent|divida|tribut|salar|inss|irpf|\bmei\b|pagamento|renda|reais|imposto/.test(t)) {
    pic = "real";
    cat = section === "politica" ? "politica" : "financas";
  } else if (/senado|camara|leis|congresso|governo|projeto|orcamento|estatal/.test(t)) pic = "congresso";
  else if (/eua\b|estados unidos/.test(t)) pic = "ny";
  else if (section === "mundo") pic = "trader";
  const tag = { mercados: "Mercados", investimentos: "Investimentos", financas: "Minhas finan\xE7as", economia: "Economia", negocios: "Neg\xF3cios", politica: "Pol\xEDtica", cripto: "Cripto", mundo: "Mundo" }[cat];
  return { cat, pic, tag };
}
function parseRss(text, feed, now) {
  if (!/<(rss|rdf:RDF|feed)\b/i.test(text) || /<!DOCTYPE|<!ENTITY/i.test(text)) throw Error("RSS inv\xE1lido");
  const result = [];
  const parts = text.split(/<(?:item|entry)\b[^>]*>/i).slice(1, 41);
  for (const part of parts) {
    const item = part.split(/<\/(?:item|entry)>/i)[0];
    const field = (name) => plain(new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + name + ">", "i").exec(item)?.[1] || "");
    const title = field("title");
    let url = (field("link") || field("guid") || (/<link[^>]*href="([^"]+)"/i.exec(item)?.[1] || "")).replace(/^http:/i, "https:").replace("gov.br//", "gov.br/");
    const tm = Date.parse(field("pubDate") || field("dc:date") || field("published") || field("updated"));
    if (title.length < 18 || title.length > 197 || /\.(pdf|png|jpe?g|zip|docx?|xlsx?|webp)$/i.test(title)) continue;
    if (url.endsWith("/view")) continue;
    if (feed.caminho && !feed.caminho.split("|").some((c) => url.includes(c))) continue;
    let hostOk = false;
    try {
      hostOk = allowed(url, new URL(feed.url).hostname) || allowed(url) && new URL(url).hostname === "www.cvm.gov.br";
    } catch {
      continue;
    }
    if (!hostOk || !(tm <= now && tm > now - 35 * 864e5)) continue;
    if (/Reuters|Associated Press|Agência Lusa|France.Presse/i.test(field("dc:creator"))) continue;
    if (feed.filtro && !finances.test(fold(title))) continue;
    const h = new URL(url);
    h.search = "";
    h.hash = "";
    h.pathname = h.pathname.replace(/\/{2,}/g, "/");
    const quote = (field("description") || field("summary") || field("content")).replace(/\s*(Notícias relacionadas|Leia também|>>).*$/i, "");
    const line = quote.match(/^.{40,230}?[.!?](?=\s|$)/)?.[0] || (quote.length <= 220 ? quote : quote.slice(0, 198).replace(/\s+\S*$/, "") + "\u2026");
    const intro = line.length > 7 && line !== title ? line : "Confira a publica\xE7\xE3o original em " + feed.source + ".";
    result.push({ id: keyOf(h.href), title, intro, url: h.href, body: [], source: feed.source, date: new Date(tm).toISOString(), ...classify(title, feed.section) });
  }
  if (!result.length) throw Error("sem dados v\xE1lidos");
  return result;
}
function mergeNews(current, old) {
  const ids = /* @__PURE__ */ new Set(), titles = /* @__PURE__ */ new Set();
  return [...current, ...old].filter((n) => {
    const title = fold(n.title);
    if (ids.has(n.id) || titles.has(title)) return false;
    ids.add(n.id);
    titles.add(title);
    return true;
  }).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 120);
}
function cryptoPoints(arr, at) {
  if (!Array.isArray(arr)) throw Error("formato");
  const m = /* @__PURE__ */ new Map();
  for (const row of arr) {
    if (!Array.isArray(row)) continue;
    const [t, open, high, low, close, , end] = row, v = Number(close);
    if (!Number.isInteger(t) || t % ms15 || end !== t + ms15 - 1 || end >= at || !isPrice(v) || !(v <= Number(high) && v >= Number(low) && Number(open) > 0)) continue;
    m.set(t + ms15, v);
  }
  const points = [...m].sort((a, b) => a[0] - b[0]).slice(-97);
  if (points.length !== 97 || at - points[96][0] > 2 * ms15 || points[96][0] - points[0][0] !== 96 * ms15) throw Error("s\xE9rie desatualizada ou incompleta");
  return points.map(([t, v]) => [new Date(t).toISOString(), v]);
}
function fxPoints(list, at) {
  const days = /* @__PURE__ */ new Map();
  for (const r2 of list) {
    if (!/^\d{4}-\d{2}-\d{2} \d\d:\d\d:\d\d/.test(r2.dataHoraCotacao) || !isPrice(r2.cotacaoVenda)) continue;
    const when = r2.dataHoraCotacao.slice(0, 19).replace(" ", "T") + "-03:00", key = when.slice(0, 10);
    if (Date.parse(when) <= at && (!days.has(key) || days.get(key)[0] < when)) days.set(key, [when, r2.cotacaoVenda]);
  }
  return [...days.values()].sort((a, b) => a[0].localeCompare(b[0])).slice(-22);
}
function stockPoints(data, symbol, at) {
  const stock = data.results?.find((x) => x.symbol === symbol);
  if (!stock?.historicalDataPrice) throw Error("s\xEDmbolo");
  const days = /* @__PURE__ */ new Map();
  for (const d of stock.historicalDataPrice) {
    if (!isPrice(d.close) || !Number.isFinite(d.date) || d.date * 1e3 > at || d.date * 1e3 < at - 65 * 864e5) continue;
    const day = new Date(d.date * 1e3).toISOString().slice(0, 10);
    if (day < brDay(at)) days.set(day, d.close);
  }
  return [...days].sort((a, b) => a[0].localeCompare(b[0])).slice(-22);
}
async function read(url, token) {
  if (!allowed(url)) throw Error("origem");
  const ctrl = new AbortController(), abort = setTimeout(() => ctrl.abort(), 1e4);
  try {
    const headers = { "User-Agent": "WorthPeak/1.0 (+https://worthpeak.com.br)", Accept: "application/json, application/rss+xml, application/xml, text/xml, */*" };
    if (token && new URL(url).hostname === "brapi.dev") headers.Authorization = "Bearer " + token;
    const res = await fetch(url, { signal: ctrl.signal, headers, redirect: "error" });
    if (!res.ok || !res.body) throw Error("HTTP " + res.status);
    const reader = res.body.getReader(), decoder = new TextDecoder();
    let data = "", bytes = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 12e5) {
        await reader.cancel();
        throw Error("tamanho");
      }
      ;
      data += decoder.decode(value, { stream: true });
    }
    return data + decoder.decode();
  } finally {
    clearTimeout(abort);
  }
}
function fxLive(data, code, prev, at) {
  const row = data[code.toUpperCase() + "BRL"], v = Number(row?.bid);
  if (!row || !isPrice(v) || !/^\d{4}-\d{2}-\d{2} \d\d:\d\d:\d\d/.test(row.create_date)) throw Error("cambio");
  const when = row.create_date.replace(" ", "T") + "-03:00";
  if (Date.parse(when) > at || Date.parse(when) < at - 10 * 864e5 || prev.some((p) => Date.parse(p[0]) >= Date.parse(when))) throw Error("cambio antigo");
  const map = new Map(prev);
  map.set(when, v);
  return [...map].sort((a, b) => Date.parse(a[0]) - Date.parse(b[0])).slice(-22);
}
function stockLive(data, symbol, prev, at) {
  const row = data.results?.find((x) => x.symbol === symbol);
  if (!row || !isPrice(row.regularMarketPrice) || !(Date.parse(row.regularMarketTime) <= at)) throw Error("pregao");
  const day = brDay(Date.parse(row.regularMarketTime)), map = new Map(prev);
  map.set(day, row.regularMarketPrice);
  return [...map].sort((a, b) => a[0].localeCompare(b[0])).slice(-22);
}
var mmdd = (at) => brDay(at).split("-").slice(1).join("-") + "-" + brDay(at).slice(0, 4);
async function collect(prev = empty(), at = Date.now(), get = read, token = "") {
  const checkedAt = new Date(at).toISOString();
  const feeds = { ...prev.feeds }, quotes = { ...prev.quotes }, errors = [];
  const headlines = [];
  let ok = 0;
  async function source(key, fn) {
    try {
      await fn();
      feeds[key] = checkedAt;
      ok++;
    } catch (e) {
      const m = e instanceof Error && /^HTTP \d{3}$/.test(e.message) ? " (" + e.message + ")" : "";
      errors.push(key + m);
    }
  }
  function put(key, kind, source2, url, points) {
    const last = points.at(-1)?.[0];
    if (!last || points.length < 5 || Date.parse(last) < at - 10 * 864e5 || Date.parse(last) < Date.parse(quotes[key]?.points.at(-1)?.[0] || "")) throw Error("s\xE9rie antiga");
    quotes[key] = { source: source2, kind, url, points, readAt: checkedAt };
  }
  const tasks = [
    ...channels.map((input) => () => source(input.key, async () => {
      headlines.push(...parseRss(await get(input.url), input, at));
    })),
    ...["btc", "eth", "sol", "xrp"].map((code) => () => source(code, async () => {
      const url = "https://data-api.binance.vision/api/v3/klines?symbol=" + code.toUpperCase() + "BRL&interval=15m&limit=99";
      put(code, "15min", "Binance \xB7 " + code.toUpperCase() + "/BRL", url, cryptoPoints(JSON.parse(await get(url)), at));
    })),
    ...["usd", "eur"].map((code) => () => source(code, async () => {
      const url = "https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?@moeda='" + code.toUpperCase() + "'&@dataInicial='" + mmdd(at - 36 * 864e5) + "'&@dataFinalCotacao='" + mmdd(at) + "'&$format=json";
      put(code, "ptax", "Banco Central \xB7 PTAX de venda", url, fxPoints(JSON.parse(await get(url)).value, at));
    }))
  ];
  for (let i = 0; i < tasks.length; i += 5) await Promise.all(tasks.slice(i, i + 5).map((fn) => fn()));
  await source("cambio-tempo", async () => {
    const url = "https://economia.awesomeapi.com.br/last/USD-BRL,EUR-BRL";
    const data = JSON.parse(await get(url));
    for (const code of ["usd", "eur"]) {
      const prevPoints = quotes[code]?.points || prev.quotes[code]?.points || [];
      if (prevPoints.length >= 5) put(code, "tempo", "AwesomeAPI \xB7 c\xE2mbio comercial", url, fxLive(data, code, prevPoints, at));
    }
  });
  const stocks = { petr4: "PETR4", vale3: "VALE3", itub4: "ITUB4", mglu3: "MGLU3", ...token ? { ibov: "^BVSP", bbdc4: "BBDC4", abev3: "ABEV3" } : {} };
  for (const [code, symbol] of Object.entries(stocks)) {
    const attempt = "consulta-" + code;
    if (at - Date.parse(feeds[attempt] || feeds[code] || "") < 6 * 36e5) {
      const lastError = prev.errors.find((reason) => reason.split(" ")[0] === code);
      if (lastError) errors.push(lastError);
      continue;
    }
    feeds[attempt] = checkedAt;
    await source(code, async () => {
      const url = "https://brapi.dev/api/quote/" + encodeURIComponent(symbol) + "?range=1mo&interval=1d";
      put(code, "dia", "brapi \xB7 fechamento D-1", url, stockPoints(JSON.parse(await get(url, token)), symbol, at));
    });
  }
  await source("pregao", async () => {
    const symbols = Object.entries(stocks).filter(([code]) => quotes[code] || prev.quotes[code]);
    if (!symbols.length) throw Error("sem acoes");
    const url = "https://brapi.dev/api/quote/" + symbols.map(([, s]) => encodeURIComponent(s)).join(",");
    const data = JSON.parse(await get(url, token));
    for (const [code, symbol] of symbols) put(code, "dia", "brapi \xB7 preg\xE3o B3", url, stockLive(data, symbol, (quotes[code] || prev.quotes[code]).points, at));
  });
  if (!ok) return { value: prev, updated: false, errors };
  const value = { version: 1, revision: prev.revision + 1, checkedAt, news: mergeNews(headlines, prev.news), quotes, feeds, errors: errors.sort() };
  if (!isEdition(value) || !Object.keys(quotes).length) throw Error("Primeira edi\xE7\xE3o incompleta ou inconsistente. \xDAltima vers\xE3o preservada.");
  return { value, updated: true, errors };
}

// seed.json
var seed_default = { version: 1, revision: 4, checkedAt: "2026-12-26T14:55:15.693Z", news: [{ id: "ext-1er8xev-48vb9f", title: "Justi\xE7a manda restabelecer energia a consumidores no Rio", intro: "A Defensoria P\xFAblica do Rio de Janeiro (DPRJ) obteve, na sexta-feira (25), devido ao calor extremo em n\xEDvel de calor 5, no munic\xEDpio do Rio, liminar que determina \xE0 concession\xE1ria Light o\u2026", url: "https://agenciabrasil.ebc.com.br/geral/noticia/2026-12/acao-manda-restabelecer-fornecimento-de-energia-consumidores-no-rio", body: [], source: "Ag\xEAncia Brasil", date: "2026-12-26T10:02:00-03:00", cat: "economia", pic: "casa", tag: "Economia" }, { id: "ext-bj5740-1cof3f2", title: "Perd\xE3o de d\xEDvidas do MEI: entenda quais d\xE9bitos ser\xE3o zerados em 2027", intro: "O perd\xE3o das d\xEDvidas previdenci\xE1rias dos microempreendedores individuais (MEIs) no ano que vem ser\xE1 autom\xE1tico e gratuito, sem a necessidade de solicita\xE7\xE3o.", url: "https://agenciabrasil.ebc.com.br/economia/noticia/2026-12/perdao-de-dividas-do-mei-entenda-quais-debitos-serao-zerados-em-2027", body: [], source: "Ag\xEAncia Brasil", date: "2026-12-25T17:05:00-03:00", cat: "financas", pic: "real", tag: "Minhas finan\xE7as" }, { id: "ext-11ezx03-mylbiz", title: "Banco do Brasil passa a vender eSIM dos Correios por aplicativo", intro: "O Banco do Brasil (BB) passou a oferecer o eSIM Correios Celular no Shopping BB, marketplace integrado ao aplicativo da institui\xE7\xE3o.", url: "https://agenciabrasil.ebc.com.br/geral/noticia/2026-12/banco-do-brasil-passa-vender-esim-dos-correios-por-aplicativo", body: [], source: "Ag\xEAncia Brasil", date: "2026-12-25T16:02:00-03:00", cat: "negocios", pic: "celular", tag: "Neg\xF3cios" }, { id: "ext-1pohp5e-14vkuq2", title: "Saiba regras para trocar e devolver compras de Natal em lojas", intro: "O dia 26 de dezembro \xE9 marcado pelo retorno de muitos consumidores \xE0s lojas para a troca dos presentes de Natal.", url: "https://agenciabrasil.ebc.com.br/economia/noticia/2026-12/saiba-regras-para-trocar-e-devolver-compras-de-natal-em-lojas", body: [], source: "Ag\xEAncia Brasil", date: "2026-12-25T10:19:00-03:00", cat: "economia", pic: "compras", tag: "Economia" }, { id: "ext-1nu43pn-1v4nnf", title: "Governo divulga datas de pagamento do Bolsa Fam\xEDlia 2027; confira", intro: "Em 2027, o governo vai precisar de menos dias para fazer os pagamentos a todos os benefici\xE1rios do programa Bolsa Fam\xEDlia.", url: "https://agenciabrasil.ebc.com.br/economia/noticia/2026-12/governo-divulga-datas-de-pagamento-do-bolsa-familia-2027-veja-datas", body: [], source: "Ag\xEAncia Brasil", date: "2026-12-24T17:38:00-03:00", cat: "financas", pic: "real", tag: "Minhas finan\xE7as" }, { id: "ext-11xvsss-cd10qk", title: "Plataforma P-79 atinge topo de produ\xE7\xE3o di\xE1ria de 180 mil barris", intro: "A plataforma P-79 atingiu a marca de 180 mil barris de petr\xF3leo por dia, sua capacidade nominal de produ\xE7\xE3o, nesta quarta-feira (23), segundo informou a Petrobras.", url: "https://agenciabrasil.ebc.com.br/economia/noticia/2026-12/plataforma-p-79-atinge-topo-de-producao-180-mil-barris", body: [], source: "Ag\xEAncia Brasil", date: "2026-12-24T17:17:00-03:00", cat: "negocios", pic: "petroleo", tag: "Neg\xF3cios" }, { id: "ext-1fmqz21-vi8y73", title: "Barcos da Previd\xEAncia fazem mais de 58 mil atendimentos em 2026", intro: "As unidades m\xF3veis flutuantes da Previd\xEAncia Social, conhecidas como PREVBarcos, realizaram mais de 58 mil atendimentos em 105 munic\xEDpios brasileiros ao longo de 2026.", url: "https://agenciabrasil.ebc.com.br/economia/noticia/2026-12/barcos-da-previdencia-fazem-mais-de-58-mil-atendimentos-em-2026", body: [], source: "Ag\xEAncia Brasil", date: "2026-12-24T14:28:00-03:00", cat: "economia", pic: "saopaulo", tag: "Economia" }, { id: "ext-13tihd9-ot9rdj", title: "Decreto que fixa sal\xE1rio m\xEDnimo em R$ 1.743 \xE9 publicado", intro: "A Presid\xEAncia da Rep\xFAblica publicou o decreto que fixa o sal\xE1rio m\xEDnimo em R$ 1.743 a partir de 1\xBA de janeiro.", url: "https://agenciabrasil.ebc.com.br/economia/noticia/2026-12/decreto-que-fixa-salario-minimo-em-r-1743-e-publicado", body: [], source: "Ag\xEAncia Brasil", date: "2026-12-24T12:06:00-03:00", cat: "financas", pic: "real", tag: "Minhas finan\xE7as" }, { id: "ext-zlilix-1scx8cx", title: "Com bandeira tarif\xE1ria verde, energia n\xE3o ter\xE1 custo extra em janeiro", intro: "O m\xEAs de janeiro continuar\xE1 sem cobran\xE7a de taxa extra nas contas de energia el\xE9trica dos brasileiros.", url: "https://agenciabrasil.ebc.com.br/economia/noticia/2026-12/com-bandeira-tarifaria-verde-energia-nao-tera-custo-extra-em-janeiro", body: [], source: "Ag\xEAncia Brasil", date: "2026-12-23T21:56:00-03:00", cat: "economia", pic: "saopaulo", tag: "Economia" }, { id: "ext-1v8iq1q-wsgdrc", title: "D\xF3lar cai para R$ 5,64 ap\xF3s confirma\xE7\xE3o de equipe econ\xF4mica", intro: "O d\xF3lar fechou em leve baixa frente ao real nesta quarta-feira (23), e a bolsa encerrou o \xFAltimo preg\xE3o antes do Natal em alta.", url: "https://agenciabrasil.ebc.com.br/economia/noticia/2026-12/dolar-cai-para-r-564-apos-confirmacao-de-equipe-economica", body: [], source: "Ag\xEAncia Brasil", date: "2026-12-23T20:13:00-03:00", cat: "mercados", pic: "dolar", tag: "Mercados" }, { id: "ext-1jcf49t-t118hr", title: "Receita apreende produtos com ind\xEDcios de irregularidades no Rio", intro: "A Receita Federal apreendeu nesta semana cinco cont\xEAineres com 111 toneladas de mercadorias durante a\xE7\xF5es de fiscaliza\xE7\xE3o no Porto do Rio de Janeiro.", url: "https://agenciabrasil.ebc.com.br/economia/noticia/2026-12/receita-apreende-produtos-com-indicios-de-irregularidades-no-rio", body: [], source: "Ag\xEAncia Brasil", date: "2026-12-23T18:06:00-03:00", cat: "negocios", pic: "varejo", tag: "Neg\xF3cios" }, { id: "ext-131ga0b-nxtlu5", title: "Lula anuncia Rui Costa no Minist\xE9rio de Minas e Energia", intro: "O senador eleito Rui Costa ser\xE1 o pr\xF3ximo ministro de Minas e Energia (MME) do governo federal, a partir de janeiro de 2027.", url: "https://agenciabrasil.ebc.com.br/politica/noticia/2026-12/lula-anuncia-rui-costa-no-ministerio-de-minas-e-energia", body: [], source: "Ag\xEAncia Brasil", date: "2026-12-23T15:36:00-03:00", cat: "politica", pic: "congresso", tag: "Pol\xEDtica" }, { id: "ext-ybnhrh-g2pec5", title: "Comiss\xE3o aprova projeto que estende benef\xEDcio tribut\xE1rio de \xE1reas de livre com\xE9rcio a todos os estados do Norte", intro: "Proposta segue em an\xE1lise na C\xE2mara", url: "https://www.camara.leg.br/noticias/1332441-comissao-aprova-projeto-que-estende-beneficio-tributario-de-areas-de-livre-comercio-a-todos-os-estados-do-norte", body: [], source: "Ag\xEAncia C\xE2mara", date: "2026-12-23T15:31:00-03:00", cat: "negocios", pic: "varejo", tag: "Neg\xF3cios" }, { id: "ext-m5gch3-16odzd", title: "Trabuco anuncia equipe econ\xF4mica do Minist\xE9rio da Fazenda", intro: "O futuro ministro da Fazenda, Luiz Carlos Trabuco, anunciou nesta quarta-feira (23) os nomes que v\xE3o integrar a equipe econ\xF4mica do quarto mandato do presidente Luiz In\xE1cio Lula da Silva.", url: "https://agenciabrasil.ebc.com.br/economia/noticia/2026-12/trabuco-anuncia-equipe-economica-do-ministerio-da-fazenda", body: [], source: "Ag\xEAncia Brasil", date: "2026-12-23T15:22:00-03:00", cat: "economia", pic: "saopaulo", tag: "Economia" }, { id: "ext-12kw5bu-1lve1ra", title: "Retrospectiva 2026: C\xE2mara aprova acordo Mercosul-UE, ajuste fiscal, G\xE1s do Povo e Desenrola 3.0", intro: "Balan\xE7o da economia re\xFAne novas leis e projetos sobre MEIs, seguro \xE0 exporta\xE7\xE3o, cacau no chocolate, farm\xE1cias em supermercados, reciclagem e combust\xEDveis", url: "https://www.camara.leg.br/noticias/1332186-retrospectiva-2026-camara-aprova-acordo-mercosul-ue-ajuste-fiscal-gas-do-povo-e-desenrola-3-0", body: [], source: "Ag\xEAncia C\xE2mara", date: "2026-12-23T10:13:00-03:00", cat: "politica", pic: "congresso", tag: "Pol\xEDtica" }, { id: "ext-vhrc4i-kdize0", title: "Projeto amplia incentivos fiscais para pesquisa e inova\xE7\xE3o em empresas", intro: "Texto est\xE1 em an\xE1lise na C\xE2mara dos Deputados", url: "https://www.camara.leg.br/noticias/1311412-projeto-amplia-incentivos-fiscais-para-pesquisa-e-inovacao-em-empresas", body: [], source: "Ag\xEAncia C\xE2mara", date: "2026-12-22T16:10:00-03:00", cat: "politica", pic: "congresso", tag: "Pol\xEDtica" }, { id: "ext-y1qa39-1hx4wnr", title: "O IPCA-15 \xE9 de 0,67% em dezembro", intro: "O \xCDndice Nacional de Pre\xE7os ao Consumidor Amplo 15 (IPCA-15) foi de 0,67% em dezembro, ficando 0,45 ponto percentual (p.p.) acima da taxa de novembro (0,22%).", url: "https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/49166-o-ipca-15-e-de-0-67-em-dezembro.html", body: [], source: "IBGE", date: "2026-12-22T11:24:10-03:00", cat: "economia", pic: "compras", tag: "Economia" }, { id: "ext-16jrrrb-d7049r", title: "Comiss\xE3o aprova projeto que institui apoio ao empreendedorismo inovador na Amaz\xF4nia Legal", intro: "Texto segue em an\xE1lise na C\xE2mara dos Deputados", url: "https://www.camara.leg.br/noticias/1331799-comissao-aprova-projeto-que-institui-apoio-ao-empreendedorismo-inovador-na-amazonia-legal", body: [], source: "Ag\xEAncia C\xE2mara", date: "2026-12-21T13:15:00-03:00", cat: "politica", pic: "congresso", tag: "Pol\xEDtica" }, { id: "ext-w00t2v-ttukux", title: "Comiss\xE3o aprova projeto que cria estatuto de prote\xE7\xE3o financeira da pessoa idosa", intro: "Texto segue em an\xE1lise na C\xE2mara do Deputados", url: "https://www.camara.leg.br/noticias/1331802-comissao-aprova-projeto-que-cria-estatuto-de-protecao-financeira-da-pessoa-idosa", body: [], source: "Ag\xEAncia C\xE2mara", date: "2026-12-21T11:32:00-03:00", cat: "politica", pic: "congresso", tag: "Pol\xEDtica" }, { id: "ext-gxczcn-viu4j5", title: "Medida Provis\xF3ria prev\xEA empr\xE9stimo de R$ 3 bilh\xF5es ao Banco de Bras\xEDlia e prote\xE7\xE3o a dep\xF3sitos judiciais", intro: "Medida estabelece regras para transferir obriga\xE7\xF5es do banco a uma empresa p\xFAblica do Distrito Federal", url: "https://www.camara.leg.br/noticias/1331796-medida-provisoria-preve-emprestimo-de-r-3-bilhoes-ao-banco-de-brasilia-e-protecao-a-depositos-judiciais", body: [], source: "Ag\xEAncia C\xE2mara", date: "2026-12-21T10:32:00-03:00", cat: "politica", pic: "congresso", tag: "Pol\xEDtica" }, { id: "ext-sc6ms6-1h7wt3g", title: "Projeto cria programa de apoio ao empreendedorismo inovador na Amaz\xF4nia Legal", intro: "Confira a publica\xE7\xE3o original em Ag\xEAncia C\xE2mara.", url: "https://www.camara.leg.br/noticias/1331797-projeto-cria-programa-de-apoio-ao-empreendedorismo-inovador-na-amazonia-legal", body: [], source: "Ag\xEAncia C\xE2mara", date: "2026-12-18T15:18:00-03:00", cat: "politica", pic: "congresso", tag: "Pol\xEDtica" }, { id: "ext-fe40j8-neleys", title: "Congresso aprova os projetos da LDO e do Or\xE7amento de 2027", intro: "Textos seguir\xE3o para san\xE7\xE3o presidencial", url: "https://www.camara.leg.br/noticias/1331308-congresso-aprova-os-projetos-da-ldo-e-do-orcamento-de-2027", body: [], source: "Ag\xEAncia C\xE2mara", date: "2026-12-17T23:18:00-03:00", cat: "politica", pic: "congresso", tag: "Pol\xEDtica" }, { id: "ext-1qyiepj-rlv4e9", title: "Comiss\xE3o externa aprova relat\xF3rio com propostas de combate \xE0 pirataria e ao crime organizado", intro: "Documento do relator Julio Lopes sugere cria\xE7\xE3o de ag\xEAncia antim\xE1fia e pacote com sete projetos para asfixiar financeiramente o crime organizado", url: "https://www.camara.leg.br/noticias/1331151-comissao-externa-aprova-relatorio-com-propostas-de-combate-a-pirataria-e-ao-crime-organizado", body: [], source: "Ag\xEAncia C\xE2mara", date: "2026-12-17T16:46:00-03:00", cat: "politica", pic: "congresso", tag: "Pol\xEDtica" }, { id: "ext-tl695b-1vvzn45", title: "Comiss\xE3o aprova acesso gratuito de entregadores de aplicativos a agua pot\xE1vel e sanit\xE1rios", intro: "O projeto de lei poder\xE1 seguir para o Senado Federal", url: "https://www.camara.leg.br/noticias/1331051-comissao-aprova-acesso-gratuito-de-entregadores-de-aplicativos-a-agua-potavel-e-sanitarios", body: [], source: "Ag\xEAncia C\xE2mara", date: "2026-12-17T16:25:00-03:00", cat: "negocios", pic: "celular", tag: "Neg\xF3cios" }, { id: "ext-19bkwfu-c9jvmo", title: "Brasil, M\xE9xico e Canad\xE1 anunciam coopera\xE7\xE3o e aumento do com\xE9rcio", intro: "Os presidentes do Brasil, Luiz In\xE1cio Lula da Silva, e do M\xE9xico, Claudia Sheinbaum, e o primeiro-ministro do Canad\xE1, Mark Carney, anunciaram nesta ter\xE7a-feira (13) um acordo de coopera\xE7\xE3o e o\u2026", url: "https://agenciabrasil.ebc.com.br/internacional/noticia/2026-12/brasil-mexico-e-canada-anunciam-cooperacao-e-aumento-do-comercio", body: [], source: "Ag\xEAncia Brasil", date: "2026-12-15T16:28:00-03:00", cat: "negocios", pic: "varejo", tag: "Neg\xF3cios" }, { id: "ext-dafz1n-1k17995", title: "IBGE prev\xEA safra de 348,9 milh\xF5es de toneladas para 2027, queda de 2,0% frente a 2026", intro: "O segundo progn\xF3stico da produ\xE7\xE3o nacional de gr\xE3os (cereais, leguminosas e oleaginosas) para 2027 realizado pelo IBGE indica uma safra de 348,9 milh\xF5es de toneladas, decl\xEDnio de 2,0% em rela\xE7\xE3o a\u2026", url: "https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/49060-ibge-preve-safra-de-348-9-milhoes-de-toneladas-para-2027-queda-de-2-0-frente-a-2026.html", body: [], source: "IBGE", date: "2026-12-14T15:12:45-03:00", cat: "economia", pic: "saopaulo", tag: "Economia" }, { id: "ext-1143tj3-sx8s1j", title: "Brasil registra queda no abate de bovinos no 3\xBA trimestre e recorde no de su\xEDnos e frangos", intro: "No 3\xBA trimestre de 2026 , foram abatidas 9,82 milh\xF5es de cabe\xE7as de bovinos, valor que representa queda de 13,4% em rela\xE7\xE3o ao mesmo per\xEDodo em 2025 e de 9,1% na compara\xE7\xE3o com o 2\xB0 trimestre de 2026.", url: "https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/49058-brasil-registra-queda-no-abate-de-bovinos-no-3-trimestre-e-recorde-no-de-suinos-e-frangos.html", body: [], source: "IBGE", date: "2026-12-14T14:19:48-03:00", cat: "economia", pic: "saopaulo", tag: "Economia" }, { id: "ext-1a96w5i-5wjkxo", title: "IPCA fica em 0,36% em novembro", intro: "Per\xEDodo Taxa (%) Novembro de 2026 0,36 Outubro de 2026 0,14 Novembro de 2025 0,18 Acumulado no ano 4,47 Acumulado em 12 meses 4,82 O \xCDndice Nacional de Pre\xE7os ao Consumidor Amplo (IPCA) de novembro\u2026", url: "https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/49019-ipca-fica-em-0-36-em-novembro.html", body: [], source: "IBGE", date: "2026-12-10T16:21:57-03:00", cat: "economia", pic: "compras", tag: "Economia" }, { id: "ext-1g73ls9-7ifzqb", title: "\xCDndice Nacional da Constru\xE7\xE3o Civil varia 0,23% em novembro - menor taxa do ano", intro: "O \xCDndice Nacional da Constru\xE7\xE3o Civil (Sinapi), divulgado pelo IBGE nesta sexta-feira (11), apresentou varia\xE7\xE3o de 0,23% em novembro de 2026, igualando a fevereiro como a menor taxa registrada no ano.", url: "https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/49007-indice-nacional-da-construcao-civil-varia-0-23-em-novembro-menor-taxa-do-ano.html", body: [], source: "IBGE", date: "2026-12-10T11:31:37-03:00", cat: "economia", pic: "saopaulo", tag: "Economia" }, { id: "ext-hg3o9v-7n5jl1", title: "Volume dos Servi\xE7os varia -0,3% em outubro", intro: "P er\xEDodo Varia \xE7\xE3o (%) Volume Receita Nominal Outubro 26 / Setembro 26* -0,3 -0,2 Outubro 26 / Outubro 25 -1,3 4,9 Acumulada Janeiro- Outubro 1,2 7,0 Acumulada em 12 Meses 1,5 7,1 * s\xE9rie com\u2026", url: "https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/48989-volume-dos-servicos-varia-0-3-em-outubro.html", body: [], source: "IBGE", date: "2026-12-09T14:17:10-03:00", cat: "economia", pic: "saopaulo", tag: "Economia" }, { id: "ext-hcxi6e-b82ai4", title: "Em outubro, ind\xFAstria recua em 9 dos 15 locais pesquisados", intro: "Com a queda de 0,2% na produ\xE7\xE3o industrial em outubro de 2026, na s\xE9rie com ajuste sazonal, 9 dos 15 locais pesquisados pelo IBGE acompanharam esse movimento negativo.", url: "https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/48968-em-outubro-industria-recua-em-9-dos-15-locais-pesquisados.html", body: [], source: "IBGE", date: "2026-12-08T16:29:10-03:00", cat: "economia", pic: "saopaulo", tag: "Economia" }, { id: "ext-1hyosen-1854fc9", title: "Em outubro, com\xE9rcio varejista registra varia\xE7\xE3o de 0,1%", intro: "\xC9 o terceiro m\xEAs consecutivo de varia\xE7\xF5es positivas pr\xF3ximas de zero (+0,2% em agosto e +0,1% em setembro).", url: "https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/48932-em-outubro-comercio-varejista-registra-variacao-de-0-1.html", body: [], source: "IBGE", date: "2026-12-07T15:32:02-03:00", cat: "negocios", pic: "varejo", tag: "Neg\xF3cios" }, { id: "ext-1w1cklm-116zjms", title: "Produ\xE7\xE3o industrial varia -0,2% em outubro", intro: "Em outubro de 2026, a produ\xE7\xE3o industrial nacional teve varia\xE7\xE3o negativa de -0,2% frente a setembro, permanecendo com o comportamento predominantemente negativo desde maio de 2026, per\xEDodo em que acumulou perda de 4,5%.", url: "https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/48863-producao-industrial-varia-0-2-em-outubro-de2026.html", body: [], source: "IBGE", date: "2026-12-02T14:18:44-03:00", cat: "economia", pic: "saopaulo", tag: "Economia" }, { id: "ext-1t83k9z-1lx80d", title: "PIB varia -0,4% no terceiro trimestre de 2026", intro: "No terceiro trimestre de 2026, o Produto Interno Bruto (PIB) recuou 0,4% frente ao segundo trimestre de 2026, na s\xE9rie com ajuste sazonal.", url: "https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/48823-pib-varia-0-4-no-terceiro-trimestre-de-2026.html", body: [], source: "IBGE", date: "2026-12-01T16:06:42-03:00", cat: "economia", pic: "saopaulo", tag: "Economia" }], quotes: { eth: { source: "Binance \xB7 ETH/BRL", kind: "15min", url: "https://data-api.binance.vision/api/v3/klines?symbol=ETHBRL&interval=15m&limit=99", points: [["2026-12-25T14:45:00.000Z", 9024.07], ["2026-12-25T15:00:00.000Z", 8996.1], ["2026-12-25T15:15:00.000Z", 8946.94], ["2026-12-25T15:30:00.000Z", 8970.15], ["2026-12-25T15:45:00.000Z", 8961.34], ["2026-12-25T16:00:00.000Z", 8983.8], ["2026-12-25T16:15:00.000Z", 8999.37], ["2026-12-25T16:30:00.000Z", 9007.79], ["2026-12-25T16:45:00.000Z", 8999.05], ["2026-12-25T17:00:00.000Z", 9023.48], ["2026-12-25T17:15:00.000Z", 8990.43], ["2026-12-25T17:30:00.000Z", 8968.33], ["2026-12-25T17:45:00.000Z", 8962.88], ["2026-12-25T18:00:00.000Z", 8976.02], ["2026-12-25T18:15:00.000Z", 8978.23], ["2026-12-25T18:30:00.000Z", 9006.13], ["2026-12-25T18:45:00.000Z", 9008.08], ["2026-12-25T19:00:00.000Z", 9e3], ["2026-12-25T19:15:00.000Z", 8981.33], ["2026-12-25T19:30:00.000Z", 9000.23], ["2026-12-25T19:45:00.000Z", 9006.31], ["2026-12-25T20:00:00.000Z", 9005.58], ["2026-12-25T20:15:00.000Z", 8995.39], ["2026-12-25T20:30:00.000Z", 8991.94], ["2026-12-25T20:45:00.000Z", 8996.47], ["2026-12-25T21:00:00.000Z", 8989.6], ["2026-12-25T21:15:00.000Z", 8993.2], ["2026-12-25T21:30:00.000Z", 9052.47], ["2026-12-25T21:45:00.000Z", 9069.55], ["2026-12-25T22:00:00.000Z", 9059.25], ["2026-12-25T22:15:00.000Z", 9140.63], ["2026-12-25T22:30:00.000Z", 9083.1], ["2026-12-25T22:45:00.000Z", 9090.24], ["2026-12-25T23:00:00.000Z", 9074.7], ["2026-12-25T23:15:00.000Z", 9104.72], ["2026-12-25T23:30:00.000Z", 9070.05], ["2026-12-25T23:45:00.000Z", 9091.96], ["2026-12-26T00:00:00.000Z", 9081.52], ["2026-12-26T00:15:00.000Z", 9051.52], ["2026-12-26T00:30:00.000Z", 9038.1], ["2026-12-26T00:45:00.000Z", 9071.83], ["2026-12-26T01:00:00.000Z", 9078.92], ["2026-12-26T01:15:00.000Z", 9059.48], ["2026-12-26T01:30:00.000Z", 9082.6], ["2026-12-26T01:45:00.000Z", 9095.99], ["2026-12-26T02:00:00.000Z", 9080], ["2026-12-26T02:15:00.000Z", 9043.22], ["2026-12-26T02:30:00.000Z", 9066.78], ["2026-12-26T02:45:00.000Z", 9043.33], ["2026-12-26T03:00:00.000Z", 8961.45], ["2026-12-26T03:15:00.000Z", 8959.11], ["2026-12-26T03:30:00.000Z", 8952.51], ["2026-12-26T03:45:00.000Z", 8964.06], ["2026-12-26T04:00:00.000Z", 8906.09], ["2026-12-26T04:15:00.000Z", 8890.14], ["2026-12-26T04:30:00.000Z", 8867.97], ["2026-12-26T04:45:00.000Z", 8878.28], ["2026-12-26T05:00:00.000Z", 8896.14], ["2026-12-26T05:15:00.000Z", 8882.27], ["2026-12-26T05:30:00.000Z", 8892.33], ["2026-12-26T05:45:00.000Z", 8888.49], ["2026-12-26T06:00:00.000Z", 8895.03], ["2026-12-26T06:15:00.000Z", 8881.98], ["2026-12-26T06:30:00.000Z", 8882.75], ["2026-12-26T06:45:00.000Z", 8882.65], ["2026-12-26T07:00:00.000Z", 8882.44], ["2026-12-26T07:15:00.000Z", 8892.99], ["2026-12-26T07:30:00.000Z", 8897.3], ["2026-12-26T07:45:00.000Z", 8880.81], ["2026-12-26T08:00:00.000Z", 8920.93], ["2026-12-26T08:15:00.000Z", 8947.73], ["2026-12-26T08:30:00.000Z", 8934.32], ["2026-12-26T08:45:00.000Z", 8930.79], ["2026-12-26T09:00:00.000Z", 8940.41], ["2026-12-26T09:15:00.000Z", 8947.76], ["2026-12-26T09:30:00.000Z", 8948.46], ["2026-12-26T09:45:00.000Z", 8938.66], ["2026-12-26T10:00:00.000Z", 8899.29], ["2026-12-26T10:15:00.000Z", 8915.56], ["2026-12-26T10:30:00.000Z", 8919.56], ["2026-12-26T10:45:00.000Z", 8938.67], ["2026-12-26T11:00:00.000Z", 8985.66], ["2026-12-26T11:15:00.000Z", 8989.47], ["2026-12-26T11:30:00.000Z", 8969.16], ["2026-12-26T11:45:00.000Z", 8971.06], ["2026-12-26T12:00:00.000Z", 8976.73], ["2026-12-26T12:15:00.000Z", 8978.23], ["2026-12-26T12:30:00.000Z", 8991.34], ["2026-12-26T12:45:00.000Z", 8981.19], ["2026-12-26T13:00:00.000Z", 8987.05], ["2026-12-26T13:15:00.000Z", 9021.84], ["2026-12-26T13:30:00.000Z", 9005.58], ["2026-12-26T13:45:00.000Z", 8991.39], ["2026-12-26T14:00:00.000Z", 9010.65], ["2026-12-26T14:15:00.000Z", 9006.64], ["2026-12-26T14:30:00.000Z", 9000.08], ["2026-12-26T14:45:00.000Z", 9008.07]], readAt: "2026-12-26T14:55:15.693Z" }, btc: { source: "Binance \xB7 BTC/BRL", kind: "15min", url: "https://data-api.binance.vision/api/v3/klines?symbol=BTCBRL&interval=15m&limit=99", points: [["2026-12-25T14:45:00.000Z", 283084], ["2026-12-25T15:00:00.000Z", 282465], ["2026-12-25T15:15:00.000Z", 281018], ["2026-12-25T15:30:00.000Z", 281621], ["2026-12-25T15:45:00.000Z", 281237], ["2026-12-25T16:00:00.000Z", 282532], ["2026-12-25T16:15:00.000Z", 282217], ["2026-12-25T16:30:00.000Z", 282388], ["2026-12-25T16:45:00.000Z", 282190], ["2026-12-25T17:00:00.000Z", 283127], ["2026-12-25T17:15:00.000Z", 282785], ["2026-12-25T17:30:00.000Z", 282545], ["2026-12-25T17:45:00.000Z", 282010], ["2026-12-25T18:00:00.000Z", 282280], ["2026-12-25T18:15:00.000Z", 282209], ["2026-12-25T18:30:00.000Z", 282708], ["2026-12-25T18:45:00.000Z", 282698], ["2026-12-25T19:00:00.000Z", 282526], ["2026-12-25T19:15:00.000Z", 281975], ["2026-12-25T19:30:00.000Z", 282294], ["2026-12-25T19:45:00.000Z", 282546], ["2026-12-25T20:00:00.000Z", 282497], ["2026-12-25T20:15:00.000Z", 282021], ["2026-12-25T20:30:00.000Z", 281921], ["2026-12-25T20:45:00.000Z", 282261], ["2026-12-25T21:00:00.000Z", 282135], ["2026-12-25T21:15:00.000Z", 282543], ["2026-12-25T21:30:00.000Z", 284189], ["2026-12-25T21:45:00.000Z", 284331], ["2026-12-25T22:00:00.000Z", 284361], ["2026-12-25T22:15:00.000Z", 286166], ["2026-12-25T22:30:00.000Z", 284784], ["2026-12-25T22:45:00.000Z", 284995], ["2026-12-25T23:00:00.000Z", 285185], ["2026-12-25T23:15:00.000Z", 285666], ["2026-12-25T23:30:00.000Z", 284839], ["2026-12-25T23:45:00.000Z", 285401], ["2026-12-26T00:00:00.000Z", 285031], ["2026-12-26T00:15:00.000Z", 284180], ["2026-12-26T00:30:00.000Z", 284425], ["2026-12-26T00:45:00.000Z", 285137], ["2026-12-26T01:00:00.000Z", 285146], ["2026-12-26T01:15:00.000Z", 284762], ["2026-12-26T01:30:00.000Z", 285628], ["2026-12-26T01:45:00.000Z", 285589], ["2026-12-26T02:00:00.000Z", 285420], ["2026-12-26T02:15:00.000Z", 284722], ["2026-12-26T02:30:00.000Z", 285402], ["2026-12-26T02:45:00.000Z", 284245], ["2026-12-26T03:00:00.000Z", 282275], ["2026-12-26T03:15:00.000Z", 281716], ["2026-12-26T03:30:00.000Z", 281669], ["2026-12-26T03:45:00.000Z", 281840], ["2026-12-26T04:00:00.000Z", 279360], ["2026-12-26T04:15:00.000Z", 278812], ["2026-12-26T04:30:00.000Z", 278511], ["2026-12-26T04:45:00.000Z", 278774], ["2026-12-26T05:00:00.000Z", 279721], ["2026-12-26T05:15:00.000Z", 279e3], ["2026-12-26T05:30:00.000Z", 279052], ["2026-12-26T05:45:00.000Z", 279267], ["2026-12-26T06:00:00.000Z", 279150], ["2026-12-26T06:15:00.000Z", 278816], ["2026-12-26T06:30:00.000Z", 279019], ["2026-12-26T06:45:00.000Z", 278968], ["2026-12-26T07:00:00.000Z", 278934], ["2026-12-26T07:15:00.000Z", 279202], ["2026-12-26T07:30:00.000Z", 279328], ["2026-12-26T07:45:00.000Z", 279437], ["2026-12-26T08:00:00.000Z", 280547], ["2026-12-26T08:15:00.000Z", 280750], ["2026-12-26T08:30:00.000Z", 280218], ["2026-12-26T08:45:00.000Z", 280046], ["2026-12-26T09:00:00.000Z", 280126], ["2026-12-26T09:15:00.000Z", 280427], ["2026-12-26T09:30:00.000Z", 280066], ["2026-12-26T09:45:00.000Z", 279415], ["2026-12-26T10:00:00.000Z", 278584], ["2026-12-26T10:15:00.000Z", 278944], ["2026-12-26T10:30:00.000Z", 279114], ["2026-12-26T10:45:00.000Z", 279724], ["2026-12-26T11:00:00.000Z", 281721], ["2026-12-26T11:15:00.000Z", 281613], ["2026-12-26T11:30:00.000Z", 281064], ["2026-12-26T11:45:00.000Z", 280998], ["2026-12-26T12:00:00.000Z", 281123], ["2026-12-26T12:15:00.000Z", 280807], ["2026-12-26T12:30:00.000Z", 281385], ["2026-12-26T12:45:00.000Z", 281370], ["2026-12-26T13:00:00.000Z", 281266], ["2026-12-26T13:15:00.000Z", 282095], ["2026-12-26T13:30:00.000Z", 281751], ["2026-12-26T13:45:00.000Z", 281600], ["2026-12-26T14:00:00.000Z", 282343], ["2026-12-26T14:15:00.000Z", 282272], ["2026-12-26T14:30:00.000Z", 281874], ["2026-12-26T14:45:00.000Z", 282081]], readAt: "2026-12-26T14:55:15.693Z" }, eur: { source: "Banco Central \xB7 PTAX de venda", kind: "ptax", url: "https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?@moeda='EUR'&@dataInicial='11-20-2026'&@dataFinalCotacao='12-26-2026'&$format=json", points: [["2026-11-25T13:02:42-03:00", 6.4084], ["2026-11-26T13:11:27-03:00", 6.2989], ["2026-11-27T13:21:50-03:00", 6.0777], ["2026-11-30T13:07:36-03:00", 6.0478], ["2026-12-01T13:08:23-03:00", 6.0466], ["2026-12-02T13:03:17-03:00", 6.0674], ["2026-12-03T13:07:19-03:00", 6.0665], ["2026-12-04T13:09:23-03:00", 6.1609], ["2026-12-07T13:08:17-03:00", 6.1343], ["2026-12-08T13:05:25-03:00", 6.28], ["2026-12-09T13:04:38-03:00", 6.1867], ["2026-12-10T13:06:31-03:00", 6.1982], ["2026-12-11T13:09:20-03:00", 6.1851], ["2026-12-14T13:02:24-03:00", 6.1964], ["2026-12-15T13:07:31-03:00", 6.2208], ["2026-12-16T13:10:05-03:00", 6.1698], ["2026-12-17T13:10:25-03:00", 6.1106], ["2026-12-18T13:04:25-03:00", 6.0608], ["2026-12-21T13:03:25-03:00", 6.0817], ["2026-12-22T13:11:21-03:00", 6.0609], ["2026-12-23T13:09:22-03:00", 6.0297], ["2026-12-24T11:08:38-03:00", 6.0751]], readAt: "2026-12-26T14:55:15.693Z" }, usd: { source: "Banco Central \xB7 PTAX de venda", kind: "ptax", url: "https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?@moeda='USD'&@dataInicial='11-20-2026'&@dataFinalCotacao='12-26-2026'&$format=json", points: [["2026-11-25T13:02:42-03:00", 5.8524], ["2026-11-26T13:11:27-03:00", 5.7398], ["2026-11-27T13:21:50-03:00", 5.555], ["2026-11-30T13:07:36-03:00", 5.5581], ["2026-12-01T13:08:23-03:00", 5.5606], ["2026-12-02T13:03:17-03:00", 5.589], ["2026-12-03T13:07:19-03:00", 5.6036], ["2026-12-04T13:09:23-03:00", 5.6824], ["2026-12-07T13:08:17-03:00", 5.6454], ["2026-12-08T13:05:25-03:00", 5.7742], ["2026-12-09T13:04:38-03:00", 5.6853], ["2026-12-10T13:06:31-03:00", 5.7481], ["2026-12-11T13:09:20-03:00", 5.7344], ["2026-12-14T13:02:24-03:00", 5.7689], ["2026-12-15T13:07:31-03:00", 5.7868], ["2026-12-16T13:10:05-03:00", 5.7743], ["2026-12-17T13:10:25-03:00", 5.7103], ["2026-12-18T13:04:25-03:00", 5.6754], ["2026-12-21T13:03:25-03:00", 5.678], ["2026-12-22T13:11:21-03:00", 5.6623], ["2026-12-23T13:09:22-03:00", 5.6511], ["2026-12-24T11:08:38-03:00", 5.6766]], readAt: "2026-12-26T14:55:15.693Z" }, petr4: { source: "brapi \xB7 fechamento D-1", kind: "dia", url: "https://brapi.dev/api/quote/PETR4?range=1mo&interval=1d", points: [["2026-11-26", 43.19], ["2026-11-27", 42.14], ["2026-11-30", 41.83], ["2026-12-01", 41.79], ["2026-12-02", 41.81], ["2026-12-03", 41.39], ["2026-12-04", 41.78], ["2026-12-07", 42.18], ["2026-12-08", 40.59], ["2026-12-09", 41.18], ["2026-12-10", 41.42], ["2026-12-11", 39.79], ["2026-12-14", 39.55], ["2026-12-15", 39.04], ["2026-12-16", 38.91], ["2026-12-17", 40.09], ["2026-12-18", 40.69], ["2026-12-21", 41.57], ["2026-12-22", 40.8], ["2026-12-23", 41.04]], readAt: "2026-12-26T14:39:56.589Z" }, vale3: { source: "brapi \xB7 fechamento D-1", kind: "dia", url: "https://brapi.dev/api/quote/VALE3?range=1mo&interval=1d", points: [["2026-11-26", 58.73], ["2026-11-27", 57.19], ["2026-11-30", 57.6], ["2026-12-01", 57.09], ["2026-12-02", 57.25], ["2026-12-03", 57.75], ["2026-12-04", 58.4], ["2026-12-07", 58.31], ["2026-12-08", 58.6], ["2026-12-09", 58.23], ["2026-12-10", 57.33], ["2026-12-11", 57.99], ["2026-12-14", 55.48], ["2026-12-15", 55.2], ["2026-12-16", 54.59], ["2026-12-17", 55.1], ["2026-12-18", 55.02], ["2026-12-21", 55.75], ["2026-12-22", 54.94], ["2026-12-23", 55.1]], readAt: "2026-12-26T14:39:56.589Z" }, itub4: { source: "brapi \xB7 fechamento D-1", kind: "dia", url: "https://brapi.dev/api/quote/ITUB4?range=1mo&interval=1d", points: [["2026-11-26", 42.56], ["2026-11-27", 42.73], ["2026-11-30", 43.82], ["2026-12-01", 42.34], ["2026-12-02", 41.34], ["2026-12-03", 40.65], ["2026-12-04", 40.81], ["2026-12-07", 39.79], ["2026-12-08", 39.14], ["2026-12-09", 38.87], ["2026-12-10", 38.58], ["2026-12-11", 38.8], ["2026-12-14", 38.34], ["2026-12-15", 37.61], ["2026-12-16", 37.97], ["2026-12-17", 38.31], ["2026-12-18", 38.39], ["2026-12-21", 39.17], ["2026-12-22", 38.86], ["2026-12-23", 39.23]], readAt: "2026-12-26T14:39:56.589Z" } }, feeds: { ultimas: "2026-12-26T14:55:15.693Z", politica: "2026-12-26T14:55:15.693Z", camara: "2026-12-26T14:55:15.693Z", economia: "2026-12-26T14:55:15.693Z", mundo: "2026-12-26T14:55:15.693Z", ibge: "2026-12-26T14:55:15.693Z", eth: "2026-12-26T14:55:15.693Z", btc: "2026-12-26T14:55:15.693Z", eur: "2026-12-26T14:55:15.693Z", usd: "2026-12-26T14:55:15.693Z", petr4: "2026-12-26T14:39:56.589Z", vale3: "2026-12-26T14:39:56.589Z", itub4: "2026-12-26T14:39:56.589Z" }, errors: [] };

// robo.ts
import { readFile, writeFile } from "node:fs/promises";
var atual = seed_default;
try {
  const salvo = JSON.parse(await readFile("edicao.json", "utf8"));
  if (isEdition(salvo)) atual = salvo;
} catch {
}
var r = await collect(atual, Date.now(), void 0, process.env.WORTHPEAK_BRAPI_TOKEN || "");
console.log(JSON.stringify({ ok: r.updated, errors: r.errors, noticias: r.value.news.length, fontes: new Set(r.value.news.map((n) => n.source)).size }));
if (r.updated) await writeFile("edicao.json", JSON.stringify(r.value));
