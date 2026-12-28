const META = {
  "BAHIA MALUCA": { uf: "BA", horario: "10h · 12h · 19h" },
  BAHIA: { uf: "BA", horario: "12h · 19h" },
  LOTECE: { uf: "CE", horario: "19h" },
  "LOOK/GOIAS": { uf: "GO", horario: "07h · 11h · 18h" },
  LOTEP: { uf: "PB", horario: "12h45 · 15h45 · 18h" },
  "PT RIO": { uf: "RJ", horario: "09h20 · 16h · 18h20" },
  "PT SP": { uf: "SP", horario: "08h · 10h · 12h · 13h · 17h" },
};

const GRUPOS = ["Avestruz","Águia","Burro","Borboleta","Cachorro","Cabra","Carneiro","Camelo","Cobra","Coelho","Cavalo","Elefante","Galo","Gato","Jacaré","Leão","Macaco","Porco","Pavão","Peru","Touro","Tigre","Urso","Veado","Vaca"];

const BANCAS = [
  { id: "brasileira", sigla: "BB", nome: "Banca Brasileira", resumo: "Depósito via Pix e acesso pelo celular.", href: "https://app.bancabrasileira.com.br/pr/J2AWPe67", notas: ["Pix", "Celular"] },
  { id: "tiger", sigla: "TC", nome: "Tiger Club", resumo: "Jogos online e pagamento rápido.", href: "https://app.tigersclub.vip/pr/cmDAwXiS", notas: ["Pix", "Suporte da banca"] },
  { id: "aguia", sigla: "AO", nome: "Águia Oficial", resumo: "Banca digital com interface de celular.", href: "https://app.aguiaoficial.com/pr/stBCno8r", notas: ["Pix", "Acesso direto"] },
  { id: "feiticeira", sigla: "FE", nome: "Feiticeira", resumo: "Navegação direta e pagamento instantâneo.", href: "https://app.feiticeira.club/pr/PRBJ9rmd", notas: ["Pix", "Sem instalação"] },
  { id: "acertos", sigla: "AC", nome: "Acertos Club", resumo: "Jogos e palpites, com cotação do próprio clube.", href: "https://app.acertos.online/pr/qcGoRMK0", notas: ["Pix", "Cotações do parceiro"] },
];

const nomes = Object.keys(typeof palpites === "object" && palpites ? palpites : {});
let loteria = localStorage.getItem("sb.loteria");
if (!nomes.includes(loteria)) loteria = nomes.includes("PT RIO") ? "PT RIO" : nomes[0];
let filtro = "todos";
let modo = "milhar";
let gradePronta = null;
let bancaAberta = null;

function temAcesso() {
  return localStorage.getItem("privilegeAccess") === "true";
}

function grupoDaDezena(dezena) {
  const n = dezena === 0 ? 25 : Math.ceil(dezena / 4);
  return { n, nome: GRUPOS[n - 1] };
}

function faixa(n) {
  if (n === 25) return "97–00";
  const start = (n - 1) * 4 + 1;
  const p = (x) => String(x).padStart(2, "0");
  return p(start) + "–" + p(start + 3);
}

function parseHits(frases) {
  return (frases || []).map((frase, index) => {
    const partes = frase.split("\n");
    const corpo = partes[1] || frase;
    const match = corpo.match(/Deu (Milhar|Centena|Dezena), Palpite (\d+) no (\d+º Prêmio)/);
    return {
      id: index,
      kind: match ? match[1] : "Dezena",
      number: match ? match[2] : "—",
      prize: match ? match[3] : "",
      context: (partes[0] || frase).replace(/\s+/g, " ").trim(),
    };
  });
}

function montar(nome) {
  const base = palpites[nome];
  const milhares = [...new Set(base.palpites)];
  const centenas = [...new Set(milhares.map((n) => n.slice(1)))];
  const dezenas = [...new Set(milhares.map((n) => n.slice(2)))];
  const counts = new Map();
  base.palpites.forEach((milhar) => {
    const dezena = Number.parseInt(milhar.slice(-2), 10);
    if (Number.isNaN(dezena)) return;
    const g = grupoDaDezena(dezena);
    counts.set(g.n, (counts.get(g.n) || 0) + 1);
  });
  const grupos = [...counts.entries()]
    .filter(([, c]) => c >= 2)
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .map(([n, count]) => ({ n, nome: GRUPOS[n - 1], count, faixa: faixa(n) }));
  return { milhares, centenas, dezenas, grupos, hits: parseHits(base.frases) };
}

function mostrarVista(id) {
  ["palpites", "bancas", "metodo", "sobre"].forEach((nome) => {
    const el = document.getElementById("vista-" + nome);
    if (el) el.hidden = nome !== id;
  });
  document.querySelectorAll("[data-vista]").forEach((btn) => {
    btn.classList.toggle("ativo", btn.getAttribute("data-vista") === id);
  });
  if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
}

function desenharLoterias() {
  const box = document.getElementById("loterias");
  box.innerHTML = "";
  nomes.forEach((nome) => {
    const info = META[nome] || { uf: "", horario: "" };
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "loteria" + (nome === loteria ? " ativa" : "");
    btn.innerHTML = '<span class="uf">' + info.uf + '</span><span class="nome"></span><span class="hora"></span>';
    btn.querySelector(".nome").textContent = nome;
    btn.querySelector(".hora").textContent = info.horario;
    btn.addEventListener("click", () => {
      loteria = nome;
      localStorage.setItem("sb.loteria", nome);
      gradePronta = null;
      filtro = "todos";
      modo = "milhar";
      render();
    });
    box.appendChild(btn);
  });
}

function copiar(texto, btn) {
  navigator.clipboard.writeText(texto).then(() => {
    if (!btn) return;
    btn.classList.add("copiado");
    setTimeout(() => btn.classList.remove("copiado"), 1200);
  }).catch(() => {});
}

function desenharGrade() {
  const box = document.getElementById("grade");
  const botao = document.getElementById("montar");
  botao.textContent = temAcesso() ? "Montar palpite" : "Desbloquear · R$ 18,00";
  if (!gradePronta) {
    box.innerHTML = '<p class="vazio"></p>';
    box.querySelector("p").textContent = temAcesso()
      ? "Toque em montar palpite para abrir milhar, centena, dezena e grupo."
      : "A grade de números abre depois do PIX de R$ 18,00. O histórico abaixo continua visível.";
    return;
  }
  const mapa = { milhar: gradePronta.milhares, centena: gradePronta.centenas, dezena: gradePronta.dezenas };
  const modos = [
    ["milhar", "Milhar", gradePronta.milhares.length],
    ["centena", "Centena", gradePronta.centenas.length],
    ["dezena", "Dezena", gradePronta.dezenas.length],
    ["grupo", "Grupo", gradePronta.grupos.length],
  ];
  box.innerHTML = '<div class="barra-modos"><div class="modos" id="modos"></div></div>';
  const modosEl = box.querySelector("#modos");
  modos.forEach(([id, label, qtd]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (modo === id ? " ativo" : "");
    b.textContent = label + " " + qtd;
    b.addEventListener("click", () => { modo = id; desenharGrade(); });
    modosEl.appendChild(b);
  });
  if (modo !== "grupo") {
    const copiarLista = document.createElement("button");
    copiarLista.type = "button";
    copiarLista.className = "btn secundario";
    copiarLista.textContent = "Copiar lista";
    copiarLista.addEventListener("click", () => copiar(mapa[modo].join("\n"), copiarLista));
    box.querySelector(".barra-modos").appendChild(copiarLista);
    const ul = document.createElement("ul");
    ul.className = "numeros";
    mapa[modo].forEach((numero) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = numero;
      b.addEventListener("click", () => copiar(numero, b));
      li.appendChild(b);
      ul.appendChild(li);
    });
    box.appendChild(ul);
  } else {
    const ul = document.createElement("ul");
    ul.className = "grupos";
    gradePronta.grupos.forEach((g) => {
      const li = document.createElement("li");
      li.innerHTML = '<div><strong><span class="n">' + String(g.n).padStart(2, "0") + '</span>' + g.nome + '</strong><br><small>Dezenas ' + g.faixa + '</small></div><div><strong>' + g.count + '</strong><br><small>na base</small></div>';
      ul.appendChild(li);
    });
    box.appendChild(ul);
  }
}

function desenharAcertos() {
  const hits = parseHits(palpites[loteria].frases);
  const contagem = {
    todos: hits.length,
    Milhar: hits.filter((h) => h.kind === "Milhar").length,
    Centena: hits.filter((h) => h.kind === "Centena").length,
    Dezena: hits.filter((h) => h.kind === "Dezena").length,
  };
  document.getElementById("acertos-meta").textContent = "Registros antigos de " + loteria + ". Não é resultado ao vivo.";
  const filtros = document.getElementById("filtros");
  filtros.innerHTML = "";
  ["todos", "Milhar", "Centena", "Dezena"].forEach((id) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (filtro === id ? " ativo" : "");
    b.textContent = (id === "todos" ? "Todos" : id) + " " + contagem[id];
    b.addEventListener("click", () => { filtro = id; desenharAcertos(); });
    filtros.appendChild(b);
  });
  const lista = document.getElementById("acertos");
  lista.innerHTML = "";
  const visiveis = filtro === "todos" ? hits : hits.filter((h) => h.kind === filtro);
  if (!visiveis.length) {
    const li = document.createElement("li");
    li.textContent = "Nenhum registro dessa modalidade nesta extração.";
    lista.appendChild(li);
    return;
  }
  visiveis.forEach((hit) => {
    const li = document.createElement("li");
    const tipo = document.createElement("div");
    tipo.className = "hit-tipo";
    tipo.innerHTML = "<span></span><b></b>";
    tipo.querySelector("span").textContent = hit.kind;
    tipo.querySelector("b").textContent = hit.number;
    const corpo = document.createElement("div");
    corpo.className = "hit-corpo";
    corpo.innerHTML = "<p></p><small></small>";
    corpo.querySelector("p").textContent = hit.prize || "Prêmio não informado";
    corpo.querySelector("small").textContent = hit.context;
    li.append(tipo, corpo);
    lista.appendChild(li);
  });
}

function desenharBancas() {
  const lista = document.getElementById("lista-bancas");
  lista.innerHTML = "";
  BANCAS.forEach((banca) => {
    const card = document.createElement("article");
    card.className = "painel banca";
    card.innerHTML = '<div class="banca-txt"><span class="banca-id"></span><div><h2></h2><p class="meta"></p><ul class="selos"></ul></div></div><div class="acoes"></div>';
    card.querySelector(".banca-id").textContent = banca.sigla;
    card.querySelector("h2").textContent = banca.nome;
    card.querySelector(".meta").textContent = banca.resumo;
    banca.notas.forEach((nota) => {
      const li = document.createElement("li");
      li.textContent = nota;
      card.querySelector(".selos").appendChild(li);
    });
    const abrir = document.createElement("button");
    abrir.type = "button";
    abrir.className = "btn";
    abrir.textContent = bancaAberta === banca.id ? "Fechar mesa" : "Abrir na mesa";
    abrir.addEventListener("click", () => {
      bancaAberta = bancaAberta === banca.id ? null : banca.id;
      desenharBancas();
    });
    const fora = document.createElement("a");
    fora.className = "btn secundario";
    fora.href = banca.href;
    fora.target = "_blank";
    fora.rel = "noreferrer";
    fora.textContent = "Nova aba";
    card.querySelector(".acoes").append(abrir, fora);
    lista.appendChild(card);
  });
  const mesa = document.getElementById("mesa-banca");
  mesa.innerHTML = "";
  const aberta = BANCAS.find((b) => b.id === bancaAberta);
  if (!aberta) return;
  const frame = document.createElement("section");
  frame.className = "moldura";
  frame.innerHTML = '<header><div><p class="eyebrow">Parceiro externo</p><h2></h2></div><button type="button" class="btn secundario">Fechar</button></header>';
  frame.querySelector("h2").textContent = aberta.nome;
  frame.querySelector("button").addEventListener("click", () => { bancaAberta = null; desenharBancas(); });
  const iframe = document.createElement("iframe");
  iframe.title = aberta.nome;
  iframe.src = aberta.href;
  iframe.allow = "clipboard-read; clipboard-write";
  frame.appendChild(iframe);
  mesa.appendChild(frame);
}

function render() {
  const base = palpites[loteria];
  const info = META[loteria] || { horario: "" };
  document.getElementById("loteria-nome").textContent = loteria;
  document.getElementById("loteria-meta").textContent =
    (base ? base.palpites.length + " milhares na base" : "Base indisponível") +
    (info.horario ? " · " + info.horario : "") +
    (temAcesso() ? " · acesso liberado" : " · grade por R$ 18,00");
  desenharLoterias();
  desenharGrade();
  desenharAcertos();
  desenharBancas();
}

document.querySelectorAll("[data-vista]").forEach((btn) => {
  btn.addEventListener("click", () => mostrarVista(btn.getAttribute("data-vista")));
});

document.getElementById("montar").addEventListener("click", () => {
  if (!temAcesso()) {
    if (typeof createModal === "function") createModal();
    return;
  }
  const botao = document.getElementById("montar");
  botao.disabled = true;
  botao.textContent = "Separando a grade…";
  setTimeout(() => {
    gradePronta = montar(loteria);
    modo = "milhar";
    botao.disabled = false;
    render();
  }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500);
});

document.getElementById("compartilhar").addEventListener("click", async () => {
  const dados = { title: "SuperBancas", text: "Palpite da extração " + loteria + " na mesa SuperBancas.", url: location.href };
  if (navigator.share) {
    try { await navigator.share(dados); } catch (e) {}
    return;
  }
  copiar(location.href);
});

const params = new URLSearchParams(location.search);
if (params.get("access") === "privileged") {
  localStorage.setItem("privilegeAccess", "true");
  params.delete("access");
  const resto = params.toString();
  history.replaceState(null, "", location.pathname + (resto ? "?" + resto : "") + location.hash);
}

const vistaInicial = (location.hash || "#palpites").slice(1);
mostrarVista(["bancas", "metodo", "sobre"].includes(vistaInicial) ? vistaInicial : "palpites");
render();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("service-worker.js").catch(() => {});
}
