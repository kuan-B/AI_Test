/**
 * 春节档电影查询工具 — 核心逻辑
 *
 * 功能: 年份筛选 / 关键词搜索 / 分页表格 / 海报展示 / 详情弹窗 / CSV导出
 * 数据源: data.js (变量 springFestivalMovies)
 */

// ==================== 全局状态 ====================
let currentYear = 'all';
let searchKeyword = '';
let currentPage = 1;
const PAGE_SIZE = 10;

// ==================== 初始化 ====================
document.addEventListener('DOMContentLoaded', () => {
  initYearSelect();
  renderTable();
  bindEvents();
});

function initYearSelect() {
  const yearSelect = document.getElementById('yearSelect');
  const years = [...new Set(springFestivalMovies.map(m => m.year))].sort((a, b) => b - a);
  years.forEach(y => {
    const opt = document.createElement('option');
    opt.value = y;
    opt.textContent = y + ' 年';
    yearSelect.appendChild(opt);
  });
}

function bindEvents() {
  document.getElementById('yearSelect').addEventListener('change', onYearChange);
  document.getElementById('searchInput').addEventListener('input', onSearchInput);
  document.getElementById('exportBtn').addEventListener('click', exportCSV);
  document.getElementById('modalClose').addEventListener('click', closeDetail);
  document.getElementById('modalOverlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeDetail();
  });
  // 灯箱事件
  document.getElementById('lightboxClose').addEventListener('click', closeLightbox);
  document.getElementById('lightboxOverlay').addEventListener('click', e => {
    if (e.target === e.currentTarget || e.target.tagName === 'IMG') closeLightbox();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!document.getElementById('lightboxOverlay').classList.contains('hidden')) {
        closeLightbox();
      } else {
        closeDetail();
      }
    }
  });
}

// ==================== 筛选 / 搜索 ====================
function onYearChange(e) {
  currentYear = e.target.value === 'all' ? 'all' : Number(e.target.value);
  currentPage = 1;
  renderTable();
}

function onSearchInput(e) {
  searchKeyword = e.target.value.trim().toLowerCase();
  currentPage = 1;
  renderTable();
}

function getFilteredData() {
  let list = [...springFestivalMovies];
  if (currentYear !== 'all') list = list.filter(m => m.year === currentYear);
  if (searchKeyword) list = list.filter(m => m.movieName.toLowerCase().includes(searchKeyword));
  list.sort((a, b) => {
    if (a.year !== b.year) return b.year - a.year;
    const va = a.boxOffice === -1 ? -Infinity : a.boxOffice;
    const vb = b.boxOffice === -1 ? -Infinity : b.boxOffice;
    return vb - va;
  });
  return list;
}

// ==================== 海报辅助 ====================
/**
 * 生成海报 HTML：有有效 poster URL 则显示图片（加载失败回退到占位），否则直接显示占位海报
 * @param {object} movie - 电影数据对象
 * @param {'thumb'|'large'} size - thumb=缩略图(40x56) / large=大图(160x224)
 */
function posterHtml(movie, size) {
  const dims = size === 'thumb' ? 'w-10 h-14' : 'w-40 h-56';
  const rounded = size === 'thumb' ? 'rounded' : 'rounded-lg';
  const name = escapeHtml(movie.movieName);
  const colors = posterColors(movie.movieName);

  if (movie.poster && movie.poster.trim()) {
    // 有 URL：显示 img + onerror 回退
    // 使用 data-* 属性传参，避免片名中的引号破坏 onerror 属性
    return `<img src="${escapeHtml(movie.poster.trim())}"
      alt="${name}" loading="lazy"
      class="${dims} ${rounded} object-cover bg-gray-100 shrink-0"
      data-pf-name="${name}"
      data-pf-dims="${dims}"
      data-pf-rounded="${rounded}"
      data-pf-bg="${colors.bg}"
      data-pf-text="${colors.text}"
      onerror="posterFallbackFromData(this)">`;
  }
  // 无 URL：直接显示占位海报
  return posterFallbackHtml(name, dims, rounded, colors.bg, colors.text);
}

/** img onerror 回调：从 data-* 属性读取参数，避免特殊字符问题 */
function posterFallbackFromData(el) {
  const d = el.dataset;
  el.replaceWith(posterFallbackEl(d.pfName, d.pfDims, d.pfRounded, d.pfBg, d.pfText));
}

/** 生成占位海报 HTML（无图片时调用） */
function posterFallbackHtml(name, dims, rounded, bg, text) {
  const chars = name.length > 3 ? name.slice(0, 3) : name.slice(0, 4);
  return `<div class="${dims} ${rounded} flex items-center justify-center shrink-0
    text-white font-bold leading-tight text-center p-0.5"
    style="background:${bg};color:${text}">
    <span style="font-size:${dims === 'w-10 h-14' ? '9px' : '16px'}">${chars}</span></div>`;
}

/** img onerror 回调对应的 DOM 创建函数 */
function posterFallbackEl(name, dims, rounded, bg, text) {
  const div = document.createElement('div');
  div.className = dims + ' ' + rounded + ' flex items-center justify-center shrink-0 font-bold leading-tight text-center p-0.5';
  div.style.background = bg;
  div.style.color = text;
  const span = document.createElement('span');
  span.style.fontSize = dims === 'w-10 h-14' ? '9px' : '16px';
  span.textContent = name.length > 3 ? name.slice(0, 3) : name.slice(0, 4);
  div.appendChild(span);
  return div;
}

/**
 * 基于片名 hash 生成固定的渐变背景色和文字颜色，同名片每次颜色一致
 * 使用 HSL 色相偏移 + 固定饱和度/亮度，确保视觉舒适
 */
function posterColors(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
    hash |= 0; // 32-bit int
  }
  const h = Math.abs(hash) % 360;
  // 每部电影有独特的色调
  const bg = `linear-gradient(135deg, hsl(${h},60%,45%), hsl(${(h+30)%360},50%,30%))`;
  const text = '#ffffff';
  return { bg, text };
}

// ==================== 渲染表格 ====================
function renderTable() {
  const list = getFilteredData();
  const totalPages = Math.ceil(list.length / PAGE_SIZE) || 1;
  if (currentPage > totalPages) currentPage = totalPages;
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageData = list.slice(start, start + PAGE_SIZE);
  renderTableBody(pageData);
  renderPagination(list.length, totalPages);
  renderResultCount(list.length);
}

function renderTableBody(pageData) {
  const tbody = document.getElementById('tableBody');
  if (pageData.length === 0) {
    // colspan="7" 因为加了海报列
    tbody.innerHTML = `<tr>
      <td colspan="7" class="px-4 py-10 text-center text-gray-400">
        没有找到匹配的电影记录
      </td></tr>`;
    return;
  }

  tbody.innerHTML = pageData.map(m => {
    const boxText = m.boxOffice === -1
      ? '<span class="text-gray-400 text-sm">暂无</span>'
      : m.boxOffice === 0
        ? '<span class="text-red-500 text-sm">撤档/未上映</span>'
        : (m.boxOffice >= 30
            ? '<span class="text-red-500 font-bold">' + m.boxOffice.toFixed(2) + ' 亿</span>'
            : m.boxOffice.toFixed(2) + ' 亿');

    return `<tr class="movie-row hover:bg-gray-50 border-b border-gray-100 cursor-pointer transition-colors"
          onclick="showDetail('${escapeHtml(m.movieName)}')">
      <!-- 海报缩略图，手机端隐藏 -->
      <td class="px-2 py-2 hidden sm:table-cell">
        ${posterHtml(m, 'thumb')}
      </td>
      <td class="px-3 py-3 text-sm font-medium text-gray-800 whitespace-nowrap">
        ${escapeHtml(m.movieName)}
      </td>
      <td class="px-3 py-3 text-sm text-gray-500 whitespace-nowrap">
        ${m.year}-${m.releaseDate}
      </td>
      <td class="px-3 py-3 text-sm text-gray-600 max-w-[120px] truncate"
          title="${escapeHtml(m.directorActor)}">
        ${escapeHtml(m.directorActor)}
      </td>
      <td class="px-3 py-3 text-sm text-gray-500">
        <span class="inline-block bg-gray-100 rounded px-2 py-0.5 text-xs">${escapeHtml(m.genre)}</span>
      </td>
      <td class="px-3 py-3 text-sm text-gray-700 text-right whitespace-nowrap">${boxText}</td>
      <td class="px-3 py-3 text-sm text-gray-400 max-w-[100px] truncate hidden sm:table-cell"
          title="${escapeHtml(m.remark)}">
        ${escapeHtml(m.remark || '-')}
      </td>
    </tr>`;
  }).join('');
}

// ==================== 分页 ====================
function renderPagination(total, totalPages) {
  const container = document.getElementById('pagination');
  if (totalPages <= 1) { container.innerHTML = ''; return; }

  let html = '';
  html += `<button ${currentPage === 1 ? 'disabled' : ''}
    class="px-3 py-1 rounded border text-sm ${currentPage === 1
      ? 'text-gray-300 border-gray-200 cursor-not-allowed'
      : 'text-gray-600 border-gray-300 hover:bg-gray-100'}"
    onclick="goPage(${currentPage - 1})">◀</button>`;

  const maxShow = 5;
  let start = Math.max(1, currentPage - Math.floor(maxShow / 2));
  let end = Math.min(totalPages, start + maxShow - 1);
  if (end - start < maxShow - 1) start = Math.max(1, end - maxShow + 1);

  if (start > 1) {
    html += `<button class="px-3 py-1 rounded border text-sm text-gray-500 border-gray-300
                     hover:bg-gray-100" onclick="goPage(1)">1</button>`;
    if (start > 2) html += '<span class="px-1 text-gray-400">…</span>';
  }
  for (let i = start; i <= end; i++) {
    html += `<button class="px-3 py-1 rounded border text-sm font-medium ${i === currentPage
      ? 'bg-blue-600 text-white border-blue-600'
      : 'text-gray-600 border-gray-300 hover:bg-gray-100'}"
      onclick="goPage(${i})">${i}</button>`;
  }
  if (end < totalPages) {
    if (end < totalPages - 1) html += '<span class="px-1 text-gray-400">…</span>';
    html += `<button class="px-3 py-1 rounded border text-sm text-gray-500 border-gray-300
                     hover:bg-gray-100" onclick="goPage(${totalPages})">${totalPages}</button>`;
  }
  html += `<button ${currentPage === totalPages ? 'disabled' : ''}
    class="px-3 py-1 rounded border text-sm ${currentPage === totalPages
      ? 'text-gray-300 border-gray-200 cursor-not-allowed'
      : 'text-gray-600 border-gray-300 hover:bg-gray-100'}"
    onclick="goPage(${currentPage + 1})">▶</button>`;

  container.innerHTML = html;
}

function renderResultCount(total) {
  document.getElementById('resultCount').textContent = `共 ${total} 条记录`;
}

function goPage(page) {
  const totalPages = Math.ceil(getFilteredData().length / PAGE_SIZE) || 1;
  if (page < 1 || page > totalPages) return;
  currentPage = page;
  renderTable();
  document.getElementById('resultCount').scrollIntoView({ behavior: 'smooth' });
}

// ==================== 详情弹窗（含大图海报） ====================
function showDetail(movieName) {
  const movie = springFestivalMovies.find(m => m.movieName === movieName);
  if (!movie) return;

  document.getElementById('modalTitle').textContent = movie.movieName;

  const posterUrl = movie.poster && movie.poster.trim() ? escapeHtml(movie.poster.trim()) : '';
  const hasPoster = !!posterUrl;

  document.getElementById('modalContent').innerHTML = `
    <div class="flex flex-col sm:flex-row gap-5">
      <!-- 海报大图（可点击放大） -->
      <div class="flex justify-center sm:block shrink-0">
        <div class="${hasPoster ? 'cursor-zoom-in group relative' : ''}"
             ${hasPoster ? `onclick="openLightbox('${posterUrl}')" title="点击查看大图"` : ''}>
          ${posterHtml(movie, 'large')}
          ${hasPoster ? `
          <div class="absolute inset-0 bg-black/0 group-hover:bg-black/10 rounded-lg transition-colors flex items-center justify-center">
            <span class="text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 rounded-full px-3 py-1">点击放大</span>
          </div>` : ''}
        </div>
      </div>
      <!-- 文字信息 -->
      <div class="space-y-3 text-sm flex-1">
        <div class="flex">
          <span class="text-gray-400 w-20 shrink-0">上映日期</span>
          <span class="text-gray-700">${movie.year}年${movie.releaseDate}</span>
        </div>
        <div class="flex">
          <span class="text-gray-400 w-20 shrink-0">导演/主演</span>
          <span class="text-gray-700">${escapeHtml(movie.directorActor)}</span>
        </div>
        <div class="flex">
          <span class="text-gray-400 w-20 shrink-0">类型</span>
          <span class="text-gray-700">${escapeHtml(movie.genre)}</span>
        </div>
        <div class="flex">
          <span class="text-gray-400 w-20 shrink-0">票房</span>
          <span class="text-gray-700 font-bold">${movie.boxOffice === -1
            ? '暂无数据'
            : movie.boxOffice === 0
              ? '撤档 / 未上映'
              : movie.boxOffice.toFixed(2) + ' 亿元'}</span>
        </div>
        <div class="flex">
          <span class="text-gray-400 w-20 shrink-0">备注</span>
          <span class="text-gray-700">${escapeHtml(movie.remark || '无')}</span>
        </div>
        ${movie.plot ? `
        <div class="border-t border-gray-100 pt-3 mt-3">
          <span class="text-gray-400 text-xs mb-1 block">剧情简介</span>
          <p class="text-gray-700 text-sm leading-relaxed">${escapeHtml(movie.plot)}</p>
        </div>` : ''}
      </div>
    </div>`;

  document.getElementById('modalOverlay').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeDetail() {
  document.getElementById('modalOverlay').classList.add('hidden');
  document.body.style.overflow = '';
}

// ==================== 海报灯箱 ====================
function openLightbox(posterUrl) {
  const img = document.getElementById('lightboxImg');
  // 使用原图链接（去掉 ratio_poster 裁切参数，获得完整大图）
  const rawUrl = posterUrl.replace('/l_ratio_poster/', '/l/');
  img.src = rawUrl;
  img.alt = '海报大图';
  document.getElementById('lightboxOverlay').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeLightbox() {
  document.getElementById('lightboxOverlay').classList.add('hidden');
  // 如果详情弹窗已关闭才恢复滚动
  if (document.getElementById('modalOverlay').classList.contains('hidden')) {
    document.body.style.overflow = '';
  }
}

// ==================== CSV 导出 ====================
function exportCSV() {
  const list = getFilteredData();
  if (list.length === 0) { alert('当前没有可导出的数据'); return; }

  const headers = ['年份', '片名', '上映日期', '导演/主演', '类型', '票房(亿元)', '备注'];
  const bom = '﻿';
  const sorted = [...list].sort((a, b) => a.year - b.year || b.boxOffice - a.boxOffice);
  const rows = sorted.map(m => [
    m.year, m.movieName, m.year + '-' + m.releaseDate,
    m.directorActor, m.genre,
    m.boxOffice === -1 ? '暂无' : m.boxOffice, m.remark
  ].map(field => {
    const str = String(field);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }).join(','));

  const csv = bom + headers.join(',') + '\n' + rows.join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '春节档电影数据_' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  URL.revokeObjectURL(url);
}

// ==================== 工具函数 ====================
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
