// sung HUD 대시보드. 데이터는 모두 로컬 서버(/api)에서 온다. 외부 값은 esc() 를 거쳐 화면에 넣는다.
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const api = (path, opts = {}) => fetch(path, {
  ...opts, headers: { "X-Jarvis": "1", "Content-Type": "application/json", ...(opts.headers || {}) },
}).then((r) => r.json());

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function fmt(n) {
  n = Number(n) || 0;
  if (n >= 1e8) return (n / 1e8).toFixed(1).replace(/\.0$/, "") + "억";
  if (n >= 1e4) return Math.round(n / 1e4).toLocaleString() + "만";
  return n.toLocaleString();
}
function ago(s) {
  const t = new Date(s.replace(" ", "T")), m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "방금";
  if (m < 60) return `${m}분 전`;
  if (m < 60 * 24) return `${Math.round(m / 60)}시간 전`;
  return `${t.getMonth() + 1}/${t.getDate()}`;
}
function until(iso) {
  if (!iso) return "";
  const m = Math.max(0, Math.round((new Date(iso) - Date.now()) / 60000));
  if (m >= 60 * 24) return `${Math.floor(m / 1440)}일 ${Math.floor((m % 1440) / 60)}시간`;
  return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`;
}
const exampleTag = (d) => (d && d.example ? '<span class="tag">예시</span>' : "");
const head = (en, ko, right = "") => `<div class="ph"><h2>${ko}</h2>${right}</div>`;   // en 은 예전 HUD 디자인용 이름표(지금은 안 씀)

function tick() {
  const d = new Date();
  $("#clockTime").textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  $("#clockDate").textContent = `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`;
}

/* ---------- 왼쪽 ---------- */
function renderToday(w) {
  const d = new Date();
  const now = w && w.now;
  $("#today").innerHTML = head("TODAY", "오늘", `<span class="sub">${esc(w?.place || "")}</span>`) + `
    <div class="today">
      <div class="bigDate">${pad(d.getMonth() + 1)}.${pad(d.getDate())}<small>${WEEK[d.getDay()]}요일</small></div>
      ${now ? `<div class="wx"><b>${esc(now.temp)}<sup>°</sup></b><span>${esc(now.text)}</span></div>
      <div class="wxMeta"><span>체감 <b>${esc(now.feels)}°</b></span><span>습도 <b>${esc(now.humidity)}%</b></span><span>바람 <b>${esc(now.wind)}km/h</b></span></div>
      <div class="days">${(w.days || []).map((x, i) => `<div><b>${i === 0 ? "오늘" : i === 1 ? "내일" : "모레"}</b>${esc(x.text)}<br>${esc(x.min)}° / ${esc(x.max)}°, 비 ${esc(x.rain ?? 0)}%</div>`).join("")}</div>`
      : '<div class="wx"><span>날씨를 불러오는 중이에요</span></div>'}
    </div>`;
}

function renderCalendar(c) {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth();
  const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
  const ev = c.events || [];
  const evDays = new Set(ev.filter((e) => e.date.startsWith(`${y}-${pad(m + 1)}`)).map((e) => Number(e.date.slice(8))));
  let cells = WEEK.map((w) => `<b>${w}</b>`).join("");
  for (let i = 0; i < first; i++) cells += "<span></span>";
  for (let d = 1; d <= days; d++) cells += `<span class="${evDays.has(d) ? "ev" : ""} ${d === now.getDate() ? "today" : ""}">${d}</span>`;
  const t = ymd(now);
  const upcoming = ev.filter((e) => e.date >= t).slice(0, 5);
  $("#calendar").innerHTML = head("CALENDAR", `캘린더 ${exampleTag(c)}`, `<span class="sub">${y}.${pad(m + 1)}</span>`) + `
    <div class="cal">${cells}</div>
    <ul class="list" style="margin-top:10px">${upcoming.length ? upcoming.map((e) => `
      <li><span class="time">${e.date === t ? "오늘" : esc(e.date.slice(5).replace("-", "/"))}</span><span class="m">${esc(e.time || "종일")}</span><span class="grow t">${esc(e.title)}</span></li>`).join("")
      : '<li class="empty">앞으로 14일 동안 일정이 없어요.</li>'}</ul>
    <div class="btnRow"><button class="ghost" type="button" id="addEvent">+ 일정 기록</button></div>`;
  $("#addEvent").onclick = openEventDialog;
}

function renderPlan(p) {
  const fresh = p && p.date === ymd(new Date());
  $("#plan").innerHTML = head("PLAN", "오늘 일정 정리", fresh ? `<span class="sub">${esc((p.updated || "").slice(11))} 정리</span>` : "") +
    (fresh ? `${p.focus ? `<div class="focus">${esc(p.focus)}</div>` : ""}
      <ul class="list">${p.items.map((i) => `<li><span class="time">${esc(i.time)}</span><span class="grow">${esc(i.text)}</span></li>`).join("")}</ul>`
      : '<p class="empty">아직 오늘 정리가 없어요. 버튼을 누르면 일정과 빈 시간 할 일을 정리해 드려요.</p>') +
    `<div class="btnRow"><button class="ghost" type="button" data-skill="today-plan" data-name="오늘 일정 정리">${fresh ? "다시 정리" : "오늘 일정 정리"}</button></div>`;
}

function renderSites(sites, health = {}) {
  const hp = Object.fromEntries((health.sites || []).map((h) => [h.folder, h]));
  $("#sites").innerHTML = head("BUILDS", "만든 웹사이트", `<span class="sub">${sites.length}개, 이번 주 ${sites.filter((s) => s.recent).length}곳 수정</span>`) + `
    ${health.checked ? `<p class="healthSum">건강검진 <b>${health.ok}/${health.total}</b> 정상 <span class="m">${esc(health.checked.slice(5, 10).replace("-", "/"))} 검사, 7일마다 자동</span></p>` : ""}
    <ul class="list">${sites.map((s) => { const h = hp[s.folder]; return `
      <li><i class="dot ${h ? (h.ok ? "on" : "bad") : ""}"></i>
        <span class="grow"><a href="/site/${encodeURIComponent(s.folder)}/" target="_blank" rel="noopener"><span class="t">${esc(s.title)}</span></a>
        ${h && !h.ok ? `<span class="warn">${h.issues.map(esc).join(", ")}</span>` : ""}</span>
        <span class="m">${esc(s.modified.slice(5).replace("-", "/"))}</span>
        ${s.github ? `<a class="mini" href="${esc(s.github)}" target="_blank" rel="noopener">GitHub</a>` : ""}</li>`; }).join("")}</ul>
    <div class="btnRow"><button class="ghost" type="button" id="healthNow">지금 검사</button></div>`;
  $("#healthNow").onclick = async (e) => { e.target.disabled = true; e.target.textContent = "검사 중"; await api("/api/health", { method: "POST" }); load(); };
}

/* ---------- 가운데: sung 코어 ---------- */
const countUp = (el, to, dur = 900) => {
  if (reduceMotionGlobal || !Number.isFinite(to)) { el.textContent = Number.isFinite(to) ? to : "--"; return; }
  const from = Number(el.dataset.v || 0), t0 = performance.now();
  el.dataset.v = to;
  const stepper = (now) => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    el.textContent = Math.round(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(stepper);
  };
  requestAnimationFrame(stepper);
};
const reduceMotionGlobal = matchMedia("(prefers-reduced-motion: reduce)").matches;
let usageNow = {};

function renderHud(u, t) {
  const win = (u && u.windows) || [];
  const five = win.find((w) => w.label.startsWith("5시간")) || win[0];
  const week = win.find((w) => w.label.startsWith("주간")) || win[1];
  usageNow = { five, week, today: (t && t.today) || {} };
  Core.update(five ? five.used : 0, week ? week.used : 0);
  const ct = $("#coreText");
  if (!ct.dataset.ready) {
    ct.innerHTML = `<span class="lbl">5시간 한도 남은 양</span><b><span id="coreNum">0</span><small>%</small></b><span class="reset" id="coreReset"></span><span class="wk" id="coreWeek"></span>`;
    ct.dataset.ready = "1";
  }
  countUp($("#coreNum"), five ? 100 - five.used : NaN);
  $("#coreReset").textContent = five ? `${until(five.resets_at)} 뒤 초기화` : "사용량을 읽는 중";
  $("#coreWeek").textContent = week ? `주간 ${100 - week.used}% 남음` : "";
  ct.setAttribute("aria-label", `Claude 사용량: 5시간 한도 ${five ? five.used : "?"}% 사용, 주간 한도 ${week ? week.used : "?"}% 사용`);
  const co = (id, label, val, unit, note) => {
    $(id).innerHTML = `<span class="cl">${label}</span><b>${val}${unit ? `<small>${unit}</small>` : ""}</b>${note ? `<span class="cn">${note}</span>` : ""}`;
  };
  co("#coTL", "5시간 한도 사용", five ? five.used : "--", "%", five ? `${esc(until(five.resets_at))} 뒤 0%로` : "");
  co("#coTR", "주간 한도 사용", week ? week.used : "--", "%", "모든 모델 합계");
  co("#coBL", "오늘 토큰", fmt(usageNow.today.total), "", "이 PC의 Claude Code");
  co("#coBR", "주간 초기화까지", week ? esc(until(week.resets_at)) : "--", "", week ? esc(new Date(week.resets_at).toLocaleString("ko-KR", { weekday: "short", hour: "numeric" })) : "");
  Core.relayout();
}

/* ---------- sung 의 한마디: 실제 데이터로 만든 문장을 돌아가며 타자 치듯 보여 준다 ---------- */
let voiceLines = [], voiceIdx = 0, voiceTimer = 0, typing = 0;
function buildVoice(d) {
  const h = new Date().getHours();
  const hi = h < 5 ? "아직 안 잤어? 너무 늦었어" : h < 12 ? "좋은 아침이야" : h < 18 ? "좋은 오후야" : "좋은 저녁이야";
  const L = [];
  const { five, week } = usageNow;
  if (five) L.push(`${hi}. Claude 5시간 한도는 ${100 - five.used}% 남았고, ${until(five.resets_at)} 뒤에 다시 차.`);
  else L.push(`${hi}. 시스템 전부 정상이야.`);
  if (five && five.used >= 80) L.push(`한도를 ${five.used}%나 썼어. 큰 작업은 초기화 뒤로 미루는 게 좋겠어.`);
  const w = d.weather;
  if (w && w.now) {
    const tm = (w.days || [])[1];
    L.push(`평택은 지금 ${w.now.temp}°, ${w.now.text}.` + (tm && tm.rain >= 60 ? ` 내일 비 올 확률 ${tm.rain}%야. 우산 챙겨.` : ""));
  }
  const today = ymd(new Date()), evs = ((d.calendar || {}).events || []).filter((e) => e.date === today);
  L.push(evs.length ? `오늘 일정 ${evs.length}개. 첫 번째는 ${evs[0].time || "종일"} ${evs[0].title}.` : "오늘은 캘린더가 비어 있어. 하고 싶은 걸 하나 골라 보자.");
  const hp = d.health;
  if (hp && hp.total) L.push(hp.ok === hp.total ? `만든 사이트 ${hp.total}곳 모두 건강해.` : `사이트 ${hp.total - hp.ok}곳에 손볼 게 있어. 왼쪽 아래 봐 줘.`);
  const st = d.ai_news && d.ai_news.study;
  if (st && st.topic) L.push(`이번 주 공부 주제는 "${st.topic}". 30분만 해 보자.`);
  if (h >= 23 || h < 5) L.push("오늘은 여기까지 하고 쉬자. 내일 이어서 하면 돼.");
  return L;
}
function typeLine(text) {
  const el = $("#voiceText");
  clearInterval(typing);
  if (reduceMotionGlobal) { el.textContent = text; return; }
  let i = 0;
  el.textContent = "";
  typing = setInterval(() => { el.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(typing); }, 28);
}
function speak(lines, restart) {
  voiceLines = lines;
  if (restart) voiceIdx = 0;
  if (document.body.dataset.sung === "thinking") return;
  clearTimeout(voiceTimer);
  const next = () => {
    if (!voiceLines.length || document.body.dataset.sung === "thinking") return;
    typeLine(voiceLines[voiceIdx % voiceLines.length]);
    voiceIdx++;
    voiceTimer = setTimeout(next, 9000);
  };
  next();
}
function setThinking(on, what) {
  Core.setState(on ? "thinking" : "idle");
  $("#sungState").lastChild.textContent = on ? "생각 중" : "대기 중";
  if (on) { clearTimeout(voiceTimer); typeLine(`${what} 처리 중이야. 잠깐만 기다려 줘…`); }
  else speak(voiceLines);
}

/* ---------- 오른쪽 ---------- */
const link = (i, inner) => i.url ? `<a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">${inner}</a>` : inner;
function renderHeadlines(h) {
  const btn = (label) => `<div class="btnRow"><button class="ghost" type="button" data-skill="headlines" data-name="주요 소식">${label}</button></div>`;
  if (!h || !h.updated) {
    $("#headlines").innerHTML = head("NEWS", "주요 소식") + `<p class="empty">일론 머스크 소식과 LLM 3대 모델 소식을 아직 모으지 않았어요. 대시보드를 열면 하루 한 번 자동으로 모아요.</p>${btn("지금 모으기")}`;
    return;
  }
  const stamp = esc(h.updated.slice(5, 16).replace("T", " ").replace("-", "/"));
  const musk = (h.musk || []).map((i) => `<li><span class="grow">${link(i, `<span class="t">${esc(i.title)}</span>`)}
      <span class="hl">${esc(i.summary)}</span><span class="m">${esc(i.source)}, ${esc(i.date)}</span></span></li>`).join("");
  const llm = (h.llm || []).map((i) => `<article class="llm">
      <b class="model">${esc(i.model)}</b>
      <div>${link(i, `<span class="t">${esc(i.title)}</span>`)}
        <p class="hl">${esc(i.summary)}</p>${i.why ? `<p class="why">${esc(i.why)}</p>` : ""}
        <span class="m">${esc(i.source)}, ${esc(i.date)}</span></div></article>`).join("");
  $("#headlines").innerHTML = head("NEWS", "주요 소식", `<span class="sub">${stamp}</span>`) + `
    <h3 class="hlHead">일론 머스크</h3><ul class="list news">${musk || '<li class="empty">최근 소식이 없어요.</li>'}</ul>
    <h3 class="hlHead">LLM 3대 모델</h3><div class="llms">${llm || '<p class="empty">최근 소식이 없어요.</p>'}</div>
    ${btn("다시 모으기")}`;
}

function renderMarket(mk) {
  if (!mk || !mk.updated) {
    $("#market").innerHTML = head("MARKET", "시장 브리핑") + '<p class="empty">아직 브리핑이 없어요.</p><div class="btnRow"><button class="ghost" type="button" data-skill="market-brief" data-name="시장 브리핑">지금 정리</button></div>';
    return;
  }
  const side = (title, s) => `<h3>${title}</h3><p class="sum">${esc(s.summary)}</p>
    <ul class="list">${(s.items || []).map((i) => `<li><span class="grow">${i.url ? `<a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer"><span class="t">${esc(i.title)}</span></a>` : `<span class="t">${esc(i.title)}</span>`}<span class="m">${esc(i.source)}</span></span></li>`).join("")}</ul>`;
  const arrow = { up: "▲", down: "▼", flat: "－", none: "·" };
  $("#market").innerHTML = head("MARKET", "시장 브리핑", `<span class="sub">${esc(mk.updated.slice(5, 16).replace("T", " ").replace("-", "/"))}</span>`) + `
    <div class="mkt">${side("국내", mk.domestic || {})}${side("해외", mk.overseas || {})}</div>
    <div class="watch">${(mk.watch || []).map((w) => `<div><b>${esc(w.name)}</b><span class="${esc(w.move)}">${arrow[w.move] || "·"}</span><span>${esc(w.line)}</span></div>`).join("")}</div>
    <p class="note">${esc(mk.asof)} 기준. 웹 검색 요약이라 실시간 시세와 다를 수 있어요. 투자 조언이 아니에요.</p>
    <div class="btnRow"><button class="ghost" type="button" data-skill="market-brief" data-name="시장 브리핑">다시 정리</button></div>`;
}

function renderSessions(list) {
  $("#sessions").innerHTML = head("SESSIONS", "Claude 작업 목록", `<span class="sub">이 PC 최근 ${list.length}개</span>`) + `
    <ul class="list">${list.length ? list.map((s) => `
      <li><span class="grow"><span class="t" title="${esc(s.title)}">${esc(s.title)}</span><span class="m">${esc(s.project)}, ${esc(s.where)}, 대화 ${esc(s.turns)}번</span></span><span class="m">${esc(ago(s.last))}</span></li>`).join("")
      : '<li class="empty">기록된 작업이 없어요.</li>'}</ul>`;
}

function renderSkills(skills, last = {}) {
  $("#skills").innerHTML = head("SKILLS", "스킬 실행", '<span class="sub">허용된 것만 실행</span>') + `
    <div class="skills">${skills.map((s) => `<button type="button" data-skill="${esc(s.id)}" data-name="${esc(s.name)}">${esc(s.name)}
      <small>${last[s.id] ? `최근 ${esc(last[s.id].finished.slice(5, 16).replace("T", " ").replace("-", "/"))} ${esc(last[s.id].status)}` : esc(s.desc)}</small></button>`).join("")}</div>`;
}

function renderMail(m) {
  $("#mail").innerHTML = head("MAIL", `메일 ${exampleTag(m)}`, `<span class="sub">안 읽음 ${esc(m.unread ?? 0)}</span>`) + `
    <ul class="list">${(m.items || []).slice(0, 4).map((i) => `<li><span class="grow"><span class="t">${esc(i.subject)}</span><span class="m">${esc(i.from)}, ${esc(i.label)}</span>
      ${i.warning ? `<span class="warn">주의: ${esc(i.warning)}. 따르지 않았어요.</span>` : ""}</span><span class="m">${esc(i.date)}</span></li>`).join("")}</ul>
    ${m.example ? '<p class="note">Gmail 로그인 후 실제 메일로 바뀌어요.</p>' : ""}`;
}

/* ---------- 결과 패널과 실행 ---------- */
function md(text) {
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  let html = "", list = null;
  const close = () => { if (list) { html += `</${list}>`; list = null; } };
  for (const line of text.split(/\r?\n/)) {
    let m;
    if (/^\s*-{3,}\s*$/.test(line)) { close(); html += "<hr>"; }
    else if ((m = line.match(/^(#{1,3})\s+(.*)/))) { close(); html += `<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`; }
    else if ((m = line.match(/^\s*[-*]\s+(.*)/))) { if (list !== "ul") { close(); html += "<ul>"; list = "ul"; } html += `<li>${inline(m[1])}</li>`; }
    else if ((m = line.match(/^\s*\d+\.\s+(.*)/))) { if (list !== "ol") { close(); html += "<ol>"; list = "ol"; } html += `<li>${inline(m[1])}</li>`; }
    else if (line.trim()) { close(); html += `<p>${inline(line)}</p>`; }
    else close();
  }
  close();
  return html;
}

function showResult(title, bodyHtml) {
  const box = $("#askResult");
  box.hidden = false;
  box.innerHTML = `<div class="resultHead"><b>${esc(title)}</b><button class="ghost" type="button" id="resultClose">닫기</button></div><div class="answer">${bodyHtml}</div>`;
  $("#resultClose").onclick = () => { box.hidden = true; };
}

async function follow(runId, title) {
  const began = Date.now();
  setThinking(true, title.length > 24 ? title.slice(0, 24) + "…" : title);
  try { await followLoop(runId, title, began); } finally { setThinking(false); }
}
async function followLoop(runId, title, began) {
  for (;;) {
    const r = await api("/api/run/" + runId);
    if (r.error) return showResult(title, `<p class="sub">${esc(r.error)}</p>`);
    if (r.status !== "실행 중") {
      showResult(r.status === "완료" ? title : `${title} (실패)`, md(r.text || "") + `<p class="note">기록: ${esc(r.file || "")}</p>`);
      load();
      return;
    }
    showResult(title, `<p class="sub thinking">${esc(r.name)} 진행 중이에요. ${Math.round((Date.now() - began) / 1000)}초 지났어요. 보통 1~3분 걸려요.</p>`);
    await new Promise((ok) => setTimeout(ok, 3000));
  }
}

async function request(path, body, title) {
  const r = await api(path, { method: "POST", body: JSON.stringify(body || {}) });
  if (r.error) return showResult(title, `<p class="sub">${esc(r.error)}</p>`);
  if (r.memo) { flash(`메모했어요 (${r.memo.time})`); return load(); }
  follow(r.run, title);
}

function flash(text) {
  const el = document.createElement("div");
  el.className = "flash"; el.textContent = text;
  document.body.append(el);
  setTimeout(() => el.remove(), 2200);
}

function renderMemo(list) {
  $("#memo").innerHTML = head("MEMO", "빠른 메모", `<span class="sub">notes/메모</span>`) + `
    <form class="memoForm" id="memoForm"><input id="memoInput" maxlength="500" placeholder="떠오른 생각을 적고 Enter" aria-label="빠른 메모"><button class="ghost" type="submit">저장</button></form>
    <ul class="list">${list.length ? list.map((m) => `<li><span class="time">${m.date === ymd(new Date()) ? esc(m.time) : esc(m.date.slice(5).replace("-", "/"))}</span><span class="grow">${esc(m.text)}</span></li>`).join("")
      : '<li class="empty">아직 메모가 없어요. 검색창에 "메모: 내용"이라고 써도 돼요.</li>'}</ul>`;
  $("#memoForm").onsubmit = (e) => {
    e.preventDefault();
    const v = $("#memoInput").value.trim();
    if (v) request("/api/request", { text: "메모: " + v }, "메모");
  };
}

function renderNews(n) {
  const v = $("#newsView");
  if (!n || !n.updated) {
    v.innerHTML = `<div class="panel">${head("AI STUDY", "AI 공부 뉴스")}<p class="empty thinking">첫 소식을 정리하는 중이에요. 1~3분 걸려요.</p></div>`;
    return;
  }
  const st = n.study || {};
  v.innerHTML = `
    ${st.topic ? `<div class="panel studyBox">${head("THIS WEEK", "이번 주 공부 주제")}
      <b class="topic">${esc(st.topic)}</b><p>${esc(st.why)}</p><p class="first"><span>30분 첫 단계</span>${esc(st.first_step)}</p></div>` : ""}
    <div class="panel newsList">${head("AI NEWS", "AI 소식", `<span class="sub">${esc(n.updated.slice(5, 16).replace("T", " ").replace("-", "/"))} 정리, 3일마다 자동</span>`)}
      ${n.items.map((i) => `<article>
        <h3>${i.url ? `<a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">${esc(i.title)}</a>` : esc(i.title)}</h3>
        <p>${esc(i.summary)}</p>
        <p class="studyPt">공부 포인트: ${esc(i.study)}</p>
        <p class="m">${esc(i.source)}, ${esc(i.date)}</p></article>`).join("")}
      <div class="btnRow"><button class="ghost" type="button" data-skill="ai-news" data-name="AI 공부 뉴스">다시 정리</button></div>
    </div>`;
}

const MODES = {
  search: { btn: "검색", label: "Claude 검색", hint: "궁금한 걸 물어봐. 노트와 웹에서 찾아 줄게. '메모: 내용' 으로 쓰면 바로 메모돼" },
  code: { btn: "실행", label: "Claude Code", hint: "만든 사이트를 어떻게 고칠지 적어 줘. 예: todo 앱에 다크 모드 버튼 추가해줘" },
};
function setMode(m) {
  if (!MODES[m]) m = "search";
  $("#askMode").value = m;
  $("#ask").dataset.mode = m;
  $("#askInput").placeholder = MODES[m].hint;
  $("#askInput").setAttribute("aria-label", MODES[m].label);
  $("#askBtn").textContent = MODES[m].btn;
  localStorage.setItem("sung.askMode", m);
}
$("#askMode").addEventListener("change", (e) => { setMode(e.target.value); $("#askInput").focus(); });
setMode(localStorage.getItem("sung.askMode"));

$("#ask").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = $("#askInput").value.trim(), mode = $("#askMode").value;
  if (!q) return;
  if (mode === "code" && !confirm(`Claude Code가 '클로드 연습용' 폴더의 파일을 직접 고쳐.\n(삭제·커밋·노트 수정은 막아 뒀어)\n\n요청: ${q}\n\n실행할까?`)) return;
  $("#askInput").value = "";
  request("/api/request", { text: q, mode }, mode === "code" ? `Claude Code: ${q}` : q);
});

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-skill]");
  if (b) return request("/api/skill/" + encodeURIComponent(b.dataset.skill), {}, b.dataset.name);
  const a = e.target.closest("[data-note]");
  if (a) { e.preventDefault(); openNote(a.dataset.note); $("#hits").hidden = true; }
});

/* ---------- 일정 기록: 입력 → 확인 → 실행 ---------- */
const dlg = $("#eventDialog"), form = $("#eventForm");
let pendingEvent = null;
const RD = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];        // JS getDay() 순서
const RD_KO = { MO: "월", TU: "화", WE: "수", TH: "목", FR: "금", SA: "토", SU: "일" };
const RD_ORDER = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
function syncRepeat() {
  const on = form.weekly.checked;
  $("#repeatBody").hidden = !on;
  if (on && ![...form.rd].some((c) => c.checked) && form.date.value) {
    const wd = RD[new Date(form.date.value + "T00:00").getDay()];   // 처음엔 고른 날짜의 요일을 켠다
    [...form.rd].find((c) => c.value === wd).checked = true;
  }
  form.until.disabled = form.forever.checked;
}
form.weekly.addEventListener("change", syncRepeat);
form.forever.addEventListener("change", syncRepeat);
function firstRepeatDate(date, days) {
  const d = new Date(date + "T00:00");
  for (let i = 0; i < 7 && !days.includes(RD[d.getDay()]); i++) d.setDate(d.getDate() + 1);
  return d;
}
function openEventDialog() {
  form.reset();
  form.date.value = ymd(new Date());
  const later = new Date(); later.setMonth(later.getMonth() + 3);
  form.until.value = ymd(later);
  syncRepeat();
  pendingEvent = null;
  $("#eventConfirm").hidden = true;
  $("#eventSubmit").textContent = "다음";
  dlg.showModal();
}
$("#eventCancel").onclick = () => dlg.close();
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const ev = { title: form.title.value.trim(), date: form.date.value, time: form.time.value,
    minutes: Number(form.minutes.value), memo: form.memo.value.trim() };
  if (!ev.title || !ev.date) return;
  if (form.weekly.checked) {
    const days = RD_ORDER.filter((v) => [...form.rd].some((c) => c.checked && c.value === v));
    if (!days.length) { flash("반복할 요일을 골라 줘"); return; }
    if (!form.forever.checked && (!form.until.value || form.until.value < ev.date)) { flash("반복 종료일을 시작일 뒤로 골라 줘"); return; }
    ev.repeat = { days, until: form.forever.checked ? "" : form.until.value };
  }
  if (!pendingEvent || JSON.stringify(pendingEvent) !== JSON.stringify(ev)) {
    // 1단계: 무엇을 만들지 보여 주고 한 번 더 확인받는다. 입력을 고치면 다시 확인한다.
    pendingEvent = ev;
    const d = new Date(ev.date + "T00:00");
    const len = ev.time ? ` (${form.minutes.selectedOptions[0].text})` : "";
    $("#eventConfirm").hidden = false;
    if (ev.repeat) {
      const f = firstRepeatDate(ev.date, ev.repeat.days), u = ev.repeat.until && new Date(ev.repeat.until + "T00:00");
      $("#eventConfirm").textContent = `구글 캘린더에 반복 일정을 추가할게: 매주 ${ev.repeat.days.map((x) => RD_KO[x]).join("·")} ${ev.time || "종일"} "${ev.title}"${len}, `
        + `${f.getMonth() + 1}/${f.getDate()}(${WEEK[f.getDay()]})부터 ${u ? `${u.getFullYear() !== f.getFullYear() ? u.getFullYear() + "/" : ""}${u.getMonth() + 1}/${u.getDate()}까지` : "끝없이"}. 맞으면 추가를 눌러 줘.`;
    } else {
      $("#eventConfirm").textContent = `구글 캘린더에 추가할게: ${d.getMonth() + 1}/${d.getDate()}(${WEEK[d.getDay()]}) ${ev.time || "종일"} "${ev.title}"${len}. 맞으면 추가를 눌러 줘.`;
    }
    $("#eventSubmit").textContent = "추가";
    return;
  }
  dlg.close();
  request("/api/event", pendingEvent, `일정 기록: ${pendingEvent.title}`);
});

/* ---------- 탭 ---------- */
document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll(".tabs button").forEach((x) => x.classList.toggle("on", x === b));
  for (const v of ["hud", "news", "memory", "brain"]) $(`#${v}View`).hidden = b.dataset.view !== v;
  if (b.dataset.view === "brain") { layoutBrain(); drawOnce(); }
  if (b.dataset.view === "memory") loadMemory();
}));

/* ---------- sung의 기억 ---------- */
let memTimer;
async function loadMemory() {
  const m = await api("/api/memory");
  const sv = m.server, busy = sv && sv.state.startsWith("정리 중");
  const when = (s) => (s ? s.slice(5, 16).replace("T", " ").replace("-", "/") : "아직 없음");
  const by = Object.fromEntries(m.sections.map((s) => [s, m.facts.filter((f) => f.section === s)]));
  $("#memoryView").innerHTML = `
    <div class="panel memHead">${head("MEMORY", "sung의 기억", `<span class="sub">${m.facts.length}개</span>`)}
      <p class="memState"><i class="dot ${sv ? "on" : "bad"}"></i>${sv ? `기억 서버 켜짐, ${esc(sv.state)}` : "기억 서버가 꺼져 있어"}
        <span class="m">마지막 정리 ${esc(when(sv?.last_run || m.updated))}, 하루 한 번 자동</span></p>
      <p class="note">이 PC의 Claude 작업 기록, 메모, AI 뉴스, 건강검진에서 오래 쓸 것만 골라 기억해. 이 PC 밖으로는 안 나가. 틀린 건 ×로 지워 줘.</p>
      ${sv && sv.last_result ? `<details><summary>지난 정리 결과</summary><div class="answer">${md(sv.last_result.replace(/^[^:]+:\s*/, ""))}</div></details>` : ""}
      <div class="btnRow"><button class="ghost" type="button" id="memRun" ${busy || !sv ? "disabled" : ""}>${busy ? "정리하는 중… (1~3분)" : "지금 정리"}</button></div>
    </div>
    <div class="memGrid">${m.sections.map((sec) => `<section class="panel">${head("", esc(sec), `<span class="sub">${by[sec].length}</span>`)}
      <ul class="list">${by[sec].length ? by[sec].map((f) => `<li><span class="grow">${esc(f.text)}<span class="m">${esc(f.source)}, ${esc(f.updated.slice(5, 10).replace("-", "/"))}</span></span>
        <button class="x" type="button" data-forget="${esc(f.id)}" aria-label="이 기억 지우기" title="지우기">×</button></li>`).join("")
        : '<li class="empty">아직 없어.</li>'}</ul></section>`).join("")}</div>`;
  const run = $("#memRun");
  if (run) run.onclick = async () => {
    const r = await api("/api/memory/run", { method: "POST" });
    if (r.error) flash(r.error);
    loadMemory();
  };
  clearTimeout(memTimer);
  if (busy && !$("#memoryView").hidden) memTimer = setTimeout(loadMemory, 5000);
}
document.addEventListener("click", async (e) => {
  const x = e.target.closest("[data-forget]");
  if (!x) return;
  const li = x.closest("li");
  if (!confirm(`이 기억을 지울까?\n\n${li.querySelector(".grow").firstChild.textContent}`)) return;
  const r = await api("/api/memory/delete", { method: "POST", body: JSON.stringify({ id: x.dataset.forget }) });
  if (r.error) flash(r.error);
  loadMemory();
});

/* ---------- 세컨드 브레인 ---------- */
const brain = { folders: [], dots: [], clusters: [], hover: null, match: null, w: 0, h: 0 };
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const canvas = $("#brain"), ctx = canvas.getContext("2d");
const CY = "86,214,255";

function layoutBrain() {
  const r = canvas.getBoundingClientRect(), dpr = devicePixelRatio || 1;
  if (!r.width) return;
  brain.w = r.width; brain.h = r.height;
  canvas.width = r.width * dpr; canvas.height = r.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cx = r.width / 2, cy = r.height / 2, n = brain.folders.length, unit = Math.min(r.width, r.height);
  const ring = n > 1 ? unit * 0.3 : 0;
  brain.dots = []; brain.clusters = [];
  brain.folders.forEach((f, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const fx = cx + Math.cos(a) * ring, fy = cy + Math.sin(a) * ring;
    const rad = Math.min(unit * 0.17, 26 + Math.sqrt(f.files.length) * 16);
    brain.clusters.push({ name: f.name, x: fx, y: fy, r: rad, count: f.files.length });
    f.files.forEach((file, j) => {
      const t = j * 2.39996, d = rad * 0.86 * Math.sqrt((j + 0.5) / f.files.length);
      brain.dots.push({ file, bx: fx + Math.cos(t) * d, by: fy + Math.sin(t) * d,
        size: 2.6 + Math.min(4, Math.log10(file.size + 10) * 1.1), phase: Math.random() * 6.28 });
    });
  });
}

function drawBrain(time = 0) {
  if (!$("#brainView").hidden && brain.w) {
    const { w, h } = brain, s = reduceMotion ? 0 : time / 1000;
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, 40);
    g.addColorStop(0, `rgba(${CY},.6)`); g.addColorStop(1, `rgba(${CY},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w / 2, h / 2, 40, 0, 7); ctx.fill();
    for (const c of brain.clusters) {
      ctx.strokeStyle = `rgba(${CY},.08)`; ctx.beginPath(); ctx.moveTo(w / 2, h / 2); ctx.lineTo(c.x, c.y); ctx.stroke();
      ctx.strokeStyle = `rgba(${CY},.3)`; ctx.setLineDash([3, 6]); ctx.lineDashOffset = -s * 8;
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r + 10, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "#6f98a9"; ctx.font = "600 12.5px 'Pretendard Variable', sans-serif"; ctx.textAlign = "center";
      ctx.fillText(`${c.name} ${c.count}`, c.x, c.y + c.r + 28);
    }
    for (const d of brain.dots) {
      d.x = d.bx + Math.sin(s * 0.7 + d.phase) * 1.6; d.y = d.by + Math.cos(s * 0.5 + d.phase) * 1.6;
      const dim = brain.match && !brain.match.has(d.file.path), hot = d === brain.hover || (brain.match && !dim);
      ctx.globalAlpha = dim ? 0.18 : 1;
      if (hot) { ctx.fillStyle = `rgba(${CY},.3)`; ctx.beginPath(); ctx.arc(d.x, d.y, d.size + 6, 0, 7); ctx.fill(); }
      ctx.fillStyle = hot ? "#e6fbff" : "#56d6ff"; ctx.beginPath(); ctx.arc(d.x, d.y, d.size, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (!reduceMotion) requestAnimationFrame(drawBrain);
}
const drawOnce = () => { if (reduceMotion) drawBrain(); };

canvas.addEventListener("mousemove", (e) => {
  const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  brain.hover = null;
  let bd = 12;
  for (const d of brain.dots) { const k = Math.hypot(d.x - x, d.y - y); if (k < bd) { bd = k; brain.hover = d; } }
  const tip = $("#tip");
  canvas.style.cursor = brain.hover ? "pointer" : "default";
  if (brain.hover) { tip.hidden = false; tip.textContent = brain.hover.file.title; tip.style.left = brain.hover.x + "px"; tip.style.top = brain.hover.y + "px"; }
  else tip.hidden = true;
  drawOnce();
});
canvas.addEventListener("click", () => { if (brain.hover) openNote(brain.hover.file.path); });

async function openNote(path) {
  const n = await api("/api/note?path=" + encodeURIComponent(path));
  if (n.error) return;
  $("#previewPath").textContent = "notes/" + n.path;
  $("#previewBody").innerHTML = md(n.text);
  $("#preview").hidden = false;
}
$("#previewClose").addEventListener("click", () => { $("#preview").hidden = true; });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("#preview").hidden = true; });

let searchTimer;
$("#brainSearch").addEventListener("input", (e) => {
  clearTimeout(searchTimer);
  const q = e.target.value.trim();
  searchTimer = setTimeout(async () => {
    const hits = $("#hits");
    if (!q) { brain.match = null; hits.hidden = true; drawOnce(); return; }
    const res = await api("/api/search?q=" + encodeURIComponent(q));
    brain.match = new Set(res.map((r) => r.path));
    hits.hidden = false;
    hits.innerHTML = res.length ? res.map((r) => `<li><button type="button" data-note="${esc(r.path)}">${esc(r.title)}<small>${esc(r.snippet)}</small></button></li>`).join("")
      : '<li class="empty" style="padding:8px">찾는 단어가 들어간 노트가 없어요.</li>';
    drawOnce();
  }, 180);
});

/* ---------- 불러오기 ---------- */
async function load() {
  const [d, folders] = await Promise.all([api("/api/dashboard"), api("/api/brain")]);
  renderToday(d.weather); renderCalendar(d.calendar); renderPlan(d.today); renderMemo(d.memos || []); renderSites(d.sites, d.health);
  renderNews(d.ai_news);
  renderHud(d.usage, d.tokens);
  renderHeadlines(d.headlines); renderMarket(d.market); renderSessions(d.sessions); renderSkills(d.skills, d.last_runs); renderMail(d.mail);
  speak(buildVoice(d), !voiceLines.length);
  bootData(d);
  brain.folders = folders;
  $("#brainStat").textContent = `노트 ${folders.reduce((n, f) => n + f.files.length, 0)}개, 폴더 ${folders.length}개. 점 하나가 파일 하나예요.`;
  layoutBrain(); drawOnce();
}

/* ---------- 부팅 연출: 처음 열 때 한 번, 실제 데이터로 점검 기록을 띄운다 ---------- */
const boot = $("#boot");
let bootDone = false;
function bootLog(text, ok = "") {
  if (bootDone) return;
  const li = document.createElement("li");
  li.innerHTML = `<span>${esc(text)}</span><b>${esc(ok)}</b>`;
  $("#bootLog").append(li);
}
function bootEnd() {
  if (bootDone) return;
  bootDone = true;
  boot.classList.add("out");
  document.body.classList.add("live");
  setTimeout(() => boot.remove(), 1400);
}
function bootData(d) {
  if (bootDone) return;
  const u = usageNow.five;
  const steps = [
    ["날씨 연결: " + ((d.weather && d.weather.place) || "평택"), d.weather && d.weather.now ? `${d.weather.now.temp}°` : "대기"],
    ["Claude 사용량", u ? `${100 - u.used}% 남음` : "대기"],
    ["캘린더 동기화", `${((d.calendar || {}).events || []).length}건`],
    ["시장 브리핑", d.market && d.market.updated ? "OK" : "없음"],
    ["프로젝트 건강검진", d.health ? `${d.health.ok}/${d.health.total}` : "대기"],
  ];
  steps.forEach(([t, ok], i) => setTimeout(() => bootLog(t, ok), 500 + i * 220));
  setTimeout(() => { bootLog("준비됐어", ""); setTimeout(bootEnd, 900); }, 500 + steps.length * 220 + 200);
}
if (reduceMotionGlobal || sessionStorage.getItem("sung.booted")) { bootDone = true; boot.remove(); document.body.classList.add("live", "instant"); }
else {
  sessionStorage.setItem("sung.booted", "1");
  boot.addEventListener("click", bootEnd);
  bootLog("sung 깨어나는 중", "");
  api("/api/memory").then((m) => bootLog("기억 불러오기", `${m.facts.length}개`)).catch(() => {});
  setTimeout(bootEnd, 6000); // 서버가 느려도 6초 안에는 화면을 연다
}

tick(); setInterval(tick, 10000);
setInterval(load, 5 * 60 * 1000);   // 5분마다 화면 데이터 새로 읽기
setTimeout(load, 8000);              // 처음 열 때 뒤에서 가져온 날씨·사용량 반영
addEventListener("resize", () => { layoutBrain(); drawOnce(); });
load().then(() => { if (!reduceMotion) requestAnimationFrame(drawBrain); });
