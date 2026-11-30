/* Onde faltam creches no Rio — interface do site.
   Dados: window.DADOS, gerado por pipeline/05_exportar_site.py */
(function () {
  "use strict";
  const D = window.DADOS;
  const T = D.totais;
  const META = D.meta;
  const byId = new Map(D.bairros.map((b) => [b.id, b]));
  const NOME_AP = Object.fromEntries(D.aps.map((a) => [a.ap, a.nome]));

  /* ---------- formatação ---------- */
  const nf = new Intl.NumberFormat("pt-BR");
  const n = (v) => nf.format(Math.round(v));
  const pct = (v, casas = 0) =>
    (v * 100).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }) + "%";
  const brl = (v) => "R$ " + n(v);
  const mil = (v) => (v >= 1000 ? (v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil" : n(v));
  const semAcento = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const el = (id) => document.getElementById(id);

  /* ---------- estado ---------- */
  const st = {
    metrica: "cob",
    gratis: false,
    sel: null,
    ordem: { chave: "def", dir: "desc" },
    filtro: "",
  };
  const cobDe = (b) => (st.gratis ? b.cobg : b.cob);
  const defDe = (b) => (st.gratis ? b.defg : b.def);
  const matDe = (b) => (st.gratis ? b.grat : b.mat);

  /* ---------- classes de cor ---------- */
  const COB_CLASSES = [
    { ate: 0.15, cor: "neg3", rot: "até 15%" },
    { ate: 0.30, cor: "neg2", rot: "15–30%" },
    { ate: 0.45, cor: "neg1", rot: "30–45%" },
    { ate: 0.55, cor: "mid", rot: "45–55%" },
    { ate: 0.70, cor: "pos1", rot: "55–70%" },
    { ate: 1.00, cor: "pos2", rot: "70–100%" },
    { ate: Infinity, cor: "pos3", rot: "100% ou mais" },
  ];
  const DEF_CLASSES = [
    { ate: 0.5, cor: "seq0", rot: "nenhuma" },
    { ate: 100, cor: "seq1", rot: "1–99" },
    { ate: 250, cor: "seq2", rot: "100–249" },
    { ate: 500, cor: "seq3", rot: "250–499" },
    { ate: Infinity, cor: "seq4", rot: "500 ou mais" },
  ];
  const classe = (lista, v) => lista.find((c) => v < c.ate);
  const corCob = (v) => `var(--${classe(COB_CLASSES, v).cor})`;
  const corDef = (v) => `var(--${classe(DEF_CLASSES, v).cor})`;
  const corDe = (b) => (st.metrica === "cob" ? corCob(cobDe(b)) : corDef(defDe(b)));

  /* ---------- textos ---------- */
  function textos() {
    document.querySelectorAll('[data-k="ano"]').forEach((e) => (e.textContent = D.ano_censo_escolar));
    const maior = [...D.bairros].sort((a, b) => b.def - a.def)[0];
    const top3 = [...D.bairros].sort((a, b) => b.def - a.def).slice(0, 3);
    el("lede").innerHTML =
      `A meta do Plano Nacional de Educação é ter <strong>metade das crianças de 0 a 3 anos</strong> matriculadas em creche. ` +
      `O município do Rio está quase lá: <strong>${pct(T.cob_municipio, 1)}</strong>. Mas as vagas não estão onde as crianças moram. ` +
      `Em <strong>${T.n_abaixo} dos ${T.n_bairros} bairros</strong> a cobertura fica abaixo da meta, e faltam ` +
      `<strong>${n(T.def_bairros)} vagas</strong> nesses bairros. A maior parte delas em favelas e bairros de renda baixa.`;
    el("tiles").innerHTML = [
      [pct(T.cob_municipio, 1), `das ${n(T.cri)} crianças de 0 a 3 anos do município estão matriculadas em creche. A meta é ${pct(META)}.`, ""],
      [n(T.def_bairros), `vagas faltam nos ${T.n_abaixo} bairros abaixo da meta`, "alerta"],
      [pct(T.def_prio / T.def_bairros), `dessas vagas faltam em bairros com renda mediana de até ${brl(T.renda_ref)}`, ""],
      [top3.map((b) => b.nome).join(", "), "são os bairros onde faltam mais vagas", ""],
    ]
      .map(([v, k, c]) => `<div class="tile"><span class="v ${c}">${v}</span><span class="k">${k}</span></div>`)
      .join("");
    el("nota-topo").textContent =
      `Crianças: Censo Demográfico ${D.ano_censo_demografico} (IBGE). Matrículas: Censo Escolar ${D.ano_censo_escolar} (INEP), ` +
      `${n(T.mat_inep)} matrículas em ${n(T.escolas)} escolas.`;
    el("txt-mapa").innerHTML =
      `A cor mostra que parte das crianças de 0 a 3 anos que moram no bairro teria vaga se todas as matrículas em creche do bairro fossem delas. ` +
      `Tons de vermelho estão abaixo da meta de ${pct(META)}; tons de azul, acima. ` +
      `Clique num bairro para ver os números. O maior déficit está em <strong>${maior.nome}</strong>.`;
    el("txt-rank").innerHTML =
      `Vagas que faltam = metade das crianças de 0 a 3 anos do bairro menos as matrículas em creche que já existem nele. ` +
      `${top3[0].nome} lidera sozinho, com ${n(top3[0].def)} vagas, ${pct(top3[0].def / T.def_bairros)} do total. ` +
      `Logo atrás vêm favelas que são bairros oficiais, como Maré, Rocinha, Complexo do Alemão e Jacarezinho, ` +
      `e bairros populosos da Zona Oeste.`;
    el("txt-disp").innerHTML =
      `Cada círculo é um bairro, com área proporcional ao número de crianças de 0 a 3 anos. ` +
      `Em vermelho, os <strong>${T.n_prio} bairros</strong> que estão abaixo da meta e têm renda mediana do responsável pelo domicílio ` +
      `de até ${brl(T.renda_ref)}, a mediana entre os bairros. Juntos, somam <strong>${n(T.def_prio)} vagas</strong> que faltam.`;
    el("txt-ap").innerHTML =
      `As cinco Áreas de Planejamento agrupam os bairros da cidade. A cobertura aqui soma todas as matrículas e crianças da área, ` +
      `o que reduz o efeito de famílias que usam creche num bairro vizinho.`;
  }

  /* ---------- mapa ---------- */
  const W = 800;
  const proj = d3.geoIdentity().reflectY(true).fitWidth(W, D.geo);
  const path = d3.geoPath(proj);
  const H = Math.ceil(path.bounds(D.geo)[1][1]) + 2;
  const svg = d3.select("#mapa").attr("viewBox", `0 0 ${W} ${H}`);
  const tipMapa = el("tip-mapa");
  const mapbox = el("mapa").parentNode;

  const paths = svg
    .append("g")
    .selectAll("path")
    .data(D.geo.features)
    .join("path")
    .attr("class", "b")
    .attr("d", path)
    .attr("data-id", (f) => f.properties.id)
    .on("mousemove", (ev, f) => {
      const b = byId.get(f.properties.id);
      const [x, y] = d3.pointer(ev, mapbox);
      tipMapa.innerHTML =
        `<b>${b.nome}</b><br><span class="r">${b.ra} · ${b.ap}</span><br>` +
        `Cobertura ${pct(cobDe(b))} · faltam ${n(defDe(b))} vagas`;
      tipMapa.hidden = false;
      const w = tipMapa.offsetWidth;
      tipMapa.style.left = Math.min(x + 14, mapbox.clientWidth - w - 8) + "px";
      tipMapa.style.top = y + 14 + "px";
    })
    .on("mouseleave", () => (tipMapa.hidden = true))
    .on("click", (ev, f) => selecionar(f.properties.id));

  function pintarMapa() {
    paths.style("fill", (f) => corDe(byId.get(f.properties.id)));
    paths.classed("sel", (f) => f.properties.id === st.sel);
    paths.filter((f) => f.properties.id === st.sel).raise();
    const lista = st.metrica === "cob" ? COB_CLASSES : DEF_CLASSES;
    const titulo =
      st.metrica === "cob"
        ? `Cobertura${st.gratis ? " gratuita" : ""}: matrículas em creche ÷ crianças de 0 a 3 anos`
        : `Vagas${st.gratis ? " gratuitas" : ""} que faltam para chegar a ${pct(META)} de cobertura`;
    el("legenda").innerHTML =
      `<span class="t">${titulo}</span><div class="sw">` +
      lista.map((c) => `<span><i style="background:var(--${c.cor})"></i>${c.rot}</span>`).join("") +
      `</div>`;
  }

  /* ---------- painel do bairro ---------- */
  function painel() {
    const b = byId.get(st.sel);
    if (!b) return;
    const cob = cobDe(b);
    const larg = Math.min(cob, 1) * 100;
    const prio = b.prio;
    el("painel").innerHTML = `
      <div>
        <div class="nome">${b.nome}</div>
        <div class="loc">${b.ra} · ${b.ap} ${NOME_AP[b.ap]}</div>
      </div>
      <div class="big">
        <span class="v">${pct(cob)}</span>
        <span class="k">de cobertura${st.gratis ? " gratuita" : ""}: matrículas em creche no bairro para cada 100 crianças de 0 a 3 anos que moram nele</span>
        <div class="meter" aria-hidden="true"><i style="width:${larg}%;background:${corCob(cob)}"></i><b style="left:calc(${META * 100}% - 1px)"></b></div>
        <div class="meter-scale" aria-hidden="true"><span>0%</span><span>meta ${pct(META)}</span><span>100%</span></div>
      </div>
      <dl class="rows">
        <dt>Crianças de 0 a 3 anos</dt><dd>${n(b.cri)}</dd>
        <dt>Matrículas em creche</dt><dd>${n(b.mat)}</dd>
        <dt class="sub">rede pública</dt><dd>${n(b.pub)}</dd>
        <dt class="sub">privadas conveniadas</dt><dd>${n(b.conv)}</dd>
        <dt class="sub">privadas</dt><dd>${n(b.priv)}</dd>
        <dt>Unidades com creche</dt><dd>${n(b.uni)}</dd>
        <dt class="top"><strong>Vagas que faltam${st.gratis ? " (gratuitas)" : ""}</strong></dt><dd class="top"><strong>${n(defDe(b))}</strong></dd>
        <dt>Renda mediana do responsável</dt><dd>${brl(b.renda)}</dd>
      </dl>
      <span class="chip ${prio ? "prio" : ""}"><i></i>${b.grupo}</span>`;
  }

  /* ---------- ranking ---------- */
  function ranking() {
    const top = [...D.bairros].sort((a, b) => defDe(b) - defDe(a)).slice(0, 15);
    const max = defDe(top[0]) || 1;
    el("rank").innerHTML = top
      .map(
        (b, i) => `<button type="button" data-id="${b.id}" aria-current="${b.id === st.sel}">
          <span class="pos">${i + 1}</span>
          <span class="n"><b>${b.nome}</b><span>${b.ra} · cobertura ${pct(cobDe(b))}</span></span>
          <span class="bar"><i style="width:${(defDe(b) / max) * 100}%"></i></span>
          <span class="val">${n(defDe(b))}</span>
        </button>`
      )
      .join("");
  }
  el("rank").addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-id]");
    if (btn) selecionar(btn.dataset.id, true);
  });

  /* ---------- dispersão renda x cobertura ---------- */
  const DW = 960, DH = 460, M = { t: 16, r: 24, b: 44, l: 52 };
  const dsvg = d3.select("#disp").attr("viewBox", `0 0 ${DW} ${DH}`);
  const tipDisp = el("tip-disp");
  const figDisp = document.querySelector(".fig");
  let pontos, delaunay, dadosDisp;

  function dispersao() {
    dsvg.selectAll("*").remove();
    dadosDisp = D.bairros.filter((b) => b.renda > 0 && b.cri > 0);
    const rendas = dadosDisp.map((b) => b.renda);
    const x = d3.scaleLog().domain([d3.min(rendas) * 0.9, d3.max(rendas) * 1.1]).range([M.l, DW - M.r]);
    const yMax = Math.min(1.6, Math.max(1, d3.max(dadosDisp, cobDe) * 1.05));
    const y = d3.scaleLinear().domain([0, yMax]).range([DH - M.b, M.t]);
    const r = d3.scaleSqrt().domain([0, d3.max(dadosDisp, (b) => b.cri)]).range([2.5, 18]);
    const yv = (b) => y(Math.min(cobDe(b), yMax));

    const ticksX = [1000, 1500, 2000, 3000, 5000, 7500, 10000, 15000, 20000].filter(
      (t) => t >= x.domain()[0] && t <= x.domain()[1]
    );
    const ticksY = d3.range(0, yMax + 0.001, 0.25);
    const g = dsvg.append("g").attr("class", "grid");
    g.selectAll("line.y").data(ticksY).join("line").attr("x1", M.l).attr("x2", DW - M.r).attr("y1", y).attr("y2", y);
    dsvg.append("g").selectAll("text").data(ticksY).join("text")
      .attr("x", M.l - 8).attr("y", (d) => y(d) + 4).attr("text-anchor", "end").text((d) => pct(d));
    dsvg.append("g").selectAll("text").data(ticksX).join("text")
      .attr("x", x).attr("y", DH - M.b + 18).attr("text-anchor", "middle")
      .text((d) => "R$ " + (d >= 1000 ? (d / 1000).toLocaleString("pt-BR") + " mil" : d));
    dsvg.append("text").attr("x", (M.l + DW - M.r) / 2).attr("y", DH - 6).attr("text-anchor", "middle")
      .text("Renda mediana mensal do responsável pelo domicílio (escala logarítmica)");

    dsvg.append("line").attr("class", "ref").attr("x1", M.l).attr("x2", DW - M.r).attr("y1", y(META)).attr("y2", y(META));
    dsvg.append("text").attr("class", "reflabel").attr("x", DW - M.r).attr("y", y(META) - 6).attr("text-anchor", "end")
      .text(`Meta do PNE: ${pct(META)}`);
    dsvg.append("line").attr("class", "ref").attr("x1", x(T.renda_ref)).attr("x2", x(T.renda_ref)).attr("y1", M.t).attr("y2", DH - M.b);
    dsvg.append("text").attr("class", "reflabel").attr("x", x(T.renda_ref) + 6).attr("y", M.t + 10)
      .text(`Mediana entre bairros: ${brl(T.renda_ref)}`);
    dsvg.append("text").attr("class", "qlabel").attr("x", M.l + 8).attr("y", DH - M.b - 10)
      .text("Abaixo da meta e com renda até a mediana");

    const ord = [...dadosDisp].sort((a, b) => b.cri - a.cri);
    pontos = dsvg.append("g").selectAll("circle").data(ord).join("circle")
      .attr("class", (b) => "pt " + (b.prio ? "prio" : "outro"))
      .attr("cx", (b) => x(b.renda)).attr("cy", yv).attr("r", (b) => r(b.cri));
    delaunay = d3.Delaunay.from(ord, (b) => x(b.renda), yv);
    dadosDisp = ord;
    marcarDisp();

    el("leg-disp").innerHTML =
      `<span><i style="background:var(--neg3)"></i>Abaixo da meta e renda até a mediana</span>` +
      `<span><i style="background:var(--muted);opacity:.55"></i>Demais bairros</span>` +
      (d3.max(D.bairros, cobDe) > yMax ? `<span class="note">Bairros acima de ${pct(yMax)} aparecem no topo do gráfico.</span>` : "");
  }
  function marcarDisp() {
    if (pontos) pontos.classed("on", (b) => b.id === st.sel);
    if (pontos) pontos.filter((b) => b.id === st.sel).raise();
  }
  function pontoMaisProximo(ev) {
    const [px, py] = d3.pointer(ev, dsvg.node());
    const sx = DW / dsvg.node().getBoundingClientRect().width;
    const i = delaunay.find(px, py);
    const b = dadosDisp[i];
    const c = pontos.filter((d) => d === b);
    const dx = +c.attr("cx") - px, dy = +c.attr("cy") - py;
    return Math.hypot(dx, dy) < Math.max(+c.attr("r") + 6, 14 * sx) ? b : null;
  }
  dsvg.on("mousemove", (ev) => {
    const b = pontoMaisProximo(ev);
    if (!b) return (tipDisp.hidden = true);
    const [x, y] = d3.pointer(ev, figDisp);
    tipDisp.innerHTML = `<b>${b.nome}</b><br><span class="r">${b.ra}</span><br>Cobertura ${pct(cobDe(b))} · renda ${brl(b.renda)}<br>${n(b.cri)} crianças de 0 a 3 anos`;
    tipDisp.hidden = false;
    tipDisp.style.left = Math.min(x + 14, figDisp.clientWidth - tipDisp.offsetWidth - 8) + "px";
    tipDisp.style.top = y + 14 + "px";
  });
  dsvg.on("mouseleave", () => (tipDisp.hidden = true));
  dsvg.on("click", (ev) => {
    const b = pontoMaisProximo(ev);
    if (b) selecionar(b.id, true);
  });

  /* ---------- Áreas de Planejamento ---------- */
  function aps() {
    el("aps").innerHTML = D.aps
      .map((a) => {
        const cob = st.gratis ? a.cobg : a.cob;
        return `<div class="ap">
          <div class="nm">${a.nome}<span>${a.ap}</span></div>
          <div class="v">${pct(cob)}</div>
          <div class="meter" aria-hidden="true"><i style="width:${Math.min(cob, 1) * 100}%;background:${corCob(cob)}"></i><b style="left:calc(${META * 100}% - 1px)"></b></div>
          <div class="k">${n(a.cri)} crianças de 0 a 3 anos · ${n(st.gratis ? a.grat : a.mat)} matrículas${st.gratis ? " gratuitas" : ""}</div>
        </div>`;
      })
      .join("");
  }

  /* ---------- como resolver ---------- */
  const CAP = D.capacidade;
  const TAMANHOS = [
    { v: CAP.p25, rot: "Pequena" },
    { v: CAP.mediana, rot: "Típica" },
    { v: CAP.p75, rot: "Grande" },
  ];
  const sim = { cap: CAP.mediana, qtd: 0 };
  const planos = new Map();

  // Ordem de abertura: cada creche vai para o bairro onde faltam mais vagas naquele momento,
  // primeiro entre os prioritários. Um bairro deixa de receber creches quando falta menos de meia creche.
  function plano(cap) {
    if (planos.has(cap)) return planos.get(cap);
    const resto = new Map(D.bairros.filter((b) => b.def > 0).map((b) => [b.id, b.def]));
    const ordem = [];
    for (;;) {
      let melhor = null;
      for (const [id, r] of resto) {
        if (r < cap / 2) continue;
        const b = byId.get(id);
        if (!melhor || (b.prio && !melhor.prio) || (b.prio === melhor.prio && r > resto.get(melhor.id))) melhor = b;
      }
      if (!melhor) break;
      ordem.push(melhor.id);
      resto.set(melhor.id, resto.get(melhor.id) - cap);
    }
    const p = { ordem, nPrio: ordem.filter((id) => byId.get(id).prio).length };
    planos.set(cap, p);
    return p;
  }

  function resultado(cap, qtd) {
    const novas = new Map();
    for (const id of plano(cap).ordem.slice(0, qtd)) novas.set(id, (novas.get(id) || 0) + 1);
    let cobertas = 0, chegam = 0, matPrio = 0, criPrio = 0, vagasPrio = 0;
    for (const b of D.bairros) {
      const v = (novas.get(b.id) || 0) * cap;
      cobertas += Math.min(v, b.def);
      if (b.def > 0 && v >= b.def) chegam++;
      if (b.prio) { matPrio += b.mat; criPrio += b.cri; vagasPrio += v; }
    }
    return { novas, cobertas, chegam, prioAntes: matPrio / criPrio, prioDepois: (matPrio + vagasPrio) / criPrio };
  }
  const cobDepois = (b, k) => (b.mat + k * sim.cap) / b.cri;

  function caminhos() {
    const cap = sim.cap;
    const p = plano(cap);
    const tudo = resultado(cap, p.ordem.length);
    const faltaDepois = (b) => b.def - (tudo.novas.get(b.id) || 0) * cap;
    const resto = D.bairros.filter((b) => b.def > 0 && faltaDepois(b) > 0);
    const sobra = resto.reduce((s, b) => s + faltaDepois(b), 0);
    // bairros de renda até a mediana que só batem a meta somando as vagas pagas
    const conv = D.bairros
      .filter((b) => b.def === 0 && b.defg > 0 && b.priv > 0 && b.renda <= T.renda_ref)
      .sort((a, b) => b.defg - a.defg);
    const vConv = conv.reduce((s, b) => s + Math.min(b.defg, b.priv), 0);

    el("txt-plano").innerHTML =
      `Faltam <strong>${n(T.def_bairros)} vagas</strong> nos ${T.n_abaixo} bairros abaixo da meta. É o equivalente a cerca de ` +
      `<strong>${n(Math.round(T.def_bairros / CAP.mediana))} creches</strong> do tamanho típico da rede pública. ` +
      `Os dois primeiros caminhos abaixo fecham esse déficit. O terceiro amplia o acesso gratuito onde as vagas já existem, mas são pagas.`;
    el("caminhos").innerHTML = [
      ["Caminho 1", "Abrir creches novas", `${n(p.ordem.length)} creches`,
        `de ${cap} vagas cada cobrem ${pct(tudo.cobertas / T.def_bairros)} das vagas que faltam, em ${tudo.novas.size} bairros. ` +
        `${n(p.nPrio)} delas ficam nos bairros prioritários.`],
      ["Caminho 2", "Ampliar o que já existe", `${n(sobra)} vagas`,
        `restantes, em ${resto.length} bairros onde falta menos de meia creche. Turmas a mais em unidades que já funcionam, ` +
        `ou convênios com creches do próprio bairro, dão conta.`],
      ["Caminho 3", "Conveniar vagas particulares", `${n(vConv)} vagas`,
        `gratuitas a mais em ${conv.length} bairros com renda mediana de até ${brl(T.renda_ref)} que já batem a meta somando as creches ` +
        `particulares${conv.length ? `, como ${conv[0].nome}` : ""}. O convênio torna gratuitas vagas que já existem.`],
    ]
      .map(([num, tit, v, k]) => `<div class="caminho"><span class="num">${num}</span><h3>${tit}</h3><span class="v">${v}</span><span class="k">${k}</span></div>`)
      .join("");
  }

  const qtdIn = el("qtd");
  const svgPlano = d3.select("#mapa-plano").attr("viewBox", `0 0 ${W} ${H}`);
  const tipPlano = el("tip-plano");
  const boxPlano = el("mapa-plano").parentNode;
  const CLASSES_PLANO = [
    { cor: "line", rot: "já na meta" },
    { cor: "neg1", rot: "abaixo da meta, sem creche nova" },
    { cor: "pos1", rot: "1 ou 2 creches" },
    { cor: "pos2", rot: "3 a 9 creches" },
    { cor: "pos3", rot: "10 ou mais" },
  ];
  const classePlano = (b, k) => (k >= 10 ? 4 : k >= 3 ? 3 : k >= 1 ? 2 : b.def > 0 ? 1 : 0);
  let resAtual = null;

  const pathsPlano = svgPlano
    .append("g")
    .selectAll("path")
    .data(D.geo.features)
    .join("path")
    .attr("d", path)
    .on("mousemove", (ev, f) => {
      const b = byId.get(f.properties.id);
      const k = resAtual.novas.get(b.id) || 0;
      const linha = k
        ? `${k} creche${k > 1 ? "s" : ""} nova${k > 1 ? "s" : ""} · cobertura ${pct(b.cob)} → ${pct(cobDepois(b, k))}`
        : b.def > 0
          ? `Sem creche nova · faltam ${n(b.def)} vagas · cobertura ${pct(b.cob)}`
          : `Já na meta · cobertura ${pct(b.cob)}`;
      tipPlano.innerHTML = `<b>${b.nome}</b><br>${linha}`;
      tipPlano.hidden = false;
      const [x, y] = d3.pointer(ev, boxPlano);
      tipPlano.style.left = Math.min(x + 14, boxPlano.clientWidth - tipPlano.offsetWidth - 8) + "px";
      tipPlano.style.top = y + 14 + "px";
    })
    .on("mouseleave", () => (tipPlano.hidden = true));
  el("leg-plano").innerHTML =
    `<span class="t">Creches novas por bairro no plano simulado</span><div class="sw">` +
    CLASSES_PLANO.map((c) => `<span><i style="background:var(--${c.cor})"></i>${c.rot}</span>`).join("") +
    `</div>`;

  function simular() {
    const cap = sim.cap;
    const p = plano(cap);
    const r = (resAtual = resultado(cap, sim.qtd));
    qtdIn.max = p.ordem.length;
    qtdIn.value = sim.qtd;
    const rotQtd = `${n(sim.qtd)} creche${sim.qtd === 1 ? "" : "s"}`;
    el("qtd-v").textContent = rotQtd;
    qtdIn.setAttribute("aria-valuetext", rotQtd);
    document.querySelectorAll("#cap button").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.v === cap));
    el("pre-prio").textContent = `Bairros prioritários (${n(p.nPrio)})`;
    el("pre-tudo").textContent = `Todo o déficit (${n(p.ordem.length)})`;

    const naMeta = T.n_bairros - T.n_abaixo;
    el("sim-stats").innerHTML = [
      [n(sim.qtd * cap), `vagas novas em ${rotQtd} de ${cap} vagas`],
      [pct(r.cobertas / T.def_bairros), `das ${n(T.def_bairros)} vagas que faltam nos bairros abaixo da meta`],
      [`${naMeta} → ${naMeta + r.chegam}`, `bairros na meta, de ${T.n_bairros}`],
      [`${pct(r.prioAntes)} → ${pct(r.prioDepois)}`, `cobertura nos ${T.n_prio} bairros prioritários`],
    ]
      .map(([v, k]) => `<div class="tile"><span class="v">${v}</span><span class="k">${k}</span></div>`)
      .join("");

    pathsPlano.style("fill", (f) => {
      const b = byId.get(f.properties.id);
      return `var(--${CLASSES_PLANO[classePlano(b, r.novas.get(b.id) || 0)].cor})`;
    });

    const linhas = [...r.novas]
      .map(([id, k]) => ({ b: byId.get(id), k }))
      .sort((a, b) => b.k - a.k || a.b.nome.localeCompare(b.b.nome, "pt-BR"));
    el("lista-plano").innerHTML =
      `<div><div class="nome">Onde abrir</div><div class="loc">${linhas.length} bairro${linhas.length === 1 ? "" : "s"} recebe${linhas.length === 1 ? "" : "m"} creches novas</div></div>` +
      (linhas.length
        ? `<div><div class="cab"><span>Bairro</span><span>Creches</span></div><ol>` +
          linhas
            .map(({ b, k }) => `<li><span><b><i class="pd ${b.prio ? "" : "off"}"></i>${b.nome}</b><span>cobertura ${pct(b.cob)} → ${pct(cobDepois(b, k))}</span></span><span class="k">${k}</span></li>`)
            .join("") +
          `</ol></div><div class="rodape-l"><i class="pd"></i>bairro prioritário</div>`
        : `<p class="loc">Arraste o controle para abrir creches.</p>`);
  }

  el("cap").innerHTML = TAMANHOS.map((t) => `<button type="button" data-v="${t.v}" aria-pressed="false">${t.rot} · ${t.v}</button>`).join("");
  el("cap").addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-v]");
    if (!btn) return;
    sim.cap = +btn.dataset.v;
    sim.qtd = plano(sim.cap).nPrio;
    caminhos();
    simular();
  });
  qtdIn.addEventListener("input", () => { sim.qtd = +qtdIn.value; simular(); });
  el("pre-prio").addEventListener("click", () => { sim.qtd = plano(sim.cap).nPrio; simular(); });
  el("pre-tudo").addEventListener("click", () => { sim.qtd = plano(sim.cap).ordem.length; simular(); });
  el("pre-zero").addEventListener("click", () => { sim.qtd = 0; simular(); });

  /* ---------- tabela ---------- */
  const COLS = [
    { chave: "nome", rot: "Bairro", val: (b) => b.nome, txt: (b) => `<span class="dot" style="background:${corDe(b)}"></span>${b.nome}` },
    { chave: "ra", rot: "Região Administrativa", val: (b) => b.ra },
    { chave: "ap", rot: "AP", val: (b) => b.ap },
    { chave: "cri", rot: "Crianças 0–3", val: (b) => b.cri, txt: (b) => n(b.cri) },
    { chave: "mat", rot: "Matrículas", val: matDe, txt: (b) => n(matDe(b)) },
    { chave: "cob", rot: "Cobertura", val: cobDe, txt: (b) => pct(cobDe(b)) },
    { chave: "def", rot: "Vagas que faltam", val: defDe, txt: (b) => n(defDe(b)) },
    { chave: "renda", rot: "Renda mediana", val: (b) => b.renda, txt: (b) => brl(b.renda) },
  ];
  const thead = document.querySelector("#tabela thead tr");
  const tbody = document.querySelector("#tabela tbody");
  thead.innerHTML = COLS.map((c) => `<th scope="col" data-k="${c.chave}"><button type="button">${c.rot}</button></th>`).join("");
  thead.addEventListener("click", (ev) => {
    const th = ev.target.closest("th");
    if (!th) return;
    const k = th.dataset.k;
    const texto = typeof COLS.find((c) => c.chave === k).val(D.bairros[0]) === "string";
    if (st.ordem.chave === k) st.ordem.dir = st.ordem.dir === "asc" ? "desc" : "asc";
    else st.ordem = { chave: k, dir: texto ? "asc" : "desc" };
    tabela();
  });
  tbody.addEventListener("click", (ev) => {
    const tr = ev.target.closest("tr[data-id]");
    if (tr) selecionar(tr.dataset.id, true);
  });

  function tabela() {
    const col = COLS.find((c) => c.chave === st.ordem.chave);
    const f = semAcento(st.filtro.trim());
    const linhas = D.bairros
      .filter((b) => !f || semAcento(b.nome).includes(f) || semAcento(b.ra).includes(f))
      .sort((a, b) => {
        const va = col.val(a), vb = col.val(b);
        const c = typeof va === "string" ? va.localeCompare(vb, "pt-BR") : va - vb;
        return st.ordem.dir === "asc" ? c : -c;
      });
    thead.querySelectorAll("th").forEach((th) => {
      if (th.dataset.k === st.ordem.chave) th.setAttribute("aria-sort", st.ordem.dir === "asc" ? "ascending" : "descending");
      else th.removeAttribute("aria-sort");
    });
    tbody.innerHTML = linhas
      .map((b) => `<tr data-id="${b.id}" aria-selected="${b.id === st.sel}">${COLS.map((c) => `<td>${c.txt ? c.txt(b) : c.val(b)}</td>`).join("")}</tr>`)
      .join("");
  }

  /* ---------- metodologia e rodapé ---------- */
  function metodo() {
    el("metodo").innerHTML = `
      <div>
        <h3>Fontes</h3>
        <ul>
          <li><strong>Crianças de 0 a 3 anos:</strong> Censo Demográfico 2022 (IBGE), agregados por bairro, faixa de 0 a 4 anos. Os agregados por bairro não trazem idade simples; aplicamos a proporção de 0 a 3 anos dentro de 0 a 4 do município inteiro (${pct(D.fator_0a3, 1)}, tabela SIDRA 9514).</li>
          <li><strong>Matrículas em creche:</strong> microdados do Censo Escolar ${D.ano_censo_escolar} (INEP), matrículas na etapa creche de ${n(T.escolas)} escolas do município.</li>
          <li><strong>Renda:</strong> rendimento nominal mediano mensal das pessoas responsáveis pelo domicílio, Censo 2022 (IBGE), por bairro.</li>
          <li><strong>Bairros, RAs e APs:</strong> malha de bairros do Censo 2022 (IBGE) e limites administrativos da Prefeitura do Rio (IPP).</li>
        </ul>
      </div>
      <div>
        <h3>Cálculos</h3>
        <div class="formula">cobertura = matrículas em creche no bairro ÷ crianças de 0 a 3 anos do bairro<br>vagas que faltam = máx(0, ${pct(META)} × crianças − matrículas)</div>
        <p>A meta de ${pct(META)} é a Meta 1 do Plano Nacional de Educação (Lei 13.005/2014). "Vagas gratuitas" somam a rede pública e as creches privadas conveniadas com o poder público.</p>
        <p>Um bairro é marcado como prioritário quando está abaixo da meta e sua renda mediana fica igual ou abaixo da mediana entre os ${T.n_bairros} bairros.</p>
        <p>No simulador, uma creche típica tem ${CAP.mediana} vagas: a mediana de matrículas de creche nas ${CAP.n} unidades da rede pública. As opções pequena (${CAP.p25}) e grande (${CAP.p75}) são o primeiro e o terceiro quartis.</p>
      </div>
      <div>
        <h3>Como cada creche foi localizada</h3>
        <p>Os microdados de ${D.ano_censo_escolar} não trazem o endereço das escolas. As creches da rede municipal foram localizadas pelas coordenadas da Secretaria Municipal de Educação, cruzando o código de designação que aparece no nome da escola. As demais, pelo bairro do endereço informado ao INEP em 2024 ou 2023, com uma tabela de grafias alternativas e, nos casos ambíguos, consulta ao CEP.</p>
        <p>Na rede municipal, onde existem as duas fontes, o bairro do endereço coincide com o da coordenada em ${pct(T.validacao)} das ${T.validacao_n} escolas. Quase todas as diferenças são entre bairros vizinhos.</p>
        <p>${n(T.mat_nao_loc)} matrículas (${pct(T.mat_nao_loc / T.mat_inep, 1)}), de ${T.esc_nao_loc} escolas abertas em ${D.ano_censo_escolar} e sem endereço público, entram no total do município, mas em nenhum bairro.</p>
      </div>
      <div>
        <h3>Limites desta análise</h3>
        <ul>
          <li>As matrículas são contadas no bairro da creche, e as crianças no bairro onde moram. Famílias que usam creche perto do trabalho inflam a cobertura de bairros centrais e reduzem a dos bairros de origem. A visão por Área de Planejamento atenua esse efeito.</li>
          <li>As crianças são de 2022 e as matrículas de ${D.ano_censo_escolar}. Com a queda dos nascimentos, o número de crianças hoje tende a ser menor, e a cobertura real, um pouco maior.</li>
          <li>Endereços de escolas em favelas costumam citar o bairro vizinho (Bonsucesso em vez de Maré, por exemplo). Para creches privadas e conveniadas, isso pode subestimar a oferta em favelas que são bairros oficiais.</li>
          <li>Cobertura mede vagas ocupadas, não a procura. Não inclui a fila de espera da rede municipal.</li>
        </ul>
      </div>`;
    el("rodape").innerHTML = `<span>Onde faltam creches no Rio · análise independente com dados públicos do IBGE, do INEP e da Prefeitura do Rio.</span>`;
  }

  /* ---------- seleção e controles ---------- */
  function selecionar(id, rolar) {
    if (!byId.has(id)) return;
    st.sel = id;
    pintarMapa();
    painel();
    marcarDisp();
    document.querySelectorAll("#rank button").forEach((b) => b.setAttribute("aria-current", b.dataset.id === id));
    tbody.querySelectorAll("tr").forEach((tr) => tr.setAttribute("aria-selected", tr.dataset.id === id));
    if (rolar) document.querySelector(".mapgrid").scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function tudo() {
    pintarMapa();
    painel();
    ranking();
    dispersao();
    aps();
    tabela();
  }

  el("m-cob").addEventListener("click", () => { st.metrica = "cob"; el("m-cob").setAttribute("aria-pressed", "true"); el("m-def").setAttribute("aria-pressed", "false"); pintarMapa(); tabela(); });
  el("m-def").addEventListener("click", () => { st.metrica = "def"; el("m-def").setAttribute("aria-pressed", "true"); el("m-cob").setAttribute("aria-pressed", "false"); pintarMapa(); tabela(); });
  el("so-gratis").addEventListener("change", (ev) => { st.gratis = ev.target.checked; tudo(); });

  el("lista-bairros").innerHTML = [...D.bairros]
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
    .map((b) => `<option value="${b.nome}"></option>`)
    .join("");
  el("busca").addEventListener("input", (ev) => {
    st.filtro = ev.target.value;
    const alvo = D.bairros.find((b) => semAcento(b.nome) === semAcento(st.filtro.trim()));
    if (alvo) selecionar(alvo.id);
    tabela();
  });

  /* ---------- início ---------- */
  textos();
  metodo();
  st.sel = [...D.bairros].sort((a, b) => b.def - a.def)[0].id;
  tudo();
  sim.qtd = plano(sim.cap).nPrio;
  caminhos();
  simular();
})();
