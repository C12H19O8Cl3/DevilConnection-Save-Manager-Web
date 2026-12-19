const Markdown = new markdownit({
  html: true,
  linkify: true,
  typographer: true
});

const TYPE_COLOR = {
  number: '#173c8c',
  string: '#0f612d',
  boolean: '#105868',
  'number-switch': '#105868',
  array: '#a40000',
  object: '#995804',
  mixed: '#313131',
  none: '#75726e'
};

const TYPE_STRINGIFIER = {
  number: v => String(v),
  string: v => JSON.stringify(v),
  boolean: v => v ? '是' : '否',
  'number-switch': v => Boolean(v) ? '是' : '否',
  array: v => `[列表 | ${v?.length} 个条目]`,
  object: _ => '[字典]',
  mixed: _ => '[混合类型]',
  none: _ => '[未知类型]'
}

const LOOP_SUBTITLE = {
  '': '',
  name: '<span>～真名的探索～</span>',
  end: '<span>～结局的探索～</span>',
  kanou: '<span>～可能性的探索～</span>',
  bel: '<span class="kill">～贝尔芬格的探索～</span>',
}

const CATEGORY_CN = {
  kill: '狂信徒相关',
  collection: '图鉴与收藏',
  loop: '周目与轮回',
  plotFlag: '剧情标记与杂项',
  system: '系统配置与设置',

  player:	'玩家信息',
  character: '角色与连结',
  countFlag: '计数变量',
  interaction: '角色互动标记',
  internal: '非周目的游戏机制',
  phrases: '角色台词标记',
  plotFlag: '用于差分的剧情标记',
  temporary: '临时的单次剧情标记',
  unknown: '未知用途的变量',
  photo:	'相机与照片'
}

const TYPE_CN = {
  number: '数字',
  'number-switch': '数值开关',
  boolean: '开关',
  string: '字符串',
  array: '列表',
  object: '字典'
}

/** 主页圆环展示的收集项，max 取自 data/collections.json 中同名字段的长度 */
const COLLECTION_METRICS = [
  { key: 'sticker', label: '贴纸', color: '#c16c6c' },
  { key: 'gallery', label: '画廊', color: '#e8bb6c' },
  { key: 'ngScene', label: '番外', color: '#dfe61e' },
  { key: 'collectedCharacters', label: '角色', color: '#7dc488' },
  { key: 'collectedEndings', label: '结局', color: '#8099fd' },
  { key: 'omakes', label: '小剧场', color: '#b67bec' },
];

/** 页面顺序，用于决定切换动画的方向（序号越小越靠左） */
const PAGE_ORDER = ['home', 'sf', 'tyrano-save', 'f', 'runtime', 'editor-documents', 'about'];

/** 照片网格每页数量（4 列 × 3 行） */
const PHOTO_PAGE_SIZE = 12;

const stat = Vue.reactive({
  fileLoaded: false,
  currentPage: null,
  currentFNo: 1,
  _safeCurrentFPage: 1,
  currentPhotoPage: 1,
  savObjects: {},
  // savContents: {},
  sortKey: 'default',
  savList: [],
});

const info = Vue.reactive({
  sfInfo: {},
  fInfo: {},
  categoryCN: CATEGORY_CN,
  typeCN: TYPE_CN
});

const errorDialog = Vue.reactive({
  open: false,
  details: []
});

const htmlDialog = Vue.reactive({
  open: false,
  title: '',
  content: ''
});

function nextFrame() {
  return new Promise(r => requestAnimationFrame(r));
}

function clearPage() {
  $('.main-content').hide();
}

function getValueDisplay(value, type) {
  if ((value === undefined) && type !== 'number-switch') {
    return `<span style='color:#555'>不存在该变量</span>`;
  }

  const stringifier = TYPE_STRINGIFIER[type] || (t => t);
  const content = stringifier(value);
  const color = TYPE_COLOR[type] || TYPE_COLOR.none;

  return `<span style='color:${color}'>${content}</span>`;
}

function showHome() {
  const homeContainer = $('#home-container');
  const DOM = homeContainer[0];

  homeContainer.show();
}

async function init() {

  info.fInfo = await fetch('./data/f.json').then(resp => resp.json());
  info.sfInfo = await fetch('./data/sf.json').then(resp => resp.json());
  Object.assign(info, await fetch('./data/collections.json').then(resp => resp.json()));
  const documentList = await fetch('./data/documents.json').then(resp => resp.json());

  // console.log(fileContents);

  Vue.createApp({
    data() {
      return {
        stat: stat,
        info: info,
        errorDialog: errorDialog,
        htmlDialog: htmlDialog,
        sfEditor: {
          open: false,
          name: '',
          type: '',
          riskLevel: 'low',
          detailedDescription: '',
          value: '',
          error: ''
        },
        fEditor: {
          open: false,
          name: '',
          type: '',
          riskLevel: 'low',
          detailedDescription: '',
          value: '',
          error: ''
        },
        emptyImg: './img/no-save.png',
        photoPreview: {
          open: false,
          src: '',
          date: ''
        },
        collectionDetails: {
          open: false,
          key: '',
          title: '',
          items: []
        },
        zipExport: {
          open: false,
          stage: 'confirm',
          currentIndex: 0,
          currentFile: '',
          total: 0
        },
        documents: {
          items: documentList,
          selectedPath: '',
          renderedContent: '',
          loading: false,
          error: ''
        },
        pageTransitionName: 'page-forward',
        documentCache: {}
      };
    },
    mounted() {
      const dialog = this.$refs.errorDialog;
      if (this.errorDialog.open && dialog && !dialog.open) {
        dialog.showModal();
      }
    },
    watch: {
      'stat.currentPage'(next, prev) {
        // 向右切换时内容从右侧进入，向左切换时反向
        const from = PAGE_ORDER.indexOf(prev);
        const to = PAGE_ORDER.indexOf(next);
        this.pageTransitionName = to < from ? 'page-backward' : 'page-forward';
        if (next === 'editor-documents' && !this.documents.selectedPath && this.documents.items.length) {
          this.openDocument(this.documents.items[0]);
        }
      },
      'sfEditor.open'(open) {
        const dialog = this.$refs.sfEditorDialog;
        if (!dialog) return;

        if (open && !dialog.open) {
          dialog.showModal();
        }
        else if (!open && dialog.open) {
          dialog.close();
        }
      },
      'fEditor.open'(open) {
        const dialog = this.$refs.fEditorDialog;
        if (!dialog) return;

        if (open && !dialog.open) {
          dialog.showModal();
        }
        else if (!open && dialog.open) {
          dialog.close();
        }
      },
      'errorDialog.open'(open) {
        const dialog = this.$refs.errorDialog;
        if (!dialog) return;

        if (open && !dialog.open) {
          dialog.showModal();
        }
        else if (!open && dialog.open) {
          dialog.close();
        }
      },
      'htmlDialog.open'(open) {
        const dialog = this.$refs.htmlDialog;
        if (!dialog) return;

        if (open && !dialog.open) {
          dialog.showModal();
        }
        else if (!open && dialog.open) {
          dialog.close();
        }
      },
      'photoPreview.open'(open) {
        const dialog = this.$refs.photoPreviewDialog;
        if (!dialog) return;

        if (open && !dialog.open) {
          dialog.showModal();
        }
        else if (!open && dialog.open) {
          dialog.close();
        }
      },
      'collectionDetails.open'(open) {
        const dialog = this.$refs.collectionDetailsDialog;
        if (!dialog) return;

        if (open && !dialog.open) {
          dialog.showModal();
        }
        else if (!open && dialog.open) {
          dialog.close();
        }
      },
      'zipExport.open'(open) {
        const dialog = this.$refs.zipExportDialog;
        if (!dialog) return;

        if (open && !dialog.open) {
          dialog.showModal();
        }
        else if (!open && dialog.open) {
          dialog.close();
        }
      }
    },
    computed: {
      sf() {
        return this.stat.savObjects['DevilConnection_sf.sav'];
      },
      sfCategories() {
        return [...new Set(Object.values(this.info.sfInfo).map(variable => variable.category))];
      },
      fCategories() {
        return [...new Set(Object.values(this.info.fInfo).map(variable => variable.category))];
      },
      fSaveObjects() {
        return this.stat.savObjects['DevilConnection_tyrano_data.sav']?.data;
      },
      editingF() {
        return this.getFObject(this.stat.currentFNo - 1);
      },
      maxFPages() {
        return Math.ceil((this.fSaveObjects?.length ?? 0) / 6);
      },
      currentFPage: {
        get() {
          return this.stat._safeCurrentFPage;
        },
        set(newValue) {
          const max = this.maxFPages;
          if (!max || max <= 0) return;
          let v = ((newValue - 1) % max + max) % max + 1;
          this.stat._safeCurrentFPage = v;
        }
      },
      currentSaveNo() {
        return this.sf?.currentSaveNo;
      },
      playerName() {
        return this.getFObject(this.currentSaveNo)?.name;
      },
      neoComment() {
        return this.stat.savObjects['NEO.sav'];
      },
      collectionProgress() {
        const sf = this.sf;

        // 每个收集项各占一环，index=0为最外圈
        return COLLECTION_METRICS.map((metric, index) => {
          const current = Array.isArray(sf?.[metric.key]) ? Array.from(new Set(sf[metric.key])).length : 0;
          const max = this.info[metric.key]?.length ?? 0;
          const percent = max > 0 ? Math.min(current / max, 1) * 100 : 0;
          return { ...metric, index, current, max, percent };
        });
      },
      collectionList() {
        const isComplete = item => item.max > 0 && item.current >= item.max;
        return [...this.collectionProgress].sort((a, b) =>
          Number(isComplete(a)) - Number(isComplete(b))
        );
      },
      /** 总进度 */
      collectionTotal() {
        const total = this.collectionProgress.reduce((acc, item) => {
          acc.current += item.current;
          acc.max += item.max;
          return acc;
        }, { current: 0, max: 0 });

        total.percent = total.max > 0 ? total.current / total.max * 100 : 0;
        return total;
      },
      collectionTotalText() {
        return `${Math.round(this.collectionTotal.percent)}%`;
      },
      photos() {
        const savObjects = this.stat.savObjects;
        const photoIds = savObjects['DevilConnection_photo_ids.sav'];
        if (!photoIds) return null;
        const result = [];
        photoIds.forEach(entry => {
          const { id, date } = entry;
          result.push({
            thumb: savObjects[`DevilConnection_photo_${id}_thumb.sav`] ?? '',
            data: savObjects[`DevilConnection_photo_${id}.sav`] ?? '',
            date: date
          });
        });
        return result;
      },
      maxPhotoPages() {
        return Math.max(1, Math.ceil((this.photos?.length ?? 0) / PHOTO_PAGE_SIZE));
      },
      photoSlots() {
        const list = this.photos ?? [];
        const start = (this.stat.currentPhotoPage - 1) * PHOTO_PAGE_SIZE;
        return Array.from({ length: PHOTO_PAGE_SIZE }, (_, index) => list[start + index] ?? null);
      }
    },
    methods: {
      showHtmlDialog(content, title = '') {
        this.htmlDialog.title = String(title ?? '');
        this.htmlDialog.content = String(content ?? '');
        this.htmlDialog.open = true;
      },
      getSortedSFKeys(category) {
        return this.getSortedVariableKeys(this.info.sfInfo, category);
      },
      getSortedFKeys(category) {
        return this.getSortedVariableKeys(this.info.fInfo, category);
      },
      getSortedVariableKeys(variables, category) {
        const keys = Object.keys(variables)
          .filter(key => variables[key].category === category);

        if (this.stat.sortKey === 'alphabetical') {
          return keys.sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
        }
        if (this.stat.sortKey === 'riskLevel') {
          return keys.sort((a, b) =>
            riskOrder.indexOf(variables[a].riskLevel) - riskOrder.indexOf(variables[b].riskLevel)
          );
        }

        if (keys.every(key => Number.isFinite(variables[key].order))) {
          return keys.sort((a, b) => variables[a].order - variables[b].order);
        }
        return keys;
      },
      getValueDisplay,
      openSFEditPanel(name) {
        this.openVariableEditPanel('sf', name);
      },
      openFEditPanel(name) {
        this.openVariableEditPanel('f', name);
      },
      openVariableEditPanel(source, name) {
        const editor = source === 'sf' ? this.sfEditor : this.fEditor;
        const target = source === 'sf' ? this.sf : this.editingF;
        const variableInfo = source === 'sf' ? this.info.sfInfo[name] : this.info.fInfo[name];
        if (!target || !variableInfo) return;

        const currentValue = target[name];
        let value;

        if (variableInfo.type === 'boolean') {
          value = Boolean(currentValue);
        }
        else if (variableInfo.type === 'number-switch') {
          value = String(currentValue ?? 0);
        }
        else if (variableInfo.type === 'number' || variableInfo.type === 'string') {
          value = currentValue ?? '';
        }
        else {
          value = JSON.stringify(currentValue, null, 2) ?? '';
        }

        editor.name = name;
        editor.type = variableInfo.type;
        editor.riskLevel = variableInfo.riskLevel;
        editor.detailedDescription = variableInfo.detailedDescription;
        editor.value = value;
        editor.error = '';
        editor.open = true;
        this.$nextTick(() => {
          const input = this.$refs[source === 'sf' ? 'sfEditorInput' : 'fEditorInput'];
          if (input) input.focus();
        });
      },
      closeSFEditPanel() {
        this.sfEditor.open = false;
      },
      closeFEditPanel() {
        this.fEditor.open = false;
      },
      saveSFVariableEdit() {
        this.saveVariableEdit(this.sfEditor, this.sf);
      },
      saveFVariableEdit() {
        this.saveVariableEdit(this.fEditor, this.editingF);
      },
      saveVariableEdit(editor, target) {
        const { name, type, value } = editor;
        if (!target) {
          editor.error = '当前变量所属的存档不存在，无法保存。';
          return;
        }
        let updatedValue;

        try {
          if (type === 'boolean') {
            updatedValue = value;
          }
          else if (type === 'number-switch') {
            updatedValue = Number(value);
          }
          else if (type === 'number') {
            if (String(value).trim() === '') throw new Error('请输入数字');
            updatedValue = Number(value);
            if (!Number.isFinite(updatedValue)) throw new Error('请输入有效数字');
          }
          else if (type === 'string') {
            updatedValue = value;
          }
          else {
            updatedValue = JSON.parse(value);
            if (type === 'array' && !Array.isArray(updatedValue)) {
              throw new Error('请输入合法的 JSON 数组');
            }
            if (
              type === 'object' && (
                updatedValue === null ||
                Array.isArray(updatedValue) ||
                typeof updatedValue !== 'object'
              )
            ) {
              throw new Error('请输入合法的 JSON 对象');
            }
          }
        } catch (error) {
          editor.error = error.message;
          return;
        }

        target[name] = updatedValue;
        editor.open = false;
      },
      openPhotoPreview(photo) {
        if (!photo) return;
        this.photoPreview.src = photo.data;
        this.photoPreview.date = photo.date;
        this.photoPreview.open = true;
      },
      isCollectionComplete(item) {
        return item.max > 0 && item.current >= item.max;
      },
      isCollectionItemCollected(item) {
        const collected = this.sf?.[this.collectionDetails.key];
        const itemId = item.id ?? item.name;
        return Array.isArray(collected) &&
          itemId !== undefined &&
          collected.some(value => String(value) === String(itemId));
      },
      openCollectionItem(item) {
        /*if (this.isCollectionComplete(item)) {
          return;
        }*/

        const items = this.info[item.key];
        if (!Array.isArray(items)) {
          throw new Error(`Collection metadata is missing for "${item.key}".`);
        }

        this.collectionDetails.key = item.key;
        this.collectionDetails.title = item.label;
        this.collectionDetails.items = [...items].sort((a, b) =>
          Number(this.isCollectionItemCollected(a)) - Number(this.isCollectionItemCollected(b))
        );
        this.collectionDetails.open = true;
      },
      downloadPhotoPreview() {
        const { src, date } = this.photoPreview;
        if (!src) return;

        const mimeMatch = /^data:image\/([^;,]+)/i.exec(src);
        let ext = (mimeMatch?.[1] ?? 'png').toLowerCase().split('+')[0];
        if (ext === 'jpeg') ext = 'jpg';

        const safeDate = String(date ?? '').replace(/\D+/g, '-').replace(/^-+|-+$/g, '') || 'unknown';
        const downloadA = document.createElement('a');
        downloadA.href = src;
        downloadA.download = `photo_${safeDate}.${ext}`;
        downloadA.click();
      },
      getFObject(no) {
        return this.fSaveObjects ? this.fSaveObjects[no]?.stat?.f : undefined;
      },
      castNoToSaveIndex(no) {
        return (this.currentFPage - 1) * 6 + no - 1;
      },
      getFDisplayWithNo(no) {
        const result = {
          img: this.emptyImg,
          hasSave: false,
          saveHead: 'NO SAVE',
          process: 0,
          subtitle: '',
          date: ''
        };

        const fIdx = this.castNoToSaveIndex(no);
        const fSaveObject = this.fSaveObjects?.[fIdx];

        // 1) 越界或空槽
        if (!fSaveObject || fSaveObject.current_order_index === 0) return result;

        // 2) 防止 stat/f 缺失
        const f = fSaveObject.stat?.f;
        if (!f) return result;

        result.hasSave = true;

        if (fSaveObject.img_data.includes('thumb_kill')) {
          result.img = './img/kill.png';
        } else {
          result.img = fSaveObject.img_data;
        }

        let loopType = '', day = 0;
        if (f.subtitle === 'bel') {
          loopType = '狂信徒';
          day = f.day;
          result.process = f.finished.length - 3 * f.day;
        }
        else if (f.day_epilogue) {
          loopType = '后日谈';
          day = f.day_epilogue;
          result.process = null;
        }
        else {
          loopType = '主线';
          day = f.day;
          result.process = f.finished.length - 3 * f.day;
        }
        result.saveHead = `${loopType} · 第${day}天`;
        result.subtitle = LOOP_SUBTITLE[f.subtitle];
        result.date = fSaveObject.save_date;
        return result;
      },
      async openDocument(item) {
        if (this.documents.selectedPath === item.path &&
          (this.documents.loading || this.documents.renderedContent)) {
          return;
        }

        this.documents.selectedPath = item.path;
        this.documents.renderedContent = '';
        this.documents.loading = true;
        this.documents.error = '';

        try {
          if (this.documentCache[item.name]) {
            this.documents.renderedContent = Markdown.render(this.documentCache[item.name]);
            this.documents.loading = false;
          }
          const response = await fetch(item.path);
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          const markdown = await response.text();
          this.documentCache[item.name] = markdown;
          if (this.documents.selectedPath === item.path) {
            this.documents.renderedContent = Markdown.render(markdown);
          }
        } catch (error) {
          if (this.documents.selectedPath === item.path) {
            this.documents.error = `文档加载失败：${error instanceof Error ? error.message : String(error)}`;
          }
        } finally {
          if (this.documents.selectedPath === item.path) {
            this.documents.loading = false;
          }
        }
      },
      exportSave() {
        this.zipExport.stage = 'confirm';
        this.zipExport.open = true;
      },
      async generateZIP() {
        const ZIP = new JSZip();
        const sav = this.stat.savObjects;
        const entries = Object.keys(sav);
        this.zipExport.total = entries.length;
        this.zipExport.currentIndex = 0;
        this.zipExport.currentFile = '';
        this.zipExport.stage = 'progress';
        await nextFrame();

        for (let index = 0; index < entries.length; index++) {
          const entry = entries[index];
          this.zipExport.currentIndex = index + 1;
          this.zipExport.currentFile = entry;
          await nextFrame();
          const content = encodeURIComponent(JSON.stringify(sav[entry]));
          ZIP.file(entry, content);
        };
        this.zipExport.stage = 'compressing';
        await nextFrame();
        const blob = await ZIP.generateAsync({
          type: "blob",
          compression: "DEFLATE"
        });
        const downloadURL = URL.createObjectURL(blob);
        const downloadA = document.createElement('a');
        downloadA.href = downloadURL;
        downloadA.click();
        this.zipExport.stage = 'complete';
      },
      async onFileChange(e) {
        const uploadedFile = e.target.files[0];
        if (!uploadedFile.name.toLowerCase().endsWith('.zip')) {
          alert('请上传zip文件。');
          return;
        }

        const zipObj = await new JSZip().loadAsync(uploadedFile);

        const fileNames = Object.keys(zipObj.files);

        for (const fileName of [
          'DevilConnection_sf.sav',
          'DevilConnection_tyrano_data.sav',
          'DevilConnection_photo_ids.sav'
        ]) {
          if (!fileNames.includes(fileName)) {
            alert('缺失文件：' + fileName);
            return;
          }
        }

        for (const fileName of fileNames) {
          //console.log('reading', fileName);
          if (zipObj.files[fileName].dir) {
            alert('文件结构不对，zip中不应有文件夹。');
            return;
          }

          const raw = await zipObj.files[fileName].async('text');

          const content = decodeURIComponent(raw);
          // this.stat.savContents[fileName] = content;
          this.stat.savObjects[fileName] = JSON.parse(content);
          //console.log(this.stat.savObjects);
          this.stat.fileLoaded = true;
          this.stat.currentPage = 'home';
          this.stat.currentPhotoPage = 1;
        }

      }
    }
  }).mount('#app');

  document.querySelector('#app').style.display = 'flex'
}

init();

window.onerror = (message, source, lineno, colno, error) => {
  errorDialog.details = [
    { label: 'Error message: ', value: String(message) },
    { label: 'Error source: ', value: String(source) },
    { label: 'Error line: ', value: String(lineno) },
    { label: 'Error column: ', value: String(colno) },
    { label: 'Error object: ', value: String(error) }
  ];
  errorDialog.open = true;
  return true;
};

//throw new Error('ccc');