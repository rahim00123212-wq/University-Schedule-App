
window.scheduleModule = () => ({
  form: {}, editing: null,

  tm: t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; },
  dur(c) { return Math.max(0, this.tm(c.end) - this.tm(c.start)); },
  byDay(d) { return this.courses.filter(c => c.day === d); },
  clash(c) { return this.courses.some(o => o.id !== c.id && o.day === c.day && this.tm(o.start) < this.tm(c.end) && this.tm(c.start) < this.tm(o.end)); },
  state(c) {
    const n = this.now.getHours() * 60 + this.now.getMinutes();
    return n >= this.tm(c.start) && n < this.tm(c.end) ? 'در حال برگزاری' : n < this.tm(c.start) ? 'بعدی' : '';
  },
  regroup() { this.courses = this.days.flatMap(d => this.byDay(d)); },

  sortableCourses(el) {
    Sortable.create(el, {
      group: 'courses', animation: 250, easing: 'cubic-bezier(.2,.8,.2,1)',
      ghostClass: 'sortable-ghost', chosenClass: 'sortable-chosen', dragClass: 'sortable-drag',
      delay: 130, delayOnTouchOnly: true, onEnd: e => this.courseMoved(e)
    });
  },
  courseMoved({ item, from, to, oldIndex, newIndex }) {
    to.removeChild(item); from.insertBefore(item, from.children[oldIndex] || null);
    const id = +item.dataset.id, day = to.dataset.day, c = this.courses.find(x => x.id === id);
    if (!c) return;
    const rest = this.courses.filter(x => x.id !== id), list = rest.filter(x => x.day === day), was = c.day;
    list.splice(newIndex, 0, c); c.day = day;
    this.courses = this.days.flatMap(d => d === day ? list : rest.filter(x => x.day === d));
    if (was !== day) this.notify('به ' + day + ' منتقل شد', 'success');
  },
  sortTime() {
    this.courses = this.days.flatMap(d => this.byDay(d).sort((a, b) => this.tm(a.start) - this.tm(b.start)));
    this.notify('بر اساس ساعت مرتب شد', 'success');
  },

  openCourse(day) {
    this.editing = null;
    this.form = { name: '', day: day || this.days[0], teacher: '', start: '08:00', end: '10:00', code: '', color: '#c6a27e', notes: '' };
    this.modal = 'course';
  },
  editCourse(c) { this.editing = c.id; this.form = clone(c); this.modal = 'course'; },
  saveCourse() {
    if (this.form.end <= this.form.start) return this.notify('ساعت پایان باید بعد از شروع باشد', 'error');
    if (!this.form.name.trim()) return this.notify('نام کلاس الزامی است', 'error');
    const d = { ...this.form, name: this.form.name.trim() };
    if (this.editing) this.courses = this.courses.map(c => c.id === this.editing ? { ...d, id: c.id } : c);
    else this.courses.push({ ...d, id: Date.now() });
    this.regroup(); this.modal = null; this.notify('ذخیره شد', 'success');
  },
  removeCourse(id) {
    this.ask('این کلاس حذف شود؟', () => {
      this.courses = this.courses.filter(c => c.id !== id);
      this.notify('حذف شد', 'success');
    });
  },

  addDay(name) {
    const n = (name || prompt('نام روز جدید:') || '').trim();
    if (n && !this.days.includes(n)) this.days.push(n);
  },
  renameDays(v) {
    const names = v.split(/[،,]/).map(x => x.trim()).filter(Boolean);
    if (!names.length) return;
    const old = [...this.days]; this.days = names;
    this.courses.forEach(c => { if (!names.includes(c.day)) c.day = names[Math.min(Math.max(old.indexOf(c.day), 0), names.length - 1)]; });
    this.regroup();
  }
});
