'use strict';

const projects = window.yamaProjects;
const media = window.yamaMedia ?? [];
const archives = window.yamaArchives ?? {};
const launchers = window.yamaLaunchers ?? [];
const launcherById = new Map(launchers.map(launcher => [launcher.id, launcher]));
const launcherIcon = launcher => launcher.kind === 'game' ? 'games' : 'browser';
const projectById = new Map(projects.map(project => [project.id, project]));
const categoryLabels = ['Negócios', 'Marcas', 'Tecnologia', 'Clientes', 'Autorais', 'Pessoal'];
const apps = {
  home: ['Bem-vindo', 'yama'],
  projects: ['Projetos', 'folder'],
  gallery: ['Galeria', 'gallery'],
  browser: ['Navegador', 'browser'],
  games: ['Jogos', 'games'],
  about: ['Sobre mim', 'profile'],
  timeline: ['Trajetória', 'timeline'],
  search: ['Busca', 'search'],
  contact: ['Contato', 'contact']
};
const windowLayer = document.querySelector('#windows');
const taskItems = document.querySelector('#task-items');
const launchMenu = document.querySelector('#launch-menu');
const startButton = document.querySelector('#start');
const lightbox = document.querySelector('#lightbox');
const activeWindows = new Map();
let topLayer = 10;
let mediaContext = [];
let mediaPosition = 0;
let priorMediaFocus;

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));
const searchKey = str => String(str ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const icon = name => '<img src="icons/' + name + '.png" alt="" draggable="false">';
const projectTitle = id => projectById.get(id)?.name ?? 'Arquivo criativo';

function appButton(id, className = 'secondary', label = apps[id]?.[0], includeIcon = true) {
  return '<button class="' + className + '" type="button" data-open="' + id + '">' +
    (includeIcon ? icon(apps[id]?.[1] ?? 'folder') : '') + '<span>' + escapeHtml(label) + '</span></button>';
}

function externalLink(label, url) {
  return '<a class="secondary" href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">' +
    escapeHtml(label) + '</a>';
}

function getApp(id) {
  const project = projectById.get(id);
  const launcher = launcherById.get(id);
  return apps[id] || (project && [project.name, 'folder-' + project.tone]) ||
    (launcher && [launcher.name, launcherIcon(launcher)]);
}

function selectWindow(record) {
  for (const item of activeWindows.values()) item.element.classList.toggle('is-active', item === record);
  record.element.style.zIndex = String(++topLayer);
  refreshTasks();
}

function openWindow(id, options = {}) {
  const app = getApp(id);
  if (!app) return;
  let record = activeWindows.get(id);
  if (!record) {
    const element = document.createElement('section');
    element.className = launcherById.has(id) ? 'window app-frame-window' : 'window';
    element.dataset.id = id;
    element.setAttribute('aria-labelledby', 'title-' + id);
    const nav = ['home', 'projects', 'gallery', 'about', 'timeline'].includes(id) || projectById.has(id);
    element.innerHTML = '<header class="titlebar"><div class="window-title" id="title-' + id + '">' + icon(app[1]) +
      escapeHtml(id === 'home' ? 'Bem-vindo ao YAMA OS' : app[0]) +
      '</div><div class="window-controls">' +
      '<button type="button" data-window="minimize" aria-label="Minimizar" title="Minimizar">−</button>' +
      '<button type="button" data-window="maximize" aria-label="Maximizar" title="Maximizar">□</button>' +
      '<button type="button" data-window="close" aria-label="Fechar janela" title="Fechar janela">×</button>' +
      '</div></header>' +
      (nav ? '<nav class="quickbar" aria-label="Navegação da janela">' + ['home', 'projects', 'gallery', 'about'].map(key =>
        '<button type="button" data-open="' + key + '"' + (id === key ? ' aria-current="page"' : '') + '>' +
        escapeHtml(key === 'home' ? 'Área inicial' : apps[key][0]) + '</button>').join('') + '</nav>' : '') +
      '<div class="window-body" tabindex="-1"></div><footer class="window-status"><span><i class="status-dot"></i><span class="status-text"></span></span><span>PORTFÓLIO PÚBLICO</span></footer>';
    windowLayer.append(element);
    record = {id, element, body: element.querySelector('.window-body'), category: 'Todos', galleryProject: '', galleryMode: 'preview', query: '', limit: 30};
    activeWindows.set(id, record);
    positionWindow(record);
    bindWindow(record);
    render(record);
  }
  if (id === 'gallery' && Object.hasOwn(options, 'project') && record.galleryProject !== options.project) {
    record.galleryProject = options.project;
    record.limit = 30;
    record.query = '';
    render(record);
    record.body.scrollTop = 0;
  }
  record.element.hidden = false;
  selectWindow(record);
  closeLaunchMenu();
  if (options.focus !== false) {
    const target = id === 'search' ? record.body.querySelector('input') : record.body;
    target?.focus({preventScroll:true});
  }
}

function positionWindow(record) {
  const {element, id} = record;
  const available = windowLayer.getBoundingClientRect();
  const width = element.getBoundingClientRect().width;
  const offset = id === 'home' ? 0 : Math.min((activeWindows.size - 1) * 12, 48);
  element.style.left = Math.max(8, (available.width - width) * .54 + offset) + 'px';
  element.style.top = (id === 'home' ? Math.min(83, Math.max(18, available.height * .105)) : 17 + offset) + 'px';
}

function fitWindows() {
  for (const {element} of activeWindows.values()) {
    if (element.hidden || element.classList.contains('is-max')) continue;
    const maxX = Math.max(8, windowLayer.clientWidth - element.offsetWidth - 8);
    const maxY = Math.max(0, windowLayer.clientHeight - element.offsetHeight);
    element.style.left = Math.min(parseFloat(element.style.left), maxX) + 'px';
    element.style.top = Math.min(parseFloat(element.style.top), maxY) + 'px';
  }
}

function bindWindow(record) {
  const {element, body} = record;
  const bar = element.querySelector('.titlebar');
  let drag;
  const activate = event => {
    if (!element.classList.contains('is-active') && !event.target.closest('[data-window]')) {
      selectWindow(record);
    }
  };
  element.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') activate(event);
  });
  element.addEventListener('focusin', activate);
  element.addEventListener('click', activate);
  bar.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.pointerType === 'touch' || event.target.closest('button') ||
        element.classList.contains('is-max') || matchMedia('(max-width: 760px)').matches) return;
    drag = {x:event.clientX, y:event.clientY, left:element.offsetLeft, top:element.offsetTop};
    bar.setPointerCapture(event.pointerId);
  });
  bar.addEventListener('pointermove', event => {
    if (!drag) return;
    const x = Math.min(Math.max(0, drag.left + event.clientX - drag.x), windowLayer.clientWidth - element.offsetWidth);
    const y = Math.min(Math.max(0, drag.top + event.clientY - drag.y), Math.max(0, windowLayer.clientHeight - element.offsetHeight));
    element.style.left = Math.max(0, x) + 'px';
    element.style.top = y + 'px';
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    bar.addEventListener(type, () => {drag = undefined;});
  }
  bar.addEventListener('dblclick', event => {
    if (!event.target.closest('button')) toggleMaximize(record);
  });
  bar.addEventListener('click', event => {
    const action = event.target.closest('[data-window]')?.dataset.window;
    if (action === 'close') closeWindow(record);
    if (action === 'minimize') minimizeWindow(record);
    if (action === 'maximize') toggleMaximize(record);
  });
  body.addEventListener('input', event => {
    if (!event.target.matches('[data-query]')) return;
    record.query = event.target.value;
    record.limit = 30;
    if (record.id === 'search') updateSearch(record);
    if (record.id === 'gallery') updateGallery(record);
  });
  body.addEventListener('change', event => {
    if (event.target.matches('[data-gallery-project]')) record.galleryProject = event.target.value;
    else if (event.target.matches('[data-gallery-mode]')) record.galleryMode = event.target.value;
    else return;
    record.limit = 30;
    updateGallery(record);
  });
  body.addEventListener('click', event => {
    const category = event.target.closest('[data-category]')?.dataset.category;
    if (category) {
      record.category = category;
      updateFolders(record);
      body.querySelector('[aria-pressed="true"]')?.focus();
    }
    if (event.target.closest('[data-more]')) {
      const priorLimit = record.limit;
      record.limit += 30;
      updateGallery(record);
      body.querySelectorAll('.gallery-card')[priorLimit]?.focus();
    }
    const selected = event.target.closest('[data-slide]')?.dataset.slide;
    if (!selected) return;
    const context = record.id === 'gallery' ? galleryMatches(record) :
      record.id === 'search' ? record.searchMatches : media.filter(item => item.project === record.id && item.thumb);
    showMedia(selected, context);
  });
}

function toggleMaximize(record) {
  if (!record.element.classList.contains('is-active')) selectWindow(record);
  const maximized = record.element.classList.toggle('is-max');
  const control = record.element.querySelector('[data-window="maximize"]');
  const label = maximized ? 'Restaurar tamanho' : 'Maximizar';
  control.textContent = maximized ? '❐' : '□';
  control.setAttribute('aria-label', label);
  control.title = label;
  if (!maximized) fitWindows();
}

function focusTopWindow() {
  const visible = [...activeWindows.values()].filter(record => !record.element.hidden).sort((a,b) => +b.element.style.zIndex - +a.element.style.zIndex);
  if (visible.length) {
    selectWindow(visible[0]);
    visible[0].body.focus({preventScroll:true});
  } else {
    refreshTasks();
    startButton.focus();
  }
}

function closeWindow(record) {
  record.element.remove();
  activeWindows.delete(record.id);
  focusTopWindow();
}

function minimizeWindow(record) {
  record.element.hidden = true;
  record.element.classList.remove('is-active');
  focusTopWindow();
}

function refreshTasks() {
  taskItems.replaceChildren(...[...activeWindows.values()].map(record => {
    const app = getApp(record.id);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'task' + (record.element.classList.contains('is-active') ? ' active' : '');
    button.dataset.task = record.id;
    button.setAttribute('aria-label', app[0]);
    button.setAttribute('aria-pressed', String(record.element.classList.contains('is-active')));
    button.innerHTML = icon(app[1]) + '<span>' + escapeHtml(app[0]) + '</span>';
    return button;
  }));
}

function setStatus(record, status) {
  record.element.querySelector('.status-text').textContent = status;
}

function portrait() {
  return media.find(item => item.thumb && /retrato cinematográfico de fabio/i.test(item.name))
    ?? media.find(item => item.thumb && /quem sou eu/i.test(item.name));
}

function homeContent() {
  const photo = portrait();
  const pinned = projects.filter(project => project.featured);
  return '<div class="home-layout"><div class="home-text"><p class="home-kicker">PORTFÓLIO PESSOAL</p>' +
    '<h1>Fabio <span>Yamashita</span></h1><p class="subtitle">Designer, empreendedor e criador de projetos.</p>' +
    '<p class="summary">Do Brasil a Orlando, meu trabalho passa por marcas, websites, camisetas e automação. Aqui estão os projetos e as histórias por trás deles.</p>' +
    '<div class="home-actions">' + appButton('projects','primary','Abrir projetos') +
    appButton('browser','secondary','Navegador') + appButton('games','secondary','Jogos') + '</div></div>' +
    '<figure class="portrait">' + (photo ? '<img src="' + photo.thumb + '" alt="Retrato criativo de Fabio Yamashita">' : '') +
    '<figcaption><b>山下</b>FABIO YAMASHITA · SR. YAMA</figcaption></figure></div>' +
    '<div class="home-index"><h2>PASTAS EM DESTAQUE</h2><div class="home-pins">' +
    pinned.map(project => '<button type="button" class="pin" data-open="' + project.id + '">' + icon('folder-' + project.tone) +
      escapeHtml(project.short) + '</button>').join('') + '</div></div>';
}

function aboutContent() {
  const photo = portrait();
  return '<div class="pane"><div class="profile"><div><p class="eyebrow">Sobre mim</p><h1>Fabio Yamashita 山下</h1>' +
    '<p>Sou brasileiro, pai de dois filhos, designer e empreendedor na região de Orlando, na Flórida.</p>' +
    '<p>Comecei criando logotipos, cartões e sites no Brasil. Hoje minha rotina passa por design de marca, desenvolvimento web, vídeo, impressão DTF e automação. A Orlando Custom Tees é a empresa familiar que reúne boa parte desse trabalho.</p></div>' +
    (photo ? '<img class="profile-image" src="' + photo.thumb + '" alt="Retrato criativo de Fabio Yamashita">' : '') + '</div>' +
    '<h2>Minha trajetória</h2><p>A mudança para os Estados Unidos e a recuperação depois do acidente de 2021 fazem parte do meu recomeço. Estou reunindo essas histórias em <strong>Criando o que ainda não existe</strong> e no projeto <strong>Rumo aos 50</strong>.</p>' +
    '<h2>Áreas de trabalho</h2><ul class="skills">' + ['Identidade visual','Websites','Design para redes','Vídeo','DTF e impressos','Automação e IA','Atendimento comercial'].map(skill => '<li>' + skill + '</li>').join('') +
    '</ul><p>Português é meu idioma nativo. Estudo inglês com frases que uso no atendimento e nos meus projetos.</p>' +
    '<div class="link-row">' + appButton('timeline') + externalLink('Instagram pessoal','https://www.instagram.com/fabioyamashita50/') + '</div></div>';
}

function timelineContent() {
  const timeline = [
    ['1998','Primeiros passos na web','A Yamadesigner começou a ganhar forma entre HTML, Corel, cartões de visita e logotipos.'],
    ['Brasil','Design e comunicação visual','Trabalhos como Kits For Baby e Luciana Baby fizeram parte do início da carreira.'],
    ['Estados Unidos','Uma nova etapa em Orlando','Comunicação visual, sites e produção de personalizados ganham espaço na trajetória.'],
    ['2021','Recomeço','Um acidente grave leva a um longo período de recuperação e marca um novo capítulo pessoal.'],
    ['2026','Empresa familiar e novos projetos','Orlando Custom Tees, Sr. Lhama, VICKZ, projetos de clientes e ferramentas próprias de gestão.'],
    ['2027','Planos em preparação','Livro, Orlando Creative Studio e a continuidade do projeto Rumo aos 50.']
  ];
  return '<div class="pane"><p class="eyebrow">Trajetória</p><h1>Do Brasil a Orlando</h1><ol class="timeline">' +
    timeline.map(([time,title,body]) => '<li><time>' + time + '</time><div><strong>' + title + '</strong><p>' + body + '</p></div></li>').join('') + '</ol></div>';
}

function projectCard(project) {
  return '<button class="folder-card" type="button" data-open="' + project.id + '">' + icon('folder-' + project.tone) +
    '<strong>' + escapeHtml(project.name) + '</strong><small>' + escapeHtml(project.status) + '</small><span>' +
    escapeHtml(project.summary) + '</span></button>';
}

function updateFolders(record) {
  const chosen = projects.filter(project => record.category === 'Todos' || project.group === record.category);
  record.body.querySelector('.filters').innerHTML = ['Todos', ...categoryLabels].map(category =>
    '<button class="filter" type="button" data-category="' + category + '" aria-pressed="' +
    (record.category === category) + '">' + category + '</button>').join('');
  record.body.querySelector('.folder-grid').innerHTML = chosen.map(projectCard).join('');
  setStatus(record, chosen.length + ' pastas');
}

function projectContent(id) {
  const project = projectById.get(id);
  const all = media.filter(item => item.project === id);
  const inline = all.filter(item => item.thumb);
  const cover = inline.find(item => item.kind === 'Imagem') ?? inline[0];
  const archiveLinks = (project.archive ?? []).filter(folder => archives[folder]).map(folder => externalLink(folder, archives[folder]));
  const programs = launchers.filter(launcher => launcher.project === id);
  const programLinks = programs.map(launcher =>
    '<button class="primary" type="button" data-open="' + launcher.id + '">' + icon(launcherIcon(launcher)) +
    escapeHtml(launcher.kind === 'game' ? launcher.label : 'Abrir no Navegador') + '</button>');
  const links = (project.links ?? []).filter(([,href]) => !programs.some(launcher => href === launcher.url || href === launcher.live))
    .map(([text, href]) => externalLink(text, href));
  return '<div class="pane"><p class="eyebrow">' + escapeHtml(project.group) + '</p><div class="project-top"><div><h1>' +
    escapeHtml(project.name) + '</h1><span class="project-status">' + escapeHtml(project.status) + '</span><p><strong>' +
    escapeHtml(project.summary) + '</strong></p><p>' + escapeHtml(project.description) + '</p></div>' +
    (cover ? '<button class="project-cover" type="button" data-slide="' + cover.id + '" aria-label="Abrir imagem do projeto"><img src="' +
      cover.thumb + '" alt="' + escapeHtml(cover.name) + '"></button>' : '') + '</div>' +
    (project.details?.length ? '<ul class="details">' + project.details.map(item => '<li>' + escapeHtml(item) + '</li>').join('') + '</ul>' : '') +
    (programLinks.length ? '<div class="link-row project-programs">' + programLinks.join('') + '</div>' : '') +
    (links.length ? '<div class="link-row">' + links.join('') + '</div>' : '') +
    (inline.length ? '<h2>Galeria do projeto</h2><div class="gallery-grid">' + inline.slice(0, 6).map(galleryCard).join('') + '</div>' : '') +
    (all.length ? '<div class="link-row"><button class="primary" type="button" data-open="gallery" data-project="' + id + '">' +
      'Abrir galeria do projeto</button></div>' : '') +
    (archiveLinks.length ? '<h2>Pastas de origem</h2><div class="link-row">' + archiveLinks.join('') + '</div>' : '') + '</div>';
}

function galleryCard(item) {
  const visual = item.thumb ? '<img src="' + item.thumb + '" alt="" loading="lazy">' :
    '<img src="icons/gallery.png" class="placeholder-icon" alt="">';
  return '<button type="button" class="gallery-card" data-slide="' + item.id + '"><span class="gallery-thumb">' + visual +
    (item.kind === 'Vídeo' || item.kind === 'Documento' ? '<span class="play-badge">' + item.kind.toUpperCase() + '</span>' : '') + '</span><span class="gallery-copy"><strong>' +
    escapeHtml(item.name) + '</strong><small>' + escapeHtml(projectTitle(item.project)) + '</small></span></button>';
}

function galleryMatches(record) {
  const term = searchKey(record.query.trim());
  return media.filter(item => {
    const mode = record.galleryMode;
    return (!record.galleryProject || item.project === record.galleryProject) &&
      (mode === 'all' || (item.thumb && (mode === 'preview' || (mode === 'videos' && item.kind === 'Vídeo')))) &&
      (!term || searchKey(item.name + ' ' + projectTitle(item.project)).includes(term));
  });
}

function updateGallery(record) {
  const matches = galleryMatches(record);
  const result = record.body.querySelector('[data-gallery-results]');
  result.innerHTML = '<div class="media-summary" role="status">' + matches.length + ' ' +
    (matches.length === 1 ? 'arquivo' : 'arquivos') + '</div>' +
    (matches.length ? '<div class="gallery-grid">' + matches.slice(0, record.limit).map(galleryCard).join('') + '</div>' :
      '<div class="empty">Nenhum arquivo neste filtro.</div>') +
    (matches.length > record.limit ? '<div class="more-wrap"><button class="secondary" type="button" data-more>Mostrar mais arquivos</button></div>' : '');
  setStatus(record, matches.length + ' arquivos na seleção');
}

function searchResult(id, iconName, title, subtitle, type) {
  return '<button type="button" class="result" ' + type + '="' + id + '">' + icon(iconName) +
    '<span>' + escapeHtml(title) + '<small>' + escapeHtml(subtitle) + '</small></span></button>';
}

function updateSearch(record) {
  const term = searchKey(record.query.trim());
  const resultsElement = record.body.querySelector('.results');
  if (!term) {
    resultsElement.innerHTML = '<p>Pesquise por um projeto, cliente ou nome de arquivo.</p>';
    setStatus(record, 'Busca local');
    return;
  }
  const foundProjects = projects.filter(project => searchKey([project.name,project.short,project.summary,project.group].join(' ')).includes(term));
  const foundFiles = media.filter(item => searchKey(item.name + ' ' + projectTitle(item.project)).includes(term));
  record.searchMatches = foundFiles;
  const foundLaunchers = launchers.filter(item => searchKey(item.name + ' ' + item.label).includes(term));
  const results = foundProjects.map(project => searchResult(project.id, 'folder-' + project.tone, project.name, project.group, 'data-open'))
    .concat(foundLaunchers.map(item => searchResult(item.id, launcherIcon(item), item.name, item.label, 'data-open')))
    .concat(foundFiles.slice(0, 36).map(item => searchResult(item.id, 'gallery', item.name, projectTitle(item.project), 'data-slide')));
  resultsElement.innerHTML = results.join('') || '<div class="empty">Nenhum resultado. Tente outro termo.</div>';
  if (foundFiles.length > 36) {
    resultsElement.insertAdjacentHTML('beforeend', '<p>Mostrando 36 arquivos. Abra a Galeria para aplicar mais filtros.</p>');
  }
  setStatus(record, (foundProjects.length + foundLaunchers.length + foundFiles.length) + ' resultados');
}

function launcherCatalog(kind) {
  const games = kind === 'game';
  const items = launchers.filter(item => item.kind === kind);
  return '<div class="pane"><div class="pane-head"><h1>' + (games ? 'Jogos' : 'Navegador') + '</h1>' +
    '<p>' + (games ? 'Abra o jogo para jogar direto no YAMA OS.' : 'Escolha um dos sites criados nos projetos.') + '</p></div>' +
    '<div class="program-grid">' + items.map(item =>
      '<button class="program-card" type="button" data-open="' + item.id + '">' +
      icon(launcherIcon(item)) + '<span><strong>' + escapeHtml(item.name) + '</strong><small>' +
      escapeHtml(item.label) + '</small></span></button>').join('') + '</div></div>';
}

function renderLauncher(record, launcher) {
  const isGame = launcher.kind === 'game';
  const address = new URL(launcher.url, window.location.href);
  const internal = address.origin === window.location.origin;
  record.body.classList.add('app-frame-body');
  record.body.innerHTML = '<div class="app-frame-tools">' +
    appButton(isGame ? 'games' : 'browser', 'secondary', isGame ? 'Todos os jogos' : 'Todos os sites') +
    '<a class="secondary" href="' + escapeHtml(launcher.url) + '" target="_blank" rel="noopener noreferrer">Abrir em nova aba</a>' +
    (launcher.live ? externalLink(launcher.liveLabel, launcher.live) : '') + '</div>' +
    (!isGame ? '<div class="app-address">' + icon('browser') +
      '<input aria-label="Endereço desta página" class="field" value="' + escapeHtml(address.href) + '" readonly></div>' : '') +
    (!internal ? '<p class="app-frame-note">Se a página não aparecer na janela, use “Abrir em nova aba”.</p>' : '') +
    '<iframe title="' + escapeHtml(launcher.name) + '" src="' + escapeHtml(launcher.url) + '" allow="fullscreen" allowfullscreen' +
    (internal ? '' : ' sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"') + '></iframe>';
  setStatus(record, launcher.label);
}

function render(record) {
  const {id, body} = record;
  const launcher = launcherById.get(id);
  if (launcher) {
    renderLauncher(record, launcher);
  } else if (id === 'browser' || id === 'games') {
    const kind = id === 'games' ? 'game' : 'site';
    body.innerHTML = launcherCatalog(kind);
    const count = launchers.filter(item => item.kind === kind).length;
    setStatus(record, count + (id === 'games' ? (count === 1 ? ' jogo' : ' jogos') : ' sites'));
  } else if (id === 'home') {
    body.innerHTML = homeContent();
    setStatus(record, projects.length + ' pastas · ' + media.filter(item => item.thumb).length + ' prévias');
  } else if (id === 'about') {
    body.innerHTML = aboutContent();
    setStatus(record, 'Sobre Fabio');
  } else if (id === 'timeline') {
    body.innerHTML = timelineContent();
    setStatus(record, 'Trajetória');
  } else if (id === 'projects') {
    body.innerHTML = '<div class="pane"><div class="pane-head"><p class="eyebrow">Explorador</p><h1>Pastas de projetos</h1>' +
      '<p>Abra uma pasta para ver o que foi criado, em que fase está e quais arquivos encontramos.</p></div><div class="filters"></div><div class="folder-grid"></div></div>';
    updateFolders(record);
  } else if (id === 'gallery') {
    body.innerHTML = '<div class="pane"><div class="pane-head"><p class="eyebrow">Acervo visual</p><h1>Galeria</h1>' +
      '<p>Imagens, mockups e vídeos do portfólio. Abra uma peça para ampliar ou reproduzir.</p></div>' +
      '<div class="media-controls"><input type="search" class="field" data-query aria-label="Pesquisar na galeria" placeholder="Buscar pelo nome" value="' + escapeHtml(record.query) + '">' +
      '<select class="field" data-gallery-project aria-label="Filtrar por projeto"><option value="">Todos os projetos</option>' +
      projects.filter(project => media.some(item => item.project === project.id)).map(project =>
        '<option value="' + project.id + '"' + (record.galleryProject === project.id ? ' selected' : '') + '>' + escapeHtml(project.name) + '</option>').join('') +
      '</select><select class="field" data-gallery-mode aria-label="Tipo de arquivo">' +
      [['preview','Todos os trabalhos'],['videos','Vídeos']].map(([value,label]) =>
        '<option value="' + value + '"' + (value === record.galleryMode ? ' selected' : '') + '>' + label + '</option>').join('') +
      '</select></div><div data-gallery-results></div></div>';
    updateGallery(record);
  } else if (id === 'search') {
    body.innerHTML = '<div class="pane"><p class="eyebrow">Busca do YAMA OS</p><h1>Encontrar arquivos</h1>' +
      '<div class="search-row"><input type="search" class="field" data-query aria-label="Buscar projetos ou arquivos" placeholder="Ex.: VICKZ, camisetas, livro"></div><div class="results" aria-live="polite"></div></div>';
    updateSearch(record);
  } else if (id === 'contact') {
    body.innerHTML = '<div class="pane"><p class="eyebrow">Contato</p><h1>Fale comigo</h1><p>Fabio Yamashita · Orlando, Flórida</p>' +
      '<div class="link-row"><a class="primary" href="mailto:fabio@orlandocustomtees.com">Enviar e-mail</a>' +
      '<a class="secondary" href="tel:+14076408703">(407) 640-8703</a>' +
      externalLink('@fabioyamashita50','https://www.instagram.com/fabioyamashita50/') +
      externalLink('Orlando Custom Tees','https://orlandocustomtees.com/') + '</div></div>';
    setStatus(record, 'Contato profissional');
  } else {
    body.innerHTML = projectContent(id);
    setStatus(record, media.filter(item => item.project === id).length + ' arquivos no índice');
  }
}

function showMedia(id, context) {
  mediaContext = context;
  mediaPosition = context.findIndex(item => item.id === id);
  if (mediaPosition < 0) return;
  priorMediaFocus = document.activeElement;
  renderMedia();
  if (!lightbox.open) lightbox.showModal();
}

function renderMedia() {
  const item = mediaContext[mediaPosition];
  document.querySelector('#media-title').textContent = item.name;
  document.querySelector('#media-project').textContent = projectTitle(item.project);
  document.querySelector('#media-count').textContent = (mediaPosition + 1) + ' / ' + mediaContext.length;
  lightbox.querySelector('[data-media="previous"]').disabled = mediaPosition === 0;
  lightbox.querySelector('[data-media="next"]').disabled = mediaPosition === mediaContext.length - 1;
  const original = document.querySelector('#media-original');
  original.href = item.link;
  const body = document.querySelector('#media-body');
  if (item.video) {
    body.innerHTML = '<video controls playsinline preload="metadata" poster="' + item.thumb + '" src="' + item.video + '"></video>';
  } else if (item.thumb) {
    body.innerHTML = '<img src="' + (item.full || item.thumb) + '" alt="' + escapeHtml(item.name) + '">';
  } else {
    body.innerHTML = '<p>O arquivo pode ser aberto em uma nova aba. <a href="' + escapeHtml(item.link) +
      '" target="_blank" rel="noopener">Abrir arquivo</a></p>';
  }
}

function stepMedia(direction) {
  const next = mediaPosition + direction;
  if (next < 0 || next >= mediaContext.length) return;
  mediaPosition = next;
  renderMedia();
}

function closeLaunchMenu() {
  launchMenu.hidden = true;
  startButton.setAttribute('aria-expanded','false');
}

const shortcuts = ['browser', 'projects', 'games', 'gallery', 'about', 'search'];
document.querySelector('#shortcuts').innerHTML = shortcuts.map(id => appButton(id, 'shortcut')).join('');
const menuPortrait = portrait();
launchMenu.innerHTML = '<header>' + (menuPortrait ? '<img src="' + menuPortrait.thumb + '" alt="">' : icon('yama')) +
  '<div><strong>Fabio Yamashita</strong><span>YAMA OS</span></div></header>' +
  '<div class="launch-columns"><div>' + ['browser', 'games', 'projects', 'gallery'].map(id => appButton(id, '')).join('') +
  '</div><div>' + ['home', 'about', 'timeline', 'search', 'contact'].map(id => appButton(id, '')).join('') + '</div></div>';

document.addEventListener('click', event => {
  const open = event.target.closest('[data-open]');
  if (open) {
    const key = open.dataset.open;
    const options = key === 'gallery' ? {project:open.dataset.project ?? ''} : {};
    openWindow(key, options);
  }
  const task = event.target.closest('[data-task]')?.dataset.task;
  if (task) {
    const record = activeWindows.get(task);
    if (record?.element.classList.contains('is-active')) minimizeWindow(record);
    else if (record) openWindow(task);
  }
  if (!launchMenu.hidden && !event.target.closest('#start,#launch-menu')) closeLaunchMenu();
});

startButton.addEventListener('click', () => {
  launchMenu.hidden = !launchMenu.hidden;
  startButton.setAttribute('aria-expanded',String(!launchMenu.hidden));
  if (!launchMenu.hidden) launchMenu.querySelector('button')?.focus();
});

const mascot = document.querySelector('#mascot');
mascot.addEventListener('click', () => {
  const tip = document.querySelector('#mascot-tip');
  tip.hidden = !tip.hidden;
  mascot.setAttribute('aria-expanded', String(!tip.hidden));
});

lightbox.addEventListener('click', event => {
  const action = event.target.closest('[data-media]')?.dataset.media;
  if (action === 'close' || event.target === lightbox) lightbox.close();
  if (action === 'previous') stepMedia(-1);
  if (action === 'next') stepMedia(1);
});
lightbox.addEventListener('close', () => {
  document.querySelector('#media-body').replaceChildren();
  if (priorMediaFocus?.isConnected) priorMediaFocus.focus();
});
document.addEventListener('keydown', event => {
  if (lightbox.open) {
    if (event.target.closest('video')) return;
    if (event.key === 'ArrowLeft') stepMedia(-1);
    if (event.key === 'ArrowRight') stepMedia(1);
    return;
  }
  if (event.key === 'Escape' && !launchMenu.hidden) { closeLaunchMenu(); startButton.focus(); }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    openWindow('search');
  }
});
window.addEventListener('resize', fitWindows);
const clock = new Intl.DateTimeFormat('pt-BR', {timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function updateClock() {
  document.querySelector('#clock').textContent = clock.format(new Date());
}
updateClock();
setInterval(updateClock, 1000 * 15);
openWindow('home', {focus:false});
