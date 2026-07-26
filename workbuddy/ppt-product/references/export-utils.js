/* ============================================================
   PPT Product — Export Utilities  (v2.1, 本地化/健壮版)
   ============================================================

   提供两种导出：
   - 导出 PDF ：打开 build-time 生成的 print.html（包含全部幻灯片），
     用户在打印对话框中「另存为 PDF」。无需任何外部依赖，file:// 也可。
   - 导出 PPTX：用本地 vendor 的 html2canvas + pptxgenjs 逐页截图，
     生成 .pptx。依赖本地 vendor/ 目录（由 ppt-product 复制进产物目录），
     不再依赖 CDN，断网也能用。

   依赖本地文件（相对 index.html）：
     vendor/html2canvas.min.js
     vendor/pptxgen.bundle.js
   若本地不存在，回退到 CDN；两者都失败则给出明确报错。

   注意：
   - PPTX 截图需要读取各 slide 的 DOM。在 file:// 下浏览器会因同源策略
     拒绝访问 iframe 内容，因此 PPTX 必须在 http(s) 环境打开
     （WorkBuddy / pi agent 的预览即 http）。PDF 无此限制。
   ============================================================ */

(function () {
  'use strict';

  // ==================== 工具栏 UI ====================

  var TOOLBAR_HTML = ''
    + '<div id="export-toolbar" style="'
    + 'position:fixed;top:16px;right:16px;z-index:10000;'
    + 'display:flex;gap:8px;opacity:0.85;transition:opacity 0.2s;"'
    + ' onmouseenter="this.style.opacity=1" onmouseleave="this.style.opacity=0.85">'
    + '  <button id="btn-export-pdf" style="padding:8px 16px;border:1px solid #d0d5dd;border-radius:6px;background:#fff;color:#1a1a2e;font-size:13px;font-weight:500;cursor:pointer;display:flex;align-items:center;gap:6px;box-shadow:0 1px 3px rgba(0,0,0,0.08);font-family:-apple-system,sans-serif;">'
    + '    <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M13 10v2a1 1 0 01-1 1H4a1 1 0 01-1-1v-2M11 6L8 3 5 6M8 3v7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    + '    导出 PDF'
    + '  </button>'
    + '  <button id="btn-export-pptx" style="padding:8px 16px;border:1px solid #d0d5dd;border-radius:6px;background:#fff;color:#1a1a2e;font-size:13px;font-weight:500;cursor:pointer;display:flex;align-items:center;gap:6px;box-shadow:0 1px 3px rgba(0,0,0,0.08);font-family:-apple-system,sans-serif;">'
    + '    <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="12" height="12" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M5 6h6M5 9h4M5 12h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
    + '    导出 PPTX'
    + '  </button>'
    + '  <span id="export-status" style="display:none;align-items:center;gap:6px;padding:8px 12px;border-radius:6px;font-size:13px;font-weight:500;font-family:-apple-system,sans-serif;"></span>'
    + '</div>';

  function injectToolbar() {
    var div = document.createElement('div');
    div.innerHTML = TOOLBAR_HTML;
    document.body.appendChild(div.firstChild);
    document.getElementById('btn-export-pdf').addEventListener('click', exportPDF);
    document.getElementById('btn-export-pptx').addEventListener('click', exportPPTX);
  }

  function showStatus(text, type) {
    var el = document.getElementById('export-status');
    el.style.display = 'flex';
    el.textContent = text;
    var colors = {
      info: '#e8f0fe,#1a73e8',
      progress: '#fff3e0,#e65100',
      success: '#e8f5e9,#2e7d32',
      error: '#fce4ec,#c62828'
    };
    var pair = (colors[type] || colors.info).split(',');
    el.style.background = pair[0];
    el.style.color = pair[1];
  }

  function hideStatus() {
    var el = document.getElementById('export-status');
    if (el) setTimeout(function () { el.style.display = 'none'; }, 3000);
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  // ==================== PDF 导出 ====================
  // 优先使用 build-time 生成的 print.html（含全部幻灯片），无需任何库。
  // 若该文件缺失（生成时未产出），则在 http 环境下运行时拼装打印视图作为兜底。
  function exportPDF() {
    showStatus('正在打开打印视图…', 'progress');
    // file:// 下 fetch 不可用，且 print.html 自包含，直接打开即可
    if (window.location.protocol === 'file:') {
      openPrintView('print.html');
      return;
    }
    // 先探测 print.html 是否存在（http 环境）
    fetch('print.html', { method: 'HEAD' })
      .then(function (r) {
        if (r.ok) { openPrintView('print.html'); }
        else { buildRuntimePrintView(); }
      })
      .catch(function () { buildRuntimePrintView(); });
  }

  function openPrintView(url) {
    var w = null;
    try { w = window.open(url, '_blank'); } catch (e) { w = null; }
    if (w) {
      showStatus('已打开打印视图 → 在弹出窗口「另存为 PDF」', 'success');
      hideStatus();
    } else {
      showStatus('弹窗被拦截，正在跳转打印视图', 'info');
      window.location.href = url;
    }
  }

  // 兜底：运行时抓取各 slide，拼成一个打印容器再打印（需 http 环境）
  function buildRuntimePrintView() {
    if (window.location.protocol === 'file:') {
      showStatus('⚠ 未找到 print.html，请用 http 打开或重新生成', 'error');
      hideStatus();
      return;
    }
    var total = window.TOTAL_SLIDES || 0;
    if (!total) { showStatus('⚠ 无法获取幻灯片总数', 'error'); hideStatus(); return; }
    showStatus('正在拼装打印视图…', 'progress');
    var container = document.createElement('div');
    container.id = 'print-root';
    var pending = total;
    for (var i = 1; i <= total; i++) {
      (function (n) {
        fetch('slides/slide-' + pad(n) + '.html')
          .then(function (r) { return r.text(); })
          .then(function (html) {
            var page = document.createElement('div');
            page.className = 'print-page';
            var m = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
            page.innerHTML = m ? m[1] : html;
            container.appendChild(page);
          })
          .catch(function () {
            var page = document.createElement('div');
            page.className = 'print-page';
            page.textContent = 'Slide ' + n;
            container.appendChild(page);
          })
          .then(function () {
            pending--;
            if (pending === 0) finishRuntimePrint(container);
          });
      })(i);
    }
  }

  function finishRuntimePrint(container) {
    var style = document.createElement('style');
    style.textContent = ''
      + '@page{size:1440px 810px;margin:0}'
      + '.print-page{width:1440px;height:810px;overflow:hidden;position:relative;page-break-after:always}'
      + '.print-page:last-child{page-break-after:auto}';
    var head = document.head;
    if (head) head.appendChild(style);
    container.style.cssText = 'position:fixed;left:0;top:0;right:0;background:#fff;z-index:99999;';
    document.body.appendChild(container);
    // 隐藏原放映器，仅打印容器
    var hide = document.createElement('style');
    hide.textContent = '@media print{#slide-frame,#slide-info,#btn-fullscreen,#export-toolbar,.print-hint{display:none!important}}';
    if (head) head.appendChild(hide);
    setTimeout(function () { window.print(); showStatus('已生成打印视图，请「另存为 PDF」', 'success'); hideStatus(); }, 300);
  }

  // ==================== PPTX 导出 ====================
  function exportPPTX() {
    if (window.location.protocol === 'file:') {
      showStatus('⚠ PPTX 需 http 环境：请用本地服务器打开 index.html', 'error');
      hideStatus();
      return;
    }
    showStatus('正在加载导出库…', 'progress');
    ensureLibs(function () { doExportPPTX(); }, function (msg) {
      showStatus('⚠ ' + msg, 'error');
      hideStatus();
    });
  }

  // 优先加载本地 vendor，失败回退 CDN，再失败报错
  function ensureLibs(done, fail) {
    var libs = [
      { global: 'html2canvas', local: 'vendor/html2canvas.min.js', cdn: 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js' },
      { global: 'PptxGenJS', local: 'vendor/pptxgen.bundle.js', cdn: 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js' }
    ];
    var i = 0;
    function next() {
      if (i >= libs.length) { done(); return; }
      var lib = libs[i++];
      if (typeof window[lib.global] !== 'undefined') { next(); return; }
      loadFirstAvailable(lib, function (ok) {
        if (ok) { next(); }
        else { fail('导出库「' + lib.global + '」加载失败（请确认产物目录含 vendor/ 或联网）'); }
      });
    }
    next();
  }

  function loadFirstAvailable(lib, cb) {
    loadScript(lib.local, function (okLocal) {
      if (okLocal) { cb(true); return; }
      loadScript(lib.cdn, function (okCdn) { cb(okCdn); });
    });
  }

  function loadScript(src, callback) {
    // 已存在则直接回调成功
    var existing = document.querySelector('script[src="' + src + '"]');
    if (existing) { callback(true); return; }
    var s = document.createElement('script');
    s.src = src;
    s.onload = function () { callback(true); };
    s.onerror = function () { callback(false); };
    document.head.appendChild(s);
  }

  function doExportPPTX() {
    if (typeof html2canvas === 'undefined' || typeof PptxGenJS === 'undefined') {
      showStatus('⚠ 导出库未就绪，请刷新后重试', 'error');
      hideStatus();
      return;
    }

    var totalSlides = window.TOTAL_SLIDES || 0;
    var projectId = window.PROJECT_ID || 'ppt';
    if (!totalSlides) { showStatus('⚠ 无法获取幻灯片总数', 'error'); hideStatus(); return; }

    var renderArea = document.createElement('div');
    renderArea.style.cssText = 'position:absolute;left:-99999px;top:0;width:1440px;height:810px;';
    document.body.appendChild(renderArea);

    var pptx = new PptxGenJS();
    pptx.defineLayout({ name: 'CUSTOM_16x9', width: 13.333, height: 7.5 });
    pptx.layout = 'CUSTOM_16x9';

    var urls = [];
    for (var i = 1; i <= totalSlides; i++) urls.push('slides/slide-' + pad(i) + '.html');

    var idx = 0;
    function process() {
      if (idx >= urls.length) {
        renderArea.remove();
        finish();
        return;
      }
      var url = urls[idx];
      showStatus('正在处理第 ' + (idx + 1) + '/' + totalSlides + ' 页…', 'progress');
      var frame = document.createElement('iframe');
      frame.src = url;
      frame.style.cssText = 'width:1440px;height:810px;border:none;';
      renderArea.appendChild(frame);
      frame.onload = function () {
        setTimeout(function () {
          var doc = frame.contentDocument || (frame.contentWindow && frame.contentWindow.document);
          if (!doc || !doc.body) {
            renderArea.removeChild(frame);
            addBlank(idx + 1);
            idx++;
            process();
            return;
          }
          html2canvas(doc.body, {
            width: 1440, height: 810, scale: 2,
            useCORS: true, backgroundColor: '#ffffff', logging: false
          }).then(function (canvas) {
            var slide = pptx.addSlide();
            slide.addImage({
              data: canvas.toDataURL('image/png'),
              x: 0, y: 0, w: '100%', h: '100%',
              sizing: { type: 'contain', w: '100%', h: '100%' }
            });
            renderArea.removeChild(frame);
            idx++;
            process();
          }).catch(function (err) {
            console.error('html2canvas failed for slide ' + (idx + 1), err);
            renderArea.removeChild(frame);
            addBlank(idx + 1);
            idx++;
            process();
          });
        }, 900);
      };
      frame.onerror = function () {
        renderArea.removeChild(frame);
        addBlank(idx + 1);
        idx++;
        process();
      };
    }

    function addBlank(n) {
      var slide = pptx.addSlide();
      slide.addText('Slide ' + n, { x: 1, y: 3, w: '80%', h: 1, fontSize: 24, align: 'center' });
    }

    function finish() {
      pptx.writeFile({ fileName: projectId + '.pptx' })
        .then(function () { showStatus('PPTX 已导出 ✓', 'success'); hideStatus(); })
        .catch(function (err) { console.error(err); showStatus('⚠ 导出失败，请重试', 'error'); hideStatus(); });
    }

    process();
  }

  // ==================== 初始化 ====================
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectToolbar);
  } else {
    injectToolbar();
  }
})();
