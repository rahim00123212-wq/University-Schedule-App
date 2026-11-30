
(function () {
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-6 h-6">${p}</svg>`;
  const iso = off => { const d = new Date(); d.setDate(d.getDate() + off); return d.toISOString().slice(0, 10); };

  window.DATA = {
    KEY: 'barname-v3',
    VERSION: '3.0.0',
    ALL_DAYS: ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'],
    DEFAULT_DAYS: ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه'],

    NAVS: [
      { id: 'dashboard', t: 'داشبورد', i: svg('<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>') },
      { id: 'schedule', t: 'برنامه', i: svg('<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 10h18"/>') },
      { id: 'calendar', t: 'تقویم', i: svg('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>') },
      { id: 'tasks', t: 'تکالیف', i: svg('<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>') },
      { id: 'settings', t: 'تنظیمات', i: svg('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>') }
    ],

    PRI: [
      { n: 'معمولی', c: '#9aa5b1' },
      { n: 'مهم', c: '#f0b429' },
      { n: 'فوری', c: '#ef5b5b' }
    ],
    STATUSES: [['todo', 'در انتظار'], ['doing', 'در حال انجام'], ['done', 'انجام‌شده']],
    TAGS: [
      { id: 'exam', n: 'امتحان', c: '#ef5b5b' },
      { id: 'project', n: 'پروژه', c: '#7c5cd6' },
      { id: 'hw', n: 'تمرین', c: '#2f7fd1' },
      { id: 'study', n: 'مطالعه', c: '#3f8a6a' },
      { id: 'lab', n: 'آزمایشگاه', c: '#c2415d' }
    ],

    PRESETS: [
      ['قهوه‌ای', '#a77b55', '#f5f0e7'],
      ['اقیانوس', '#2f7fd1', '#eef4fb'],
      ['جنگل', '#3f8a6a', '#eef5ef'],
      ['گیلاس', '#c2415d', '#fbeff1'],
      ['بنفش', '#7c5cd6', '#f3f0fb']
    ],

    DEFAULT_COURSES: [
      { id: 1, name: 'زبان فارسی (پیش‌نیاز دانشگاهی)', day: 'شنبه', teacher: '', start: '08:00', end: '10:00', code: '', color: '#c6a27e', notes: '' },
      { id: 2, name: 'ریاضیات پایه (پیش‌نیاز دانشگاهی)', day: 'شنبه', teacher: '', start: '17:00', end: '19:00', code: '', color: '#d2b48c', notes: '' },
      { id: 3, name: 'ریاضی عمومی ۱', day: 'دوشنبه', teacher: '', start: '09:00', end: '12:00', code: '', color: '#b8a0bd', notes: '' },
      { id: 4, name: 'فیزیک ۱', day: 'دوشنبه', teacher: '', start: '16:00', end: '19:00', code: '', color: '#9eb7ad', notes: '' },
      { id: 5, name: 'فیزیک مکانیک (پیش‌نیاز دانشگاهی)', day: 'سه‌شنبه', teacher: '', start: '17:00', end: '19:00', code: '', color: '#d5a28e', notes: '' },
      { id: 6, name: 'مبانی کامپیوتر و برنامه‌سازی', day: 'چهارشنبه', teacher: '', start: '08:00', end: '11:00', code: '', color: '#9eafc8', notes: '' },
      { id: 7, name: 'زبان انگلیسی پیش‌دانشگاهی ـ ترکیبی', day: 'چهارشنبه', teacher: '', start: '14:00', end: '16:00', code: '', color: '#c2b58c', notes: '' }
    ],

    defaultTasks: () => [
      { id: 101, title: 'تمرین سری اول ریاضی', desc: 'مسائل فصل ۱ تا ۳ را حل کنم و برای استاد بفرستم.', status: 'todo', pri: 1, due: iso(3), course: 3, tags: ['hw'], files: [] },
      { id: 102, title: 'گزارش آزمایشگاه فیزیک', desc: 'نمودارها و جدول داده‌ها را کامل کنم.', status: 'doing', pri: 2, due: iso(1), course: 4, tags: ['lab', 'project'], files: [] },
      { id: 103, title: 'مرور جزوه برنامه‌سازی', desc: '', status: 'done', pri: 0, due: iso(-1), course: 6, tags: ['study'], files: [] }
    ]
  };

  window.clone = o => JSON.parse(JSON.stringify(o));
  window.pad = n => String(n).padStart(2, '0');
  window.merge = (...o) => o.reduce((t, x) => Object.defineProperties(t, Object.getOwnPropertyDescriptors(x)), {});
})();
