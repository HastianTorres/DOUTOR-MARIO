const STORAGE_MEDICINES = "remedios_mae_medicines_v1";
const STORAGE_LOG = "remedios_mae_log_v1";

let medicines = JSON.parse(localStorage.getItem(STORAGE_MEDICINES) || "[]");
let log = JSON.parse(localStorage.getItem(STORAGE_LOG) || "[]");

const $ = (id) => document.getElementById(id);

function save() {
  localStorage.setItem(STORAGE_MEDICINES, JSON.stringify(medicines));
  localStorage.setItem(STORAGE_LOG, JSON.stringify(log));
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function normalizeTimes(text) {
  return text
    .split(",")
    .map(t => t.trim())
    .filter(Boolean)
    .map(t => {
      const match = t.match(/^(\d{1,2}):?(\d{2})?$/);
      if (!match) return t;
      const hh = String(match[1]).padStart(2, "0");
      const mm = String(match[2] || "00").padStart(2, "0");
      return `${hh}:${mm}`;
    });
}

function getLog(date, medicineId, time) {
  return log.find(x => x.date === date && x.medicineId === medicineId && x.time === time);
}

function setTaken(medicineId, time, note) {
  const date = todayKey();
  const existing = getLog(date, medicineId, time);
  if (existing) {
    existing.taken = true;
    existing.note = note || existing.note || "";
    existing.takenAt = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  } else {
    log.push({
      date,
      medicineId,
      time,
      taken: true,
      note: note || "",
      takenAt: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    });
  }
  save();
  render();
}

function undoTaken(medicineId, time) {
  const date = todayKey();
  log = log.filter(x => !(x.date === date && x.medicineId === medicineId && x.time === time));
  save();
  render();
}

function renderToday() {
  const container = $("todayList");
  const date = todayKey();

  const tasks = medicines.flatMap(med => med.times.map(time => ({ med, time })))
    .sort((a, b) => a.time.localeCompare(b.time));

  if (!tasks.length) {
    container.innerHTML = `<p>Nenhum remédio cadastrado ainda.</p>`;
    return;
  }

  container.innerHTML = tasks.map(({med, time}) => {
    const record = getLog(date, med.id, time);
    const done = record?.taken;
    return `
      <div class="item">
        <h3>${time} — ${escapeHtml(med.name)}</h3>
        <p class="meta"><strong>Instrução:</strong> ${escapeHtml(med.dose || "Sem instrução cadastrada")}</p>
        ${med.obs ? `<p class="meta"><strong>Obs. fixa:</strong> ${escapeHtml(med.obs)}</p>` : ""}
        <span class="status ${done ? "done" : "pending"}">${done ? "Tomado" : "Pendente"}</span>
        ${done ? `<p class="meta">Marcado às ${record.takenAt || ""}${record.note ? " — " + escapeHtml(record.note) : ""}</p>` : ""}
        <div class="obs-row">
          <input id="note-${med.id}-${time.replace(':','')}" placeholder="Observação de hoje, se precisar">
          ${done
            ? `<button class="warn" onclick="undoTaken('${med.id}', '${time}')">Desmarcar</button>`
            : `<button class="ok" onclick="setTaken('${med.id}', '${time}', document.getElementById('note-${med.id}-${time.replace(':','')}').value)">Tomei</button>`
          }
        </div>
      </div>
    `;
  }).join("");
}

function renderMedicines() {
  const container = $("medicineList");
  if (!medicines.length) {
    container.innerHTML = `<p>Nenhum remédio cadastrado.</p>`;
    return;
  }

  container.innerHTML = medicines.map(med => `
    <div class="item">
      <h3>${escapeHtml(med.name)}</h3>
      <p class="meta"><strong>Horários:</strong> ${med.times.join(", ")}</p>
      <p class="meta"><strong>Instrução:</strong> ${escapeHtml(med.dose || "Sem instrução")}</p>
      ${med.obs ? `<p class="meta"><strong>Observação:</strong> ${escapeHtml(med.obs)}</p>` : ""}
      <button class="danger" onclick="deleteMedicine('${med.id}')">Excluir</button>
    </div>
  `).join("");
}

function renderHistory() {
  const container = $("historyList");
  if (!log.length) {
    container.innerHTML = `<p>Nenhum registro ainda.</p>`;
    return;
  }

  const sorted = [...log].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  container.innerHTML = sorted.map(item => {
    const med = medicines.find(m => m.id === item.medicineId);
    return `
      <div class="item">
        <h3>${formatDate(item.date)} — ${item.time}</h3>
        <p class="meta"><strong>Remédio:</strong> ${escapeHtml(med?.name || "Remédio removido")}</p>
        <p class="meta"><strong>Status:</strong> ${item.taken ? "Tomado" : "Pendente"} ${item.takenAt ? "às " + item.takenAt : ""}</p>
        ${item.note ? `<p class="meta"><strong>Obs.:</strong> ${escapeHtml(item.note)}</p>` : ""}
      </div>
    `;
  }).join("");
}

function render() {
  renderToday();
  renderMedicines();
  renderHistory();
}

function deleteMedicine(id) {
  if (!confirm("Excluir este remédio?")) return;
  medicines = medicines.filter(m => m.id !== id);
  save();
  render();
}

function formatDate(date) {
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${y}`;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, s => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[s]));
}

$("medicineForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("medName").value.trim();
  const dose = $("medDose").value.trim();
  const times = normalizeTimes($("medTimes").value);
  const obs = $("medObs").value.trim();

  if (!name || !times.length) {
    alert("Preencha o nome e pelo menos um horário.");
    return;
  }

  medicines.push({ id: uid(), name, dose, times, obs });
  save();
  e.target.reset();
  render();
});

$("clearToday").addEventListener("click", () => {
  if (!confirm("Limpar as marcações de hoje?")) return;
  const date = todayKey();
  log = log.filter(x => x.date !== date);
  save();
  render();
});

$("clearHistory").addEventListener("click", () => {
  if (!confirm("Apagar todo o histórico?")) return;
  log = [];
  save();
  render();
});

$("exportCsv").addEventListener("click", () => {
  const rows = [["data", "horario", "remedio", "instrucao", "tomado", "marcado_as", "observacao"]];
  log.forEach(item => {
    const med = medicines.find(m => m.id === item.medicineId);
    rows.push([
      item.date,
      item.time,
      med?.name || "Remédio removido",
      med?.dose || "",
      item.taken ? "sim" : "nao",
      item.takenAt || "",
      item.note || ""
    ]);
  });

  const csv = rows.map(r => r.map(v => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `historico-remedios-${todayKey()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

$("enableNotifications").addEventListener("click", async () => {
  if (!("Notification" in window)) {
    alert("Este navegador não suporta notificações.");
    return;
  }

  const permission = await Notification.requestPermission();
  if (permission === "granted") {
    alert("Lembretes ativados. Importante: neste protótipo simples, a página precisa ficar aberta para disparar os avisos.");
  } else {
    alert("As notificações não foram permitidas.");
  }
});

function notificationLoop() {
  const now = new Date();
  const current = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const date = todayKey();

  medicines.forEach(med => {
    med.times.forEach(time => {
      if (time !== current) return;
      const alreadyTaken = getLog(date, med.id, time)?.taken;
      const key = `notified-${date}-${med.id}-${time}`;
      if (alreadyTaken || sessionStorage.getItem(key)) return;

      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(`Hora do remédio: ${med.name}`, {
          body: `${time} — ${med.dose || "Verifique a orientação cadastrada."}`,
          icon: "icon-192.png"
        });
      } else {
        alert(`Hora do remédio: ${med.name}\n${time} — ${med.dose || ""}`);
      }
      sessionStorage.setItem(key, "1");
    });
  });
}

setInterval(notificationLoop, 30000);
render();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("service-worker.js").catch(() => {});
}
