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

const ctaDefaults={
  "welcomeText": "Chào mừng bé trở lại với",
  "subHeading": "Trước khi bắt đầu…",
  "subMessage": "Đăng ký kênh để khám phá thêm nhiều câu đố vui!",
  "subButton": "Đăng ký",
  "endHeading": "Chọn thử thách tiếp theo nhé!",
  "endMessage": "Nhớ thích video và đăng ký kênh nhé!",
  "endButton": "Thích & Đăng ký"
};
const ctaFields=Object.fromEntries(Object.keys(ctaDefaults).flatMap(key=>[[key+'_vi',''],[key+'_en','']]));
const defaults = {stageEnabled:true,stageEffect:'curtain',stageSeconds:3,stageTitle2:'',stageTitle3:'',stageCaption:'',gameplay:'single',comicTheme:'blue',...ctaFields,endCTA:true,welcomeTime:2.35,gridTime:3.9,countdownTime:3,subscribeTime:4.2,videoIntro:true,introGrid:true,introCountdown:true,videoCTA:true,brandEnabled:true,channelName:'',channelLogo:'',brandOpacity:42,prompt:"Đây là quả gì?",language:'vi',quizTitle:'Đoán tên {n} loại quả',guess:5,reveal:3,background:'#07d6c2',motion:!matchMedia("(prefers-reduced-motion: reduce)").matches,pattern:true,sound:true,volume:55,music:true,musicVolume:32};
const preferences = {...defaults};
function readOptions(values) {
  for (const [key,initial] of Object.entries(defaults)) {
    const value = values?.[key];
    if (typeof value !== typeof initial) continue;
    if(['welcomeTime','subscribeTime','gridTime','countdownTime'].includes(key) && !(value>=1 && value<=30)) continue;
    if(key==='countdownTime' && !Number.isInteger(value)) continue;
    if(key==='stageEffect' && !['curtain','cloud','stars'].includes(value)) continue;
    if(key==='stageSeconds' && !(value>=1 && value<=30)) continue;
    if(key==='gameplay' && !Object.hasOwn(gameplay,value)) continue;
    if(key==='comicTheme' && !Object.hasOwn(comicThemes,value)) continue;
    if (key === 'language' && !['vi','en'].includes(value)) continue;
    if(key==='channelLogo' && value && !value.startsWith('data:image/png;base64,')) continue;
    if(key==='brandOpacity' && !(value>=10 && value<=100)) continue;
    if (key === 'background' && !/^#[0-9a-f]{6}$/i.test(value)) continue;
    if (['volume','musicVolume'].includes(key) && !(value >= 0 && value <= 100)) continue;
    if (['guess','reveal'].includes(key) && !(value >= .5 && value <= 120)) continue;
    if(key==='prompt' && (!value.trim() || value.length>80)) continue;
    preferences[key] = key === 'quizTitle' ? value.trim().slice(0,80) || translate(defaults.quizTitle, preferences.language) : value;
  }
}

const tracks = Object.fromEntries(['orchard','intro','next','reveal','finish'].map(name => {
  const track = new Audio('assets/audio/'+name+'.wav');
  track.loop = name === 'orchard';
  return [name,track];
}));
const suspendedTracks = new Set();
function stopAudio() {
  suspendedTracks.clear();
  for (const track of Object.values(tracks)) {
    track.pause();
    track.currentTime = 0;
  }
}
function playTrack(track) {
  track.play().catch(error => {
    if (error.name !== 'AbortError') console.warn('Audio playback failed',error);
  });
}
function cue(name) {
  const music = name === 'orchard';
  const volume = music ? preferences.musicVolume : preferences.volume;
  if (!(music ? preferences.music : preferences.sound) || !volume) return;
  const track = tracks[name];
  track.volume = volume/100;
  track.currentTime = 0;
  playTrack(track);
}
function pauseAudio() {
  for (const track of Object.values(tracks)) {
    if (!track.paused) {
      suspendedTracks.add(track);
      track.pause();
    }
  }
}
function resumeAudio() {
  suspendedTracks.forEach(playTrack);
  suspendedTracks.clear();
}

let comicMode = true;
let backgroundImage = '';

let rounds = defaultRounds;
// Large image episodes may exceed localStorage. Commit the new record before
// switching the pointer so a failed save leaves the previous episode intact.
async function episodeRecord(action,id,data){
  const db=await new Promise((resolve,reject)=>{
    const request=indexedDB.open('quiz-episodes',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('episodes');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('episodes',action==='get'?'readonly':'readwrite');
      const store=tx.objectStore('episodes');
      const request=action==='put'?store.put(data,id):action==='get'?store.get(id):store.delete(id);
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close();}
}
async function saveEpisode(data){
  const previous=JSON.parse(localStorage.getItem(storageKey) || 'null')?.record;
  try{localStorage.setItem(storageKey,JSON.stringify(data));}
  catch(err){
    if(err.name!=='QuotaExceededError') throw err;
    const id=crypto.randomUUID();
    await episodeRecord('put',id,data);
    try{localStorage.setItem(storageKey,JSON.stringify({record:id}));}
    catch(e){await episodeRecord('delete',id);throw e;}
  }
  if(previous) episodeRecord('delete',previous).catch(()=>{});
}
async function loadEpisode(){
try {
  let payload=JSON.parse(localStorage.getItem(storageKey));
  if(payload?.record) payload=await episodeRecord('get',payload.record);
  const saved = Array.isArray(payload) ? payload : payload?.rounds;
  readOptions(payload?.options);
  if(payload?.options?.introGrid===undefined) preferences.introGrid=preferences.videoIntro && preferences.gameplay!=='math';
  if(payload?.options?.introCountdown===undefined) preferences.introCountdown=preferences.gameplay!=='math';
  if(payload?.options?.endCTA===undefined) preferences.endCTA=preferences.videoCTA;
  comicMode = payload?.comicMode ?? (!payload?.backgroundImage && (!payload?.options?.background || payload.options.background===defaults.background));
  if (isImageUrl(payload?.backgroundImage) || /^data:image\/jpeg;base64,/.test(payload?.backgroundImage))
    backgroundImage = payload.backgroundImage;
  if (Array.isArray(saved) && saved.length && saved.every(row =>
    Array.isArray(row) && !roundProblem(preferences.gameplay,row) &&
    typeof row[1] === 'string' && row[1].trim() && row[1].length <= 40 &&
    Number.isInteger(row[2]) && levels[row[2]])) rounds = saved; else preferences.gameplay='single';
} catch { /* Missing or unavailable storage: keep the built-in questions. */ }

  rounds=stageRows(preferences.gameplay,rounds);
}

// Browsers assign opaque origins to local files. Match the expected window
// as well as the origin for messages between the editor and its preview.
const previewOrigin=location.protocol==='file:'?'*':location.origin;
function previewSender(event,source){
  return event.source===source && (event.origin===location.origin || (previewOrigin==='*' && event.origin==='null'));
}
const t = text => translate(text, preferences.language);
function playHint(){
  if(['choice','math'].includes(preferences.gameplay)) return t('Chọn một đáp án nhé!');
  if(preferences.gameplay==='letter') return t('Kể tên theo chữ cái nhé!');
  return t('Nhìn hình và nói đáp án nhé!');
}
const settingsLabels = bindLabels(document.querySelector('#settings'));
function applyLanguage() {
  document.documentElement.lang = preferences.language;
  settingsLabels(preferences.language);
  screenButton.textContent = document.fullscreenElement ? t('Thoát toàn màn hình') : t('⛶ Toàn màn hình');
}
function setupEditor(onSave) {
  const language = document.querySelector('#language');
  const local = text => translate(text,language.value);
  const editorLabels = bindLabels(editor);
  const title = document.querySelector('#quizTitle');
  const promptField = document.querySelector('#prompt');
  const template = document.querySelector('#gameplay');
  const drafts = new Map();
  let draftMode;
  for(const [id,spec] of Object.entries(gameplay)) template.add(new Option(spec.label,id));
  template.onchange = () => {
    drafts.set(draftMode,{items:readRows(),heading:title.value,question:promptField.value});
    draftMode=template.value;
    const spec=gameplay[draftMode], draft=drafts.get(draftMode);
    title.value=draft?.heading ?? local(spec.title);
    promptField.value=draft?.question ?? local(spec.prompt);
    rows.replaceChildren();
    loadRows(draft?.items ?? templateRounds(draftMode));
    updateTemplateControls();
  };
  function updateTemplateControls(){


    for(const opt of template.options) opt.text=local(gameplay[opt.value].label);
  }
  function showCTAFields(){
    for(const key of Object.keys(ctaFields)){
      const input=document.getElementById(key);
      input.hidden=input.lang!==language.value;
      input.placeholder=translate(ctaDefaults[key.slice(0,-3)],input.lang);
    }
  }
  language.onchange = () => {
    editorLabels(language.value);
    highlightTheme();
    showCTAFields();
    error.textContent = '';
    [title,promptField].forEach((input,i)=>{
      const standard=gameplay[template.value][i?'prompt':'title'];
      if([standard,translate(standard,'en')].includes(input.value)) input.value=local(standard);
    });
    updateTemplateControls();
    for (const row of rows.children) row.refreshLabels();
    summarize();
  };
  editor.addEventListener('invalid', event => {
    const section = event.target.closest('details');
    if(section?.classList.contains('question-card')){
      selectStage(section.stage());
      document.querySelector('#questions').open=true;
    }
    if(section) section.open=true;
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
  const gallery=document.querySelector('#theme-gallery');
  const selectedTheme=document.querySelector('#comicTheme');
  function highlightTheme(){
    for(const button of gallery.children){
      button.setAttribute('aria-pressed',String(button.value===selectedTheme.value));
      button.lastElementChild.textContent=comicThemes[button.value][language.value==='en'?1:0];
    }
  }
  for(const key of Object.keys(comicThemes)){
    const button=document.createElement('button');
    button.type='button';
    button.value=key;
    const canvas=document.createElement('canvas');
    canvas.width=320; canvas.height=180;
    button.append(canvas,document.createElement('span'));
    button.onclick=()=>{selectedTheme.value=key;highlightTheme();};
    gallery.append(button);
  }
  const patternField=document.getElementById('pattern');
  function drawGallery(){
    for(const button of gallery.children){
      const canvas=button.querySelector('canvas');
      if(canvas.dataset.pattern===String(patternField.checked)) continue;
      canvas.dataset.pattern=String(patternField.checked);
      const ctx=canvas.getContext('2d');
      ctx.setTransform(.25,0,0,.25,160,90);
      drawComic(button.value,(id,size,depth,paint)=>{
        if(id==='comic-dots' && !patternField.checked) return;
        ctx.save();
        paint(ctx);
        ctx.restore();
      });
    }
  }
  patternField.addEventListener('change',drawGallery);
  function showBackground() {
    if(mode.value==='comic') drawGallery();
    gallery.hidden=mode.value!=='comic';
    highlightTheme();
    document.querySelector('#background').closest('label').style.display=mode.value==='comic'?'none':'';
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
    } catch { if(version===fileVersion) error.textContent = local('Không đọc được ảnh nền.'); }
    finally {
      URL.revokeObjectURL(objectUrl);
      if(version===fileVersion) { reading = false; showBackground(); }
    }
  };
  let activeStage=0, rowId=0;
  const tabs=document.querySelector('#round-tabs');
  const search=document.querySelector('#question-search');
  search.oninput=summarize;
  function selectStage(stage){
    search.value='';
    activeStage=stage;
    summarize();
  }
  stageNames.forEach((_,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.onclick=()=>selectStage(i);
    tabs.append(button);
  });
  function loadRows(items){
    rows.replaceChildren();
    search.value='';
    activeStage=0;
    stageRows(template.value,items).forEach(item=>addRow(item));
    summarize();
  }
  function addRow([key='',name='',level=0,stage=activeStage,question='',...extra]){
    const spec=gameplay[template.value];
    const row=document.createElement('details');
    row.className='question-card';
    const summary=document.createElement('summary'), body=document.createElement('div');
    body.className='question-body';
    row.append(summary,body);
    const bindings=[];
    function labeled(caption,control){
      const label=document.createElement('label'),span=document.createElement('span');
      label.append(span,control);
      bindings.push(()=>span.textContent=local(caption));
      body.append(label);
      return control;
    }
    function input(caption,value,max,required=false){
      const control=document.createElement('input');
      control.value=value ?? '';control.maxLength=max;control.required=required;
      return labeled(caption,control);
    }
    function checkGroup(caption,names,selected){
      const box=document.createElement('fieldset'),legend=document.createElement('legend');
      box.className='question-checks';
      box.append(legend);
      bindings.push(()=>legend.textContent=local(caption));
      const checks=names.map((text,i)=>{
        const label=document.createElement('label'),check=document.createElement('input'),span=document.createElement('span');
        check.type='checkbox';
        check.checked=i===Number(selected);
        check.onchange=()=>{
          checks.forEach(other=>other.checked=other===check);
          if(caption==='Vòng') selectStage(i);
        };
        label.append(check,span);
        box.append(label);
        bindings.push(()=>span.textContent=local(text));
        return check;
      });
      body.append(box);
      return ()=>checks.findIndex(check=>check.checked);
    }
    function picture(caption,initial,required){
      let stored=uploadedPicture(initial)?initial:'', version=0;
      const url=input(caption,stored?'':pictureSource(initial),4096,required && !stored);
      const picker=document.createElement('input'), thumb=new Image(), clear=document.createElement('button');
      const wrap=document.createElement('div');
      wrap.className='picture-tools';picker.type='file';picker.accept='image/*';
      clear.type='button';
      bindings.push(()=>{
        url.placeholder=local('URL ảnh hoặc assets/…');
        picker.setAttribute('aria-label',local('Tải ảnh lên')+' · '+local(caption));
        clear.textContent=local('Xóa ảnh');
      });
      wrap.append(picker,thumb,clear);body.append(wrap);
      const field={get value(){return stored || url.value.trim();}};
      function refresh(){
        const value=field.value;
        url.required=required && !stored;
        thumb.hidden=!isClueImage(value);
        if(!thumb.hidden) thumb.src=pictureSource(value);else thumb.removeAttribute('src');
        clear.hidden=!value;
        url.setCustomValidity(value && !isClueImage(value) && value!==initial?local('Hãy tải ảnh lên hoặc nhập URL ảnh.'):'');
      }
      url.oninput=()=>{version++;stored='';picker.value='';refresh();};
      clear.onclick=()=>{url.value='';url.oninput();summarize();};
      picker.onchange=async()=>{
        const file=picker.files[0];
        if(!file) return;
        const request=++version, objectUrl=URL.createObjectURL(file);
        url.setCustomValidity(local('Đang đọc ảnh…'));
        try{
          const img=new Image();img.src=objectUrl;await img.decode();
          if(request!==version || !row.isConnected) return;
          const scale=Math.min(1,800/img.width,800/img.height);
          const canvas=document.createElement('canvas');
          canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
          canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
          stored=canvas.toDataURL('image/webp',.82);
          url.value='';refresh();summarize();
        }catch{
          if(request===version){refresh();error.textContent=local('Không đọc được ảnh.');}
        }finally{URL.revokeObjectURL(objectUrl);}
      };
      refresh();
      return field;
    }
    function button(text,action){
      const btn=document.createElement('button');
      btn.type='button';btn.onclick=action;
      bindings.push(()=>btn.textContent=local(text));
      return btn;
    }
    const prompt=input('Câu hỏi',question,80);
    const stageValue=checkGroup('Vòng',stageNames,stage);
    const difficultyValue=checkGroup('Độ khó',levels,level);
    const photo=usesPhoto(template.value)?picture('Hình minh họa',key,true):null;
    const multiple=['choice','math'].includes(template.value);
    const answer=multiple?null:input(template.value==='letter'?'Đáp án gợi ý 1':'Đáp án',name,40,true);
    const group='answer-'+(++rowId);
    const fields=spec.fields.map((caption,i)=>{
      const choice=multiple && ['A','B','C'].includes(caption);
      const required=template.value!=='letter' || i<3;
      if(isPictureField(template.value,i)) return picture(caption,extra[i] || '',required);
      const field=input(caption,extra[i],choice?40:2048,required);
      if(choice){
        const radio=document.createElement('input');
        radio.type='radio';radio.name=group;radio.required=true;
        radio.checked=name?extra[i]===name:caption==='A';
        const correctLabel=document.createElement('label'),text=document.createElement('span');
        correctLabel.className='choice-toggle';
        correctLabel.append(radio,text);
        field.parentElement.after(correctLabel);
        bindings.push(()=>{text.textContent=local('Đáp án đúng');radio.setAttribute('aria-label',local('Đáp án đúng')+' '+caption);});
        field.correct=radio;
      }
      return field;
    });
    row.stage=stageValue;
    row.read=()=>[photo?.value || '',answer?answer.value.trim():fields.find(f=>f.correct?.checked)?.value.trim() || '',difficultyValue(),row.stage(),prompt.value.trim(),...fields.map(f=>f.value.trim())];
    row.refreshLabels=()=>{
      bindings.forEach(fn=>fn());
      prompt.placeholder=promptField.value;
    };
    row.refreshSummary=(i)=>{
      const item=row.read();
      const clue=template.value==='math'?fields[0].value:prompt.value || item[1] || promptField.value;
      summary.textContent='#'+(i+1)+' · '+clue+' — '+local(levels[item[2]]);
    };
    const actions=document.createElement('div');
    actions.className='question-actions';
    const previewButton=button('Xem thử',()=>{
      const invalid=[...body.querySelectorAll('input,select')].find(f=>!f.checkValidity());
      if(invalid){invalid.reportValidity();return;}
      const item=row.read(),problem=roundProblem(template.value,item);
      if(problem){error.textContent=local(problem);return;}
      previewButton.focus({preventScroll:true});
      const all=orderedRows();
      openRoundPreview(item,all.indexOf(row),all.length);
    });
    function move(offset){
      const peers=orderedRows().filter(peer=>peer.stage()===row.stage());
      const target=peers[peers.indexOf(row)+offset];
      if(target) offset<0?target.before(row):target.after(row);
    }
    actions.append(previewButton,button('Nhân bản',()=>{
      search.value='';const copy=addRow(row.read());row.after(copy);copy.open=true;copy.scrollIntoView({block:'nearest'});
    }),button('↑',()=>move(-1)),button('↓',()=>move(1)),button('Xóa câu',()=>row.remove()));
    body.append(actions);
    row.refreshLabels();
    rows.append(row);
    return row;
  }
  function orderedRows(){return Array.from(rows.children).sort((a,b)=>a.stage()-b.stage());}
  function readRows(){return orderedRows().map(row=>row.read());}
  const previewDialog=document.querySelector('#question-preview');
  const previewFrame=previewDialog.querySelector('iframe');
  const reveal=previewDialog.querySelector('.reveal');
  let previewData;
  function openRoundPreview(row,index,count){
    const options={...preferences};
    for(const key of Object.keys(defaults)){
      const field=document.getElementById(key);
      options[key]=field.type==='checkbox'?field.checked:field.type==='number'?field.valueAsNumber:field.value;
    }
    const source=mode.value==='url'?link.value.trim():mode.value==='file'?upload:'';
    previewData={row,index,count,options,comic:mode.value==='comic',background:source};
    const scrollTop=editor.scrollTop;
    previewDialog.onclose=()=>{
      previewFrame.removeAttribute('src');
      previewData=null;
      editor.scrollTop=scrollTop;
    };
    previewDialog.querySelector('h2').textContent=local('Xem thử')+' · '+local('Câu ')+(index+1);
    reveal.disabled=true;
    reveal.textContent=local('Bật mí');
    previewDialog.querySelector('.back').textContent=local('Quay lại');
    previewDialog.querySelector('output').textContent='';
    previewDialog.showModal();
    previewFrame.src=location.href.split('#')[0]+'#question-preview';
  }
  window.addEventListener('message',event=>{
    if(!previewDialog.open || !previewSender(event,previewFrame.contentWindow)) return;
    if(event.data==='preview-ready') event.source.postMessage({type:'preview-round',...previewData},previewOrigin);
    if(event.data==='preview-playing') reveal.disabled=false;
    if(event.data==='preview-error') previewDialog.querySelector('output').textContent=local('Không tải được ảnh câu {n}. Hãy kiểm tra cài đặt.').replace('{n}',previewData.index+1);
  });
  reveal.onclick=()=>{previewFrame.contentWindow.postMessage('preview-reveal',previewOrigin);reveal.disabled=true;};
  previewDialog.querySelector('.back').onclick=()=>previewDialog.close();
  const form = document.querySelector('#data-form');
  function showStageControls(){
    for(const input of document.querySelectorAll('#stage-settings input:not(#stageEnabled),#stage-settings select')) input.disabled=!document.querySelector('#stageEnabled').checked;
  }
  document.querySelector('#stageEnabled').onchange=showStageControls;
  const report = document.querySelector('#script-report');
  const picker = document.querySelector('#script-file');
  const field = key=>document.getElementById(key);
  function summarize(){
    const count = rows.childElementCount;
    let introSeconds=(field('videoIntro').checked?Number(field('welcomeTime').value):0)
      +(field('introGrid').checked?Number(field('gridTime').value):0)+(field('introCountdown').checked?Number(field('countdownTime').value):0);
    const counts=[0,0,0];
    orderedRows().forEach((row,i)=>{
      counts[row.stage()]++;
      row.refreshSummary(i);
      const query=search.value.trim().toLocaleLowerCase();
      row.hidden=row.stage()!==activeStage || (query && !row.read().concat(row.firstChild.textContent).join(' ').toLocaleLowerCase().includes(query));
    });
    [...tabs.children].forEach((tab,i)=>{
      tab.textContent=(i+1)+'. '+local(stageNames[i])+' ('+counts[i]+')';
      tab.setAttribute('aria-pressed',String(activeStage===i));
    });
    if(field('stageEnabled').checked) introSeconds+=Number(field('stageSeconds').value)*Math.max(0,counts.filter(Boolean).length-1);
    if(template.value!=='math' && field('videoCTA').checked) introSeconds+=Number(field('subscribeTime').value);
    const seconds=introSeconds+count*(Number(field('guess').value)+Number(field('reveal').value));
    field('duration').textContent = count+local(' câu')+' · ≈ '+Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
  }
  rows.addEventListener('input',summarize);
  new MutationObserver(summarize).observe(rows,{childList:true});
  for(const id of ['stageEnabled','stageSeconds','guess','reveal','language','videoIntro','introGrid','introCountdown','videoCTA','welcomeTime','subscribeTime','gridTime','countdownTime']) field(id).addEventListener('input',summarize);
  field('export-script').onclick = async()=>{
    if(!form.reportValidity()) return;
    const items = readRows();
    if(!items.length || items.some(row=>!row[1] || roundProblem(template.value,row))){
      report.textContent=local('Kiểm tra lại ảnh và đáp án trước khi xuất.');
      return;
    }
    const meta = Object.fromEntries(episodeFields.map(key=>[key,field(key).value]));
    meta.quizTitle=title.value.trim() || local(defaults.quizTitle);
    meta.guess=Number(meta.guess);
    meta.reveal=Number(meta.reveal);
    try {
      const data=await createScriptBook(items,meta).xlsx.writeBuffer();
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
      a.download=meta.quizTitle.replaceAll('{n}',items.length).replace(/[^\p{L}\p{N} _-]/gu,'_')+'-'+meta.language+'.xlsx';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      report.textContent='';
    } catch {report.textContent=local('Không thể xuất Excel.');}
  };
  let revision=0;
  editor.addEventListener('close',()=>{revision++;report.textContent='';});
  field('import-script').onclick=()=>picker.click();
  picker.onchange=async()=>{
    const source=picker.files[0];
    if(!source) return;
    picker.value='';
    const request=++revision;
    report.textContent=local('Đang đọc Excel…');
    try{
      const {items,options}=await readScript(source,local);
      if(request!==revision || !editor.open) return;
      report.textContent='';
      if(!window.confirm(source.name+' · '+items.length+local(' câu')+'\n'+local('Thay bản nháp bằng kịch bản này? Bấm Lưu để áp dụng.'))) return;
      rows.replaceChildren();
      if(options.language){
        language.value=options.language;
        language.onchange();
        for(const key of episodeFields) field(key).value=options[key];
      }
      template.value=draftMode=options.gameplay || 'single';
      drafts.clear();
      updateTemplateControls();
      loadRows(items);
      error.textContent='';
      report.textContent=local('Đã nhập bản nháp. Bấm Lưu để áp dụng.');
    }catch(err){
      if(request===revision) report.textContent=err.name==='ScriptError'?err.message:local('Không đọc được tệp .xlsx. Hãy dùng mẫu đã xuất.');
    }
  };
  const logoFile=field('logo-file');
  let logoRevision=0, logoLoading=false;
  function setLogo(data){
    ++logoRevision;
    logoLoading=false;
    logoFile.value='';
    field('channelLogo').value=data;
    const preview=field('logo-preview');
    preview.hidden=!data;
    if(data) preview.src=data;
    else preview.removeAttribute('src');
    field('remove-logo').hidden=!data;
  }
  field('remove-logo').onclick=()=>setLogo('');
  logoFile.onchange=async()=>{
    const file=logoFile.files[0];
    if(!file) return;
    const revision=++logoRevision;
    const url=URL.createObjectURL(file);
    logoLoading=true;
    error.textContent='';
    try{
      const img=new Image();
      img.src=url;
      await img.decode();
      if(revision!==logoRevision) return;
      const canvas=document.createElement('canvas');
      const ratio=Math.min(1,320/Math.max(img.naturalWidth,img.naturalHeight));
      canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));
      canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
      setLogo(canvas.toDataURL('image/png'));
    }catch{
      if(revision===logoRevision) error.textContent=local('Không đọc được logo.');
    }finally{
      URL.revokeObjectURL(url);
      if(revision===logoRevision) logoLoading=false;
    }
  };
  settings.disabled = false;
  settings.onclick = () => {
    setLogo(preferences.channelLogo);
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
    mode.value = upload ? 'file' : link.value ? 'url' : comicMode ? 'comic' : 'color';
    showBackground();
    rows.replaceChildren();
    editorLabels(language.value);
    showCTAFields();
    drafts.clear();
    draftMode=template.value;
    updateTemplateControls();
    showStageControls();
    loadRows(rounds);
    error.textContent = '';
    editor.showModal();
    pauseAudio();
  };
  document.querySelector('#sample-episode').onclick=()=>{
    if(!window.confirm(local('Thay bộ câu hỏi đang soạn bằng tập mẫu 3 vòng?'))) return;
    rows.replaceChildren();
    loadRows(templateRounds(template.value));
  };
  function newQuestion(key,name){
    search.value='';
    const row=addRow([key,name,0,activeStage]);
    summarize();row.open=true;row.querySelector('input').focus();
  }

  document.querySelector('#add').onclick=()=>newQuestion('','');
  document.querySelector('#restore-defaults').onclick = () => {
    if (!window.confirm(local('Khôi phục cài đặt gốc? Bộ câu hỏi tùy chỉnh, ảnh nền và mọi thay đổi chưa lưu sẽ bị xóa.'))) return;
    try {
      localStorage.removeItem(storageKey);
    } catch {
      error.textContent = local('Không thể khôi phục. Hãy kiểm tra quyền lưu trữ của trình duyệt.');
      return;
    }
    ++fileVersion;
    comicMode = true;
    backgroundImage = '';
    rounds = stageRows('single',defaultRounds);
    readOptions(defaults);
    editor.close();
    onSave();
  };
  document.querySelector('#cancel').onclick = () => editor.close();
  document.querySelector('#data-form').onsubmit = async event => {
    event.preventDefault();
    if(logoLoading){error.textContent=local('Đang đọc logo…');return;}
    const next = readRows();
    if (!next.length || next.some(([,answer]) => !answer)) {
      error.textContent = local('Cần ít nhất một câu hỏi và mỗi câu phải có đáp án.');
      return;
    }
    const invalid=next.findIndex(row=>roundProblem(template.value,row));
    if(invalid>=0){
      error.textContent='#'+(invalid+1)+' · '+local(roundProblem(template.value,next[invalid]));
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
      error.textContent = reading ? local('Đang đọc ảnh nền…') : local('Hãy chọn ảnh nền trên máy.');
      return;
    }
    if (mode.value === 'url' && !isImageUrl(source)) {
      error.textContent = local('Hãy nhập URL ảnh nền http:// hoặc https://.');
      return;
    }
    form.inert=true;
    try { await saveEpisode({rounds:next,options,comicMode:mode.value==='comic',backgroundImage:source}); }
    catch {
      error.textContent = local('Trình duyệt không cho lưu dữ liệu. Hãy kiểm tra quyền lưu trữ.');
      return;
    }
    finally { form.inert=false; }
    comicMode = mode.value==='comic';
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

const main = document.querySelector('main');
const screenButton = document.querySelector('#screen');
let hideControls;
function showControls(){
  clearTimeout(hideControls);
  main.classList.remove('clean');
  if(document.fullscreenElement) hideControls=setTimeout(()=>main.classList.add('clean'),2000);
}
screenButton.onclick=async()=>{
  try {
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { document.querySelector('#hint').textContent=t('Trình duyệt không hỗ trợ toàn màn hình.'); }
};
document.addEventListener('fullscreenchange',()=>{
  screenButton.textContent=document.fullscreenElement?t('Thoát toàn màn hình'):t('⛶ Toàn màn hình');
  if(document.fullscreenElement && main.classList.contains('clean')) return;
  showControls();
});
document.addEventListener('pointermove',e=>{
  if(document.fullscreenElement && e.clientY>main.getBoundingClientRect().bottom-100) showControls();
});
main.addEventListener('pointerdown',showControls);
document.addEventListener('keydown',e=>{
  if(editor.open || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  if(e.code==='Tab') showControls();
  if(e.code==='Space' && document.fullscreenElement){
    e.preventDefault();
    (pauseButton.hidden?restartButton:pauseButton).click();
    main.classList.add('clean');
  }
});
function hasLogo(){
  return preferences.brandEnabled && !!preferences.channelLogo;
}
function renderBrand(){
  for(const pair of document.querySelectorAll('.brand-pair')){
    const [logo,name]=pair.children;
    logo.hidden=!hasLogo();
    if(hasLogo()) logo.src=preferences.channelLogo;
    else logo.removeAttribute('src');
    name.textContent=preferences.brandEnabled?preferences.channelName.trim():'';
    name.style.opacity=preferences.brandOpacity/100;
    name.style.fontSize='2.15cqw';
    if(name.offsetWidth){
      const available=pair.clientWidth*(hasLogo()?.86:1);
      name.style.fontSize=2.15*Math.min(1,available/name.offsetWidth)+'cqw';
    }
  }
}
function fitCoverTitle(){
  if(cover.hidden || !coverTitle.offsetWidth) return;
  const scale=Math.min(1,coverTitle.parentElement.clientWidth*.94/coverTitle.offsetWidth);
  coverTitle.style.transform='scale('+scale+')';
}
new ResizeObserver(fitCoverTitle).observe(cover);
function showCover(){
  cover.hidden=false;
  cover.classList.toggle('comic',comicMode);
  cover.classList.toggle('moving',preferences.motion);
  coverTitle.replaceChildren();
  for(const part of displayTitle().split(/(\d+)/)){
    const span=document.createElement(/^\d+$/.test(part)?'strong':'span');
    span.textContent=part;
    coverTitle.append(span);
  }
  const grid=document.querySelector('#cover-grid');
  const rims=['#ff79bb','#b2f349','#ffda35','#b593ff','#ff9651'];
  grid.replaceChildren();
  for(let i=0;i<10;i++){
    const row=rounds[i%rounds.length];
    const [key,name]=row, clue=row[5];
    const tile=document.createElement('div');
    tile.className='fruit-tile';
    tile.style.setProperty('--delay',(-i*.48)+'s');
    tile.style.setProperty('--rim',rims[(i+Math.floor(i/5)*2)%5]);
    if(i===9 && rounds.length>12){
      tile.classList.add('bonus-tile');
      const count=document.createElement('strong');
      count.textContent='+'+(rounds.length-12);
      count.style.fontSize=Math.min(7.4,23/count.textContent.length)+'cqw';
      tile.append(count);
    }else if(!key && !isClueImage(clue)){
      tile.classList.add('template-tile');tile.textContent=clue;
    }else{
      const img=new Image();
      img.alt=name;
      const source=key || clue;
      img.src=pictureSource(source);
      tile.append(img);
    }
    grid.append(tile);
  }
  fitCoverTitle();
}

const videoCard=document.querySelector('#video-card');
const stack=videoCard.querySelector('.video-stack');
const emblem=stack.querySelector('.video-emblem');
const action=stack.querySelector('.video-action');
const slideMs=650, gridAnimationMs=3900;
function showVideoCard(kind){
  const channel=preferences.brandEnabled ? preferences.channelName.trim() : '';
  const welcome=kind==='welcome', end=kind==='end';
  videoCard.hidden=false;
  videoCard.dataset.kind=kind;
  stack.style.transform=emblem.style.transform=action.style.transform='';
  const heading=stack.querySelector('.video-heading');
  const name=stack.querySelector('.video-name');
  const detail=stack.querySelector('.video-detail');
  const custom=key=>preferences[key+'_'+preferences.language].trim();
  const copy=key=>(custom(key)||t(ctaDefaults[key])).replaceAll('{channel}',()=>channel);
  const headingKey=welcome?'welcomeText':end?'endHeading':'subHeading';
  heading.textContent=welcome && !channel && !custom(headingKey)?t('Chào mừng bé trở lại!'):copy(headingKey);
  const messageKey=end?'endMessage':'subMessage';
  detail.textContent=welcome?'':copy(messageKey);
  const inlineName=custom(headingKey).includes('{channel}') || (!welcome && custom(messageKey).includes('{channel}'));
  name.textContent=end||inlineName?'':channel;
  if(welcome && preferences.gameplay==='math'){
    heading.textContent=custom('welcomeText')?copy('welcomeText'):t('Chào các nhà toán học nhí!');
    detail.textContent=t('Khi thấy dấu hỏi, con hãy nói đáp án trước khi ngôi sao về đích nhé!');
  }
  name.style.fontSize='6cqw';
  if(name.offsetWidth>stack.clientWidth) name.style.fontSize=6*stack.clientWidth/name.offsetWidth+'cqw';
  emblem.replaceChildren();
  if(welcome||end){
    if(hasLogo()){
      const img=new Image();
      img.src=preferences.channelLogo;
      img.alt='';
      emblem.append(img);
    }else emblem.textContent='★';
  }
  action.hidden=welcome;
  action.style.display=welcome?'none':'flex';
  action.querySelector('span').textContent=copy(end?'endButton':'subButton');
  for(const element of [heading,detail,action]){
    element.style.fontSize='';
    if(!element.offsetHeight) continue;
    const maxHeight=videoCard.clientHeight*(element===action?.16:.21);
    let size=parseFloat(getComputedStyle(element).fontSize);
    while(element.offsetHeight>maxHeight && size>6){
      size*=.92;
      element.style.fontSize=size/videoCard.clientWidth*100+'cqw';
    }
  }
  statusText.textContent=[heading.textContent,name.textContent,detail.textContent].join(' ');
}

function animateVideoCard(ms){
  if(!preferences.motion) return;
  const ease=Phaser.Math.Easing.Back.Out(Math.min(1,ms/450));
  stack.style.transform='scale('+(.88+.12*ease)+')';
  emblem.style.transform='translateY('+Math.sin(ms/370)*.45+'cqw)';
  const tap=Math.max(0,Math.min(1,(ms-1400)/360));
  const bounce=Math.sin(tap*Math.PI);
  action.style.transform='scale('+(1-.1*bounce+.035*Math.sin(ms/245))+')';
  action.querySelector('svg').style.transform='rotate('+(Math.sin(ms/73)*bounce*35)+'deg)';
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
    editor.addEventListener('close', () => { if (!this.paused) resumeAudio(); });
    if(location.hash==='#question-preview' && parent!==window){
      this.isPreview=true;
      this.setupPreview();
      return;
    }
    setupEditor(() => { this.paintBackdrop(); this.ready(); });
    restartButton.onclick = () => this.phase === 'ready' ? this.play() : this.ready();
    pauseButton.onclick = () => {
      this.paused = !this.paused;
      cover.classList.toggle('frozen',this.paused);
      if (this.paused) pauseAudio(); else resumeAudio();
      document.querySelector('#hint').textContent = this.paused ? t('Đã tạm dừng') :
        this.phase === 'countdown' ? t('Sẵn sàng nào!') :
        this.phase === 'answer' ? t('Đây là đáp án!') : playHint();
      pauseButton.textContent = this.paused ? t('Tiếp tục') : t('Tạm dừng');
    };
    this.ready();
  }

  ready(message = displayTitle()) {
    stopAudio();
    applyLanguage();
    renderBrand();
    document.title = displayTitle();
    videoCard.style.transform=cover.style.transform='';
    cover.classList.remove('frozen');
    tracks.next.playbackRate=1;
    cover.hidden=videoCard.hidden=true;
    if(message===displayTitle()){
      if(preferences.videoIntro) showVideoCard('welcome');
      else if(preferences.introGrid) showCover();
    }
    document.querySelector('#stage').setAttribute('aria-label',displayTitle());
    this.phase = 'ready';
    this.paused = false;
    this.confetti.clear();
    this.layer.removeAll(true);
    if(cover.hidden && videoCard.hidden) this.layer.add(this.fitTitle(this.label(640,345,message,46)));
    pauseButton.disabled = true;
    pauseButton.textContent = t('Tạm dừng');
    restartButton.disabled = false;
    restartButton.textContent = t('▶ Bắt đầu');
    restartButton.hidden = false;
    pauseButton.hidden = true;
    document.querySelector('#hint').textContent = message === displayTitle() ? playHint() : message;
    statusText.textContent = message;
  }

  setupPreview(){
    main.classList.add('preview-mode');
    const notify=message=>parent.postMessage(message,previewOrigin);
    window.addEventListener('message',async event=>{
      if(!previewSender(event,parent)) return;
      if(event.data==='preview-reveal' && this.phase==='guess'){
        this.elapsed=preferences.guess*1000;
        this.update(0,0);
        return;
      }
      if(event.data?.type!=='preview-round') return;
      const {options,row,index,count,comic,background}=event.data;
      readOptions(options);
      preferences.sound=preferences.music=preferences.motion=false;
      rounds=Array(count);
      rounds[index]=row;
      comicMode=comic;
      backgroundImage=background;
      try{
        this.paintBackdrop();
        renderBrand();
        await this.loadRoundImages(row);
        this.begin(index);
        notify('preview-playing');
      }catch{notify('preview-error');}
    });
    notify('preview-ready');
  }

  async loadRoundImages(row){
    for(const key of roundImages(preferences.gameplay,row)){
      if (this.textures.exists(key)) continue;
      const photo = new Image();
      photo.src=pictureSource(key);
      let timeout;
      try {
        await Promise.race([photo.decode(), new Promise((_,reject) => {
          timeout = setTimeout(() => reject(new Error('timeout')),15000);
        })]);
      } finally { clearTimeout(timeout); }
      this.textures.addImage(key,photo);
    }
  }

  async play() {
    const missing=stageNames.filter((_,i)=>!rounds.some(row=>row[3]===i));
    if(missing.length){
      this.ready(t('Hãy thêm câu hỏi cho vòng: ')+missing.map(t).join(', '));
      return;
    }
    stopAudio();
    main.classList.add('clean');
    this.layer.removeAll(true);
    this.phase = 'loading';

    const settings = document.querySelector('#settings');
    settings.disabled = true;
    restartButton.disabled = true;
    let current = 0;
    try {
      for (const row of rounds) {
        current++;
        await this.loadRoundImages(row);
      }
      restartButton.textContent = t('Chơi lại');
      cover.hidden=true;
      this.startVideo();
    } catch {
      this.ready(t('Không tải được ảnh câu {n}. Hãy kiểm tra cài đặt.').replace('{n}',current));
    } finally {
      restartButton.disabled = false;
      settings.disabled = false;
    }
  }

  createComicBackground(){
    // Rasterize each layer once. Only transforms change during playback.
    const layer=(key,size,depth,paint)=>{
      const texture=this.textures.createCanvas(key,size,size);
      const ctx=texture.context;
      ctx.translate(size/2,size/2);
      paint(ctx);
      texture.refresh();
      return this.add.image(640,360,key).setDepth(depth);
    };
    return drawComic(preferences.comicTheme,layer);
  }

  paintBackdrop() {
    this.sky ??= this.add.graphics().setDepth(-.25);
    this.confetti ??= this.add.graphics().setDepth(1);
    this.sky.clear();
    this.backdrop ??= this.add.graphics().setDepth(-1);
    const g = this.backdrop.clear();
    this.setBackdropImage(backgroundImage);
    if(comicMode && this.comicTheme!==preferences.comicTheme){
      if(this.comic){
        for(const sprite of Object.values(this.comic)){
          const key=sprite.texture.key;
          sprite.destroy();
          this.textures.remove(key);
        }
      }
      this.comic=this.createComicBackground();
      this.comicTheme=preferences.comicTheme;
    }
    if(this.comic){
      this.comic.base.setVisible(comicMode);
      this.comic.rays.setVisible(comicMode).setRotation(0);
      this.comic.dots.setVisible(comicMode && preferences.pattern).setScale(1);
    }
    if(comicMode) return;
    const top = Phaser.Display.Color.HexStringToColor(preferences.background);
    const bottom = {r:Math.round(top.r*.78),g:Math.round(top.g*.78),b:Math.round(top.b*.85)};
    for (let y=0; y<720; y+=4) {
      const c=Phaser.Display.Color.Interpolate.ColorWithColor(
        top,bottom,720,y);
      g.fillStyle(Phaser.Display.Color.GetColor(c.r,c.g,c.b)).fillRect(0,y,1280,4);
    }
    if (!preferences.pattern || preferences.motion) return;
    // Neutral pattern for mixed topics.
    g.lineStyle(4,0xffffff,.13);
    for(let row=0;row<6;row++) for(let col=-1;col<9;col++) {
      const x=col*175+(row%2)*85, y=row*153+24;
      g.strokeCircle(x,y,18);
      g.lineBetween(x+58,y+52,x+82,y+52).lineBetween(x+70,y+40,x+70,y+64);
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
      if (revision === this.bgRevision) statusText.textContent = t('Không tải được ảnh nền; đang dùng màu nền.');
      return;
    }
    if (revision !== this.bgRevision) return;
    this.textures.addImage('quiz-background',img);
    this.bgScale=Math.max(1280/img.width,720/img.height);
    this.bgPhoto = this.add.image(640,360,'quiz-background').setDepth(-.5)
      .setScale(this.bgScale);
  }

  startVideo(){
    if(document.fullscreenElement) main.classList.add('clean');
    this.elapsed=0;
    this.paused=false;
    pauseButton.hidden=false;
    pauseButton.disabled=false;
    cover.classList.remove('frozen');
    if(!preferences.videoIntro){
      videoCard.hidden=true;
      return this.afterWelcome();
    }
    this.phase='welcome';
    showVideoCard('welcome');
    animateVideoCard(0);
    cue('intro');
  }

  startStageBreak(stage){
    this.phase='stageBreak';
    this.elapsed=0;
    this.layer.removeAll(true);
    this.confetti.clear();
    cover.hidden=videoCard.hidden=true;
    const heading=preferences['stageTitle'+(stage+1)].trim() || t(stageNames[stage]);
    const message=(preferences.stageCaption.trim() || t('Vòng')+' {n} / 3').replaceAll('{n}',String(stage+1));
    this.stageBackdrop=this.add.container();
    this.layer.add(this.stageBackdrop);
    if(preferences.stageEffect==='curtain'){
      this.curtains=[0,1].map(side=>{
        const cloth=this.add.graphics();
        cloth.fillStyle(0x143d79).fillRect(0,0,641,720);
        for(let x=0;x<640;x+=64){
          cloth.fillStyle(0x214f90).fillRect(x,0,30,720);
          cloth.fillStyle(0x103466).fillRect(x+48,0,16,720);
        }
        cloth.fillStyle(0xffdf54).fillRect(side?0:636,0,5,720);
        cloth.x=side*640;
        this.stageBackdrop.add(cloth);
        return cloth;
      });
    }else{
      const clouds=preferences.stageEffect==='cloud';
      const art=this.add.graphics();
      art.fillStyle(clouds?0x397d98:0x28375b).fillRect(0,0,1280,720);
      if(clouds){
        for(const [x,y,scale] of [[0,95,1],[1060,45,.9],[110,595,1.4],[970,570,1.5]]){
          art.fillStyle(0xdbf4ed,.85);
          for(const [dx,dy,r] of [[0,0,47],[55,-22,60],[117,0,43]]) art.fillCircle(x+dx*scale,y+dy*scale,r*scale);
        }
      }else{
        art.fillStyle(0xffe39b);
        for(const [x,y,r] of [[100,155,16],[310,70,9],[975,112,12],[1180,220,23],[178,540,13],[422,620,8],[936,562,19],[1105,648,10]]){
          const points=Array.from({length:8},(_,i)=>{
            const angle=i*Math.PI/4,size=i%2?r*.28:r;
            return {x:x+size*Math.cos(angle),y:y+size*Math.sin(angle)};
          });
          art.fillPoints(points,true);
        }
      }
      this.stageBackdrop.add(art);
    }
    const title=this.fitTitle(this.label(640,315,heading,92,'#ffdf54'));
    const caption=this.fitTitle(this.label(640,215,message,38));
    this.breakPanel=this.add.container(0,0,[title,caption]);
    this.layer.add(this.breakPanel);
    this.drawStageTransition(0);
    document.querySelector('#hint').textContent=heading;
    statusText.textContent=heading+'. '+message;
  }

  drawStageTransition(ms){
    const duration=preferences.stageSeconds*1000;
    const fadeTime=Math.min(620,duration*.24);
    const distance=Math.min(ms,duration-ms);
    const visible=preferences.motion?Phaser.Math.Easing.Sine.InOut(Phaser.Math.Clamp(distance/fadeTime,0,1)):1;
    const offset=1-visible;
    if(preferences.stageEffect==='curtain'){
      this.curtains[0].x=-640*offset;
      this.curtains[1].x=640+640*offset;
    }else{
      this.stageBackdrop.setAlpha(visible);
      if(preferences.stageEffect==='cloud') this.stageBackdrop.y=52*offset;
    }
    this.breakPanel.setAlpha(visible);
    this.breakPanel.y=preferences.stageEffect==='stars'?12*offset:0;
  }

  startMathQuestion(index){
    videoCard.hidden=cover.hidden=true;
    this.begin(index);
    if(index===0) cue('orchard');
  }

  afterWelcome(){
    if(!preferences.introGrid) return this.afterGrid();
    this.phase='grid';
    this.elapsed=0;
    this.visibleTiles=0;
    showCover();
    this.tiles=Array.from(document.querySelectorAll('.fruit-tile'));
    this.tiles.forEach(tile=>tile.style.opacity='0');
    cover.style.transform='translateX(100%)';
    statusText.textContent=displayTitle();
  }

  afterGrid(){
    if(preferences.videoCTA && preferences.gameplay!=='math') this.subscribeScene();
    else this.startCountdown();
  }

  subscribeScene(){
    cover.hidden=true;
    this.phase='subscribe';
    this.elapsed=0;
    this.rang=false;
    showVideoCard('subscribe');
    animateVideoCard(0);
  }

  updateVideo(delta){
    if(this.paused || editor.open) return;
    if(preferences.motion) this.animateBackdrop(delta);
    this.elapsed+=delta;
    const ms=this.elapsed;
    if(this.phase==='stageBreak'){
      if(ms>=preferences.stageSeconds*1000) return this.startMathQuestion(this.index+1);
      this.drawStageTransition(ms);
      return;
    }
    if(this.phase==='welcome'){
      animateVideoCard(ms);
      if(ms<preferences.welcomeTime*1000) return;
      return this.afterWelcome();
    }
    if(this.phase==='grid'){
      const gridMs=preferences.gridTime*1000;
      const animationTime=ms*gridAnimationMs/gridMs;
      const p=preferences.motion?Phaser.Math.Easing.Cubic.InOut(Math.min(1,animationTime/slideMs)):1;
      videoCard.style.transform='translateX('+(-100*p)+'%)';
      cover.style.transform='translateX('+(100-100*p)+'%)';
      if(p===1) videoCard.hidden=true;
      for(let i=0;i<this.tiles.length;i++){
        const age=animationTime-slideMs-i*215;
        if(age<0) break;
        const tile=this.tiles[i];
        if(i>=this.visibleTiles){
          this.visibleTiles=i+1;
          tile.style.opacity='1';
          tracks.next.playbackRate=1.05+i*.065;
          cue('next');
        }
        if(preferences.motion && tile.style.transform!=='none'){
          const pop=Phaser.Math.Easing.Back.Out(Math.min(1,age/355));
          tile.style.transform=age>=355?'none':'scale('+(.25+.75*pop)+')';
        }
      }
      if(ms>=gridMs){
        tracks.next.playbackRate=1;
        videoCard.style.transform=cover.style.transform='';
        this.afterGrid();
      }
      return;
    }
    animateVideoCard(ms);
    if(ms>=Math.min(1510,preferences.subscribeTime*430) && !this.rang){this.rang=true;cue('reveal');}
    if(ms>=preferences.subscribeTime*1000) this.startCountdown();
  }

  startCountdown() {
    videoCard.hidden=cover.hidden=true;
    if(!preferences.introCountdown){
      this.begin(0);
      cue('orchard');
      return;
    }
    this.phase='countdown';
    this.paused=false;
    this.elapsed=0;
    pauseButton.hidden=false;
    pauseButton.disabled=false;
    const message=t('Sẵn sàng nào!');
    document.querySelector('#hint').textContent=message;
    this.layer.add(this.label(640,137,message,72).setStroke('#073878',12));
    this.countLabel=this.label(640,397,String(preferences.countdownTime),268,'#ffec62').setStroke('#073878',22)
      .setShadow(0,12,'#064779',0,true,true);
    this.layer.add(this.countLabel);
    this.showCount(preferences.countdownTime);
  }

  showCount(number) {
    this.countLabel.setText(String(number)).setScale(preferences.motion?.78:1);
    statusText.textContent=t('Sẵn sàng nào!')+' '+number;
    cue('next');
  }

  begin(index) {
    this.layer.removeAll(true);
    this.index=index;
    this.phase='guess';
    this.confetti.clear();
    cue(index ? 'next' : 'intro');
    this.elapsed=0;
    this.paused=false;
    pauseButton.hidden = false;
    document.querySelector('#hint').textContent = playHint();
    pauseButton.disabled=false;
    pauseButton.textContent=t('Tạm dừng');
    const [key]=rounds[index];
    const difficulty=rounds[index][2];
    const g=this.add.graphics();
    this.layer.add(g);
    const x=48, width=216;
    for(const [left,w,color] of [[x,width,0x073878],[1016,216,0xffeb65]]){
      g.fillStyle(0x002448,.32).fillRoundedRect(left,44,w,66,33);
      g.fillStyle(color).fillRoundedRect(left,37,w,66,33);
    }
    const number=this.label(x+width/2,69,t(stageNames[rounds[index][3]])+' · '+(index+1)+'/'+rounds.length,30);
    number.setScale(Math.min(1,(width-22)/number.width)).setShadow(0,3,'#001735',2,true,true);
    this.layer.add(number);
    this.layer.add(this.label(1124,69,t(levels[difficulty]),30,'#073878').setShadow(0,2,'#c49635',1,true,true));
    const stage=preferences.gameplay==='math'?detectMathStage(rounds[index][5]):null;
    const defaultPrompt=stage && stage!=='warm' && preferences.prompt===t(gameplay.math.prompt)?t(stage==='missing'?'Số nào còn thiếu?':'Có tất cả bao nhiêu?'):preferences.prompt;
    const question=rounds[index][4] || defaultPrompt;
    this.title=this.label(640,67,question,58).setStroke('#073878',9);
    this.title.setWordWrapWidth(680,true);
    this.title.setScale(Math.min(1,700/this.title.width,108/this.title.height));
    this.layer.add(this.title);
    this.photo=null;
    this.choiceTiles=null;
    if(preferences.gameplay==='single'){
      const paper=this.add.graphics();
      paper.fillStyle(0x073878,.35).fillRoundedRect(-370,-211,740,444,44);
      paper.fillStyle(0xffffff).fillRoundedRect(-370,-222,740,444,44);
      const photo=this.add.image(0,0,key);
      photo.setScale(Math.min(680/photo.width,414/photo.height));
      this.card=this.add.container(640,352,[paper,photo]);
      this.layer.add(this.card);
      this.photo=photo;
      this.photoScale=photo.scaleX;
    }else this.buildTemplate(rounds[index]);
    if(preferences.motion) this.animateRound();
    // Keep the time cue below the photo, with a single moving marker.
    this.timer=this.add.graphics();
    this.layer.add(this.timer);
    this.drawTimer(1);
    statusText.textContent=t('Câu ')+(index+1)+t(' trên ')+rounds.length+'. '+question+' — '+preferences.guess+t(' giây.');
  }

  templateTile(x,y,w,h,value,image=false){
    const bg=this.add.graphics();
    bg.fillStyle(0x073878,.45).fillRoundedRect(x-w/2,y-h/2+7,w,h,32);
    bg.fillStyle(0xffffff).fillRoundedRect(x-w/2,y-h/2,w,h,32);
    this.card.add(bg);
    if(image && this.textures.exists(value)){
      const photo=this.add.image(x,y,value);
      photo.setScale(Math.min((w-24)/photo.width,(h-24)/photo.height));
      this.card.add(photo);
    }else{
      const label=this.label(x,y,value,Math.min(144,h*.48),'#123673');
      label.setScale(Math.min(1,(w-38)/label.width));
      this.card.add(label);
    }
    return bg;
  }

  buildTemplate(row){
    const key=row[0], fields=row.slice(5), mode=preferences.gameplay;
    this.card=this.add.container(640,352);
    this.layer.add(this.card);
    if(mode==='pair' || mode==='triple'){
      const spacing=mode==='pair'?410:355;
      fields.forEach((value,i)=>this.templateTile((i-(fields.length-1)/2)*spacing,0,spacing-28,326,value,isClueImage(value)));
      return;
    }
    if(mode==='letter'){
      this.templateTile(0,0,370,288,fields[0]);
      return;
    }
    const math=mode==='math';
    if(math){
      const expression=fields[0].includes('?') ? fields[0] : fields[0].split('=')[0].trim()+' = ?';
      const slot=expression.indexOf('?');
      const part=text=>this.label(0,0,text,108).setStroke('#103777',12);
      const left=part(expression.slice(0,slot));
      const result=part(row[1]).setColor('#ffeb65');
      const right=part(expression.slice(slot+1));
      const resultWidth=Math.max(result.width,result.setText('?').width);
      const width=left.width+resultWidth+right.width;
      left.x=(left.width-width)/2;
      result.x=left.x+(left.width+resultWidth)/2;
      right.x=(width-right.width)/2;
      this.mathSlot=result;
      this.card.add(this.add.container(0,-74,[left,result,right]).setScale(Math.min(1,1020/width)));
    }else this.templateTile(-310,0,510,374,key,true);
    this.choiceTiles=(math?fields.slice(1,4):fields.slice(0,3)).map((value,i)=>{
      const x=math?(i-1)*388:286, y=math?146:(i-1)*122, w=math?350:534;
      const bg=this.templateTile(x,y,w,84,'');
      const badge=this.add.circle(x-w/2+45,y,34,0xe24453);
      this.card.add([badge,this.label(badge.x,y,'ABC'[i],35)]);
      const label=this.label(x+32,y,value,42,'#122f54');
      label.setScale(Math.min(1,(w-110)/label.width));
      this.card.add(label);
      const hit=this.add.zone(x,y,w,84).setInteractive({useHandCursor:true});
      hit.on('pointerdown',()=>{
        if(this.phase!=='guess' || this.paused || editor.open) return;
        badge.setFillStyle(value===row[1]?0x368646:0xaa2639);
        this.elapsed=preferences.guess*1000;
      });
      this.card.add(hit);
      return {value,bg,x,y,w};
    });
  }

  drawTimer(fraction) {
    const g=this.timer.clear();
    const t=preferences.motion ? this.elapsed/1000 : 0;
    const left=300, right=980, y=640;
    const x=right-(right-left)*fraction;
    const navy=0x103777;
    // Shadow, white enamel rim and recessed track.
    g.fillStyle(0x062660,.46).fillRoundedRect(269,y-24,742,62,31);
    g.fillStyle(navy).fillRoundedRect(269,y-31,742,62,31);
    g.fillStyle(0xffffff).fillRoundedRect(273,y-27,734,54,27);
    g.fillStyle(0xc4d9ef).fillRoundedRect(280,y-20,720,40,20);
    g.fillStyle(0xe5f2fc).fillRoundedRect(280,y-15,720,35,17);
    // The colored section ahead of the star is the time remaining.
    const warm=Math.min(1,(1-fraction)*1.35);
    const color=Phaser.Display.Color.GetColor(Math.round(90+165*warm),Math.round(225-75*warm*warm),61);
    g.fillStyle(color).fillRoundedRect(x-18,y-18,right-x+36,36,18);
    g.fillStyle(0xffffff,.36).fillRoundedRect(x-8,y-14,right-x+16,9,4);
    for(let i=1;i<8;i++){
      const cx=left+i*85;
      if(Math.abs(cx-x)<43) continue;
      if(cx>x){
        g.fillStyle(0xffffff,.92).fillCircle(cx,y,5);
      }else{
        g.lineStyle(3,0x689ecb).beginPath().moveTo(cx-6,y).lineTo(cx-2,y+4).lineTo(cx+6,y-5).strokePath();
      }
    }
    // Checkered finish flag.
    g.fillStyle(navy).fillCircle(right,y,23);
    g.fillStyle(0xffffff).fillCircle(right,y,20);
    g.fillStyle(navy).fillRect(right-10,y-11,3,23);
    for(let i=0;i<4;i++) for(let j=0;j<3;j++){
      if((i+j)%2===0) g.fillRect(right-7+i*5,y-10+j*5,5,5);
    }
    const cy=y-3-3*Math.sin(t*5);
    for(let i=0;i<3;i++){
      const p=(t*1.3+i/3)%1;
      const sx=x-32-p*46, sy=cy+(i%2?1:-1)*(16+15*p);
      if(sx<left-18) continue;
      const r=6*Math.sin(p*Math.PI);
      g.fillStyle(0xffffff,.95).fillEllipse(sx,sy,r*2,r*.65).fillEllipse(sx,sy,r*.65,r*2.6);
    }
    // Rounded star with a face. Keep the eyes upright as the tips rock.
    const star=(radius,offset,color,stroke)=>{
      const points=Array.from({length:10},(_,i)=>{
        const angle=i*Math.PI/5-Math.PI/2+.09*Math.sin(t*3);
        const r=radius*(i%2?.63:1);
        return {x:x+r*Math.cos(angle),y:cy+offset+r*Math.sin(angle)};
      });
      g.fillStyle(color).fillPoints(points,true);
      g.lineStyle(stroke,color).strokePoints(points,true,true);
      for(const p of points) g.fillCircle(p.x,p.y,stroke/2);
    };
    star(35,3,navy,11);
    star(35,0,0xffffff,9);
    star(33,0,0xff9825,6);
    star(31,-2,0xffe44c,5);
    for(const side of [-1,1]){
      g.fillStyle(0xff8870).fillEllipse(x+side*15,cy+5,8,5);
      g.fillStyle(0x482554).fillEllipse(x+side*9,cy-3,5,8);
    }
    g.lineStyle(3,0x482554).beginPath().arc(x,cy+3,6,.25,Math.PI-.25).strokePath();
  }

  animateBackdrop(dt) {
    this.skyTime=(this.skyTime || 0)+dt/1000;
    const t=this.skyTime;
    if(comicMode){
      this.comic.rays.setRotation(t*comicThemes[this.comicTheme][6]);
      this.comic.dots.setScale(1+.075*Math.sin(t*1.55));
      return;
    }
    const g=this.sky.clear();
    if(this.bgPhoto){
      this.bgPhoto.setScale(this.bgScale*(1.035+.025*Math.sin(t*.36)));
    }
    if(!preferences.pattern) return;
    // Two layers of bubbles rise at different speeds along the sides.
    for(let i=0;i<26;i++){
      const near=i%3===0;
      const r=near?24+i%13:8+i%10;
      const y=780-((i*287+t*(near?42:23))%840);
      const offset=34+(i*71)%208+17*Math.sin(t*.95+i);
      const x=i%2?offset:1280-offset;
      if(i%4===1){
        const size=10+4*Math.sin(t*2+i);
        g.fillStyle(0xfff6ae,.69);
        for(const sign of [-1,1]){
          g.fillTriangle(x-size,y,x+size,y,x,y+sign*size*.20);
          g.fillTriangle(x,y-size*1.4,x,y+size*1.4,x+sign*size*.23,y);
        }
      }else{
        g.fillStyle(0xffffff,near?.12:.07).fillCircle(x,y,r);
        g.lineStyle(2,0xffffff,.31).strokeCircle(x,y,r);
        g.fillStyle(0xffffff,.6).fillCircle(x-r*.36,y-r*.45,r*.15);
      }
    }
  }

  celebrate(seconds) {
    const g=this.confetti.clear();
    if(seconds>1.7) return;
    const colors=[0xffda45,0xff6999,0x98ff79,0xffffff,0x986bff];
    for(let i=0;i<54;i++){
      const t=seconds-(i%7)*.026;
      if(t<0) continue;
      const side=i%2?1:-1;
      const x=640+side*(391+(38+i*47%270)*t+13*Math.sin(t*7+i));
      const y=464-(460+i*61%380)*t+545*t*t;
      const angle=i+t*(5+i%6);
      const dx=8*Math.cos(angle),dy=8*Math.sin(angle);
      g.lineStyle(3+3*Math.abs(Math.cos(angle)),colors[i%5],Math.min(1,(1.7-t)*3));
      g.lineBetween(x-dx,y-dy,x+dx,y+dy);
    }
  }

  animateRound(){
    const t=this.elapsed/1000;
    if(this.phase==='guess'){
      const enter=Phaser.Math.Easing.Back.Out(Math.min(1,t/.38));
      this.card.setScale(.87+.13*enter).setY(352+16*(1-enter)+5*Math.sin(t*2));
      this.photo?.setScale(this.photoScale*(.969+.031*Math.sin(t*1.8)));
      this.photo?.setAngle(1.2*Math.sin(t*1.6)*(this.index%2?1:-1));
    }else{
      const pop=Phaser.Math.Easing.Back.Out(Math.min(1,t/.34));
      this.answerLabel.setScale(this.answerScale*(.72+.28*pop));
      this.card.setY(330+4*Math.sin(t*2));
      this.celebrate(t);
    }
  }

  update(_,delta) {
    if(this.isPreview && delta!==0) return;
    if(['welcome','grid','subscribe','stageBreak'].includes(this.phase)) return this.updateVideo(delta);
    if(this.phase==='ready' && !videoCard.hidden){
      if(preferences.motion && !editor.open) this.animateBackdrop(delta);
      return;
    }
    if(!cover.hidden){
      if(comicMode && preferences.motion && !editor.open) this.animateBackdrop(delta);
      return;
    }
    if (!['countdown','guess','answer','done'].includes(this.phase) || this.paused || editor.open) return;
    if(preferences.motion) this.animateBackdrop(delta);
    if(this.phase==='done'){
      this.elapsed+=delta;
      if(preferences.motion) this.celebrate(this.elapsed/1000);
      if(preferences.endCTA) animateVideoCard(this.elapsed);
      return;
    }
    this.elapsed+=delta;
    if(this.phase==='countdown'){
      if(this.elapsed>=preferences.countdownTime*1000){
        this.begin(0);
        cue('orchard');
        return;
      }
      const number=preferences.countdownTime-Math.floor(this.elapsed/1000);
      if(this.countLabel.text!==String(number)) this.showCount(number);
      const progress=Math.min(1,(this.elapsed%1000)/320);
      this.countLabel.setScale(preferences.motion ? .78+.22*Phaser.Math.Easing.Back.Out(progress) : 1);
      return;
    }
    if(preferences.motion) this.animateRound();
    if(this.phase==='guess'){
      const duration = preferences.guess*1000;
      const remaining = Math.max(0,duration-this.elapsed);
      this.drawTimer(remaining/duration);
      if (remaining>0) return;
      cue('reveal');
      this.phase='answer';
      document.querySelector('#hint').textContent = t('Đây là đáp án!');
      this.elapsed=0;
      this.timer.setVisible(false);

      this.title.setScale(1).setText(t('Đáp án là…')).setFontSize(46);
      this.card.setAngle(0).setScale(.96).setY(330);
      const name=rounds[this.index][1];
      this.photo?.setScale(this.photoScale).setAngle(0);
      if(preferences.gameplay==='letter'){
        this.title.setText(t('Đáp án gợi ý'));
        this.card.removeAll(true);
        [name,...rounds[this.index].slice(6,8)].forEach((word,i)=>{
          const x=(i-1)*395, image=rounds[this.index][8+i];
          if(image) this.templateTile(x,-36,355,244,image,isClueImage(image));
          this.templateTile(x,image?144:0,355,94,word);
        });
      }
      if(this.choiceTiles) this.choiceTiles.forEach(({value,bg,x,y,w})=>{
        if(value===name) bg.fillStyle(0xb5f269).fillRoundedRect(x-w/2,y-42,w,84,36);
      });
      if(preferences.gameplay==='math'){
        this.answerLabel=this.mathSlot.setText(name);
      }else{
        this.answerLabel=this.fitTitle(this.label(640,613,preferences.gameplay==='letter'?'':name,78,'#ffeb65').setStroke('#073878',13));
        this.layer.add(this.answerLabel);
      }
      this.answerScale=this.answerLabel.scaleX;
      if(preferences.motion) this.animateRound();
      statusText.textContent=t('Đáp án: ')+name;
    } else if(this.elapsed>=preferences.reveal*1000){
      if(this.index+1<rounds.length){
        const nextStage=rounds[this.index+1][3];
        if(preferences.stageEnabled && nextStage!==rounds[this.index][3]) return this.startStageBreak(nextStage);
        return this.begin(this.index+1);
      }
      this.phase='done';
      this.elapsed=0;
      this.confetti.clear();
      stopAudio();
      cue('finish');
      pauseButton.hidden = true;
      document.querySelector('#hint').textContent = t('Con muốn chơi thêm lần nữa không?');
      this.layer.removeAll(true);
      if(preferences.endCTA) showVideoCard('end');
      else {
      this.layer.add(this.label(640,303,t('Giỏi quá!'),96,'#ffeb65').setStroke('#073878',14));
      this.layer.add(this.label(640,415,t('Đã hoàn thành ')+rounds.length+t(' câu'),46).setStroke('#073878',10));
      statusText.textContent=t('Đã hoàn thành ')+rounds.length+t(' câu.');
      }
      pauseButton.disabled=true;
    }
  }
}
loadEpisode().then(()=>new Phaser.Game({type:Phaser.CANVAS,parent:'stage',width:1280,height:720,
  backgroundColor:'#08c8b9',scene:FruitQuiz,audio:{noAudio:true},banner:false}));
