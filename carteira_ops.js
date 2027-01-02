// Compras e vendas digitadas em Minha carteira. Roda no aparelho, sem rede; testavel no Node.
// op: [id, código, classe, tipo, data, quantidade, preço]. tipo: compra | venda | ajuste (desdobramento: cada [preço] ações viraram [quantidade], a partir da data).
// base: o que a pessoa tem sem data ({q, pm, em}); conta no total e no preço médio, mas fica fora da rentabilidade.
// A pessoa digita a operação como foi no dia. Desdobramentos depois dela vêm do site (ajustes: [[último dia antes, fator]]) ou do que ela registrar.
(function (raiz) {
	const MIN = '2016-01-01', NADA = 1e-6;
	const amanha = (d) => new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10), ontem = (d) => new Date(Date.parse(d) - 864e5).toISOString().slice(0, 10);
	const boa = (o) => Array.isArray(o) && typeof o[1] === 'string' && ['compra', 'venda', 'ajuste'].includes(o[3]) && /^\d{4}-\d\d-\d\d$/.test(o[4]) && o[5] > 0 && o[6] > 0;
	const ordem = { compra: 0, venda: 1, ajuste: 2 };
	/** ajustes do papel: os do site mais os registrados pela pessoa (só onde o site não sabe) */
	const mudancas = (ops, doSite) => (doSite || []).concat(ops.filter((o) => boa(o) && o[3] === 'ajuste').map((o) => [ontem(o[4]), o[5] / o[6]])).filter((x) => Math.abs(x[1] - 1) > 1e-9);
	const fator = (M, de, ate) => M.reduce((f, [d, x]) => (d >= de && (!ate || d < ate) ? f * x : f), 1);

	/** Percorre as operações de um papel. Devolve a quantidade de hoje, o preço médio e os lançamentos no formato das contas (só do que tem data). */
	function papel(t, ops, base, doSite, proventos, hoje) {
		const O = ops.filter((o) => boa(o) && o[3] !== 'ajuste' && o[4] <= hoje), M = mudancas(ops, doSite), tx = [], marcos = [];
		const inicio = O.reduce((m, o) => (o[4] < m ? o[4] : m), '9999'), em = base ? base.em || hoje : hoje;
		let lote = 0, custo = 0, semData = base && base.q > 0 ? base.q / (O.length ? fator(M, inicio, em) : 1) : 0, custoBase = base && base.pm ? base.pm * base.q : 0, falta = null;
		const sabe = !!(base && base.pm), inteiro = O.every((o) => Number.isInteger(o[5]));
		const passos = O.map((o) => [o[4], ordem[o[3]], o]).concat(O.length ? M.filter((m) => m[0] >= inicio && m[0] < hoje).map((m) => [m[0], 2, m]) : []).sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]);
		const lanca = (type, d, quantity, unitPrice, cashAmount) => tx.push({ asset_id: t, type, movement: '', settleDate: d, tradeDate: d, quantity, unitPrice, cashAmount: Math.round(cashAmount * 100) / 100 });
		for (const [d, tipo, o] of passos) {
			if (tipo === 0) { lote += o[5]; custo += o[5] * o[6]; lanca('compra', d, o[5], o[6], -o[5] * o[6]); }
			else if (tipo === 1) {                        // sai primeiro do que tem data; o resto, do que a pessoa já tinha
				const a = Math.min(lote, o[5]), b = o[5] - a;
				if (a > NADA) { custo *= 1 - a / lote; lote -= a; lanca('venda', d, -a, o[6], a * o[6]); }
				if (b > NADA) { if (b > semData + NADA) falta = falta || d; const x = Math.min(b, semData); if (semData > 0) custoBase *= 1 - x / semData; semData -= x; }
				if (lote < NADA) { lote = 0; custo = 0; }
			} else {
				if (d < em) semData *= o[1];
				if (lote > 0) { lote *= o[1]; if (inteiro) lote = Math.floor(lote + 1e-6); lanca('grupamento', amanha(d), lote, null, 0); if (!lote) custo = 0; }
			}
			marcos.push([tipo === 2 ? amanha(d) : d, lote, semData]);          // desdobramento vale a partir do dia seguinte
		}
		const noDia = (d) => { let r = [0, O.length || !base ? (base ? base.q / fator(M, inicio, em) : 0) : base.q]; for (const m of marcos) if (m[0] <= d) r = [m[1], m[2]]; return r; };
		for (const [com, pag, v, jcp] of proventos || []) {   // valor por ação de hoje: volta para a ação da data-com
			if (com < inicio || pag > hoje) continue;
			const [q] = noDia(com); if (q > NADA) lanca(jcp ? 'jcp' : 'dividendo', pag, 0, null, q * v * fator(M, com));
		}
		const q = lote + semData;
		return { t, quantidade: Math.round(q * 1e6) / 1e6, lote, semData, pm: q > NADA && (semData < NADA || sabe) ? (custo + (semData < NADA ? 0 : custoBase)) / q : null, pmBase: semData > NADA && sabe ? custoBase / semData : null, falta, tx: tx.sort((a, b) => a.settleDate.localeCompare(b.settleDate)), mudou: M.filter((m) => O.length && m[0] >= inicio && m[0] < hoje), noDia: (d) => { const r = noDia(d); return r[0] + r[1]; } };
	}
	/** pulo de preço, típico de desdobramento, que o site não sabe explicar, sem registro da pessoa por perto: [primeiro dia, N se 1 virou N, -N se N viraram 1] */
	function pulo(ops, saltos) {
		const O = ops.filter(boa), ini = O.filter((o) => o[3] === 'compra').reduce((m, o) => (o[4] < m ? o[4] : m), '9999'), A = O.filter((o) => o[3] === 'ajuste');
		return (saltos || []).find((s) => s[0] > ini && !A.some((o) => Math.abs(Date.parse(o[4]) - Date.parse(s[0])) < 15 * 864e5)) || null;
	}
	const api = { MIN, papel, pulo, boa, fator, mudancas };
	if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.ContasOps = api;
})(this);
