
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());

  gtag('config', 'G-7NXGM4GVZP');



const STORAGE_KEY = 'diastar_projects';
const SHORTCUT_KEY = 'diastar_shortcuts';
const THEME_KEY = 'diastar_theme';
  const EDITOR_SETTINGS_KEY = 'diastar_editor_settings';
  let editorSettings = { shiftFollowing: true };
  let copiedTrain = null;
let project = null;
let currentView = 'down';
let zoom = 1.0;
const COLORS = ['#4f8ef5','#e05a5a','#4caf7d','#d4943a','#a06dd4','#1a1a1a','#888888', '#0056b3', '#cc0000', '#ff9800'];
const PASS_MARKS = ['レ','||','＝'];

// ===== AI MODE =====
let currentEditorMode = 'manual';

function setEditorMode(mode) {
  if (mode === 'ai') {
    document.getElementById('aiModeModal').style.display = 'flex';
    return;
  }
  currentEditorMode = mode;
  const toolbar = document.getElementById('toolbar');
  const btnManual = document.getElementById('btnModeManual');
  const btnAI = document.getElementById('btnModeAI');

  if (mode === 'manual') {
    btnManual.className = 'ai-mode-toggle-btn active-manual';
    btnAI.className = 'ai-mode-toggle-btn';
    toolbar.classList.remove('ai-mode-active');
  }
}
function closeAiModeModal() {
  document.getElementById('aiModeModal').style.display = 'none';
}
document.addEventListener('click', function(e) {
  const modal = document.getElementById('aiModeModal');
  if (modal && modal.style.display === 'flex' && e.target === modal) closeAiModeModal();
});

function setTheme(t) { document.body.setAttribute('data-theme', t); localStorage.setItem(THEME_KEY, t); }
(function(){ const saved = localStorage.getItem(THEME_KEY) || 'light'; setTheme(saved); })();

let shortcuts = { pass: 'r', other: 'l', stop: '-', clear: 'backspace' };
function loadShortcuts() { const saved = localStorage.getItem(SHORTCUT_KEY); if(saved) shortcuts = { ...shortcuts, ...JSON.parse(saved) }; }
function saveShortcuts() { localStorage.setItem(SHORTCUT_KEY, JSON.stringify(shortcuts)); }
function formatKey(k) { return k.toLowerCase(); }

function openSettingsModal() {
    loadEditorSettings();
    const shiftToggle = document.getElementById('shiftFollowingToggle');
    if (shiftToggle) shiftToggle.checked = editorSettings.shiftFollowing;
  document.getElementById('btn-sc-pass').textContent = shortcuts.pass.toUpperCase();
  document.getElementById('btn-sc-other').textContent = shortcuts.other.toUpperCase();
  document.getElementById('btn-sc-stop').textContent = shortcuts.stop.toUpperCase();
  document.getElementById('btn-sc-clear').textContent = shortcuts.clear.toUpperCase();
  document.getElementById('settingsModal').style.display = 'flex';
}
function closeSettingsModal() { document.getElementById('settingsModal').style.display = 'none'; }
function captureKey(e, action) {
  e.preventDefault(); e.stopPropagation();
  const ignoreKeys = ['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape', 'Enter'];
  if(ignoreKeys.includes(e.key)) return;
  let keyName = e.key === ' ' ? 'Space' : e.key;
  shortcuts[action] = keyName; e.target.textContent = keyName.toUpperCase(); saveShortcuts();
}

function loadEditorSettings(){ try { editorSettings = {...editorSettings, ...JSON.parse(localStorage.getItem(EDITOR_SETTINGS_KEY)||'{}')}; } catch(e){} const el=document.getElementById('shiftFollowingToggle'); if(el) el.checked=editorSettings.shiftFollowing; }
  function saveEditorSettings(){ const el=document.getElementById('shiftFollowingToggle'); editorSettings.shiftFollowing=el ? el.checked : true; localStorage.setItem(EDITOR_SETTINGS_KEY,JSON.stringify(editorSettings)); }
  function initMobileNavigation(){ const btn=document.getElementById('editorHamburger'), nav=document.getElementById('editorMobileNav'); if(!btn||!nav)return; btn.addEventListener('click',()=>{const open=nav.classList.toggle('open');btn.classList.toggle('open',open);btn.setAttribute('aria-expanded',String(open));}); nav.addEventListener('click',e=>{if(e.target.closest('a')){nav.classList.remove('open');btn.classList.remove('open');btn.setAttribute('aria-expanded','false');}}); }
  let historyStack = [];
let historyIndex = -1;
let isUndoAction = false;
function pushHistory() {
  if (isUndoAction) { isUndoAction = false; return; }
  const state = JSON.stringify(project);
  if (historyIndex < historyStack.length - 1) historyStack = historyStack.slice(0, historyIndex + 1);
  if (historyStack.length > 0 && historyStack[historyIndex] === state) return;
  historyStack.push(state);
  if (historyStack.length > 30) historyStack.shift(); else historyIndex++;
}
function undo() {
  if (historyIndex > 0) {
    historyIndex--; project = JSON.parse(historyStack[historyIndex]);
    isUndoAction = true; saveProject(true); renderAll();
  }
}

function esc(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

window.addEventListener('load', ()=>{ loadShortcuts(); loadEditorSettings(); initMobileNavigation(); loadCurrentProject(); initColorPicker(); });
window.addEventListener('resize', ()=>{ if(currentView === 'diagram') drawDiagram(); });

document.addEventListener('keydown', function(e) {
  if (e.target.classList.contains('time-input')) {
    const input = e.target; const keyLower = formatKey(e.key);
    
    if (keyLower === formatKey(shortcuts.pass)) { e.preventDefault(); insertSymbolToActive(input, 'レ'); return; }
    if (keyLower === formatKey(shortcuts.other)) { e.preventDefault(); insertSymbolToActive(input, '||'); return; }
    if (keyLower === formatKey(shortcuts.stop)) { e.preventDefault(); insertSymbolToActive(input, '＝'); return; }
    if (keyLower === formatKey(shortcuts.clear)) { if(PASS_MARKS.includes(input.value)) { e.preventDefault(); insertSymbolToActive(input, ''); return; } }

    const currentTid = input.dataset.tid, currentRid = parseInt(input.dataset.rid);
    const allInputs = Array.from(document.querySelectorAll(`#view-${currentView} .time-input`));
    if(allInputs.length === 0) return;
    
    const trainIds = [...new Set(allInputs.map(inp => inp.dataset.tid))];
    const tIdx = trainIds.indexOf(currentTid); let targetInput = null;

    if (e.key === 'ArrowUp') {
      targetInput = document.querySelector(`#view-${currentView} .time-input[data-tid="${currentTid}"][data-rid="${currentRid - 1}"]`);
      if(!targetInput) targetInput = document.querySelector(`#view-${currentView} .time-input[data-tid="${currentTid}"][data-rid="${currentRid - 2}"]`);
    } else if (e.key === 'ArrowDown') {
      targetInput = document.querySelector(`#view-${currentView} .time-input[data-tid="${currentTid}"][data-rid="${currentRid + 1}"]`);
      if(!targetInput) targetInput = document.querySelector(`#view-${currentView} .time-input[data-tid="${currentTid}"][data-rid="${currentRid + 2}"]`);
    } else if (e.key === 'ArrowLeft' && input.selectionStart === 0) {
      const prevTid = trainIds[tIdx - 1]; if(prevTid) targetInput = document.querySelector(`#view-${currentView} .time-input[data-tid="${prevTid}"][data-rid="${currentRid}"]`);
    } else if (e.key === 'ArrowRight' && input.selectionEnd === input.value.length) {
      const nextTid = trainIds[tIdx + 1]; if(nextTid) targetInput = document.querySelector(`#view-${currentView} .time-input[data-tid="${nextTid}"][data-rid="${currentRid}"]`);
    }
    if (targetInput) { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); targetInput.focus(); setTimeout(() => targetInput.select(), 10); }
  }
});

let activeTimeInput = null;
document.addEventListener('click', (e) => {
  const qMenu = document.getElementById('quick-input-menu');
  
  if(e.target.classList.contains('time-input')) {
    activeTimeInput = e.target; const rect = activeTimeInput.getBoundingClientRect();
    qMenu.style.top = (rect.bottom + window.scrollY + 2) + 'px';
    qMenu.style.left = (rect.left + window.scrollX - 10) + 'px';
    qMenu.style.display = 'flex'; activeTimeInput.select();
  } else if (!e.target.closest('#quick-input-menu')) { qMenu.style.display = 'none'; }
  
  if(!e.target.closest('#colorPicker') && !e.target.closest('.color-dot')) { document.getElementById('colorPicker').style.display = 'none'; }
});

function insertQuickSymbol(e, sym) { e.preventDefault(); if(activeTimeInput) insertSymbolToActive(activeTimeInput, sym); document.getElementById('quick-input-menu').style.display = 'none'; }
function insertSymbolToActive(inputEl, sym) { inputEl.value = sym; inputEl.dispatchEvent(new Event('change')); }

function exportPNG() {
  if (currentView === 'diagram') {
    drawDiagram();
    const canvasEl = document.getElementById('diagramCanvas');
    const a = document.createElement('a'); a.download = (project.name || 'diagram') + '.png';
    a.href = canvasEl.toDataURL('image/png'); a.click();
  } else {
    const table = document.getElementById('tt-' + currentView);
    if (!table) return;
    const bgColor = getComputedStyle(document.body).getPropertyValue('--bg2').trim();
    html2canvas(table, { backgroundColor: bgColor, scale: 2, useCORS: true }).then(cvs => {
      const a = document.createElement('a'); const dirName = currentView === 'down' ? '下り' : '上り';
      a.download = `${project.name || 'timetable'}_${dirName}.png`; a.href = cvs.toDataURL('image/png'); a.click();
    });
  }
}

function exportPDF() { window.print(); }

function exportCSV() {
  if (currentView === 'diagram') { alert('CSV出力は「時刻表」タブを開いている時に実行してください。'); return; }
  const dirName = currentView === 'down' ? '下り' : '上り';
  const trains = project.trains.filter(t => t.dir === currentView);
  const displayStations = currentView === 'down' ? project.stations : [...project.stations].reverse();
  
  let csv = '駅名,着/発,' + trains.map(t => `"${t.id || ''}"`).join(',') + '\n';
  csv += '種別,,' + trains.map(t => `"${t.type || ''}"`).join(',') + '\n';
  csv += '列車名,,' + trains.map(t => `"${t.name || ''}"`).join(',') + '\n';
  
  displayStations.forEach((s, i) => {
    const origIdx = currentView === 'down' ? i : project.stations.length - 1 - i;
    let arrRow = `"${s.name || ''}",着`, depRow = `"",発`;
    trains.forEach(t => { 
      const timeData = (t.times && t.times[origIdx]) ? t.times[origIdx] : { arr: '', dep: '' };
      arrRow += `,"${timeData.arr || ''}"`; 
      depRow += `,"${timeData.dep || ''}"`; 
    });
    csv += arrRow + '\n' + depRow + '\n';
  });
  
  const bom = new Uint8Array([0xEF, 0xBB, 0xBF]);
  const blob = new Blob([bom, csv], { type: 'text/csv' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `${project.name || 'timetable'}_${dirName}.csv`; a.click();
}

function migrateProjectData(p) {
  if (!p.id) p.id = Date.now().toString(36);
  if (!p.stations) p.stations = [];
  if (!p.trains) p.trains = [];
  p.stations.forEach(s => {
    if (!s.trackType) s.trackType = 'single';
  });
  p.trains.forEach(tr => {
    if (!tr.times) tr.times = [];
    while(tr.times.length < p.stations.length) tr.times.push({arr:'', dep:''});
    if(tr.times.length > p.stations.length) tr.times.length = p.stations.length;
  });
  return p;
}

function loadCurrentProject(){
  const id = sessionStorage.getItem('diastar_current');
  const list = JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]');
  let p = list.find(x=>x.id===id);
  if(!p){
    p={
      id:'demo',name:'サンプル路線',
      stations:[{name:'A駅(起点)', trackType:'single'},{name:'B駅', trackType:'single'},{name:'C駅', trackType:'single'},{name:'D駅(終点)', trackType:'single'}],
      trains:[
        {id:'t1',name:'あずさ1号',type:'特急',dir:'down',color:'#cc0000',times:[{arr:'',dep:'06:00'},{arr:'レ',dep:'レ'},{arr:'レ',dep:'レ'},{arr:'06:45',dep:''}]},
        {id:'t2',name:'202M',type:'普通',dir:'up',color:'#0056b3',times:[{arr:'07:30',dep:''},{arr:'06:55',dep:'06:56'},{arr:'06:32',dep:'06:33'},{arr:'',dep:'06:10'}]},
      ]
    };
  }
  project = migrateProjectData(p); pushHistory(); updateTitleUI(); renderAll();
}

function updateTitleUI() { document.getElementById('tbTitle').textContent = project.name || '無題の路線'; }
function renameProject() {
  const newName = prompt('路線名を入力してください', project.name);
  if (newName !== null && newName.trim() !== '') { project.name = newName.trim(); updateTitleUI(); saveProject(true); pushHistory(); }
}
function toggleSidebar() { document.getElementById('sidebar').classList.toggle('open'); document.getElementById('mobileOverlay').classList.toggle('show'); }

function switchMainView(view){
  currentView = view;
  ['down','up','diagram'].forEach(v=>{
    document.getElementById('tab-'+v).classList.toggle('active', v===view);
    document.getElementById('view-'+v).classList.toggle('active', v===view);
  });
  if(view==='diagram') drawDiagram();
}

let targetTrainIdForColor = null;
function initColorPicker() {
  const picker = document.getElementById('colorPicker');
  COLORS.forEach(c => {
    const s = document.createElement('div'); s.className = 'picker-swatch'; s.style.background = c;
    s.onclick = (e) => {
      e.stopPropagation();
      if(targetTrainIdForColor) {
        const t = project.trains.find(x=>x.id===targetTrainIdForColor);
        if(t) { t.color = c; saveProject(true); pushHistory(); updateStatusBar(); renderTimetables(); }
      }
      picker.style.display = 'none';
    };
    picker.appendChild(s);
  });
}

function openColorPicker(e, trainId) {
  e.stopPropagation(); targetTrainIdForColor = trainId; const picker = document.getElementById('colorPicker');
  picker.style.display = 'grid'; const rect = e.target.getBoundingClientRect();
  picker.style.top = (rect.bottom + window.scrollY + 5) + 'px'; picker.style.left = (rect.left + window.scrollX - 20) + 'px';
}

function createStationInsertControl(index){
    const wrap=document.createElement('div'); wrap.className='station-insert-wrap';
    wrap.innerHTML='<span class="station-insert-line"></span><button type="button" class="station-insert-btn" aria-label="この位置に駅を追加">＋</button><span class="station-insert-line"></span>';
    wrap.querySelector('button').onclick=()=>insertStationAt(index); return wrap;
  }
  function renderStations(){
    const el=document.getElementById('stationList'); el.innerHTML='';
    el.appendChild(createStationInsertControl(0));
    (project.stations||[]).forEach((s,i)=>{
      const row=document.createElement('div'); row.className='station-item'; row.draggable=true;
      row.innerHTML=`<span class="station-drag">≡</span><input class="station-input" value="${esc(s.name)}" onchange="updateStation(${i},'name',this.value)"><button class="icon-btn danger" onclick="removeStation(${i})" aria-label="${esc(s.name)}を削除">✕</button>`;
      row.addEventListener('dragstart',e=>e.dataTransfer.setData('text/plain',i)); row.addEventListener('dragover',e=>e.preventDefault());
      row.addEventListener('drop',e=>{const from=parseInt(e.dataTransfer.getData('text/plain')),to=i;if(from!==to&&!isNaN(from)){const item=project.stations.splice(from,1)[0];project.stations.splice(to,0,item);project.trains.forEach(tr=>{const td=tr.times.splice(from,1)[0];tr.times.splice(to,0,td)});renderAll();saveProject(true);pushHistory();}});
      el.appendChild(row);
      if(i<project.stations.length-1){const tt=document.createElement('div');tt.className='track-toggle '+(s.trackType==='double'?'double-track':'single-track');tt.innerHTML=s.trackType==='double'?'‖ 複線区間':'｜ 単線区間';tt.onclick=()=>{s.trackType=s.trackType==='double'?'single':'double';saveProject(true);pushHistory();renderStations();if(document.getElementById('collisionToggle')?.checked)drawDiagram();};el.appendChild(tt);}
      el.appendChild(createStationInsertControl(i+1));
    }); updateStatusBar();
  }
  function insertStationAt(index){const suggested='新しい駅';const name=prompt('追加する駅名を入力してください',suggested);if(name===null||!name.trim())return;project.stations.splice(index,0,{name:name.trim(),trackType:'single'});project.trains.forEach(tr=>tr.times.splice(index,0,{arr:'',dep:''}));renderAll();saveProject(true);pushHistory();}
  function addStation(){
  const inp = document.getElementById('newStationInput'); const name = inp.value.trim(); 
  if(!name) return;
  project.stations.push({name: name, trackType: 'single'});
  project.trains.forEach(tr => tr.times.push({arr:'', dep:''}));
  inp.value = ''; renderAll(); saveProject(true); pushHistory(); inp.focus();
}

function removeStation(i){
  if(!confirm('駅を削除しますか？')) return;
  project.stations.splice(i,1); 
  project.trains.forEach(tr => { if(tr.times.length > i) tr.times.splice(i,1); });
  renderAll(); saveProject(true); pushHistory();
}
function updateStation(i,key,val){ project.stations[i][key]=val; renderTimetables(); saveProject(true); pushHistory(); }

// ===== 列車の追加 =====
function addTrain(dir, dirIndex = null) {
  const newTrain = {
    id: 't' + Date.now().toString(36),
    name: '',
    type: '',
    dir: dir,
    color: COLORS[project.trains.filter(t => t.dir === dir).length % COLORS.length],
    times: project.stations.map(() => ({ arr: '', dep: '' }))
  };
  project.trains.push(newTrain);
  saveProject(true);
  pushHistory();
  renderAll();
}

// ===== 列車の種別・列車名の更新 =====
function updateTrain(id, key, val) {
  const t = project.trains.find(x => x.id === id);
  if (!t) return;
  t[key] = val;
  saveProject(true);
  pushHistory();
}

function copyTrain(id){const t=project.trains.find(x=>x.id===id);if(!t)return;copiedTrain=JSON.parse(JSON.stringify(t));showToast(`列車「${t.name||t.id}」をコピーしました。`);renderTimetables();}
  function pasteTrain(id){if(!copiedTrain){alert('先にコピーする列車を選択してください。');return;}const target=project.trains.find(x=>x.id===id);if(!target)return;if(!confirm(`「${target.name||target.id}」をコピー内容で上書きしますか？`))return;const keepId=target.id,keepDir=target.dir;Object.assign(target,JSON.parse(JSON.stringify(copiedTrain)),{id:keepId,dir:keepDir});saveProject(true);pushHistory();renderAll();}
  function pasteTrainAt(dir,dirIndex){if(!copiedTrain){addTrain(dir,dirIndex);return;}const t=JSON.parse(JSON.stringify(copiedTrain));t.id='t'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);t.dir=dir;t.times=(t.times||[]).slice(0,project.stations.length);while(t.times.length<project.stations.length)t.times.push({arr:'',dep:''});const same=project.trains.filter(x=>x.dir===dir);const anchor=same[dirIndex];const globalIndex=anchor?project.trains.indexOf(anchor):project.trains.length;project.trains.splice(globalIndex,0,t);saveProject(true);pushHistory();renderAll();}
  function showToast(message){let el=document.getElementById('editorToast');if(!el){el=document.createElement('div');el.id='editorToast';el.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:12000;background:#202020;color:#fff;padding:10px 16px;border-radius:6px!important;font-weight:700';document.body.appendChild(el);}el.textContent=message;el.hidden=false;clearTimeout(el._timer);el._timer=setTimeout(()=>el.hidden=true,1800);}
  function deleteTrain(id){
  if(confirm('この列車を削除しますか？')) { project.trains = project.trains.filter(t=>t.id!==id); renderTimetables(); updateStatusBar(); saveProject(true); pushHistory(); }
}

// ===== 列車列のドラッグ並び替え =====
let draggingTrainId = null;

function dragTrainStart(e, id) {
  draggingTrainId = id;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', id);
  e.currentTarget.style.opacity = '0.4';
}

function dragTrainOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
}

function dragTrainDrop(e, targetId) {
  e.preventDefault();
  if (!draggingTrainId || draggingTrainId === targetId) return;

  const fromIdx = project.trains.findIndex(t => t.id === draggingTrainId);
  const toIdx   = project.trains.findIndex(t => t.id === targetId);
  if (fromIdx === -1 || toIdx === -1) return;

  const [moved] = project.trains.splice(fromIdx, 1);
  project.trains.splice(toIdx, 0, moved);

  draggingTrainId = null;
  saveProject(true);
  pushHistory();
  renderAll();
}

function renderTimetables(){ renderTable('down'); renderTable('up'); }
function trainInsertCell(dir,index){return `<th class="train-insert"><button type="button" class="train-insert-btn" onclick="pasteTrainAt('${dir}',${index})" title="${copiedTrain?'コピーした列車をここへ貼り付け':'空の列車をここへ追加'}" aria-label="列車をこの位置に追加">＋</button></th>`;}
  function renderTable(dir){
    const table=document.getElementById('tt-'+dir),trains=project.trains.filter(t=>t.dir===dir),stations=project.stations;
    let thead=`<thead><tr><th class="st-col"></th><th class="st-type"></th>${trainInsertCell(dir,0)}`;
    trains.forEach((t,i)=>{thead+=`<th class="train-col" draggable="true" ondragstart="dragTrainStart(event,'${t.id}')" ondragend="this.style.opacity='1'" ondragover="dragTrainOver(event)" ondrop="dragTrainDrop(event,'${t.id}')"><div class="train-drag-handle" title="ドラッグで列を移動">≡</div><div class="train-actions"><button class="act-btn" onclick="copyTrain('${t.id}')">コピー</button><button class="act-btn" onclick="pasteTrain('${t.id}')">貼り付け</button><button class="act-btn danger" onclick="deleteTrain('${t.id}')">削除</button></div></th>${trainInsertCell(dir,i+1)}`;});thead+=`</tr>`;
    const spacer=()=>`<th></th>${trains.map(()=>'<th></th><th class="train-insert"></th>').join('')}`;
    thead+=`<tr><th class="st-col"></th><th class="st-type"></th><th class="train-insert"></th>${trains.map(t=>`<th><div class="color-dot" style="background:${t.color}" onclick="openColorPicker(event,'${t.id}')"></div></th><th class="train-insert"></th>`).join('')}</tr>`;
    thead+=`<tr><th class="st-col">種別</th><th class="st-type"></th><th class="train-insert"></th>${trains.map(t=>`<th><textarea class="th-input th-type-input" placeholder="普通" onchange="updateTrain('${t.id}','type',this.value)">${esc(t.type)}</textarea></th><th class="train-insert"></th>`).join('')}</tr>`;
    thead+=`<tr><th class="st-col">列車名</th><th class="st-type"></th><th class="train-insert"></th>${trains.map(t=>`<th><textarea class="th-input th-name-input" placeholder="列車名" onchange="updateTrain('${t.id}','name',this.value)">${esc(t.name)}</textarea></th><th class="train-insert"></th>`).join('')}</tr></thead>`;
    let tbody='<tbody>';const display=dir==='down'?stations.map((s,i)=>({s,i})):[...stations].map((s,i)=>({s,i})).reverse();
    display.forEach(({s,i})=>{const ra=i*2,rd=i*2+1;tbody+=`<tr><th class="st-col">${esc(s.name)}</th><th class="st-type">着</th><td class="train-insert"></td>`;trains.forEach(t=>{const vA=t.times[i]?.arr||'',vD=t.times[i]?.dep||'',pA=PASS_MARKS.includes(vA),pD=PASS_MARKS.includes(vD),full=(pA&&pD)||(pA&&vD==='')||(pD&&vA==='');if(full){const pm=pA?vA:vD;tbody+=`<td rowspan="2"><input class="time-input pass" data-tid="${t.id}" data-rid="${ra}" value="${pm}" onfocus="this.dataset.old=this.value" onchange="updateTime('${t.id}',${i},'arr',this)"></td>`;}else tbody+=`<td><input class="time-input ${pA?'pass':''}" data-tid="${t.id}" data-rid="${ra}" value="${vA}" onfocus="this.dataset.old=this.value" onchange="updateTime('${t.id}',${i},'arr',this)"></td>`;tbody+='<td class="train-insert"></td>';});tbody+='</tr><tr><th class="st-col"></th><th class="st-type">発</th><td class="train-insert"></td>';trains.forEach(t=>{const vA=t.times[i]?.arr||'',vD=t.times[i]?.dep||'',pA=PASS_MARKS.includes(vA),pD=PASS_MARKS.includes(vD),full=(pA&&pD)||(pA&&vD==='')||(pD&&vA==='');if(!full)tbody+=`<td><input class="time-input ${pD?'pass':''}" data-tid="${t.id}" data-rid="${rd}" value="${vD}" onfocus="this.dataset.old=this.value" onchange="updateTime('${t.id}',${i},'dep',this)"></td>`;tbody+='<td class="train-insert"></td>';});tbody+='</tr>';});table.innerHTML=thead+tbody+'</tbody>';
  }
  function updateTime(id, stIdx, key, inputEl){
  const t = project.trains.find(x=>x.id===id); if(!t) return;
  const oldRaw = inputEl.dataset.old || ''; let newRaw = inputEl.value.trim();
  
  if(/^\d{3,4}$/.test(newRaw)){ newRaw = newRaw.padStart(4,'0'); newRaw = newRaw.slice(0,2) + ':' + newRaw.slice(2,4); }
  
  t.times[stIdx][key] = newRaw;
  
  if(key === 'arr' && newRaw === '' && PASS_MARKS.includes(t.times[stIdx].dep)) t.times[stIdx].dep = '';
  if(key === 'dep' && newRaw === '' && PASS_MARKS.includes(t.times[stIdx].arr)) t.times[stIdx].arr = '';

  if(key === 'arr' && PASS_MARKS.includes(newRaw) && t.times[stIdx].dep === '') t.times[stIdx].dep = newRaw;
  if(key === 'dep' && PASS_MARKS.includes(newRaw) && t.times[stIdx].arr === '') t.times[stIdx].arr = newRaw;

  if (editorSettings.shiftFollowing && oldRaw && newRaw && oldRaw !== newRaw && !PASS_MARKS.includes(newRaw) && !PASS_MARKS.includes(oldRaw)) {
    const oldM = timeToMin(oldRaw), newM = timeToMin(newRaw);
    if (oldM !== null && newM !== null) { shiftSubsequentTimes(t, stIdx, key, newM - oldM); }
  }
  
  saveProject(true); pushHistory(); drawDiagram(); 
  
  const tid = inputEl.dataset.tid; const rid = inputEl.dataset.rid;
  renderTimetables();
  
  setTimeout(() => {
    const el = document.querySelector(`#view-${currentView} .time-input[data-tid="${tid}"][data-rid="${rid}"]`);
    if(el) { el.focus(); el.select(); }
  }, 10);
}

function shiftSubsequentTimes(train, stIdx, key, delta) {
  const arr = train.dir === 'down' ? 1 : -1;
  const end = train.dir === 'down' ? train.times.length : -1;
  for (let i = stIdx; i !== end; i += arr) {
    if (i === stIdx) { if (key === 'arr' && train.times[i].dep) train.times[i].dep = addMinutes(train.times[i].dep, delta); }
    else {
      if (train.times[i].arr) train.times[i].arr = addMinutes(train.times[i].arr, delta);
      if (train.times[i].dep) train.times[i].dep = addMinutes(train.times[i].dep, delta);
    }
  }
}
function addMinutes(timeStr, delta) {
  const m = timeToMin(timeStr); if (m === null) return timeStr; 
  let newM = m + delta; if (newM < 0) newM += 24 * 60; 
  return String(Math.floor(newM / 60) % 48).padStart(2,'0') + ':' + String(newM % 60).padStart(2,'0');
}
function timeToMin(str){
  if(!str || !str.includes(':')) return null;
  const[h,m]=str.split(':').map(Number); return isNaN(h)||isNaN(m)?null:h*60+m;
}

const canvas=document.getElementById('diagramCanvas');
const ctx=canvas.getContext('2d');
const D = { paddingLeft:100, paddingTop:60, paddingRight:40, paddingBottom:40, hourW:200, stationH:70, startHour:4, endHour:25 };

function drawDiagram(){
    const stations=project.stations||[],trains=project.trains||[],diagramW=(D.endHour-D.startHour)*D.hourW*zoom,diagramH=Math.max(1,stations.length-1)*D.stationH*zoom,viewEl=document.getElementById('view-diagram');canvas.style.display='none';const totalW=Math.max(D.paddingLeft+diagramW+D.paddingRight,viewEl.clientWidth),totalH=Math.max(D.paddingTop+diagramH+D.paddingBottom,viewEl.clientHeight);canvas.style.display='block';canvas.width=totalW;canvas.height=totalH;const cBg=cssVar('--bg'),cBg2=cssVar('--bg2'),cText=cssVar('--text'),cText2=cssVar('--text2'),cBorder=cssVar('--border');ctx.fillStyle=cBg;ctx.fillRect(0,0,totalW,totalH);ctx.fillStyle=cBg2;ctx.fillRect(0,0,D.paddingLeft,totalH);
    for(let h=D.startHour;h<=D.endHour;h++){const x=D.paddingLeft+(h*60-D.startHour*60)*(D.hourW*zoom/60);ctx.strokeStyle=h%6===0?cBorder:cssVar('--border2');ctx.lineWidth=h%6===0?2:1;ctx.beginPath();ctx.moveTo(x,D.paddingTop-20);ctx.lineTo(x,totalH-D.paddingBottom);ctx.stroke();if(h<D.endHour){const xh=D.paddingLeft+((h*60+30)-D.startHour*60)*(D.hourW*zoom/60);ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(xh,D.paddingTop);ctx.lineTo(xh,totalH-D.paddingBottom);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle=cText2;ctx.font=`bold ${Math.round(14*zoom)}px monospace`;ctx.textAlign='center';ctx.fillText(String(h%24).padStart(2,'0'),x,D.paddingTop-7);}}
    stations.forEach((s,si)=>{const y=D.paddingTop+si*D.stationH*zoom;ctx.strokeStyle=(si===0||si===stations.length-1)?cBorder:cssVar('--border2');ctx.beginPath();ctx.moveTo(D.paddingLeft,y);ctx.lineTo(D.paddingLeft+diagramW,y);ctx.stroke();ctx.fillStyle=cText;ctx.font=`bold ${Math.round(14*zoom)}px sans-serif`;ctx.textAlign='right';ctx.textBaseline='middle';ctx.fillText(s.name,D.paddingLeft-12,y);});
    const drawnLines=[],drawnLabels=[],labelMode=document.getElementById('diagramLabelMode')?.value||'full';
    trains.forEach(tr=>{const ordered=[];const seq=tr.dir==='down'?[...stations.keys()]:[...stations.keys()].reverse();seq.forEach(si=>{const td=tr.times[si]||{},nonRoute=td.arr==='＝'||td.dep==='＝',arr=timeToMin(td.arr),dep=timeToMin(td.dep),m=dep??arr;if(m!==null)ordered.push({t:m,x:D.paddingLeft+(m-D.startHour*60)*(D.hourW*zoom/60),y:D.paddingTop+si*D.stationH*zoom,stIdx:si,nonRoute:false});else if(nonRoute)ordered.push({stIdx:si,y:D.paddingTop+si*D.stationH*zoom,nonRoute:true});});const timed=ordered.filter(p=>p.t!=null);if(timed.length<2)return;let prev=timed[0];for(let n=1;n<timed.length;n++){const next=timed[n],a=Math.min(prev.stIdx,next.stIdx),b=Math.max(prev.stIdx,next.stIdx),hasNonRoute=ordered.some(p=>p.nonRoute&&p.stIdx>=a&&p.stIdx<=b);ctx.strokeStyle=tr.color;ctx.lineWidth=2*zoom;ctx.setLineDash(hasNonRoute?[8*zoom,6*zoom]:[]);ctx.beginPath();ctx.moveTo(prev.x,prev.y);ctx.lineTo(next.x,next.y);ctx.stroke();ctx.setLineDash([]);if(!hasNonRoute&&prev.y!==next.y)drawnLines.push({train:tr,p1:prev,p2:next});prev=next;}if(labelMode!=='none'){const text=labelMode==='name'?tr.name:((tr.type||'')+' '+(tr.name||'')).trim();if(text){const p=timed[0];ctx.font=`bold ${Math.round(12*zoom)}px sans-serif`;ctx.fillStyle=tr.color;ctx.textAlign='left';ctx.fillText(text,p.x+4,p.y-7);}}});
    const collisionToggle=document.getElementById('collisionToggle'),alertEl=document.getElementById('collisionAlert');if(collisionToggle?.checked){const list=[];for(let a=0;a<drawnLines.length;a++)for(let b=a+1;b<drawnLines.length;b++){const A=drawnLines[a],B=drawnLines[b];if(A.train.id===B.train.id)continue;const den=(A.p1.x-A.p2.x)*(B.p1.y-B.p2.y)-(A.p1.y-A.p2.y)*(B.p1.x-B.p2.x);if(!den)continue;const t=((A.p1.x-B.p1.x)*(B.p1.y-B.p2.y)-(A.p1.y-B.p1.y)*(B.p1.x-B.p2.x))/den,u=-((A.p1.x-A.p2.x)*(A.p1.y-B.p1.y)-(A.p1.y-A.p2.y)*(A.p1.x-B.p1.x))/den;if(t>0&&t<1&&u>0&&u<1){const x=A.p1.x+t*(A.p2.x-A.p1.x),y=A.p1.y+t*(A.p2.y-A.p1.y),si=Math.max(0,Math.min(stations.length-2,Math.floor((y-D.paddingTop)/(D.stationH*zoom)))),track=stations[si]?.trackType||'single';if(track==='double'&&A.train.dir!==B.train.dir)continue;const key=[A.train.id,B.train.id].sort().join('-')+'-'+si;if(list.some(x=>x.key===key))continue;list.push({key,st1:stations[si]?.name||'',st2:stations[si+1]?.name||'',trA:A.train,trB:B.train});ctx.fillStyle='rgba(220,38,38,.85)';ctx.beginPath();ctx.arc(x,y,6*zoom,0,Math.PI*2);ctx.fill();}}if(list.length){alertEl.innerHTML=`<div style="font-weight:bold;margin-bottom:8px">△ 衝突警告 (${list.length}件)</div><ul>${list.map(c=>`<li><b>${esc(c.st1)}〜${esc(c.st2)}</b><br>${esc(c.trA.name||c.trA.id)} と ${esc(c.trB.name||c.trB.id)}</li>`).join('')}</ul>`;alertEl.style.display='block';}else alertEl.style.display='none';}else if(alertEl)alertEl.style.display='none';
  }
  function zoomIn(){ zoom=Math.min(zoom*1.25,3); drawDiagram(); }
function zoomOut(){ zoom=Math.max(zoom/1.25,0.4); drawDiagram(); }
function resetZoom(){ zoom=1; drawDiagram(); }
function cssVar(name){ return getComputedStyle(document.body).getPropertyValue(name).trim(); }

function saveProject(silent = false){
  if(!project) return;
  if(project.id==='demo') { project.id = 'p_' + Date.now().toString(36); sessionStorage.setItem('diastar_current', project.id); }
  const list = JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]');
  const idx = list.findIndex(p=>p.id===project.id);
  if(idx>=0) list[idx]=project; else list.push(project);
  localStorage.setItem(STORAGE_KEY,JSON.stringify(list));
}

function exportDataJSON(){
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(project,null,2)],{type:'application/json'}));
  a.download=(project.name||'diagram')+'.json'; a.click();
}
function loadFile(e){
  const file = e.target.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      let p = migrateProjectData(JSON.parse(ev.target.result));
      const list = JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]');
      const idx = list.findIndex(x=>x.id===p.id); if(idx>=0) list[idx]=p; else list.push(p);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); sessionStorage.setItem('diastar_current', p.id); window.location.reload(); 
    } catch { alert('読み込みに失敗しました。'); }
  };
  reader.readAsText(file); e.target.value = ''; 
}
function updateStatusBar(){
  document.getElementById('sb-stations').textContent='駅数: '+(project.stations||[]).length;
  document.getElementById('sb-trains').textContent='列車数: '+(project.trains||[]).length;
}
function renderAll(){ renderStations(); renderTimetables(); if(currentView==='diagram') drawDiagram(); }

