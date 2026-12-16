const ESTAGIO_META = {
  vigor: { label: "Em vigor / Sancionada", short: "Em vigor", cls: "badge-vigor", colorVar: "--vigor-ink" },
  sancao: { label: "Aguarda sanção", short: "Aguarda sanção", cls: "badge-sancao", colorVar: "--sancao-ink" },
  ideia: { label: "Ideia / Proposta", short: "Ideias / Propostas", cls: "badge-ideia", colorVar: "--ideia-ink" },
  encerrada: { label: "Caducada / Revertida", short: "Caducadas / Revertidas", cls: "badge-encerrada", colorVar: "--encerrada-ink" },
};

const THEME_STORAGE_KEY = "roubot-theme";
let allMedidas = [];

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/* Revenue Parsing & Formatting (in R$ bilhões) */
function parseArrecadacao(str) {
  if (!str) return null;
  const s = String(str);
  if (/inclu[ií]do|não divulgado|sem estimativa|neutra/i.test(s)) return null;

  const primary = s.split("/")[0];
  const unitToBi = (numStr, unit) => {
    const n = parseFloat(numStr.replace(/\./g, "").replace(",", "."));
    if (Number.isNaN(n)) return null;
    const u = unit.toLowerCase();
    if (u === "tri") return n * 1000;
    if (u === "mi") return n / 1000;
    return n;
  };

  if (primary.includes("+")) {
    const addParts = primary.split("+");
    let min = 0;
    let max = 0;
    let found = false;
    for (const part of addParts) {
      const vals = [...part.matchAll(/R\$\s*([\d.,]+)\s*(Tri|Bi|Mi)/gi)]
        .map((m) => unitToBi(m[1], m[2]))
        .filter((v) => v !== null);
      if (vals.length) {
        found = true;
        min += Math.min(...vals);
        max += Math.max(...vals);
      }
    }
    return found ? { min, max } : null;
  }

  const vals = [...primary.matchAll(/R\$\s*([\d.,]+)\s*(Tri|Bi|Mi)/gi)]
    .map((m) => unitToBi(m[1], m[2]))
    .filter((v) => v !== null);
  if (!vals.length) return null;
  return { min: Math.min(...vals), max: Math.max(...vals) };
}

function formatBi(val) {
  if (val === 0) return "R$ 0";
  if (val < 1) {
    const mi = Math.round(val * 1000);
    return `R$ ${mi.toLocaleString("pt-BR")} Mi`;
  }
  const formatted = val.toLocaleString("pt-BR", {
    minimumFractionDigits: val % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  });
  return `R$ ${formatted} Bi`;
}

/* Theme (Light / Dark) */
function applyTheme(theme, persist) {
  const isDark = theme === "dark";
  document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");

  const meta = document.getElementById("theme-color-meta");
  if (meta) meta.setAttribute("content", isDark ? "#111210" : "#f6f4ef");

  const btn = document.getElementById("theme-toggle");
  const label = document.getElementById("theme-label");
  if (btn) {
    btn.setAttribute("aria-pressed", String(isDark));
    btn.setAttribute("aria-label", isDark ? "Ativar modo claro" : "Ativar modo escuro");
  }
  if (label) {
    label.textContent = isDark ? "Claro" : "Escuro";
  }

  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
    } catch (_) {}
  }
}

function initTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "light";
  applyTheme(current, false);

  const toggleBtn = document.getElementById("theme-toggle");
  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      const next =
        document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next, true);
    });
  }

  if (window.matchMedia) {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", (e) => {
      try {
        if (!localStorage.getItem(THEME_STORAGE_KEY)) {
          applyTheme(e.matches ? "dark" : "light", false);
        }
      } catch (_) {}
    });
  }
}

/* Fluid Mobile & Section Navigation */
function initNavigation() {
  const navLinks = Array.from(document.querySelectorAll(".nav-pill[data-section]"));
  const sections = navLinks
    .map((link) => document.getElementById(link.dataset.section))
    .filter(Boolean);

  function setActiveNav(id) {
    for (const link of navLinks) {
      const isActive = link.dataset.section === id;
      link.classList.toggle("active", isActive);
      if (isActive) {
        link.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      }
    }
  }

  if ("IntersectionObserver" in window && sections.length) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length) {
          setActiveNav(visible[0].target.id);
        }
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: 0.01 }
    );

    sections.forEach((sec) => observer.observe(sec));
  }

  navLinks.forEach((link) => {
    link.addEventListener("click", () => setActiveNav(link.dataset.section));
  });

  const backToTop = document.getElementById("back-to-top");
  if (backToTop) {
    const updateVisibility = () => {
      backToTop.classList.toggle("visible", window.scrollY > 420);
    };
    window.addEventListener("scroll", updateVisibility, { passive: true });
    updateVisibility();
    backToTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }
}

function populateYearFilter(medidas) {
  const select = document.getElementById("filter-ano");
  if (!select) return;
  const years = Array.from(new Set(medidas.map((m) => Number(m.ano)).filter(Boolean))).sort(
    (a, b) => b - a
  );
  select.innerHTML =
    `<option value="todos">Todos os anos</option>` +
    years.map((y) => `<option value="${y}">${y}</option>`).join("");
}

function jumpToTableWithFilter({ ano, estagio }) {
  const anoEl = document.getElementById("filter-ano");
  const estagioEl = document.getElementById("filter-estagio");
  const searchEl = document.getElementById("search-input");
  if (searchEl) searchEl.value = "";
  if (anoEl) anoEl.value = ano ?? "todos";
  if (estagioEl) estagioEl.value = estagio ?? "todos";
  applyFilters();
  const tabela = document.getElementById("tabela");
  if (tabela) tabela.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderHighlights(destaques) {
  const container = document.getElementById("highlights-grid");
  container.innerHTML = destaques
    .map((item) => {
      const flagClass = item.tag === "novo" ? "tag-novo" : "tag-atualizado";
      const flagLabel = item.tag === "novo" ? "Novo" : "Atualizado";
      return `
        <article class="highlight-card">
          <div>
            <div class="highlight-meta">
              <span class="tag-flag ${flagClass}">${flagLabel}</span>
              <span>${escapeHtml(item.data)}</span>
            </div>
            <h3>${escapeHtml(item.titulo)}</h3>
            <p>${escapeHtml(item.descricao)}</p>
          </div>
          <a class="source-link" href="${escapeHtml(item.fonte_url)}" target="_blank" rel="noopener noreferrer">
            Ler na fonte (${escapeHtml(item.fonte_nome)}) &rarr;
          </a>
        </article>
      `;
    })
    .join("");
}

function renderScores(data) {
  const counts = { vigor: 0, sancao: 0, ideia: 0, encerrada: 0 };
  const sumsMin = { vigor: 0, sancao: 0, ideia: 0, encerrada: 0 };
  const sumsMax = { vigor: 0, sancao: 0, ideia: 0, encerrada: 0 };
  let withEstimateActive = 0;

  for (const m of data.medidas) {
    if (counts[m.estagio] !== undefined) counts[m.estagio]++;
    const parsed = parseArrecadacao(m.arrecadacao);
    if (parsed && sumsMin[m.estagio] !== undefined) {
      sumsMin[m.estagio] += parsed.min;
      sumsMax[m.estagio] += parsed.max;
      if (m.estagio !== "encerrada") withEstimateActive++;
    }
  }

  const totalMin = sumsMin.vigor + sumsMin.sancao + sumsMin.ideia;
  const totalMax = sumsMax.vigor + sumsMax.sancao + sumsMax.ideia;

  document.getElementById("total-arrecadacao-valor").textContent = `${formatBi(totalMin)}*`;
  const rangeEl = document.getElementById("total-arrecadacao-range");
  if (rangeEl) {
    rangeEl.textContent =
      totalMax > totalMin + 0.5
        ? `até ${formatBi(totalMax)} (teto das faixas · ${withEstimateActive} medidas com valor)`
        : `${withEstimateActive} medidas com estimativa divulgada`;
  }

  document.getElementById("rev-vigor").textContent = formatBi(sumsMin.vigor);
  document.getElementById("rev-sancao").textContent = formatBi(sumsMin.sancao);
  document.getElementById("rev-ideia").textContent = formatBi(sumsMin.ideia);
  document.getElementById("rev-encerrada").textContent = formatBi(sumsMin.encerrada);

  document.getElementById("score-vigor").textContent = counts.vigor;
  document.getElementById("score-sancao").textContent = counts.sancao;
  document.getElementById("score-ideia").textContent = counts.ideia;
  document.getElementById("score-carga").textContent = data.resumo.carga_tributaria_pib;
  document.getElementById("score-carga-detail").textContent =
    `${data.resumo.carga_tributaria_fonte} · Arrecadação 2025: ${data.resumo.arrecadacao_2025}`;
  document.getElementById("score-vigor-detail").textContent =
    `${data.resumo.total_poder360} · ${counts.encerrada} caducadas/revertidas`;
}

/* Charts */
function renderCharts(medidas) {
  renderYearBarChart(medidas);
  renderStageDonutChart(medidas);
  renderTopMeasuresChart(medidas);
}

function renderYearBarChart(medidas) {
  const container = document.getElementById("chart-anos");
  if (!container) return;

  const yearMap = new Map();
  for (const m of medidas) {
    const y = Number(m.ano);
    if (!y) continue;
    if (!yearMap.has(y)) yearMap.set(y, { year: y, total: 0, count: 0 });
    const entry = yearMap.get(y);
    if (m.estagio !== "encerrada") {
      entry.count++;
      const parsed = parseArrecadacao(m.arrecadacao);
      if (parsed) entry.total += parsed.min;
    }
  }

  const rows = Array.from(yearMap.values()).sort((a, b) => a.year - b.year);
  const maxVal = Math.max(...rows.map((r) => r.total), 1);

  container.innerHTML = rows
    .map((r) => {
      const pct = Math.max(6, Math.round((r.total / maxVal) * 100));
      return `
        <button
          type="button"
          class="bar-col"
          data-year="${r.year}"
          title="Filtrar tabela para ${r.year}: ${formatBi(r.total)} (${r.count} medidas ativas/em tramitação)"
        >
          <span class="bar-value">${formatBi(r.total)}</span>
          <span class="bar-track">
            <span class="bar-fill" style="height: ${pct}%"></span>
          </span>
          <span class="bar-year">${r.year}</span>
          <span class="bar-count">${r.count} med.</span>
        </button>
      `;
    })
    .join("");

  container.querySelectorAll(".bar-col[data-year]").forEach((btn) => {
    btn.addEventListener("click", () => {
      jumpToTableWithFilter({ ano: btn.dataset.year, estagio: "todos" });
    });
  });
}

function renderStageDonutChart(medidas) {
  const container = document.getElementById("chart-estagios");
  if (!container) return;

  const order = ["vigor", "sancao", "ideia", "encerrada"];
  const stats = order.map((key) => ({
    key,
    label: ESTAGIO_META[key].short,
    colorVar: ESTAGIO_META[key].colorVar,
    count: 0,
    totalBi: 0,
  }));
  const byKey = Object.fromEntries(stats.map((s) => [s.key, s]));

  for (const m of medidas) {
    const s = byKey[m.estagio];
    if (!s) continue;
    s.count++;
    const parsed = parseArrecadacao(m.arrecadacao);
    if (parsed) s.totalBi += parsed.min;
  }

  const totalCount = medidas.length || 1;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const segments = stats
    .filter((s) => s.count > 0)
    .map((s) => {
      const frac = s.count / totalCount;
      const dash = frac * circumference;
      const seg = `<circle
        cx="68" cy="68" r="${radius}"
        fill="none"
        stroke="var(${s.colorVar})"
        stroke-width="18"
        stroke-dasharray="${dash.toFixed(2)} ${(circumference - dash).toFixed(2)}"
        stroke-dashoffset="${(-offset).toFixed(2)}"
      />`;
      offset += dash;
      return seg;
    })
    .join("");

  const legendHtml = stats
    .map(
      (s) => `
        <button type="button" class="donut-legend-item" data-stage="${s.key}">
          <span class="donut-dot" style="background: var(${s.colorVar})"></span>
          <span class="donut-legend-label">${escapeHtml(s.label)}</span>
          <span class="donut-legend-meta">
            <strong>${s.count}</strong> · ${formatBi(s.totalBi)}
          </span>
        </button>
      `
    )
    .join("");

  container.innerHTML = `
    <div class="donut-svg-wrap">
      <svg viewBox="0 0 136 136" class="donut-svg" aria-hidden="true">
        <circle cx="68" cy="68" r="${radius}" fill="none" stroke="var(--border)" stroke-width="18" />
        <g transform="rotate(-90 68 68)">
          ${segments}
        </g>
      </svg>
      <div class="donut-center">
        <strong>${medidas.length}</strong>
        <span>medidas</span>
      </div>
    </div>
    <div class="donut-legend">${legendHtml}</div>
  `;

  container.querySelectorAll(".donut-legend-item[data-stage]").forEach((btn) => {
    btn.addEventListener("click", () => {
      jumpToTableWithFilter({ ano: "todos", estagio: btn.dataset.stage });
    });
  });
}

function renderTopMeasuresChart(medidas) {
  const container = document.getElementById("chart-top");
  if (!container) return;

  const ranked = medidas
    .filter((m) => m.estagio !== "encerrada")
    .map((m) => {
      const parsed = parseArrecadacao(m.arrecadacao);
      return parsed ? { ...m, val: parsed.min } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.val - a.val)
    .slice(0, 8);

  const maxVal = Math.max(...ranked.map((r) => r.val), 1);

  container.innerHTML = ranked
    .map((m) => {
      const pct = Math.max(5, Math.round((m.val / maxVal) * 100));
      const meta = ESTAGIO_META[m.estagio] || ESTAGIO_META.vigor;
      return `
        <div class="hbar-row">
          <div class="hbar-top">
            <span class="hbar-name">${escapeHtml(m.medida)}</span>
            <span class="hbar-val">${formatBi(m.val)}</span>
          </div>
          <div class="hbar-track">
            <div
              class="hbar-fill"
              style="width: ${pct}%; background: var(${meta.colorVar});"
            ></div>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderTable(items) {
  const tbody = document.getElementById("medidas-tbody");
  const countEl = document.getElementById("visible-count");

  let filteredSum = 0;
  for (const m of items) {
    const parsed = parseArrecadacao(m.arrecadacao);
    if (parsed) filteredSum += parsed.min;
  }

  countEl.textContent = `${items.length} de ${allMedidas.length} medidas · Soma: ${formatBi(filteredSum)}*`;

  if (!items.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="empty-state">
          Nenhuma medida encontrada para os filtros selecionados.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = items
    .map((m) => {
      const meta = ESTAGIO_META[m.estagio] || ESTAGIO_META.vigor;
      let flagHtml = "";
      if (m.tag === "novo") {
        flagHtml = `<br><span class="tag-flag tag-novo">Novo</span>`;
      } else if (m.tag === "atualizado") {
        flagHtml = `<br><span class="tag-flag tag-atualizado">Atualizado</span>`;
      }
      return `
        <tr>
          <td class="col-date">${escapeHtml(m.data)}${flagHtml}</td>
          <td class="col-title">${escapeHtml(m.medida)}</td>
          <td class="col-resumo">${escapeHtml(m.resumo)}</td>
          <td class="col-arrecadacao">${escapeHtml(m.arrecadacao)}</td>
          <td class="col-estagio">
            <span class="badge ${meta.cls}">${escapeHtml(m.estagio_label)}</span>
          </td>
          <td class="col-fonte">
            <a class="source-link" href="${escapeHtml(m.fonte_url)}" target="_blank" rel="noopener noreferrer">
              ${escapeHtml(m.fonte_nome)}
            </a>
          </td>
        </tr>
      `;
    })
    .join("");
}

function applyFilters() {
  const q = document.getElementById("search-input").value.trim().toLowerCase();
  const ano = document.getElementById("filter-ano").value;
  const estagio = document.getElementById("filter-estagio").value;

  const filtered = allMedidas.filter((m) => {
    if (ano !== "todos" && String(m.ano) !== ano) return false;
    if (estagio !== "todos" && m.estagio !== estagio) return false;
    if (q) {
      const hay = `${m.medida} ${m.resumo} ${m.arrecadacao} ${m.data} ${m.fonte_nome}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  renderTable(filtered);
}

function renderImpostometro(imp) {
  if (!imp) return;
  const set = (id, text) => {
    const el = document.getElementById(id);
    if (el && text !== undefined) el.textContent = text;
  };

  set("imp-periodo", `Arrecadação Brasil · ${imp.periodo}`);
  set("imp-total", imp.total_brasil);
  set("imp-escopo", `${imp.escopo} (Referência: ${imp.total_brasil_exato})`);
  set("imp-sp-valor", imp.sp_valor);
  set("imp-sp-part", `${imp.sp_participacao} no período`);
  set("imp-irbes-pos", imp.irbes_posicao);
  set("imp-irbes-det", imp.irbes_detalhe);
  set("imp-gasto-val", imp.gasto_brasil);
  set("imp-gasto-det", imp.gasto_brasil_detalhe);

  const marcosEl = document.getElementById("imp-marcos");
  if (marcosEl && Array.isArray(imp.marcos_2026)) {
    marcosEl.innerHTML = imp.marcos_2026
      .map(
        (m) => `
          <div class="milestone-item">
            <span class="milestone-date">${escapeHtml(m.data)}</span>
            <strong class="milestone-value">${escapeHtml(m.marca)}</strong>
            <span class="milestone-note">${escapeHtml(m.nota)}</span>
          </div>
        `
      )
      .join("");
  }
}

async function init() {
  initTheme();
  initNavigation();

  try {
    const res = await fetch("./data/medidas.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    allMedidas = data.medidas;
    populateYearFilter(allMedidas);

    const stampEl = document.getElementById("update-stamp");
    if (stampEl && data.ultima_atualizacao_label) {
      stampEl.textContent = `Atualizado: ${data.ultima_atualizacao_label}`;
    }

    document.getElementById("nota-governo").textContent = data.nota_metodologica.contrapontos_governo;
    document.getElementById("nota-criticas").textContent = data.nota_metodologica.criticas;
    document.getElementById("nota-aviso").textContent = data.nota_metodologica.aviso_somas;

    renderScores(data);
    renderImpostometro(data.impostometro);
    renderCharts(allMedidas);
    renderHighlights(data.destaques);
    renderTable(allMedidas);

    document.getElementById("search-input").addEventListener("input", applyFilters);
    document.getElementById("filter-ano").addEventListener("change", applyFilters);
    document.getElementById("filter-estagio").addEventListener("change", applyFilters);
  } catch (err) {
    document.getElementById("medidas-tbody").innerHTML = `
      <tr>
        <td colspan="6" class="empty-state">
          Erro ao carregar a base de dados do Roubot (${escapeHtml(err.message)}).
        </td>
      </tr>
    `;
  }
}

init();
