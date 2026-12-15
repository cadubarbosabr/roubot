const ESTAGIO_META = {
  vigor: { label: "Em vigor / Sancionada", cls: "badge-vigor" },
  sancao: { label: "Aguarda sanção", cls: "badge-sancao" },
  ideia: { label: "Ideia / Proposta", cls: "badge-ideia" },
  encerrada: { label: "Caducada / Revertida", cls: "badge-encerrada" },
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
  for (const m of data.medidas) {
    if (counts[m.estagio] !== undefined) counts[m.estagio]++;
  }

  document.getElementById("score-vigor").textContent = counts.vigor;
  document.getElementById("score-sancao").textContent = counts.sancao;
  document.getElementById("score-ideia").textContent = counts.ideia;
  document.getElementById("score-carga").textContent = data.resumo.carga_tributaria_pib;
  document.getElementById("score-carga-detail").textContent =
    `${data.resumo.carga_tributaria_fonte} · Arrecadação 2025: ${data.resumo.arrecadacao_2025}`;
  document.getElementById("score-vigor-detail").textContent =
    `${data.resumo.total_poder360} · ${counts.encerrada} caducadas/revertidas`;
}

function renderTable(items) {
  const tbody = document.getElementById("medidas-tbody");
  const countEl = document.getElementById("visible-count");
  countEl.textContent = `${items.length} de ${allMedidas.length} medidas`;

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

async function init() {
  initTheme();
  initNavigation();

  try {
    const res = await fetch("./data/medidas.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    allMedidas = data.medidas;
    populateYearFilter(allMedidas);

    document.getElementById("update-stamp").textContent =
      `Última varredura autônoma: ${data.ultima_atualizacao_label}`;
    document.getElementById("nota-governo").textContent = data.nota_metodologica.contrapontos_governo;
    document.getElementById("nota-criticas").textContent = data.nota_metodologica.criticas;
    document.getElementById("nota-aviso").textContent = data.nota_metodologica.aviso_somas;

    renderScores(data);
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
