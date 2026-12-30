const $ = s => document.querySelector(s), app = $("#app");
const AR = n => Number(n).toLocaleString("ar-EG");
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const store = {
  get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
// ينقل العرض إلى بداية منطقة الاختبار نفسها بدل القفز إلى أعلى الصفحة
const focusApp = () => requestAnimationFrame(() => {
  const el = document.querySelector("#app");
  if (!el) return;
  const head = document.querySelector(".masthead");
  const off = head ? head.getBoundingClientRect().height : 0;
  const y = el.getBoundingClientRect().top + window.scrollY - off - 8;
  window.scrollTo(0, Math.max(0, y));
});
const NS = "tech11:";
let unit = 1, roster = null;

async function api(body) {
  // نص عادي لتجنب طلب CORS المسبق الذي لا يدعمه Apps Script
  const r = await fetch(API_URL, { method: "POST", body: JSON.stringify(body) });
  const d = await r.json();
  if (d.error) throw new Error(d.error);
  return d;
}
const errorText = e => /[\u0600-\u06FF]/.test(e.message) ? e.message : "تعذّر الاتصال. تأكد من الإنترنت وحاول مرة أخرى.";

function home() {
  const list = QUIZZES.filter(q => q.unit === unit);
  const unitName = unit === 1 ? "قواعد البيانات وبرمجتها" : "تطبيقات الأجهزة الذكية";
  const total = list.reduce((s, q) => s + q.questions.length, 0);
  const UNIT_GLYPH = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5v17M3.5 12h17M6.6 6.6l10.8 10.8M17.4 6.6 6.6 17.4"/></svg>`;
  const row = (q, i) => {
    const m = q.title.match(/^([٠-٩]+-[٠-٩]+):\s*(.+)$/);
    const code = m ? m[1] : "";
    const name = m ? m[2] : q.title;
    const badge = code ? `<span class="row-code">${esc(code)}</span>` : `<span class="row-code row-code--unit">${UNIT_GLYPH}</span>`;
    return `<button data-q="${q.id}" class="row${q.isUnit ? " row--unit" : ""}" style="--i:${i}">
      ${badge}
      <span class="row-main"><span class="row-text">${esc(name)}</span><span class="count">${AR(q.questions.length)} سؤالاً</span></span>
      <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
    </button>`;
  };
  app.innerHTML = `<div class="segmented" role="tablist" aria-label="اختيار الوحدة" data-active="${unit}">${[1,2].map(u => `<button data-u="${u}" role="tab" aria-pressed="${u===unit}">${u===1?"الوحدة الأولى":"الوحدة الثانية"}</button>`).join("")}</div>
  <div class="unit-head"><div><p class="section-kicker">اختر درساً للبدء</p><h2><svg class="tick-glyph" viewBox="0 0 26 12" aria-hidden="true"><path d="M1 10.5h24M6 10.5V5.5M13 10.5V3M20 10.5V7.5"/></svg>${unitName}</h2><p class="unit-meta-line">${AR(list.length)} اختبارات · ${AR(total)} سؤالاً</p></div><span class="chip">ثلاث محاولات لكل اختبار</span></div>
  <div class="list">${list.map(row).join("")}</div>`;
  app.querySelectorAll("[data-u]").forEach(b => b.onclick = () => { unit = +b.dataset.u; home(); });
  app.querySelectorAll("[data-q]").forEach(b => b.onclick = () => login(QUIZZES.find(q => q.id === b.dataset.q)));
}

async function login(quiz) {
  focusApp();
  app.innerHTML = `<div class="card login-card"><p class="who">جارٍ التحميل…</p></div>`;
  try { roster = roster || (await api({ action: "roster" })).students; }
  catch (e) { roster = {}; }
  const me = store.get(NS + "me") || {};
  const sections = Object.keys(roster || {});
  const names = Object.values(roster || {}).flat();
  app.innerHTML = `<div class="card login-card">
  <div class="card-head"><span class="pill">${AR(quiz.questions.length)} سؤالاً</span><span class="pill pill--amber">ثلاث محاولات</span></div>
  <p class="eyebrow">بيانات الطالب</p>
  <h2>${esc(quiz.title)}</h2>
  <p class="who">اكتب اسمك الرباعي، والشعبة إن أردت (اختيارية).</p>
  <div class="fields">
  <label class="field">الشعبة <span class="opt-tag">اختياري</span><input id="sec" list="seclist" autocomplete="off" placeholder="مثال: أ" value="${esc(me.section || "")}"><datalist id="seclist">${sections.map(x => `<option value="${esc(x)}">`).join("")}</datalist></label>
  <label class="field">الاسم الرباعي<input id="name" list="namelist" autocomplete="name" placeholder="مثال: محمد أحمد علي سالم" value="${esc(me.name || "")}"><datalist id="namelist">${names.map(x => `<option value="${esc(x)}">`).join("")}</datalist></label>
  </div>
  <p class="msg" id="msg" role="alert"></p>
  <div class="actions"><button class="btn main" id="go">ابدأ الاختبار</button><button class="btn" id="back">رجوع</button></div></div>`;
  $("#back").onclick = home;
  $("#go").onclick = async () => {
    const who = { section: $("#sec").value.trim().replace(/\s+/g, " "), name: $("#name").value.trim().replace(/\s+/g, " ") };
    if (who.name.length < 5) return $("#msg").textContent = "اكتب اسمك الرباعي كاملاً (٥ أحرف على الأقل). الشعبة اختيارية.";
    $("#go").disabled = true; $("#msg").textContent = "";
    try {
      const s = await api({ action: "start", quiz: quiz.id, ...who });
      if (s.used >= 3) { $("#msg").textContent = `استخدمت المحاولات الثلاث. أعلى علامة لك: ${AR(s.best)} من ${AR(quiz.questions.length)}`; return; }
      store.set(NS + "me", who);
      take(quiz, who, s.used + 1);
    } catch (e) { $("#msg").textContent = errorText(e); }
    finally { const b = $("#go"); if (b) b.disabled = false; }
  };
}

function take(quiz, who, attempt) {
  const key = [NS + "draft", quiz.id, who.section, who.name, attempt].join("|");
  let d = store.get(key);
  if (!d || !Array.isArray(d.answers) || d.answers.length !== quiz.questions.length) {
    d = { answers: quiz.questions.map(() => -1), id: Date.now() + "-" + Math.random().toString(36).slice(2) };
  }
  const n = quiz.questions.length, L = ["أ","ب","جـ","د"];
  app.innerHTML = `<div class="quiz-head"><p class="eyebrow">المحاولة ${AR(attempt)} من ٣</p><h2>${esc(quiz.title)}</h2><p class="who">${esc(who.name)}${who.section ? " · شعبة " + esc(who.section) : ""}</p></div>
  <div class="bar"><div class="bar-top"><span id="count"></span><span class="bar-hint">تقدّمك في الاختبار</span></div><progress id="prog" max="${n}" value="0"></progress></div>
  <div class="questions">${quiz.questions.map((q, i) => `<fieldset style="--i:${Math.min(i,5)}"><legend><span class="q-num">${AR(i+1)}</span>${q.q}</legend>${q.img ? `<div class="qfig"><img src="${q.img}" alt="شكل السؤال" loading="lazy"></div>` : ""}<div class="opts">${q.o.map((o, j) => `<label><input type="radio" name="q${i}" value="${j}" ${d.answers[i]===j?"checked":""}><span>${L[j]}) ${o}</span></label>`).join("")}</div></fieldset>`).join("")}</div>
  <p class="msg" id="msg" role="alert"></p>
  <div class="actions"><button class="btn main" id="send">سلّم الاختبار</button><button class="btn" id="back">خروج</button></div>`;
  focusApp();
  let confirmed = false;
  const update = () => { const c = d.answers.filter(a => a >= 0).length; $("#count").textContent = `أجبت ${AR(c)} من ${AR(n)}`; $("#prog").value = c; store.set(key, d); };
  app.querySelectorAll("input").forEach(el => el.onchange = () => { d.answers[+el.name.slice(1)] = +el.value; confirmed = false; $("#send").textContent = "سلّم الاختبار"; const m = $("#msg"); if (m) m.textContent = ""; update(); });
  update();
  $("#back").onclick = home;
  $("#send").onclick = async () => {
    const left = d.answers.filter(a => a < 0).length;
    if (!confirmed) { confirmed = true; $("#msg").textContent = left ? `بقي ${AR(left)} دون إجابة.` : ""; $("#send").textContent = "تأكيد التسليم"; return; }
    $("#send").disabled = true; $("#msg").textContent = "جارٍ التسليم…";
    try {
      const r = await api({ action: "submit", quiz: quiz.id, answers: d.answers, id: d.id, ...who });
      try { localStorage.removeItem(key); } catch {}
      result(quiz, d.answers, r);
    } catch (e) { $("#msg").textContent = errorText(e); $("#send").disabled = false; }
  };
}

function countUp(el, to, ms) {
  if (!el) return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = AR(to); return; }
  const t0 = performance.now();
  const tick = now => {
    const p = Math.min(1, (now - t0) / ms);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = AR(Math.round(to * eased));
    if (p < 1) requestAnimationFrame(tick); else el.textContent = AR(to);
  };
  requestAnimationFrame(tick);
}

function result(quiz, answers, r) {
  const L = ["أ","ب","جـ","د"];
  const wrong = Array.isArray(r.wrong) ? r.wrong : [];
  app.innerHTML = `<div class="card result-card"><p class="eyebrow">نتيجتك</p><p class="score-label">${esc(quiz.title)}</p><div class="score"><span id="scoreNum">٠</span><small> / ${AR(r.total)}</small></div>
  <div class="score-bar"><span id="scoreBar"></span></div>
  <p class="result-note">${r.correct ? "هذه نتيجتك. اضغط «إظهار الأخطاء» لمراجعة الأسئلة التي أخطأت فيها مع الإجابات الصحيحة." : `تم حفظ علامتك (المحاولة ${AR(r.attempt)} من ${AR(r.max)}). اضغط «إظهار الأخطاء» لمراجعة أسئلتك؛ وتظهر الإجابات الصحيحة بعد المحاولة الثالثة.`}</p>
  <div class="actions">${wrong.length ? `<button class="btn main" id="showErr">إظهار الأخطاء (${AR(wrong.length)})</button>` : ""}<button class="btn" id="back">العودة للاختبارات</button></div>
  <div id="errBox"></div></div>`;
  $("#back").onclick = home;
  focusApp();
  countUp($("#scoreNum"), r.score, 700);
  requestAnimationFrame(() => { const b = $("#scoreBar"); if (b) b.style.width = (r.total ? Math.round(r.score / r.total * 100) : 0) + "%"; });
  const btn = $("#showErr");
  if (btn) btn.onclick = () => {
    const box = $("#errBox");
    if (box.dataset.open === "1") { box.innerHTML = ""; box.dataset.open = "0"; btn.textContent = `إظهار الأخطاء (${AR(wrong.length)})`; return; }
    box.dataset.open = "1";
    btn.textContent = "إخفاء الأخطاء";
    const head = r.correct ? "مراجعة الأخطاء مع الإجابات الصحيحة" : "مراجعة الأخطاء";
    box.innerHTML = `<p class="review-head">${head}</p><div class="questions">` + wrong.map(i => {
      const q = quiz.questions[i];
      return `<fieldset><legend><span class="q-num">${AR(i+1)}</span>${q.q}</legend>${q.img ? `<div class="qfig"><img src="${q.img}" alt="شكل السؤال" loading="lazy"></div>` : ""}<div class="opts">${q.o.map((o, j) => {
        const ok = r.correct ? j === r.correct[i] : false;
        const mine = j === answers[i];
        return `<label class="${ok ? "ok" : mine ? "no" : ""}"><span>${L[j]}) ${o}${ok ? " ✓" : mine ? " ✗ (إجابتك)" : ""}</span></label>`;
      }).join("")}</div></fieldset>`;
    }).join("") + `</div>`;
    box.scrollIntoView({ behavior: "smooth", block: "start" });
  };
}
home();
