let CHART = null;
let SYNC_TIMER = null;
let SYNC_LISTENERS = false;
const SHAMSI_FMT = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'long' });

const DIRTY = 'barname-dirty';
const GH_TOKEN_KEY = 'barname-gh-token';
const GH = (() => {
  const host = location.hostname;
  const parts = location.pathname.split('/').filter(Boolean);
  return {
    owner: host.endsWith('.github.io') ? host.split('.')[0] : '',
    repo: parts[0] || '',
    branch: 'main',
    path: 'data.json'
  };
})();

const coreModule = () => ({
  tab: 'dashboard',
  navs: DATA.NAVS,
  PRI: DATA.PRI,
  STATUSES: DATA.STATUSES,
  TAGS: DATA.TAGS,
  presets: DATA.PRESETS,
  allDays: DATA.ALL_DAYS,
  title: 'برنامه هفتگی دانشگاه',
  days: clone(DATA.DEFAULT_DAYS),
  courses: clone(DATA.DEFAULT_COURSES),
  tasks: DATA.defaultTasks(),
  accent: '#a77b55',
  bg: '#f5f0e7',
  theme: 'auto',
  modal: null,
  toast: '',
  toastType: 'info',
  now: new Date(),
  confirm: null,
  search: '',
  filterStatus: 'all',
  filterPri: 'all',
  filterTag: 'all',
  semester: 'ترم جاری',
  semesters: ['ترم جاری'],
  calYear: null,
  calMonth: null,
  selectedDay: null,
  timer: { running: false, mode: 'focus', left: 25 * 60, total: 25 * 60, focusMin: 25, breakMin: 5, interval: null },
  customTags: [],
  notifEnabled: false,
  aboutOpen: false,
  newTagName: '',
  syncCode: 'data.json',
  syncStatus: 'off',
  _lastText: '',
  _lastSnap: '',
  _expect: '',
  _expectUntil: 0,
  _pushT: null,
  ghToken: localStorage.getItem(GH_TOKEN_KEY) || '',
  ghInput: '',
  ghStatus: '',
  _reminded: null,

  async init() {
    try {
      const s = JSON.parse(localStorage.getItem(DATA.KEY) || 'null');
      if (s && (s.courses || s.tasks || s.title)) this.applyState(s);
    } catch (e) {}

    this.applyTheme();
    this.route();
    this.initCalendar();
    this.loadNotifPref();

    addEventListener('hashchange', () => this.route());
    setInterval(() => { this.now = new Date(); this.checkReminders(); }, 30000);

    ['courses', 'tasks', 'days', 'title', 'accent', 'bg', 'theme', 'semester', 'semesters', 'customTags'].forEach(k =>
      this.$watch(k, () => {
        this.persist();
        if (['accent', 'bg', 'theme'].includes(k)) this.applyTheme();
        this.drawChart();
      })
    );
    this.$watch('tab', () => this.$nextTick(() => this.drawChart()));
    this.$nextTick(() => this.drawChart());
    addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      this._deferredPrompt = e;
    });
    this.startSync();
  },

  normalize() {
    if (!this.semesters?.length) this.semesters = ['ترم جاری'];
    if (!this.semester) this.semester = this.semesters[0];
    if (!this.customTags) this.customTags = [];
    if (!Array.isArray(this.courses)) this.courses = [];
    if (!Array.isArray(this.tasks)) this.tasks = [];
    if (!this.days?.length) this.days = clone(DATA.DEFAULT_DAYS);
    this.tasks.forEach(t => { if (!t.tags) t.tags = []; });
    if (!this.timer) this.timer = { running: false, mode: 'focus', left: 25 * 60, total: 25 * 60, focusMin: 25, breakMin: 5, interval: null };
    if (this.timer.focusMin == null) { this.timer.focusMin = 25; this.timer.breakMin = 5; }
    if (!this.timer.running) {
      this.timer.total = this.timer.focusMin * 60;
      this.timer.left = this.timer.total;
      this.timer.mode = 'focus';
    }
  },

  applyState(obj) {
    const { version, exportedAt, timerFocus, timerBreak, ...rest } = obj;
    Object.assign(this, rest);
    if (timerFocus != null) this.timer.focusMin = timerFocus;
    if (timerBreak != null) this.timer.breakMin = timerBreak;
    this.normalize();
  },

  async loadFromServer() {
    this.ask('داده از سرور بارگذاری شود؟ تغییرات محلی شما پاک خواهد شد.', async () => {
      try {
        const res = await fetch('./data.json?t=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) throw new Error('not found');
        this.applyState(await res.json());
        this.persist();
        this.applyTheme();
        this.drawChart();
        this.notify('داده از سرور بارگذاری شد', 'success');
      } catch (e) {
        this.notify('فایل data.json روی سرور پیدا نشد', 'error');
      }
    });
  },

  persist() {
    try {
      localStorage.setItem(DATA.KEY, JSON.stringify(this.snapshot()));
    } catch (e) {
      this.notify('فضای ذخیره‌سازی پر است؛ پیوست‌ها را کم کنید', 'error');
    }
    this.markDirty();
  },

  markDirty() {
    if (!this.ghToken) return;
    localStorage.setItem(DIRTY, '1');
    clearTimeout(this._pushT);
    this._pushT = setTimeout(() => this.commitData(), 3000);
  },

  snapshot() {
    return {
      title: this.title, days: this.days, courses: this.courses, tasks: this.tasks,
      accent: this.accent, bg: this.bg, theme: this.theme,
      semester: this.semester, semesters: this.semesters, customTags: this.customTags,
      timerFocus: this.timer.focusMin, timerBreak: this.timer.breakMin
    };
  },

  startSync() {
    if (localStorage.getItem(DIRTY) && this.ghToken) this.commitData();
    else this.loadData(true);
    if (SYNC_TIMER) return;
    SYNC_TIMER = setInterval(() => this.loadData(false), 20000);
    addEventListener('focus', () => this.loadData(false));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.loadData(false); });
  },

  async loadData(force) {
    if (!force && localStorage.getItem(DIRTY)) return;
    try {
      const res = await fetch('./data.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const text = await res.text();
      if (this._expect) {
        if (text === this._expect) this._expect = '';
        else if (Date.now() < this._expectUntil) return;
      }
      if (!force && text === this._lastText) return;
      const data = JSON.parse(text);
      this._lastText = text;
      this.applyState(data);
      this._lastSnap = JSON.stringify(this.snapshot());
      this.applyTheme();
      this.drawChart();
      this.syncStatus = 'ok';
      if (!force) this.notify('داده‌ها از data.json به‌روز شد', 'info');
    } catch (e) {
      this.syncStatus = 'error';
    }
  },

  async ghPut(content) {
    const base = `https://api.github.com/repos/${GH.owner}/${GH.repo}/contents/${GH.path}`;
    const headers = { Authorization: 'Bearer ' + this.ghToken, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    const bytes = new TextEncoder().encode(content);
    let bin = '';
    bytes.forEach(b => { bin += String.fromCharCode(b); });
    const b64 = btoa(bin);
    for (let attempt = 0; attempt < 3; attempt++) {
      const g = await fetch(base + '?ref=' + GH.branch, { headers, cache: 'no-store' });
      if (!g.ok) throw new Error('خطا ' + g.status);
      const { sha } = await g.json();
      const p = await fetch(base, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'update schedule', content: b64, sha, branch: GH.branch })
      });
      if (p.ok) return;
      if (p.status !== 409 && p.status !== 422) throw new Error('خطا ' + p.status);
    }
    throw new Error('تداخل در ذخیره');
  },

  async commitData() {
    if (!this.ghToken || !GH.owner || !GH.repo) return;
    const snap = this.snapshot();
    const cur = JSON.stringify(snap);
    if (cur === this._lastSnap) { localStorage.removeItem(DIRTY); return; }
    this.ghStatus = 'saving';
    const body = JSON.stringify({ version: DATA.VERSION, exportedAt: new Date().toISOString(), ...snap }, null, 2) + '\n';
    try {
      await this.ghPut(body);
      this._lastSnap = cur;
      this._expect = body;
      this._expectUntil = Date.now() + 120000;
      if (JSON.stringify(this.snapshot()) === cur) localStorage.removeItem(DIRTY);
      this.ghStatus = 'saved';
    } catch (e) {
      this.ghStatus = 'error:' + e.message;
      clearTimeout(this._pushT);
      this._pushT = setTimeout(() => this.commitData(), 30000);
    }
  },

  saveGhToken() {
    const t = (this.ghInput || '').trim();
    if (!t) return this.notify('توکن را وارد کنید', 'error');
    localStorage.setItem(GH_TOKEN_KEY, t);
    this.ghToken = t;
    this.ghInput = '';
    this.notify('ذخیره‌ی خودکار فعال شد', 'success');
  },
  clearGhToken() {
    this.ask('توکن حذف شود؟ دیگر تغییرات در data.json ثبت نمی‌شود.', () => {
      localStorage.removeItem(GH_TOKEN_KEY);
      localStorage.removeItem(DIRTY);
      this.ghToken = '';
      this.notify('توکن حذف شد', 'info');
    });
  },

  get syncLabel() {
    if (this.ghStatus === 'saving') return 'در حال ذخیره در data.json…';
    if (this.ghStatus === 'saved') return 'آخرین تغییر در data.json ذخیره شد';
    if (this.ghStatus.startsWith('error')) return 'ذخیره نشد: ' + this.ghStatus.slice(6) + ' (دوباره تلاش می‌شود)';
    return { ok: 'داده از data.json بارگذاری شد', error: 'فایل data.json خوانده نشد' }[this.syncStatus] || '';
  },

  route() {
    const h = location.hash.slice(1);
    if (this.navs.some(n => n.id === h)) this.tab = h;
  },
  go(t) {
    location.hash = t;
    this.tab = t;
    scrollTo({ top: 0, behavior: 'smooth' });
  },
  fab() {
    if (this.tab === 'tasks' || this.tab === 'calendar') this.openTask();
    else this.openCourse();
  },

  applyTheme() {
    const r = document.documentElement;
    const dark = this.theme === 'dark' || (this.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    this.theme === 'auto' ? r.removeAttribute('data-theme') : r.setAttribute('data-theme', this.theme);
    r.style.setProperty('--accent', this.accent);
    dark ? r.style.removeProperty('--bg') : r.style.setProperty('--bg', this.bg);
  },

  fa(n) { return Number(n).toLocaleString('fa-IR'); },
  get shamsi() {
    return SHAMSI_FMT.format(this.now);
  },
  get todayName() {
    return ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'][this.now.getDay()];
  },
  get totalMinutes() {
    return this.courses.reduce((s, c) => s + this.dur(c), 0);
  },
  get conflicts() {
    return this.courses.filter(c => this.clash(c)).length;
  },
  get openTasks() {
    return this.tasks.filter(t => t.status !== 'done');
  },
  get missingDays() {
    return this.allDays.filter(d => !this.days.includes(d));
  },
  notify(m, type = 'info') {
    this.toast = m;
    this.toastType = type;
    clearTimeout(this._t);
    this._t = setTimeout(() => (this.toast = ''), 2800);
  },

  ask(msg, onYes) {
    this.confirm = { msg, onYes };
  },
  doConfirm() {
    if (this.confirm?.onYes) this.confirm.onYes();
    this.confirm = null;
  },

  drawChart() {
    if (this.tab !== 'dashboard' || !window.Chart || !this.$refs.cv) return;
    const cs = getComputedStyle(document.documentElement);
    const accent = cs.getPropertyValue('--accent').trim();
    const muted = cs.getPropertyValue('--muted').trim();
    const values = this.days.map(d => Math.round(this.byDay(d).reduce((s, c) => s + this.dur(c), 0) / 6) / 10);
    if (CHART && CHART.canvas === this.$refs.cv) {
      CHART.data.labels = [...this.days];
      CHART.data.datasets[0].data = values;
      CHART.data.datasets[0].backgroundColor = accent;
      CHART.options.scales.x.ticks.color = muted;
      CHART.options.scales.y.ticks.color = muted;
      CHART.update('none');
      return;
    }
    if (CHART) CHART.destroy();
    CHART = new Chart(this.$refs.cv, {
      type: 'bar',
      data: {
        labels: [...this.days],
        datasets: [{ data: values, backgroundColor: accent, borderRadius: 10 }]
      },
      options: {
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        animation: { duration: 500 },
        scales: {
          x: { ticks: { color: muted }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { color: muted }, border: { display: false } }
        }
      }
    });
  },

  download(name, txt, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([txt], { type }));
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  },
  exportCSV() {
    const r = [['درس', 'روز', 'استاد', 'شروع', 'پایان', 'کد کلاس', 'توضیحات'], ...this.courses.map(c => [c.name, c.day, c.teacher, c.start, c.end, c.code, c.notes])];
    this.download('barname.csv', '\uFEFF' + r.map(x => x.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\n'), 'text/csv;charset=utf-8');
    this.notify('فایل CSV آماده شد', 'success');
  },
  exportJSON() {
    const payload = { version: DATA.VERSION, exportedAt: new Date().toISOString(), ...this.snapshot() };
    this.download('data.json', JSON.stringify(payload, null, 2), 'application/json');
    this.notify('فایل data.json آماده شد — آن را در ریشه سایت آپلود کنید', 'success');
  },
  importJSON(e) {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        this.applyState(JSON.parse(r.result));
        this.notify('بازیابی با موفقیت انجام شد', 'success');
      } catch (x) {
        this.notify('فایل نامعتبر است', 'error');
      }
    };
    r.readAsText(f);
    e.target.value = '';
  },
  reset() {
    this.ask('همه‌چیز به حالت اولیه برگردد؟ این عمل غیرقابل بازگشت است.', () => {
      Object.assign(this, {
        title: 'برنامه هفتگی دانشگاه',
        days: clone(DATA.DEFAULT_DAYS),
        courses: clone(DATA.DEFAULT_COURSES),
        tasks: DATA.defaultTasks(),
        accent: '#a77b55', bg: '#f5f0e7', theme: 'auto',
        semester: 'ترم جاری', semesters: ['ترم جاری']
      });
      this.notify('بازنشانی شد', 'success');
    });
  },

  addSemester() {
    const name = prompt('نام ترم جدید (مثلاً پاییز ۱۴۰۵):');
    if (!name || !name.trim()) return;
    const n = name.trim();
    if (this.semesters.includes(n)) return this.notify('این ترم از قبل وجود دارد', 'error');
    this.semesters.push(n);
    this.semester = n;
    this.notify('ترم جدید اضافه شد', 'success');
  },
  switchSemester(name) {
    this.semester = name;
    this.notify('ترم «' + name + '» فعال شد', 'info');
  },
  renameSemester(oldName) {
    const n = (prompt('نام جدید ترم:', oldName) || '').trim();
    if (!n || n === oldName) return;
    if (this.semesters.includes(n)) return this.notify('این نام از قبل وجود دارد', 'error');
    this.semesters = this.semesters.map(s => s === oldName ? n : s);
    if (this.semester === oldName) this.semester = n;
    this.notify('نام ترم تغییر کرد', 'success');
  },
  removeSemester(name) {
    if (this.semesters.length <= 1) return this.notify('حداقل یک ترم باید وجود داشته باشد', 'error');
    this.ask('ترم «' + name + '» حذف شود؟', () => {
      this.semesters = this.semesters.filter(s => s !== name);
      if (this.semester === name) this.semester = this.semesters[0];
      this.notify('ترم حذف شد', 'success');
    });
  },
  get allTags() {
    const base = this.TAGS || [];
    const custom = (this.customTags || []).map(n => ({ id: 'c:' + n, n, c: '#6b7280', custom: true }));
    return [...base, ...custom];
  },
  addCustomTag() {
    const n = (this.newTagName || '').trim();
    if (!n) return;
    if (this.customTags.includes(n) || this.TAGS.some(t => t.n === n)) return this.notify('این برچسب از قبل وجود دارد', 'error');
    this.customTags.push(n);
    this.newTagName = '';
    this.notify('برچسب اضافه شد', 'success');
  },
  removeCustomTag(name) {
    this.customTags = this.customTags.filter(t => t !== name);
    this.tasks.forEach(t => {
      if (t.tags) t.tags = t.tags.filter(x => x !== 'c:' + name);
    });
    this.notify('برچسب حذف شد', 'success');
  },

  initCalendar() {
    const parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-latn', { year: 'numeric', month: 'numeric' }).formatToParts(this.now);
    this.calYear = +parts.find(p => p.type === 'year').value;
    this.calMonth = +parts.find(p => p.type === 'month').value;
    this.selectedDay = this.now.toISOString().slice(0, 10);
  },
  calPrev() {
    this.calMonth--;
    if (this.calMonth < 1) { this.calMonth = 12; this.calYear--; }
  },
  calNext() {
    this.calMonth++;
    if (this.calMonth > 12) { this.calMonth = 1; this.calYear++; }
  },
  calGoToday() {
    this.initCalendar();
  },
  selectDay(cell) {
    if (cell.empty || !cell.iso) return;
    this.selectedDay = cell.iso;
  },
  openTaskForDay() {
    this.openTask(this.selectedDay || undefined);
  },
  get calTitle() {
    const months = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
    return (months[this.calMonth - 1] || '') + ' ' + this.fa(this.calYear);
  },
  get selectedDayLabel() {
    if (!this.selectedDay) return 'روز را انتخاب کنید';
    try {
      const d = new Date(this.selectedDay + 'T12:00:00');
      return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
    } catch {
      return this.selectedDay;
    }
  },
  get selectedDayTasks() {
    if (!this.selectedDay) return [];
    return this.tasks
      .filter(t => t.due === this.selectedDay)
      .slice()
      .sort((a, b) => (b.pri || 0) - (a.pri || 0));
  },
  get calDays() {
    const daysInMonth = this.calMonth <= 6 ? 31 : this.calMonth <= 11 ? 30 : 29;
    let startWeekday = 0;
    if (window.j2g) {
      const first = window.j2g(this.calYear, this.calMonth, 1);
      startWeekday = (first.getDay() + 1) % 7;
    }
    const todayIso = this.now.toISOString().slice(0, 10);
    const cells = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ empty: true, d: null, tasks: [] });
    for (let d = 1; d <= daysInMonth; d++) {
      let iso = null;
      if (window.j2g) iso = window.j2g(this.calYear, this.calMonth, d).toISOString().slice(0, 10);
      const dayTasks = iso ? this.tasks.filter(t => t.due === iso) : [];
      cells.push({ empty: false, d, iso, tasks: dayTasks, isToday: iso === todayIso });
    }
    return cells;
  },

  startTimer() {
    if (this.timer.running) return;
    this.timer.running = true;
    this.timer.interval = setInterval(() => {
      if (this.timer.left <= 0) {
        this.stopTimer();
        this.notify(this.timer.mode === 'focus' ? 'زمان تمرکز تمام شد! استراحت کنید ☕' : 'استراحت تمام شد 💪', 'success');
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification('برنامه هفتگی', { body: this.timer.mode === 'focus' ? 'زمان تمرکز تمام شد' : 'استراحت تمام شد' });
        }
        return;
      }
      this.timer.left--;
    }, 1000);
  },
  stopTimer() {
    this.timer.running = false;
    clearInterval(this.timer.interval);
  },
  resetTimer(mode = 'focus') {
    this.stopTimer();
    this.timer.mode = mode;
    const mins = mode === 'focus' ? (this.timer.focusMin || 25) : (this.timer.breakMin || 5);
    this.timer.total = Math.max(1, mins) * 60;
    this.timer.left = this.timer.total;
  },
  applyCustomTimer() {
    this.timer.focusMin = Math.max(1, Math.min(180, +this.timer.focusMin || 25));
    this.timer.breakMin = Math.max(1, Math.min(60, +this.timer.breakMin || 5));
    this.resetTimer(this.timer.mode);
    this.persist();
    this.notify('زمان تایمر ذخیره شد', 'success');
  },
  get timerDisplay() {
    const m = Math.floor(this.timer.left / 60);
    const s = this.timer.left % 60;
    return pad(m) + ':' + pad(s);
  },
  get timerProgress() {
    return ((this.timer.total - this.timer.left) / this.timer.total) * 100;
  },

  loadNotifPref() {
    this.notifEnabled = !!localStorage.getItem('barname-notif');
  },
  async toggleNotif() {
    if (!('Notification' in window)) return this.notify('مرورگر شما از اعلان پشتیبانی نمی‌کند', 'error');
    if (Notification.permission === 'granted') {
      this.notifEnabled = !this.notifEnabled;
      localStorage.setItem('barname-notif', this.notifEnabled ? '1' : '');
      this.notify(this.notifEnabled ? 'اعلان‌ها فعال شد' : 'اعلان‌ها غیرفعال شد', 'info');
      return;
    }
    if (Notification.permission === 'denied') return this.notify('دسترسی اعلان مسدود شده است', 'error');
    const p = await Notification.requestPermission();
    if (p === 'granted') {
      this.notifEnabled = true;
      localStorage.setItem('barname-notif', '1');
      this.notify('اعلان‌ها فعال شد', 'success');
    }
  },
  checkReminders() {
    if (!this.notifEnabled || !('Notification' in window) || Notification.permission !== 'granted') return;
    if (!this._reminded) this._reminded = new Set();
    const today = this.now.toISOString().slice(0, 10);
    this.openTasks.forEach(t => {
      if (t.due === today && !this._reminded.has(t.id)) {
        new Notification('موعد تکلیف امروز', { body: t.title });
        this._reminded.add(t.id);
      }
    });
  },

  async installPWA() {
    if (!this._deferredPrompt) return this.notify('نصب در حال حاضر در دسترس نیست', 'info');
    this._deferredPrompt.prompt();
    const { outcome } = await this._deferredPrompt.userChoice;
    this._deferredPrompt = null;
    if (outcome === 'accepted') this.notify('برنامه نصب شد 🎉', 'success');
  }
});

document.addEventListener('alpine:init', () => {
  Alpine.data('app', () => merge(coreModule(), scheduleModule(), tasksModule()));
});
