// Imposto de renda e câmbio da tela Minha carteira. As contas vieram do gestor de carteira (src/lib/tax e src/lib/portfolio/cambio, com testes lá)
// e rodam no aparelho da pessoa. Regras: Perguntas e Respostas IRPF 2026 da Receita (questões 704 a 738) e Lei 14.754/2023 para o exterior.
(function (raiz) {
"use strict";
const { iso, addDays, holidays, order, apply, replay, lastMonths } = (typeof require !== "undefined" && typeof module !== "undefined" ? require("./carteira_contas.js") : raiz.Contas).base;
function darfDueDate(month) {
	const [year, m] = month.split("-").map(Number);
	let date = new Date(Date.UTC(year, m + 1, 0));
	const closed = () => date.getUTCDay() === 0 || date.getUTCDay() === 6 || holidays(date.getUTCFullYear()).has(iso(date));
	while (closed()) date = addDays(date, -1);
	return iso(date);
}
// ../../../../../../../Users/mtmeneghini/Documents/GestorCarteira/src/lib/portfolio/positions.ts
const FIXED_INCOME_ETF = /^(IMAB|IMBB|IRFM|B5P2|IB5M|B5MB|FIXA|LFTS|LFTB|NTNS|DEBB)11$/;
function categoryOf(asset) {
	if (asset.class === "acao_br") return "acao";
	if (asset.class === "fii") return "fii";
	if (asset.class === "tesouro" || asset.class === "renda_fixa") return "renda_fixa";
	if (asset.class === "etf_br" && (FIXED_INCOME_ETF.test(asset.ticker) || /renda fixa|ima-?b|irf-?m|selic|tesouro/i.test(asset.name ?? ""))) return "renda_fixa";
	return "comum";
}
const EPS = 1e-6;
/** Percorre os negócios de um ativo pelo custo médio. */
function walk(asset, events, year, declared) {
	const sorted = [...events].sort((a, b) => a.settleDate.localeCompare(b.settleDate) || order(a) - order(b));
	const { opening } = replay(sorted, `${year}-12-31`);
	let quantity = opening;
	let known = 0;
	let cost = 0;
	let start = null;
	const sales = [];
	const category = categoryOf(asset);
	const holding = () => ({
		quantity,
		cost,
		unknownQuantity: Math.max(0, quantity - known)
	});
	const close = () => {
		if (start) return;
		if (declared) {
			quantity = declared.quantity;
			known = declared.quantity;
			cost = declared.cost;
		}
		start = holding();
	};
	for (const e of sorted) {
		if (e.tradeDate >= `${year}-01-01`) close();
		if (e.tradeDate > `${year}-12-31`) continue;
		if (e.type === "compra") {
			quantity += e.quantity;
			known += e.quantity;
			cost -= e.cashAmount;
		} else if (e.type === "venda") {
			const sold = Math.abs(e.quantity);
			const fraction = quantity > EPS ? Math.min(sold / quantity, 1) : 1;
			const knownShare = quantity > EPS ? Math.min(known / quantity, 1) : 0;
			sales.push({
				date: e.tradeDate,
				assetId: asset.id,
				category,
				proceeds: e.cashAmount,
				gain: e.cashAmount * knownShare - cost * fraction,
				unknown: e.cashAmount * (1 - knownShare)
			});
			cost *= 1 - fraction;
			known *= 1 - fraction;
			quantity -= sold;
		} else if (e.type === "amortizacao") cost = Math.max(0, cost - e.cashAmount);
		else if (e.type === "evento" && e.cashAmount > 0) sales.push({
			date: e.tradeDate,
			assetId: asset.id,
			category,
			proceeds: e.cashAmount,
			gain: e.cashAmount,
			unknown: 0
		});
		else if ([
			"desdobramento",
			"grupamento",
			"bonificacao",
			"evento"
		].includes(e.type)) {
			const next = apply(quantity, e);
			known = quantity > EPS ? known * next / quantity : next;
			quantity = next;
		}
		if (quantity <= EPS) quantity = known = cost = 0;
	}
	close();
	return {
		sales,
		start,
		end: holding()
	};
}
/** Vencimento de opção: terceira sexta-feira do mês indicado pela letra da série (A–L compra, M–X venda). */
function optionExpiry(ticker, tradedOn) {
	const letter = /^[A-Z]{4}([A-X])/.exec(ticker)?.[1];
	if (!letter) return null;
	const month = (letter.charCodeAt(0) - 65) % 12;
	const thirdFriday = (year) => {
		const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
		return new Date(Date.UTC(year, month, 1 + (5 - first + 7) % 7 + 14)).toISOString().slice(0, 10);
	};
	const year = Number(tradedOn.slice(0, 4));
	return thirdFriday(year) >= tradedOn ? thirdFriday(year) : thirdFriday(year + 1);
}
/** Opções: o prêmio vira resultado na zeragem ou, sem ela, no vencimento. */
function walkOption(asset, events, asOf) {
	const sorted = [...events].sort((a, b) => a.tradeDate.localeCompare(b.tradeDate));
	let quantity = 0;
	let premium = 0;
	const sales = [];
	const sale = (date, gain, proceeds) => sales.push({
		date,
		assetId: asset.id,
		category: "comum",
		proceeds,
		gain,
		unknown: 0
	});
	for (const e of sorted) {
		if (e.type !== "compra" && e.type !== "venda") continue;
		const q = e.quantity;
		const unit = Math.abs(e.cashAmount / q);
		const closing = Math.sign(q) !== Math.sign(quantity) && quantity !== 0 ? Math.min(Math.abs(q), Math.abs(quantity)) : 0;
		if (closing) {
			const opened = premium * closing / Math.abs(quantity);
			const settled = unit * closing;
			sale(e.tradeDate, quantity < 0 ? opened - settled : settled - opened, quantity < 0 ? opened : settled);
			premium -= opened;
			quantity += Math.sign(q) * closing;
		}
		const rest = Math.abs(q) - closing;
		if (rest) {
			quantity += Math.sign(q) * rest;
			premium += unit * rest;
		}
	}
	const last = sorted.at(-1);
	const expiry = last && optionExpiry(asset.ticker, last.tradeDate);
	if (quantity !== 0 && expiry && expiry <= asOf) sale(expiry, quantity < 0 ? premium : -premium, quantity < 0 ? premium : 0);
	return sales;
}
const EXEMPT_LIMIT = 2e4;
function monthlyTax(sales, year, today, inputs) {
	let lossCommon = inputs.lossCommon ?? 0;
	let lossFii = inputs.lossFii ?? 0;
	let below = 0;
	const offset = (result, loss) => result < 0 ? {
		base: 0,
		loss: loss - result
	} : {
		base: Math.max(0, result - loss),
		loss: Math.max(0, loss - result)
	};
	return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`).filter((month) => month <= today.slice(0, 7)).map((month) => {
		const list = sales.filter((s) => s.date.startsWith(month) && s.category !== "renda_fixa");
		const total = (category, field) => list.filter((s) => s.category === category).reduce((sum, s) => sum + s[field], 0);
		const stockSales = total("acao", "proceeds");
		const stockResult = total("acao", "gain");
		const otherResult = total("comum", "gain");
		const fiiResult = total("fii", "gain");
		const exempt = stockSales <= 2e4 && stockResult > 0 ? stockResult : 0;
		const common = offset(stockResult - exempt + otherResult, lossCommon);
		const fii = offset(fiiResult, lossFii);
		lossCommon = common.loss;
		lossFii = fii.loss;
		const tax = Math.round((common.base * .15 + fii.base * .2) * 100) / 100;
		below += tax;
		const darf = below >= 10 ? Math.round(below * 100) / 100 : 0;
		if (darf) below = 0;
		const due = darfDueDate(month);
		const paid = inputs.paid?.[month] ?? 0;
		const status = !darf ? "sem" : paid >= darf - .5 ? "pago" : due >= today ? "aberto" : "vencido";
		return {
			month,
			stockSales,
			stockResult,
			otherResult,
			fiiResult,
			exempt,
			lossCommon,
			lossFii,
			tax,
			darf,
			due,
			paid,
			unknown: list.reduce((sum, s) => sum + s.unknown, 0),
			status
		};
	});
}
function brazilTax(assets, transactions, year, today, declared) {
	const byAsset = /* @__PURE__ */ new Map();
	for (const t of transactions) {
		if (!t.asset_id) continue;
		const list = byAsset.get(t.asset_id);
		if (list) list.push(t);
		else byAsset.set(t.asset_id, [t]);
	}
	const asOf = today < `${year}-12-31` ? today : `${year}-12-31`;
	const sales = [];
	const positions = [];
	const dayTrades = [];
	for (const asset of assets) {
		const events = byAsset.get(asset.id) ?? [];
		if (!events.length) continue;
		if (asset.class === "outro") {
			sales.push(...walkOption(asset, events, asOf));
			continue;
		}
		const result = walk(asset, events, year, declared[asset.id]);
		sales.push(...result.sales);
		if (result.start.quantity > EPS || result.end.quantity > EPS) positions.push({
			asset,
			category: categoryOf(asset),
			start: result.start,
			end: result.end,
			declared: !!declared[asset.id]
		});
		const bought = new Set(events.filter((e) => e.type === "compra").map((e) => e.tradeDate));
		for (const e of events) if (e.type === "venda" && e.tradeDate.startsWith(String(year)) && bought.has(e.tradeDate)) dayTrades.push(`${asset.ticker} em ${e.tradeDate}`);
	}
	return {
		sales: sales.filter((s) => s.date >= `${year}-01-01` && s.date <= asOf),
		positions: positions.sort((a, b) => a.asset.ticker.localeCompare(b.asset.ticker)),
		dayTrades
	};
}
/** Proventos do ano por ativo, separados pela ficha em que entram. */
function incomeSheets(assets, transactions, year) {
	const byId = new Map(assets.map((a) => [a.id, a]));
	const sheets = {
		dividendos: /* @__PURE__ */ new Map(),
		fii: /* @__PURE__ */ new Map(),
		jcp: /* @__PURE__ */ new Map()
	};
	for (const t of transactions) {
		const asset = byId.get(t.asset_id ?? "");
		if (!asset || !t.tradeDate.startsWith(String(year))) continue;
		const sheet = t.type === "jcp" ? sheets.jcp : t.type === "rendimento" && asset.class === "fii" ? sheets.fii : t.type === "dividendo" || t.type === "rendimento" ? sheets.dividendos : null;
		sheet?.set(asset.id, (sheet.get(asset.id) ?? 0) + t.cashAmount);
	}
	const rows = (sheet) => [...sheet].map(([id, value]) => ({
		asset: byId.get(id),
		value
	})).filter((r) => r.value > .005).sort((a, b) => b.value - a.value);
	return {
		dividendos: rows(sheets.dividendos),
		fii: rows(sheets.fii),
		jcp: rows(sheets.jcp)
	};
}
// ../../../../../../../Users/mtmeneghini/Documents/GestorCarteira/src/lib/market/ptax.ts
/**
* Cotação da data ou, em dia sem PTAX (fim de semana, feriado), a do último dia útil anterior.
* Não usa cotação com mais de 7 dias: indica que falta sincronizar.
*/
function rateOn(rates, date) {
	const limit = /* @__PURE__ */ new Date(`${date}T00:00:00Z`);
	limit.setUTCDate(limit.getUTCDate() - 7);
	const oldest = limit.toISOString().slice(0, 10);
	let best = null;
	for (const rate of rates) if (rate.date <= date && rate.date >= oldest && (!best || rate.date > best.date)) best = rate;
	return best;
}
// ../../../../../../../Users/mtmeneghini/Documents/GestorCarteira/src/lib/tax/exterior.ts
function foreignTax(assets, transactions, rates, year, priorLoss) {
	const missingRates = /* @__PURE__ */ new Set();
	const rate = (date, side) => {
		const found = rateOn(rates, date);
		if (!found) missingRates.add(date);
		return found?.[side] ?? 0;
	};
	const inYear = (date) => date.startsWith(String(year));
	const sorted = [...transactions].filter((t) => t.tradeDate <= `${year}-12-31`).sort((a, b) => a.tradeDate.localeCompare(b.tradeDate) || (a.quantity < 0 ? 1 : 0) - (b.quantity < 0 ? 1 : 0));
	const pool = /* @__PURE__ */ new Map();
	const sales = [];
	const income = {
		juros: 0,
		dividendos: 0,
		imposto: 0
	};
	for (const t of sorted) if (t.type === "compra" || t.type === "venda") {
		const p = pool.get(t.asset_id) ?? {
			quantity: 0,
			usd: 0,
			brl: 0
		};
		pool.set(t.asset_id, p);
		if (t.type === "compra") {
			p.quantity += t.quantity;
			p.usd -= t.cashAmount;
			p.brl -= t.cashAmount * rate(t.tradeDate, "sell");
		} else {
			const fraction = p.quantity > 1e-9 ? Math.min(-t.quantity / p.quantity, 1) : 1;
			const proceeds = t.cashAmount * rate(t.settleDate, "sell");
			const cost = p.brl * fraction;
			if (inYear(t.settleDate)) sales.push({
				date: t.settleDate,
				assetId: t.asset_id,
				proceedsUsd: t.cashAmount,
				proceeds,
				cost,
				gain: proceeds - cost
			});
			p.usd *= 1 - fraction;
			p.brl -= cost;
			p.quantity += t.quantity;
			if (p.quantity <= 1e-6) p.quantity = p.usd = p.brl = 0;
		}
	} else if (inYear(t.tradeDate)) {
		if (t.type === "juros") income.juros += t.cashAmount * rate(t.tradeDate, "sell");
		if (t.type === "dividendo") income.dividendos += t.cashAmount * rate(t.tradeDate, "sell");
		if (t.type === "imposto") income.imposto -= t.cashAmount * rate(t.tradeDate, "buy");
	}
	const cash = {
		usd: 0,
		brl: 0,
		gain: 0
	};
	for (const t of [...sorted].sort((a, b) => a.settleDate.localeCompare(b.settleDate) || b.cashAmount - a.cashAmount)) if (t.cashAmount > 0) {
		cash.usd += t.cashAmount;
		cash.brl += t.cashAmount * rate(t.settleDate, "sell");
	} else if (t.cashAmount < 0 && cash.usd > 0) {
		const out = Math.min(-t.cashAmount, cash.usd);
		const cost = cash.brl * out / cash.usd;
		if (inYear(t.settleDate)) cash.gain += out * rate(t.settleDate, "sell") - cost;
		cash.usd -= out;
		cash.brl -= cost;
	}
	const result = sales.reduce((sum, s) => sum + s.gain, 0) + income.juros + income.dividendos;
	const tax = (value) => {
		const base = Math.max(0, value - priorLoss);
		const gross = base * .15;
		const credit = Math.min(income.imposto, gross);
		return {
			base,
			gross,
			credit,
			due: gross - credit,
			loss: Math.max(0, priorLoss - value)
		};
	};
	return {
		sales,
		income,
		result,
		...tax(result),
		cashFx: cash.gain,
		/** Imposto se o câmbio do caixa também entrar. */
		dueWithCashFx: tax(result + cash.gain).due,
		cash,
		positions: assets.map((asset) => ({
			asset,
			...pool.get(asset.id) ?? {
				quantity: 0,
				usd: 0,
				brl: 0
			}
		})).filter((p) => p.quantity > 1e-6).sort((a, b) => b.brl - a.brl),
		missingRates: [...missingRates]
	};
}
// ../../../../../../../Users/mtmeneghini/Documents/GestorCarteira/src/lib/portfolio/cambio.ts
/** Custo efetivo do envio: reais pagos por unidade de moeda recebida. */
function effectiveRate(t) {
	return t.amount_brl / t.amount_foreign;
}
/**
* Quanto o envio custou acima da PTAX de venda do dia (IOF + spread + tarifa), em reais.
* Só para dólar; null quando não há PTAX carregada.
*/
function exchangeCost(t, rates) {
	if (t.currency !== "USD") return null;
	const rate = rateOn(rates, t.sent_at);
	return rate ? t.amount_brl - t.amount_foreign * rate.sell : null;
}
function totals(transfers, rates) {
	const usd = transfers.filter((t) => t.currency === "USD");
	const brl = usd.reduce((sum, t) => sum + t.amount_brl, 0);
	const foreign = usd.reduce((sum, t) => sum + t.amount_foreign, 0);
	const costs = usd.map((t) => exchangeCost(t, rates));
	return {
		brl,
		usd: foreign,
		averageRate: foreign ? brl / foreign : null,
		cost: costs.every((c) => c !== null) ? costs.reduce((sum, c) => sum + c, 0) : null
	};
}
// ../../../../../../../Users/mtmeneghini/Documents/GestorCarteira/src/lib/portfolio/overview.ts
/** Os últimos `count` meses terminando no de `today`, como "2026-12". */
function sentByMonth(transfers, today, limit = 24) {
	if (!transfers.length) return [];
	const first = transfers.reduce((min, t) => t.sent_at < min ? t.sent_at : min, transfers[0].sent_at);
	const span = (Number(today.slice(0, 4)) - Number(first.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(first.slice(5, 7)) + 1;
	return lastMonths(Math.min(Math.max(span, 1), limit), today).map((month) => ({
		month,
		before: transfers.filter((t) => t.sent_at.slice(0, 7) < month).reduce((sum, t) => sum + t.amount_brl, 0),
		added: transfers.filter((t) => t.sent_at.slice(0, 7) === month).reduce((sum, t) => sum + t.amount_brl, 0)
	}));
}
const api = { brazilTax, monthlyTax, incomeSheets, foreignTax, totals, exchangeCost, effectiveRate, sentByMonth, rateOn, darfDueDate, optionExpiry, categoryOf };
if (typeof module !== "undefined" && module.exports) module.exports = api; else raiz.ContasIR = api;
})(this);
