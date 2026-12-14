(() => {
  if (document.getElementById('sravx-ai-widget')) return;
  const host = document.createElement('div');
  host.id = 'sravx-ai-widget';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      :host{position:fixed;right:24px;bottom:calc(24px + env(safe-area-inset-bottom,0px));z-index:10000;font-family:system-ui,-apple-system,"PingFang SC",sans-serif;color:#17231d;line-height:1.5}
      *{box-sizing:border-box}button{font:inherit;cursor:pointer}button:focus-visible,a:focus-visible{outline:3px solid #538572;outline-offset:4px}
      .launch{display:grid;place-items:center;width:62px;height:62px;padding:11px;border-radius:50%;border:1px solid #e1e7e2;background:white;box-shadow:0 5px 24px #142c2330;transition:box-shadow .18s;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}
      .launch.dragging{cursor:grabbing}.launch:hover{box-shadow:0 8px 28px #142c2340}.launch img{width:100%;height:100%;object-fit:contain;border-radius:50%;pointer-events:none}
      .label{display:block;position:absolute;right:74px;bottom:17px;white-space:nowrap;padding:5px 10px;border-radius:7px;background:white;box-shadow:0 2px 10px #142c2315;font-size:13px;pointer-events:none}
      .panel{position:absolute;right:0;bottom:78px;width:400px;height:min(640px,calc(100dvh - 132px));background:#f5f6f4;border:1px solid #dce5df;border-radius:18px;box-shadow:0 12px 52px #142c2333;overflow:hidden;display:flex;flex-direction:column}
      .panel{z-index:2}.panel[hidden],.label[hidden]{display:none}.head{display:flex;align-items:center;gap:9px;padding:13px 16px;background:white;border-bottom:1px solid #e5eae6}.head img{width:26px;height:26px}.title{flex:1;font-size:15px;font-weight:600}.close{width:34px;height:34px;border:0;background:#f2f5f2;border-radius:50%;font-size:24px;color:#42564a;line-height:1}
      iframe{display:block;width:100%;flex:1;min-height:0;border:0;background:#f5f6f4}.foot{margin:0;padding:7px 14px;background:white;font-size:11px;color:#68786d}.foot a{color:inherit}
      @media(max-width:600px){:host{right:16px;bottom:calc(80px + env(safe-area-inset-bottom,0px))}.launch{width:54px;height:54px;padding:10px}.label{right:64px;bottom:13px;font-size:12px}.panel{position:fixed;left:10px;right:10px;top:max(12px,env(safe-area-inset-top,0px));bottom:calc(146px + env(safe-area-inset-bottom,0px));width:auto;height:auto;border-radius:16px}}
      @media(prefers-reduced-motion:reduce){.launch{transition:none}}
    </style>
    <section class="panel" id="chat-panel" role="dialog" aria-label="SRAVX AI选购助手" hidden>
      <header class="head"><img src="/sravx-icon-v2-180.png" alt=""><span class="title">SRAVX · AI选购助手</span><button class="close" type="button" aria-label="关闭聊天">×</button></header>
      <iframe title="SRAVX AI聊天" referrerpolicy="same-origin"></iframe>
      <p class="foot">AI回复供参考 · <a href="/assistant/" target="_blank" rel="noopener">独立窗口打开</a></p>
    </section>
    <span class="label">AI选购助手</span>
    <button class="launch" type="button" aria-label="打开AI选购助手" aria-expanded="false" aria-controls="chat-panel"><img src="/sravx-icon-v2-180.png" alt="SRAVX"></button>
  `;
  document.body.append(host);
  const launch = shadow.querySelector('.launch');
  const panel = shadow.querySelector('.panel');
  const close = shadow.querySelector('.close');
  const frame = shadow.querySelector('iframe');
  const label = shadow.querySelector('.label');
  let drag = null, suppressClick = false, moved = false;
  const clamp = (value, min, max) => Math.max(min, Math.min(value, Math.max(min, max)));
  function positionPanel() {
    if (panel.hidden || window.innerWidth <= 600) {
      panel.style.cssText = '';
      return;
    }
    const ball = launch.getBoundingClientRect();
    const width = Math.min(400, innerWidth - 20), height = Math.min(640, innerHeight - 24);
    const above = ball.top - height - 12;
    const top = above >= 12 ? above : clamp(ball.bottom + 12, 12, innerHeight - height - 12);
    Object.assign(panel.style, {position:'fixed',width:width+'px',height:height+'px',
      left:clamp(ball.right-width,10,innerWidth-width-10)+'px',top:top+'px',right:'auto',bottom:'auto'});
  }
  function moveBall(left, top) {
    const rect = launch.getBoundingClientRect();
    const x = clamp(left, 8, innerWidth - rect.width - 8);
    const y = clamp(top, 8, innerHeight - rect.height - 8);
    Object.assign(host.style, {left:x+'px',top:y+'px',right:'auto',bottom:'auto'});
    label.style.left = x < 160 ? rect.width + 12 + 'px' : '';
    label.style.right = x < 160 ? 'auto' : '';
    positionPanel();
  }
  launch.title = '拖动调整位置，点击打开或收起聊天';
  launch.addEventListener('pointerdown', event => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const rect = launch.getBoundingClientRect();
    suppressClick = false;
    drag = {id:event.pointerId,x:event.clientX,y:event.clientY,left:rect.left,top:rect.top};
    launch.setPointerCapture(event.pointerId);
  });
  launch.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX-drag.x, dy = event.clientY-drag.y;
    if (!suppressClick && Math.hypot(dx,dy) < 6) return;
    suppressClick = true; moved = true;
    launch.classList.add('dragging');
    moveBall(drag.left+dx,drag.top+dy);
  });
  function finishDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    drag = null; launch.classList.remove('dragging');
    if (launch.hasPointerCapture(event.pointerId)) launch.releasePointerCapture(event.pointerId);
  }
  launch.addEventListener('pointerup', finishDrag);
  launch.addEventListener('pointercancel', finishDrag);
  launch.addEventListener('lostpointercapture', finishDrag);
  window.addEventListener('resize', () => {
    if (moved) { const rect=launch.getBoundingClientRect();moveBall(rect.left,rect.top); }
    else positionPanel();
  });
  function setOpen(open) {
    panel.hidden = !open;
    positionPanel();
    launch.setAttribute('aria-expanded', String(open));
    launch.setAttribute('aria-label', open ? '收起AI选购助手' : '打开AI选购助手');
    shadow.querySelector('.label').hidden = open;
    if (open) {
      if (!frame.hasAttribute('src')) frame.src = '/assistant/?embed=1';
      close.focus();
    } else launch.focus();
  }
  launch.addEventListener('click', event => {
    if (suppressClick && event.detail !== 0) { event.preventDefault(); return; }
    setOpen(panel.hidden);
  });
  close.addEventListener('click', () => setOpen(false));
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !panel.hidden) setOpen(false); });
  frame.addEventListener('load', () => {
    try { frame.contentDocument.addEventListener('keydown', event => { if(event.key === 'Escape') setOpen(false); }); } catch (_) { /* Independent window link remains available. */ }
  });
})();
