
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());

  gtag('config', 'G-7NXGM4GVZP');



  const swiper = new Swiper('.mySwiper', {
    loop: true,
    autoplay: {
      delay: 10000,
      disableOnInteraction: false,
    },
    pagination: {
      el: '.swiper-pagination',
      clickable: true,
    },
  });



const STORAGE_KEY = 'diastar_projects';
const THEME_KEY = 'diastar_theme';

function setTheme(t) {
  document.body.setAttribute('data-theme', t);
  localStorage.setItem(THEME_KEY, t);
}
(function(){ const saved = localStorage.getItem(THEME_KEY) || 'light'; setTheme(saved); })();

const hamburgerBtn = document.getElementById('hamburgerBtn');
const mobileNav    = document.getElementById('mobileNav');
hamburgerBtn.addEventListener('click', () => {
    const isOpen = hamburgerBtn.classList.toggle('open');
    mobileNav.style.display = isOpen ? 'flex' : 'none';
});

function getProjects() { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; } }
function saveProjects(list) { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); }

function renderProjects() {
  const list = getProjects();
  const container = document.getElementById('projectList');
  const newCard = container.querySelector('.new-card');
  container.innerHTML = '';
  container.appendChild(newCard);
  list.slice().reverse().forEach(p => {
    const card = document.createElement('div');
    card.className = 'project-card';
    const date = new Date(p.updatedAt).toLocaleDateString('ja-JP');
    card.innerHTML = `
      <div class="project-name" title="${esc(p.name)}">${esc(p.name)}</div>
      <div class="project-stats">駅数: ${(p.stations||[]).length}駅 ／ 列車数: ${(p.trains||[]).length}本</div>
      <div class="project-date">${date}</div>
      <div class="project-actions">
        <button class="btn-sm primary" onclick="event.stopPropagation();openProject('${p.id}')">開く</button>
        <button class="btn-sm danger" onclick="event.stopPropagation();deleteProject('${p.id}')">削除</button>
      </div>`;
    card.addEventListener('click', () => openProject(p.id));
    container.insertBefore(card, newCard.nextSibling);
  });
}

function esc(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }


// ========================================================
// 管理者からのお知らせを表示
// ========================================================

function renderNotices() {
  const container = document.getElementById('noticeBox');
  if (!container) return;

  // お知らせがない場合
  if (!Array.isArray(ADMIN_NOTICES) || ADMIN_NOTICES.length === 0) {
    container.innerHTML = `
      <div class="notice-empty">
        現在、お知らせはありません。
      </div>
    `;
    return;
  }

  // お知らせがある場合
  container.innerHTML = ADMIN_NOTICES.map(notice => {
    const date = esc(notice.date || '');
    const text = esc(notice.text || '');
    const url = notice.url ? esc(notice.url) : '';

    const textHtml = url
      ? `<a href="${url}" target="_blank" rel="noopener noreferrer" class="notice-link">${text}</a>`
      : text;

    return `
      <div class="notice-item">
        ${date ? `<div class="notice-date">${date}</div>` : ''}
        <div class="notice-text">${textHtml}</div>
      </div>
    `;
  }).join('');
}


function openNewModal(){ document.getElementById('newModal').classList.add('show'); document.getElementById('newProjectName').focus(); }
function closeNewModal(){ document.getElementById('newModal').classList.remove('show'); }
document.getElementById('newModal').addEventListener('click', e => { if(e.target.classList.contains('modal-overlay')) closeNewModal(); });

function createProject(){
  const name = document.getElementById('newProjectName').value.trim() || '無題の路線';
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2,6);
  const stations = [{name:'起点駅', dist:0}, {name:'終点駅', dist:10}];
  const project = { id, name, stations, trains:[], createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() };
  
  const list = getProjects(); list.push(project); saveProjects(list);
  sessionStorage.setItem('diastar_current', id);
  window.open('diagram_fixed.html','_blank');
  closeNewModal(); renderProjects();
}

function openProject(id){ sessionStorage.setItem('diastar_current',id); window.open('diagram_fixed.html','_blank'); }

function deleteProject(id){
  if(!confirm('ブラウザからこの路線データを削除しますか？\n（※事前にファイル保存していない場合は復元できません）')) return;
  saveProjects(getProjects().filter(p=>p.id!==id)); renderProjects();
}

function migrateProjectData(p) {
  if (!p.id) p.id = Date.now().toString(36);
  if (!p.stations) p.stations = [];
  if (!p.trains) p.trains = [];
  p.trains.forEach(tr => {
    if (!tr.times) tr.times = [];
    while(tr.times.length < p.stations.length) { tr.times.push({arr:'', dep:''}); }
    if(tr.times.length > p.stations.length) { tr.times.length = p.stations.length; }
  });
  return p;
}

function loadFile(e){
  const file = e.target.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      let p = JSON.parse(ev.target.result);
      p = migrateProjectData(p);
      p.updatedAt = new Date().toISOString();
      const list = getProjects(); const idx = list.findIndex(x=>x.id===p.id);
      if(idx>=0) list[idx]=p; else list.push(p);
      saveProjects(list); renderProjects();
      sessionStorage.setItem('diastar_current',p.id);
      window.open('diagram_fixed.html','_blank');
    } catch { alert('ファイルの読み込みに失敗しました。形式が正しいか確認してください。'); }
  };
  reader.readAsText(file);
  e.target.value = ''; 
}

// オープニングアニメーションの制御
window.addEventListener('pageshow', (event) => {
  const splash = document.getElementById('splashScreen');
  if (!splash) return;

  if (event.persisted) {
    // ブラウザの「戻る」などでキャッシュから表示された場合は、最初からスプラッシュを消して表紙を表示する
    splash.classList.add('hide');
    document.body.classList.add('loaded');
  } else {
    // 初回アクセス時や通常のリンク移動の時は、アニメーションさせる
    splash.classList.remove('hide');
    document.body.classList.remove('loaded');
    setTimeout(() => {
      splash.classList.add('hide');
      // スプラッシュが上に上がり始めるタイミングで表紙画像をじわっと表示開始
      document.body.classList.add('loaded');
    }, 1800);
  }
});

renderProjects();
renderNotices();
