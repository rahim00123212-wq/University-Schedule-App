

const getp = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
const setp = (o, p, v) => { const k = p.split('.'), l = k.pop(), t = k.reduce((a, x) => a?.[x], o); if (t) t[l] = v; };

const PERSIAN_FMT = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-latn');
const g2j = d => PERSIAN_FMT.format(d).match(/\d+/g).map(Number);
window.j2g = function j2g(y, m, d) {
  const t = new Date(y + 621, 2, 21, 12);
  t.setDate(t.getDate() + (m <= 6 ? (m - 1) * 31 : 186 + (m - 7) * 30) + d - 1);
  for (let i = 0; i < 4; i++) {
    const [a, b, c] = g2j(t), k = (y * 372 + m * 31 + d) - (a * 372 + b * 31 + c);
    if (!k) break;
    t.setDate(t.getDate() + (k > 0 ? 1 : -1));
  }
  return t;
}
const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

jalaliDatepicker.startWatch({
  time: true, hasSecond: 'attr', minuteIncrement: 5, zIndex: 9999,
  autoReadOnlyInput: true, showEmptyBtn: true, showTodayBtn: true
});

document.addEventListener('alpine:init', () => {

  Alpine.data('colorPicker', path => ({
    val: '#a77b55', open: false,
    init() {
      this.val = getp(this.$data, path) || this.val;
      const p = new iro.ColorPicker(this.$refs.w, {
        width: 170, color: this.val,
        layout: [{ component: iro.ui.Box }, { component: iro.ui.Slider, options: { sliderType: 'hue' } }]
      });
      p.on('color:change', c => { if (c.hexString !== this.val) { this.val = c.hexString; setp(this.$data, path, c.hexString); } });
      this.$watch(path, v => {
        if (/^#[0-9a-f]{6}$/i.test(v || '') && v.toLowerCase() !== p.color.hexString.toLowerCase()) { this.val = v; p.color.hexString = v; }
      });
    },
    typed(v) { this.val = v; if (/^#[0-9a-f]{6}$/i.test(v)) setp(this.$data, path, v); }
  }));

  Alpine.data('dateField', path => ({
    init() {
      const el = this.$refs.i;
      this.show(getp(this.$data, path));
      this.$watch(path, v => this.show(v));
      el.addEventListener('change', () => {
        const m = el.value.match(/(\d+)\/(\d+)\/(\d+)/);
        setp(this.$data, path, m ? isoOf(j2g(+m[1], +m[2], +m[3])) : '');
      });
    },
    show(v) {
      const el = this.$refs.i;
      if (!v) { el.value = ''; return; }
      const [y, m, d] = g2j(new Date(v + 'T12:00:00'));
      el.value = `${y}/${pad(m)}/${pad(d)}`;
    }
  }));

  Alpine.data('timeField', path => ({
    init() {
      const el = this.$refs.i;
      el.value = getp(this.$data, path) || '';
      this.$watch(path, v => { if (el.value !== v) el.value = v || ''; });
      el.addEventListener('change', () => {
        const m = el.value.match(/(\d+):(\d+)/);
        if (m) setp(this.$data, path, `${pad(+m[1])}:${pad(+m[2])}`);
      });
    }
  }));

  Alpine.directive('count', (el, { expression }, { evaluateLater, effect }) => {
    const get = evaluateLater(expression);
    let cur = 0;
    effect(() => get(v => {
      const to = Number(v) || 0, from = cur, t0 = performance.now();
      const step = t => {
        const k = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - k, 3);
        cur = from + (to - from) * e;
        el.textContent = Math.round(cur).toLocaleString('fa-IR');
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }));
  });
});

document.addEventListener('pointermove', e => {
  const t = e.target.closest && e.target.closest('.glow');
  if (!t) return;
  const r = t.getBoundingClientRect();
  t.style.setProperty('--mx', e.clientX - r.left + 'px');
  t.style.setProperty('--my', e.clientY - r.top + 'px');
});
