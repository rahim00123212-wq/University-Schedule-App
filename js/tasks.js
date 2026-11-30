
window.tasksModule = () => ({
  tf: {}, tEditing: null, lk: { name: '', url: '' },

  tasksOf(s) {
    return this.filteredTasks.filter(t => t.status === s);
  },
  get filteredTasks() {
    let list = this.tasks;
    if (this.search) {
      const q = this.search.trim().toLowerCase();
      list = list.filter(t =>
        (t.title || '').toLowerCase().includes(q) ||
        (t.desc || '').toLowerCase().includes(q) ||
        (this.courseOf(t)?.name || '').toLowerCase().includes(q)
      );
    }
    if (this.filterStatus !== 'all') list = list.filter(t => t.status === this.filterStatus);
    if (this.filterPri !== 'all') list = list.filter(t => t.pri === +this.filterPri);
    if (this.filterTag !== 'all') list = list.filter(t => (t.tags || []).includes(this.filterTag));
    return list;
  },
  get progress() {
    return this.tasks.length ? Math.round(this.tasks.filter(t => t.status === 'done').length / this.tasks.length * 100) : 0;
  },
  courseOf(t) { return this.courses.find(c => c.id === t.course); },
  tagOf(id) {
    if (!id) return null;
    if (String(id).startsWith('c:')) {
      const n = String(id).slice(2);
      return { id, n, c: '#6b7280', custom: true };
    }
    return (this.TAGS || []).find(t => t.id === id) || null;
  },
  get tagList() { return this.allTags || this.TAGS || []; },
  left(t) {
    if (t.status === 'done') return 'انجام شد';
    if (!t.due) return 'بدون موعد';
    const d = Math.ceil((new Date(t.due + 'T00:00:00') - new Date().setHours(0, 0, 0, 0)) / 864e5);
    return d < 0 ? 'گذشته' : d === 0 ? 'امروز' : this.fa(d) + ' روز مانده';
  },
  overdue(t) { return t.status !== 'done' && t.due && new Date(t.due + 'T23:59:59') < new Date(); },
  shamsiOf(d) { return d ? new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium' }).format(new Date(d + 'T12:00:00')) : ''; },
  size(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.ceil(b / 1024) + ' KB'; },

  sortableTasks(el) {
    Sortable.create(el, {
      group: 'tasks', animation: 250, easing: 'cubic-bezier(.2,.8,.2,1)',
      ghostClass: 'sortable-ghost', chosenClass: 'sortable-chosen', dragClass: 'sortable-drag',
      delay: 130, delayOnTouchOnly: true, onEnd: e => this.taskMoved(e)
    });
  },
  taskMoved({ item, from, to, oldIndex, newIndex }) {
    to.removeChild(item); from.insertBefore(item, from.children[oldIndex] || null);
    const id = +item.dataset.id, st = to.dataset.status, t = this.tasks.find(x => x.id === id);
    if (!t) return;
    const rest = this.tasks.filter(x => x.id !== id), list = rest.filter(x => x.status === st), was = t.status;
    list.splice(newIndex, 0, t); t.status = st;
    this.tasks = DATA.STATUSES.flatMap(([s]) => s === st ? list : rest.filter(x => x.status === s));
    if (was !== st) this.notify(st === 'done' ? 'عالی! تکلیف انجام شد 🎉' : 'منتقل شد', 'success');
  },

  openTask(statusOrDue) {
    this.tEditing = null;
    const isDue = typeof statusOrDue === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(statusOrDue);
    this.tf = {
      title: '', desc: '',
      status: isDue ? 'todo' : (statusOrDue || 'todo'),
      pri: 0,
      due: isDue ? statusOrDue : '',
      course: '', tags: [], files: []
    };
    this.modal = 'task';
  },
  editTask(t) {
    this.tEditing = t.id;
    this.tf = clone(t);
    if (!this.tf.tags) this.tf.tags = [];
    this.modal = 'task';
  },
  saveTask() {
    const d = { ...this.tf, title: this.tf.title.trim(), course: this.tf.course ? +this.tf.course : '', tags: this.tf.tags || [] };
    if (this.tEditing) this.tasks = this.tasks.map(t => t.id === this.tEditing ? { ...d, id: t.id } : t);
    else this.tasks.push({ ...d, id: Date.now() });
    this.tasks = DATA.STATUSES.flatMap(([s]) => this.tasks.filter(t => t.status === s));
    this.modal = null;
    this.notify('تکلیف ذخیره شد', 'success');
  },
  removeTask() {
    this.ask('این تکلیف حذف شود؟', () => {
      this.tasks = this.tasks.filter(t => t.id !== this.tEditing);
      this.modal = null;
      this.notify('حذف شد', 'success');
    });
  },
  toggleTag(id) {
    if (!this.tf.tags) this.tf.tags = [];
    const i = this.tf.tags.indexOf(id);
    if (i >= 0) this.tf.tags.splice(i, 1);
    else this.tf.tags.push(id);
  },

  addLink() {
    let u = this.lk.url.trim(); if (!u) return;
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    this.tf.files.push({ id: Date.now(), kind: 'link', name: this.lk.name.trim() || u, url: u });
    this.lk = { name: '', url: '' };
  },
  addFiles(e) {
    [...e.target.files].forEach(f => {
      if (f.size > 614400) return this.notify('«' + f.name + '» بیشتر از ۶۰۰ کیلوبایت است', 'error');
      const r = new FileReader();
      r.onload = () => this.tf.files.push({ id: Date.now() + Math.random(), kind: 'file', name: f.name, size: f.size, url: r.result });
      r.readAsDataURL(f);
    });
    e.target.value = '';
  },

  clearFilters() {
    this.search = '';
    this.filterStatus = 'all';
    this.filterPri = 'all';
    this.filterTag = 'all';
  }
});
