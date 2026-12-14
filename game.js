// Photos: GroceryStoreDataset, dataset/iconic-images-and-descriptions/Fruit.
// https://github.com/marcusklasson/GroceryStoreDataset
const fruitCatalog = [
  ['Pineapple','Dứa'], ['Banana','Chuối'], ['Orange','Cam'],
  ['Mango','Xoài'], ['Lemon','Chanh vàng'], ['Avocado','Bơ'],
  ['Kiwi','Kiwi'], ['Papaya','Đu đủ'], ['Pomegranate','Lựu'],
  ['Cantaloupe','Dưa lưới'], ['Nectarine','Đào trơn'], ['Passion-Fruit','Chanh dây']
];
const levels = ['DỄ', 'VỪA', 'KHÓ', 'SIÊU KHÓ'];
const pauseButton = document.querySelector('#pause');
const restartButton = document.querySelector('#restart');
const statusText = document.querySelector('#status');

const editor = document.querySelector('#editor');
const storageKey = 'fruit-quiz.questions.v1';
const defaultRounds = fruitCatalog.map(([key,name],i) => [key,name,Math.floor(i/3)]);
function isImageUrl(value) {
  try { return ['https:', 'http:'].includes(new URL(value).protocol); }
  catch { return false; }
}

const defaults = {quizTitle:'Đoán tên {n} loại quả',guess:5,reveal:3,background:'#07d6c2',pattern:true,sound:true,volume:55,music:true,musicVolume:32};
const preferences = {...defaults};
function readOptions(values) {
  for (const [key,initial] of Object.entries(defaults)) {
    const value = values?.[key];
    if (typeof value !== typeof initial) continue;
    if (key === 'background' && !/^#[0-9a-f]{6}$/i.test(value)) continue;
    if (['volume','musicVolume'].includes(key) && !(value >= 0 && value <= 100)) continue;
    if (['guess','reveal'].includes(key) && !(value >= .5 && value <= 120)) continue;
    preferences[key] = key === 'quizTitle' ? value.trim().slice(0,80) || defaults.quizTitle : value;
  }
}

let audioContext;
function enableAudio() {
  if ((!preferences.sound && !preferences.music) || !window.AudioContext) return;
  audioContext ??= new AudioContext();
  audioContext.resume().catch(() => {});
}
function note(hz, duration, delay = 0, music = false) {
  const volume = music ? preferences.musicVolume * .38 : preferences.volume;
  if (!(music ? preferences.music : preferences.sound) || !volume || audioContext?.state !== 'running') return;
  const start = audioContext.currentTime + delay;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.frequency.value = hz;
  gain.gain.setValueAtTime(.0001,start);
  gain.gain.exponentialRampToValueAtTime(.18*volume/100,start+.008);
  gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start+duration);
}

let backgroundImage = '';
const melody = [523,659,784,659,587,698,880,698,494,587,740,587,523,659,784,0];
let rounds = defaultRounds;
try {
  const payload = JSON.parse(localStorage.getItem(storageKey));
  const saved = Array.isArray(payload) ? payload : payload?.rounds;
  readOptions(payload?.options);
  if (isImageUrl(payload?.backgroundImage) || /^data:image\/jpeg;base64,/.test(payload?.backgroundImage))
    backgroundImage = payload.backgroundImage;
  if (Array.isArray(saved) && saved.length && saved.every(row =>
    Array.isArray(row) && (fruitCatalog.some(([key]) => key === row[0]) || isImageUrl(row[0])) &&
    typeof row[1] === 'string' && row[1].trim() && row[1].length <= 40 &&
    Number.isInteger(row[2]) && levels[row[2]])) rounds = saved;
} catch { /* Missing or unavailable storage: keep the built-in questions. */ }

function setupEditor(onSave) {
  editor.addEventListener('invalid', event => {
    const section = event.target.closest('details');
    if (section) section.open = true;
  }, true);
  const rows = document.querySelector('#rows');
  const error = document.querySelector('#error');
  const settings = document.querySelector('#settings');
  const mode = document.querySelector('#bg-mode');
  const link = document.querySelector('#bg-url');
  const file = document.querySelector('#bg-file');
  const preview = document.querySelector('#bg-preview');
  let upload = '';
  let fileVersion = 0;
  let reading = false;
  function showBackground() {
    link.hidden = link.disabled = mode.value !== 'url';
    link.required = !link.hidden;
    file.hidden = mode.value !== 'file';
    const source = mode.value === 'url' ? link.value.trim() : mode.value === 'file' ? upload : '';
    preview.hidden = !source;
    if (source) preview.src = source;
    else preview.removeAttribute('src');
  }
  mode.onchange = link.onchange = showBackground;
  file.onchange = async () => {
    const version = ++fileVersion;
    const selected = file.files[0];
    if (!selected) return;
    const objectUrl = URL.createObjectURL(selected);
    reading = true;
    upload = '';
    try {
      const img = new Image();
      img.src = objectUrl;
      await img.decode();
      if (version !== fileVersion) return;
      const scale = Math.min(1,1600/img.width,1200/img.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1,Math.round(img.width*scale));
      canvas.height = Math.max(1,Math.round(img.height*scale));
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
      upload = canvas.toDataURL('image/jpeg',.82);
      error.textContent = '';
    } catch { if(version===fileVersion) error.textContent = 'Không đọc được ảnh nền.'; }
    finally {
      URL.revokeObjectURL(objectUrl);
      if(version===fileVersion) { reading = false; showBackground(); }
    }
  };
  function addRow([key,name,level]) {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = '<img alt=""><select aria-label="Hình trái cây"></select><input aria-label="Đáp án" required maxlength="40"><select aria-label="Độ khó"></select><button type="button" aria-label="Xóa câu">×</button>';
    const [preview,fruit,answer,difficulty,remove] = row.children;
    fruitCatalog.forEach(([id,label]) => fruit.add(new Option(label,id)));
    levels.forEach((label,i) => difficulty.add(new Option(label,i)));
    fruit.add(new Option('Ảnh từ URL','custom'));
    const url = document.createElement('input');
    url.type = 'url';
    url.className = 'url';
    url.placeholder = 'https://… (đường dẫn trực tiếp tới ảnh)';
    url.setAttribute('aria-label','URL hình ảnh');
    row.append(url);
    fruit.value = isImageUrl(key) ? 'custom' : key;
    url.hidden = fruit.value !== 'custom';
    url.disabled = url.hidden;
    url.required = true;
    if (!url.hidden) url.value = key;
    url.onchange = () => {
      if (isImageUrl(url.value.trim())) preview.src = url.value.trim();
      else preview.removeAttribute('src');
    };
    answer.value = name;
    difficulty.value = level;
    preview.src = url.hidden ? 'assets/'+key+'.jpg' : key;
    fruit.onchange = () => {
      url.hidden = fruit.value !== 'custom';
      url.disabled = url.hidden;
      if (!url.hidden) {
        url.onchange();
        url.focus();
        return;
      }
      preview.src = 'assets/'+fruit.value+'.jpg';
      answer.value = fruit.selectedOptions[0].text;
    };
    remove.onclick = () => row.remove();
    rows.append(row);
  }
  settings.disabled = false;
  settings.onclick = () => {
    for (const [key,value] of Object.entries(preferences)) {
      const field = document.getElementById(key);
      if (field.type === 'checkbox') field.checked = value;
      else field.value = value;
    }
    ++fileVersion;
    reading = false;
    upload = backgroundImage.startsWith('data:') ? backgroundImage : '';
    link.value = isImageUrl(backgroundImage) ? backgroundImage : '';
    file.value = '';
    mode.value = upload ? 'file' : link.value ? 'url' : 'color';
    showBackground();
    rows.replaceChildren();
    rounds.forEach(addRow);
    error.textContent = '';
    editor.showModal();
  };
  document.querySelector('#add').onclick = () => {
    addRow(defaultRounds[0]);
    rows.lastElementChild.querySelector('select').focus();
  };
  document.querySelector('#cancel').onclick = () => editor.close();
  document.querySelector('#data-form').onsubmit = event => {
    event.preventDefault();
    const next = Array.from(rows.children, row => {
      const [,fruit,answer,difficulty] = row.children;
      const source = fruit.value === 'custom' ? row.querySelector('.url').value.trim() : fruit.value;
      return [source,answer.value.trim(),Number(difficulty.value)];
    });
    if (!next.length || next.some(([,answer]) => !answer)) {
      error.textContent = 'Cần ít nhất một câu hỏi và mỗi câu phải có đáp án.';
      return;
    }
    if (next.some(([key]) => !fruitCatalog.some(([id]) => key === id) && !isImageUrl(key))) {
      error.textContent = 'URL hình ảnh phải bắt đầu bằng http:// hoặc https://.';
      return;
    }
    const options = {};
    for (const [key,initial] of Object.entries(defaults)) {
      const field = document.getElementById(key);
      options[key] = field.type === 'checkbox' ? field.checked :
        typeof initial === 'number' ? field.valueAsNumber : field.value;
    }
    const source = mode.value === 'url' ? link.value.trim() : mode.value === 'file' ? upload : '';
    if (mode.value === 'file' && (reading || !upload)) {
      error.textContent = reading ? 'Đang đọc ảnh nền…' : 'Hãy chọn ảnh nền trên máy.';
      return;
    }
    if (mode.value === 'url' && !isImageUrl(source)) {
      error.textContent = 'Hãy nhập URL ảnh nền http:// hoặc https://.';
      return;
    }
    try { localStorage.setItem(storageKey,JSON.stringify({rounds:next,options,backgroundImage:source})); }
    catch {
      error.textContent = 'Trình duyệt không cho lưu dữ liệu. Hãy kiểm tra quyền lưu trữ.';
      return;
    }
    backgroundImage = source;
    readOptions(options);
    rounds = next;
    editor.close();
    onSave();
  };
}

function displayTitle() {
  return preferences.quizTitle.replaceAll('{n}',String(rounds.length));
}

const cover = document.querySelector('#cover');
const coverTitle = document.querySelector('#cover-title');
function fitCoverTitle() {
  if (cover.hidden || !coverTitle.offsetWidth) return;
  const scale = Math.min(1,coverTitle.parentElement.clientWidth*.95/coverTitle.offsetWidth);
  coverTitle.style.transform = 'scale('+scale+')';
}
new ResizeObserver(fitCoverTitle).observe(cover);

function showCover() {
  cover.hidden = false;
  coverTitle.replaceChildren();
  for (const part of displayTitle().split(/(\d+)/)) {
    const node = document.createElement(/^\d+$/.test(part) ? 'strong' : 'span');
    node.textContent = part;
    coverTitle.append(node);
  }
  const colors = ['#ff71bb','#81ef00','#ffbf00','#b949ff','#beff00',
    '#ffab18','#fd679f','#03dffe','#fe579a','#fff100'];
  const grid = document.querySelector('#cover-grid');
  grid.replaceChildren();
  for (let i=0;i<10;i++) {
    const [key,name] = rounds[i % rounds.length];
    const tile = document.createElement('div');
    tile.className = 'fruit-tile';
    tile.style.setProperty('--tile',colors[i]);
    const photo = new Image();
    photo.alt = name;
    photo.src = isImageUrl(key) ? key : 'assets/'+key+'.jpg';
    tile.append(photo);
    grid.append(tile);
  }
  fitCoverTitle();
}

class FruitQuiz extends Phaser.Scene {
  label(x, y, value, size, color = '#ffffff') {
    return this.add.text(x,y,value,{fontFamily:'system-ui, sans-serif',fontStyle:'bold',
      fontSize:size+'px',color,padding:{top:4,bottom:4}}).setOrigin(.5);
  }

  fitTitle(label) {
    return label.setScale(Math.min(1,1020/label.width));
  }

  create() {
    this.paintBackdrop();
    this.layer = this.add.container();
    setupEditor(() => { this.paintBackdrop(); this.ready(); });
    restartButton.onclick = () => this.play();
    pauseButton.onclick = () => {
      this.paused = !this.paused;
      document.querySelector('#hint').textContent = this.paused ? 'Đã tạm dừng' :
        this.phase === 'answer' ? 'Đây là đáp án!' : 'Nhìn hình và nói đáp án nhé!';
      pauseButton.textContent = this.paused ? 'Tiếp tục' : 'Tạm dừng';
    };
    this.ready();
  }

  ready(message = displayTitle()) {
    document.title = displayTitle();
    if (message === displayTitle()) showCover();
    else cover.hidden = true;
    document.querySelector('#stage').setAttribute('aria-label',preferences.quizTitle);
    this.phase = 'ready';
    this.layer.removeAll(true);
    this.layer.add(this.fitTitle(this.label(640,345,message,46)));
    pauseButton.disabled = true;
    pauseButton.textContent = 'Tạm dừng';
    restartButton.disabled = false;
    restartButton.textContent = '▶ Bắt đầu';
    restartButton.hidden = false;
    pauseButton.hidden = true;
    document.querySelector('#hint').textContent = message === displayTitle() ? 'Nhìn hình và nói tên quả nhé!' : message;
    statusText.textContent = message;
  }

  async play() {
    enableAudio();
    this.ready('Đang tải hình…');
    this.phase = 'loading';
    this.beat = 0;
    this.beatDelay = 0;
    const settings = document.querySelector('#settings');
    settings.disabled = true;
    restartButton.disabled = true;
    let current = 0;
    try {
      for (const [key] of rounds) {
        current++;
        if (this.textures.exists(key)) continue;
        const photo = new Image();
        photo.src = isImageUrl(key) ? key : 'assets/'+key+'.jpg';
        let timeout;
        try {
          await Promise.race([photo.decode(), new Promise((_,reject) => {
            timeout = setTimeout(() => reject(new Error('timeout')),15000);
          })]);
        } finally { clearTimeout(timeout); }
        this.textures.addImage(key,photo);
      }
      restartButton.textContent = 'Chơi lại';
      this.begin(0);
    } catch {
      this.ready('Không tải được ảnh câu '+current+'. Hãy kiểm tra cài đặt.');
    } finally {
      restartButton.disabled = false;
      settings.disabled = false;
    }
  }

  paintBackdrop() {
    this.backdrop ??= this.add.graphics().setDepth(-1);
    const g = this.backdrop.clear();
    this.setBackdropImage(backgroundImage);
    const top = Phaser.Display.Color.HexStringToColor(preferences.background);
    const bottom = {r:Math.round(top.r*.78),g:Math.round(top.g*.78),b:Math.round(top.b*.85)};
    for (let y=0; y<720; y+=4) {
      const c=Phaser.Display.Color.Interpolate.ColorWithColor(
        top,bottom,720,y);
      g.fillStyle(Phaser.Display.Color.GetColor(c.r,c.g,c.b)).fillRect(0,y,1280,4);
    }
    if (!preferences.pattern) return;
    // Repeated citrus cross-sections, deliberately quieter than the photo.
    g.lineStyle(4,0xffffff,.13);
    for(let row=0;row<6;row++) for(let col=-1;col<9;col++) {
      const x=col*175+(row%2)*85, y=row*153+24;
      g.strokeCircle(x,y,32).strokeCircle(x,y,26);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4+.18;
        g.lineBetween(x+6*Math.cos(a),y+6*Math.sin(a),x+24*Math.cos(a),y+24*Math.sin(a));
      }
    }
  }

  async setBackdropImage(source) {
    this.bgPhoto?.destroy();
    this.bgPhoto = null;
    if (this.textures.exists('quiz-background')) this.textures.remove('quiz-background');
    const revision = this.bgRevision = (this.bgRevision || 0)+1;
    if (!source) return;
    const img = new Image();
    img.src = source;
    try { await img.decode(); }
    catch {
      if (revision === this.bgRevision) statusText.textContent = 'Không tải được ảnh nền; đang dùng màu nền.';
      return;
    }
    if (revision !== this.bgRevision) return;
    this.textures.addImage('quiz-background',img);
    this.bgPhoto = this.add.image(640,360,'quiz-background').setDepth(-.5)
      .setScale(Math.max(1280/img.width,720/img.height));
  }

  begin(index) {
    this.layer.removeAll(true);
    this.index=index;
    this.phase='guess';
    this.elapsed=0;
    this.paused=false;
    restartButton.hidden = true;
    pauseButton.hidden = false;
    document.querySelector('#hint').textContent = 'Nhìn hình và nói đáp án nhé!';
    pauseButton.disabled=false;
    pauseButton.textContent='Tạm dừng';
    const [key]=rounds[index];
    const difficulty=rounds[index][2];
    const g=this.add.graphics();
    this.layer.add(g);
    g.fillStyle(0x007f78,.48).fillCircle(77,77,47);
    g.fillStyle(0xff3483).fillCircle(77,70,47);
    this.layer.add(this.label(77,67,String(index+1),49));
    levels.forEach((level,i)=>{
      const y=160+42*i;
      if(i===difficulty) g.fillStyle(0xd8ff54).fillRoundedRect(-20,y-18,174,36,18);
      const label=this.label(24,y,level,22,i===difficulty?'#005e58':'#e0fffa').setOrigin(0,.5);
      this.layer.add(label);
    });
    this.title=this.fitTitle(this.label(640,71,displayTitle(),68)).setShadow(0,5,'#008d85',0,true,true);
    this.layer.add(this.title);
    const paper=this.add.graphics();
    paper.fillStyle(0x007b76,.55).fillRoundedRect(-331,-192,662,407,40);
    paper.fillStyle(0xffffff).fillRoundedRect(-331,-201,662,407,40);
    const photo=this.add.image(0,0,key);
    photo.setScale(Math.min(605/photo.width,381/photo.height));
    this.card=this.add.container(640,357,[paper,photo]).setAngle(-1.4);
    this.layer.add(this.card);
    this.timer=this.add.graphics();
    this.layer.add(this.timer);
    this.timer.fillStyle(0x007b76,.6).fillRoundedRect(265,615,750,63,31);
    this.timer.fillStyle(0xffffff).fillRoundedRect(265,608,750,63,31);
    this.timer.fillStyle(0xe4ebe9).fillRoundedRect(273,616,734,47,23);
    // Crop a fixed capsule instead of shrinking its corner radius near zero.
    if (!this.textures.exists('timer-fill')) {
      const shape = this.make.graphics({x:0,y:0},false);
      shape.fillStyle(0x56da25).fillRoundedRect(0,0,734,47,23);
      shape.generateTexture('timer-fill',734,47);
      shape.destroy();
    }
    this.fill=this.add.image(273,616,'timer-fill').setOrigin(0);
    this.layer.add(this.fill);
    this.lastSecond = null;
    statusText.textContent='Câu '+(index+1)+' trên '+rounds.length+'. '+displayTitle()+' — '+preferences.guess+' giây.';
  }

  update(_,delta) {
    if (!['guess','answer'].includes(this.phase) || this.paused || editor.open) return;
    this.beatDelay -= delta;
    if (this.beatDelay <= 0) {
      const pitch = melody[this.beat % melody.length];
      if (pitch) note(pitch,.24,0,true);
      if (this.beat % 4 === 0) note([131,147,123,131][Math.floor(this.beat/4)%4],.38,0,true);
      this.beat++;
      this.beatDelay = 360;
    }
    this.elapsed+=delta;
    if(this.phase==='guess'){
      const duration = preferences.guess*1000;
      const remaining = Math.max(0,duration-this.elapsed);
      const width = Math.round(734*remaining/duration);
      this.fill.setVisible(width>0);
      if (width>0) this.fill.setCrop(0,0,width,47);
      const second = Math.ceil(remaining/1000);
      if (second !== this.lastSecond && second>0 && second<=3) note(660,.065);
      this.lastSecond = second;
      if (remaining>0) return;
      note(784,.13);
      note(1047,.22,.13);
      this.phase='answer';
      document.querySelector('#hint').textContent = 'Đây là đáp án!';
      this.elapsed=0;
      this.timer.setVisible(false);
      this.title.setVisible(false);
      this.card.setAngle(0).setScale(.96).setY(330);
      const name=rounds[this.index][1];
      this.layer.add(this.label(640,602,name,74).setShadow(0,5,'#00877f',0,true,true));
      statusText.textContent='Đáp án: '+name;
    } else if(this.elapsed>=preferences.reveal*1000){
      if(this.index+1<rounds.length) return this.begin(this.index+1);
      this.phase='done';
      restartButton.hidden = false;
      pauseButton.hidden = true;
      document.querySelector('#hint').textContent = 'Con muốn chơi thêm lần nữa không?';
      this.layer.removeAll(true);
      this.layer.add(this.label(640,330,'Hoàn thành rồi!',60));
      this.layer.add(this.label(640,415,'Đã hoàn thành '+rounds.length+' câu',32));
      pauseButton.disabled=true;
      statusText.textContent='Đã hoàn thành '+rounds.length+' câu.';
    }
  }
}
new Phaser.Game({type:Phaser.CANVAS,parent:'stage',width:1280,height:720,
  backgroundColor:'#08c8b9',scene:FruitQuiz,audio:{noAudio:true},banner:false});
