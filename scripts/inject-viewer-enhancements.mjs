#!/usr/bin/env node
// 為簡報大師（Dashi PPT）產出的 index.html 注入：
// 1. 編輯模式：浮動 A- / A+ 字級調整列（自動存檔、同步匯出）
// 2. 版面修正：P10 四象限左側 Y 軸正立直書
// 3. Cloudflare Pages 乾淨放映模式（無右下角干擾按鈕、不自動隱藏內容、左右鍵／簡報筆純粹翻頁）

import fs from 'node:fs';
import path from 'node:path';

const START_MARKER = '<!-- dashi-font-toolbar:start -->';
const END_MARKER = '<!-- dashi-font-toolbar:end -->';

const SNIPPET = `${START_MARKER}
<style data-editable-skip="true">
  #dashi-font-toolbar {
    position: fixed;
    z-index: 99999;
    display: none;
    align-items: center;
    gap: 4px;
    padding: 4px 6px;
    background: #141812;
    color: #f7f8f6;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 10px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.24);
    font-family: -apple-system, BlinkMacSystemFont, "Noto Sans TC", sans-serif;
    font-size: 12px;
    user-select: none;
    pointer-events: auto;
  }
  #dashi-font-toolbar.is-open { display: inline-flex; }
  body.editor-panels-collapsed #dashi-font-toolbar,
  body[data-mode="present"] #dashi-font-toolbar,
  body[data-exporting="true"] #dashi-font-toolbar,
  body.dashi-public-viewer #dashi-font-toolbar {
    display: none !important;
  }
  @media print {
    #dashi-font-toolbar { display: none !important; }
  }
  #dashi-font-toolbar button {
    appearance: none;
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: rgba(255, 255, 255, 0.08);
    color: #ffffff;
    border-radius: 6px;
    padding: 3px 8px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.3;
    cursor: pointer;
  }
  #dashi-font-toolbar button:hover {
    background: rgba(255, 255, 255, 0.2);
  }
  #dashi-font-toolbar .dft-size {
    min-width: 42px;
    text-align: center;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    color: #dce1d7;
  }
  #dashi-font-toolbar .dft-sep {
    width: 1px;
    height: 14px;
    background: rgba(255, 255, 255, 0.18);
    margin: 0 2px;
  }
  /* 修正四象限頁 (THEME01-031) 左側 Y 軸中文旋轉倒置：改為正立直書 */
  .slide[data-layout="THEME01-031"] [style*="vertical-rl"][style*="rotate(180deg)"] {
    writing-mode: vertical-rl !important;
    text-orientation: upright !important;
    transform: none !important;
    letter-spacing: 0.08em;
  }
  /* P12 最後一頁最下方行動呼籲：深黑粗黑體、高對比清晰易讀 */
  .slide[data-layout="THEME01-083"] [data-editable-id="text:theme01_page083:p0-0-1-2"],
  .slide[data-layout="THEME01-083"] [data-editable-id="text:theme01_page083:p0-0-1-2"] * {
    color: #141812 !important;
    font-family: "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif !important;
    font-weight: 800 !important;
    font-size: 22px !important;
    opacity: 1 !important;
    letter-spacing: 0.02em !important;
  }
  /* 線上公開檢視模式（Cloudflare Pages）完全隱藏編輯欄與提示，畫面零干擾 */
  body.dashi-public-viewer #deck-topbar,
  body.dashi-public-viewer #preview-panel,
  body.dashi-public-viewer #deck-save-status,
  body.dashi-public-viewer #deck-page-pager,
  body.dashi-public-viewer [data-media-slot-hint],
  body.dashi-public-viewer .media-slot-overlay,
  body[data-mode="present"] [data-media-slot-hint] {
    display: none !important;
  }
  /* #slide-rail 預繪階段放畫面外；預繪完成後加 .dashi-rail-zero 歸零寬度，讓 layoutDeck() 滿版 100% 置中 */
  body.dashi-public-viewer #slide-rail {
    display: block !important;
    position: fixed !important;
    left: -99999px !important;
    top: 0 !important;
    visibility: hidden !important;
    pointer-events: none !important;
  }
  body.dashi-public-viewer.dashi-rail-zero #slide-rail {
    width: 0 !important;
    min-width: 0 !important;
    max-width: 0 !important;
    height: 0 !important;
    padding: 0 !important;
    margin: 0 !important;
    border: 0 !important;
    overflow: hidden !important;
  }
  body.dashi-public-viewer {
    background-color: #000 !important;
  }
  body.dashi-public-viewer #deck-viewport {
    border-radius: 0 !important;
    box-shadow: none !important;
  }
  /* 極簡低調翻頁＋全螢幕膠囊（滑鼠未移入時極淡不搶焦點） */
  #dashi-nav-bar {
    position: fixed;
    right: 18px;
    bottom: 16px;
    z-index: 99998;
    display: none;
    align-items: center;
    gap: 4px;
    padding: 5px 8px;
    background: rgba(20, 24, 18, 0.78);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    color: #f7f8f6;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 999px;
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.22);
    font-family: -apple-system, BlinkMacSystemFont, "Noto Sans TC", sans-serif;
    font-size: 12px;
    opacity: 0.28;
    transition: opacity 0.2s ease;
    user-select: none;
  }
  #dashi-nav-bar:hover { opacity: 0.96; }
  body.dashi-public-viewer #dashi-nav-bar,
  body[data-mode="present"] #dashi-nav-bar {
    display: inline-flex;
  }
  body[data-exporting="true"] #dashi-nav-bar { display: none !important; }
  @media print { #dashi-nav-bar { display: none !important; } }
  #dashi-nav-bar button {
    appearance: none;
    border: none;
    background: transparent;
    color: #f7f8f6;
    border-radius: 999px;
    width: 28px;
    height: 28px;
    padding: 0;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  #dashi-nav-bar button:hover { background: rgba(255, 255, 255, 0.18); }
  #dashi-nav-bar .dnb-page {
    padding: 0 6px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    color: #dce1d7;
    cursor: pointer;
    border-radius: 6px;
  }
  #dashi-nav-bar .dnb-page:hover { background: rgba(255, 255, 255, 0.14); }
  #dashi-nav-bar .dnb-sep {
    width: 1px;
    height: 14px;
    background: rgba(255, 255, 255, 0.18);
    margin: 0 2px;
  }
  /* 全部頁面縮圖總覽燈箱 */
  #dashi-grid-modal {
    position: fixed;
    inset: 0;
    z-index: 100000;
    display: none;
    flex-direction: column;
    background: rgba(14, 18, 13, 0.92);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    color: #f7f8f6;
    font-family: -apple-system, BlinkMacSystemFont, "Noto Sans TC", sans-serif;
  }
  #dashi-grid-modal.is-open { display: flex; }
  body[data-exporting="true"] #dashi-grid-modal { display: none !important; }
  @media print { #dashi-grid-modal { display: none !important; } }
  #dashi-grid-modal .dgm-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 28px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  }
  #dashi-grid-modal .dgm-title {
    font-size: 15px;
    font-weight: 700;
    letter-spacing: 0.02em;
  }
  #dashi-grid-modal .dgm-close {
    appearance: none;
    border: 1px solid rgba(255, 255, 255, 0.18);
    background: rgba(255, 255, 255, 0.08);
    color: #fff;
    border-radius: 8px;
    padding: 6px 12px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }
  #dashi-grid-modal .dgm-close:hover { background: rgba(255, 255, 255, 0.2); }
  #dashi-grid-modal .dgm-grid {
    flex: 1;
    overflow-y: auto;
    padding: 24px 28px 40px;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 20px;
    align-content: start;
  }
  #dashi-grid-modal .dgm-card {
    appearance: none;
    text-align: left;
    padding: 0;
    border: 2px solid rgba(255, 255, 255, 0.12);
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.04);
    overflow: hidden;
    cursor: pointer;
    transition: transform 0.16s ease, border-color 0.16s ease;
  }
  #dashi-grid-modal .dgm-card:hover {
    transform: translateY(-2px);
    border-color: rgba(255, 255, 255, 0.55);
  }
  #dashi-grid-modal .dgm-card.is-current {
    border-color: #ffffff;
    box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.22);
  }
  #dashi-grid-modal .dgm-thumb {
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    background: #f7f8f6;
  }
  #dashi-grid-modal .dgm-stage {
    position: absolute;
    left: 0;
    top: 0;
    width: 1440px;
    height: 810px;
    transform-origin: top left;
    pointer-events: none;
  }
  #dashi-grid-modal .dgm-stage > .slide {
    display: block !important;
    position: relative !important;
    width: 100% !important;
    height: 100% !important;
    opacity: 1 !important;
    visibility: visible !important;
    transform: none !important;
  }
  #dashi-grid-modal .dgm-stage > .slide * {
    animation: none !important;
    transition: none !important;
  }
  #dashi-grid-modal .dgm-meta {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 9px 12px;
    color: #f7f8f6;
    font-size: 12.5px;
  }
  #dashi-grid-modal .dgm-num {
    flex: 0 0 auto;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    color: #dce1d7;
    background: rgba(255, 255, 255, 0.12);
    padding: 2px 7px;
    border-radius: 6px;
    font-size: 11px;
  }
  #dashi-grid-modal .dgm-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
  }
</style>
<script data-editable-skip="true">
(function () {
  if (window.__dashiFontToolbarInstalled) return;
  window.__dashiFontToolbarInstalled = true;

  const LS_KEY = 'dashi-font-overrides:' + location.pathname;
  let activeEl = null;

  function isLocalHost() {
    return location.hostname === '127.0.0.1' || location.hostname === 'localhost' || location.protocol === 'file:';
  }
  const params = new URLSearchParams(location.search);
  const isPublicViewer = !isLocalHost() && params.get('edit') !== '1' && !navigator.webdriver;

  function readOverrides() {
    const vmState = window.__deckViewModel?.model?.state;
    const fromVm = vmState && typeof vmState.fontSizeOverrides === 'object' ? vmState.fontSizeOverrides : null;
    let fromLs = {};
    try {
      fromLs = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {};
    } catch {}
    return Object.assign({}, fromLs, fromVm || {});
  }

  function writeOverrides(map) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(map));
    } catch {}
    const vm = window.__deckViewModel;
    if (vm?.model) {
      if (!vm.model.state || typeof vm.model.state !== 'object') vm.model.state = {};
      vm.model.state.fontSizeOverrides = Object.assign({}, map);
      try { vm.persist?.(); } catch {}
    }
  }

  function keyFor(el) {
    if (!el) return null;
    if (el.dataset && el.dataset.editableId) return el.dataset.editableId;
    const slide = el.closest('.slide');
    if (!slide) return null;
    const slides = Array.from(document.querySelectorAll('#deck > .slide'));
    const sIdx = slides.indexOf(slide);
    const editables = Array.from(slide.querySelectorAll('[data-editable-id], [contenteditable="true"]'));
    const eIdx = editables.indexOf(el);
    return eIdx >= 0 ? ('s' + sIdx + ':e' + eIdx) : null;
  }

  function applyAllOverrides() {
    const map = readOverrides();
    if (!Object.keys(map).length) return;
    document.querySelectorAll('#deck .slide [data-editable-id], #deck .slide [contenteditable="true"]').forEach((el) => {
      const k = keyFor(el);
      if (k && typeof map[k] === 'number' && map[k] > 0) {
        el.style.setProperty('font-size', map[k] + 'px', 'important');
      }
    });
  }

  function createToolbar() {
    const bar = document.createElement('div');
    bar.id = 'dashi-font-toolbar';
    bar.setAttribute('data-editable-skip', 'true');
    bar.innerHTML =
      '<button type="button" data-act="dec" title="縮小字體（Shift 鍵一次 -6px）">A-</button>' +
      '<span class="dft-size">--px</span>' +
      '<button type="button" data-act="inc" title="放大字體（Shift 鍵一次 +6px）">A+</button>' +
      '<span class="dft-sep"></span>' +
      '<button type="button" data-act="reset" title="還原預設字級">重設</button>';
    bar.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    bar.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-act]');
      if (!btn || !activeEl) return;
      const act = btn.dataset.act;
      const step = e.shiftKey ? 6 : 2;
      const k = keyFor(activeEl);
      const map = readOverrides();
      const cur = Math.round(parseFloat(getComputedStyle(activeEl).fontSize) || 16);
      if (act === 'reset') {
        activeEl.style.removeProperty('font-size');
        if (k) delete map[k];
      } else {
        const next = Math.max(10, Math.min(200, cur + (act === 'inc' ? step : -step)));
        activeEl.style.setProperty('font-size', next + 'px', 'important');
        if (k) map[k] = next;
      }
      writeOverrides(map);
      updateToolbar(activeEl);
    });
    document.body.appendChild(bar);
    return bar;
  }

  const bar = createToolbar();
  const sizeLabel = bar.querySelector('.dft-size');

  function updateToolbar(el) {
    if (!el || !document.body.contains(el)) {
      bar.classList.remove('is-open');
      return;
    }
    const cur = Math.round(parseFloat(getComputedStyle(el).fontSize) || 16);
    sizeLabel.textContent = cur + 'px';
    const rect = el.getBoundingClientRect();
    bar.classList.add('is-open');
    const bw = bar.offsetWidth || 180;
    const bh = bar.offsetHeight || 32;
    const left = Math.max(12, Math.min(window.innerWidth - bw - 12, rect.left + rect.width / 2 - bw / 2));
    const top = rect.top - bh - 10 > 10 ? rect.top - bh - 10 : Math.min(window.innerHeight - bh - 12, rect.bottom + 10);
    bar.style.left = Math.round(left) + 'px';
    bar.style.top = Math.round(top) + 'px';
  }

  function findEditable(target) {
    if (isPublicViewer) return null;
    if (!target || !(target instanceof Element)) return null;
    if (target.closest('#dashi-font-toolbar')) return activeEl;
    return target.closest('#deck .slide [data-editable-id], #deck .slide [contenteditable="true"]') || null;
  }

  document.addEventListener('focusin', (e) => {
    const el = findEditable(e.target);
    if (el) {
      activeEl = el;
      updateToolbar(el);
    }
  });

  document.addEventListener('click', (e) => {
    if (e.target.closest('#dashi-font-toolbar, #dashi-nav-bar, #dashi-grid-modal')) return;
    if (isPublicViewer && e.target.closest('#deck-viewport')) {
      const idx = window.__currentSlideIndex || 0;
      const total = document.querySelectorAll('#deck > .slide').length;
      if (e.clientX < window.innerWidth * 0.25) {
        if (idx > 0) window.go?.(idx - 1);
      } else if (idx < total - 1) {
        window.go?.(idx + 1);
      }
      return;
    }
    const el = findEditable(e.target);
    if (el) {
      activeEl = el;
      updateToolbar(el);
    } else {
      activeEl = null;
      bar.classList.remove('is-open');
    }
  });

  // 極簡翻頁＋全部頁面總覽＋全螢幕控制列（無逐塊出現按鈕）
  const navBar = document.createElement('div');
  navBar.id = 'dashi-nav-bar';
  navBar.setAttribute('data-editable-skip', 'true');
  navBar.innerHTML =
    '<button type="button" data-nact="prev" aria-label="上一頁" title="上一頁">' +
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>' +
    '</button>' +
    '<span class="dnb-page" data-nact="grid" title="點擊檢視全部頁面">1 / 12</span>' +
    '<button type="button" data-nact="next" aria-label="下一頁" title="下一頁">' +
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>' +
    '</button>' +
    '<span class="dnb-sep"></span>' +
    '<button type="button" data-nact="grid" aria-label="全部頁面" title="全部頁面總覽（快捷鍵 G）">' +
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>' +
    '</button>' +
    '<button type="button" data-nact="fs" aria-label="全螢幕" title="切換全螢幕">' +
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>' +
    '</button>';
  document.body.appendChild(navBar);

  // 全部頁面縮圖總覽燈箱
  const gridModal = document.createElement('div');
  gridModal.id = 'dashi-grid-modal';
  gridModal.setAttribute('data-editable-skip', 'true');
  gridModal.innerHTML =
    '<div class="dgm-head">' +
      '<div class="dgm-title">全部頁面總覽（點擊任意頁直接跳轉）</div>' +
      '<button type="button" class="dgm-close">關閉 (ESC)</button>' +
    '</div>' +
    '<div class="dgm-grid"></div>';
  document.body.appendChild(gridModal);

  const gridContainer = gridModal.querySelector('.dgm-grid');
  const gridCloseBtn = gridModal.querySelector('.dgm-close');

  function closeGridModal() {
    gridModal.classList.remove('is-open');
  }

  function scaleGridThumbs() {
    gridContainer.querySelectorAll('.dgm-thumb').forEach((thumb) => {
      const stage = thumb.querySelector('.dgm-stage');
      if (!stage) return;
      const cw = parseFloat(stage.dataset.cw || '1920') || 1920;
      const ch = parseFloat(stage.dataset.ch || '1080') || 1080;
      stage.style.width = cw + 'px';
      stage.style.height = ch + 'px';
      const w = thumb.clientWidth || 280;
      stage.style.transform = 'scale(' + (w / cw) + ')';
    });
  }

  function openGridModal() {
    const slides = Array.from(document.querySelectorAll('#deck > .slide'));
    const railCards = Array.from(document.querySelectorAll('#slide-rail .rail-card'));
    const curIdx = window.__currentSlideIndex || 0;
    const vmSlides = window.__deckViewModel?.model?.slides || [];

    gridContainer.innerHTML = '';

    slides.forEach((slide, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'dgm-card' + (idx === curIdx ? ' is-current' : '');
      card.dataset.slideIdx = String(idx);

      const thumb = document.createElement('div');
      thumb.className = 'dgm-thumb';
      const stage = document.createElement('div');
      stage.className = 'dgm-stage';
      // 優先取 #slide-rail 已完整渲染的縮圖 .slide（其內建畫布固定為 1920x1080）
      const railSlide = railCards[idx]?.querySelector('.slide');
      const useRail = !!(railSlide && (railSlide.textContent || '').trim().length > 10);
      const sourceSlide = useRail ? railSlide : slide;
      const clone = sourceSlide.cloneNode(true);
      clone.removeAttribute('id');
      clone.removeAttribute('hidden');
      clone.classList.add('active', 'cv-near');
      clone.setAttribute('data-deck-active', 'true');
      clone.style.display = 'block';
      clone.style.opacity = '1';
      clone.style.visibility = 'visible';
      clone.style.contentVisibility = 'visible';
      clone.style.transform = 'none';
      clone.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
      clone.querySelectorAll('[contenteditable]').forEach((el) => el.setAttribute('contenteditable', 'false'));
      stage.dataset.cw = useRail ? '1920' : String(parseFloat(getComputedStyle(slide).width) || 1440);
      stage.dataset.ch = useRail ? '1080' : String(parseFloat(getComputedStyle(slide).height) || 810);
      stage.appendChild(clone);
      thumb.appendChild(stage);

      const vmSlide = vmSlides[idx] || {};
      const vmLabel = (vmSlide.label || '').trim();
      const isGeneric = vmLabel.indexOf('第') === 0 && (vmLabel.indexOf('页') > 0 || vmLabel.indexOf('頁') > 0);
      const propTitle = (vmSlide.props?.title || vmSlide.props?.titleTop || vmSlide.props?.quote || '').trim();
      const rawTitle = (vmLabel && !isGeneric) ? vmLabel : (propTitle || ('第 ' + (idx + 1) + ' 頁'));
      const meta = document.createElement('div');
      meta.className = 'dgm-meta';
      meta.innerHTML =
        '<span class="dgm-num">' + String(idx + 1).padStart(2, '0') + '</span>' +
        '<span class="dgm-label"></span>';
      meta.querySelector('.dgm-label').textContent = rawTitle;

      card.appendChild(thumb);
      card.appendChild(meta);
      card.addEventListener('click', () => {
        window.go?.(idx, { animate: false, force: true });
        closeGridModal();
        setTimeout(updateNavPage, 40);
      });
      gridContainer.appendChild(card);
    });

    gridModal.classList.add('is-open');
    requestAnimationFrame(scaleGridThumbs);
  }

  gridCloseBtn.addEventListener('click', closeGridModal);
  gridModal.addEventListener('click', (e) => {
    if (e.target === gridModal) closeGridModal();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && gridModal.classList.contains('is-open')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeGridModal();
    } else if ((e.key === 'g' || e.key === 'G') && (isPublicViewer || document.body.dataset.mode === 'present')) {
      if (e.target && (e.target.isContentEditable || ['INPUT', 'TEXTAREA'].includes(e.target.tagName))) return;
      e.preventDefault();
      if (gridModal.classList.contains('is-open')) closeGridModal();
      else openGridModal();
    }
  }, true);

  const navPage = navBar.querySelector('.dnb-page');
  function updateNavPage() {
    const total = document.querySelectorAll('#deck > .slide').length || 12;
    const cur = (window.__currentSlideIndex || 0) + 1;
    navPage.textContent = cur + ' / ' + total;
  }

  navBar.addEventListener('click', (e) => {
    e.stopPropagation();
    const btn = e.target.closest('[data-nact]');
    if (!btn) return;
    const act = btn.dataset.nact;
    const idx = window.__currentSlideIndex || 0;
    const total = document.querySelectorAll('#deck > .slide').length;
    if (act === 'prev' && idx > 0) {
      window.go?.(idx - 1);
    } else if (act === 'next' && idx < total - 1) {
      window.go?.(idx + 1);
    } else if (act === 'grid') {
      if (gridModal.classList.contains('is-open')) closeGridModal();
      else openGridModal();
    } else if (act === 'fs') {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    }
    setTimeout(updateNavPage, 40);
  });

  window.addEventListener('resize', () => {
    if (activeEl) updateToolbar(activeEl);
    if (gridModal.classList.contains('is-open')) scaleGridThumbs();
  });

  function enablePublicViewerIfNeeded() {
    if (!isPublicViewer) return;
    document.body.classList.add('dashi-public-viewer');
    document.body.classList.remove('preview-panel-open');
    document.body.dataset.mode = 'present';
    document.querySelectorAll('#deck [contenteditable="true"]').forEach((el) => {
      el.setAttribute('contenteditable', 'false');
    });
    updateNavPage();
    window.__layoutDeck?.();
  }

  function finalizePublicFullBleed() {
    if (!isPublicViewer) return;
    document.body.classList.add('editor-panels-collapsed', 'dashi-rail-zero');
    document.body.classList.remove('preview-panel-open');
    window.__layoutDeck?.();
    window.dispatchEvent(new Event('resize'));
  }

  function scheduleApply() {
    enablePublicViewerIfNeeded();
    applyAllOverrides();
    updateNavPage();
    setTimeout(() => {
      enablePublicViewerIfNeeded();
      applyAllOverrides();
      updateNavPage();
    }, 150);
    setTimeout(() => {
      applyAllOverrides();
      updateNavPage();
      // 等 #slide-rail 預繪完成 12 張縮圖後，歸零側欄寬度並觸發滿版 100% 置中
      finalizePublicFullBleed();
    }, 450);
    setTimeout(finalizePublicFullBleed, 900);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleApply);
  } else {
    scheduleApply();
  }

  const deckEl = document.getElementById('deck');
  if (deckEl) {
    const mo = new MutationObserver(() => {
      applyAllOverrides();
      updateNavPage();
    });
    mo.observe(deckEl, { attributes: true, attributeFilter: ['class', 'data-deck-active'], subtree: true });
  }
})();
</script>
${END_MARKER}`;

const targetPath = process.argv[2];
if (!targetPath) {
  console.error('Usage: node scripts/inject-font-toolbar.mjs <path/to/index.html>');
  process.exit(2);
}

const resolved = path.resolve(targetPath);
let html = fs.readFileSync(resolved, 'utf8');

const blockRe = new RegExp(`${START_MARKER}[\\s\\S]*?${END_MARKER}\\n?`, 'g');
html = html.replace(blockRe, '');

if (!html.includes('</body>')) {
  console.error('Could not find </body> in', resolved);
  process.exit(1);
}

html = html.replace('</body>', `${SNIPPET}\n</body>`);
fs.writeFileSync(resolved, html, 'utf8');
console.log('Injected clean font toolbar + public viewer (no step hiding) into:', resolved);
