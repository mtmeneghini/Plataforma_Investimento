// Contas da carteira: leitor dos arquivos da Área do Investidor da B3, evolução, rentabilidade, proventos, metas e aporte.
// Vieram do gestor de carteira pessoal do dono (src/lib), com a mesma lógica. Tudo roda no aparelho da pessoa: o arquivo não é enviado a lugar nenhum.
(function (raiz) {
"use strict";
const agrupa = (L, f) => { const m = new Map(); for (const x of L) { const k = f(x); if (m.has(k)) m.get(k).push(x); else m.set(k, [x]); } return m; };
/** Resumo de 106 bits de um texto: identifica a linha do extrato sem guardar o que está escrito nela (corretora, por exemplo). */
function resumo(texto) {
	const um = (semente) => {
		let a = 0xdeadbeef ^ semente, b = 0x41c6ce57 ^ semente;
		for (let i = 0; i < texto.length; i++) { const c = texto.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
		a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
		b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
		return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
	};
	return um(0) + um(7919);
}
/** Abre um .xlsx (um zip de XML) com o recurso do próprio navegador. */
const LIMITE = 60e6;
async function abreZip(bytes) {
	const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), ruim = () => new Error("não consegui abrir o arquivo. Baixe de novo na B3, em Excel.");
	let fim = bytes.length - 22;
	while (fim >= 0 && v.getUint32(fim, true) !== 0x06054b50) fim--;
	if (fim < 0) throw ruim();
	if (typeof DecompressionStream === "undefined") throw new Error("este navegador é antigo e não abre o arquivo. Atualize o aparelho ou use o computador.");
	const nome = new TextDecoder(), zip = Object.create(null);
	let total = 0;
	for (let i = 0, p = v.getUint32(fim + 16, true); i < v.getUint16(fim + 10, true); i++) {
		if (v.getUint32(p, true) !== 0x02014b50) throw ruim();
		const metodo = v.getUint16(p + 10, true), tam = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), ini = v.getUint32(p + 42, true);
		const chave = nome.decode(bytes.subarray(p + 46, p + 46 + nl));
		p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
		if (!/\.(xml|rels)$/.test(chave)) continue;
		const de = ini + 30 + v.getUint16(ini + 26, true) + v.getUint16(ini + 28, true), corpo = bytes.subarray(de, de + tam);
		if (metodo === 0) { zip[chave] = nome.decode(corpo); continue; }
		if (metodo !== 8) throw ruim();
		const leitor = new Blob([corpo]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), partes = [];
		for (;;) { const { done, value } = await leitor.read(); if (done) break; total += value.length; if (total > LIMITE) throw new Error("o arquivo é grande demais."); partes.push(value); }
		zip[chave] = nome.decode(new Uint8Array(await new Blob(partes).arrayBuffer()));
	}
	return zip;
}
// src/lib/market/calendar.ts
const iso = (d) => d.toISOString().slice(0, 10);
function addDays(date, days) {
	const out = new Date(date);
	out.setUTCDate(out.getUTCDate() + days);
	return out;
}
/** Domingo de Páscoa (algoritmo de Meeus). */
function easter(year) {
	const a = year % 19;
	const b = Math.floor(year / 100);
	const c = year % 100;
	const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
	const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	const month = Math.floor((h + l - 7 * m + 114) / 31);
	return new Date(Date.UTC(year, month - 1, (h + l - 7 * m + 114) % 31 + 1));
}
function holidays(year) {
	const fixed = [
		"01-01",
		"04-21",
		"05-01",
		"09-07",
		"10-12",
		"11-02",
		"11-15",
		"12-24",
		"12-25",
		"12-31"
	];
	if (year >= 2024) fixed.push("11-20");
	const sunday = easter(year);
	const moveable = [
		-48,
		-47,
		-2,
		60
	].map((offset) => iso(addDays(sunday, offset)));
	return /* @__PURE__ */ new Set([...fixed.map((day) => `${year}-${day}`), ...moveable]);
}
function addBusinessDays(from, days) {
	let date = /* @__PURE__ */ new Date(`${from}T00:00:00Z`);
	for (let left = days; left > 0;) {
		date = addDays(date, 1);
		if (!(date.getUTCDay() === 0 || date.getUTCDay() === 6) && !holidays(date.getUTCFullYear()).has(iso(date))) left--;
	}
	return iso(date);
}
// src/lib/importers/xml.ts
const ENTITIES = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: "\"",
	apos: "'"
};
const decode = (text) => text.replace(/&(#x?[0-9a-fA-F]+|amp|lt|gt|quot|apos);/g, (_, e) => e[0] === "#" ? String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e]);
const attr = (attrs, name) => new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attrs)?.[1];
/** Elementos `tag` (com ou sem prefixo de namespace): atributos e conteúdo. */
function* elements(xml, tag) {
	const re = new RegExp(`<(?:\\w+:)?${tag}(?![\\w-])([^>]*?)(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${tag}>)`, "g");
	for (const m of xml.matchAll(re)) yield {
		attrs: m[1],
		body: m[2] ?? ""
	};
}
// src/lib/importers/xlsx.ts
const textOf = (xml) => [...elements(xml, "t")].map((t) => decode(t.body)).join("");
const columnIndex = (ref) => [...ref.replace(/\d+$/, "")].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0) - 1;
async function readWorkbook(bytes) {
	const zip = await abreZip(bytes);
	const file = (path) => zip[path] || "";
	const shared = [...elements(file("xl/sharedStrings.xml"), "si")].map((si) => textOf(si.body));
	const targets = new Map([...elements(file("xl/_rels/workbook.xml.rels"), "Relationship")].map((r) => [attr(r.attrs, "Id"), attr(r.attrs, "Target")]));
	return [...elements(file("xl/workbook.xml"), "sheet")].map((sheet) => {
		const target = (targets.get(attr(sheet.attrs, "r:id")) ?? "").replace(/^\//, "");
		const rows = [...elements(file(target.startsWith("xl/") ? target : `xl/${target}`), "row")].map((row) => {
			const cells = [];
			let next = 0;
			for (const c of elements(row.body, "c")) {
				const ref = attr(c.attrs, "r");
				const index = ref ? columnIndex(ref) : next;
				next = index + 1;
				const type = attr(c.attrs, "t");
				const raw = [...elements(c.body, "v")][0]?.body;
				while (cells.length < index) cells.push(null);
				if (type === "inlineStr") cells[index] = textOf(c.body);
				else if (raw === void 0) cells[index] = null;
				else if (type === "s") cells[index] = shared[Number(raw)] ?? null;
				else if (type === "str") cells[index] = decode(raw);
				else cells[index] = Number(raw);
			}
			return cells;
		});
		return {
			name: decode(attr(sheet.attrs, "name") ?? ""),
			rows
		};
	});
}
// src/lib/importers/b3-excel.ts
let RENAMED = {};
/** Código de hoje de um papel que trocou de código (pode ter trocado mais de uma vez). */
const rename = (ticker) => { for (let i = 0; i < 4 && RENAMED[ticker]; i++) ticker = RENAMED[ticker]; return ticker; };
const IGNORED = /* @__PURE__ */ new Set([
	"Transferência",
	"Transferencia",
	"Transferência - Liquidação",
	"Empréstimo",
	"Dividendo - Transferido",
	"Juros Sobre Capital Próprio - Transferido",
	"Cessão de Direitos",
	"Cessão de Direitos - Solicitada",
	"Direito de Subscrição",
	"Direitos de Subscrição - Não Exercido",
	"Direito Sobras de Subscrição",
	"Direito Sobras de Subscrição - Não Exercido",
	"Solicitação de Subscrição",
	"Recibo de Subscrição"
]);
const INCOME$1 = {
	Dividendo: "dividendo",
	"Dividendo - Cancelado": "dividendo",
	Reembolso: "dividendo",
	"Juros Sobre Capital Próprio": "jcp",
	Rendimento: "rendimento",
	Juros: "juros",
	Amortização: "amortizacao",
	"Restituição de Capital": "amortizacao",
	"Cobrança de Taxa Semestral": "taxa"
};
const text = (cell) => typeof cell === "string" ? cell.trim() : "";
const num = (cell) => typeof cell === "number" ? cell : null;
const isoDate = (br) => br.split("/").reverse().join("-");
/** "PETR4 - PETROBRAS" → PETR4; "CDB - CDB123 - BANCO" → CDB123; Tesouro usa o nome inteiro. */
function tickerOf(product) {
	if (product.startsWith("Tesouro")) return product;
	const fixedIncome = /^(?:CDB|LCI|LCA|CRI|CRA|DEB|LC|LIG|LF)\s+-\s+([A-Z0-9]+)/.exec(product);
	if (fixedIncome) return fixedIncome[1];
	const ticker = /^([A-Z0-9]{4}\d{1,2}B?)(?:\s|$)/.exec(product);
	return ticker ? rename(ticker[1]) : null;
}
function guessClass(ticker, name, paysFundIncome) {
	if (ticker.startsWith("Tesouro")) return "tesouro";
	if (/^(CDB|LCI|LCA|CRI|CRA|DEB)/.test(ticker)) return "renda_fixa";
	if (/^[A-Z0-9]{4}(3[2-59])$/.test(ticker)) return "bdr";
	if (/11B?$/.test(ticker)) {
		if (/\bETF\b|ÍNDICE|INDICE/i.test(name)) return "etf_br";
		if (paysFundIncome || /\bFII\b|IMOB|\bFDO\b|FUNDO|FIAGRO/i.test(name)) return "fii";
	}
	return "acao_br";
}
/** Linhas idênticas num mesmo arquivo são lançamentos distintos; entre arquivos, são o mesmo. */
function idMaker() {
	const seen = /* @__PURE__ */ new Map();
	return (parts) => {
		const key = resumo(JSON.stringify(parts));
		const count = (seen.get(key) ?? 0) + 1;
		seen.set(key, count);
		return `${key}-${count}`;
	};
}
function table(sheet) {
	const [header = [], ...rows] = sheet.rows;
	const columns = new Map(header.map((name, i) => [text(name), i]));
	return {
		has: (name) => columns.has(name),
		rows,
		get: (row, name) => row[columns.get(name) ?? -1]
	};
}
function parseTrades(sheet, out) {
	const { rows, get } = table(sheet);
	const id = idMaker();
	for (const row of rows) {
		const date = text(get(row, "Data do Negócio"));
		const side = text(get(row, "Tipo de Movimentação"));
		const code = text(get(row, "Código de Negociação"));
		const quantity = num(get(row, "Quantidade"));
		const value = num(get(row, "Valor"));
		if (!date || !code || quantity === null || value === null) continue;
		const isOption = text(get(row, "Mercado")).startsWith("Opção");
		const ticker = isOption ? code : rename(code.replace(/^([A-Z0-9]{4}\d{1,2}B?)F$/, "$1"));
		const price = num(get(row, "Preço"));
		const institution = text(get(row, "Instituição"));
		const tradeDate = isoDate(date);
		const buy = side === "Compra";
		if (isOption) out.options.add(ticker);
		out.transactions.push({
			externalId: id([
				"neg",
				tradeDate,
				side,
				institution,
				code,
				quantity,
				price,
				value
			]),
			ticker,
			institution,
			type: buy ? "compra" : "venda",
			movement: `Negociação: ${side}`,
			tradeDate,
			settleDate: addBusinessDays(tradeDate, isOption ? 1 : 2),
			quantity: buy ? quantity : -quantity,
			unitPrice: price,
			cashAmount: buy ? -value : value
		});
	}
}
function parseMovements(sheet, out) {
	const { rows, get } = table(sheet);
	const id = idMaker();
	const unknown = /* @__PURE__ */ new Map();
	for (const row of rows) {
		const direction = text(get(row, "Entrada/Saída"));
		const movement = text(get(row, "Movimentação"));
		const product = text(get(row, "Produto"));
		const date = text(get(row, "Data"));
		if (!date || !movement || !product) continue;
		let ticker = tickerOf(product);
		if (!ticker) continue;
		const institution = text(get(row, "Instituição"));
		const quantity = num(get(row, "Quantidade")) ?? 0;
		const price = num(get(row, "Preço unitário"));
		const value = num(get(row, "Valor da Operação"));
		const sign = direction === "Credito" ? 1 : -1;
		const tradeDate = isoDate(date);
		const name = product.split(" - ").slice(1).join(" - ");
		if (name) out.names.set(ticker, name);
		let tx = null;
		const paperOnly = /^[A-Z0-9]{4}1[2-5]$/.test(ticker);
		if (movement === "Direitos de Subscrição - Exercido") {
			ticker = rename(`${ticker.slice(0, 4)}11`);
			tx = {
				type: "compra",
				quantity,
				cashAmount: -(value ?? 0)
			};
		} else if (IGNORED.has(movement) || paperOnly) continue;
		else if (movement in INCOME$1) {
			if (value === null) continue;
			tx = {
				type: INCOME$1[movement],
				quantity: 0,
				cashAmount: sign * value
			};
		} else if ([
			"Compra",
			"Venda",
			"APLICAÇÃO",
			"RESGATE ANTECIPADO",
			"VENCIMENTO",
			"Resgate"
		].includes(movement)) {
			if (!(ticker.startsWith("Tesouro") || movement !== "Compra" && movement !== "Venda")) continue;
			const buying = movement === "Compra" || movement === "APLICAÇÃO";
			tx = {
				type: buying ? "compra" : "venda",
				quantity: buying ? quantity : -quantity,
				cashAmount: (buying ? -1 : 1) * (value ?? 0)
			};
		} else if (movement === "Desdobro") tx = {
			type: "desdobramento",
			quantity: sign * quantity,
			cashAmount: 0
		};
		else if (movement === "Bonificação em Ativos") tx = {
			type: "bonificacao",
			quantity: sign * quantity,
			cashAmount: 0
		};
		else if (movement === "Grupamento") tx = {
			type: "grupamento",
			quantity,
			cashAmount: 0
		};
		else if ([
			"Atualização",
			"Cisão",
			"Incorporação",
			"Fração em Ativos"
		].includes(movement)) tx = {
			type: "evento",
			quantity: sign * quantity,
			cashAmount: 0
		};
		else if (movement === "Leilão de Fração") tx = {
			type: "evento",
			quantity: 0,
			cashAmount: value ?? 0
		};
		else {
			unknown.set(movement, (unknown.get(movement) ?? 0) + 1);
			continue;
		}
		out.transactions.push({
			externalId: id([
				"mov",
				tradeDate,
				direction,
				movement,
				institution,
				ticker,
				quantity,
				price,
				value
			]),
			ticker,
			institution,
			movement,
			tradeDate,
			settleDate: tradeDate,
			unitPrice: price,
			...tx
		});
	}
	for (const [movement, count] of unknown) out.warnings.push(`Movimentação não reconhecida: ${movement} (${count})`);
}
/** Colunas de valor da aba Renda Fixa: a B3 traz mais de uma (curva, mercado) e deixa vazias as que não valem para o título. */
const valorDaRenda = (sheet) => (sheet.rows[0] ?? []).map(text).filter((n) => n.startsWith("Valor Atualizado")).sort((a, b) => b.includes("CURVA") - a.includes("CURVA"))[0];
function rendaFixa(sheet, out) {
	const { rows, get } = table(sheet);
	const colunas = (sheet.rows[0] ?? []).map(text).filter((n) => n.startsWith("Valor Atualizado")).sort((a, b) => b.includes("CURVA") - a.includes("CURVA"));
	for (const row of rows) {
		const code = text(get(row, "Código"));
		const quantity = num(get(row, "Quantidade"));
		const value = colunas.map((c) => num(get(row, c))).find((v) => v) ?? null;
		if (!code || !quantity || value === null) continue;
		const name = text(get(row, "Produto")) || code;
		const same = out.holdings.find((h) => h.ticker === code);
		if (same) {
			same.quantity += quantity;
			same.value += value;
			same.price = same.value / same.quantity;
		} else out.holdings.push({ ticker: code, name, assetClass: "renda_fixa", quantity, price: value / quantity, value });
		out.names.set(code, name);
	}
}
function parsePosition(sheets, out) {
	for (const sheet of sheets) {
		if (sheet.name.startsWith("Opç")) continue;
		const { has, rows, get } = table(sheet);
		const treasury = sheet.name.startsWith("Tesouro");
		if (!treasury && !has("Código de Negociação")) {
			if (has("Código") && valorDaRenda(sheet)) rendaFixa(sheet, out);
			else if (rows.length) out.warnings.push(`A aba "${sheet.name}" da Posição não foi lida.`);
			continue;
		}
		for (const row of rows) {
			const product = text(get(row, "Produto"));
			const code = treasury ? product : rename(text(get(row, "Código de Negociação")));
			const quantity = num(get(row, "Quantidade"));
			const value = num(get(row, "Valor Atualizado"));
			if (!code || quantity === null || value === null) continue;
			const name = treasury ? product : product.split(" - ").slice(1).join(" - ");
			const assetClass = treasury ? "tesouro" : sheet.name === "ETF" ? "etf_br" : sheet.name === "Acoes" ? "acao_br" : sheet.name.startsWith("Fundo") ? "fii" : sheet.name === "BDR" ? "bdr" : guessClass(code, name, false);
			const cnpj = text(get(row, "CNPJ da Empresa") ?? get(row, "CNPJ do Fundo"));
			if (cnpj) out.cnpjs.set(code, cnpj);
			const price = treasury ? value / quantity : num(get(row, "Preço de Fechamento")) ?? value / quantity;
			const same = out.holdings.find((h) => h.ticker === code);
			if (same) {
				same.quantity += quantity;
				same.value += value;
			} else {
				out.holdings.push({
					ticker: code,
					name,
					assetClass,
					quantity,
					price,
					value
				});
			}
			out.names.set(code, name);
		}
	}
}
async function parseB3File(filename, bytes) {
	const sheets = await readWorkbook(bytes);
	const first = sheets[0] && table(sheets[0]);
	const out = {
		filename,
		kind: "posicao",
		transactions: [],
		holdings: [],
		snapshotDate: null,
		names: /* @__PURE__ */ new Map(),
		cnpjs: /* @__PURE__ */ new Map(),
		options: /* @__PURE__ */ new Set(),
		warnings: []
	};
	if (first?.has("Data do Negócio")) {
		out.kind = "negociacao";
		parseTrades(sheets[0], out);
	} else if (first?.has("Entrada/Saída")) {
		out.kind = "movimentacao";
		parseMovements(sheets[0], out);
	} else if (sheets.some((s) => valorDaRenda(s))) {
		out.snapshotDate = /\d{4}-\d{2}-\d{2}/.exec(filename)?.[0] ?? null;
		if (!out.snapshotDate) throw new Error(`${filename}: use o nome original do arquivo, porque é ele que traz a data da posição.`);
		parsePosition(sheets, out);
	} else throw new Error(`${filename}: não parece um Excel de Posição, Negociação ou Movimentação da B3.`);
	return out;
}
// src/lib/portfolio/positions.ts
const order = (e) => e.type === "grupamento" ? 0 : e.type === "compra" ? 2 : e.type === "venda" ? 3 : 1;
function apply(quantity, event) {
	if (event.type === "grupamento") return event.quantity;
	if (event.movement === "Atualização") return Math.max(quantity, event.quantity);
	if (event.movement === "Cisão") return quantity === 0 ? event.quantity : quantity;
	return quantity + event.quantity;
}
/**
* Quantidade na data pelo histórico. `opening` é o que já precisava existir antes do primeiro
* registro para nenhuma venda deixar a posição negativa (a B3 só informa de nov/2019 em diante).
*/
function replay(events, asOf) {
	const sorted = [...events].sort((a, b) => a.settleDate.localeCompare(b.settleDate) || order(a) - order(b));
	const run = (opening) => {
		let quantity = opening;
		let lowest = opening;
		let atDate = opening;
		for (const event of sorted) {
			quantity = apply(quantity, event);
			lowest = Math.min(lowest, quantity);
			if (event.settleDate <= asOf) atDate = quantity;
		}
		return {
			lowest,
			atDate
		};
	};
	let opening = 0;
	let result = run(opening);
	for (let i = 0; i < 5 && result.lowest < -1e-6; i++) {
		opening += -result.lowest;
		result = run(opening);
	}
	return {
		quantity: round(result.atDate),
		opening: round(opening)
	};
}
const round = (value) => Math.round(value * 1e6) / 1e6;
/** Compara o histórico com a Posição da B3 na data dela. */
function reconcile(events, snapshotDate, snapshotQuantity) {
	const { quantity, opening } = replay(events, snapshotDate);
	if (Math.abs(quantity - snapshotQuantity) > .011) return "diverge";
	return opening > 0 ? "historico_incompleto" : "confere";
}
/** O que se possui hoje: a Posição da B3 mais os negócios que ainda não tinham sido liquidados nela. */
function currentQuantity(events, snapshotDate, snapshotQuantity) {
	const pending = events.filter((e) => e.settleDate > snapshotDate && (e.type === "compra" || e.type === "venda")).reduce((total, e) => total + e.quantity, 0);
	return round(snapshotQuantity + pending);
}
const INCOME_TYPES = [
	"dividendo",
	"jcp",
	"rendimento",
	"juros"
];
function incomeByYear(rows) {
	const years = /* @__PURE__ */ new Map();
	for (const row of rows) {
		if (!INCOME_TYPES.includes(row.type)) continue;
		const year = row.settleDate.slice(0, 4);
		const sum = years.get(year) ?? {
			dividendo: 0,
			jcp: 0,
			rendimento: 0,
			juros: 0,
			total: 0
		};
		sum[row.type] += row.cashAmount;
		sum.total += row.cashAmount;
		years.set(year, sum);
	}
	return [...years].sort(([a], [b]) => b.localeCompare(a));
}
// src/lib/portfolio/history.ts
/** Último dia de cada mês, do mês de `first` até o mês de `today`. */
function monthEnds(first, today) {
	const out = [];
	let year = Number(first.slice(0, 4));
	let month = Number(first.slice(5, 7));
	while (`${year}-${String(month).padStart(2, "0")}` <= today.slice(0, 7)) {
		out.push(new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10));
		month += 1;
		if (month > 12) {
			month = 1;
			year += 1;
		}
	}
	return out;
}
/** Sem negócio no dia do fechamento, vale o preço de até dois meses antes. */
const CARRY = 2;
/**
* Valor aplicado (custo médio do que se tinha) e valor de mercado no Brasil em cada fim de mês.
* Para o que já existia antes do histórico, o custo é o preço do primeiro fechamento conhecido.
* Renda fixa privada não tem preço de mercado: entra pelo custo. ETF sem cotação no arquivo da B3
* (os de renda fixa) vale o preço do último negócio.
*/
function brazilHistory(assets, transactions, prices, ends) {
	const byAsset = agrupa(transactions, (t) => t.asset_id);
	const quotes = /* @__PURE__ */ new Map();
	for (const p of prices) {
		const own = quotes.get(p.asset_id) ?? /* @__PURE__ */ new Map();
		quotes.set(p.asset_id, own.set(p.date, p.close));
	}
	const points = ends.map((end) => ({
		month: end.slice(0, 7),
		applied: 0,
		value: 0
	}));
	const missing = /* @__PURE__ */ new Set();
	let opening = 0;
	const costs = {};
	for (const asset of assets) {
		if (asset.class === "outro") continue;
		const events = [...byAsset.get(asset.id) ?? []].sort((a, b) => a.settleDate.localeCompare(b.settleDate) || order(a) - order(b));
		if (!events.length) continue;
		const own = quotes.get(asset.id);
		const atCost = asset.class === "renda_fixa" || asset.class === "fundo";
		let quantity = replay(events, ends.at(-1) ?? "").opening;
		const firstQuote = own ? [...own].sort(([a], [b]) => a.localeCompare(b))[0]?.[1] : void 0;
		let cost = quantity * (firstQuote ?? events.find((e) => e.unitPrice)?.unitPrice ?? 0);
		opening += cost;
		const antes = quantity > 0;
		let next = 0;
		ends.forEach((end, i) => {
			for (; next < events.length && events[next].settleDate <= end; next++) {
				const event = events[next];
				const after = apply(quantity, event);
				if (event.type === "compra") cost += Math.abs(event.quantity) * (event.unitPrice ?? 0) || Math.abs(event.cashAmount);
				else if (event.type === "amortizacao") cost = Math.max(0, cost - event.cashAmount);
				else if (after < quantity && event.type !== "grupamento") cost = quantity > 0 ? cost * Math.max(0, after / quantity) : 0;
				quantity = after;
			}
			if (quantity < .011) return;
			let price = atCost ? cost / quantity : void 0;
			for (let back = 0; price === void 0 && back <= CARRY && i - back >= 0; back++) price = own?.get(ends[i - back]);
			if (price === void 0 && asset.class === "etf_br") price = events.slice(0, next).findLast((e) => e.unitPrice)?.unitPrice ?? void 0;
			if (price === void 0) {
				missing.add(asset.ticker);
				return;
			}
			points[i].applied += cost;
			points[i].value += quantity * price;
		});
		// Sem saber quanto custou o que já existia antes do histórico, não há preço médio.
		if (!antes && quantity >= .011) costs[asset.ticker] = cost / quantity;
	}
	return {
		points,
		missing: [...missing].sort(),
		opening,
		costs
	};
}
// src/lib/portfolio/rentabilidade.ts
const DAY = 864e5;
/**
* Rentabilidade ponderada pelo tempo: o retorno de cada mês (Dietz modificado, cada aporte pesando
* pelos dias que ficou investido) encadeado. Aportes e saques não contam como ganho nem como perda.
* `desdeACompra` (compras digitadas): o mês que começa zerado também conta, sobre o que entrou; `part` é a parte do mês que ficou investida.
*/
function timeWeighted(points, flows, today, desdeACompra) {
	let growth = 1;
	let first = null;
	let last = null;
	const months = [];
	for (let i = 1; i < points.length; i++) {
		const before = points[i - 1];
		const after = points[i];
		const end = after.end < today ? after.end : today;
		const days = (Date.parse(end) - Date.parse(before.end)) / DAY;
		if (days <= 0) continue;
		let net = 0;
		let weighted = 0;
		for (const flow of flows) {
			if (flow.date <= before.end || flow.date > after.end) continue;
			net += flow.amount;
			weighted += flow.amount * Math.max(0, (Date.parse(end) - Date.parse(flow.date)) / DAY / days);
		}
		const base = before.value + weighted;
		if (desdeACompra && before.value <= 0 && after.value > 0) {
			const dentro = flows.filter((f) => f.amount > 0 && f.date > before.end && f.date <= after.end), entrou = dentro.reduce((s, f) => s + f.amount, 0);
			if (!entrou) continue;
			const dia = dentro.reduce((m, f) => (f.date < m ? f.date : m), end), rate = (after.value - net) / entrou;
			growth *= 1 + rate;
			first ??= dia;
			last = end;
			months.push({ month: after.end.slice(0, 7), rate, part: Math.max(1, (Date.parse(end) - Date.parse(dia)) / DAY) / days });
			continue;
		}
		if (before.value <= 0 || base <= 0) continue;
		const rate = (after.value - before.value - net) / base;
		growth *= 1 + rate;
		first ??= before.end;
		last = end;
		months.push({
			month: after.end.slice(0, 7),
			rate
		});
	}
	if (!first || !last) return null;
	const years = (Date.parse(last) - Date.parse(first)) / DAY / 365.25;
	return {
		total: growth - 1,
		perYear: years >= 1 ? growth ** (1 / years) - 1 : null,
		months
	};
}
/** Rentabilidade acumulada de uma sequência de meses. */
const chain = (rates) => rates.reduce((growth, rate) => growth * (1 + rate), 1) - 1;
/** A mesma rentabilidade, por ano, para períodos de um ano ou mais. */
const perYear = (total, months) => months < 12 ? null : (1 + total) ** (12 / months) - 1;
// src/lib/portfolio/resultado.ts
const INCOME = [
	"dividendo",
	"jcp",
	"rendimento",
	"juros"
];
/**
* Ganho desde o começo do histórico. No Brasil: o que se tem hoje, mais tudo o que saiu em dinheiro,
* menos tudo o que entrou, menos o que já existia no início. O aportado líquido é o que sobra do
* valor de hoje depois de tirar o ganho: dinheiro que entrou menos dinheiro que saiu da carteira.
*/
function totalResult(input) {
	const flows = input.transactions.reduce((sum, t) => sum + t.cashAmount, 0);
	const proventos = input.transactions.filter((t) => INCOME.includes(t.type)).reduce((sum, t) => sum + t.cashAmount, 0);
	const brasil = input.value + flows - input.opening;
	const valorizacao = input.value - input.applied;
	const ganho = brasil + (input.exterior?.ganho ?? 0);
	return {
		ganho,
		aportado: input.value + (input.exterior?.valorHoje ?? 0) - ganho,
		proventos,
		valorizacao,
		/** lucro ou prejuízo do que já foi vendido ou resgatado, líquido de taxas */
		vendas: brasil - proventos - valorizacao,
		exterior: input.exterior?.ganho ?? null
	};
}
// src/lib/portfolio/targets.ts
/** Grupos em que as metas são definidas, na ordem da tela. */
/** Classes em que as metas são definidas, na ordem da tela. */
const BUCKETS = {
	caixa: "Caixa",
	renda_fixa: "Tesouro e renda fixa",
	acao: "Ações BR",
	fii: "FIIs",
	etf: "ETF BR",
	bdr: "BDRs",
	exterior: "Exterior",
	outro: "Outros"
};
function allocate(values, targets) {
	const buckets = Object.keys(BUCKETS);
	const total = buckets.reduce((sum, b) => sum + (values[b] ?? 0), 0);
	const rows = buckets.map((bucket) => {
		const value = values[bucket] ?? 0;
		const target = targets[bucket] ?? 0;
		return {
			bucket,
			value,
			target,
			current: total ? value / total : 0,
			gap: target * total - value
		};
	});
	const targetSum = rows.reduce((sum, r) => sum + r.target, 0);
	return {
		total,
		rows,
		targetSum,
		complete: Math.abs(targetSum - 1) < 1e-5
	};
}
/**
* Divide um aporte entre os grupos abaixo da meta, na proporção do que falta a cada um
* depois do aporte. Não sugere vender nada. Supõe metas que somam 100%.
*/
function splitContribution(amount, rows) {
	const total = rows.reduce((sum, r) => sum + r.value, 0) + amount;
	const short = rows.map((r) => ({
		bucket: r.bucket,
		missing: Math.max(0, r.target * total - r.value)
	}));
	const missing = short.reduce((sum, r) => sum + r.missing, 0);
	if (!(amount > 0) || !missing) return [];
	return short.filter((r) => r.missing > 0).map((r) => ({
		bucket: r.bucket,
		amount: amount * r.missing / missing
	}));
}
/** Lê "37.691,03", "R$ 1500" ou "12.5"; null se não for um número. */
function parseAmount(input) {
	let text = input.replace(/R\$|%|\s/g, "");
	if (text.includes(",")) text = text.replace(/\./g, "").replace(",", ".");
	else if (/^\d{1,3}(\.\d{3})+$/.test(text)) text = text.replace(/\./g, "");
	return /^\d+(\.\d+)?$/.test(text) ? Number(text) : null;
}
// src/lib/portfolio/overview.ts
/** Os últimos `count` meses terminando no de `today`, como "2026-12". */
function lastMonths(count, today) {
	const [year, month] = today.split("-").map(Number);
	return Array.from({ length: count }, (_, i) => new Date(Date.UTC(year, month - count + i, 1)).toISOString().slice(0, 7));
}
const monthLabel = (month) => `${month.slice(5, 7)}/${month.slice(2, 4)}`;
const isIncome = (row) => INCOME_TYPES.includes(row.type);
function incomeByMonth(rows, months) {
	const sums = new Map(months.map((m) => [m, 0]));
	for (const row of rows) {
		const month = row.settleDate.slice(0, 7);
		if (isIncome(row) && sums.has(month)) sums.set(month, sums.get(month) + row.cashAmount);
	}
	return months.map((m) => sums.get(m));
}
/** Proventos dos meses dados por ativo, do maior para o menor; além de `top`, juntos em "Outros". */
function incomeByAsset(rows, months, tickers, top = 5) {
	const inRange = new Set(months);
	const sums = /* @__PURE__ */ new Map();
	for (const row of rows) {
		if (!isIncome(row) || !inRange.has(row.settleDate.slice(0, 7))) continue;
		const ticker = tickers.get(row.asset_id ?? "") ?? "Sem ativo";
		sums.set(ticker, (sums.get(ticker) ?? 0) + row.cashAmount);
	}
	const sorted = [...sums].map(([name, value]) => ({
		name,
		value
	})).filter((s) => s.value > 0).sort((a, b) => b.value - a.value);
	const rest = sorted.slice(top).reduce((sum, s) => sum + s.value, 0);
	return rest ? [...sorted.slice(0, top), {
		name: "Outros",
		value: rest
	}] : sorted;
}
// src/lib/portfolio/carteira.ts
/** Carteira atual e conferência do histórico. Opções (classe "outro") ficam fora. */
function buildPortfolio(assets, transactions, snapshot, snapshotDate) {
	const byAsset = agrupa(transactions, (t) => t.asset_id);
	const held = new Map(snapshot.map((s) => [s.asset_id, s]));
	const positions = [];
	const statuses = [];
	for (const asset of assets) {
		if (asset.class === "outro") continue;
		const events = byAsset.get(asset.id) ?? [];
		const snap = held.get(asset.id);
		statuses.push({
			ticker: asset.ticker,
			status: reconcile(events, snapshotDate, snap?.quantity ?? 0)
		});
		const quantity = currentQuantity(events, snapshotDate, snap?.quantity ?? 0);
		if (Math.abs(quantity) < .011) continue;
		const lastTrade = events.filter((e) => e.unitPrice !== null && (e.type === "compra" || e.type === "venda")).sort((a, b) => a.settleDate.localeCompare(b.settleDate)).at(-1);
		const price = snap?.price ?? lastTrade?.unitPrice ?? null;
		positions.push({
			ticker: asset.ticker,
			name: asset.name,
			class: asset.class,
			quantity,
			price,
			value: quantity * (price ?? 0)
		});
	}
	positions.sort((a, b) => b.value - a.value);
	return {
		positions,
		statuses,
		total: positions.reduce((sum, p) => sum + p.value, 0)
	};
}

/* ---------- o que fica guardado ---------- */
const CLASSE = { acao_br: "acao", fii: "fii", etf_br: "etf", bdr: "bdr", tesouro: "renda_fixa", renda_fixa: "renda_fixa" };
const DE_VOLTA = { acao: "acao_br", fii: "fii", etf: "etf_br", bdr: "bdr" };
const VAZIO = { v: 1, posicao: null, ativos: {}, lanc: [] };
/**
 * Junta os arquivos lidos ao que já estava guardado, sem repetir lançamento. `classes`: classe do papel pela lista da B3 (quando existe, vale mais que o palpite pelo nome).
 * lanc: [id, código, tipo, movimento (só quando muda a conta), data da liquidação, quantidade, preço, valor, data do pregão (só quando é outra)];
 * posicao.itens: [código, quantidade, preço, valor]; ativos: {código: [nome, classe, CNPJ da empresa ou do fundo]}. Opções (classe "opcao") só servem para o imposto.
 */
function juntar(antes, arquivos, classes) {
	const lanc = new Map((antes ? antes.lanc : []).map((l) => [l[0], l])), ativos = { ...(antes ? antes.ativos : {}) }, nomes = new Map(), cnpjs = new Map(), opcoes = new Set(Object.keys(ativos).filter((t) => ativos[t][1] === "opcao"));
	const ja = lanc.size;
	for (const a of arquivos) {
		for (const o of a.options) opcoes.add(o);
		for (const [t, n] of a.names) nomes.set(t, n);
		for (const [t, n] of a.cnpjs) cnpjs.set(t, n);
	}
	for (const a of arquivos) for (const t of a.transactions) {
		if ((opcoes.has(t.ticker) && a.kind !== "negociacao") || lanc.has(t.externalId)) continue;
		lanc.set(t.externalId, [t.externalId, t.ticker, t.type, t.movement === "Atualização" || t.movement === "Cisão" ? t.movement : "", t.settleDate, t.quantity, t.unitPrice, Math.round(t.cashAmount * 100) / 100, ...(t.tradeDate === t.settleDate ? [] : [t.tradeDate])]);
	}
	const nova = arquivos.filter((a) => a.snapshotDate).sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate)).at(-1);
	const antiga = antes && antes.posicao, vale = nova && (!antiga || nova.snapshotDate >= antiga.data);
	const posicao = vale ? { data: nova.snapshotDate, itens: nova.holdings.map((h) => [h.ticker, h.quantity, h.price, h.value]) } : antiga || null;
	const certa = new Map(vale ? nova.holdings.map((h) => [h.ticker, h.assetClass]) : []), lista = [...lanc.values()];
	const rende = new Set(lista.filter((l) => l[2] === "rendimento").map((l) => l[1]));
	for (const t of new Set([...lista.map((l) => l[1]), ...(posicao ? posicao.itens.map((i) => i[0]) : [])])) {
		const nome = nomes.get(t) || (ativos[t] || [])[0] || t, da = DE_VOLTA[(classes || {})[t]];
		const cnpj = cnpjs.get(t) || (ativos[t] || [])[2];
		ativos[t] = [nome.slice(0, 80), opcoes.has(t) ? "opcao" : certa.get(t) || da || (ativos[t] || [])[1] || guessClass(t, nome, rende.has(t)), ...(cnpj ? [cnpj.slice(0, 20)] : [])];
	}
	return { dados: { v: 1, posicao, ativos, lanc: lista }, novos: lanc.size - ja, lidos: arquivos.reduce((s, a) => s + a.transactions.length, 0), posicaoNova: !!vale, posicaoVelha: !!(nova && !vale), avisos: [...new Set(arquivos.flatMap((a) => a.warnings))] };
}
/** Abre o que está guardado no formato das contas. `ir`: tudo, com as opções; fora dele elas não entram. */
function abrir(d) {
	const todos = Object.entries(d.ativos).map(([t, [name, c, cnpj]]) => ({ id: t, ticker: t, name, class: c === "opcao" ? "outro" : c, cnpj: cnpj || null })), opcao = new Set(Object.keys(d.ativos).filter((t) => d.ativos[t][1] === "opcao"));
	const lanc = d.lanc.map((l) => ({ asset_id: l[1], type: l[2], movement: l[3], settleDate: l[4], quantity: l[5], unitPrice: l[6], cashAmount: l[7], tradeDate: l[8] || l[4] }));
	return { assets: todos.filter((a) => !opcao.has(a.id)), transactions: lanc.filter((t) => !opcao.has(t.asset_id)), ir: { assets: todos, transactions: lanc }, snapshot: d.posicao ? d.posicao.itens.map((i) => ({ asset_id: i[0], quantity: i[1], price: i[2], value: i[3] })) : [], snapshotDate: d.posicao ? d.posicao.data : null };
}
const api = { usarTrocas: (t) => { RENAMED = t || {}; }, rename, parseB3File, readWorkbook, tickerOf, guessClass, addBusinessDays, juntar, abrir, VAZIO, CLASSE, buildPortfolio, replay, reconcile, brazilHistory, monthEnds, timeWeighted, chain, perYear, totalResult, incomeByYear, incomeByMonth, incomeByAsset, lastMonths, monthLabel, BUCKETS, allocate, splitContribution, parseAmount, INCOME_TYPES, base: { iso, addDays, holidays, order, apply, replay, lastMonths } };
if (typeof module !== "undefined" && module.exports) module.exports = api; else raiz.Contas = api;
})(this);
