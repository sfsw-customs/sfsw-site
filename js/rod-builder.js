/* SFSW Rod Builder
   Turns a custom rod page into a step-by-step build with a live 3D rod on top:
     1 Blank → 2 Grips & Reel Seat → 3 Guides → 4 Wrap (+ split wrap on split grips) → 5 Guide Wraps
   The accessories are picked along the way (heat shrink + trim rings with the grips, hook keeper with the
   guides, decals with the wrap).

   It only rearranges the page that is already there: every option, price, the cart and checkout still come
   from the page's own script. The 3D rod is /rod-builder/rod.html, told what was picked after each change.

   To use on another custom rod page: add  <script src="../js/rod-builder.js"></script>  right after the
   page's own <script> block. Optional settings go before it:
     <script>window.SFSW_BUILDER = { type:'spinning', handle:{ seatAt:10, gButt:2.5, gRear:2.5, gFore:2.5 } }</script>
   type: 'spinning' | 'baitcaster' | 'conventional'.  handle: grip lengths / seat position in inches. */
(function () {
  'use strict';
  var CFG = Object.assign({ type: 'spinning', engine: '../rod-builder/rod.html', handle: null }, window.SFSW_BUILDER || {});
  var layout = document.querySelector('.configurator-layout'), col = document.querySelector('.cfg-steps');
  if (!layout || !col || typeof S === 'undefined' || typeof updateAll !== 'function') return;

  var $ = function (id) { return document.getElementById(id); };
  var el = function (tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  var fn = function (name) { try { return typeof window[name] === 'function' ? window[name] : (0, eval)('typeof ' + name + ' === "function" ? ' + name + ' : null'); } catch (e) { return null; } };
  // the design each wrap shows on the 3D rod from the first moment (the designer then takes over with the same design)
  var LOOK = { 'Trim Band': {"unit":"in","len":"9.00","dB":"15.0","dM":"14.5","dT":"14.0","pattern":"trim","dragon":{"line":"#1e1617","metal":"#e0e0e2","over":{"on":false,"pattern":"chevron","axes":2}},"axes":2,"angle":45,"mode":"exact","nOverride":null,"tsize":0.21,"blankC":"#101010","arms":"show","fillC":"#1e1617","fill":false,"stripes":[{"c":"#1e1617","t":1}],"c1":1,"center":{"on":false,"c":"#1e1617","t":1},"chevTo":null,"trims":{"on":true,"mm":50.8,"c":"#1e1617","bands":[{"c":"#e1cb3c","t":4},{"c":"#1e1617","t":2},{"c":"#e7e5e3","t":1,"saw":"mid","c2":"#1e1617"},{"c":"#e7e5e3","t":2},{"c":"","t":3,"fade":true},{"c":"#1e1617","t":6},{"c":"#e1cb3c","t":4},{"c":"#e1cb3c","t":1,"saw":"mid","c2":"#1e1617"}],"ends":[{"c":"#e1cb3c","t":6}]},"inner":{"on":false,"pattern":"diamond","chevTo":null,"place":"center","auto":true,"stripes":[{"c":"#e3b729","t":3},{"c":"#1e1617","t":3},{"c":"#2398bf","t":3},{"c":"#e7e5e3","t":3}]},"thread":"sfsw"}, 'Diamond — 2 Axis': {"unit":"in","len":"9.00","dB":"15.0","dM":"14.5","dT":"14.0","pattern":"diamond","dragon":{"line":"#1e1617","metal":"#e0e0e2","over":{"on":false,"pattern":"chevron","axes":2}},"axes":2,"angle":45,"mode":"exact","nOverride":null,"tsize":0.21,"blankC":"#101010","arms":"show","fillC":"#1e1617","fill":false,"stripes":[{"c":"#e0e0e2","t":1},{"c":"#1e1617","t":4},{"c":"#e0e0e2","t":4},{"c":"#4f5254","t":4},{"c":"#142e70","t":6},{"c":"#686a6c","t":2},{"c":"#142e70","t":3},{"c":"#4f5254","t":3},{"c":"#142e70","t":4},{"c":"#e0e0e2","t":2},{"c":"#1e1617","t":1}],"c1":1,"center":{"on":false,"c":"#1e1617","t":1},"chevTo":null,"trims":{"on":true,"mm":20,"c":"#142e70","bands":[],"ends":[]},"inner":{"on":false,"pattern":"diamond","chevTo":null,"place":"center","auto":true,"stripes":[{"c":"#e3b729","t":3},{"c":"#1e1617","t":3},{"c":"#2398bf","t":3},{"c":"#e7e5e3","t":3}]},"thread":"sfsw"} };
  var wrapNamed = function (id) { var W = val('ROD_WRAPS') || []; for (var i = 0; i < W.length; i++) if (W[i].id === id) return W[i]; return null; };
  var val = function (name) { try { return (0, eval)('typeof ' + name + ' !== "undefined" ? ' + name + ' : undefined'); } catch (e) { return undefined; } };
  var call = function (name) { var f = fn(name); if (!f) return undefined; try { return f.apply(null, [].slice.call(arguments, 1)); } catch (e) { return undefined; } };
  var secOf = function (bodyId) { var b = $(bodyId); return b ? b.closest('.cfg-section') : null; };

  // ───────────────────────── styles ─────────────────────────
  var css = [
    '.rb-page,.rb-page body{overflow-x:clip!important;overflow-y:visible!important}',   // overflow-x:hidden on the page stops the 3D rod staying at the top
    '.rb-on .build-strip{display:none!important}',
    '.rb-on .grip-photo-wrap,.rb-on .seat-photo-wrap,.rb-on .guide-photo-wrap{display:none!important}',
    '.acc-thumb.rb-seat-thumb{width:132px;height:56px;flex:0 0 132px}.rb-seat-thumb img{width:100%;height:100%;object-fit:contain;background:#0d1218}',
    '@media (max-width:560px){.acc-thumb.rb-seat-thumb{width:96px;flex-basis:96px;height:46px}}',   // the 3D rod shows these parts
    '.rb-on.configurator-layout{grid-template-columns:minmax(0,1fr)!important;grid-template-areas:"steps"!important}',   // the 3D rod and the picks take the full width
    '.rb-build .config-sidebar{position:static;width:auto;max-width:640px;margin:0 auto;grid-area:auto}',
    '.rb-stage{height:clamp(240px,42vh,440px)}',
    '.rb-tab .rb-tot{color:var(--c-gold-light);font-weight:600;margin-left:2px}',
    '.rb-step-last .rb-nav{max-width:640px;margin-left:auto;margin-right:auto}',
    '.rb-top{position:sticky;top:var(--rb-top,64px);z-index:40;background:var(--c-dark);padding-bottom:10px;margin-bottom:4px}',
    '.rb-stage{position:relative;height:clamp(230px,36vh,340px);border:1px solid var(--c-border);border-radius:var(--radius-md);overflow:hidden;background:radial-gradient(120% 90% at 50% 35%,#2a3a4c,#0a0e12)}',
    '.rb-stage iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:block}',
    '.rb-stage.rb-min{height:0;border:0}',
    '.rb-hide{position:absolute;top:8px;left:8px;z-index:2;font:600 11px var(--font-cond);letter-spacing:.12em;text-transform:uppercase;color:var(--c-muted);background:rgba(17,24,32,.85);border:1px solid var(--c-border2);border-radius:999px;padding:5px 11px;cursor:pointer}',
    '.rb-show{display:none;width:100%;font:600 12px var(--font-cond);letter-spacing:.14em;text-transform:uppercase;color:var(--c-gold);background:var(--c-dark2);border:1px solid var(--c-border);border-radius:var(--radius-md);padding:9px;cursor:pointer}',
    '.rb-stage.rb-min + .rb-show{display:block}',
    '.rb-approx{font-size:12px;line-height:1.4;color:var(--c-muted);padding:7px 2px 0}',
    '.rb-approx b{color:var(--c-gold-light);font-weight:600}',
    '.rb-tabs{display:flex;gap:6px;margin-top:10px}',
    '.rb-tab{flex:1 1 auto;min-width:0;display:flex;align-items:center;justify-content:center;gap:7px;padding:9px 6px;background:var(--c-dark2);border:1px solid var(--c-border);border-radius:var(--radius-md);color:var(--c-muted);font:600 12px var(--font-cond);letter-spacing:.05em;text-transform:uppercase;cursor:pointer;transition:border-color .2s,color .2s}',
    '.rb-tab .rb-n{flex:0 0 auto;width:20px;height:20px;border-radius:50%;display:grid;place-items:center;font-size:11px;border:1px solid var(--c-border2);color:var(--c-muted)}',
    '.rb-tab .rb-t{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.rb-tab.done .rb-n{background:rgba(201,148,26,.18);border-color:var(--c-gold);color:var(--c-gold-light)}',
    '.rb-tab.on{border-color:var(--c-gold);color:var(--c-text)}',
    '.rb-tab.on .rb-n{background:var(--c-gold);border-color:var(--c-gold);color:#0a0e12}',
    '@media (max-width:700px){.rb-tabs{overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;scroll-snap-type:x proximity;padding-bottom:2px}.rb-tabs::-webkit-scrollbar{display:none}.rb-tab{flex:0 0 auto;padding:9px 12px;scroll-snap-align:center}.rb-tab .rb-t{overflow:visible}.rb-stage{height:clamp(190px,30vh,260px)}}',   // phones: step names shown, the row scrolls sideways
    '.rb-step{display:none}.rb-step.on{display:block}',
    '.rb-step-title{font-family:var(--font-display);font-size:24px;margin:8px 0 2px}',
    '.rb-step-title em{color:var(--c-gold);font-style:italic}',
    '.rb-step-sub{font-size:13px;color:var(--c-muted);margin-bottom:12px}',
    '.rb-on .cfg-section-head.rb-static{cursor:default}',
    '.rb-on .cfg-section-head.rb-static:hover{background:none}',
    '.rb-on .cfg-section-head.rb-static .cfg-section-chevron{display:none}',
    '.rb-optional{color:var(--c-muted)!important;font-size:12px!important}',
    '.rb-nav{display:flex;gap:10px;margin:14px 0 6px}',
    '.rb-reset{display:flex;justify-content:flex-end;margin:0 0 8px}.rb-reset button{background:none;border:0;color:var(--c-muted);font-size:13px;letter-spacing:.04em;cursor:pointer;padding:6px 10px;text-decoration:underline;text-underline-offset:3px}.rb-reset button:hover{color:var(--c-gold)}.rb-reset button.on{color:var(--c-gold);font-weight:600}',
    '.rb-nav .btn{justify-content:center;font-size:14px;padding:13px 16px}',
    '.rb-nav .rb-back{flex:0 0 auto}.rb-nav .rb-next{flex:1 1 auto}',
    '.rb-no3d{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:24px;font-size:14px;line-height:1.5;color:var(--c-muted)}.rb-no3d b{color:var(--c-text);font-weight:600}',
    '.rb-flash{animation:rbflash 1.2s ease}',
    '.rb-on #rod-wrap-options{display:flex;flex-direction:column;gap:6px}',
    '.rb-on #rod-wrap-options .option-item-body{display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;gap:6px 14px}.rb-on #rod-wrap-options .option-item-name{min-width:200px}.rb-on #rod-wrap-options .rb-exs{margin-top:0}.rb-on #rod-wrap-options .rb-exs:has(.rb-fax){flex-basis:100%}',
    '.rb-on #rod-wrap-options .design-tile{display:none!important}',
    '.rb-on #rod-wrap-options .option-item{margin:0}',
    '.rb-on #rod-wrap-options > div:not(.option-item){grid-column:1/-1;margin:0!important}',
    '.rb-presets-lbl{font:600 11px var(--font-cond);letter-spacing:.18em;text-transform:uppercase;color:var(--c-gold);margin:14px 0 8px}',
    '.rb-dz{margin-top:16px;border-top:1px solid var(--c-border);padding-top:14px}',
    '.rb-dz-head{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}',
    '.rb-dz-head b{font-family:var(--font-display);font-size:20px;font-weight:400}.rb-dz-head b em{color:var(--c-gold)}',
    '.rb-dz-now{font-size:20px;color:var(--c-gold-light)}.rb-dz-head{justify-content:center!important;text-align:center}.rb-dz-head:has(.rb-dz-now:empty){display:none}.rb-dz:not(.rb-dz-cost) .rb-cost,.rb-dz:not(.rb-dz-cost) .rb-tbs-h:has(+ .rb-cost){display:none!important}.rb-dz.rb-dz-cost .rb-tbs-h:has(+ .rb-cost){color:var(--c-gold-light)}',   /* the designer: just its total, centered on top (no list of extras under it) */
    '.rb-dz-note{font-size:12.5px;color:var(--c-muted);margin:4px 0 10px;line-height:1.45}',
    '.rb-dz iframe{display:block;width:100%;min-height:0;border:0;background:transparent}',
    '.rb-on #wrap-preview{display:none!important}',
    '.rb-wphoto.rb-wph-full{height:150px;background-size:contain;background-color:#07090c}',
    '.rb-top .rb-wphoto{display:none}.rb-top.rb-wtop .rb-wphoto{display:block}',
    '.rb-rbar{display:none;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0 2px;padding:8px;background:var(--c-dark2,#14181d);border:1px solid var(--c-border);border-radius:var(--radius)}.rb-rnd-slot .rb-rbar{display:flex;margin:0 0 10px}.rb-load{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:#0d1117;transition:opacity .4s}.rb-load-out{opacity:0;pointer-events:none}.rb-load-in{display:flex;flex-direction:column;align-items:center;gap:10px;color:#e6e8eb;font-family:var(--font-body,inherit);text-align:center}.rb-load-in b{font-size:20px;letter-spacing:.02em}.rb-load-in span{font-size:14px;color:#8a94a3}.rb-load-sp{width:44px;height:44px;border-radius:50%;border:3px solid rgba(255,255,255,.15);border-top-color:var(--c-gold,#d4a73c);animation:rbspin .8s linear infinite;margin-bottom:6px}@keyframes rbspin{to{transform:rotate(360deg)}}html.rb-loading{overflow:hidden}.rb-fbr{flex-basis:100%;height:2px}.rb-fax{display:flex;flex:0 0 auto;gap:0;margin:0;border:1px solid var(--c-border);border-radius:8px;overflow:hidden}.rb-exs .rb-fax button{background:none;border:0;border-right:1px solid var(--c-border);border-radius:0;color:var(--c-muted);padding:8px 14px;font:600 14px var(--font-body,inherit);cursor:pointer}.rb-exs .rb-fax button:last-child{border-right:0}.rb-exs .rb-fax button.on{background:var(--c-gold);color:#111}.rb-fax small{font-size:12px;opacity:.85}.rb-rg-sz.rb-rg-sz2{margin-left:24px;display:flex;align-items:center;gap:10px}.rb-len.rb-len-off{display:none!important}',
    '.gsx{display:flex;flex-direction:column;gap:16px;margin:10px 0 6px}.gsx-h{font:700 13px var(--font-cond);letter-spacing:.12em;text-transform:uppercase;color:var(--c-gold);margin-bottom:8px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}.gsx-h i{font-style:normal;width:22px;height:22px;border-radius:50%;background:var(--c-gold);color:#111;display:inline-flex;align-items:center;justify-content:center;font-size:12px}.gsx-h small{font:400 12px var(--font-body,inherit);letter-spacing:0;text-transform:none;color:var(--c-muted)}.gsx-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:6px 0}.gsx-l{min-width:90px;color:var(--c-muted);font-size:14px}.gsx .rb-seg button small{color:#e0b13a;font-size:11px}.gsx .rb-seg button[aria-pressed=true]{background:var(--c-gold);color:#111}.gsx .rb-seg button[aria-pressed=true] small{color:#111}.gsx-acc{margin-bottom:10px}.gsx-adv summary{cursor:pointer;color:var(--c-muted);font-size:13px;text-decoration:underline;text-underline-offset:3px}.gsx-adv[open] summary{margin-bottom:10px}'+
    '#grip-groups .option-list{grid-template-columns:repeat(2,minmax(0,1fr))!important}#butt-options,#seat-options{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}#grip-groups .option-list{display:grid!important;gap:8px}#grip-groups .option-list>:not(.option-item),#butt-options>:not(.option-item),#seat-options>:not(.option-item){grid-column:1/-1}#grip-groups .option-item,#butt-options .option-item,#seat-options .option-item{margin:0;min-width:0}#seat-options .option-item,#butt-options .option-item{flex-direction:column;align-items:stretch;gap:6px;text-align:left}#seat-options .option-item>.acc-thumb,#butt-options .option-item>.acc-thumb{width:100%!important;height:70px!important;flex:none}#seat-options .acc-thumb img,#butt-options .acc-thumb img{width:100%;height:100%;object-fit:contain}#seat-options .option-item-price,#butt-options .option-item-price{align-self:flex-start;margin:0}#seat-options .option-item-name,#butt-options .option-item-name{white-space:normal}@media(max-width:700px){#grip-groups .option-list,#butt-options,#seat-options{grid-template-columns:repeat(2,minmax(0,1fr))}}'+
    '.rb-tbs-dir{display:inline-flex;border:1px solid var(--c-border);border-radius:8px;overflow:hidden}.rb-tbs-dir button{min-width:44px;min-height:34px;border:0;background:none;color:var(--c-muted);font-size:11px;letter-spacing:-1px;cursor:pointer}.rb-tbs-dir button[aria-pressed=true]{background:var(--c-gold);color:#111}'+'.rb-tbs-grip{cursor:grab;touch-action:none;color:var(--c-muted);font-size:18px;letter-spacing:-6px;padding:6px 8px 6px 2px;user-select:none}.rb-tbs-row.drag{position:relative;z-index:5;background:var(--c-bg,#141820);box-shadow:0 8px 24px rgba(0,0,0,.5);border-color:var(--c-gold)}.rb-tbs-row.drag .rb-tbs-grip{cursor:grabbing}.rb-tbs-row.drop-b{box-shadow:0 -3px 0 var(--c-gold)}.rb-tbs-row.drop-a{box-shadow:0 3px 0 var(--c-gold)}'+'.rb-tbs-fee{color:#e0b13a;font-weight:700}.rb-dz-now b{color:#e0b13a}'+'.rb-tbs-ucd{display:flex;flex-direction:column;align-items:center;gap:3px}.rb-tbs-ucd small{font-size:12px;color:var(--c-muted);min-height:15px}'+'.rb-tbs .rb-tbs-n{min-width:0;flex:none}.rb-tbs .rb-tbs-row{display:grid;grid-template-columns:18px 50px 70px minmax(0,1fr) 150px 30px;align-items:center;max-width:600px;gap:8px;padding:6px 8px}.rb-tbs-dots{display:flex;gap:6px}.rb-tbs-ctl{display:flex;justify-content:center}.rb-tbs .rb-tbs-x{margin-left:0}@media(max-width:600px){.rb-tbs .rb-tbs-row{grid-template-columns:14px 58px minmax(0,1fr) 112px 26px;gap:6px;padding:6px}.rb-tbs .rb-tbs-row .rb-tbs-dot{width:26px;height:26px}.rb-tbs .rb-tbs-step button{width:30px;height:30px}.rb-tbs .rb-tbs-step b{min-width:16px}.rb-tbs .rb-tbs-dir button{min-width:28px;font-size:9px}.rb-tbs .rb-tbs-n{font-size:14px}.rb-tbs .rb-tbs-x{width:26px}}.rb-tbs-n{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rb-tbs-lab{min-width:46px;font-size:11px}.rb-tbs-row .rb-tbs-dot{width:30px;height:30px}.rb-tbs-step button{width:32px;height:32px}.rb-tbs-dir button{min-width:34px;min-height:30px}.rb-tbs-x{width:30px;height:30px}.rb-tbs-grip{padding:4px 2px}.rb-tbs-pal{max-width:560px}.rb-tbs-uc{max-width:860px}.rb-tbbc{max-width:560px}@media(max-width:600px){.rb-tbs-n small{display:none}.rb-tbs-lab{display:none}}'+'.rb-tbs{max-width:640px;margin-left:auto!important;margin-right:auto!important;width:100%}.rb-tbs>*{max-width:none!important;width:100%;box-sizing:border-box}.rb-tbs>.rb-tbs-seg{width:auto;align-self:center}.rb-tbs>.rb-tbs-add,.rb-tbs-h,.rb-tbs-sub{justify-content:center;text-align:center}.rb-tbs .rb-tbs-row,.rb-ds-ex{max-width:none}.rb-tbs-uc{justify-content:center}.rb-tbs>.rb-tbbc{justify-content:center}@media(max-width:600px){.rb-tbs-board{margin-left:0;padding-left:0;border-left:0;border-top:1px solid var(--c-border);padding-top:8px;width:100%}.rb-tbs-uc>span{width:100%;text-align:center}.rb-tbs-uc>div{justify-content:center;width:100%}.rb-tbs .rb-tbs-row .rb-tbs-n{white-space:normal;overflow:visible;font-size:13px;line-height:1.15}}'+'.rb-ds-ang{display:flex;align-items:center;justify-content:center;gap:16px;flex-wrap:wrap}.rb-ds-ang>div{display:flex;flex-direction:column;align-items:center;gap:6px}.rb-ds-ph{width:300px;max-width:100%;height:auto;border-radius:10px;border:1px solid var(--c-border);background:#0d1218}'+'.rb-tbs .rb-tbbc small{text-align:center}'+'.rb-tbs-num{width:46px;height:34px;text-align:center;border:1px solid var(--c-border);border-radius:8px;background:rgba(0,0,0,.25);color:inherit;font:600 16px var(--font-body,inherit);-moz-appearance:textfield;padding:0}.rb-tbs-num::-webkit-inner-spin-button,.rb-tbs-num::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}.rb-tbs-num:focus{outline:2px solid var(--c-gold);border-color:var(--c-gold)}'+'.rb-ds-inner{display:flex;flex-direction:column;gap:10px;padding:14px;border:1px solid var(--c-gold);border-radius:12px;background:rgba(212,167,44,.04)}.rb-ds-inner .rb-ds-ang{align-items:flex-start}'+'.rb-ds-axis button small{font-size:12px;opacity:.8;margin-left:4px}'+'.rb-tbs-looks>button.on,.rb-tbs-looks>button.on:hover,.rb-tbs-looks>button.on:focus{border:2px solid var(--c-gold)!important;background:rgba(212,167,44,.12)!important;box-shadow:0 0 0 1px var(--c-gold),0 0 14px rgba(212,167,44,.55)!important;position:relative}.rb-tbs-looks>button.on>span{color:var(--c-gold);font-weight:700}.rb-tbs-looks>button.on::after{content:"\\2713  Selected";position:absolute;top:-9px;right:8px;padding:1px 8px;border-radius:999px;background:var(--c-gold);color:#111;font:700 11px var(--font-body,inherit)}.rb-tbs-looks{padding-top:6px}'+'.rb-bcs{max-width:640px;margin:8px auto 0;display:flex;flex-direction:column;gap:10px;align-items:stretch}.rb-bch{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center}.rb-bch .rb-tbbc{justify-content:center}.rb-bcs .rb-rbar{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;border:1px solid var(--c-gold);border-radius:12px;padding:12px}.rb-bcs .rb-rs{display:flex;flex-direction:column;align-items:center;gap:4px;background:none!important;border:0!important;padding:2px;min-width:64px;cursor:pointer;color:inherit;position:relative}.rb-bcs .rb-rs i{width:42px;height:42px;border-radius:50%;border:2px solid rgba(255,255,255,.35);display:block}.rb-bcs .rb-rs:focus{outline:none}.rb-bcs .rb-rs:focus-visible i{outline:2px solid var(--c-gold);outline-offset:2px}.rb-bcs .rb-rs.on i{border-color:var(--c-gold);box-shadow:0 0 0 2px var(--c-gold)}.rb-bcs .rb-rs span{display:flex;flex-direction:column;align-items:center;font-size:12px;line-height:1.2;text-align:center}.rb-bcs .rb-rs span small{font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:var(--c-muted)}.rb-bcs .rb-rs b[data-x]{position:absolute;top:-4px;right:4px;width:18px;height:18px;border-radius:50%;background:#2a2f36;font-size:12px;line-height:18px}.rb-bcs .rb-rs.add{justify-content:center;border:1px dashed var(--c-gold)!important;border-radius:12px;color:var(--c-gold);padding:8px 12px;font-weight:600;font-size:13px}.rb-bcs .rb-rs-tip{display:none}.rb-bcs .rb-rpal{border:1px solid var(--c-gold);border-radius:12px;padding:12px}.rb-bc-act .rb-len:not(.rb-len-ab),.rb-bc-act .rb-exs>.rb-fax{display:none!important}.rb-bc-act .rb-rnd-note{text-align:center;max-width:640px;margin-left:auto;margin-right:auto}'+'.rb-tbs-uc>div:not(.rb-tbs-board){display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start}.rb-uc-g{display:flex;gap:10px;flex-wrap:wrap}.rb-uc-add{position:relative;padding:16px 10px 4px;border:1px dashed #e0b13a;border-radius:12px;background:rgba(224,177,58,.06)}.rb-uc-add>em{position:absolute;top:-9px;left:10px;padding:0 6px;background:#12161c;color:#e0b13a;font:700 11px var(--font-body,inherit);font-style:normal;letter-spacing:.08em;text-transform:uppercase}.rb-cost p{display:flex!important;justify-content:space-between;gap:16px;min-width:220px}.rb-cost p span{font-size:13px}.rb-cost p.tot{border-top:1px solid var(--c-border);padding-top:4px;font-weight:700}.rb-cost p.none span{color:var(--c-muted)}'+'.rb-fchk.rb-lock{min-width:0;align-items:flex-start;font-size:15px;line-height:1.3;margin-top:8px}.rb-fchk.rb-lock input{flex:0 0 auto;margin-top:1px}.rb-fchk.rb-lock span{min-width:0}.rb-fchk.rb-lock small{white-space:nowrap;margin-left:4px}@media(max-width:700px){.rb-fchk.rb-lock{font-size:13px;gap:8px}}' + '.rb-rg{grid-template-columns:minmax(0,1fr)}.rb-rg>*{min-width:0}.rb-rg canvas,.rb-rg-stripbox img{max-width:100%}.rb-rg .rb-chips{grid-template-columns:repeat(auto-fill,minmax(96px,1fr))}.rb-rg-lbl{overflow-wrap:anywhere}' + '.cfg-section-chosen,.grip-meta,.grip-preview{display:none!important}' + '.rb-stripline{flex-wrap:wrap}.rb-strip{flex:0 0 auto;max-width:100%}@media(max-width:700px){.rb-strip{flex:1 1 100%}}' + '.rb-rg-pf{display:block;font:600 11px var(--font-body,inherit);letter-spacing:0;text-transform:none;opacity:.85;margin-top:2px}.rb-rg .rb-seg[data-k=tab]:not([style*=none]){display:flex!important;flex-direction:row!important;flex-wrap:nowrap;width:100%;max-width:420px}.rb-rg .rb-seg[data-k=tab] button{flex:1 1 50%;justify-content:center;text-align:center;border-bottom:0!important}.rb-rg-fillrow{margin-top:4px}' + '.rb-gs .rb-loc-row{display:flex;flex-direction:column;align-items:flex-start;gap:8px}.rb-gs .rb-loc-row + .rb-loc-row{margin-top:14px}.rb-gs .rb-loc-n{margin:0}' + '.rb-cx-pat{display:block;margin:4px auto 0;min-height:44px;padding:8px 14px;border-radius:10px;border:1px solid var(--c-border);background:var(--c-bg-2,#141a20);color:inherit;font:inherit;font-size:16px;max-width:320px;width:100%}.rb-dg-ovbox .rb-tbs-seg{display:flex;width:100%;max-width:520px}.rb-dg-ovbox .rb-tbs-seg button{flex:1 1 0;justify-content:center;text-align:center}.rb-tbs-seg button small{display:block;font-size:11px;font-weight:700;color:var(--c-gold)}.rb-tbs-seg button[aria-pressed=true] small{color:#1a1206;opacity:.8}.rb-dg-ovbox{display:block!important;text-align:center}.rb-dg-ovbox .rb-tbs-add{display:flex;justify-content:center}.rb-dg-ovbox .rb-tbs-seg{margin-left:auto;margin-right:auto}.rb-dg-ovbox .rb-tbs-row{width:100%;max-width:520px;margin-left:auto;margin-right:auto;box-sizing:border-box}.rb-dg-ovbox .rb-tbs-row .rb-tbs-n{flex:1;text-align:left}.rb-dg-ovbox .rb-tbs-sub{margin-top:12px}' + '.rb-dg-over{font-size:20px;padding:16px 20px!important;gap:14px}.rb-dg-over b{font-size:20px;font-weight:600}.rb-dg-over em{font-size:19px;font-style:normal;font-weight:700;color:var(--c-gold)}.rb-dg-over input{width:24px;height:24px}.rb-dss .rb-tbbc{justify-content:center;margin-left:auto;margin-right:auto}.rb-dss .rb-tbbcn{display:block;text-align:center}' + '.rb-dg-met .rb-dgg{margin:8px 0;text-align:left}.rb-dg-met .rb-dgg small{display:block;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted,#8a9ab0);margin-bottom:6px}.rb-dg-met .rb-dgg p{display:flex;flex-wrap:wrap;gap:8px;margin:0}.rb-dg-met .rb-dgg button{width:40px;height:40px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0}.rb-dg-met .rb-dgg button[aria-pressed=true]{border-color:var(--c-gold);box-shadow:0 0 0 2px var(--c-gold)}' +
    '.rb-dg-tile{display:block;height:44px;border-radius:7px;background:linear-gradient(90deg,var(--t) 0 9%,transparent 9% 91%,var(--t) 91%),repeating-linear-gradient(45deg,transparent 0 9px,var(--l) 9px 11px),repeating-linear-gradient(-45deg,transparent 0 9px,var(--l) 9px 11px),radial-gradient(circle at 30% 30%,rgba(255,255,255,.45),transparent 60%),var(--m)}.rb-dg-slot{display:flex;align-items:center;gap:12px;justify-content:center;padding:6px 0}.rb-dg-slot .rb-tbs-lab{min-width:90px;text-align:right;margin:0;align-self:center}.rb-dg-slot .rb-tbs-n{min-width:120px}' +
    '.rb-pal-btns{display:flex;justify-content:center;gap:12px;margin:0 auto 10px;width:100%}.rb-pal-cancel{min-height:42px;padding:8px 24px;border-radius:999px;border:1px solid var(--c-border);background:none;color:var(--c-text,#e7e5e3);font:600 14px var(--font-body,inherit);cursor:pointer}.rb-pal-cancel:hover{border-color:var(--c-gold)}.rb-pal-done{align-self:center;display:block;margin:0;min-height:42px;padding:8px 28px;border-radius:999px;border:0;background:var(--c-gold);color:#111;font:700 14px var(--font-body,inherit);cursor:pointer}'+'.rb-tbs-inc{display:block;font-style:normal;color:#e0b13a;font-weight:700;font-size:14px;margin-top:2px}'+'.rb-tbs-board{display:flex;flex-direction:column;gap:4px;margin-left:auto;padding-left:14px;border-left:1px solid var(--c-border)}.rb-tbs-board p{display:grid;grid-template-columns:90px 44px auto 44px;align-items:baseline;gap:6px;margin:0;font-size:14px}.rb-tbs-board b{text-align:right}.rb-tbs-board small{color:var(--c-muted);font-size:12px}.rb-tbs-board em{font-style:normal;color:#e0b13a;font-weight:700;text-align:right}.rb-tbs-ucd small{display:flex;flex-direction:column;align-items:center;line-height:1.2}'+'.rb-tbs-seg{display:inline-flex;align-self:flex-start;border:1px solid var(--c-border);border-radius:999px;overflow:hidden;margin-top:6px}.rb-tbs-seg button{min-height:42px;padding:8px 18px;border:0;background:none;color:inherit;font:600 14px var(--font-body,inherit);cursor:pointer}.rb-tbs-seg button[aria-pressed=true]{background:var(--c-gold);color:#111}'+'.rb-tbs-uc{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:10px 12px;border:1px solid var(--c-gold);border-radius:10px}.rb-tbs-uc>span{font-weight:600}.rb-tbs-uc small{display:block;font-weight:400;font-size:12px;color:var(--c-muted)}.rb-tbs-uc>div{display:flex;gap:10px;flex-wrap:wrap}.rb-tbs-uc .rb-tbs-dot{width:42px;height:42px}.rb-tbs-dot.on{border-color:var(--c-gold);box-shadow:0 0 0 2px var(--c-gold)}'+'.rb-tbs{display:flex;flex-direction:column;gap:10px;margin:4px 0 14px}.rb-tbs-h{font:700 17px var(--font-body,inherit);margin-top:8px}.rb-tbs-h small,.rb-tbs-sub small{display:block;font-weight:400;font-size:13px;color:var(--c-muted);margin-top:2px}.rb-tbs-sub{font-weight:600;margin-top:6px}.rb-exs .rb-abx{flex-basis:100%;order:5;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;margin-top:6px}.rb-abx .rb-abx-sh{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}.rb-exs .rb-abx-sh button{padding:9px 16px;font-size:14px;border-radius:999px}.rb-abx .rb-tbbc{margin:4px auto 0}.rb-abx .rb-tbbc em{font-style:normal;font-weight:700;color:var(--c-gold)}.rb-abx .rb-tbbc button{width:34px;height:34px;border-radius:50%}.rb-abx-ov{margin-top:6px;cursor:pointer}.rb-wrap-shut .rb-modes,.rb-wrap-shut #rod-wrap-options .rb-exs,.rb-nowrap .rb-modes,.rb-nowrap #rod-wrap-options .rb-exs{display:none!important}.rb-tbs-looks>.rb-tbs-uc.rb-edit-in{margin:2px 0 0;border-color:var(--c-gold)}.rb-tbs-looks>.rb-tbs-pal.rb-edit-in{grid-column:1/-1;flex:0 0 100%;width:100%;box-sizing:border-box}.rb-ab-top{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:6px 0}.rb-ab-top button{padding:9px 16px;border-radius:999px;border:1px solid var(--c-border);background:none;color:inherit;font:600 14px var(--font-body,inherit);cursor:pointer}.rb-ab-top button.on{border-color:var(--c-gold);color:var(--c-gold)}.rb-tbs-looks>.rb-edit-in{flex:0 0 100%;width:100%;box-sizing:border-box;grid-column:1/-1;margin:2px 0 6px;border-color:var(--c-gold)}.rb-edit{margin:14px 0;border:1px solid var(--c-border);border-radius:12px;padding:0 12px}.rb-edit>summary{cursor:pointer;list-style:none;text-align:center;font-weight:700;font-size:16px;padding:14px 0;color:var(--c-gold)}.rb-edit>summary::-webkit-details-marker{display:none}.rb-edit>summary::after{content:" \\25BE"}.rb-edit[open]>summary::after{content:" \\25B4"}.rb-edit[open]{padding-bottom:12px}.rb-bch{display:flex;flex-direction:column;align-items:center;text-align:center}.rb-bch .rb-tbs-seg{align-self:center}.rb-tbs-looks>.rb-oa{flex:0 0 100%;width:100%;grid-column:1/-1;box-sizing:border-box;border:0}.rb-oa .rb-tbs-sp{margin-top:10px}.rb-tbs .rb-oa-btn,.rb-tb .rb-oa-btn{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:center!important;gap:10px!important;border:1px solid var(--c-gold)!important;color:var(--c-gold)!important;background:rgba(201,148,40,.08)!important;box-shadow:0 0 0 1px rgba(201,148,40,.35),0 0 18px rgba(201,148,40,.28)!important;font-weight:600!important;font-size:16px!important}.rb-tb .rb-oa-btn[aria-expanded=true]{background:rgba(201,148,40,.16)!important;box-shadow:0 0 0 1px var(--c-gold),0 0 22px rgba(201,148,40,.4)!important}.rb-oa-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin:18px 0 4px;min-height:50px;padding:10px 16px;border:1px solid var(--c-gold);border-radius:var(--radius,10px);background:rgba(201,148,40,.06);color:var(--c-gold);font:600 16px var(--font-body,inherit);cursor:pointer}.rb-oa-btn b{color:var(--c-gold)}.rb-oa-btn[aria-expanded=true]{background:rgba(201,148,40,.14)}.rb-loc{align-items:center;gap:18px!important;margin:8px 0 22px!important}.rb-loc .rb-loc-row{flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:8px!important;text-align:center;margin:0!important;width:100%}.rb-loc .rb-loc-l{min-width:0!important;font-size:14px!important}.rb-loc .rb-seg button{min-height:52px;padding:12px 24px;font-size:16px}.rb-loc .rb-loc-n{font-size:15px}@media(max-width:520px){.rb-loc .rb-seg button{padding:12px 14px;font-size:14px}}.rb-gs .rb-seg{flex-wrap:nowrap!important;width:auto!important;max-width:100%}.rb-gs .rb-seg button{flex:1 1 auto;min-width:0;white-space:nowrap;padding:10px 22px;line-height:1.15;display:flex;flex-direction:column;align-items:center;justify-content:center}.rb-gs .rb-seg button small{display:block;margin:3px 0 0;font-size:12px}@media(max-width:520px){.rb-gs .rb-seg{width:100%!important}.rb-gs .rb-seg button{padding:12px 6px;font-size:13px;letter-spacing:.03em}.rb-gs .rb-seg button small{display:block;font-size:11px;margin-top:1px}}.rb-rings button::after{content:"";position:absolute;top:0;bottom:0;right:-1px;width:2px;background:rgba(8,10,14,.85);box-shadow:1px 0 0 rgba(255,255,255,.28);z-index:3;pointer-events:none}.rb-rings button:last-of-type::after{display:none}.rb-rings::after{content:"";position:absolute;inset:0;border:1px solid rgba(255,255,255,.22);border-radius:6px;z-index:3;pointer-events:none}.rb-gd-group{text-align:center;max-width:760px;margin-left:auto!important;margin-right:auto!important}.rb-gd-head{justify-content:center!important;flex-direction:column;align-items:center!important;gap:4px!important;margin-bottom:12px!important}.rb-gd-head b{font-size:15px!important}.rb-gd-grid{display:flex!important;flex-wrap:wrap;justify-content:center}.rb-gd-grid .rb-gd{flex:0 1 160px;align-items:center!important;text-align:center!important;padding:14px 12px!important}.rb-gd-det{text-align:center;justify-items:center}.rb-gd-row{justify-content:center}.rb-gd-k{min-width:0!important}#sec-guides .guide-preview{max-width:760px;margin-left:auto;margin-right:auto}.rb-gwc{display:none!important}.rb-tb-cost>.rb-tbs{box-sizing:border-box;max-width:min(100%,640px);margin:0 auto;overflow:hidden}.rb-tb-cost .rb-cost{box-sizing:border-box;max-width:100%}.rb-edit .rb-tbs-seg,.rb-tbs-pair{display:flex;width:max-content;max-width:100%;margin-left:auto;margin-right:auto}.rb-bch .rb-tbbc{justify-content:center}.rb-step-title,.rb-step-sub{text-align:center}.rb-loc{text-align:center}.rb-loc .rb-loc-row{justify-content:center;flex-wrap:wrap}.rb-cx-nm{display:flex;align-items:center;justify-content:center;height:26px;font-weight:700;color:var(--c-gold)}.rb-tbs-pal button.cur{outline:3px solid var(--c-gold);outline-offset:2px;position:relative;z-index:1;transform:scale(1.12)}.rb-tbs-looks{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(150px,1fr))!important;gap:8px}.rb-tbs-looks>button{min-width:0}.rb-tbs-strip{width:100%;min-width:0;box-sizing:border-box}.rb-tbs-pat{display:flex;min-width:0;align-self:stretch}.rb-tbs-pat>i{display:block;min-width:1px}.rb-ds-inner .rb-ds-ang{display:flex!important;flex-direction:column!important;align-items:center!important;gap:14px!important;text-align:center}.rb-ds-inner .rb-ds-ang>div{display:flex;flex-direction:column;align-items:center;width:100%}.rb-ds-inner .rb-ds-ang .rb-tbs-seg{margin-left:auto;margin-right:auto}.rb-ds-inner .rb-ds-note{display:block;text-align:center;margin-top:6px}.rb-ds-inner>.rb-tbs-sub,.rb-ds-inner>.rb-tbs-h{text-align:center}.rb-ds-inner>.rb-tbs-seg{margin-left:auto;margin-right:auto}.rb-tbs-free{color:var(--muted,#9a9da2);font-weight:600;font-size:12px}.rb-loc-split .rb-dss .rb-tbbc:has([data-l]),.rb-loc-split .rb-tbbc:has([data-abl]),.rb-loc-split .rb-tbbc:has([data-abl])+.rb-tbbcn,.rb-loc-split .rb-len{display:none!important}.rb-tbs-looks{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.rb-tbs-looks button{display:flex;flex-direction:column;gap:6px;padding:8px;border-radius:10px;border:1px solid var(--c-border);background:none;color:inherit;cursor:pointer;font:inherit;font-size:13px}.rb-tbs-looks button:hover{border-color:var(--c-gold)}.rb-tbs-strip{display:flex;height:26px;border-radius:5px;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}.rb-tbs-strip.big{height:64px;border-radius:10px}.rb-tbs-strip i{display:block}.rb-tbs-strip i.f{flex:1 1 0;min-width:10px}.rb-tbs-row{display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--c-border);border-radius:10px;flex-wrap:wrap}.rb-tbs-lab{font-size:12px;color:var(--c-muted);min-width:62px}.rb-tbs-n{flex:0 1 230px;min-width:110px}.rb-tbs-n small{color:var(--c-muted);font-size:12px;margin-left:6px}.rb-tbs-dot{width:34px;height:34px;border-radius:50%;border:2px solid rgba(255,255,255,.35);cursor:pointer;flex:none}.rb-tbs-dot:hover{border-color:var(--c-gold)}.rb-tbs-step{display:flex;align-items:center;gap:6px}.rb-tbs-step button{width:36px;height:36px;border-radius:50%;border:1px solid var(--c-border);background:none;color:inherit;font:600 18px/1 inherit;cursor:pointer}.rb-tbs-step b{min-width:22px;text-align:center}.rb-tbs-x{margin-left:auto;width:36px;height:36px;border:0;background:none;color:var(--c-muted);font-size:20px;cursor:pointer}.rb-tbs-empty{margin:0;color:var(--c-muted);font-size:14px}.rb-tbs-add{display:flex;gap:8px;flex-wrap:wrap}.rb-tbs-add button{min-height:42px;padding:8px 16px;border-radius:999px;border:1px dashed var(--c-gold);background:none;color:var(--c-gold);font:600 14px var(--font-body,inherit);cursor:pointer}.rb-tbs-add small{color:#e0b13a}.rb-tbs-pal{display:flex;flex-direction:column;gap:6px;padding:10px;border:1px solid var(--c-gold);border-radius:10px;background:rgba(0,0,0,.25)}.rb-tbs-pal span{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--c-muted)}.rb-tbs-pal p{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 0}.rb-tbs-pal p button{width:30px;height:30px;border-radius:50%;border:1px solid rgba(255,255,255,.25);cursor:pointer}.rb-tbs-adv,.rb-tbs-back{align-self:flex-start;background:none;border:0;color:var(--c-muted);text-decoration:underline;cursor:pointer;font:inherit;font-size:13px;padding:6px 0}.rb-tbs-on .rb-dz-note{display:none!important}.rb-dss-on .rb-dz-note{display:none!important}.rb-dss-on #sfsw-designer{position:absolute!important;left:-10000px!important;top:0!important}.rb-dss-on{position:relative}.rb-ds-ex{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 10px;border:1px solid var(--c-border);border-radius:10px;max-width:600px}.rb-ds-ex .rb-fchk{margin:0;min-width:200px}.rb-ds-ex .rb-fchk small{color:#e0b13a;font-weight:700}.rb-ds-note{font-size:13px;color:var(--c-muted)}.rb-tbs-on #sfsw-designer{position:absolute!important;left:-10000px!important;top:0!important}.rb-tbs-on{position:relative}'+'.rb-tbbc{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:10px 0}.rb-tbbc>span{font-weight:600}.rb-tbbc button{width:40px;height:40px;border-radius:50%;border:1px solid var(--c-gold);background:none;color:var(--c-gold);font:600 20px/1 inherit;cursor:pointer}.rb-tbbc button:disabled{opacity:.35;cursor:default}.rb-tbbc b{min-width:48px;text-align:center;font-size:17px}.rb-tbbc small{color:#e0b13a;font-size:13px;flex-basis:100%}'+'.rb-gwz{margin:-2px 0 12px;padding:12px;border:1px solid var(--c-gold);border-top:0;border-radius:0 0 var(--radius) var(--radius)}.rb-gwz-top{display:flex;flex-direction:column;gap:10px;margin-bottom:12px}.rb-gwz-n{margin:0;color:var(--c-muted);font-size:13px}.rb-gwz-n b{color:#e0b13a}.rb-gwc{flex:none;padding:6px 14px;border-radius:999px;border:1px solid var(--c-gold);background:none;color:var(--c-gold);font:600 13px var(--font-body,inherit);cursor:pointer}.rb-gwc.on{background:var(--c-gold);color:#111}#guide-wrap-options .option-item{display:flex;align-items:center;gap:12px}#guide-wrap-options .option-item-body{flex:1;text-align:left}#guide-wrap-options .option-item-price{min-width:64px;text-align:right}.rb-gwz .rb-seg button[aria-pressed=true]{background:var(--c-gold);color:#111}'+
    '.rb-fchk{display:flex;align-items:center;gap:10px;font-size:16px;font-weight:600;cursor:pointer;padding:6px 2px}.rb-fchk input{width:20px;height:20px;accent-color:var(--c-gold)}.rb-fchk small{color:#e0b13a;font-size:13px}.rb-dgm{display:flex;flex-direction:column;gap:8px;flex-basis:100%}.rb-dgm>span{font:700 12px var(--font-cond);letter-spacing:.12em;text-transform:uppercase;color:var(--c-gold)}.rb-dgg small{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--c-muted);margin-bottom:5px}.rb-dgg>div{display:flex;flex-wrap:wrap;gap:7px}.rb-dgg button{width:28px;height:28px;border-radius:50%;border:2px solid rgba(255,255,255,.15);cursor:pointer}.rb-dgg button.on{border-color:var(--c-gold);box-shadow:0 0 0 2px rgba(201,162,39,.5)}'+
    '.rb-ovb{display:flex;flex-direction:column;gap:10px;margin:0 0 14px;padding:12px 14px;border:1px solid var(--c-gold);border-radius:var(--radius);background:rgba(201,148,40,.05)}.rb-ovr{display:flex;align-items:center;gap:10px 14px;flex-wrap:wrap}.rb-ovr>span{font:700 12px var(--font-cond);letter-spacing:.12em;text-transform:uppercase;color:var(--c-gold);min-width:150px}.rb-ovb .rb-seg button[aria-pressed=true]{background:var(--c-gold);color:#111}.rb-ovb small{color:#e0b13a;font-size:11px}.rb-ovb button[aria-pressed=true] small{color:#111}.rb-ovsh{display:flex;flex-wrap:wrap;gap:8px}.rb-ovsh button{display:flex;flex-direction:column;align-items:center;gap:3px;padding:4px;border:1px solid var(--c-border);border-radius:8px;background:none;color:inherit;font-size:11px;cursor:pointer}.rb-ovsh img{width:54px;height:30px;object-fit:cover;border-radius:4px}.rb-ovsh button[aria-pressed=true]{border-color:var(--c-gold);box-shadow:0 0 0 1px var(--c-gold)}.rb-ovmet{display:flex;flex-wrap:wrap;gap:6px}.rb-ovmet button{width:26px;height:26px;border-radius:50%;border:2px solid #555;cursor:pointer}.rb-ovmet button[aria-pressed=true]{border-color:var(--c-gold);box-shadow:0 0 0 2px rgba(201,162,39,.45)}'+
    '.dc-item{flex-direction:column}.dc-hd2{display:flex;align-items:center;gap:12px;cursor:pointer}.dc-nm{flex:none}.dc-sum{flex:1;color:var(--c-muted);font-size:12px}.dc-hd2 .dc-x{margin-left:auto}.dc-item.act .dc-pick{margin:4px 0 2px}.dc-im{display:block;width:100%;height:100%;background:currentColor;-webkit-mask-size:contain;mask-size:contain;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:center;mask-position:center}.dc-th .dc-im{width:76px;height:30px}.dc-pick .dc-im{width:100px;height:34px;color:#f2f2f0}.dc-item{cursor:pointer}.dc-item.act{border-color:var(--c-gold)}.dc-s{background:none;border:1px solid var(--c-border);color:var(--c-muted);border-radius:6px;padding:5px 10px;font-size:13px;cursor:pointer}.dc-s.on{background:var(--c-gold);border-color:var(--c-gold);color:#111}.dc-pick button.on{border-color:var(--c-gold);box-shadow:0 0 0 1px var(--c-gold)}.dc-pick-h{grid-column:1/-1;margin:0;color:var(--c-muted);font-size:13px}'+
    '.dc-box{display:flex;flex-direction:column;gap:10px;margin-top:10px}.dc-item{display:flex;gap:12px;padding:10px;border:1px solid var(--c-border);border-radius:var(--radius);background:rgba(255,255,255,.02)}.dc-th{width:84px;height:40px;flex:none;display:flex;align-items:center;justify-content:center;background:#3b3f45;border-radius:6px}.dc-th svg{width:76px;height:26px}.dc-th b{font-size:20px}.dc-main{flex:1;display:flex;flex-direction:column;gap:7px;min-width:0}.dc-hd{display:flex;justify-content:space-between;align-items:center}.dc-x{background:none;border:0;color:var(--c-muted);font-size:16px;cursor:pointer}.dc-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.dc-row>span{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--c-gold);min-width:74px}.dc-row small{color:var(--c-muted)}.dc-c{width:24px;height:24px;border-radius:50%;border:2px solid #555;cursor:pointer}.dc-c.on{border-color:var(--c-gold);box-shadow:0 0 0 2px rgba(201,162,39,.4)}.dc-row select,.dc-lines input,.dc-main textarea{background:#0f1318;color:inherit;border:1px solid var(--c-border);border-radius:6px;padding:7px 9px;font:inherit;max-width:100%}.dc-lines{display:flex;flex-direction:column;gap:6px}.dc-mini{align-self:flex-start;background:none;border:1px dashed var(--c-border);color:var(--c-muted);border-radius:6px;padding:5px 10px;font-size:13px;cursor:pointer}.dc-ph{max-width:120px;max-height:60px;border-radius:4px}.dc-add{align-self:flex-start;background:none;border:1px dashed var(--c-gold);color:var(--c-gold);border-radius:8px;padding:9px 16px;font-weight:600;cursor:pointer}.dc-add small{color:#e0b13a}.dc-pick{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:8px}.dc-pick button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 6px;background:#2f3338;border:1px solid var(--c-border);border-radius:8px;color:#f2f2f0;cursor:pointer;font-size:12px}.dc-pick button:hover{border-color:var(--c-gold)}.dc-pick svg{width:96px;height:32px}.dc-big{font-size:22px;line-height:32px}'+
    '.blank-colors{margin:10px 0 4px}.blank-colors-l{font-size:13px;color:var(--c-muted);margin-bottom:6px}.blank-colors-l b{color:var(--c-text,#eee)}.blank-colors-row{display:flex;flex-wrap:wrap;gap:7px}.blank-colors-row button{width:26px;height:26px;border-radius:50%;border:2px solid #555;cursor:pointer}.blank-colors-row button.on{border-color:var(--c-gold);box-shadow:0 0 0 2px rgba(201,162,39,.45)}.blank-colors-p{align-self:center;color:#e0b13a;font-size:12px;margin-left:6px}.blank-colors-note{margin-top:8px;color:var(--c-gold);font-size:13px;font-weight:600}'+
    '.hk-at{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px}.hk-at span{font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--c-gold);margin-right:4px}.hk-at button{background:none;border:1px solid var(--c-border);color:var(--c-muted);border-radius:6px;padding:5px 10px;font-size:13px;cursor:pointer}.hk-at button.on{background:var(--c-gold);border-color:var(--c-gold);color:#111}'+
    '.rb-gs{margin:-2px 0 10px;padding:12px 16px;border:1px solid var(--c-gold);border-top:0;border-radius:0 0 var(--radius) var(--radius);background:rgba(201,148,40,.05)}.rb-loc{margin:4px 0 16px;display:flex;flex-direction:column;gap:10px}.rb-loc-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px}.rb-loc-l{font:700 12px var(--font-cond);letter-spacing:.14em;text-transform:uppercase;color:var(--c-gold);min-width:120px}.rb-seg{display:flex;border:1px solid var(--c-border);border-radius:8px;overflow:hidden}.rb-seg button{background:none;border:0;border-right:1px solid var(--c-border);color:var(--c-muted);padding:9px 18px;font:600 15px var(--font-body,inherit);cursor:pointer}.rb-seg button:last-child{border-right:0}.rb-seg button.on{background:var(--c-gold);color:#111}.rb-seg small{font-size:12px;color:#e0b13a}.rb-seg button.on small{color:#111}.rb-loc-n{color:var(--c-muted);font-size:13px}html.rb-loc-split .rb-len{display:none}',
    '.rb-rs{display:flex;align-items:center;gap:8px;background:var(--c-dark3);border:1px solid var(--c-border);border-radius:999px;padding:4px 10px 4px 4px;color:var(--c-text);font-size:13px;cursor:pointer;text-align:left}',
    '.rb-rs i{width:26px;height:26px;border-radius:50%;border:1px solid rgba(255,255,255,.25)}.rb-rs small{display:block;font:600 9.5px var(--font-cond);letter-spacing:.12em;text-transform:uppercase;color:var(--c-muted)}',
    '.rb-rs.on{border-color:var(--c-gold);box-shadow:0 0 0 2px rgba(201,148,26,.25)}.rb-rs b{margin-left:4px;color:var(--c-muted);font-weight:400;padding:0 2px}.rb-rs b:hover{color:#fff}',
    '.rb-rgrp{flex-basis:100%;padding:8px 10px 10px;border:1px solid var(--c-border);border-radius:var(--radius);background:rgba(255,255,255,.02)}.rb-rgrp+.rb-rgrp{margin-top:2px}.rb-rgh{font:700 12px var(--font-cond);letter-spacing:.12em;text-transform:uppercase;color:var(--c-gold);margin:0 0 8px}.rb-rgh small{font:500 11px var(--font-body,inherit);letter-spacing:0;text-transform:none;color:var(--c-muted);margin-left:6px}.rb-rgs{display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
    '.rb-rs.add{padding:8px 14px;border-style:dashed;color:var(--c-muted)}.rb-rs.add small{display:inline;color:var(--c-gold)}.rb-rs-tip{font-size:12px;color:var(--c-muted);margin-left:auto}',
    '@media (max-width:640px){.cfg-section:has(#sfsw-designer),.cfg-section:has(#sfsw-trims){overflow:visible!important}#sfsw-designer,#sfsw-trims{width:100vw!important;max-width:100vw!important;margin-left:calc(50% - 50vw)!important;margin-right:calc(50% - 50vw)!important;border-radius:0!important}}' +
    '.rb-exs.rb-exmode::after{content:"Examples are for ideas. Tap Customize or Builder\\2019s Choice to order.";flex-basis:100%;display:block;font-size:12.5px;color:#e0b13a;margin-top:6px}' +
    '#order-btn.rb-blocked{opacity:.45;cursor:not-allowed}.rb-cart-note{margin:0 0 10px;padding:10px 12px;border:1px solid #c9941a;border-radius:8px;color:#e0b13a;font-size:13.5px;line-height:1.45}.rb-cart-note a{color:#f0c75e;text-decoration:underline}.rb-cart-note.rb-flash{animation:rbFlash .6s 2}@keyframes rbFlash{50%{background:rgba(224,177,58,.18)}}' +
    '.rb-len.rb-len-bc{margin:0 0 12px}' +
    '.rb-exs .rb-len.rb-len-ab{display:inline-flex;margin:0 0 0 auto!important;padding:4px 10px;gap:8px}.rb-len-ab .rb-len-l{flex:0 1 auto;font-size:13px}.rb-len-ab .rb-len-fee{display:none}' +
    '.rb-len{display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--c-dark3);border:1px solid var(--c-border);border-radius:var(--radius)}.rb-len-l{flex:1;font-size:14px}.rb-len-l small{display:block;color:var(--c-muted);font-size:12px}.rb-len button{width:32px;height:32px;border-radius:50%;background:var(--c-dark2,#14181d);border:1px solid var(--c-border);color:var(--c-text);font-size:18px;cursor:pointer}.rb-len button:disabled{opacity:.35;cursor:default}.rb-len b{min-width:52px;text-align:center;font-weight:600}.rb-len-fee{min-width:64px;text-align:right;color:var(--c-gold);font:600 13px var(--font-cond)}',
    '.rb-tb-row{display:flex;flex-wrap:wrap;align-items:center;gap:14px;margin-bottom:12px}.rb-tb-w{flex:0 1 360px}.rb-tb-now{font-size:14px;margin:4px 0}.rb-tb-note{color:var(--c-muted);font-size:14px}',
    '.rb-wflow{display:flex!important;flex-direction:column;gap:6px}.rb-wflat{display:contents!important}.rb-wflow .rb-presets-lbl{text-align:center!important}.rb-wflow .option-item:not([style*="none"]){display:flex!important;}.rb-wflow .option-item{flex-direction:column!important;align-items:center!important;justify-content:center!important;text-align:center!important;gap:2px!important;width:100%!important;max-width:520px!important;margin-left:auto!important;margin-right:auto!important;padding:12px 14px!important;box-sizing:border-box!important}.rb-wflow .option-item-body{display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;text-align:center!important;gap:2px!important;width:100%!important}.rb-wflow .option-item-name{text-align:center!important;font-size:17px!important}.rb-wflow .option-item-price{margin:0!important;text-align:center!important}.rb-wflow .option-item-desc{text-align:center!important}.rb-wflow>.rb-modes{margin:2px 0 8px}',
    '.rb-rnd-note{display:none;font-size:13px;color:var(--c-muted)}.rb-modes.rnd .rb-rnd-note{display:block}.rb-exs button.rb-exm{border-style:dashed}.rb-exs button.rb-exm.on{border-style:solid}','.rb-rpal{margin-top:4px}.rb-rp-h{font:600 11px var(--font-cond);letter-spacing:.14em;text-transform:uppercase;color:var(--c-muted);margin:10px 0 6px}',
    '.rb-rp{display:flex;flex-wrap:wrap;gap:9px}.rb-rp button{width:42px;height:42px;border-radius:50%;border:1px solid rgba(255,255,255,.18);cursor:pointer;padding:0}.rb-rp button.on{box-shadow:0 0 0 2px var(--c-dark),0 0 0 4px var(--c-gold)}','.rb-wphoto{height:84px;margin:8px 0 2px;border-radius:var(--radius);border:1px solid var(--c-border);background:#0d0f12 center/cover no-repeat;cursor:zoom-in}',
    '#rod-wrap-options .option-item-name,#split-wrap-options .option-item-name,#guide-wrap-options .option-item-name{font-size:17px;font-weight:600;line-height:1.25}@media(max-width:600px){#rod-wrap-options .option-item-name,#split-wrap-options .option-item-name,#guide-wrap-options .option-item-name{font-size:16px}}'+'.rb-exs>.rb-fax{order:0;margin-top:4px}.rb-exs>.rb-fax{display:none!important}.rb-exs>.rb-fchk,.rb-exs>.rb-fbr{order:-3}.rb-exs>.rb-fax+*{}.rb-exs::before{content:"";order:-1;flex-basis:100%;height:0}'+'.rb-exs .rb-brk{flex-basis:100%;height:4px}.rb-exs .rb-shl{align-self:center;font-size:13px;color:var(--c-muted);margin-right:4px}'+'.rb-exs{width:100%;box-sizing:border-box}'+'.rb-exs button.rb-exm{order:-1;flex:1 1 calc(50% - 3px);min-height:50px;border-radius:12px;font:700 15px var(--font-body,inherit);letter-spacing:.01em;padding:10px 14px;background:var(--c-dark3);border:1px solid var(--c-border)}.rb-exs button.rb-exm.on{background:var(--c-gold);border-color:var(--c-gold);color:#111}'+'.rb-exs{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;cursor:default}.rb-exs button{background:var(--c-dark3);border:1px solid var(--c-border);border-radius:999px;padding:4px 12px;color:var(--c-text);font-size:12.5px;cursor:pointer}.rb-exs button.on{border-color:var(--c-gold);color:var(--c-gold)}',
    '.rb-modes{margin-top:14px;display:flex;flex-direction:column;gap:8px}.rb-ex-h{font:600 11px var(--font-cond);letter-spacing:.16em;text-transform:uppercase;color:var(--c-muted);margin:4px 0 8px}',
    '.rb-ex-row{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px}.rb-ex-none{color:var(--c-muted);font-size:13px;padding:6px 0}',
    '.rb-exc{flex:0 0 200px;scroll-snap-align:start;display:flex;flex-direction:column;gap:6px;background:var(--c-dark3);border:1px solid var(--c-border);border-radius:var(--radius);padding:6px;color:var(--c-text);font-size:13px;cursor:pointer;text-align:left}',
    '.rb-exc i{display:block;height:96px;border-radius:5px;background:#15171a center/cover no-repeat}.rb-exc span{padding:0 4px 2px}.rb-exc.on{border-color:var(--c-gold);color:var(--c-gold)}.rb-exc.photo span{color:var(--c-muted)}',
    '.rb-mode{cursor:pointer}.rb-mode .rb-mode-go{color:var(--c-muted)}.rb-mode.selected .rb-mode-go{color:var(--c-gold)}',
    '.rb-dz.rb-dz-off{position:absolute!important;left:-99999px!important;top:0;width:900px}',
    '.rb-trim{cursor:pointer}.rb-trim-opts{display:inline-flex;flex-direction:column;align-items:flex-start;gap:8px;margin-top:8px;cursor:default;max-width:100%}',
    '.rb-trim-spots{display:flex;gap:8px;flex-wrap:wrap}.rb-trim-spots button{display:flex;align-items:center;gap:7px;background:var(--c-dark3);border:1px solid var(--c-border);border-radius:999px;padding:6px 13px;color:var(--c-text);font-size:13px;cursor:pointer}',
    '.rb-trim-spots i{width:14px;height:14px;border-radius:4px;border:1.5px solid var(--c-border2,#555);display:inline-block}.rb-trim-spots button.on{border-color:var(--c-gold);color:var(--c-gold)}.rb-trim-spots button.on i{background:var(--c-gold);border-color:var(--c-gold);box-shadow:inset 0 0 0 2px var(--c-dark3)}',
    '.rb-on .seat-preview{display:none!important}',
    '.rb-seat-opts{display:flex;flex-direction:column;align-items:flex-start;gap:10px;margin-top:10px;cursor:default}',
    '.rb-seat-opts:empty{display:none}.rb-seat-opts .seat-color-block{text-align:left;min-width:0;margin:0}.rb-seat-opts .seat-swatch-row{justify-content:flex-start}.rb-seat-opts .seat-color-name{margin-top:4px}',
    '.rb-recs{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0 10px}.rb-recs span{font:600 11px var(--font-cond);letter-spacing:.14em;text-transform:uppercase;color:var(--c-muted);margin-right:4px}',
    '.rb-recs button{display:flex;align-items:center;gap:8px;background:var(--c-dark3);border:1px solid var(--c-border);border-radius:var(--radius);padding:5px 12px 5px 5px;color:var(--c-text);font-size:13px;cursor:pointer}',
    '.rb-recs button.on{border-color:var(--c-gold);color:var(--c-gold)}.rb-recs i{width:54px;height:32px;border-radius:4px;background:#15171a center/cover no-repeat}',
    '.rb-on .thread-photo-preview-wrap{display:none!important}',
    '.rb-wgrp{font:600 11px var(--font-cond);letter-spacing:.16em;text-transform:uppercase;color:var(--c-muted);margin:6px 0 -2px!important}',
    '.rb-on #rod-wrap-options .option-item{align-items:center;gap:10px;padding:7px 10px 7px 7px}',
    '.rb-wth{flex:0 0 64px;width:64px;height:40px;border-radius:5px;background:#15171a center/cover no-repeat;position:relative;cursor:zoom-in;border:1px solid var(--c-border)}',
    '.rb-wth b{position:absolute;right:3px;bottom:2px;font:600 9px var(--font-cond);background:rgba(0,0,0,.65);color:#fff;border-radius:3px;padding:0 4px}',
    '.rb-on #rod-wrap-options .option-item-body{flex:1;min-width:0}',
    '.rb-lb{position:fixed;inset:0;z-index:9999;background:rgba(5,7,9,.92);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:12px;padding:20px}',
    '.rb-lb img{max-width:min(1100px,94vw);max-height:72vh;object-fit:contain;border-radius:8px}',
    '.rb-lb .rb-lbt{color:#e8e4dc;font-size:14px}.rb-lb .rb-lbt span{color:var(--c-muted);margin-left:8px}',
    '.rb-lb button{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.2);color:#fff;border-radius:50%;width:44px;height:44px;font-size:22px;cursor:pointer;position:absolute;top:50%;transform:translateY(-50%)}',
    '.rb-lb .rb-lbp{left:16px}.rb-lb .rb-lbn{right:16px}.rb-lb .rb-lbx{top:22px;right:16px;transform:none}',
    '.rb-dz-load{font-size:13px;color:var(--c-muted);padding:20px 0}',
    '.rb-rg{margin:6px 0 10px;padding:12px 14px;background:var(--c-dark3);border:1px solid var(--c-border);border-radius:var(--radius);display:grid;gap:8px}',
    '.rb-rg-lbl{font-size:12.5px;color:var(--c-muted)}.rb-rg-lbl b{color:var(--c-text);font-weight:600}',
    '.rb-rg-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12.5px;color:var(--c-muted)}',
    '.rb-seg{display:inline-flex;flex-wrap:wrap;gap:0;border:1px solid var(--c-border2);border-radius:8px;overflow:hidden;width:max-content;max-width:100%}',
    '.rb-seg button{background:var(--c-dark2);color:var(--c-muted);border:0;border-right:1px solid var(--c-border);padding:7px 12px;font:600 12px var(--font-cond);letter-spacing:.08em;text-transform:uppercase;cursor:pointer}',
    '.rb-seg button:last-child{border-right:0}.rb-seg button[aria-pressed="true"]{background:var(--c-gold);color:#0a0e12}',
    '.rb-seg.rb-big button{padding:9px 16px}',
    '.rb-rg-tabs{display:flex;align-items:center;gap:12px;flex-wrap:wrap}',
    '.rb-rg-stripbox{flex:1 1 380px;min-width:0}.rb-rg-stripbox .rb-rg-row{margin-top:6px}.rb-rg-top + .rb-rg-lbl{margin-top:12px}.rb-rings button.on{outline:2px solid var(--c-gold);outline-offset:-2px;z-index:2;position:relative}',
    '.rb-rg-top{display:flex;align-items:center;gap:10px 22px;flex-wrap:wrap}.rb-rg-sz{display:flex;align-items:center;gap:10px;color:var(--c-muted);font-size:14px}',
    '.rb-tp{font-family:var(--font-body,inherit);text-transform:none;letter-spacing:0;font-weight:600;font-size:11.5px;color:var(--c-gold-light);margin-left:6px}',
    '.rb-seg button[aria-pressed="true"] .rb-tp{color:#0a0e12}',
    '.rb-rg-price{font-size:13px;color:var(--c-text)}.rb-rg-price b{color:var(--c-gold);font-weight:700}',
    '.rb-chips{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:6px;max-height:236px;overflow:auto;padding-right:2px}',
    '.rb-chips button{display:grid;gap:4px;justify-items:center;padding:6px 4px;background:var(--c-dark2);border:1px solid var(--c-border);border-radius:8px;color:var(--c-text);font-size:11px;line-height:1.2;cursor:pointer}',
    '.rb-chips button img{width:100%;height:34px;object-fit:cover;border-radius:4px;display:block}',
    '.rb-tbs-rf{color:var(--c-gold);font-weight:700;font-size:15px;margin-left:8px;white-space:nowrap}.rb-rg-pl{text-align:center!important}.rb-stripline{justify-content:center!important}.rb-rg-sz3{justify-content:center!important;margin:10px auto 0!important}.rb-rg-stripbox .rb-rg-row{justify-content:center!important;text-align:center!important}.rb-rg-lbl{text-align:center!important}.rb-rg-tabs{justify-content:center!important}.rb-rg-price{width:100%;text-align:center}.rb-rg .rb-chips{grid-template-columns:repeat(auto-fill,minmax(84px,1fr))!important;width:100%!important;box-sizing:border-box!important;max-height:none!important;overflow:visible!important;max-width:560px!important;margin-left:auto!important;margin-right:auto!important}.rb-rg .rb-chips button[data-m]{font-size:12px!important;padding:5px!important}.rb-rg .rb-chips button[data-m] img,.rb-rg .rb-chips button[data-m] .rb-chip-sw{height:34px!important}.rb-rg-top{flex-direction:column!important;align-items:center!important;flex-wrap:nowrap!important}.rb-rg .rb-seg[data-k=piece]{flex-direction:row!important;align-self:center!important;min-width:0!important;max-width:100%!important;margin:0 auto!important}.rb-rg .rb-seg[data-k=piece] button{flex:1 1 0!important;text-align:center!important;border-bottom:0!important;border-right:1px solid var(--c-border)!important;padding:10px 16px!important}.rb-rg .rb-seg[data-k=piece] button:last-child{border-right:0!important}.rb-rg-stripbox{width:100%!important;align-self:stretch!important;flex:0 0 auto!important}.rb-rg-stripbox>.rb-rg-lbl{text-align:center}'+'.rb-rg-used{margin-top:10px;text-align:center}.rb-rg-ul{font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:var(--c-muted);margin-bottom:6px}.rb-rg-uw{display:flex;flex-wrap:wrap;justify-content:center;gap:6px}.rb-rg-uc{display:inline-flex;align-items:baseline;gap:6px;border:1px solid var(--c-border);border-radius:999px;padding:5px 12px;font-size:14px}.rb-rg-uc i{font-style:normal}.rb-rg-uc b{color:var(--c-gold);font-weight:600;font-size:12px}.rb-rg-ut{margin-top:6px;font-size:14px}.rb-rg-ut b{color:var(--c-gold)}'+
    '.rb-chips>.rb-rg-fillrow{grid-column:1/-1;margin:2px 0 4px}.rb-chips>.rb-rg-fillrow button{display:inline-flex;width:auto;font-size:14px;padding:9px 16px;line-height:1.2}',
    '.rb-chips button[aria-pressed="true"]{border-color:var(--c-gold);box-shadow:0 0 0 1px var(--c-gold)}',
    '.rb-rg .rb-seg[data-k=piece]{flex-direction:column;align-self:stretch;min-width:170px}.rb-rg .rb-seg[data-k=piece] button{border-right:0;border-bottom:1px solid var(--c-border);text-align:left;padding:10px 14px}.rb-rg .rb-seg[data-k=piece] button:last-child{border-bottom:0}.rb-rg-top{flex-wrap:nowrap!important;align-items:flex-start!important}@media(max-width:700px){.rb-rg-top{flex-wrap:wrap!important}.rb-rg .rb-seg[data-k=piece]{flex-direction:row;min-width:0}}.rb-strip{overflow-x:auto;padding:2px 0;min-width:0;flex:0 1 auto}.rb-stripline{display:flex;align-items:center;gap:10px}.rb-grow{display:flex;gap:6px;flex:none}.rb-pm{width:44px;height:44px;border-radius:10px;border:1px solid var(--c-gold);background:rgba(201,148,40,.12);color:var(--c-gold);font-size:24px;font-weight:700;line-height:1;cursor:pointer}.rb-pm[data-a=del]{border-color:var(--c-border);background:none;color:var(--c-muted)}.rb-rg-len b{color:var(--c-gold)}',
    '.rb-rings{position:relative;display:flex;height:52px;border-radius:6px;overflow:hidden;box-shadow:0 2px 10px rgba(0,0,0,.45)}',
    '.rb-rings canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}',
    '.rb-rings button{position:relative;height:100%;border:0;padding:0;background:transparent center/cover;cursor:pointer;flex:0 0 auto}',
    '.rb-rings button:hover{box-shadow:inset 0 0 0 2px var(--c-gold)}', '.rb-rings button{touch-action:none}.rb-rings button.rb-drop{box-shadow:inset 0 0 0 3px var(--c-gold);z-index:4}.rb-chips button{touch-action:pan-x}.rb-chips img{-webkit-user-drag:none;user-select:none}.rb-rg-ghost{position:fixed;z-index:9999;pointer-events:none;border-radius:6px;background:center/cover #555;box-shadow:0 6px 18px rgba(0,0,0,.55);outline:2px solid var(--c-gold);opacity:.92}',
    '.rb-rings.flat button{border-right:1px solid rgba(0,0,0,.35)}',
    '.rb-mini{background:var(--c-dark2);border:1px solid var(--c-border2);color:var(--c-text);border-radius:6px;padding:6px 10px;font-size:12px;cursor:pointer}',
    '.rb-rg-prev{display:grid;gap:10px;padding:18px 10px;justify-items:center}',
    '.rb-rg-prow{display:grid;gap:4px;justify-items:center}.rb-rg-plbl{font:600 11px var(--font-cond);letter-spacing:.14em;text-transform:uppercase;color:var(--c-gold)}',
    '.rb-rg-prev .rb-rings button{pointer-events:none}',
    '.rb-bl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}',
    '.rb-bl{aspect-ratio:1/1;display:flex;flex-direction:column;align-items:flex-start;gap:6px;text-align:left;padding:14px;background:var(--c-dark3);border:1px solid var(--c-border);border-radius:var(--radius-md);color:var(--c-text);cursor:pointer;overflow:hidden;transition:border-color .15s,background .15s}',
    '.rb-bl:hover{border-color:var(--c-border2)}.rb-bl.selected{border-color:var(--c-gold);background:rgba(201,148,26,.07);box-shadow:0 0 0 1px var(--c-gold)}',
    '.rb-bl-name{font-family:var(--font-cond);font-size:16px;font-weight:600;letter-spacing:.03em;line-height:1.15}',
    '.rb-bl-usa{font-family:var(--font-cond);font-size:10px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--c-teal-light)}',
    '.rb-bl-desc{font-size:11.5px;line-height:1.45;color:var(--c-muted);display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;flex:0 0 auto}',
    '.rb-bl .rb-bl-desc{-webkit-line-clamp:3}.rb-t1 .rb-bl-desc{-webkit-line-clamp:2}.rb-t2 .rb-bl-desc,.rb-t3 .rb-bl-desc{-webkit-line-clamp:1}',
    '.rb-bl-more{align-self:flex-start;background:none;border:0;padding:0;margin-top:-2px;color:var(--c-gold);font-family:var(--font-cond);font-size:11px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;cursor:pointer}',
    '.rb-bl-more:hover{text-decoration:underline}',
    '.rb-bl.open{aspect-ratio:auto;min-height:0}.rb-bl.open .rb-bl-desc{display:block!important;-webkit-line-clamp:unset!important;overflow:visible}',
    '.rb-bl-foot{margin-top:auto;width:100%;display:flex;justify-content:space-between;align-items:flex-end;gap:6px}',
    '.rb-bl-len{font-size:11px;color:var(--c-muted);line-height:1.3}.rb-bl.selected .rb-bl-len{color:var(--c-text)}',
    '.rb-bl-price{font-family:var(--font-cond);font-size:17px;font-weight:600;color:var(--c-gold);white-space:nowrap}',
    '.rb-bl-orig{font-size:12px;color:var(--c-muted);text-decoration:line-through;margin-right:4px}',
    '.rb-bl-var{grid-column:1/-1;position:relative;margin-top:2px;background:var(--c-dark3);border:1px solid var(--c-gold);border-radius:var(--radius-md);padding:10px 4px 4px;animation:rbpop .25s ease}',
    '.rb-bl-var::before{content:"";position:absolute;top:-9px;left:var(--caret,24px);border:9px solid transparent;border-top:0;border-bottom-color:var(--c-gold)}',
    '.rb-bl-var::after{content:"";position:absolute;top:-7px;left:calc(var(--caret,24px) + 1px);border:8px solid transparent;border-top:0;border-bottom-color:var(--c-dark3)}',
    '@keyframes rbpop{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}',
    '.rb-bl-var-h{font-family:var(--font-cond);font-size:11px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:var(--c-gold);padding:2px 12px 4px}',
    '@media (max-width:560px){.rb-bl-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.rb-bl{padding:11px}.rb-bl .rb-bl-desc{-webkit-line-clamp:2}.rb-bl.rb-t1 .rb-bl-desc{-webkit-line-clamp:1}.rb-bl.rb-t2 .rb-bl-desc,.rb-bl.rb-t3 .rb-bl-desc{display:none}}',
    '.rb-on .guide-preview{display:none!important}',
    '.rb-gd-group{margin-bottom:16px}.rb-gd-head{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:8px}',
    '.rb-gd-head b{font-family:var(--font-cond);font-size:13px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:var(--c-gold)}.rb-gd-head span{font-size:12.5px;color:var(--c-muted)}',
    '.rb-gd-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}',
    '.rb-gd{display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:11px 12px;background:var(--c-dark3);border:1px solid var(--c-border);border-radius:var(--radius-md);color:var(--c-text);cursor:pointer;text-align:left;transition:border-color .15s,background .15s}',
    '.rb-gd:hover{border-color:var(--c-border2)}.rb-gd.selected{border-color:var(--c-gold);background:rgba(201,148,26,.07);box-shadow:0 0 0 1px var(--c-gold)}',
    '.rb-gd-name{font-family:var(--font-cond);font-size:14.5px;font-weight:600;letter-spacing:.03em}.rb-gd-price{font-family:var(--font-cond);font-size:13px;font-weight:600;color:var(--c-gold)}',
    '.rb-gd-det{margin-top:10px;padding:12px 14px;background:var(--c-dark3);border:1px solid var(--c-gold);border-radius:var(--radius-md);display:grid;gap:10px}',
    '.rb-gd-det-h{font-family:var(--font-cond);font-size:15px;font-weight:600}.rb-gd-det-h span{color:var(--c-gold);margin-left:6px}',
    '.rb-gd-desc{font-size:12.5px;line-height:1.5;color:var(--c-muted)}',
    '.rb-gd-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.rb-gd-k{font:600 10.5px var(--font-cond);letter-spacing:.16em;text-transform:uppercase;color:var(--c-muted);min-width:112px}',
    '.rb-gd-v{font-size:12.5px;color:var(--c-text)}',
    '.rb-gd-sw{display:flex;gap:6px}.rb-gd-sw button{width:26px;height:26px;border-radius:50%;border:2px solid var(--c-border2);cursor:pointer;padding:0}.rb-gd-sw button.on{border-color:var(--c-gold);box-shadow:0 0 0 2px rgba(201,148,26,.35)}',
    '.rb-gd-tips{display:flex;gap:6px;flex-wrap:wrap}.rb-gd-tips button{display:inline-flex;align-items:center;gap:7px;padding:7px 11px;background:var(--c-dark2);border:1px solid var(--c-border2);border-radius:999px;color:var(--c-text);font-size:12.5px;cursor:pointer}',
    '.rb-gd-tips button b{color:var(--c-gold);font-weight:600}.rb-gd-tips button.on{border-color:var(--c-gold);background:rgba(201,148,26,.1)}',
    '.rb-gd-box{width:13px;height:13px;border-radius:3px;border:1.5px solid var(--c-muted);display:inline-block;position:relative}.rb-gd-tips button.on .rb-gd-box{border-color:var(--c-gold);background:var(--c-gold)}',
    '.rb-gd-tips button.on .rb-gd-box::after{content:"";position:absolute;left:3px;top:0;width:4px;height:8px;border:solid #0a0e12;border-width:0 2px 2px 0;transform:rotate(45deg)}',
    '@keyframes rbflash{0%,60%{box-shadow:0 0 0 2px var(--c-gold)}100%{box-shadow:0 0 0 2px transparent}}'
  ].join('\n');
  document.head.appendChild(el('style', null, css));

  // ───────────────────────── steps ─────────────────────────
  // an accessory group, lifted out of "Accessories / Upgrades" into its own card
  function accCard(markerId, title, key) {
    var m = $(markerId), g = m && m.closest('.acc-group'); if (!g) return null;
    var card = el('div', 'cfg-section rb-acc');
    card.dataset.rb = key;
    card.innerHTML = '<div class="cfg-section-head rb-static"><div class="cfg-section-head-left"><span class="cfg-section-label">' + title +
      '</span><span class="cfg-section-chosen rb-optional">Optional</span></div></div><div class="cfg-section-body open"></div>';
    var lbl = g.querySelector('.acc-group-label'); if (lbl) lbl.style.display = 'none';
    g.style.cssText = 'margin:0;padding:0;border:0';
    card.lastChild.appendChild(g);
    return card;
  }
  S.performanceOnly = false;   // a saved cart from the old Performance Only mode opens as a normal build

  var STEPS = [
    { title: 'Blank', sub: 'Pick the blank, then its length and power.', view: 'all',
      parts: [secOf('sec-blank')] },
    { title: 'Grips', sub: 'The grips, plus heat shrink if you want it.', view: 'handle',
      parts: [secOf('sec-grip'), accCard('acc-heatshrink-options', 'Heat Shrink', 'heatshrink')] },
    { title: 'Butt', sub: 'The butt cap or gimbal at the end of the rod.', view: 'butt',
      parts: [secOf('sec-butt')] },
    { title: 'Reel <em>Seat</em>', tab: 'Reel Seat', sub: 'The reel seat and its color.', view: 'seat',
      parts: [secOf('sec-seat')] },
    { title: 'Wrap', sub: 'Pick any wrap style you want, customize your own, choose from our presets, or let us come up with the design.', view: 'wrap',
      parts: [secOf('sec-wrap-color'), secOf('sec-rod-wraps'), secOf('sec-split-wrap')] },
    { skip: function () { return S.wrapId === 'trim-band' || S.wrapMode === 'random' || trimTabSkip(); }, title: 'Trim Bands', sub: 'The bands at both ends of the wrap that hold the thread down.', view: 'trim', parts: [tbBox()] },
    { title: 'Guides', sub: 'Frame, ring material and frame color.', view: 'guides',
      parts: [secOf('sec-guides')] },
    { title: 'Guide <em>Wraps</em>', tab: 'Guide Wraps', sub: 'How each guide is wrapped onto the blank.', view: 'guides',
      parts: [secOf('sec-guide-wraps')] },
    { title: 'Additions', sub: 'Trim rings, a hook keeper and decals. All optional.', view: 'grips',
      parts: [accCard('acc-trim-options', 'Trim Rings', 'trim'), accCard('acc-hookkeeper-options', 'Hook Keeper', 'hookkeeper'), accCard('acc-decal-count', 'Decals', 'decals')] },
    // the last step: everything picked, the total, Add to Cart
    { title: 'Your <em>Build</em>', tab: 'Your Build', sub: 'Everything you picked, with the total. Tap a step above to change anything.', view: 'all', last: true,
      parts: [(function () { var sb = document.querySelector('.config-sidebar'); if (!sb) return null; var w = el('div', 'rb-build'); w.appendChild(sb); return w; })()] }
  ];
  STEPS.forEach(function (s) { s.parts = s.parts.filter(Boolean); });
  STEPS = STEPS.filter(function (s) { return s.parts.length; });
  if (STEPS.length < 2) return;

  // section headers stop being accordions: everything in a step is open
  var VIEW_OF = { 'sec-blank': 'all', 'sec-grip': 'handle', 'sec-seat': 'seat', 'sec-butt': 'butt', 'sec-guides': 'guides',
    'sec-wrap-color': 'wrap', 'sec-rod-wraps': 'wrap', 'sec-split-wrap': 'handle', 'sec-guide-wraps': 'guides' };
  [].forEach.call(col.querySelectorAll('.cfg-section'), function (sec) {
    var head = sec.querySelector('.cfg-section-head'), body = sec.querySelector('.cfg-section-body'), lbl = sec.querySelector('.cfg-section-label');
    if (lbl) lbl.textContent = lbl.textContent.replace(/^\s*\d+\s*[—–-]\s*/, '');
    if (!head || !body || sec.classList.contains('rb-acc')) return;
    if (body.id === 'sec-split-wrap') {   // the one optional section: tap to add, tap again to take it off
      if (S.splitWrapId) { body.classList.add('open'); var ch = $('chev-split-wrap'); if (ch) ch.classList.add('open'); }
      return;
    }
    head.removeAttribute('onclick'); head.classList.add('rb-static'); body.classList.add('open');
  });
  var _toggle = window.toggleSection;
  if (typeof _toggle === 'function') window.toggleSection = function (id) {
    _toggle(id);
    if (id === 'sec-split-wrap' && !$(id).classList.contains('open') && S.splitWrapId) {
      S.splitWrapId = null; call('renderSplitWrapOptions'); updateAll();
    }
  };
  var splitChosen = $('chosen-split-wrap');

  var accSec = secOf('sec-accessories'); if (accSec) accSec.style.display = 'none';

  var top = el('div', 'rb-top');
  var stage = el('div', 'rb-stage', '<button type="button" class="rb-hide">Hide 3D rod</button>');
  var showBtn = el('button', 'rb-show', 'Show 3D rod'); showBtn.type = 'button';
  var approx = el('div', 'rb-approx'); approx.hidden = true;
  var tabs = el('div', 'rb-tabs'); tabs.setAttribute('role', 'tablist');
  top.appendChild(stage); top.appendChild(showBtn); top.appendChild(approx); top.appendChild(tabs);
  var panels = el('div', 'rb-panels');
  STEPS.forEach(function (s, i) {
    var t = el('button', 'rb-tab', '<span class="rb-n">' + (i + 1) + '</span><span class="rb-t">' + (s.tab || s.title) + '</span>');
    t.type = 'button'; t.setAttribute('role', 'tab'); t.onclick = function () { go(i, true); }; tabs.appendChild(t); s.tabEl = t;
    var p = el('div', 'rb-step');
    p.appendChild(el('h2', 'rb-step-title', s.title)); p.appendChild(el('div', 'rb-step-sub', s.sub));
    s.parts.forEach(function (x) { p.appendChild(x); });
    var nav = el('div', 'rb-nav'), next = STEPS[i + 1];
    if (i) { var b = el('button', 'btn btn-outline rb-back', '← Back'); b.type = 'button'; b.onclick = function () { go(stepBy(i, -1), true); }; nav.appendChild(b); }
    if (next) { var n = el('button', 'btn btn-primary rb-next', 'Next: ' + (next.tab || next.title) + ' →'); n.type = 'button';
      n.onclick = function () { go(stepBy(i, 1), true); }; nav.appendChild(n); s.nextEl = n; }
    if (s.last) p.classList.add('rb-step-last');
    p.appendChild(nav); panels.appendChild(p); s.panel = p;
  });
  col.insertBefore(panels, col.firstChild); col.insertBefore(top, panels);
  // Start over: the build is saved across refreshes, so this clears it (tap twice)
  var reset = el('div', 'rb-reset', '<button type="button">↺ Start over</button>'); var rhost = document.getElementById('rod-frame') || document.querySelector('iframe[src*="rod.html"]'); rhost = rhost && (rhost.closest('.rb-rod, .rod-viewer, section') || rhost.parentNode); if (rhost && rhost.parentNode) rhost.parentNode.insertBefore(reset, rhost); else top.parentNode.insertBefore(reset, top);   // at the top, above the 3D rod
  (function () { var rb = reset.firstChild, armed = null;
    rb.onclick = function () { if (!armed) { rb.textContent = 'Tap again to clear your whole build'; rb.classList.add('on'); armed = setTimeout(function () { armed = null; rb.textContent = '↺ Start over'; rb.classList.remove('on'); }, 4000); return; }
      try { draftOk = false; localStorage.removeItem('sfswDraft:' + location.pathname); } catch (e) {} location.href = location.pathname; }; })();
  layout.classList.add('rb-on'); document.documentElement.classList.add('rb-page');

  // ── Wrap location: Main (above the fore grip), Split (between the rear grips) or Both (the same wrap again, or a different one) ──
  var tbPairShown = null;
  function splitTB() { var lc = wrapLoc(); return S.wrapId === 'trim-band' && !!call('isSplitGrip') && S.wrapMode !== 'random' && (lc === 'split' || (lc === 'both' && S.splitSame !== false)); }   // the Trim Band on the split: only when the split is wrapped (Split, or Both with the same wrap)   // the Trim Band on the split (with split grips it always goes there too, unless the split has a different wrap)
  function pairFee() { return 0; }   // the Trim Band on the split: one at each end, no extra charge   // one against each grip: +$25
  function wrapLoc() { return call('isSplitGrip') ? (S.wrapLoc || 'main') : 'main'; }
  var locBar = (function () {
    var ws = STEPS.find(function (x) { return x.view === 'wrap' && /^Wrap$/.test(x.tab || x.title); }); if (!ws) return null;
    var b = el('div', 'rb-loc', '<div class="rb-loc-row"><span class="rb-loc-l">Wrap location</span><div class="rb-seg" data-g="loc"><button type="button" data-v="main">Main</button><button type="button" data-v="split">Split</button><button type="button" data-v="both">Both <small>+$50</small></button></div><small class="rb-loc-n"></small></div>' +
      '<div class="rb-loc-row rb-loc-both"><span class="rb-loc-l">Split wrap</span><div class="rb-seg" data-g="same"><button type="button" data-v="same">Same as main <small class="rb-loc-p"></small></button><button type="button" data-v="diff">Different wrap</button></div></div>' +
      '<div class="rb-loc-row rb-loc-edit"><span class="rb-loc-l">Designing</span><div class="rb-seg" data-g="slot"><button type="button" data-v="main">Main wrap</button><button type="button" data-v="split">Split wrap</button></div><small class="rb-loc-n">tap to switch between the two</small></div>' +
      '<div class="rb-loc-row rb-loc-pair"><span class="rb-loc-l">Trim band on split</span><div class="rb-seg" data-g="pair"><button type="button" data-v="center">1 in the center</button><button type="button" data-v="sides">1 on each side <small>+$25</small></button></div></div>');
    var sub = ws.panel.querySelector('.rb-step-sub'); sub.parentNode.insertBefore(b, sub.nextSibling);
    b.addEventListener('click', function (e) { var x = e.target.closest('button[data-v]'); if (!x) return; var g = x.parentNode.dataset.g;
      if (g === 'slot') { slotSwap(x.dataset.v); lastView = null; view('wrap'); return; }
      if (g === 'loc') S.wrapLoc = x.dataset.v;
      else if (g === 'pair') S.splitPair = x.dataset.v === 'sides';
      else S.splitSame = x.dataset.v === 'same';
      S.splitWrapId = null;
      if (!slotDiff() && S.wrapSlot === 'split') { slotSwap('main'); }   // only one wrap to design again: back to the main one
      else if (slotDiff() && !S.splitDesign && S.wrapSlot !== 'split') S.splitDesign = slotGet();   // the split starts as a copy of the main wrap; the main wrap is kept as is
      lastView = null; view('wrap'); updateAll(); });
    return b; })();
  function locSync() { if (!locBar) return; var on = !!call('isSplitGrip'), lc = wrapLoc(), same = S.splitSame !== false;
    locBar.style.display = on ? '' : 'none';
    [].forEach.call(locBar.querySelectorAll('[data-g="loc"] button'), function (x) { x.classList.toggle('on', x.dataset.v === lc); });
    [].forEach.call(locBar.querySelectorAll('[data-g="same"] button'), function (x) { x.classList.toggle('on', (x.dataset.v === 'same') === same); });
    locBar.querySelector('.rb-loc-both').style.display = lc === 'both' ? '' : 'none';
    locBar.querySelector('.rb-loc-pair').style.display = 'none';   // the split's band choice lives in the Trim Band designer now
    if (tbsWrapBox && tbPairShown !== splitTB()) { tbPairShown = splitTB(); try { var kb = tbsBox; tbsBox = tbsWrapBox; tbsRender(); tbsBox = kb; } catch (e) {} }
    [].forEach.call(locBar.querySelectorAll('[data-g="pair"] button'), function (x) { x.classList.toggle('on', (x.dataset.v === 'sides') === !!S.splitPair); });
    locBar.querySelector('.rb-loc-n').textContent = lc === 'split' ? 'between the rear grips · sized to fit the split' : lc === 'both' ? 'above the fore grip and on the split' : 'above the fore grip';
    if (lc === 'both' && same && S.wrapId) S.splitWrapId = S.wrapId;   // the same wrap again: priced as that wrap's split wrap
    var opt = (val('SPLIT_WRAP_OPTIONS') || []).find(function (o) { return o.id === S.wrapId; }), pr = locBar.querySelector('.rb-loc-p'); if (pr) pr.textContent = opt && opt.price > 50 ? '+$' + (opt.price - 50) : '';   // Both is +$50; a pricier wrap type adds its own upcharge here
    var sw = $('split-wrap-cfg-section'); if (sw && on) sw.style.display = 'none';   // a different split wrap is designed right here (Designing: Split wrap)
    if (lc === 'both' && !same) S.splitWrapId = null;   // priced below, from the split wrap's own design
    locBar.querySelector('.rb-loc-edit').style.display = slotDiff() ? '' : 'none';
    [].forEach.call(locBar.querySelectorAll('[data-g="slot"] button'), function (x) { x.classList.toggle('on', x.dataset.v === (S.wrapSlot || 'main')); });
    document.documentElement.classList.toggle('rb-loc-split', lc === 'split' || (slotDiff() && S.wrapSlot === 'split')); }
  // ── Both + Different wrap: two wraps, each designed on its own; the one not on screen waits in S.mainDesign / S.splitDesign ──
  var SLOT_KEYS = ['wrapId', 'wrapMode', 'customDesign', 'mainIdx', 'supportIdxs', 'wrapUserSelected', 'wrapPhotoIdx', 'abaloneColorIdx', 'dragonAx', 'bcScale', 'abTrim', 'under', 'wrapLen'];
  function slotDiff() { return wrapLoc() === 'both' && S.splitSame === false; }
  function slotGet() { var o = {}; SLOT_KEYS.forEach(function (k) { o[k] = S[k] === undefined ? undefined : JSON.parse(JSON.stringify(S[k] === undefined ? null : S[k])); }); return o; }
  function slotPut(o) { SLOT_KEYS.forEach(function (k) { if (o && k in o) S[k] = o[k] === undefined ? undefined : JSON.parse(JSON.stringify(o[k])); }); }
  function withSlot(o, slot, fn) { var keep = slotGet(), ws = S.wrapSlot; slotPut(o); S.wrapSlot = slot; try { return fn(); } finally { slotPut(keep); S.wrapSlot = ws; } }
  function otherSlot() { return S.wrapSlot === 'split' ? S.mainDesign : S.splitDesign; }
  function slotSwap(to) { to = to === 'split' ? 'split' : 'main'; if ((S.wrapSlot || 'main') === to) { locSync(); return; }
    try { if (dzBusy) { var w0 = dw(); if (w0 && w0.wlCapture) readDesign(); } } catch (e) {}
    var here = slotGet(), there = (to === 'split' ? S.splitDesign : S.mainDesign) || here;
    if (to === 'split') S.mainDesign = here; else S.splitDesign = here;
    slotPut(there); S.wrapSlot = to; lastMain = null; modeWrap = S.wrapId;   // (the wrap list sees no 'new wrap picked')
    call('renderWraps'); renderModes(); updTop();
    if (S.customDesign && S.customDesign.setup && S.customDesign.sfsw && S.wrapMode === 'build') toDesigner(S.wrapId, S.customDesign); else toDesigner(S.wrapId);
    updateAll(); }
  // ── grip lengths on the Split cork and Split foam grips: split pieces 2 or 2.5 in (included); fore grip 2 or 2.5 in (included), 3.5 in +$5 or 5 in +$10 ──
  var GS_FORE = [[1.5, 0], [2, 0], [2.5, 0], [3.5, 5], [5, 10]];   // 1.5 in: foam grips only
  function gsOn() { var g = call('getGrip') || {}; return /^(cork|eva)-(split|full)$/.test(g.id || ''); }   // full grips get the fore grip sizes too
  function gsFull() { return /-full$/.test(((call('getGrip') || {}).id) || ''); }
  function gsSplit() { return S.gSplit === 2.5 ? 2.5 : S.gSplit === 1.5 && gsEva() ? 1.5 : 2; }
  function gsFore() { return S.gFore === 2.5 || S.gFore === 3.5 || S.gFore === 5 || (S.gFore === 1.5 && gsEva()) ? S.gFore : 2; }   // starts at 2 in
  function gsEva() { return /^eva-/.test(((call('getGrip') || {}).id) || ''); }   // foam: every fore grip length included
  function gsFee() { if (!gsOn() || gsEva()) return 0; var f = GS_FORE.find(function (x) { return x[0] === gsFore(); }); return f ? f[1] : 0; }
  var gsBox = (function () { var sec = $('sec-grip'); if (!sec) return null;
    var b = el('div', 'rb-loc rb-gs', '<div class="rb-loc-row rb-gs-fore"><span class="rb-loc-l">Fore grip</span><div class="rb-seg" data-g="fore">' + GS_FORE.map(function (x) { return '<button type="button" data-v="' + x[0] + '">' + x[0] + ' in' + (x[1] ? ' <small>+$' + x[1] + '</small>' : '') + '</button>'; }).join('') + '</div><small class="rb-loc-n">2 and 2.5 in included</small></div>' +
      '<div class="rb-loc-row rb-gs-split"><span class="rb-loc-l">Split pieces</span><div class="rb-seg" data-g="split"><button type="button" data-v="1.5">1.5 in</button><button type="button" data-v="2">2 in</button><button type="button" data-v="2.5">2.5 in</button></div><small class="rb-loc-n">butt and rear pieces · included</small></div>');   // fore grip first, then the split pieces
    sec.appendChild(b); S.gsOpen = false;
    var pg0 = window.pickGrip; if (typeof pg0 === 'function') window.pickGrip = function (id) { var cur = (call('getGrip') || {}).id;
      if (id === cur) { S.gsOpen = !S.gsOpen; gsSync(); return; }   // the picked grip again: open / close its lengths
      S.gsOpen = true; var r = pg0.apply(this, arguments); try { gsSync(); } catch (e) {} return r; };
    b.addEventListener('click', function (e) { var x = e.target.closest('button[data-v]'); if (!x) return; if (x.parentNode.dataset.g === 'split') S.gSplit = +x.dataset.v; else S.gFore = +x.dataset.v; view('handle'); updateAll(); });
    return b; })();
  function gsSync() { if (!gsBox) return; gsBox.style.display = gsOn() && S.gsOpen ? '' : 'none';   /* the grip lengths box starts closed; tapping the picked grip opens / closes it */
    try { var sg = $('sec-grip') && $('sec-grip').querySelector('.option-item.selected'); if (sg) sg.classList.toggle('rb-gs-open', gsOn() && !!S.gsOpen); } catch (e) {} gsBox.querySelector('.rb-gs-split').style.display = gsFull() ? 'none' : '';
    var selG = $('sec-grip') && $('sec-grip').querySelector('.option-item.selected'); if (gsOn() && selG && gsBox.parentNode !== selG.parentNode) selG.parentNode.insertBefore(gsBox, selG.nextSibling); try { rowPlace(); } catch (e) {}   // opens right under the picked grip
    [].forEach.call(gsBox.querySelectorAll('button[data-v="1.5"]'), function (x) { x.style.display = gsEva() ? '' : 'none'; });   // 1.5 in: foam grips only
    [].forEach.call(gsBox.querySelectorAll('[data-g="split"] button'), function (x) { x.classList.toggle('on', +x.dataset.v === gsSplit()); });
    [].forEach.call(gsBox.querySelectorAll('[data-g="fore"] button'), function (x) { x.classList.toggle('on', +x.dataset.v === gsFore()); var sm = x.querySelector('small'); if (sm) sm.style.display = gsEva() ? 'none' : ''; });
    var fn = gsBox.querySelector('.rb-gs-fore .rb-loc-n'); if (fn) fn.textContent = gsEva() ? 'all lengths included' : '2 and 2.5 in included'; }
  // ── Decals: SFSW's own fish silhouettes, custom text, or "other" (describe it / upload a photo); white, black or gold; shown on the 3D rod ──
  var FISH = { 'snook-line': ['Snook'], snook: ['Snook Silhouette'], tarpon: ['Tarpon'], mahi: ['Mahi'], 'mahi-jump': ['Jumping Mahi'], tuna: ['Yellowfin Tuna'], kingfish: ['Kingfish'], wahoo: ['Wahoo'], snapper: ['Snapper'], 'snapper-red': ['Snapper Silhouette'], grouper: ['Grouper'] };   // Brett's decals (licensed), white masks in preview/decals, all facing right (toward the tip)
  var DIMG = {}; Object.keys(FISH).forEach(function (k) { FISH[k][1] = '../preview/decals/' + k + '.png'; var im = new Image(); im.onload = function () { dcCache = {}; try { sync(); } catch (e) {} }; im.src = FISH[k][1]; DIMG[k] = im; });
  var DC_COL = { white: ['White', '#f2f2f0'], black: ['Black', '#141414'], gold: ['Gold', '#c9a227'] };
  function dcPlaces() { var a = [['above', 'Above the main wrap']]; if (S.wrapId === 'trim-band' && wrapLoc() !== 'split') a.push(['trim', 'Over the trim band wrap']);
    if (call('isSplitGrip')) a.push(['split-c', 'Split · center'], ['split-b', 'Split · butt side'], ['split-r', 'Split · reel side']); return a; }
  function dcName(d) { return d.k === 'text' ? 'Custom text' : d.k === 'other' ? 'Other decal' : (FISH[d.k] || [d.k])[0]; }
  function dcList() { if (!Array.isArray(S.decals)) S.decals = []; return S.decals; }
  // one decal as a picture in its color (height px); returns a canvas
  function dcInk(d, hp) { var col = (DC_COL[d.c] || DC_COL.white)[1], c = document.createElement('canvas'), x = c.getContext('2d');
    if (FISH[d.k]) { var fi = DIMG[d.k]; c.height = hp; if (!fi || !fi.complete || !fi.naturalWidth) { c.width = hp * 3; return c; }
      c.width = Math.round(fi.naturalWidth * hp / fi.naturalHeight); x.drawImage(fi, 0, 0, c.width, hp);   /* the art already faces the tip */ x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, hp); return c; }
    if (d.k === 'text') { var ls = (d.lines || ['']).map(function (t) { return String(t || '').trim(); }).filter(Boolean); if (!ls.length) ls = ['Your text'];
      var lh = hp / ls.length, f = '800 ' + Math.round(lh * 0.82) + 'px "Arial Black", Arial, Helvetica, sans-serif'; x.font = f;
      var w = Math.max.apply(null, ls.map(function (t) { return x.measureText(t).width; })); c.width = Math.ceil(w + 4); c.height = hp; x.font = f; x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle';
      ls.forEach(function (t, i) { x.fillText(t, c.width / 2, lh * (i + 0.5)); }); return c; }
    if (d.k === 'other' && d.img && d.__im && d.__im.complete && d.__im.naturalWidth) { var im = d.__im, k = hp / im.naturalHeight; c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = hp;
      x.drawImage(im, 0, 0, c.width, c.height); var D = x.getImageData(0, 0, c.width, c.height), a = D.data, W = c.width, H = c.height;
      var bg = [0, 0, 0], n = 0; for (var i = 0; i < W; i++) [0, H - 1].forEach(function (y) { var o = (y * W + i) * 4; bg[0] += a[o]; bg[1] += a[o + 1]; bg[2] += a[o + 2]; n++; });
      bg = bg.map(function (v) { return v / n; }); var rgb = [parseInt(col.slice(1, 3), 16), parseInt(col.slice(3, 5), 16), parseInt(col.slice(5, 7), 16)];
      for (var o = 0; o < a.length; o += 4) { var dd = Math.abs(a[o] - bg[0]) + Math.abs(a[o + 1] - bg[1]) + Math.abs(a[o + 2] - bg[2]), on = a[o + 3] > 40 && dd > 150; a[o] = rgb[0]; a[o + 1] = rgb[1]; a[o + 2] = rgb[2]; a[o + 3] = on ? 255 : 0; }
      x.putImageData(D, 0, 0); return c; }
    c.width = Math.round(hp * 3.2); c.height = hp; x.font = 'bold ' + Math.round(hp * 0.42) + 'px Arial, sans-serif'; x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('CUSTOM DECAL', c.width / 2, hp / 2); return c; }
  // the decals at each spot, side by side, as one picture for the 3D rod
  var dcCache = {};
  function dcStrips() { var L = dcList(); if (!L.length) return null; var PPI = 360, out = [], by = {};
    L.forEach(function (d) { var at = d.at || 'above'; if (!dcPlaces().some(function (p) { return p[0] === at; })) at = 'above'; at += '|' + (d.side === 'bottom' ? 'bottom' : 'top'); (by[at] = by[at] || []).push(d); });
    Object.keys(by).forEach(function (at) { var key = at + '|' + JSON.stringify(by[at].map(function (d) { return [d.k, d.c, d.lines, d.img ? d.img.length + d.img.slice(-24) : 0, !!(d.__im && d.__im.complete)]; }));
      if (dcCache[at] && dcCache[at].key === key) { out.push(dcCache[at].v); return; }
      var hIn = 0.3, gap = Math.round(0.35 * PPI), inks = by[at].map(function (d) { var fi = FISH[d.k] && DIMG[d.k], asp = fi && fi.naturalWidth ? fi.naturalWidth / fi.naturalHeight : 3; return dcInk(d, Math.round((FISH[d.k] ? Math.min(0.85, Math.max(0.3, 1.55 / asp)) : d.k === 'text' ? Math.min(0.75, 0.3 * Math.max(1, (d.lines || []).filter(Boolean).length)) : hIn) * PPI)); });
      var H = Math.max.apply(null, inks.map(function (c) { return c.height; })), W = inks.reduce(function (a, c) { return a + c.width; }, 0) + gap * (inks.length - 1);
      var cv = document.createElement('canvas'); cv.width = Math.max(1, W); cv.height = H; var x = cv.getContext('2d'), px = 0;
      inks.forEach(function (c) { x.drawImage(c, px, (H - c.height) / 2); px += c.width + gap; });
      var v = { at: at.split('|')[0], side: at.split('|')[1], url: cv.toDataURL('image/png'), len: +(W / PPI).toFixed(3), h: +(H / PPI).toFixed(3) }; dcCache[at] = { key: key, v: v }; out.push(v); });
    return out; }
  // the Decals card: a list, a picker, color and placement for each
  var dcBox = (function () { var m = $('acc-decal-count'), g = m && m.closest('.acc-group'); if (!g) return null;
    var row = g.querySelector('.acc-stepper-row'); if (row) row.style.display = 'none';
    var desc = g.querySelector('.acc-group-desc'); if (desc) desc.textContent = 'First decal +$5, each one after +$10. Pick one of our fish, make your own text, or describe / upload what you want. White, black or gold.';
    var b = el('div', 'dc-box', ''); g.appendChild(b); return b; })();
  function dcThumb(k) { return '<span class="dc-im" style="-webkit-mask-image:url(' + FISH[k][1] + ');mask-image:url(' + FISH[k][1] + ')"></span>'; }
  var dcAct = 0;   // the decal whose design the grid sets
  function dcRender() { if (!dcBox) return; var L = dcList(), P = dcPlaces(); if (dcAct >= L.length) dcAct = L.length - 1; if (dcAct < 0) dcAct = 0;
    dcBox.innerHTML = L.map(function (d, i) {
      var body = d.k === 'text' ? '<div class="dc-lines">' + (d.lines && d.lines.length ? d.lines : ['']).map(function (t, j) { return '<input type="text" maxlength="30" data-i="' + i + '" data-l="' + j + '" value="' + String(t || '').replace(/"/g, '&quot;') + '" placeholder="Line ' + (j + 1) + '">'; }).join('') +
          ((d.lines || []).length < 3 ? '<button type="button" class="dc-mini" data-act="line" data-i="' + i + '">+ Add a line underneath</button>' : '') + '</div>'
        : d.k === 'other' ? '<textarea data-i="' + i + '" data-f="desc" rows="2" placeholder="Describe the decal you want">' + String(d.desc || '').replace(/</g, '&lt;') + '</textarea><label class="dc-mini dc-up">' + (d.img ? 'Change photo' : 'Upload a photo') + '<input type="file" accept="image/*" data-i="' + i + '" hidden></label>' + (d.img ? '<img class="dc-ph" src="' + d.img + '" alt="">' : '') : '';
      var seg = function (f, opts, cur) { return opts.map(function (o) { return '<button type="button" class="dc-s' + (cur === o[0] ? ' on' : '') + '" data-act="set" data-f="' + f + '" data-v="' + o[0] + '" data-i="' + i + '">' + o[1] + '</button>'; }).join(''); };
      var head = '<div class="dc-hd2" data-act="pick" data-i="' + i + '"><div class="dc-th" style="color:' + (DC_COL[d.c] || DC_COL.white)[1] + '">' + (FISH[d.k] ? dcThumb(d.k) : d.k === 'text' ? '<b>Aa</b>' : '<b>?</b>') + '</div><b class="dc-nm">Decal ' + (i + 1) + ' · ' + dcName(d) + '</b>' + (i === dcAct ? '' : '<small class="dc-sum">' + (DC_COL[d.c] || DC_COL.white)[0] + ' · ' + ((P.find(function (p) { return p[0] === (d.at || 'above'); }) || P[0])[1]) + ' · ' + (d.side === 'bottom' ? 'bottom' : 'top') + ' · tap to edit</small>') + '<button type="button" class="dc-x" data-act="del" data-i="' + i + '" aria-label="Remove">✕</button></div>';
      if (i !== dcAct) return '<div class="dc-item">' + head + '</div>';
      return '<div class="dc-item act">' + head +
        '<div class="dc-pick"><p class="dc-pick-h">Tap a design to try it</p>' + Object.keys(FISH).map(function (k) { return '<button type="button" class="' + (d.k === k ? 'on' : '') + '" data-act="kind" data-k="' + k + '">' + dcThumb(k) + '<span>' + FISH[k][0] + '</span></button>'; }).join('') +
          '<button type="button" class="' + (d.k === 'text' ? 'on' : '') + '" data-act="kind" data-k="text"><b class="dc-big">Aa</b><span>Custom text</span></button><button type="button" class="' + (d.k === 'other' ? 'on' : '') + '" data-act="kind" data-k="other"><b class="dc-big">?</b><span>Other · describe or upload</span></button></div>' +
        '<div class="dc-main">' + body +
        '<div class="dc-row"><span>Color</span>' + Object.keys(DC_COL).map(function (c) { return '<button type="button" class="dc-c' + (d.c === c ? ' on' : '') + '" data-act="col" data-c="' + c + '" data-i="' + i + '" title="' + DC_COL[c][0] + '" style="background:' + DC_COL[c][1] + '"></button>'; }).join('') + '<small>' + (DC_COL[d.c] || DC_COL.white)[0] + '</small></div>' +
        '<div class="dc-row"><span>Placement</span><select data-i="' + i + '" data-f="at">' + P.map(function (p) { return '<option value="' + p[0] + '"' + ((d.at || 'above') === p[0] ? ' selected' : '') + '>' + p[1] + '</option>'; }).join('') + '</select></div>' +
        '<div class="dc-row"><span>Side</span>' + seg('side', [['top', 'Top of the blank'], ['bottom', 'Bottom of the blank']], d.side || 'top') + '</div></div></div>'; }).join('') +
      '<button type="button" class="dc-add" data-act="add">+ Add a decal <small>+$' + (L.length ? 10 : 5) + '</small></button>';
  }
  function dcChanged(full) { var L = dcList(); S.decalExtras = L.length; if (full) dcRender(); try { call('renderAccessories'); } catch (e) {} updateAll(); }
  if (dcBox) { dcBox.addEventListener('click', function (e) { var t = e.target.closest('[data-act]'); if (!t) return; if (t.dataset.act === 'pick' && e.target.closest('input,textarea,select,label,button')) return;
      var L = dcList(), i = +t.dataset.i, a = t.dataset.act;
      if (a === 'pick') { if (dcAct !== i) { dcAct = i; dcRender(); } dcView(L[i]); return; }
      if (a === 'add') { L.push({ k: Object.keys(FISH)[0], c: 'white', at: 'above', side: 'top' }); dcAct = L.length - 1; dcView(L[dcAct]); dcChanged(true); return; }   // only this button adds a decal
      if (a === 'kind') { var d = L[dcAct]; if (!d) return; d.k = t.dataset.k; if (d.k === 'text' && !d.lines) d.lines = ['']; dcView(d); dcChanged(true); return; }   // try designs on the decal
      if (a === 'del') { L.splice(i, 1); if (dcAct >= L.length) dcAct = L.length - 1; dcChanged(true); return; }
      if (a === 'col') { L[i].c = t.dataset.c; dcChanged(true); return; }
      if (a === 'set') { L[i][t.dataset.f] = t.dataset.v; dcAct = i; dcView(L[i]); dcChanged(true); return; }
      if (a === 'line') { (L[i].lines = L[i].lines || ['']).push(''); dcRender(); var ins = dcBox.querySelectorAll('input[data-i="' + i + '"]'); if (ins.length) ins[ins.length - 1].focus(); } });
    dcBox.addEventListener('input', function (e) { var t = e.target, L = dcList(), i = +t.dataset.i; if (!L[i]) return;
      if (t.dataset.l != null) { L[i].lines[+t.dataset.l] = t.value; dcChanged(false); } else if (t.dataset.f === 'desc') { L[i].desc = t.value; dcChanged(false); } });
    dcBox.addEventListener('change', function (e) { var t = e.target, L = dcList(), i = +t.dataset.i; if (!L[i]) return;
      if (t.dataset.f === 'at') { L[i].at = t.value; dcChanged(false); dcView(L[i]); return; }
      if (t.type === 'file' && t.files && t.files[0]) { var fr = new FileReader(); fr.onload = function () { var im = new Image(); im.onload = function () { var k = Math.min(1, 480 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); L[i].img = c.toDataURL('image/png'); L[i].__im = null; dcImgs(); dcChanged(true); }; im.src = fr.result; }; fr.readAsDataURL(t.files[0]); } }); }
  function dcImgs() { dcList().forEach(function (d) { if (d.k === 'other' && d.img && !d.__im) { var im = new Image(); im.onload = function () { dcCache = {}; sync(); }; im.src = d.img; Object.defineProperty(d, '__im', { value: im, enumerable: false, writable: true, configurable: true }); } }); }
  function dcView(d) { if (!d) return; var bot = d.side === 'bottom'; lastView = null; view(/^split/.test(d.at || '') ? (bot ? 'splitbot' : 'splittop') : d.at === 'trim' && S.wrapId === 'trim-band' ? (bot ? 'trimbot' : 'trimtop') : (bot ? 'decalsbot' : 'decalstop')); }
  dcImgs(); dcRender();
  // in the 2-across grip list, what opens under the picked grip goes after its whole row, so the grip beside it stays put
  function rowPlace() { [].forEach.call(document.querySelectorAll('#grip-groups .option-list'), function (list) {
    var items = [].filter.call(list.children, function (c) { return c.classList.contains('option-item'); }), sel = items.filter(function (c) { return c.classList.contains('selected'); })[0]; if (!sel) return;
    var extras = [].filter.call(list.children, function (c) { return !c.classList.contains('option-item'); }); if (!extras.length) return;
    var i = items.indexOf(sel), end = items[Math.min(items.length - 1, i - (i % 2) + 1)];
    extras.forEach(function (x) { end.parentNode.insertBefore(x, end.nextSibling); end = x; }); }); }
  async function ovPick(g, v) { var id = S.wrapId, w = dw();
    if (g === 'pre') return dgPreset(+v);
    if (g === 'shell') { S.abaloneColorIdx = +v; return updateAll(); }
    if (g === 'met') { S.dgUnder = Object.assign({}, S.dgUnder || {}, { metal: v }); return updateAll(); }
    if (g === 'ax') { S.overAx = +v;
      if (dzKind === 'cross') { try { press(w, '#axes [data-v="' + v + '"]'); } catch (e) {} clearTimeout(readT); readT = setTimeout(readDesign, 200); return; }   // the cross wrap's own 2 / 4 axis: keeps its thread lines (no reload)
      try { if (id === '2axis-dragon') press(w, '#ovAx [data-v="' + v + '"]'); else press(w, '#axes [data-v="' + v + '"]'); } catch (e) {}
      clearTimeout(readT); readT = setTimeout(readDesign, 120); return; }
    if (g === 'kind') { var was = S.overKind || 'diamond'; if (was === v) return;
      if (id === '2axis-dragon' && dzKind !== 'cross') try { var cc = w.wlCapture(); if (cc.dragon) S.dgUnder = { metal: cc.dragon.metal, line: cc.dragon.line, sax: +cc.axes || 8, angle: cc.angle || '45' }; } catch (e) {}   // the scales go on under the cross wrap
      S.overKind = v; S.dgPre = 0;
      if ((v === 'cross') !== (was === 'cross')) return dgPreset(0);   // a different designer: start on Preset 1
      try { if (id === '2axis-dragon') press(w, '#ovPat [data-v="' + v + '"]'); else press(w, '#pattern [data-v="' + v + '"]'); } catch (e) {}
      clearTimeout(readT); readT = setTimeout(readDesign, 120); } }
  // ── Guide wraps: a Customize button on each style's row opens the Guide Wrap Designer under it, set up for that style ──
  //   Standard: feet wraps only (no underwrap) · Deluxe / Signature: underwrap on · Abalone: the underwrap is the shell (pick its color) ·
  //   Dragon Scale: the underwrap is 8 or 16 axis dragon scales (pick the metallic), center bands over them +$GW_DG_BAND
  var GW_DG_BAND = 25, GW_SENT = '#010203';   // a stand-in underwrap color the 3D rod swaps for the shell / scales
  var gwBox = null, gwF = null, gwT = null;
  function gwKind(id) { return id === 'gw-abalone' ? 'abalone' : id === 'dragon-scale' ? 'dragon' : id === 'under-wrapped' ? 'std' : 'under'; }
  function gwCust() { return S.gwMode === 'build' && S.gwCustoms && S.gwCustoms[S.guideWrapId]; }
  function gwBands(o) { return ((o && o.st && o.st.bands) || []).filter(function (b) { return b && +b.t > 0 && String(b.c).toLowerCase() !== GW_SENT; }).length; }
  function gwHexes() { var o = gwCust(); if (!o) return []; var H = [], add = function (h) { h = String(h || '').toLowerCase(); if (/^#[0-9a-f]{6}$/.test(h) && h !== GW_SENT && H.indexOf(h) < 0) H.push(h); };   // the custom guide wraps' thread colors
    var k = gwKind(S.guideWrapId), v = o.vals || {}; if (o.uOn && k !== 'abalone' && k !== 'dragon') add(v.uC); add(v.fC);
    var walk = function (x) { if (!x) return; if (Array.isArray(x)) return x.forEach(walk); if (typeof x === 'object') { if (x.c) add(x.c); if (x.c2) add(x.c2); Object.keys(x).forEach(function (q) { if (q !== 'c' && q !== 'c2' && x[q] && typeof x[q] === 'object') walk(x[q]); }); } };
    walk(o.st); return H; }
  function gwFee() { var o = gwCust(); return o && gwKind(S.guideWrapId) === 'dragon' && gwBands(o) ? GW_DG_BAND : 0; }
  function gwUnderSpec() { var k = gwKind(S.guideWrapId);
    if (k === 'abalone') { var C = ((val('ROD_WRAPS') || []).find(function (w) { return w.id === 'abalone'; }) || { colors: ['Classic'] }).colors; return { kind: 'img', src: BASE + 'rod-parts/abalone/' + String(C[S.gwShell || 0] || 'Classic').toLowerCase() + '.jpg' }; }
    if (k === 'dragon') return { kind: 'dragon', metal: S.gwDgMetal || '#8c8f94', ax: S.gwDgAx === 16 ? 16 : 8 };
    return null; }
  function gwShape(o) { var k = gwKind(S.guideWrapId); o.vals = o.vals || {};   // the style's rules on a designer setup
    if (k === 'std') o.uOn = false; else o.uOn = true;
    if (k === 'abalone') { o.vals.uC = GW_SENT; if (o.st) o.st.bands = [{ c: GW_SENT, t: 1 }]; }   // all shell: no center threads
    if (k === 'dragon') o.vals.uC = GW_SENT;
    return o; }
  function gwStart(w) { var sp = guideWrapSpec(S.guideWrapId === 'dragon-scale' || S.guideWrapId === 'gw-abalone' ? 'gw-advanced' : S.guideWrapId, hexOf(S.mainIdx), (S.supportIdxs || []).map(hexOf), []), o = w.wlCapture();
    o.uOn = !!sp.under; o.vals = o.vals || {}; o.vals.uC = sp.underC; o.vals.fC = sp.footC; o.st.bands = gwKind(S.guideWrapId) === 'dragon' ? [{ c: GW_SENT, t: 1 }] : sp.bands; o.st.trims = sp.trims; return gwShape(o); }
  function gwRows() {   // the Customize button on each style's row; the designer opens under the row being customized
    var list = $('guide-wrap-options'); if (!list) return;
    [].forEach.call(list.querySelectorAll('.option-item'), function (it) { var m = /pickGuideWrap\('([^']+)'\)/.exec(it.getAttribute('onclick') || ''); if (!m) return; var id = m[1];
      var b = it.querySelector('.rb-gwc'); if (!b) { b = el('button', 'rb-gwc', 'Customize'); b.type = 'button'; var pr = it.querySelector('.option-item-price'); pr ? it.insertBefore(b, pr) : it.appendChild(b);
        b.addEventListener('click', function (e) { e.stopPropagation(); var on = S.gwMode === 'build' && S.guideWrapId === id; S.guideWrapId = id; S.guideWrapUserSelected = true; S.gwMode = on ? 'example' : 'build'; call('renderGuideWraps'); updateAll(); if (!on) setTimeout(function () { gwBox && gwBox.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 80); }); }
      var cur = S.gwMode === 'build' && S.guideWrapId === id; b.classList.toggle('on', cur); b.textContent = cur ? 'Close designer' : 'Customize'; }); }
  (function () { var pg0 = window.pickGuideWrap; if (typeof pg0 !== 'function' || pg0.__rb) return;   // guide wraps open like the wrap cards: tap a style to open its designer under it, tap it again to close
    var f = function (id) { if (S.guideWrapId === id) { S.gwMode = S.gwMode === 'build' ? 'example' : 'build'; S.guideWrapUserSelected = true; call('renderGuideWraps'); updateAll(); return; }
      var r = pg0.apply(this, arguments); S.gwMode = 'build'; call('renderGuideWraps'); updateAll(); return r; }; f.__rb = true; window.pickGuideWrap = f; })();
  function gwSync() { var list = $('guide-wrap-options'); if (!list) return; gwRows();
    if (!gwBox) { gwBox = el('div', 'rb-gwz', '<div class="rb-gwz-top"></div><div class="rb-gwz-host"></div>');
      gwBox.addEventListener('click', function (e) { var b = e.target.closest('button[data-g]'); if (!b) return; var g = b.dataset.g, v = b.dataset.v;
        if (g === 'shell') S.gwShell = +v; if (g === 'met') S.gwDgMetal = v; if (g === 'ax') S.gwDgAx = +v; gwTop(); updateAll(); }); }
    var on = S.gwMode === 'build', row = [].find.call(list.querySelectorAll('.option-item'), function (it) { return (it.getAttribute('onclick') || '').indexOf("'" + S.guideWrapId + "'") > 0; });
    gwBox.style.display = on && row ? '' : 'none';
    if (on && row && row.nextSibling !== gwBox) row.parentNode.insertBefore(gwBox, row.nextSibling);
    var pw = $('gw-photo-wrap'); if (pw) pw.closest('.wrap-preview').style.display = on ? 'none' : '';
    if (!on) return; gwTop();
    if (!gwF) { gwF = document.createElement('iframe'); gwF.id = 'f-guide';   // (the id the designer knows as the Rod Builder's own: no sign-up card)
      gwF.title = 'Guide Wrap Designer'; gwF.style.cssText = 'width:100%;border:0;height:0;opacity:0;background:transparent;transition:opacity .25s';   // hidden until it's set up, so the designer's own page never flashes
      var ld = el('p', 'rb-gwz-n rb-gwz-ld', 'Loading the designer…'); gwBox.querySelector('.rb-gwz-host').appendChild(ld); gwF.src = BASE + 'guide.html'; gwBox.querySelector('.rb-gwz-host').appendChild(gwF);
      gwF.addEventListener('load', function () { var w = gwF.contentWindow, d = w.document; cpopWatch(gwF);
        try { var st0 = d.createElement('style'); st0.textContent = '.wrap>header,.wlsave,.share,#shareBox,.howbox,.lockcard,[data-upgrade],.wrap>section.gw1,.wrap>section.panel:not(.gw),#uOnBox{display:none!important}.wrap{padding-top:0!important;max-width:none!important}html,body{background:transparent!important}html.k-std #uSec{display:none!important}html.k-abalone #uSec{display:none!important}html.k-dragon #uBox>.opts{display:none!important}html.k-dragon #bands>*:first-child{display:none!important}'; d.head.appendChild(st0); } catch (e) {}
        var go = function () { if (!w.wlCapture) return setTimeout(go, 150); gwLoad();
          var rd = function () { clearTimeout(gwT); gwT = setTimeout(function () { try { (S.gwCustoms = S.gwCustoms || {})[S.guideWrapId] = gwShape(JSON.parse(JSON.stringify(w.wlCapture()))); updateAll(); } catch (e) {} }, 250); };
          ['input', 'change', 'click', 'pointerup'].forEach(function (ev) { d.addEventListener(ev, rd, true); });
          setTimeout(function () { gwF.__ok = 1; gwF.style.opacity = '1'; ld.remove(); fit && fit(); }, 350);
          var fit; try { fit = function () { if (!gwF.__ok) return; var wr = d.querySelector('.wrap'); gwF.style.height = Math.max(300, Math.ceil(wr ? wr.getBoundingClientRect().height : d.body.scrollHeight) + 24) + 'px'; }; fit(); fit; new w.ResizeObserver(fit).observe(d.querySelector('.wrap') || d.body); } catch (e) {} };
        go(); }); }
    else if (gwF.__k !== S.guideWrapId) gwLoad(); }
  function gwLoad() { var w = gwF && gwF.contentWindow; if (!w || !w.wlCapture) return; gwF.__k = S.guideWrapId; var k = gwKind(S.guideWrapId);
    ['std', 'under', 'abalone', 'dragon'].forEach(function (x) { w.document.documentElement.classList.toggle('k-' + x, x === k); });
    var o = S.gwCustoms && S.gwCustoms[S.guideWrapId]; try { w.wlApply(o ? JSON.parse(JSON.stringify(o)) : gwStart(w)); (S.gwCustoms = S.gwCustoms || {})[S.guideWrapId] = gwShape(JSON.parse(JSON.stringify(w.wlCapture()))); } catch (e) {} updateAll(); }
  function gwTop() { var t = gwBox && gwBox.querySelector('.rb-gwz-top'); if (!t) return; var k = gwKind(S.guideWrapId), h = '';
    var seg = function (g, L, cur) { return '<div class="rb-seg">' + L.map(function (o) { return '<button type="button" data-g="' + g + '" data-v="' + o[0] + '" aria-pressed="' + (String(cur) === String(o[0])) + '">' + o[1] + '</button>'; }).join('') + '</div>'; };
    if (k === 'std') h = '<p class="rb-gwz-n">Standard guide wraps are the feet wraps and trims only.</p>';
    if (k === 'abalone') { var C = ((val('ROD_WRAPS') || []).find(function (w) { return w.id === 'abalone'; }) || { colors: [] }).colors;
      h = '<div class="rb-ovr"><span>Abalone underwrap</span><div class="rb-ovsh">' + C.map(function (c, i) { return '<button type="button" data-g="shell" data-v="' + i + '" aria-pressed="' + ((S.gwShell || 0) === i) + '"><img src="' + BASE + 'rod-parts/abalone/' + c.toLowerCase() + '.jpg" alt=""><span>' + c + '</span></button>'; }).join('') + '</div></div>'; }
    if (k === 'dragon') { var W = gwF && gwF.contentWindow, G = []; try { G = W.WL_THREADS.groups([]).filter(function (g) { return /^Metallic ·|^Ultra-UV/.test(g[0]); }); } catch (e) {}
      h = '<div class="rb-ovr"><span>Dragon scale underwrap</span>' + seg('ax', [[8, '8 axis'], [16, '16 axis']], S.gwDgAx === 16 ? 16 : 8) + '</div>' +
        '<div class="rb-ovr"><span>Scales metallic</span><div class="rb-ovmet">' + G.map(function (g) { return g[1].map(function (x) { return '<button type="button" data-g="met" data-v="' + x[1] + '" title="' + x[0] + '" aria-pressed="' + ((S.gwDgMetal || '#8c8f94') === x[1]) + '" style="background:' + x[1] + '"></button>'; }).join(''); }).join('') + '</div></div>' +
        '<p class="rb-gwz-n">Add center bands over the scales below · <b>+$' + GW_DG_BAND + '</b></p>';
      if (!G.length) setTimeout(gwTop, 600); }
    t.innerHTML = h; t.style.display = h ? '' : 'none'; }
  // ── Trim Band: the simple designer (anyone can use it: pick a look, tap a color, − / + for size); the full editor is under "Advanced" ──
  var tbsBox = null, tbsPal = null, tbsTimer = null;
  function tbsOn() { return S.wrapId === 'trim-band' && S.wrapMode === 'build'; }
  function tbsNames() { var m = {}; try { dw().WL_THREADS.groups([]).forEach(function (g) { g[1].forEach(function (x) { m[String(x[1]).toLowerCase()] = String(x[0]).replace(/^\d+[A-Z]?\s+/, ''); }); }); } catch (e) {} return m; }
  function tbsCap() { try { var c = dw().wlCapture(); if (c && tbsSplit()) c.trims = spTrim(); return c && c.trims ? c : null; } catch (e) { return null; } }
  function cpopWatch(fr) {   // the full designers' own color pop-ups (Guide Wraps): bring the list into view from its top
    try { var doc = fr.contentDocument; if (!doc || doc.__sfswCp) return; doc.__sfswCp = true;
      new MutationObserver(function (ms) { ms.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1 && n.classList.contains('cpop')) setTimeout(function () {
        var fr0 = fr.getBoundingClientRect(), y = fr0.top + n.getBoundingClientRect().top, stick = 0;
        try { var rv = document.querySelector('.rb-top'); if (rv && getComputedStyle(rv).position === 'sticky') { var rb = rv.getBoundingClientRect(); if (rb.top < 120 && rb.bottom < innerHeight * 0.6) stick = rb.bottom; } } catch (e) {}
        var top = Math.max(stick, 70) + 8; if (y < top || y > innerHeight * 0.45) window.scrollTo(0, scrollY + y - top); }, 40); }); }); }).observe(doc.body, { childList: true, subtree: true }); } catch (e) {} }
  function palShow(box) { setTimeout(function () { var p = box && (box.classList && box.classList.contains('rb-rpal') ? box : box.querySelector('.rb-tbs-pal')); if (!p) return; var r = p.getBoundingClientRect(), stick = 0;
      try { var rv = document.querySelector('.rb-top'); if (rv && getComputedStyle(rv).position === 'sticky') { var rb = rv.getBoundingClientRect(); if (rb.top < 120 && rb.bottom < innerHeight * 0.6) stick = rb.bottom; } } catch (e) {}
      var top = Math.max(stick, 70) + 8; if (r.top < top || r.top > innerHeight * 0.45) window.scrollTo(0, scrollY + r.top - top); }, 30); }   // the color list opens under what was tapped, shown from its top
  function palPin(box, key, y0) {   // the color list opens right under the swatch that was tapped: the swatch stays put on screen (no jumping), and the page only moves if the list would start off the bottom
    var fix = function () { var sw = box.querySelector('[data-c="' + key + '"]'); if (sw && y0 != null) { var dy = sw.getBoundingClientRect().top - y0; if (Math.abs(dy) > 1) window.scrollTo({ top: scrollY + dy, behavior: 'instant' }); }
      var p = box.querySelector('.rb-tbs-pal'); if (p) { var r = p.getBoundingClientRect(); if (r.top > innerHeight - 160) window.scrollTo({ top: scrollY + r.top - (innerHeight - 160), behavior: 'instant' }); } };
    fix(); requestAnimationFrame(fix); }
  var palSnap = null;   // the design as it was when a color list opened, for Cancel
  function palOpen() { try { palSnap = JSON.parse(JSON.stringify(dw().wlCapture())); } catch (e) { palSnap = null; } palSnapSp = JSON.stringify(S.spTrim || null); }
  function palCancel() { if (palSnapSp != null && palSnapSp !== JSON.stringify(S.spTrim || null)) { S.spTrim = JSON.parse(palSnapSp); updateAll(); } palSnapSp = null; var w = dw(); if (palSnap && w && w.wlApply) { try { w.wlApply(JSON.parse(JSON.stringify(palSnap))); } catch (e) {} clearTimeout(readT); readT = setTimeout(readDesign, 120); } palSnap = null; }
  var PAL_BTNS = '<div class="rb-pal-btns"><button type="button" class="rb-pal-cancel" data-pc="1">Cancel</button><button type="button" class="rb-pal-done" data-pd="1">Select</button></div>';
  function tbsPut(f) { if (tbsSplit()) { var o = spState(), T0 = spTrim(); f(T0, tbsCap()); o.d = { c: T0.c, bands: T0.bands, ends: T0.ends }; o.mode = 'custom'; updateAll(); return tbsAll(); }
    var w = dw(); if (!w || !w.wlCapture) return; var c = w.wlCapture(); var stepMain = tbsStep(); if (stepMain && !tbsTilePick && c.trims && S.tbsLastT !== trimKey(c.trims)) S.tbsBaseS = { fee: 0, cost: trimCost(c.trims) }; tbsTilePick = false;   // editing stripes that came with the wrap: only what's added is charged c.trims = c.trims || { on: true, mm: 50.8, c: '#1c1416', bands: [], ends: [] }; c.trims.bands = c.trims.bands || []; c.trims.ends = c.trims.ends || [];
    f(c.trims, c); c.trims.on = true; if (stepMain) S.tbsLastT = trimKey(c.trims); try { w.wlApply(c); } catch (e) {} clearTimeout(readT); readT = setTimeout(readDesign, 120); if (tbsStep()) tbsAll(); else tbsRender(); }
  function tbsStrip(t, big) {   // the band drawn flat: edges | base | stripes … center … stripes | base | edges (each stripe shown a little wider than life)
    var B = (t && t.bands) || [], E = (t && t.ends) || [], base = (t && t.c) || '#1c1416', u = big ? 6 : 3;
    var seg = function (b, i, side, list) { var w = Math.max(1, +b.t || 1) * u * (b.fade ? 2 : 1), st = '';
      if (b.fade) { var ci = ((list[i - 1] && !list[i - 1].fade && list[i - 1].c) || base), co = ((list[i + 1] && !list[i + 1].fade && list[i + 1].c) || base);   // the stripe toward the center blending into the one outside it
        var A = side < 0 ? co : ci, Bc = side < 0 ? ci : co; st = 'background:repeating-linear-gradient(90deg,' + A + ' 0 ' + u + 'px,' + Bc + ' ' + u + 'px ' + (2 * u) + 'px)'; }   // both colors side by side, a thread of each
      else if (b.saw) st = 'background:repeating-linear-gradient(' + ((b.saw === 'tip' ? 1 : b.saw === 'butt' ? -1 : b.saw === 'ends' ? -side : side) < 0 ? 60 : 120) + 'deg,' + b.c + ' 0 5px,' + (b.c2 || base) + ' 5px 10px)';
      else st = 'background:' + (b.c || base);
      return '<i data-k="' + (list === E ? 'e' : 'b') + i + '" style="flex:0 0 ' + w + 'px;' + st + '"></i>'; };
    var right = B.map(function (b, i) { return seg(b, i, 1, B); }), left = B.slice(1).map(function (b, i) { return seg(b, i + 1, -1, B); }).reverse();
    var eR = E.map(function (b, i) { return seg(b.out ? { c: base, t: b.t } : b, i, 1, E); }).reverse(), eL = E.map(function (b, i) { return seg(b, i, -1, E); });
    return '<div class="rb-tbs-strip' + (big ? ' big' : '') + '" style="background:' + base + '">' + eL.join('') + '<i class="f"></i>' + left.join('') + right.join('') + '<i class="f"></i>' + eR.join('') + '</div>'; }
  function tbsPresets() { var w = dw(), hx = w ? threadHex(w) : function (x) { return x; }, ex = ((PRESET['Trim Band'] || {}).recs || [])[0];
    var L = [0, 1, 2, 3, 4, 5].map(function (i) { var T = i === 0 && ex ? ex.tb : TRIM_PRESETS[i]; if (!T) return null; var o = tbOf({ mm: 50.8, c: T.c, bands: T.bands, ends: T.ends, noFill: T.noFill }, hx); var e0 = (o.ends || [])[0]; if (e0 && !e0.fade && !e0.saw) e0.t = Math.max(5, +e0.t || 0); return o; }).filter(Boolean);
    try { L = L.map(function (o, i) { return [tbsPF(o), i, o]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; }); } catch (e) {}   // cheapest first
    return L; }   // edge stripes: 5 threads at least
  function tbsRecolor(T, base, pal) { var PC = tbsColors(T), M = {}; PC.forEach(function (h, i) { M[h] = i ? pal[(i - 1) % pal.length] : base; });
    var f = function (h) { return M[String(h || '').toLowerCase()] || h; }, o = JSON.parse(JSON.stringify(T)); o.c = base;
    (o.bands || []).concat(o.ends || []).forEach(function (b) { if (b.c) b.c = f(b.c); if (b.c2) b.c2 = f(b.c2); }); return o; }
  function wrapHexes() { var c = null; try { c = dw().wlCapture(); } catch (e) {} if (!c) return []; var t = c.trims ? Object.assign({}, c.trims, { bands: [], ends: [] }) : c.trims; return dsColors(Object.assign({}, c, { trims: t })); }   // the colors already on the wrap (and its trim color): included
  function tbsShrink(T, c) {   // fit a Trim Band design inside this trim band (same width as a solid one), keeping some trim color around it
    var tw = +(c && c.tsize) || 0.21, mm = +(c && c.trims && c.trims.mm) || 20, W = function (b) { return b.saw ? 1 : b.fade ? 2 * (+b.t || 1) : (+b.t || 1); }, L = (T.bands || []).concat(T.ends || []);
    var half = function () { return (T.bands || []).reduce(function (a, b, i) { return a + (i ? W(b) : W(b) / 2); }, 0) + (T.ends || []).reduce(function (a, b) { return a + W(b); }, 0); }, cap = mm / 2 / tw, f0 = mm / (+T.mm || 50.8);
    if (f0 < 1) L.forEach(function (b) { if (!b.saw && !b.fade) b.t = Math.max(1, Math.round((+b.t || 1) * f0)); });   // fades keep their threads so they still read as fades   // the whole design scaled down with the band, so it keeps its look
    for (var k = 0; k < 40 && half() > cap; k++) { var f = cap / half(), ch = false; L.forEach(function (b) { if (b.saw || b.fade) return; var mn = b.fade ? 2 : 1, n = Math.max(mn, Math.floor((+b.t || 1) * f)); if (n < (+b.t || 1)) { b.t = n; ch = true; } }); if (!ch) { var big = L.filter(function (b) { return !b.saw && (+b.t || 1) > (b.fade ? 2 : 1); }).sort(function (x, y) { return y.t - x.t; })[0]; if (!big) break; big.t--; } }
    while (half() > cap) { var fd = L.filter(function (b) { return b.fade && (+b.t || 2) > 2; })[0]; if (!fd) break; fd.t--; }   // still too wide: shorter fades
    while (half() > cap && (T.ends || []).length > 1) T.ends.pop();   // then fewer end stripes, from the inside
    T.mm = mm; return T; }
  function tbsStepPresets(c) {   // the Trim Bands step: Presets 2-6 (Solid is Preset 1), in the wrap's own colors; the price is per trim band (2 on a wrap)
    var base = String((c && c.trims && c.trims.c) || '#1c1416').toLowerCase(), pal = wrapHexes().filter(function (h) { return h !== base; }); if (!pal.length) pal = ['#e7e5e3'];
    var a1 = pal[0], E = tbsPresets(), L = [
      { fee: 5, T: { c: base, bands: [], ends: [{ c: a1, t: 5 }] } },                      // one at the front and the end of each band: 4
      { fee: 7.5, T: { c: base, bands: [{ c: a1, t: 5 }], ends: [{ c: a1, t: 5 }] } }];       // 3 in each band: 6
    if (E[1]) L.push({ fee: 10, T: tbsRecolor(E[1], base, pal) });   // 3 trims and a saw blade
    if (E[0]) L.push({ fee: 15, T: tbsRecolor(E[0], base, pal) });   // 3 trims, 2 saw blades and a fade
    [[4, 32.5]].forEach(function (q) { var k = q[0]; if (!E[k]) return; var T = tbsShrink(tbsRecolor(E[k], base, pal), c), L2 = (T.bands || []).concat(T.ends || []);   // the Trim Band wrap's Presets 4-6: 3 trims ($7.50) + $5 a saw blade set or fade, per band
      L.push({ fee: q[1] != null ? q[1] : 3 * TRIM_EACH + 5 * L2.filter(function (b) { return b.saw || b.fade; }).length, T: T }); });   // priced as on the Trim Band wrap, for both bands   // the Trim Band wrap's Presets 4-6, shrunk to the trim band's width
    return L.map(function (x, i) { x.T.noFill = !!x.T.noFill; return [x.fee, i, x]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; }); }   // cheapest first
  function tbsDrop() {   // the Trim Band designer laid out like the others: Your colors and Edit This Wrap open under the picked preset, extra costs at the bottom
    var uc = tbsBox.querySelector(':scope > .rb-tbs-uc'), ed = tbsBox.querySelector(':scope > .rb-edit'), grid = tbsBox.querySelector(':scope > .rb-tbs-looks');
    var upal = uc && uc.nextElementSibling && uc.nextElementSibling.classList.contains('rb-tbs-pal') ? uc.nextElementSibling : null;
    var bd = uc && uc.querySelector('.rb-cost'); if (bd) { var hh = document.createElement('div'); hh.className = 'rb-tbs-h'; hh.textContent = 'Extra costs'; tbsBox.appendChild(hh); tbsBox.appendChild(bd); }
    if (tbsStep()) { var oa = tbsBox.querySelector(':scope > .rb-oa'); if (ed) { ed.dataset.ek = tbsEK(); if (!ed.classList.contains('rb-edit-plain')) ed.open = !!S[tbsEK()]; }   // Trim Bands step: colors, Edit (open or shut as they left it) and the split's trim bands, all under the picked preset
      if (!grid || !grid.querySelector(':scope > button.on')) return; var keepOpen = ed && ed.open; dropUnder(grid, uc, upal, ed, tbsEK()); if (ed && !ed.classList.contains('rb-edit-plain')) ed.open = keepOpen;
      var putOa = function () { if (!oa) return; oa.classList.add('rb-edit-in'); var aft = ed && ed.parentNode === grid ? ed : upal && upal.parentNode === grid ? upal : uc; if (aft && aft.parentNode === grid && aft.nextSibling !== oa) grid.insertBefore(oa, aft.nextSibling); };
      putOa(); requestAnimationFrame(putOa); return; }
    dropUnder(grid, uc, upal, ed, 'editOpenT'); }
  function tbsRender() {
    if (!tbsBox) return; var c = tbsCap(); if (!c) { clearTimeout(tbsTimer); tbsTimer = setTimeout(tbsStep() ? tbsAll : tbsRender, 400); return; }
    var tbsPal = tbsPalOwner === tbsBox || !tbsPalOwner ? tbsPalG() : null, sp = tbsSplit(), so = spState(), top = tbsStep() ? wrapHexes() : null;   // the color list only opens in the box it was tapped in
    var st = tbsStep(), t = c.trims, tab = tbsTabV(), L = tab === 'e' ? (t.ends || []) : (t.bands || []), N = tbsNames(), nm = function (h) { return N[String(h || '').toLowerCase()] || 'Color'; }, P = tbsStep() ? tbsStepPresets(c) : tbsPresets(), cnt = tbCount(t), fee = tbFeeOf(cnt), q = tbLenQ();
    var dot = function (k, h) { return '<button type="button" class="rb-tbs-dot" data-c="' + k + '" style="background:' + (h || '#1c1416') + '" aria-label="Change color"></button>'; };
    var row = function (b, i, kind) { var k = kind + i, lab = kind === 'b' && i === 0 ? 'Center' : kind === 'e' && i === 0 ? 'End' : 'Stripe ' + (i + 1);
      var body = b.fade ? '<span class="rb-tbs-dots"></span><span class="rb-tbs-n">Fade <small>blends the stripes beside it</small></span>'
        : b.saw ? '<span class="rb-tbs-dots">' + dot(k, b.c) + dot(k + 's', b.c2) + '</span><span class="rb-tbs-n">Saw blade <small>' + nm(b.c) + ' / ' + nm(b.c2) + '</small></span>' + '<span class="rb-tbs-ctl">' +
          '<span class="rb-tbs-dir" title="Which way the teeth point">' + (kind === 'b' && i === 0 ? [['mid', '\u25c0 \u25b6', 'Mirrored'], ['ends', '\u25b6 \u25c0', 'Mirrored, flipped']] : [['mid', '\u25c0 \u25b6', 'Mirrored'], ['ends', '\u25b6 \u25c0', 'Mirrored, flipped'], ['tip', '\u25b6 \u25b6', 'Same way'], ['butt', '\u25c0 \u25c0', 'Same way, flipped']]).map(function (o) { return '<button type="button" data-w="' + k + '" data-v="' + o[0] + '" title="' + o[2] + '" aria-pressed="' + (b.saw === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</span></span>'
        : '<span class="rb-tbs-dots">' + dot(k, b.c) + '</span><span class="rb-tbs-n">' + nm(b.c) + '</span>';
      var rf = (function () { if (st) return ''; if (!(b.saw || b.fade)) return isSpec(b.c) ? ' <b class="rb-tbs-rf">+$10</b>' : ''; var A = (t.bands || []).concat(t.ends || []), g = kind === 'b' ? i : (t.bands || []).length + i, n = 0;   // the charged rows: their +$ right by the name
        for (var j = 0; j <= g && j < A.length; j++) if (b.saw ? A[j].saw : A[j].fade) n++;
        var f = (b.saw ? (n > TB_SAW ? TB_EACH : 0) : (n > TB_FADE ? TB_FADE_EACH : 0)) + (b.saw && (isSpec(b.c) || isSpec(b.c2)) ? 10 : 0); return f ? ' <b class="rb-tbs-rf">+$' + f + '</b>' : ''; })();
      if (rf) body = body.replace(/(<span class="rb-tbs-n">[\s\S]*?)(<\/span>)/, function (m0, x1, x2) { return x1 + rf + x2; });
      return '<div class="rb-tbs-row" data-r="' + k + '"><span class="rb-tbs-grip" title="Drag to move" aria-label="Drag to move">\u2807\u2807</span><span class="rb-tbs-lab">' + lab + '</span>' + body +
        (b.saw ? '' : '<span class="rb-tbs-ctl"><span class="rb-tbs-step"><button type="button" data-s="' + k + '" data-d="-1" aria-label="Thinner">−</button><input class="rb-tbs-num" type="number" inputmode="numeric" min="1" max="' + (b.fade ? 8 : 30) + '" data-n="' + k + '" value="' + (+b.t || 1) + '" aria-label="Threads"><button type="button" data-s="' + k + '" data-d="1" aria-label="Thicker">+</button></span></span>') +
        '<button type="button" class="rb-tbs-x" data-x="' + k + '" aria-label="Remove">×</button></div>' + (tbsPal === k || tbsPal === k + 's' ? tbsPalette(false, top) : ''); };
    if (st && !trimUnits(t)) { if (sp) so.base = null; else S.tbsBaseS = null; }   // solid: nothing to price from
    var sel = st ? (!(t.bands || []).length && !(t.ends || []).length ? 'solid' : !sp && S.tbsLastT !== trimKey(t) ? 'wrap' : String((sp ? so.sel : S.tbsSelS) == null ? 'scratch' : (sp ? so.sel : S.tbsSelS))) : S.tbsSel, wq = Math.round((+t.mm || 20) / 3.175);   // the Trim Bands step: Solid when there are no stripes; its width in eighths of an inch
    if (st && !sp && dgSlot({ wrapId: S.wrapId }) && otherKind()) { tbsBox.innerHTML = tbsSplitRow(); tbsDrop(); palMark(tbsBox, tbsPal); return; }   // dragon scales: their own trims are the scale metal; only the other band is picked
    tbsBox.innerHTML = (st ?
      (sp ? '<div class="rb-tbs-h">Design your Split Trim Bands</div>' : '<div class="rb-tbbc" style="margin-top:0"><span>Width at each end</span><button type="button" data-tw="-1"' + (wq <= 2 ? ' disabled' : '') + ' aria-label="Narrower">−</button><b>' + (wq / 8) + ' in</b><button type="button" data-tw="1"' + (wq >= 12 ? ' disabled' : '') + ' aria-label="Wider">+</button></div><div class="rb-tbs-h">Design your Trim Bands</div>') +
      '<div class="rb-tbs-looks">' +
        '<button type="button" data-p="scratch"' + (sel === 'scratch' ? ' class="on"' : '') + '>' + tbsStrip({ c: t.c, bands: [{ c: (wrapHexes().filter(function (h) { return h !== String(t.c).toLowerCase(); })[0] || '#e7e5e3'), t: 5 }], ends: [] }) + '<span>Build Your Own</span></button>' +
        '<button type="button" data-p="solid"' + (sel === 'solid' ? ' class="on"' : '') + '>' + tbsStrip({ c: t.c, bands: [], ends: [] }) + '<span>Preset 1 <small class="rb-tbs-free">Solid \u00b7 Included</small></span></button>' +
        P.map(function (x, i) { return '<button type="button" data-p="' + i + '"' + (sel === String(i) ? ' class="on"' : '') + '>' + tbsStrip(x.T) + '<span>Preset ' + (i + 2) + ' <b class="rb-tbs-fee">+$' + (2 * x.fee) + '</b></span></button>'; }).join('') + '</div>' +
      '<div class="rb-tbs-uc"><span>Your colors <small>colors on your wrap are included</small></span><div>' + colorDots(tbsColors(t), N, 99, tbsPal, 'Trim', nm) + '</div></div>' + (/^u/.test(tbsPal || '') ? tbsPalette(false, top) : '') :
      '<div class="rb-tbbc" style="margin-top:0"><span>Trim Band length</span><button type="button" data-l="-1"' + (q <= 8 ? ' disabled' : '') + ' aria-label="Shorter">−</button><b>' + (q / 4) + ' in</b><button type="button" data-l="1" aria-label="Longer">+</button>' +
        '<small>' + (q > 8 ? '+$' + ((q - 8) * 5) : '2 in included') + ' · +$20 per inch longer' + (fee ? ' · extra saw blades / fades +$' + fee : '') + ' · 2 saw blades and 3 fades included</small></div>' +
      '<div class="rb-tbs-h">Design your Wrap</div><div class="rb-tbs-looks"><button type="button" data-p="scratch"' + (S.tbsSel === 'scratch' ? ' class="on"' : '') + '>' + tbsStrip({ c: t.c, bands: [], ends: [] }) + '<span>Build your own</span></button>' + P.map(function (T, i) { return T ? '<button type="button" data-p="' + i + '"' + (String(S.tbsSel == null ? 0 : S.tbsSel) === String(i) ? ' class="on"' : '') + '>' + tbsStrip(T) + '<span>Preset ' + (i + 1) + (tbsPF(T) ? ' <b class="rb-tbs-fee">+$' + tbsPF(T) + '</b>' : ' <small class="rb-tbs-free">Included</small>') + '</span></button>' : ''; }).join('') +
        '</div>' +
      '<div class="rb-tbs-uc"><span>Your colors <em class="rb-tbs-inc">3 colors included</em><small>tap one to swap it everywhere</small></span><div>' + colorDots(tbsColors(t), N, 3, tbsPal, 'Main', nm) + '</div>' +
        costBoard([].concat(q > 8 ? [['Length ' + (q / 4) + ' in', (q - 8) * 5]] : [], cnt.saw > TB_SAW ? [['Extra saw blades \u00d7' + (cnt.saw - TB_SAW), (cnt.saw - TB_SAW) * TB_EACH]] : [], cnt.fade > TB_FADE ? [['Extra fades \u00d7' + (cnt.fade - TB_FADE), (cnt.fade - TB_FADE) * TB_FADE_EACH]] : [], colorCostItems(tbsColors(t), N, 3, nm))) + '</div>' + (/^u/.test(tbsPal || '') ? tbsPalette() : '')) +

      (st ? editOpen(sel === 'scratch').replace('Edit This Wrap', 'Edit This Band').replace('<details ', sel === 'scratch' || /^[234]$/.test(String(sel)) ? '<details ' : '<details style="display:none" ') :   /* the Trim Bands tab: only Build Your Own and Presets 4-6 can be edited */ editOpen(sel === 'scratch')) + (st ? '<div class="rb-tbs-sub">Each trim band: $2.50 a stripe, $5 a saw blade set or fade <small>a center stripe shows once, the others on both sides</small></div>' : '') + '<div class="rb-tbs-seg">' + (st ? '<button type="button" data-t="e" aria-pressed="' + (tab === 'e') + '">End stripes</button><button type="button" data-t="b" aria-pressed="' + (tab === 'b') + '">Center stripes</button>' : '<button type="button" data-t="b" aria-pressed="' + (tab === 'b') + '">Center stripes</button><button type="button" data-t="e" aria-pressed="' + (tab === 'e') + '">End stripes</button>') + '</div>' +
      '<div class="rb-tbs-sub">' + (tab === 'b' ? 'From the center out <small>the middle of the band, repeated on both sides</small>' : 'From the outside end in <small>at both ends of the band, next to the wrap\u2019s edge</small>') + '</div>' +
      (L.length ? L.map(function (b, i) { return row(b, i, tab); }).join('') : '<p class="rb-tbs-empty">No ' + (tab === 'b' ? 'center' : 'end') + ' stripes yet. Add one below.</p>') +
      '<div class="rb-tbs-add"><button type="button" data-a="stripe">+ Stripe</button><button type="button" data-a="saw">+ Saw blade' + (!st && cnt.saw >= TB_SAW ? ' <small>+$' + TB_EACH + '</small>' : '') + '</button><button type="button" data-a="fade">+ Fade' + (!st && cnt.fade >= TB_FADE ? ' <small>+$' + TB_FADE_EACH + '</small>' : '') + '</button></div></details>' +
      (st && !sp ? tbsSplitRow() : !st && splitTB() ? '<div class="rb-tbs-sub">On the split: one at each end, against the grips</div>' : ''); tbsDrop(); palMark(tbsBox, tbsPal); }
  function bwHex(h) {   // a plain black or white thread by its color (some designers carry their own black and white)
    var m = /^#?([0-9a-f]{6})$/i.exec(String(h || '').trim()); if (!m) return false; var n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    return mx - mn < 14 && (mx < 40 || mn > 228); }
  function colorFees(hexes, names, inc) { var FR = trimFreeHex(), keep = [], H2 = [], N2 = []; hexes.forEach(function (h, k) { if (!FR[String(h || '').toLowerCase()]) { keep.push(k); H2.push(h); N2.push(names && names[k]); } });   // trim-only black/white: free
    if (keep.length < hexes.length) { var f2 = colorFees0(H2, N2, inc), out = hexes.map(function () { return 0; }); keep.forEach(function (k, n) { out[k] = f2[n]; }); return out; } return colorFees0(hexes, names, inc); }
  function colorFees0(hexes, names, inc) {   // each color's own price: the 3 included cover the dearest ones first; past that +$10, Black or White +$5
    var cost = hexes.map(function (h) { return isBW(names[h]) || bwHex(h) ? 5 : 10; }), ord = hexes.map(function (h, i) { return i; }).sort(function (a, b) { return cost[b] - cost[a] || a - b; }), free = ord.slice(0, inc);
    return hexes.map(function (h, i) { return (free.indexOf(i) < 0 ? cost[i] : 0) + (isSpec(h) ? 10 : 0); }); }
  function isSpec(h) {   // Ultra-UV metallics and Metallic Twists are +$10 each, included or not
    var w = dw(); if (!w || !h) return false; h = String(h); try { if (w.WL_TWIST && (w.WL_TWIST.has(h) || w.WL_TWIST.has(h.toLowerCase()) || w.WL_TWIST.has(h.toUpperCase()))) return true; } catch (e) {}
    try { return w.WL_THREADS.BRANDS.fuji.metallic.some(function (x) { return x.toLowerCase() === h.toLowerCase(); }); } catch (e) { return false; } }
  function colorDots(H, N, inc, pal, lab0, nm, pre) { pre = pre || 'u';   // the included colors, then the additional ones (each with its price) set apart
    var X = colorFees(H, N, inc).map(function (f, i) { return f - (isSpec(H[i]) ? 10 : 0); }), ord = colorOrder(H, X);
    var dot = function (i) { var h = H[i], sp = isSpec(h); return '<span class="rb-tbs-ucd"><button type="button" class="rb-tbs-dot' + (pal === pre + i ? ' on' : '') + '" data-c="' + pre + i + '" title="' + nm(h) + '" style="background:' + h + '"></button><small>' + (i === 0 && lab0 ? lab0 : '') +
      (X[i] || sp ? '<b class="rb-tbs-fee">+$' + (X[i] + (sp ? 10 : 0)) + '</b>' : '') + '</small></span>'; };
    var a = ord.filter(function (i) { return !X[i]; }), b = ord.filter(function (i) { return X[i]; });
    return '<div class="rb-uc-g">' + a.map(dot).join('') + '</div>' + (b.length ? '<div class="rb-uc-g rb-uc-add"><em>Additional</em>' + b.map(dot).join('') + '</div>' : ''); }
  function costBoard(L) {   // every extra cost, by name
    var tot = L.reduce(function (x, y) { return x + y[1]; }, 0);
    return '<div class="rb-tbs-board rb-cost">' + (L.length ? L.map(function (x) { return '<p><span>' + x[0] + '</span><em>+$' + x[1] + '</em></p>'; }).join('') + '<p class="tot"><span>Total extras</span><em>+$' + tot + '</em></p>' : '<p class="none"><span>No extra costs · everything is included</span></p>') + '</div>'; }
  function colorCostItems(H, N, inc, nm) { var F = colorFees(H, N, inc), L = []; H.forEach(function (h, i) { var sp = isSpec(h) ? 10 : 0, x = F[i] - sp;
      if (x) L.push(['Extra color \u00b7 ' + nm(h), x]); if (sp) L.push([nm(h) + ' (specialty)', sp]); }); return L; }
  function colorOrder(H, F) { return H.map(function (h, i) { return i; }).sort(function (a, b) { return (a === 0 ? -1 : 0) - (b === 0 ? -1 : 0) || (F[a] ? 1 : 0) - (F[b] ? 1 : 0) || a - b; }); }   // the first (Main / Trims) first, then the included colors, the paid ones on the right
  function tbsPF(T) { var N = tbsNames(), H = tbsColors(T); return tbFeeOf(tbCount(T)) + extraColorFee(H.map(function (h) { return N[h] || ''; }), 3) + H.filter(isSpec).length * 10; }   // a preset's price increase: extra saw blades / fades and colors past the 3 included
  function tbsColors(t) { var L = []; var add = function (h) { h = String(h || '').toLowerCase(); if (h && L.indexOf(h) < 0) L.push(h); }; add(t.c); (t.bands || []).concat(t.ends || []).forEach(function (b) { if (!b.fade) { add(b.c); if (b.saw) add(b.c2); } }); return L; }
  function palMark(box, key) {   // the color list highlights the color of the swatch that was tapped
    if (!box || !key) return; var dot = box.querySelector('[data-c="' + key + '"]'), cur = dot ? (dot.style.backgroundColor || getComputedStyle(dot).backgroundColor) : null;
    [].forEach.call(box.querySelectorAll('.rb-tbs-pal button[data-h]'), function (b) { b.classList.toggle('cur', !!cur && (b.style.backgroundColor || getComputedStyle(b).backgroundColor) === cur); }); }
  function tbsPalette(metOnly, top) { var G = []; try { G = dw().WL_THREADS.groups([]).slice(); } catch (e) {}
    if (metOnly) G = G.filter(function (g) { return /metallic|ultra-uv/i.test(g[0]) && !/twist/i.test(g[0]); });   // dragon scales: metallics only
    var tw = G.filter(function (g) { return /twist/i.test(g[0]); }); G = G.filter(function (g) { return !/twist/i.test(g[0]); }).concat(tw);   // Metallic Twist after Ultra-UV
    if (top && top.length) { var TN = tbsNames(); G.unshift(['On your wrap (included)', top.map(function (h) { return [TN[h] || 'Color', h]; })]); }
    return '<div class="rb-tbs-pal">' + PAL_BTNS + G.map(function (g) { return '<div><span>' + String(g[0]).replace(/\s*·.*$/, '') + (/twist|ultra-uv/i.test(g[0]) ? ' <b class="rb-tbs-fee">+$10 each</b>' : '') + '</span><p>' + g[1].map(function (x) { return '<button type="button" data-h="' + x[1] + '" title="' + String(x[0]).replace(/^\d+[A-Z]?\s+/, '') + '" style="background:' + x[1] + '"></button>'; }).join('') + '</p></div>'; }).join('') + '</div>'; }
  function tbsMakeBox() { var B = el('div', 'rb-tbs');   // the Trim Band designer (the Trim Band wrap's, and the Trim Bands step's): its own listeners, acting on whichever box is showing
 B.addEventListener('toggle', function (e) { var t = e.target; if (t.classList && t.classList.contains('rb-edit') && !t.classList.contains('rb-edit-plain')) S[t.dataset.ek || 'editOpenT'] = t.open; }, true);
      B.addEventListener('change', function (e) { if (e.target.closest && e.target.closest('.rb-tbs') !== B) return; tbsBox = B;   /* a box inside this one handles its own taps */ var n = e.target.closest('input[data-n]'); if (!n) return; S.tbsMine = true; var k = n.dataset.n, v = Math.round(+n.value);
        tbsPut(function (T) { var it = (k[0] === 'e' ? T.ends : T.bands)[parseInt(k.slice(1), 10)]; if (it && v > 0) it.t = Math.max(k === 'e0' && !tbsStep() && !it.fade && !it.saw ? 5 : 1, Math.min(it.fade ? 8 : 30, v)); }); });
      B.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('.rb-tbs') !== B) return; tbsBox = B;   /* a box inside this one handles its own taps */   // drag a row by its grip to move it up or down the list
        var g = e.target.closest('.rb-tbs-grip'); if (!g) return; e.preventDefault(); var row = g.closest('.rb-tbs-row'), k = row.dataset.r, kind = k[0], from = parseInt(k.slice(1), 10);
        var rows = [].filter.call(tbsBox.querySelectorAll('.rb-tbs-row[data-r]'), function (r) { return r.dataset.r[0] === kind; }), y0 = e.clientY, to = from;
        var mids = rows.map(function (r) { var b = r.getBoundingClientRect(); return b.top + b.height / 2; });
        row.classList.add('drag'); try { g.setPointerCapture(e.pointerId); } catch (x) {}
        var mv = function (ev) { var dy = ev.clientY - y0; row.style.transform = 'translateY(' + dy + 'px)'; var y = mids[from] + dy; to = mids.filter(function (m, i) { return i !== from && m < y; }).length;
          rows.forEach(function (r, i) { r.classList.toggle('drop-a', i === to && to > from); r.classList.toggle('drop-b', i === to && to < from); }); };
        var up = function () { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); row.style.transform = ''; row.classList.remove('drag');
          rows.forEach(function (r) { r.classList.remove('drop-a', 'drop-b'); }); if (to !== from) { S.tbsMine = true; tbsPal = null; tbsPut(function (T) { var Ls = kind === 'e' ? T.ends : T.bands, it = Ls.splice(from, 1)[0]; Ls.splice(to, 0, it); }); } };
        g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up); });
      B.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.rb-tbs') !== B) return; tbsBox = B;   /* a box inside this one handles its own taps */ if (B === tbsStepBox || B === tbsSplitBox) { var ed = B === tbsSplitBox || (e.target.closest && e.target.closest('.rb-oa')) ? 'other' : 'main'; if (S.tbEdit !== ed) { S.tbEdit = ed; lastView = null; view('trim'); } }   /* the 3D view goes to the trim bands being edited */ var b = e.target.closest('button'); if (!b) return; S.tbsMine = true; var d = b.dataset, w = dw(), hx = w ? threadHex(w) : null;
        if (d.p != null && b.classList.contains('on')) { var e2 = b.parentNode.querySelector(':scope > .rb-edit-in.rb-edit:not(.rb-edit-plain)'); if (e2) { S[tbsEK()] = !S[tbsEK()]; return tbsStep() ? tbsAll() : tbsRender(); } }   // tap the picked preset again: open / close its Edit This Wrap
        if (d.p != null) S[tbsEK()] = false;
        var at = function (T, k) { return k[0] === 'e' ? T.ends : T.bands; }, ix = function (k) { return parseInt(k.slice(1), 10); };
        if (d.p != null) { if (tbsSplit()) spState().sel = d.p; else if (tbsStep()) S.tbsSelS = d.p; else S.tbsSel = d.p; }
        if (tbSplitClick(d)) return;
        if (d.sp2) { S.splitPair = d.sp2 === 'sides'; updateAll(); return tbsRender(); }   // the Trim Band on the split: one in the center or one at each end
        if (d.p != null && tbsStep()) { var PS = tbsStepPresets(tbsCap()), px = PS[+d.p], bs = px ? { fee: px.fee, cost: trimCost(px.T) } : null; if (tbsSplit()) spState().base = bs; else { S.tbsBaseS = bs; tbsTilePick = true; } }   // what the picked preset costs, so edits add or take off from there
        if (d.p != null && tbsStep() && !tbsSplit()) tbsTilePick = true;
        if (d.p === 'solid') return tbsPut(function (T) { T.bands = []; T.ends = []; T.noFill = false; });
        if (d.tw) return tbsPut(function (T) { var q = Math.max(2, Math.min(12, Math.round((+T.mm || 20) / 3.175) + +d.tw)); T.mm = T.userMM = q * 3.175; });
        if (d.p === 'scratch' && tbsStep()) return tbsPut(function (T) { T.bands = [{ c: wrapHexes().filter(function (h) { return h !== String(T.c).toLowerCase(); })[0] || '#e7e5e3', t: 5 }]; T.ends = []; T.noFill = false; });   // one stripe to build on
        if (d.p === 'scratch') return tbsPut(function (T) { T.bands = [{ c: hx ? hx('9470 Metallic Bluefin') : '#1f4e9a', t: 2 }]; T.ends = [{ c: hx ? hx('9470 Metallic Bluefin') : '#1f4e9a', t: 5 }]; T.noFill = false; });   // just a center stripe and an end trim to build on
        if (d.p != null) return tbsPut(function (T) { var q = tbLenQ(), P = tbsStep() ? (tbsStepPresets(tbsCap())[+d.p] || {}).T : tbsPresets()[+d.p]; if (!P) return; T.c = P.c; T.bands = P.bands; T.ends = P.ends; T.noFill = P.noFill; if (!tbsStep()) T.mm = T.userMM = q * 6.35; });
        if (d.c) { var y0 = b.getBoundingClientRect().top, same = tbsPal === d.c && tbsPalOwner === B; if (same) palCancel(); else palOpen(); tbsPal = same ? null : d.c; tbsPalOwner = B; if (tbsStep()) tbsAll(); else tbsRender(); palPin(B, d.c, y0); return; }   // tapping the same swatch again: same as Cancel
        if (d.pc != null) { palCancel(); tbsPal = null; return tbsStep() ? tbsAll() : tbsRender(); }
        if (d.pd != null) { palSnap = null; palSnapSp = null; tbsPal = null; return tbsStep() ? tbsAll() : tbsRender(); }
        if (d.h && tbsPal === 'sp0') { spState().c = d.h; updateAll(); return tbsAll(); }   // the split's solid color
        if (d.h) { var k = tbsPal; return tbsPut(function (T) { if (k === 'u0') { T.c = d.h; return; }   // Main: just the color under everything
          if (/^u/.test(k)) { var old = tbsColors(T)[+k.slice(1)], sw = function (b) { if (String(b.c).toLowerCase() === old) b.c = d.h; if (b.saw && String(b.c2).toLowerCase() === old) b.c2 = d.h; }; if (String(T.c).toLowerCase() === old) T.c = d.h; T.bands.forEach(sw); T.ends.forEach(sw); return; } if (k === 'base') T.c = d.h; else { var L = at(T, k), it = L[ix(k)]; if (it) { if (/s$/.test(k)) it.c2 = d.h; else it.c = d.h; } } }); }
        if (d.s) return tbsPut(function (T) { var it = at(T, d.s)[ix(d.s)]; if (it) it.t = Math.max(d.s === 'e0' && !tbsStep() && !it.fade && !it.saw ? 5 : 1, Math.min(it.fade ? 8 : 30, (+it.t || 1) + +d.d)); });
        if (d.x) return tbsPut(function (T) { at(T, d.x).splice(ix(d.x), 1); tbsPal = null; });
        if (d.w) return tbsPut(function (T) { var it = at(T, d.w)[ix(d.w)]; if (it && it.saw) it.saw = d.v; });
        if (d.t) { S[tbsTabK()] = d.t; tbsPal = null; return tbsRender(); }
        if (d.a) return tbsPut(function (T) { var Ls = tbsTabV() === 'e' ? T.ends : T.bands, last = Ls[Ls.length - 1], main = hx ? hx('807 White') : '#e7e5e3';
          if (d.a === 'stripe') Ls.push({ c: last && !last.fade && last.c === main ? (hx ? hx('862 Black') : '#1c1416') : main, t: tbsTabV() === 'e' && !Ls.length || tbsStep() ? 5 : 2 });
          if (d.a === 'saw') Ls.push({ c: main, t: 1, saw: 'mid', c2: T.c || '#1c1416' });
          if (d.a === 'fade') Ls.push({ c: '', t: 3, fade: true }); });
        if (d.l) return tbsPut(function (T) { var q = Math.max(8, Math.min(48, tbLenQ() + 2 * +d.l)); T.mm = T.userMM = q * 6.35; });
        if (b.classList.contains('rb-tbs-adv')) { S.tbAdv = true; tbsSync(); updateAll(); } }); 
    return B; }
  var tbsWrapBox = null, tbsStepBox = null;
  function tbsPalG() { return tbsPal; }
  var tbsSplitBox = null, tbCostEl = null, tbsPalOwner = null, palSnapSp = null, TRIM_EACH = 2.5;
  function tbsTabK() { return tbsSplit() ? 'tbsTabP' : tbsStep() ? 'tbsTabS' : 'tbsTab'; }
  function tbsTabV() { var v = S[tbsTabK()]; return v === 'e' || v === 'b' ? v : tbsStep() ? 'e' : 'b'; }   // the Trim Bands step opens on the end stripes
  function tbsEK() { return tbsSplit() ? 'editOpenP' : tbsStep() ? 'editOpenS' : 'editOpenT'; }
  function tbsStep() { return !!tbsBox && (tbsBox === tbsStepBox || tbsBox === tbsSplitBox); }
  function tbsSplit() { return !!tbsBox && tbsBox === tbsSplitBox; }   // the split's own trim bands (Custom)
  function spState() { var df = slotDiff(), k = S.wrapId + '|' + wrapLoc() + (df ? '|d' : ''); if (trimTabSkip()) return { mode: 'same', w: k }; if (!S.spTrim || typeof S.spTrim !== 'object' || S.spTrim.w !== k) S.spTrim = { mode: 'solid', w: k };   /* starts matching the main trim bands (included); None or a change is up to them */ return S.spTrim; }   // a new wrap or wrap location: Both starts with the main trim bands on the split too, otherwise solid   // a new wrap: the split's trim bands start solid again
  function trimUnits(T) { if (!T) return 0; var base = String(T.c || '').toLowerCase(), n = 0, plain = function (b) { return !b.fade && !b.saw && String(b.c || '').toLowerCase() === base; };   // each stripe, saw blade or fade you can see on one band (center stripe once; the rest show on both sides)
    (T.bands || []).forEach(function (b, i) { if (!plain(b)) n += i ? 2 : 1; }); (T.ends || []).forEach(function (b) { if (!plain(b)) n += b.out ? 1 : 2; }); return n; }
  function trimCost(T) { if (!T) return 0; var base = String(T.c || '').toLowerCase(), n = 0;   // one trim band: $2.50 a stripe you can see (the center one once, the rest on both sides), $5 a saw blade set, $5 a fade
    var one = function (b, two) { if (b.fade || b.saw) return 5; if (String(b.c || '').toLowerCase() === base) return 0; return two ? 2 * TRIM_EACH : TRIM_EACH; };
    (T.bands || []).forEach(function (b, i) { n += one(b, i > 0); }); (T.ends || []).forEach(function (b) { n += one(b, true); }); return n; }
  function trimBandFee(T, base) { if (!trimUnits(T)) return 0; base = base || { fee: 0, cost: 0 }; var bc = base.cost != null ? +base.cost : 0; return Math.max(0, (+base.fee || 0) + trimCost(T) - bc); }   // a preset's price, then what's added (or taken off)
  function dgSlot(o) { return !!o && /dragon/.test(o.wrapId || ''); }   // dragon scales (with or without a wrap over them): their trim bands are the scale metal
  function trimTabSkip() {   // no Trim Bands step when every wrapped spot is dragon scales; only the split wrapped (the band above the foregrip) still gets it
    if (S.wrapMode === 'random' || S.noWrap) return false;
    var loc = wrapLoc(); if (loc === 'split' || otherBare()) return false;   // a bare split / foregrip still gets its trim band picked
    if (slotDiff()) { var here = { wrapId: S.wrapId }, m = S.wrapSlot === 'split' ? S.mainDesign : here, sp = S.wrapSlot === 'split' ? here : S.splitDesign; return dgSlot(m) && (!sp || dgSlot(sp)); }
    return dgSlot({ wrapId: S.wrapId }); }
  function trimStepOn() { return S.wrapMode !== 'random' && !S.noWrap && S.wrapId !== 'trim-band' && S.wrapId !== 'abalone' && !trimTabSkip(); }
  function trimKey(T) { if (!T) return ''; var k = function (b) { return [String(b.c || '').toLowerCase(), Math.round(+b.t || 0), b.saw || '', b.fade ? 1 : 0, b.saw ? String(b.c2 || '').toLowerCase() : ''].join(':'); }; return [String(T.c || '').toLowerCase()].concat((T.bands || []).map(k), ['|'], (T.ends || []).map(k)).join(','); }
  function trimFromStep() { var T = trimsNow(); return !!T && S.tbsLastT === trimKey(T); }   // trim stripes that came with a wrap preset are part of that wrap (no charge here)
  var tbsTilePick = false;
  function mainBandOn() { var T = trimsNow(); return trimStepOn() && !!call('isSplitGrip') && wrapLoc() === 'split' && !!T && T.on !== false; }   // the wrap only on the split: one more trim band just above the foregrip
  function mainTrimFee() { var T = trimsNow(); return trimStepOn() && T && T.on !== false && trimFromStep() ? 2 * trimBandFee(T, S.tbsBaseS) : 0; }   // 2 trim bands on the wrap
  function otherKind() { if (!splitTrims() || S.wrapId === 'trim-band') return ''; return wrapLoc() === 'split' ? 'fore' : 'split'; }   // the other trim bands: on the split (2), or above the foregrip (1) when only the split is wrapped
  function otherBare() { var K = otherKind(); return K === 'fore' || (K === 'split' && wrapLoc() === 'main'); }   // nothing wrapped there: trim bands are optional
  function otherNone() { return otherBare() && spState().mode === 'none'; }
  function otherN() { return otherKind() === 'fore' ? 1 : 2; }
  function splitSect() { return splitTrims() && S.wrapId !== 'trim-band' && wrapLoc() !== 'split'; }   // split grips: the split gets its own 2 trim bands
  function spTrim() { var o = spState(), M = trimsNow() || { c: '#1c1416', mm: 20 }, mm = +M.mm || 20;
    if (o.mode === 'same') return Object.assign(JSON.parse(JSON.stringify(M)), { on: true });
    if (o.mode === 'custom' && o.d) return Object.assign({ on: true, noFill: false }, JSON.parse(JSON.stringify(o.d)), { mm: mm });
    return { on: true, mm: mm, c: o.c || M.c || trimBlack(), bands: [], ends: [], noFill: false }; }   // starts as one solid band in the main trim color   // a different wrap on the split: solid in that wrap's own trim color
  function splitTrimFee() { if (!otherKind() || otherNone()) return 0; var o = spState(); if (o.mode !== 'custom') return 0;   // the same trim bands again: included
    return Math.max(0, 2 * trimBandFee(spTrim(), o.base) - mainTrimFee()); }   // extras are paid once: only what the split's own design adds over the main trim bands
  function tbSelName(sel) { return sel === 'wrap' ? 'As in the wrap design' : sel === 'solid' ? 'Preset 1 (Solid)' : sel === 'scratch' ? 'Build Your Own' : 'Preset ' + ((+sel || 0) + 2); }
  function tbsAll() { var k = tbsBox;   // the Trim Bands step: the main trim bands, the split's own (Custom), and the cost list
    if (tbsStepBox && tbsStepBox.isConnected && S.wrapId !== 'abalone') { tbsBox = tbsStepBox; tbsRender(); }
    if (tbsSplitBox) { var oaEl = document.querySelector('.rb-tb .rb-oa'); if (oaEl && tbsSplitBox.parentNode !== oaEl) oaEl.appendChild(tbsSplitBox); else if (!oaEl && tbCostEl && tbCostEl.parentNode && tbsSplitBox.parentNode !== tbCostEl.parentNode) tbCostEl.parentNode.insertBefore(tbsSplitBox, tbCostEl);   // its own design opens inside the split section
      var on = !!otherKind() && (!!S.oaOpen || S.wrapId !== 'abalone') && spState().mode === 'custom' && tbsSplitBox.isConnected; tbsSplitBox.style.display = on ? '' : 'none'; if (on) { tbsBox = tbsSplitBox; tbsRender(); } }
    tbsBox = k && k.isConnected ? k : tbsStepBox; tbCostPaint(); }
  function tbCostPaint() { if (!tbCostEl || !tbCostEl.isConnected) return; var L = [], mf = mainTrimFee(), sf = splitTrimFee(), cf = 0;
    try { cf = exView() ? 0 : (window.SFSW_colorExtraFee() || 0); } catch (e) {}
    if (mf) L.push(['Trim bands \u00b7 ' + tbSelName(S.tbsSelS == null ? 'solid' : String(S.tbsSelS)) + ' (2 bands)', mf]);
    if (sf) L.push([(otherKind() === 'fore' ? 'Foregrip trim band' : 'Split trim bands') + ' \u00b7 ' + (spState().mode === 'same' ? 'same as the main' : tbSelName(String(spState().sel || 'solid'))) + (otherKind() === 'fore' ? ' (1 band)' : ' (2 bands)'), sf]);
    if (cf) L.push(['Extra colors (wrap and trims)', cf]);
    tbCostEl.innerHTML = '<div class="rb-tbs">' + costBoard(L) + '</div>'; }
  function tbSplitClick(d) {   // the split's trim bands: Solid / Same as main / Custom, and the Solid color
    var o = spState();
    if (d.oa) { S.oaOpen = !S.oaOpen; tbsPal = null; var fg = otherKind() === 'fore'; try { view(S.oaOpen ? (fg ? 'trim' : 'splitwrap') : (fg ? 'splitwrap' : 'trim')); } catch (e) {} renderTB(); return true; }   // open it: the 3D view flies to those trim bands, close it: back to the main ones
    if (d.sm) { o.mode = d.sm; if (S.wrapId !== 'abalone') { var fgv = otherKind() === 'fore'; try { if (!(wrapLoc() === 'split')) view(fgv ? 'trim' : 'splitwrap'); } catch (e) {} } if (d.sm === 'custom' && !o.d) { var M = trimsNow() || {}; o.d = { c: o.c || trimBlack(), bands: [], ends: [] }; o.sel = 'solid'; o.base = null; } tbsPal = null; updateAll(); renderTB(); return true; }
    return false; }   // the Trim Bands step's designer (the trims at the wrap's ends), not the Trim Band wrap's
  function splitTrims() { return !!call('isSplitGrip') && S.wrapMode !== 'random' && !S.noWrap; }   // split grips: the split gets trim bands too, wrap or no wrap there
  function splitOnly() { return splitTrims() && S.wrapId !== 'trim-band' && wrapLoc() === 'main'; }   // nothing wrapped on the split: just the trim bands there
  function trimsNow() { if (S.wrapId === 'abalone') { var A = abTrim(); return { on: A.on, mm: A.mm, c: A.c, bands: [], ends: [] }; } var d = S.customDesign; return S.wrapMode !== 'random' && d && d.setup && d.setup.trims ? d.setup.trims : null; }   // the main wrap's trim bands, as designed
  function tbsSplitRow() { var K = otherKind(); if (!K) return ''; var o = spState(), m = o.mode || 'solid', T = spTrim(), N = tbsNames(), op = !!S.oaOpen, f = splitTrimFee();
    var btn = '<button type="button" class="rb-oa-btn" data-oa="1" aria-expanded="' + op + '">' + (K === 'fore' ? 'Trim Band on the Foregrip' : 'Trim Bands on the Split') + (f ? ' <b>+$' + f + '</b>' : '') + ' <span>' + (op ? '\u25b4' : '\u25be') + '</span></button>';
    var ab = S.wrapId === 'abalone'; if (!ab) { op = true; btn = '<div class="rb-tbs-h">' + (K === 'fore' ? 'Trim Band on the Foregrip' : 'Trim Bands on the Split') + '</div>'; } if (!op) return '<div class="rb-oa">' + btn + '</div>';
    return '<div class="rb-oa">' + btn + '<div class="rb-tbs-sub">' + (K === 'fore' ? '1 trim band, just above the foregrip' : '2 trim bands, one at each end of the split') + '</div><div class="rb-tbs-seg rb-tbs-pair">' +
      (otherBare() ? [['none', 'None']] : []).concat(ab ? [['solid', 'Solid'], ['same', 'Same as main'], ['custom', 'Custom']] : [['solid', 'Solid'], ['custom', 'Customize' + (splitTrimFee() ? ' +$' + splitTrimFee() : '')]]).map(function (x) { return '<button type="button" data-sm="' + x[0] + '" aria-pressed="' + (m === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      (m === 'solid' ? '<div class="rb-tbs-uc"><span>' + (K === 'fore' ? 'Band color' : 'Split color') + ' <small>tap to change it</small></span><div>' + colorDots([String(T.c).toLowerCase()], N, 99, tbsPal === 'sp0' && (tbsPalOwner === tbsBox || S.wrapId === 'abalone') ? 'sp0' : null, 'Trim', function (h) { return N[h] || 'Color'; }, 'sp') + '</div></div>' + (tbsPal === 'sp0' && (tbsPalOwner === tbsBox || S.wrapId === 'abalone') ? tbsPalette(false, wrapHexes()) : '') : '') + '</div>'; }
  function tbsSync() { var k = tbsBox; try { return tbsSync0(); } finally { if (k && k === tbsStepBox) tbsBox = k; } }   // the Trim Bands step's designer stays the one its own taps render
  function tbsSync0() {
    if (!dzBox) return; var on = tbsOn();
    if (!tbsWrapBox && on) { tbsWrapBox = tbsMakeBox(); dzBox.insertBefore(tbsWrapBox, dz); }
    if (tbsWrapBox) tbsBox = tbsWrapBox;
    if (!tbsWrapBox) return; tbsBox = tbsWrapBox;
    tbsBox.style.display = on ? '' : 'none'; dzBox.classList.toggle('rb-tbs-on', on);
    if (S.wrapId !== 'trim-band') S.tbsMine = false;   // another wrap: the Trim Band starts over on Preset 1 next time
    if (on && !S.tbsMine && !tbsBox.__on) { var c0 = tbsCap(); if (!c0) { clearTimeout(tbsTimer); tbsTimer = setTimeout(tbsSync, 400); return; }
      tbsBox.__on = true; return tbsPut(function (T) { var P = tbsPresets()[0]; T.c = P.c; T.bands = P.bands; T.ends = P.ends; T.noFill = P.noFill; T.mm = T.userMM = 50.8; }); }   // the designer opens on Preset 1, 2 in
    tbsBox.__on = on;
    if (on) tbsRender(); }
  // ── Diamond / Chevron: the simple designer (same feel as the Trim Band's): presets, your colors, thread lines, extras ──
  var dsBox = null, dsPal = null, dsTimer = null;
  function pickHere(id, anchor) {   // switch wrap from inside the designer: stay in it, and keep the page still (no jump to the top)
    window.__sfswStay = Date.now(); keepPlace(anchor || dsBox); window.pickWrap(id); }
  (function () {   // ticking a box that opens something: the box stays where it is on screen (the page doesn't jump)
    var stopAt = 0, user = function () { stopAt = 0; };
    ['wheel', 'touchstart', 'keydown'].forEach(function (ev) { addEventListener(ev, user, { passive: true }); });
    document.addEventListener('change', function (e) { var t = e.target; if (!t || t.type !== 'checkbox' || !t.closest('.rb-tbs, .rb-exs, .rb-modes, #rod-wrap-options, .cfg-section')) return;
      var sel = 'input[type=checkbox]' + [].map.call(t.attributes, function (a) { return /^data-|^id$|^name$/.test(a.name) ? '[' + a.name + '="' + String(a.value).replace(/"/g, '\\"') + '"]' : ''; }).join(''), y0 = t.getBoundingClientRect().top;
      if (sel === 'input[type=checkbox]') return; stopAt = Date.now() + 2200; window.__sfswStay = Date.now();
      (function hold() { if (Date.now() > stopAt) return; var el = [].filter.call(document.querySelectorAll(sel), function (x) { return x.offsetParent; })[0];
        if (el) { var dy = el.getBoundingClientRect().top - y0; if (Math.abs(dy) > 1) window.scrollTo({ top: scrollY + dy, behavior: 'instant' }); } requestAnimationFrame(hold); })(); }, true); })();
  function keepPlace(el) { if (!el) return; var y0 = el.getBoundingClientRect().top, t0 = Date.now();
    (function loop() { if (Date.now() - t0 > 4000) return; if (el.offsetParent) { var dy = el.getBoundingClientRect().top - y0; if (Math.abs(dy) > 1) window.scrollBy(0, dy); } requestAnimationFrame(loop); })(); }
  window.SFSW_keepPlace = keepPlace;
  function incN() { return !OVER_IDS[S.wrapId] ? (isCrossWrap() ? 4 : 3) : S.wrapId === 'abalone-over' && !crossOv() ? 3 : 4; }   // 4 colors included over dragon scales; over abalone 3 (4 with a cross wrap)
  function crossOv() { return !!OVER_IDS[S.wrapId] && S.overKind === 'cross' && S.wrapMode === 'build'; }   // a cross wrap over the scales: its own designer shows, with the dragon controls above it
  function cxOn() { var pr = presetOf(S.wrapId); return S.wrapMode === 'build' && !OVER_IDS[S.wrapId] && !!pr && pr.k === 'cross'; }   // the cross wraps' simple designer
  function dsOn() { if (crossOv()) return false; if (cxOn()) return true; var pr = presetOf(S.wrapId); return S.wrapMode === 'build' && (!OVER_IDS[S.wrapId] || S.wrapId === '2axis-dragon' || S.wrapId === 'abalone-over') && pr && pr.k === 'taper' && (/diamond|chevron/.test(pr.p) && !/dragon/i.test(S.wrapId) || S.wrapId === 'dragon' || S.wrapId === '2axis-dragon' || S.wrapId === 'abalone-over'); }   // and Dragon Scale (scales only)
  function dsPut(f, inr) { var w = dw(); if (!w || !w.wlCapture) return; var c = clean(w.wlCapture()); c.stripes = c.stripes || []; c.inner = c.inner || { on: false, pattern: 'diamond', place: 'center', auto: true, stripes: [] }; c.inner.stripes = c.inner.stripes || [];
    f(c); if (inr) c.inner.auto = false;   // the pattern between keeps the thread counts they set
    if (c.between && c.between.on && c.between.stripes && c.between.stripes.length && c.between.kind !== 'pattern') { var BS = c.between.stripes, bn = innerN({ inner: c.between }); if (bn < 2) BS[0].t = (+BS[0].t || 1) + 2 - bn; for (var bq = BS.length - 1, bo = bn - INNER_MAX; bo > 0 && bq >= 0; bq--) { var bc = Math.min(bo, (+BS[bq].t || 1) - 1); BS[bq].t = (+BS[bq].t || 1) - bc; bo -= bc; if (bo > 0 && BS.length > 1) { bo -= +BS[bq].t || 1; BS.splice(bq, 1); } } }   // a cross wrap's pattern between: 2 to 25 threads
    if (c.inner && c.inner.on && c.inner.stripes && c.inner.stripes.length && innerN(c) < 2) c.inner.stripes[0].t = (+c.inner.stripes[0].t || 1) + 2 - innerN(c);   // the pattern between: 2 threads at least
    if (c.inner && c.inner.on) { var over = innerN(c) - INNER_MAX, IS = c.inner.stripes; for (var q = IS.length - 1; over > 0 && q >= 0; q--) { var cut = Math.min(over, (+IS[q].t || 1) - 1); IS[q].t = (+IS[q].t || 1) - cut; over -= cut; if (over > 0 && IS.length > 1) { over -= +IS[q].t || 1; IS.splice(q, 1); } } }   // the pattern between: 25 threads at most
    try { w.wlApply(c); } catch (e) {} clearTimeout(readT); readT = setTimeout(readDesign, 120); dsRender(); }
  function dsColors(c) { var L = [], add = function (h) { h = String(h || '').toLowerCase(); if (h && L.indexOf(h) < 0) L.push(h); };
    var trOn = c.trims && c.trims.on !== false && !c.trims.noFill; if (trOn) add(c.trims.c);   // the trim color first (labeled Trims), when the trim's own color shows
    (c.stripes || []).forEach(function (s) { add(s.c); }); if (c.inner && c.inner.on) (c.inner.stripes || []).forEach(function (s) { add(s.c); }); if (trOn) add(c.trims.c); if (c.arms === 'cover') add(c.fillC); if (c.trims && c.trims.on !== false) (c.trims.bands || []).concat(c.trims.ends || []).forEach(function (x) { if (!x.fade) { add(x.c); if (x.saw) add(x.c2); } }); return L; }
  function editOpen(plain) { return plain ? '<details class="rb-edit rb-edit-plain" open><summary>Edit This Wrap</summary>' : '<details class="rb-edit"' + (S.editOpen ? ' open' : '') + '><summary>Edit This Wrap</summary>'; }   // starting from scratch: the thread lines show as is
  function mainColors(c) { return dsColors(Object.assign({}, c, { inner: { on: false } })); }   // the main wrap's colors (the pattern between has its own box)
  function inColors(c) { var L = []; ((c.inner && c.inner.stripes) || []).forEach(function (x) { var h = String(x.c || '').toLowerCase(); if (h && L.indexOf(h) < 0) L.push(h); }); return L; }
  function ovColors(c) { return dsColors(c).filter(scalesFree(c)); }   // the wrap over's own colors (the scales' metallic is not one of them)
  function presetSig(p) { return (p.trim || '') + '|' + (p.stripes || []).map(function (x) { return x[0]; }).join(','); }   // a preset by its colors (thread counts change with the axis)
  function dsPresetFee(p) { return dsPresetFee0(p) + presetClosedFee(p); }
  function dsPresetFee0(p) { var N = {}; [p.trim].concat((p.stripes || []).map(function (x) { return x[0]; })).concat(p.inner ? p.inner.stripes.map(function (x) { return x[0]; }) : []).forEach(function (n) { if (n) N[n] = 1; });
    var w = dw(), hx = w ? threadHex(w) : function (x) { return x; }; return extraColorFee(Object.keys(N), 3 + (p.inner && innerN({ inner: p.inner }) >= 10 ? 1 : 0)) + (p.inner ? innerTierFee(p.inner) : 0) + Object.keys(N).filter(function (n) { return isSpec(hx(n)); }).length * 10; }
  function dsTile(p, hx) { var S2 = (p.stripes || []).map(function (x) { return [hx(x[0]), x[1]]; }), L = S2.slice(1).reverse().concat(S2);   // the thread lines, mirrored around the center
    return '<div class="rb-tbs-strip" style="background:' + (hx(p.trim) || '#111') + '"><i class="f"></i><span class="rb-tbs-pat" style="flex:0 1 ' + Math.min(100, L.reduce(function (a, x) { return a + Math.max(1, +x[1] || 1); }, 0) * 1.6) + '%">' + L.map(function (x) { return '<i style="flex:' + Math.max(1, +x[1] || 1) + ' 1 0;background:' + x[0] + '"></i>'; }).join('') + '</span><i class="f"></i></div>'; }   // every preset picture the same size: the pattern scales to fit
  function dsInnerPresets(c) {   // a few looks for the pattern between, made from the colors already in the wrap, each at least a quarter of the main pattern's threads
    var H = dsColors(c), a = H[1] || H[0] || '#e7e5e3', b = H[2] || H[0] || '#1c1416', t = H[0] || a, d = H[3] || a, e = H[4] || b;
    var chv = c.inner && c.inner.pattern === 'chevron', main = (c.stripes || []).reduce(function (x, s) { return x + (+s.t || 1); }, 0), need = Math.max(chv ? 20 : 6, Math.ceil(main * 0.25));   // chevrons between: 20 threads at least
    var looks = chv ? [[[a, 1], [b, 3], [a, 2], [t, 3]], [[b, 4], [a, 1], [t, 2], [a, 1], [b, 2], [d, 4]], [[d, 3], [b, 1], [a, 2], [b, 1], [t, 2], [a, 1], [b, 2]],
        [[b, 2], [t, 2], [a, 2], [a, 2], [t, 2], [b, 2], [t, 2], [a, 2], [a, 2], [t, 2], [b, 2]],   // your colors 3,1,2,2,1,3,1,2,2,1,3
        [[t, 4], [a, 2], [b, 2], [a, 2], [t, 4], [b, 6]], [[a, 2], [b, 2], [a, 2], [b, 2]], [[t, 3], [a, 1], [b, 1], [a, 1], [t, 3]]]
      : [[[a, 1], [b, 3], [a, 2], [t, 3]], [[b, 2], [a, 1], [b, 1], [a, 3], [d, 2]], [[t, 1], [a, 2], [b, 1], [a, 1], [b, 2], [e, 3]], [[d, 3], [b, 1], [a, 2], [b, 1], [t, 2], [a, 1], [b, 2]],
        [[a, 1], [b, 2], [a, 1]], [[t, 2], [a, 2], [b, 2], [a, 2], [t, 2]], [[b, 1], [a, 1], [b, 1], [a, 1], [b, 1], [a, 1]], [[d, 2], [t, 1], [a, 3], [t, 1], [d, 2]]];   // 10 looks at least
    var small = [[[a, 2]], [[t, 1], [a, 2], [t, 1]]];   // cheaper looks first, kept at their own size: 2 threads (+$20) and 4 threads (+$40)
    var out = small.map(function (L) { return L.map(function (y) { return { c: y[0], t: y[1] }; }); }).concat(looks.map(function (L) { var sum = L.reduce(function (x, y) { return x + y[1]; }, 0), k = Math.max(1, need / sum);
      return L.map(function (y) { return { c: y[0], t: Math.max(1, Math.round(y[1] * k)) }; }); }));
    if (chv) { var hq = function (n) { try { return threadHex(dw())(n); } catch (x) { return n; } }, C13 = [['325 Fire Red', 2], ['807 White', 4], ['325 Fire Red', 2], ['807 White', 4], ['325 Fire Red', 4]].map(function (y) { return { c: hq(y[0]), t: y[1] }; });
      C13.meta = { place: 'against', chevTo: 'tip' }; out.push(C13); }   // chevron Preset 13's pattern between (red and white, up against the next chevron)
    var nT = function (L) { return Math.min(75, 5 * Math.max(2, L.reduce(function (x, y) { return x + (+y.t || 1); }, 0))); };
    return out.map(function (L, i) { return [L, i]; }).sort(function (A, B) { return nT(A[0]) - nT(B[0]) || A[1] - B[1]; }).map(function (A) { return A[0]; }); }   // in price order
  // Dragon Scale (scales only), set up like the diamond / chevron designer: axis, presets, length, angle, colors, extra costs
  var DG_PRESETS = [['9520 Metallic Green', '862 Black', '9520 Metallic Green'], ['9860 Metallic Silver', '862 Black', '9860 Metallic Silver', '30'], ['9460 Metallic Deep Blue', '862 Black', '9460 Metallic Deep Blue'],
    ['9130 Metallic Gold', '862 Black', '9130 Metallic Gold'], ['9300 Metallic Red', '862 Black', '9300 Metallic Red'], ['9470 Metallic Bluefin', '862 Black', '9470 Metallic Bluefin'], ['9600 Metallic Purple', '862 Black', '9600 Metallic Purple'],
    ['9710 Metallic Copper', '862 Black', '9710 Metallic Copper'], ['9870 Metallic Gunmetal', '807 White', '862 Black'], ['9880 Metallic Pearl', '9460 Metallic Deep Blue', '9460 Metallic Deep Blue']];   // [scales, scale lines, trims, angle]
  function dgTile(m, l, t) { return '<i class="rb-dg-tile" style="--m:' + m + ';--l:' + l + ';--t:' + t + '"></i>'; }
  var OVER_DIAMOND = [
    [['9870 Metallic Gunmetal', 1], ['807 White', 2], ['9870 Metallic Gunmetal', 4], ['807 White', 3], ['9470 Metallic Bluefin', 2], ['807 White', 3], ['9470 Metallic Bluefin', 4], ['807 White', 1]],
    [['9870 Metallic Gunmetal', 1], ['807 White', 1], ['9470 Metallic Bluefin', 2], ['807 White', 2], ['9870 Metallic Gunmetal', 2], ['807 White', 1]],
    [['9130 Metallic Gold', 1], ['479 Gulfstream', 4], ['807 White', 2], ['9130 Metallic Gold', 2], ['479 Gulfstream', 3]],
    [['862 Black', 8], ['850 Storm Cloud', 1], ['862 Black', 2], ['850 Storm Cloud', 2], ['862 Black', 1], ['850 Storm Cloud', 3], ['9100 Metallic Yellow Gold', 3], ['850 Storm Cloud', 2], ['9100 Metallic Yellow Gold', 2], ['850 Storm Cloud', 1], ['9100 Metallic Yellow Gold', 3]],
    [['807 White', 1], ['9870 Metallic Gunmetal', 2], ['9460 Metallic Deep Blue', 5], ['807 White', 1], ['9870 Metallic Gunmetal', 1], ['807 White', 1], ['9460 Metallic Deep Blue', 2]],
    [['862 Black', 3], ['9860 Metallic Silver', 1], ['862 Black', 1], ['9860 Metallic Silver', 1], ['841 Iron Ore', 4], ['9860 Metallic Silver', 2]],
    [['9100 Metallic Yellow Gold', 1], ['862 Black', 4], ['9100 Metallic Yellow Gold', 3], ['836 Forged Steel', 6], ['862 Black', 6], ['9100 Metallic Yellow Gold', 6], ['819 Ghost Grey', 2], ['862 Black', 2], ['9100 Metallic Yellow Gold', 2]],
    [['9100 Metallic Yellow Gold', 1], ['862 Black', 2], ['9100 Metallic Yellow Gold', 2], ['479 Gulfstream', 3], ['862 Black', 1], ['9860 Metallic Silver', 2]],
    [['807 White', 3], ['9520 Metallic Green', 2], ['862 Black', 1], ['9520 Metallic Green', 2], ['862 Black', 1], ['513 Guacamole', 4], ['807 White', 1], ['513 Guacamole', 2]],
    [['9860 Metallic Silver', 1], ['862 Black', 3], ['9860 Metallic Silver', 4], ['479 Gulfstream', 8], ['862S Metallic Twist Black/Silver', 2], ['862 Black', 3]],
    [['9860 Metallic Silver', 1], ['862 Black', 3], ['9860 Metallic Silver', 3], ['479 Gulfstream', 8], ['862S Metallic Twist Black/Silver', 2], ['862 Black', 3], ['479 Gulfstream', 1], ['862 Black', 2], ['479 Gulfstream', 2], ['862 Black', 1], ['479 Gulfstream', 3], ['9860 Metallic Silver', 1]],
    [['9860 Metallic Silver', 6], ['479 Gulfstream', 3], ['455 Cobalt', 1], ['479 Gulfstream', 2], ['455 Cobalt', 2], ['479 Gulfstream', 1], ['455 Cobalt', 3], ['836 Forged Steel', 1], ['455 Cobalt', 2], ['836 Forged Steel', 2], ['455 Cobalt', 1], ['836 Forged Steel', 3], ['807 White', 1], ['836 Forged Steel', 2], ['807 White', 2]],
    [['9860 Metallic Silver', 1], ['862 Black', 1], ['479 Gulfstream', 2], ['862S Metallic Twist Black/Silver', 1], ['862 Black', 1]],
    [['9860 Metallic Silver', 1], ['862 Black', 4], ['9860 Metallic Silver', 4], ['841 Iron Ore', 4], ['479 Gulfstream', 6], ['862S Metallic Twist Black/Silver', 2], ['479 Gulfstream', 3], ['841 Iron Ore', 3], ['479 Gulfstream', 4], ['9860 Metallic Silver', 2], ['862 Black', 1]]];
  var OVER_CHEVRON = [
    [['9860 Metallic Silver', 5], ['484 Deep Sea', 2], ['9860 Metallic Silver', 4], ['484 Deep Sea', 3], ['9860 Metallic Silver', 3], ['484 Deep Sea', 4], ['9860 Metallic Silver', 2], ['484 Deep Sea', 5]],
    [['807 White', 4], ['9470 Metallic Bluefin', 4], ['807 White', 4], ['9470 Metallic Bluefin', 4]],
    [['807 White', 4], ['9300 Metallic Red', 4], ['807 White', 2], ['9470 Metallic Bluefin', 2], ['807 White', 2], ['9470 Metallic Bluefin', 2], ['807 White', 2], ['9470 Metallic Bluefin', 2]],
    [['807 White', 3], ['9300 Metallic Red', 1], ['807 White', 2], ['9300 Metallic Red', 2], ['807 White', 1], ['9300 Metallic Red', 3], ['862 Black', 1], ['9300 Metallic Red', 2], ['862 Black', 2], ['9300 Metallic Red', 1], ['862 Black', 3]],
    [['404 Teal', 2], ['862 Black', 2], ['404 Teal', 2], ['862 Black', 2], ['404 Teal', 2]],
    [['862 Black', 7], ['9860 Metallic Silver', 2], ['862 Black', 2], ['9860 Metallic Silver', 2], ['841 Iron Ore', 9], ['9860 Metallic Silver', 5]],
    [['9130 Metallic Gold', 1], ['479 Gulfstream', 4], ['807 White', 2], ['9130 Metallic Gold', 2], ['479 Gulfstream', 3]],
    [['862 Black', 8], ['850 Storm Cloud', 1], ['862 Black', 2], ['850 Storm Cloud', 2], ['862 Black', 1], ['850 Storm Cloud', 3], ['9100 Metallic Yellow Gold', 3], ['850 Storm Cloud', 2], ['9100 Metallic Yellow Gold', 2], ['850 Storm Cloud', 1], ['9100 Metallic Yellow Gold', 3]],
    [['807 White', 5], ['862 Black', 2], ['807 White', 4], ['862 Black', 3], ['807 White', 3], ['862 Black', 4], ['807 White', 2], ['862 Black', 5], ['9860 Metallic Silver', 2]],
    [['807 White', 2], ['9860 Metallic Silver', 4], ['807 White', 3], ['9860 Metallic Silver', 3], ['807 White', 4], ['9860 Metallic Silver', 2], ['484 Deep Sea', 2], ['807 White', 4], ['484 Deep Sea', 3], ['807 White', 3], ['484 Deep Sea', 4], ['807 White', 2], ['9120 Metallic Goldenrod', 2], ['484 Deep Sea', 3], ['9120 Metallic Goldenrod', 3], ['484 Deep Sea', 2], ['9120 Metallic Goldenrod', 4]],
    [['807 White', 5], ['862 Black', 2], ['807 White', 4], ['862 Black', 3], ['807 White', 3], ['862 Black', 4], ['807 White', 2], ['862 Black', 5], ['9860 Metallic Silver', 2], ['862 Black', 4], ['9860 Metallic Silver', 3], ['862 Black', 3], ['9860 Metallic Silver', 4], ['862 Black', 2], ['9860 Metallic Silver', 5]],
    [['807 White', 3], ['9520 Metallic Green', 2], ['862 Black', 1], ['9520 Metallic Green', 2], ['862 Black', 1], ['513 Guacamole', 4], ['807 White', 1], ['513 Guacamole', 2]],
    [['807 White', 3], ['850 Storm Cloud', 1], ['807 White', 2], ['850 Storm Cloud', 2], ['807 White', 1], ['850 Storm Cloud', 3], ['862 Black', 1], ['850 Storm Cloud', 2], ['862 Black', 2], ['850 Storm Cloud', 1], ['862 Black', 3], ['325 Fire Red', 8], ['862 Black', 3]]];
  // wrap over presets: Example 1, then the picks from the regular diamond list (sized like Example 1); chevrons use the regular chevron presets
  var OVER_PRESETS = [[['9120 Metallic Goldenrod', 6], ['862 Black', 2], ['479 Gulfstream', 5], ['862 Black', 2], ['850 Storm Cloud', 5], ['807 White', 3], ['325 Fire Red', 5], ['807 White', 3], ['862 Black', 2], ['9120 Metallic Goldenrod', 5], ['862 Black', 2]]].concat(OVER_DIAMOND.map(function (P) { var t = P.reduce(function (a, x) { return a + x[1]; }, 0), k = 40 / t; return P.map(function (x) { return [x[0], Math.max(1, Math.round(x[1] * k))]; }); }));
  OVER_CHEVRON.push(OVER_PRESETS[0]);   // Example 1 (from the dragon wrap over) is a chevron preset too
  function ovList(c) { var pat = abOn() ? c.pattern : (c.dragon && c.dragon.over && c.dragon.over.pattern); return pat === 'chevron' ? OVER_CHEVRON : OVER_PRESETS; }
  window.SFSW_OVER_EX1 = OVER_PRESETS[0];
  function abOn() { return S.wrapId === 'abalone-over'; }   // the abalone wrap over: a plain diamond / chevron over the shell
  function dgOver(c, OV, nm) {   // the wrap over the scales: diamond or chevron, its axis, angle and thread lines, laid out like the diamond / chevron designer
    var chev = OV.pattern === 'chevron', L = c.stripes || [], oa = String(OV.angle || 45);
    var dot = function (k, h) { return '<button type="button" class="rb-tbs-dot" data-c="' + k + '" style="background:' + (h || '#1c1416') + '" aria-label="Change color"></button>'; };
    var row = function (s, i) { var k = 'm' + i; return '<div class="rb-tbs-row" data-r="' + k + '"><span class="rb-tbs-grip" title="Drag to move">⠇⠇</span><span class="rb-tbs-lab">' + (i === 0 ? 'Center' : 'Line ' + (i + 1)) + '</span><span class="rb-tbs-dots">' + dot(k, s.c) + '</span><span class="rb-tbs-n">' + nm(s.c) + (isSpec(s.c) ? ' <b class="rb-tbs-rf">+$10</b>' : '') + '</span>' +
      '<span class="rb-tbs-ctl"><span class="rb-tbs-step"><button type="button" data-s="' + k + '" data-d="-1" aria-label="Fewer threads">−</button><input class="rb-tbs-num" type="number" inputmode="numeric" min="1" max="40" data-n="' + k + '" value="' + (+s.t || 1) + '" aria-label="Threads"><button type="button" data-s="' + k + '" data-d="1" aria-label="More threads">+</button></span></span>' +
      '<button type="button" class="rb-tbs-x" data-x="' + k + '" aria-label="Remove">×</button></div>' + (dsPal === k ? tbsPalette() : ''); };
    var seg = function (key, opts, cur) { return '<div class="rb-tbs-seg" style="margin-top:0">' + opts.map(function (o) { return '<button type="button" data-' + key + '="' + o[0] + '" aria-pressed="' + (String(cur) === String(o[0])) + '">' + o[1] + '</button>'; }).join('') + '</div>'; };
    var head = '<div class="rb-tbs-uc rb-dg-ovbox"><div class="rb-tbs-h">' + (abOn() ? 'Wrap over the shell' : 'Wrap over the scales') + '</div>' +
      '<div class="rb-tbs-sub">Pattern</div>' + seg('dovp', [['diamond', 'Diamond'], ['chevron', 'Chevron']].concat([['cross', 'Cross wrap <small>+$125</small>']]), OV.pattern || 'diamond') +
      '<div class="rb-tbs-sub">Axis</div>' + seg('dova', [[2, '2 Axis'], [4, '4 Axis <small>+$' + ov4Fee() + '</small>']], +OV.axes || 2);
    var w0 = dw(), hx0 = w0 ? threadHex(w0) : function (x) { return x; }, NN = tbsNames();
    var ovFee = function (P) { var hs = []; P.forEach(function (x) { var h = String(hx0(x[0])).toLowerCase(); if (hs.indexOf(h) < 0) hs.push(h); }); return extraColorFee(hs.map(function (h) { return NN[h] || ''; }), incN()) + hs.filter(isSpec).length * 10; };
    var presets = OV.pattern === 'cross' ? '' : '<div class="rb-tbs-sub">Design your Wrap</div><div class="rb-tbs-looks"><button type="button" data-ovp="s"' + (S.ovSel === 's' ? ' class="on"' : '') + '>' + dsTile({ trim: '', stripes: [['9470 Metallic Bluefin', 2]] }, hx0) + '<span>Build your own</span></button>' + (function (LP) { var F = LP.map(ovFee), ord = LP.map(function (P, i) { return i; }).sort(function (a, b) { return (LP === OVER_PRESETS ? (a === 1 ? -1 : 0) - (b === 1 ? -1 : 0) : 0) || F[a] - F[b] || a - b; });   /* cheapest first, the plain 2-color look pinned as Preset 1 */ return ord.map(function (i, k) { return [LP[i], i, k]; }); })(OV.pattern === 'chevron' ? OVER_CHEVRON : OVER_PRESETS).map(function (Q) { var P = Q[0], i = Q[1], f = ovFee(P); return '<button type="button" data-ovp="' + i + '"' + (S.ovSel === i ? ' class="on"' : '') + '>' + dsTile({ trim: '', stripes: P }, hx0) + '<span>Preset ' + (Q[2] + 1) + (f ? ' <b class="rb-tbs-fee">+$' + f + '</b>' : ' <small class="rb-tbs-free">Included</small>') + '</span></button>'; }).join('') + '</div>';
    if (OV.pattern !== 'cross') head += '<div class="rb-tbs-sub">Thread angle</div>' + seg('dovg', [['45', 'Square 45°'], ['30', '30°'], ['60', '60°']], oa) +
      (chev ? '<div class="rb-tbs-sub">Points toward</div>' + seg('cto', [['tip', 'The tip'], ['butt', 'The butt']], c.chevTo || 'butt') : '');   // angle first, then the presets
    head += presets;
    if (OV.pattern === 'cross') { var po = []; try { po = [].map.call(dw().document.getElementById('pat').options, function (o) { return [o.value, o.textContent]; }); } catch (e) {}
      var q = wrapLen(), lf = lenFee(), T = c.trims || {};
      return head + (po.length ? '<div class="rb-tbs-sub">Cross wrap design</div><select class="rb-cx-pat" data-cxsel="1">' + po.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === c.xpat ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' : '') +
        '<div class="rb-tbs-uc"><span>Your colors <em class="rb-tbs-inc">' + incN() + ' colors included</em><small>tap one to change it</small></span><div>' + colorDots(ovColors(c), NN, incN(), dsPal, '', nm) + '</div></div>' + (/^u/.test(dsPal || '') ? tbsPalette() : '') +
        '</div>'; }   // a cross wrap over: only its colors change (the design comes from the list above)   // no trims here: the Trim Bands step does those
    return head +
      '<div class="rb-tbs-uc"><span>Your colors <em class="rb-tbs-inc">' + incN() + ' colors included</em><small>tap one to swap it everywhere</small></span><div>' + colorDots(ovColors(c), NN, incN(), dsPal, '', nm) + '</div></div>' + (/^u/.test(dsPal || '') ? tbsPalette() : '') +
      editOpen(S.ovSel === 's') + '<div class="rb-tbs-sub">Thread lines <small>center line first · ' + incN() + ' colors included, +$10 each extra (Black or White +$5)</small></div><div class="rb-tbs-rows" data-k="m">' + (L.length ? L.map(row).join('') : '<p class="rb-tbs-empty">No thread lines yet. Add one below.</p>') + '</div>' +
      '<div class="rb-tbs-add"><button type="button" data-a="line">+ Thread line</button></div></details></div>'; }
  function abRender(c, w) {   // the abalone wrap over, set up like the dragon scales' wrap over
    var CX = crossOv(); if (CX) { if (c.trims && c.trims.on !== false) setTimeout(function () { dsPut(function (c2) { if (c2.trims) c2.trims.on = false; }); }, 0);   /* a cross wrap over the shell: no trims of its own */
      c = { pattern: 'cross', axes: (S.overAx = +c.axes === 4 ? 4 : 2), stripes: c.stripes, trims: c.trims, xpat: c.pat }; }
    var N = tbsNames(), nm = function (h) { return N[String(h || '').toLowerCase()] || 'Color'; }, OV = { on: true, pattern: CX ? 'cross' : c.pattern === 'chevron' ? 'chevron' : 'diamond', axes: +c.axes === 4 ? 4 : 2, angle: c.angle || 45 };
    var ow = wrapById('abalone-over'), od = ow ? (ow.adder || 0) - ((wrapById('abalone') || {}).adder || 0) : 0, costs = [['Wrap over the shell', od]];
    if (OV.axes === 4) costs.push(['4 axis wrap over', ov4Fee()]); if (CX) costs.push(['Cross wrap over the shell', 125]);
    var XD = (S.customDesign && S.customDesign.colors) || [], XU = XD.map(function (x) { return String(x.hex || '').toLowerCase(); }), o = {}; XD.forEach(function (x, i) { o[XU[i]] = x.name; });
    costs = costs.concat(colorCostItems(XU, o, incN(), nm));
    var abw0 = wrapById('abalone') || {}, sh0 = S.abaloneColorIdx || 0, L0 = wrapLen();   // the shell's own settings first, like the dragon scales'
    dsBox.innerHTML = '<div class="rb-tbs-h">Shell color</div><div class="rb-abx-sh rb-ab-top">' + (abw0.colors || []).map(function (cn, k) { return '<button type="button" data-abc="' + k + '" class="' + (sh0 === k ? 'on' : '') + '">' + cn + '</button>'; }).join('') + '</div>' +
      '<div class="rb-tbbc" style="justify-content:center"><span>Pattern length</span><button type="button" data-abl="-1"' + (L0 <= MIN_LEN ? ' disabled' : '') + ' aria-label="Shorter">\u2212</button><b>' + L0 + ' in</b><button type="button" data-abl="1"' + (L0 >= 9 ? ' disabled' : '') + ' aria-label="Longer">+</button></div><small class="rb-tbbcn">5 in & under +$30 \u00b7 6\u20139 in +$60 · wrap over +$25 up to 5 in, +$50 for 6\u20139 in</small>' +
      '<div class="rb-ds-exs"><label class="rb-ds-ex rb-dg-over"><input type="checkbox" data-abover="1" checked> <b>Add a wrap over</b>' + (od > 0 ? ' <em>+$' + od + '</em>' : '') + '</label></div>' + dgOver(c, OV, nm) +
      '<div class="rb-tbs-h">Extra costs</div>' + costBoard(costs);
  }   // a new abalone wrap over opens on Preset 1 (Example 1)
  function dgRender(c, w) { var CX = !c, xc = null; if (CX) { try { xc = w.wlCapture(); } catch (e) {} if (!xc || !xc.stripes) { clearTimeout(dsTimer); dsTimer = setTimeout(dsRender, 400); return; } if (xc.trims && xc.trims.on !== false) { setTimeout(function () { dsPut(function (c2) { if (c2.trims) c2.trims.on = false; }); }, 0); }   /* cross wrap over: no trims of its own */
      c = { dragon: { metal: (S.dgUnder || {}).metal || '#8c8f94', over: { on: true, pattern: 'cross', axes: (S.overAx = +xc.axes === 4 ? 4 : 2) } }, axes: (S.dgUnder || {}).sax || 8, angle: (S.dgUnder || {}).angle || 45, stripes: xc.stripes, trims: xc.trims, xpat: xc.pat }; }
    var hx = threadHex(w), N = tbsNames(), nm = function (h) { return N[String(h || '').toLowerCase()] || 'Color'; }, D = c.dragon || {}, ax = +c.axes || 8, ang = String(c.angle || 45), q = wrapLen(), lf = lenFee();
    var dot = function (k, h, lab) { return '<button type="button" class="rb-tbs-dot" data-c="' + k + '" style="background:' + (h || '#1c1416') + '" aria-label="Change ' + lab + '"></button>'; };
    var H = [D.metal, D.line, c.trims && c.trims.c].map(function (h) { return String(h || '').toLowerCase(); }), U = []; H.forEach(function (h) { if (h && U.indexOf(h) < 0) U.push(h); });
    var tileFee = function (p) { var hs = [hx(p[0]), hx(p[1]), hx(p[2])].map(function (h) { return String(h).toLowerCase(); }).filter(function (h, i, a) { return a.indexOf(h) === i; }); return (DRAG_AX[ax] || 0) + extraColorFee(hs.map(function (h) { return N[h] || ''; }), 3) + hs.filter(isSpec).length * 10; };
    var slot = function (k, h, lab) { return '<div class="rb-dg-slot"><span class="rb-tbs-lab">' + lab + '</span>' + dot(k, h, lab) + '<span class="rb-tbs-n">' + nm(h) + '</span></div>' + (dsPal === k ? tbsPalette(k === 'dm') : ''); };
    var costs = [].concat(DRAG_AX[ax] ? [[ax + ' axis scales', DRAG_AX[ax]]] : [], lf ? [['Wrap length ' + q + ' in', lf]] : [], (function () { var XD = (S.customDesign && S.customDesign.colors && S.customDesign.colors.length) ? S.customDesign.colors : U.map(function (h) { return { hex: h, name: N[h] || '' }; }), XU = XD.map(function (x) { return String(x.hex || '').toLowerCase(); }), o = {}; XD.forEach(function (x, i) { o[XU[i]] = x.name; }); if (!CX && S.wrapId === '2axis-dragon') XU = XU.filter(scalesFree(c)); return colorCostItems(XU, o, incN(), nm); })());   // the same colors the price counts
    var ow = wrapById('2axis-dragon'), od = ow ? (ow.adder || 0) - ((wrapById('dragon') || {}).adder || 0) : 0;
    var G = []; try { G = w.WL_THREADS.groups([]).filter(function (g) { return /^Metallic ·|^Ultra-UV/.test(g[0]); }); } catch (e) {}
    var cm = String(D.metal || '').toLowerCase(), OV = D.over && D.over.on && S.wrapId === '2axis-dragon' ? D.over : { on: false };
    if (!CX && S.wrapId === 'dragon') { costs = costs.filter(function (x) { return !/^Extra color|specialty/i.test(x[0]) || /specialty/i.test(x[0]) && String(x[0]).indexOf(nm(D.metal)) === 0; }); }   // scales only: no color charges (an Ultra-UV metallic still shows)
    if (OV.on) costs = costs.filter(function (x) { return !/axis scales/.test(x[0]); });   /* the scales' axis is part of the wrap over price */
    if (OV.on) costs.unshift(['Wrap over the scales', od]);
    if (+OV.axes === 4 && OV.on) costs.splice(1, 0, ['4 axis wrap over', ov4Fee()]);
    if (CX) { costs.splice(1, 0, ['Cross wrap over the scales', 125]); var XD = (S.customDesign && S.customDesign.colors) || [], XU = XD.map(function (x) { return String(x.hex || hx(x.name) || '').toLowerCase(); });   /* the same colors the price counts */
      costs = costs.filter(function (x) { return !/^Extra color|specialty/i.test(x[0]); }).concat(colorCostItems(XU, (function () { var o = {}; XD.forEach(function (x, i) { o[XU[i]] = x.name; }); return o; })(), incN(), nm)); }
    var top = '<div class="rb-tbbc" style="margin-top:0"><span>Wrap length</span><button type="button" data-l="-1"' + (q <= MIN_LEN ? ' disabled' : '') + ' aria-label="Shorter">\u2212</button><b>' + q + ' in</b><button type="button" data-l="1"' + (q >= MAX_LEN() ? ' disabled' : '') + ' aria-label="Longer">+</button>' +
        '<em>' + (lf ? '+$' + lf : '') + '</em></div><small class="rb-tbbcn">' + BASE_LEN() + ' in included · +$' + LEN_RATE() + ' per extra inch</small>' +
      '<div class="rb-tbs-h">Scales axis</div><div class="rb-tbs-seg rb-ds-axis" style="margin-top:0">' + [8, 16, 32].map(function (a) { return '<button type="button" data-dga="' + a + '" aria-pressed="' + (a === ax) + '">' + a + ' Axis' + (DRAG_AX[a] ? ' <small>+$' + DRAG_AX[a] + '</small>' : '') + '</button>'; }).join('') + '</div>' +
      '<div class="rb-ds-ang"><div><div class="rb-tbs-h">Scales thread angle</div><div class="rb-tbs-seg" style="margin-top:0">' + [['45', 'Square 45°'], ['30', '30°'], ['60', '60°']].map(function (o) { return '<button type="button" data-ang="' + o[0] + '" aria-pressed="' + (ang === o[0]) + '"' + (ax === 32 && o[0] !== '45' ? ' disabled title="32 axis scales are wrapped at 45°"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div></div></div>';   // the scales' own axis / length / angle: always shown, wrap over or not
    var metBox = '<div class="rb-tbs-uc rb-dg-met"><div class="rb-tbs-h">Scales metallic <small>' + nm(D.metal) + '</small></div>' + G.map(function (g) { return '<div class="rb-dgg"><small>' + String(g[0]).replace(/\s*·.*$/, '') + (/ultra-uv/i.test(g[0]) ? ' · +$10' : ' · included') + '</small><p>' + g[1].map(function (x) { return '<button type="button" data-dgm="' + x[1] + '" title="' + String(x[0]).replace(/^\d+[A-Z]?\s+/, '') + '" aria-pressed="' + (String(x[1]).toLowerCase() === cm) + '" style="background:radial-gradient(circle at 32% 28%,rgba(255,255,255,.75),transparent 42%),' + x[1] + '"></button>'; }).join('') + '</p></div>'; }).join('') + '</div>';
    if (CX) { dsBox.innerHTML = top + metBox + '<div class="rb-ds-exs"><label class="rb-ds-ex rb-dg-over"><input type="checkbox" data-dgover="1" checked> <b>Add a wrap over</b>' + (od > 0 ? ' <em>+$' + od + '</em>' : '') + '</label></div>' + dgOver(c, OV, nm) + '<div class="rb-tbs-h">Extra costs</div>' + costBoard(costs.filter(function (x) { return !/axis scales/.test(x[0]); })); return; }
    dsBox.innerHTML = top +
      metBox +
      '<div class="rb-ds-exs"><label class="rb-ds-ex rb-dg-over"><input type="checkbox" data-dgover="1"' + (OV.on ? ' checked' : '') + '> <b>Add a wrap over</b>' + (od > 0 ? ' <em>+$' + od + '</em>' : '') + '</label></div>' +
      (OV.on ? dgOver(c, OV, nm) : '') +
      '<div class="rb-tbs-h">Extra costs</div>' + costBoard(costs);
  }
  function dsRender() { dsRender0(); try { palMark(dsBox, dsPal); } catch (e) {} if (dsBox && (abOn() || OVER_IDS[S.wrapId])) try { dsDrop(); } catch (e) {} if (S.ovFresh && dsBox) { var b0 = [].filter.call(dsBox.querySelectorAll('[data-ovp]'), function (b) { return b.dataset.ovp !== 's'; })[0]; if (b0) { S.ovFresh = false; b0.click(); } } }   // a new wrap over opens on its Preset 1
  function dsDrop() {   // the diamond designer: each preset opens its own Edit This Wrap right under it
    var uc = dsBox.querySelector(':scope > .rb-tbs-uc:not(.rb-dg-met):not(.rb-dg-ovbox), :scope > .rb-tbs-looks > .rb-tbs-uc'), ang = dsBox.querySelector(':scope > .rb-ds-ang'), ed = dsBox.querySelector(':scope > .rb-edit, :scope > .rb-tbs-looks > .rb-edit'), grid = dsBox.querySelector(':scope > .rb-tbs-looks');
    var upal = uc && uc.nextElementSibling && uc.nextElementSibling.classList.contains('rb-tbs-pal') ? uc.nextElementSibling : null;   // a color list opened from Your colors moves with it
    var bd = uc && uc.querySelector('.rb-cost'); if (bd) { var hh = document.createElement('div'); hh.className = 'rb-tbs-h'; hh.textContent = 'Extra costs'; dsBox.appendChild(hh); dsBox.appendChild(bd); }   // the extra costs go to the bottom of the designer
    var top0 = function () { if (uc && ang) { ang.parentNode.insertBefore(uc, ang.nextSibling); if (upal) uc.parentNode.insertBefore(upal, uc.nextSibling); } };
    if (!dropUnder(grid, uc, upal, ed, 'editOpen')) top0();
    var ob = dsBox.querySelector('.rb-dg-ovbox');   // the wrap over: the same, inside its own box
    if (ob) { var ouc = ob.querySelector(':scope > .rb-tbs-uc, :scope > .rb-tbs-looks > .rb-tbs-uc'), opal = ouc && ouc.nextElementSibling && ouc.nextElementSibling.classList.contains('rb-tbs-pal') ? ouc.nextElementSibling : null;
      dropUnder(ob.querySelector(':scope > .rb-tbs-looks'), ouc, opal, ob.querySelector(':scope > .rb-edit, :scope > .rb-tbs-looks > .rb-edit'), 'editOpen'); }
    var ib = dsBox.querySelector('.rb-ds-inner');   // the pattern between: its thread lines open under its picked preset
    if (ib) { var iuc = ib.querySelector(':scope > .rb-in-uc, :scope > .rb-tbs-looks > .rb-in-uc'), ipal = iuc && iuc.nextElementSibling && iuc.nextElementSibling.classList.contains('rb-tbs-pal') ? iuc.nextElementSibling : null;
      dropUnder(ib.querySelector(':scope > .rb-tbs-looks'), iuc, ipal, ib.querySelector(':scope > .rb-edit, :scope > .rb-tbs-looks > .rb-edit'), 'editOpenI'); }
    if (!dsDrop.rz) { dsDrop.rz = 1; addEventListener('resize', function () { var e = dsBox && dsBox.querySelector('.rb-edit-in'); if (e) dsDrop(); }); } }
  function dropUnder(grid, uc, upal, ed, key) {   // a preset list: the picked preset's colors, then its Edit This Wrap, right under that preset's row
    if (!ed || !grid) return false; var on = grid.querySelector(':scope > button.on'); if (!on) { if (!grid.classList.contains('rb-cx-looks')) ed.remove(); return grid.classList.contains('rb-cx-looks'); }   // (a cross wrap design picked from the list: its colors and Edit This Wrap stay below)   // no preset picked: nothing to edit yet
    ed.dataset.ek = key; ed.classList.add('rb-edit-in'); if (!ed.classList.contains('rb-edit-plain')) ed.open = S[key] === true;
    var place = function () { var tiles = [].slice.call(grid.querySelectorAll(':scope > button')), top = on.offsetTop, last = on; tiles.forEach(function (t) { if (t.offsetTop === top) last = t; });
      if (uc) { uc.classList.add('rb-edit-in'); if (last.nextSibling !== uc) grid.insertBefore(uc, last.nextSibling); if (upal) { upal.classList.add('rb-edit-in'); grid.insertBefore(upal, uc.nextSibling); } }
      var aft = upal || uc || last; if (aft.nextSibling !== ed) grid.insertBefore(ed, aft.nextSibling); };
    place(); requestAnimationFrame(place); return true; }
  var MC0 = null;
  async function cxPreset(i) { var w = dw(), R = ((presetOf(S.wrapId) || {}).recs || []).filter(function (r) { return r && r.pat; })[i]; if (!w || !R) return; S.cxSel = i; S.editOpen = false;   // a cross wrap preset: its design, then its colors, size and pattern between
    try { var ps = w.document.getElementById('pat'); ps.value = R.pat; ps.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {}
    await new Promise(function (r) { setTimeout(r, 450); }); try { var c2 = w.wlCapture(); c2.pat = R.pat; if (R.cs) crossRec(w, c2, R); else if (c2.between) c2.between = Object.assign({}, c2.between, { on: false }); w.wlApply(c2); } catch (x) {}
    clearTimeout(readT); readT = setTimeout(readDesign, 150); setTimeout(dsRender, 300); }
  var CX_BETWEEN = [   // the cross wraps' pattern-between presets (Example 3's diamond between, with Color filler; Example 1's)
    { kind: 'diamond', fill: '862 Black', cs: [['807 White', 2], ['361 Neon Pink', 4], ['404 Teal', 4], ['807 White', 1], ['862 Black', 32]] },
    { kind: 'diamond', cs: [['9300 Metallic Red', 8], ['862 Black', 31]] } ];
  function cxBetweens(c) {   // a cross wrap's pattern-between presets: Example 3's (with Color filler) and Example 1's, then looks made from the wrap's colors
    var hq = function (n) { try { return threadHex(dw())(n); } catch (x) { return n; } }, B = c.between || {};
    var MCo = []; (c.stripes || []).forEach(function (x) { var h = String(x.c || '').toLowerCase(); if (h && MCo.indexOf(h) < 0) MCo.push(h); });
    var L = CX_BETWEEN.filter(function (P) { return (P.kind || 'diamond') === (B.kind || 'diamond'); }).map(function (P) { var seen = []; return { cs: P.cs.map(function (x) { var k = seen.indexOf(x[0]); if (k < 0) { seen.push(x[0]); k = seen.length - 1; } return { c: MCo.length ? MCo[k % MCo.length] : hq(x[0]), t: x[1] }; }) }; });   // Example 3's and Example 1's patterns, in the main cross wrap's colors
    var gen = dsInnerPresets({ stripes: c.stripes || [], trims: { on: false }, inner: { pattern: B.kind === 'chevron' ? 'chevron' : 'diamond' } }).map(function (S2) { return { cs: S2.map(function (x) { return { c: x.c, t: x.t }; }), meta: S2.meta }; });
    var all = gen.concat(L), fee = function (P) { return innerTierFee({ stripes: P.cs }); };
    return all.map(function (P, i) { return [P, i]; }).sort(function (A, B) { return fee(A[0]) - fee(B[0]) || A[1] - B[1]; }).map(function (A) { return A[0]; }); }   // the same presets as the other pattern betweens, plus Example 3's and Example 1's, in price order
  function cxRender(w) {   // a cross wrap, laid out like the other designers: axis, length, its design, colors, Edit This Wrap, extras
    var c = null; try { c = w.wlCapture(); } catch (e) {} if (!c || !c.stripes || !c.pat) { clearTimeout(dsTimer); dsTimer = setTimeout(dsRender, 400); return; }
    var hx = threadHex(w), N = tbsNames(), nm = function (h) { var n = N[String(h || '').toLowerCase()]; if (n) return n; try { return String((w.WL_THREADS.fullName || w.WL_THREADS.name)(h) || 'Color').replace(/^\d+[A-Z]?\s+/, ''); } catch (e) { return 'Color'; } };
    MC0 = null; var PR = ((presetOf(S.wrapId) || {}).recs || []).filter(function (r) { return r && r.pat; });
    var po = []; try { po = [].map.call(w.document.getElementById('pat').options, function (o) { return [o.value, o.textContent]; }).filter(function (o) { return !/^\s*Preset\s*\d/i.test(o[1]); }); } catch (e) {}   // the designs only (no Preset 1-3)
    var q = wrapLen(), lf = lenFee(), fam = famOf(S.wrapId);
    var axh = fam && !fam.check && fam.ids.length > 1 ? '<div class="rb-tbs-h">Axis</div><div class="rb-tbs-seg rb-ds-axis" style="margin-top:0">' + fam.ids.map(function (fid, k) { var fw = wrapById(fid), a0 = (wrapById(fam.ids[0]) || {}).adder || 0, a = fw && fw.adder ? fw.adder - a0 : 0;
      return '<button type="button" data-ax="' + fid + '" aria-pressed="' + (fid === S.wrapId) + '">' + (fam.labels ? fam.labels[k] : fam.ax[k] + ' Axis') + (a > 0 ? ' <small>+$' + a + '</small>' : '') + '</button>'; }).join('') + '</div>' : '';
    var lenH = '<div class="rb-tbbc" style="margin-top:0"><span>Wrap length</span><button type="button" data-l="-1"' + (q <= MIN_LEN ? ' disabled' : '') + ' aria-label="Shorter">−</button><b>' + q + ' in</b><button type="button" data-l="1"' + (q >= MAX_LEN() ? ' disabled' : '') + ' aria-label="Longer">+</button><small>' + (lf ? '+$' + lf : BASE_LEN() + ' in included') + ' · +$' + LEN_RATE() + ' per inch longer</small></div>';
    var dot = function (k, h, lab) { return '<button type="button" class="rb-tbs-dot' + (dsPal === k ? ' on' : '') + '" data-c="' + k + '" title="' + (lab || nm(h)) + '" style="background:' + h + '"></button>'; };
    var row = function (x, i, kd) { var k = kd + i; return '<div class="rb-tbs-row"><span class="rb-tbs-lab">' + (i ? 'Line ' + (i + 1) : 'Center') + '</span>' + dot(k, x.c) + '<span class="rb-tbs-n">' + nm(x.c) + '</span>' +
      '<span class="rb-tbs-ctl"><span class="rb-tbs-step"><button type="button" data-s="' + k + '" data-d="-1" aria-label="Fewer threads">−</button><b>' + (+x.t || 0) + '</b><button type="button" data-s="' + k + '" data-d="1" aria-label="More threads">+</button></span></span>' +
      '<button type="button" class="rb-tbs-x" data-x="' + k + '" aria-label="Remove">×</button></div>' + (dsPal === k ? tbsPalette() : ''); };
    var B = c.between || {}, bOn = !!B.on, fillOn = c.arms === 'cover', MC = mainColors(c); N = Object.assign({}, N); MC.forEach(function (h) { if (!N[h]) N[h] = nm(h); });
    var seenN = {}; MC = MC.filter(function (h) { var k = String(N[h] || h).toLowerCase(); if (seenN[k]) return false; seenN[k] = 1; return true; });   // two shades with the same thread name count once   // names for the cross designer's own thread colors (Black / White priced +$5)
    var sz = Math.max(0, Math.min(100, +c.sizePct || 0)), szF = sizeFeeOf(sz), trT = (c.stripes || []).reduce(function (a, x) { return a + (x && x.d === 't' ? Math.max(0, +x.t || 0) : 0); }, 0);
    var costs = [].concat(lf ? [['Wrap length ' + q + ' in', lf]] : [], szF ? [['Pattern size +' + sz + '%', szF]] : [], trT ? [['Added trim threads \u00d7' + trT, trT]] : [], fillOn ? [['Color filler', FILL_FEE]] : [], underOn() ? [['Underwrap', UNDER_FEE]] : [], bOn ? [['Pattern between (' + innerN({ inner: B }) + ' threads' + (inAxFee(c) ? ', 4 axis' : '') + ')', (B.kind === 'pattern' ? 100 : innerTierFee(B)) + inAxFee(c)]] : [], colorCostItems(MC.concat(bOn ? (B.stripes || []).map(function (x) { return String(x.c || '').toLowerCase(); }).filter(function (h, i, a) { if (!N[h]) N[h] = nm(h); return h && a.indexOf(h) === i && MC.map(function (m) { return String(m).toLowerCase(); }).indexOf(h) < 0; }) : []), N, 4 + (bOn ? 1 : 0), nm));   // 4 colors included, 5 with a pattern between
    var bsel = S.cxBSel;
    dsBox.innerHTML = lenH + axh +
      '<div class="rb-tbbc" style="margin-top:0"><span>Pattern size</span><button type="button" data-cxsz="-10"' + (sz <= 0 ? ' disabled' : '') + ' aria-label="Smaller">\u2212</button><b>' + (sz ? '+' + sz + '%' : 'Standard') + '</b><button type="button" data-cxsz="10"' + (sz >= 100 ? ' disabled' : '') + ' aria-label="Larger">+</button><small>' + (szF ? '+$' + szF : 'standard size included') + ' \u00b7 +$5 per 10% larger</small></div>' +
      (po.length ? '<div class="rb-tbs-h">Design your Wrap</div><select class="rb-cx-pat" data-cxall="1">' + po.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === c.pat ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' : '') +
      '<div class="rb-tbs-uc"><span>Your colors <em class="rb-tbs-inc">4 colors included</em><small>tap one to swap it everywhere</small></span><div>' + colorDots(MC, N, 4, dsPal, c.trims && c.trims.on !== false && !c.trims.noFill ? 'Trims' : '', nm) + '</div></div>' + (/^u/.test(dsPal || '') ? tbsPalette() : '') +
      ''+
      '<div class="rb-tbs-h">Extras</div>' +
      '<div class="rb-ds-ex"><label class="rb-fchk"><input type="checkbox" data-e="fill"' + (fillOn ? ' checked' : '') + '> Color filler <small>+$' + FILL_FEE + '</small></label>' + (fillOn ? dot('fc', c.fillC || '#1c1416', 'Filler color') + '<span class="rb-ds-note">' + nm(c.fillC) + '</span>' : '<span class="rb-ds-note">fills the open space with one color</span>') + '</div>' + (dsPal === 'fc' ? tbsPalette() : '') +
      '<div class="rb-ds-ex"><label class="rb-fchk"><input type="checkbox" data-e="under"' + ((S.under && S.under.on) ? ' checked' : '') + '> Underwrap <small>+$' + UNDER_FEE + '</small></label>' + ((S.under && S.under.on) ? dot('uw', S.under.c, 'Underwrap color') + '<span class="rb-ds-note">' + nm(S.under.c) + '</span>' : '<span class="rb-ds-note">a thread color laid under the whole wrap</span>') + '</div>' + (dsPal === 'uw' ? tbsPalette() : '') +
      '<div class="rb-ds-ex"><label class="rb-fchk"><input type="checkbox" data-cxb="1"' + (bOn ? ' checked' : '') + '> Pattern between <small>' + (bOn ? '+$' + (innerTierFee(B) + inAxFee(c)) : 'from +$' + (10 + inAxFee(c))) + '</small></label><span class="rb-ds-note">a diamond or chevron in the open space · +$5 per thread (2 min), $75 max</span></div>' +
      (bOn ? '<div class="rb-ds-inner rb-cx-in"><div class="rb-tbs-h">Pattern between</div><div class="rb-ds-ang"><div><div class="rb-tbs-sub">Pattern</div><div class="rb-tbs-seg" style="margin-top:0">' + [['diamond', 'Diamond'], ['chevron', 'Chevron']].map(function (o) { return '<button type="button" data-cxbk="' + o[0] + '" aria-pressed="' + ((B.kind || 'diamond') === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div></div>' +
        '<div class="rb-tbs-sub">Design your Wrap</div><div class="rb-tbs-looks"><button type="button" data-cxbp="own"' + (bsel === 'own' ? ' class="on"' : '') + '>' + dsTile({ trim: '', stripes: [['9470 Metallic Bluefin', 2]] }, hx) + '<span>Build your own</span></button>' +
          cxBetweens(c).map(function (P, i) { return '<button type="button" data-cxbp="' + i + '"' + (bsel === i ? ' class="on"' : '') + '>' + dsTile({ trim: '', stripes: P.cs.map(function (x) { return [x.c, x.t]; }) }, function (h) { return h; }) + '<span>Preset ' + (i + 1) + ' <b class="rb-tbs-fee">+$' + innerTierFee({ stripes: P.cs }) + '</b></span></button>'; }).join('') + '</div>' +
        (function () { var IC = [], MCl = MC.map(function (h) { return String(h).toLowerCase(); }); (B.stripes || []).forEach(function (x) { var h = String(x.c || '').toLowerCase(); if (h && IC.indexOf(h) < 0) IC.push(h); }); var nw = IC.filter(function (h) { return MCl.indexOf(h) < 0; }), nT = (B.stripes || []).reduce(function (a, x) { return a + (+x.t || 1); }, 0), ten = true, F = colorFees(nw, N, 1);   /* a cross wrap's pattern between brings 1 more color in (5 in all) */   /* the pattern between's own colors */
          IC.forEach(function (h) { if (!N[h]) N[h] = nm(h); });
          return '<div class="rb-tbs-uc rb-in-uc"><span>Pattern between colors <em class="rb-tbs-inc">' + (ten ? '1 more color included' : '1 more color included at 10+ threads') + '</em><small>colors from the main wrap are free · tap one to swap it</small></span><div><div class="rb-uc-g">' + IC.map(function (h, i) { var q = nw.indexOf(h), fee = q >= 0 ? F[q] : 0; return '<span class="rb-tbs-ucd"><button type="button" class="rb-tbs-dot' + (dsPal === 'w' + i ? ' on' : '') + '" data-c="w' + i + '" title="' + nm(h) + '" style="background:' + h + '"></button><small>' + (fee ? '<b class="rb-tbs-fee">+$' + fee + '</b>' : '') + '</small></span>'; }).join('') + '</div></div></div>' + (/^w/.test(dsPal || '') ? tbsPalette() : ''); })() +
        editOpen(bsel === 'own') + '<div class="rb-tbs-sub">Thread lines, from the center out</div>' + (B.stripes || []).map(function (x, i) { return row(x, i, 'b'); }).join('') + '<div class="rb-tbs-add"><button type="button" data-a="bline">+ Thread line</button></div></details></div>' : '') +
      '<div class="rb-tbs-h">Extra costs</div>' + costBoard(costs);
    dsDrop(); }
  function dsRender0() {
    if (!dsBox) return; if (crossOv() && !abOn()) return dgRender(null, dw()); if (cxOn()) return cxRender(dw()); if (abOn()) { var wa = dw(), ca = null; try { ca = wa.wlCapture(); } catch (e) {} if (!ca || !ca.stripes) { clearTimeout(dsTimer); dsTimer = setTimeout(dsRender, 400); return; } return abRender(ca, wa); } var w = dw(), c = null; try { c = w && w.wlCapture && w.wlCapture(); } catch (e) {} if (!c || !c.stripes) { clearTimeout(dsTimer); dsTimer = setTimeout(dsRender, 400); return; } if (c.pattern === 'dragon') return dgRender(c, w); clearTimeout(window.__sfswMcT); window.__sfswMcT = setTimeout(measureClosed, 700);
    var hx = threadHex(w), N = tbsNames(), nm = function (h) { return N[String(h || '').toLowerCase()] || 'Color'; }, P = presetsFor(), pi = S.dsPhotoI == null ? 0 : S.dsPhotoI, ph = pi >= 0 && P[pi] && P[pi].ex ? wrapPhotos(wrapNamed(S.wrapId))[P[pi].phI] : '', tab = 'm';
    var L = c.stripes, chev = c.pattern === 'chevron', ax16 = S.wrapId === 'axis-16' || S.wrapId === 'chev-16', inOn = !ax16 && !!(c.inner && c.inner.on);
    if (ax16 && c.inner && c.inner.on) { setTimeout(function () { dsPut(function (c2) { c2.inner.on = false; }); }, 0); }
    if (chev && c.arms === 'cover') { setTimeout(function () { dsPut(function (c2) { c2.arms = 'show'; }); }, 0); }   // chevrons have no Color filler   // 16 axis: the pattern between comes off
    var dot = function (k, h, lab) { return '<button type="button" class="rb-tbs-dot" data-c="' + k + '" style="background:' + (h || '#1c1416') + '" aria-label="Change ' + (lab || 'color') + '"></button>'; };
    var row = function (s, i, kind) { var k = (kind || 'm') + i;
      return '<div class="rb-tbs-row" data-r="' + k + '"><span class="rb-tbs-grip" title="Drag to move">⠇⠇</span><span class="rb-tbs-lab">' + (i === 0 ? 'Center' : 'Line ' + (i + 1)) + '</span><span class="rb-tbs-dots">' + dot(k, s.c) + '</span><span class="rb-tbs-n">' + nm(s.c) + (isSpec(s.c) ? ' <b class="rb-tbs-rf">+$10</b>' : '') + '</span>' +
        '<span class="rb-tbs-ctl"><span class="rb-tbs-step"><button type="button" data-s="' + k + '" data-d="-1" aria-label="Fewer threads">−</button><input class="rb-tbs-num" type="number" inputmode="numeric" min="1" max="40" data-n="' + k + '" value="' + (+s.t || 1) + '" aria-label="Threads"><button type="button" data-s="' + k + '" data-d="1" aria-label="More threads">+</button></span></span>' +
        '<button type="button" class="rb-tbs-x" data-x="' + k + '" aria-label="Remove">×</button></div>' + (dsPal === k ? tbsPalette() : ''); };
    var ext = function (id, on, lab, fee, k, h, note) { return '<div class="rb-ds-ex"><label class="rb-fchk"><input type="checkbox" data-e="' + id + '"' + (on ? ' checked' : '') + '> ' + lab + ' <small>' + fee + '</small></label>' + (on && k ? dot(k, h, lab) + '<span class="rb-tbs-n">' + nm(h) + '</span>' : '<span class="rb-ds-note">' + note + '</span>') + '</div>' + (on && k && dsPal === k ? tbsPalette() : ''); };
    var ang = String(c.angle || 45);
    var q = wrapLen(), lf = lenFee();
    var fam = famOf(S.wrapId), axh = fam && !fam.check && fam.ids.length > 1 ? '<div class="rb-tbs-h">Axis</div><div class="rb-tbs-seg rb-ds-axis" style="margin-top:0">' + fam.ids.map(function (fid, k) { var fw = wrapById(fid), a0 = (wrapById(fam.ids[0]) || {}).adder || 0, a = fw && fw.adder ? fw.adder - a0 : 0;
      return '<button type="button" data-ax="' + fid + '" aria-pressed="' + (fid === S.wrapId) + '">' + (fam.labels ? fam.labels[k] : fam.ax[k] + ' Axis') + (a > 0 ? ' <small>+$' + a + '</small>' : '') + '</button>'; }).join('') + '</div>' : '';
    var lenH = '<div class="rb-tbbc" style="margin-top:0"><span>Wrap length</span><button type="button" data-l="-1"' + (q <= MIN_LEN ? ' disabled' : '') + ' aria-label="Shorter">\u2212</button><b>' + q + ' in</b><button type="button" data-l="1"' + (q >= MAX_LEN() ? ' disabled' : '') + ' aria-label="Longer">+</button>' + '<small>' + (lf ? '+$' + lf : BASE_LEN() + ' in included') + ' \u00b7 +$' + LEN_RATE() + ' per inch longer</small></div>';   // the wrap length sits right under the axis
    dsBox.innerHTML = lenH + axh + '<div class="rb-ds-ang"><div><div class="rb-tbs-h">Thread angle</div><div class="rb-tbs-seg" style="margin-top:0">' + [['45', 'Square 45°'], ['30', '30°'], ['60', '60°']].map(function (o) { return '<button type="button" data-ang="' + o[0] + '" aria-pressed="' + (ang === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>' + (chev ? '<div><div class="rb-tbs-h">Points toward</div><div class="rb-tbs-seg" style="margin-top:0">' + [['tip', 'The tip'], ['butt', 'The butt']].map(function (o) { return '<button type="button" data-cto="' + o[0] + '" aria-pressed="' + ((c.chevTo || (c.from === 'butt' ? 'tip' : 'butt')) === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>' : '') + '</div>' +   // the thread angle sits above the presets
      '<div class="rb-tbs-h">Design your Wrap</div><div class="rb-tbs-looks"><button type="button" data-p="scratch"' + (pi === -1 ? ' class="on"' : '') + '>' + dsTile({ trim: '', stripes: [['9470 Metallic Bluefin', 2]] }, hx) + '<span>Build your own</span></button>' +
        P.map(function (p, i) { var f = dsPresetFee(p); return '<button type="button" data-p="' + i + '"' + (pi === i ? ' class="on"' : '') + '>' + dsTile(p, hx) + '<span>' + p.name + (f ? ' <b class="rb-tbs-fee">+$' + f + '</b>' : ' <small class="rb-tbs-free">Included</small>') + '</span></button>'; }).join('') + '</div>' +
      (ph ? '<div class="rb-ds-ang"><img class="rb-ds-ph" src="' + ph + '" alt="Photo of this preset on a rod"></div>' : '') +
      '<div class="rb-tbs-uc"><span>Your colors <em class="rb-tbs-inc">3 colors included</em><small>tap one to swap it everywhere</small></span><div>' + colorDots(mainColors(c), N, 3, dsPal, c.trims && c.trims.on !== false && !c.trims.noFill ? 'Trims' : '', nm) + '</div>' +
        costBoard([].concat(lenFee() ? [['Wrap length ' + wrapLen() + ' in', lenFee()]] : [], c.arms === 'cover' && !chev ? [['Color filler', FILL_FEE]] : window.SFSW_closedIn && SFSW_closedIn() ? [['Color filling (your threads close the open space)', CLOSED_FEE]] : [], S.under && S.under.on ? [['Underwrap', UNDER_FEE]] : [], inOn ? [(function (n) { return ['Pattern between (' + n + ' thread' + (n === 1 ? '' : 's') + (inAxFee(c) ? ', 4 axis' : '') + ')', innerTierFee(c.inner) + inAxFee(c)]; })(c.inner.stripes.reduce(function (x, s) { return x + (+s.t || 1); }, 0))] : [], colorCostItems(dsColors(c), N, 3 + (inOn && innerN(c) >= 10 ? 1 : 0), nm))) + '</div>' + (/^u/.test(dsPal || '') ? tbsPalette() : '') +
      editOpen(pi === -1) + '<div class="rb-tbs-sub">Thread lines, from the center out <small>the number is how many threads of that color</small></div>' +
      (L.length ? L.map(function (x, i) { return row(x, i, 'm'); }).join('') : '<p class="rb-tbs-empty">No thread lines yet. Add one below.</p>') +
      '<div class="rb-tbs-add"><button type="button" data-a="line">+ Thread line</button></div></details>' +
      '<div class="rb-tbs-h">Extras</div>' +
      (chev ? (window.SFSW_closedIn && SFSW_closedIn() ? '<div class="rb-ds-ex"><span class="rb-ds-note">Your threads close the open space between the chevrons, so this wrap is +$' + CLOSED_FEE + '</span></div>' : '') : ext('fill', c.arms === 'cover', 'Color filler', '+$' + FILL_FEE, 'fc', c.fillC, window.SFSW_closedIn && SFSW_closedIn() ? 'your threads already close the open space, so this wrap is priced the same as Color filler' : chev ? 'fills the open blank between the chevrons with one color' : 'fills the open space inside the diamonds with one color')) +
      ext('under', S.under && S.under.on, 'Underwrap', '+$' + UNDER_FEE, 'uw', S.under && S.under.c, 'a thread color laid under the whole wrap') +
      (ax16 ? '' : ext('inner', inOn, 'Pattern between', inOn ? '+$' + (innerTierFee(c.inner) + inAxFee(c)) : 'from +$' + (10 + inAxFee(c)), null, null, 'a second pattern in the open space · +$5 per thread (2 min), $75 max · 1 more color included at 10+ threads · 1 more color included (4 total)')) +   // no room for one on the 16 axis
      (inOn ? '<div class="rb-ds-inner"><div class="rb-tbs-h">Pattern between</div>' +
        '<div class="rb-ds-ang"><div><div class="rb-tbs-sub">Pattern</div><div class="rb-tbs-seg" style="margin-top:0">' + [['diamond', 'Diamond'], ['chevron', 'Chevron']].map(function (o) { return '<button type="button" data-ip="' + o[0] + '" aria-pressed="' + ((c.inner.pattern || 'diamond') === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
        (+c.axes >= 4 ? '<div><div class="rb-tbs-sub">Axis</div><div class="rb-tbs-seg" style="margin-top:0">' + [[2, '2 Axis'], [+c.axes, c.axes + ' Axis <small>+$25</small>']].map(function (o) { return '<button type="button" data-iax="' + o[0] + '" aria-pressed="' + ((+c.inner.axes || +c.axes) === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>' : '') +   /* on a 4 axis wrap the pattern between can be 2 axis */
        (c.inner.pattern === 'chevron' ? '<div><div class="rb-tbs-sub">Points toward</div><div class="rb-tbs-seg" style="margin-top:0">' + [['tip', 'The tip'], ['butt', 'The butt']].map(function (o) { return '<button type="button" data-ic="' + o[0] + '" aria-pressed="' + ((c.inner.chevTo || 'tip') === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>' : '') +
        (c.inner.pattern === 'chevron' ? '<div><div class="rb-tbs-sub">Start it off</div><div class="rb-tbs-seg" style="margin-top:0">' + [['left', 'Left'], ['center', 'Center'], ['right', 'Right']].map(function (o) { var pl = c.inner.place === 'against' ? 'right' : (c.inner.place || 'center'); return '<button type="button" data-ipl="' + o[0] + '" aria-pressed="' + (pl === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div><small class="rb-ds-note">of the open space between the ' + (chev ? 'chevrons' : 'diamonds') + '</small></div>' : '') +
        '<div><div class="rb-tbs-sub">Layer it</div><div class="rb-tbs-seg" style="margin-top:0">' + [['over', 'Over the main wrap'], ['under', 'Under the main wrap']].map(function (o) { return '<button type="button" data-it="' + o[0] + '" aria-pressed="' + ((c.inner.top === false ? 'under' : 'over') === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div></div>' +
        '<div class="rb-tbs-sub">Design your Wrap</div><div class="rb-tbs-looks"><button type="button" data-ipre="own"' + (S.dsInSel === 'own' ? ' class="on"' : '') + '>' + dsTile({ trim: '', stripes: [['9470 Metallic Bluefin', 2]] }, function () { return '#e7e5e3'; }) + '<span>Build your own</span></button>' + dsInnerPresets(c).map(function (p, i) { return '<button type="button" data-ipre="' + i + '"' + (S.dsInSel === i ? ' class="on"' : '') + '>' + dsTile({ trim: '', stripes: p.map(function (x) { return [x.c, x.t * 4]; }) }, function (h) { return h; }) + '<span>Preset ' + (i + 1) + ' <b class="rb-tbs-fee">+$' + innerTierFee({ stripes: p }) + '</b></span></button>'; }).join('') + '</div>' +
        (function () { var IC = inColors(c), MC = mainColors(c), nw = IC.filter(function (h) { return MC.indexOf(h) < 0; }), ten = innerN(c) >= 10, F = colorFees(nw, N, ten ? 1 : 0);   /* the pattern between's colors: 1 new color included, colors shared with the main wrap are free */
          return '<div class="rb-tbs-uc rb-in-uc"><span>Pattern between colors <em class="rb-tbs-inc">' + (ten ? '1 more color included' : '1 more color included at 10+ threads') + '</em><small>colors from the main wrap are free · tap one to swap it</small></span><div><div class="rb-uc-g">' + IC.map(function (h, i) { var k = nw.indexOf(h), fee = k >= 0 ? F[k] : 0; return '<span class="rb-tbs-ucd"><button type="button" class="rb-tbs-dot' + (dsPal === 'v' + i ? ' on' : '') + '" data-c="v' + i + '" title="' + nm(h) + '" style="background:' + h + '"></button><small>' + (fee ? '<b class="rb-tbs-fee">+$' + fee + '</b>' : '') + '</small></span>'; }).join('') + '</div></div></div>' + (/^v/.test(dsPal || '') ? tbsPalette() : ''); })() +
        editOpen(S.dsInSel === 'own') + '<div class="rb-tbs-sub">Thread lines, from the center out</div>' + (c.inner.stripes.length ? c.inner.stripes.map(function (x, i) { return row(x, i, 'i'); }).join('') : '<p class="rb-tbs-empty">No thread lines yet.</p>') +
        '<div class="rb-tbs-add"><button type="button" data-a="iline">+ Thread line</button></div></details></div>' : '');
    dsDrop();   // Your colors under the thread angle; each preset's colors and Edit This Wrap open under it
  }
  function dsSync() {
    if (!dzBox) return; var on = dsOn();
    if (!dsBox && on) { dsBox = el('div', 'rb-tbs rb-dss'); dzBox.insertBefore(dsBox, dz); dsBox.addEventListener('toggle', function (e) { var t = e.target; if (t.classList && t.classList.contains('rb-edit') && !t.classList.contains('rb-edit-plain')) S[t.dataset.ek || 'editOpen'] = t.open; }, true);
      dsBox.addEventListener('change', function (e) { var n = e.target.closest('input[data-n]'); if (n) { S.dsMine = true; var k = n.dataset.n, v = Math.round(+n.value); return dsPut(function (c) { var it = (k[0] === 'i' ? c.inner.stripes : c.stripes)[parseInt(k.slice(1), 10)]; if (it && v > 0) it.t = Math.min(40, v); }, k[0] === 'i'); }
        var xa = e.target.closest('select[data-cxall]'); if (xa) { S.cxSel = null; try { var pa = dw().document.getElementById('pat'); pa.value = xa.value; pa.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {} clearTimeout(readT); readT = setTimeout(readDesign, 200); setTimeout(dsRender, 600); return; }   // any cross wrap design
        var xs = e.target.closest('select[data-cxsel]'); if (xs) { try { var ps = dw().document.getElementById('pat'); ps.value = xs.value; ps.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {} clearTimeout(readT); readT = setTimeout(readDesign, 200); setTimeout(dsRender, 600); return; }   // cross wrap over: its design
        var cxb = e.target.closest('input[data-cxb]'); if (cxb) { S.dsMine = true; var hb = threadHex(dw()), on3 = cxb.checked; S.cxBSel = on3 ? 0 : null; S.editOpenI = false; return dsPut(function (c) { c.between = Object.assign({ kind: 'diamond', order: 'after', stripes: [] }, c.between, { on: on3 }); if (on3) { c.between.kind = c.between.kind === 'chevron' ? 'chevron' : 'diamond'; c.between.auto = false; var P = cxBetweens(c)[0]; c.between.stripes = P ? P.cs.map(function (x) { return { c: x.c, t: x.t }; }) : [{ c: hb('807 White'), t: 2 }]; } }); }   // a cross wrap's pattern between starts on its Preset 1
        var abo = e.target.closest('input[data-abover]'); if (abo) { if (!abo.checked) pickHere('abalone', abo.closest('.rb-ds-exs')); return; }
        var ov = e.target.closest('input[data-dgover]'); if (ov) { var k0 = null; try { var c0 = dw().wlCapture(); k0 = { ax: c0.axes, m: c0.dragon && c0.dragon.metal, a: c0.angle, len: wrapLen() }; } catch (x) {}
          pickHere(ov.checked ? '2axis-dragon' : 'dragon', ov.closest('.rb-ds-exs') || dsBox);
          if (k0 && ov.checked) { S.dgTouched = false; var n0 = 0, done = 0, tk = setInterval(function () { n0++; if (n0 > 40 || S.dgTouched || S.wrapId !== '2axis-dragon' || crossOv()) return clearInterval(tk); var cc = null; try { cc = dw().wlCapture(); } catch (x) {} if (!cc || cc.pattern !== 'dragon' || !cc.dragon) return;
            if (+cc.axes !== +k0.ax || String(cc.dragon.metal).toLowerCase() !== String(k0.m).toLowerCase()) { done = 0; dsPut(function (c) { c.axes = k0.ax; c.angle = k0.a; if (k0.m) { c.dragon.metal = k0.m; if (c.trims) c.trims.c = k0.m; } }); } else if (++done > 4) clearInterval(tk); }, 500); }   // keep the scales as they were set once the wrap over has loaded
          return; }   // dragon scales: the wrap over
        var cb = e.target.closest('input[data-e]'); if (!cb) return; S.dsMine = true; var w = dw(), hx = w ? threadHex(w) : null, on2 = cb.checked;
        // Color filler and Underwrap can't go together: turning one on turns the other off
        if (cb.dataset.e === 'fill' && on2 && S.under && S.under.on) { S.under.on = false; dsPut(function (c) { c.blankC = under0 || '#101010'; }); try { underSync(); } catch (x) {} }
        if (cb.dataset.e === 'fill') dsPut(function (c) { c.arms = on2 ? 'cover' : 'show'; if (on2 && !c.fillC) c.fillC = hx ? hx('862 Black') : '#1c1416'; });
        if (cb.dataset.e === 'inner') dsPut(function (c) { c.inner.on = on2; c.inner.pattern = 'diamond';   /* the pattern between always starts as a diamond */ if (on2) { c.inner.top = true; c.inner.stripes = dsInnerPresets(c)[0]; c.inner.auto = false; S.dsInSel = 0; } });   // starts on its Preset 1
        if (cb.dataset.e === 'under' && on2) dsPut(function (c) { if (c.arms === 'cover') c.arms = 'show'; });
        if (cb.dataset.e === 'under') { S.under.on = on2; dsPut(function (c) { c.blankC = on2 ? (S.under.c = S.under.c || (hx ? hx('9460 Metallic Deep Blue') : '#2b38af')) : (under0 || '#101010'); }); try { underSync(); } catch (x) {} } });
      dsBox.addEventListener('pointerdown', function (e) {   // drag a thread line by its grip
        var g = e.target.closest('.rb-tbs-grip'); if (!g) return; e.preventDefault(); var row = g.closest('.rb-tbs-row'), k = row.dataset.r, kind = k[0], from = parseInt(k.slice(1), 10);
        var rows = [].filter.call(dsBox.querySelectorAll('.rb-tbs-row[data-r]'), function (r) { return r.dataset.r[0] === kind; }), y0 = e.clientY, to = from, mids = rows.map(function (r) { var b = r.getBoundingClientRect(); return b.top + b.height / 2; });
        row.classList.add('drag'); try { g.setPointerCapture(e.pointerId); } catch (x) {}
        var mv = function (ev) { var dy = ev.clientY - y0; row.style.transform = 'translateY(' + dy + 'px)'; var y = mids[from] + dy; to = mids.filter(function (m, i) { return i !== from && m < y; }).length;
          rows.forEach(function (r, i) { r.classList.toggle('drop-a', i === to && to > from); r.classList.toggle('drop-b', i === to && to < from); }); };
        var up = function () { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); row.style.transform = ''; row.classList.remove('drag'); rows.forEach(function (r) { r.classList.remove('drop-a', 'drop-b'); });
          if (to !== from) { dsPal = null; dsPut(function (c) { var Ls = kind === 'i' ? c.inner.stripes : c.stripes, it = Ls.splice(from, 1)[0]; Ls.splice(to, 0, it); }); } };
        g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up); });
      dsBox.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; S.dsMine = true; var d = b.dataset, w = dw(), hx = w ? threadHex(w) : null;
        if (d.cxpre != null) { cxPreset(+d.cxpre); return; }
        if (d.cxsz) return dsPut(function (c) { c.sizePct = String(Math.max(0, Math.min(100, (+c.sizePct || 0) + +d.cxsz))); });   // the cross pattern's size
        if (d.cxp) { S.editOpen = false; try { var ps = w.document.getElementById('pat'); ps.value = d.cxp; ps.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {} clearTimeout(readT); readT = setTimeout(readDesign, 200); return setTimeout(dsRender, 500); }   // a cross wrap's design
        if (d.cxbk) { S.cxBSel = 0; S.editOpenI = false; return dsPut(function (c) { c.between = Object.assign({ on: true, order: 'after', stripes: [] }, c.between, { kind: d.cxbk }); var P0 = cxBetweens(c)[0]; if (P0) c.between.stripes = P0.cs.map(function (x) { return { c: x.c, t: x.t }; }); }); }   // a new pattern: its Preset 1
        if (d.cxbp != null) { S.editOpenI = false; S.cxBSel = d.cxbp === 'own' ? 'own' : +d.cxbp; return dsPut(function (c) { var BK = (c.between && c.between.kind) || 'diamond'; if (d.cxbp === 'own') { c.between = Object.assign({}, c.between, { on: true, kind: BK, order: 'after', auto: false, stripes: [{ c: hx ? hx('9470 Metallic Bluefin') : '#1f4e9a', t: 2 }] }); return; }
          var BP = cxBetweens(c)[+d.cxbp]; if (!BP) return; c.between = Object.assign({}, c.between, { on: true, kind: BK, order: 'after', auto: false, stripes: BP.cs.map(function (x) { return { c: x.c, t: x.t }; }) }); }); }   // a cross wrap's pattern-between preset (Build your own: 2 Metallic Bluefin threads)
        if (d.a === 'bline') return dsPut(function (c) { var Ls = (c.between = c.between || { on: true, kind: 'diamond', stripes: [] }).stripes = c.between.stripes || [], last = Ls[Ls.length - 1], wh = hx ? hx('807 White') : '#e7e5e3'; Ls.push({ c: last && String(last.c).toLowerCase() === String(wh).toLowerCase() ? (hx ? hx('862 Black') : '#1c1416') : wh, t: 2 }); });
        if (d.abc != null) { call('pickAbaloneColor', d.abc); try { abPrice(); window.renderWraps(); } catch (x) {} return setTimeout(dsRender, 60); }   // the shell under the wrap over
        if (d.abl) { setWrapLen(wrapLen() + +d.abl); try { abPrice(); window.renderWraps(); } catch (x) {} return setTimeout(dsRender, 60); }
        if ((d.p != null || d.ovp != null || d.ipre != null) && b.classList.contains('on')) { var e2 = b.parentNode.querySelector(':scope > .rb-edit-in:not(.rb-edit-plain)'); if (e2) { var ek = e2.dataset.ek || 'editOpen'; S[ek] = !S[ek]; return dsRender(); } }   // tap the picked preset again: open / close its Edit This Wrap
        if (d.p != null || d.ovp != null) S.editOpen = false; if (d.ipre != null) S.editOpenI = false;   // a newly picked preset shows its Edit This Wrap closed; tap it to open the thread lines
        var at = function (c, k) { return k[0] === 'i' ? c.inner.stripes : k[0] === 'b' ? ((c.between = c.between || { stripes: [] }).stripes = c.between.stripes || []) : c.stripes; }, ix = function (k) { return parseInt(k.slice(1), 10); };
        if (d.ax) { if (d.ax !== S.wrapId) pickHere(d.ax); return; }
        if (d.dga || d.dgm || d.ang || d.l) S.dgTouched = true;
        if (crossOv() && (d.dga || d.ang)) { S.dgUnder = Object.assign({ metal: '#8c8f94', line: '#141414', sax: 8, angle: '45' }, S.dgUnder || {}); if (d.dga) { S.dgUnder.sax = +d.dga; if (+d.dga === 32) S.dgUnder.angle = '45'; } if (d.ang) S.dgUnder.angle = String(d.ang); updateAll(); return dsRender(); }   // cross wrap over: the scales under it
        if (d.dga) { setDragonAx(+d.dga); return setTimeout(dsRender, 350); }
        if (d.ovp === 's') { S.ovSel = 's'; return dsPut(function (c) { c.stripes = [{ c: hx ? hx('9470 Metallic Bluefin') : '#1f4e9a', t: 2 }]; }); }   // Build your own: 2 Metallic Bluefin threads to build from
        if (d.ovp != null) { S.ovSel = +d.ovp; return dsPut(function (c) { var LP = ovList(c), P1 = LP[+d.ovp] || LP[0], ex1 = +d.ovp === 0 && LP === OVER_PRESETS; var k4 = (abOn() ? +c.axes : +((c.dragon && c.dragon.over && c.dragon.over.axes) || 2)) === 4 ? 0.5 : 1; c.stripes = P1.map(function (x) { return { c: hx(x[0]), t: Math.max(1, Math.round(x[1] * k4)) }; }); var ag = ex1 ? 60 : 45;   /* on a 4 axis wrap over the presets are half size, so the open space matches the diamonds */ if (abOn()) { c.angle = ag; if (ex1) c.pattern = 'diamond'; } else if (c.dragon && c.dragon.over) { c.dragon.over.angle = ag; if (ex1) { c.dragon.over.pattern = 'diamond'; S.overKind = 'diamond'; } } }); }   // Preset 1 is Example 1, with its 60° wrap
        if (d.dovp && d.dovp !== 'cross' && S.ovSel !== 's') S.ovFresh = true;   // diamond ↔ chevron: the new pattern starts on its own Preset 1 (Build your own stays as is)
        if (abOn() && !crossOv() && d.dovp !== 'cross' && (d.dovp || d.dova || d.dovg)) return dsPut(function (c) { if (d.dovp) c.pattern = d.dovp; if (d.dova && +d.dova !== +c.axes) { ovResize(c, +d.dova === 4 ? 0.5 : 2); c.axes = +d.dova; } if (d.dovg) c.angle = +d.dovg; });   // the abalone wrap over: the design itself
        if ((d.dovp && (d.dovp === 'cross' || crossOv())) || (d.dova && crossOv())) { keepPlace(dsBox); ovPick(d.dovp ? 'kind' : 'ax', d.dovp || d.dova); return setTimeout(dsRender, 600); }   // cross wraps switch to their own designer
        if (d.dovp || d.dova) { if (d.dovp) S.overKind = d.dovp; if (d.dova) S.overAx = +d.dova; return dsPut(function (c) { c.dragon.over = Object.assign({ on: true }, c.dragon.over); if (d.dovp) c.dragon.over.pattern = d.dovp; if (d.dova && +d.dova !== +(c.dragon.over.axes || 2)) { ovResize(c, +d.dova === 4 ? 0.5 : 2); c.dragon.over.axes = +d.dova; } }); }
        if (d.cxp) { try { var ps = dw().document.getElementById('pat'); ps.value = d.cxp; ps.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {} clearTimeout(readT); readT = setTimeout(readDesign, 200); return setTimeout(dsRender, 500); }   // cross wrap over: its pattern
        if (d.dovg) return dsPut(function (c) { c.dragon.over = Object.assign({ on: true }, c.dragon.over); c.dragon.over.angle = +d.dovg; });   // the wrap over's own settings
        if (d.dgm && crossOv()) { ovPick('met', d.dgm); return setTimeout(dsRender, 100); }
        if (d.dgm) return dsPut(function (c) { c.dragon = Object.assign({}, c.dragon, { metal: d.dgm }); if (c.trims) { c.trims.c = d.dgm; c.trims.bands = []; c.trims.ends = []; } });   // one metallic: the scales (trims match)
        if (d.dgp != null) { var P0 = DG_PRESETS[+d.dgp]; S.dgSel = +d.dgp; return dsPut(function (c) { c.dragon = Object.assign({}, c.dragon, { metal: hx(P0[0]), line: hx(P0[1]) }); c.stripes = [{ c: hx(P0[1]), t: 1 }]; if (c.trims) { c.trims.c = hx(P0[0]); c.trims.bands = []; c.trims.ends = []; } c.angle = +c.axes === 32 ? 45 : +(P0[3] || 45); }); }
        if (d.l) { setWrapLen(wrapLen() + +d.l); return setTimeout(dsRender, 350); }
        if (d.ip) S.dsInSel = null;
        if (d.iax) return dsPut(function (c) { c.inner.axes = +d.iax >= +c.axes ? null : +d.iax; });   // the pattern between's own axis
        if (d.ip) return dsPut(function (c) { c.inner.pattern = d.ip; c.inner.stripes = dsInnerPresets(c)[0]; S.dsInSel = 0; if (d.ip === 'chevron' && !c.inner.chevTo) c.inner.chevTo = 'tip'; });
        if (d.ic) return dsPut(function (c) { c.inner.chevTo = d.ic; });
        if (d.cto) return dsPut(function (c) { c.chevTo = d.cto; });   // which way the main chevrons point
        if (d.ipl) return dsPut(function (c) { c.inner.place = d.ipl; });
        if (d.it) return dsPut(function (c) { c.inner.top = d.it !== 'under'; });   // over (default): laid after the main, its threads show where they meet; under: laid first, the main wrap covers it
        if (d.ipre === 'own') { S.dsInSel = 'own'; return dsPut(function (c) { var m = (c.stripes || []).reduce(function (x, s) { return x + (+s.t || 1); }, 0); c.inner.auto = false; c.inner.stripes = [{ c: hx ? hx('9470 Metallic Bluefin') : '#1f4e9a', t: 2 }]; }, true); }   // Build your own: 2 Metallic Bluefin threads
        if (d.ipre != null) { S.dsInSel = +d.ipre; } if (d.ipre != null) return dsPut(function (c) { var IP = dsInnerPresets(c)[+d.ipre]; c.inner.stripes = IP.map(function (x) { return { c: x.c, t: x.t }; }); if (IP.meta) { c.inner.place = IP.meta.place; c.inner.chevTo = IP.meta.chevTo; } }, true);
        if (d.ang) return dsPut(function (c) { c.angle = +d.ang; });
        if (d.p === 'scratch') { S.dsPhotoI = -1; presetScratch(); return setTimeout(dsRender, 300); }
        if (d.p != null) { S.dsPhotoI = +d.p; var pr = presetsFor()[+d.p]; if (pr) presetApply(pr).then(function () { setTimeout(dsRender, 200); }); return; }
        if (d.t) { S.dsTab = d.t; dsPal = null; return dsRender(); }
        if (d.c) { var y0 = b.getBoundingClientRect().top; if (dsPal === d.c) palCancel(); else palOpen(); dsPal = dsPal === d.c ? null : d.c; dsRender(); palPin(dsBox, d.c, y0); return; }
        if (d.pc != null) { palCancel(); dsPal = null; return dsRender(); }
        if (d.pd != null) { palSnap = null; dsPal = null; return dsRender(); }
        if (d.h) { var k = dsPal;
          if (k === 'uw' || k === 'fc' || k === 'tr') dsPal = null;   // one-color extras close once picked
          if (k === 'dm' || k === 'dl' || k === 'dt') { S.dgSel = null; return dsPut(function (c) { if (k === 'dm') c.dragon.metal = d.h; else if (k === 'dl') { c.dragon.line = d.h; c.stripes = [{ c: d.h, t: 1 }]; } else if (c.trims) c.trims.c = d.h; }); }   // dragon scales' colors
          if (k === 'uw') { S.under.c = d.h; return dsPut(function (c) { c.blankC = d.h; }); }
          return dsPut(function (c) { if (k === 'fc') c.fillC = d.h; else if (k === 'tr') c.trims.c = d.h;
            else if (/^w/.test(k)) { var IW = []; ((c.between && c.between.stripes) || []).forEach(function (x) { var h = String(x.c || '').toLowerCase(); if (h && IW.indexOf(h) < 0) IW.push(h); }); var oldW = IW[+k.slice(1)]; c.between.stripes.forEach(function (s) { if (String(s.c).toLowerCase() === oldW) s.c = d.h; }); }   // a cross wrap's pattern-between color
            else if (/^v/.test(k)) { var oldI = inColors(c)[+k.slice(1)]; c.inner.stripes.forEach(function (s) { if (String(s.c).toLowerCase() === oldI) s.c = d.h; }); }   // a pattern-between color: swapped in the pattern between only
            else if (/^u/.test(k)) { var old = (OVER_IDS[S.wrapId] ? ovColors(c) : mainColors(c))[+k.slice(1)], sw = function (s) { if (String(s.c).toLowerCase() === old) s.c = d.h; }; c.stripes.forEach(sw); c.inner.stripes.forEach(sw); if (c.trims && String(c.trims.c).toLowerCase() === old) c.trims.c = d.h; if (String(c.fillC).toLowerCase() === old) c.fillC = d.h; }
            else { var it = at(c, k)[ix(k)]; if (it) it.c = d.h; } }); }
        if (d.s) return dsPut(function (c) { var it = at(c, d.s)[ix(d.s)]; if (it) it.t = Math.max(1, Math.min(40, (+it.t || 1) + +d.d)); }, d.s[0] === 'i');
        if (d.x) return dsPut(function (c) { var Ls = at(c, d.x); if (Ls.length > 1) Ls.splice(ix(d.x), 1); dsPal = null; });
        if (d.a) return dsPut(function (c) { var Ls = d.a === 'iline' ? c.inner.stripes : c.stripes, last = Ls[Ls.length - 1], wh = hx ? hx('807 White') : '#e7e5e3', bk = hx ? hx('862 Black') : '#1c1416';
          Ls.push({ c: last && String(last.c).toLowerCase() === String(wh).toLowerCase() ? bk : wh, t: 2 }); }, d.a === 'iline'); }); }
    if (!dsBox) return;
    var cx = crossOv(); dsBox.style.display = on || cx ? '' : 'none'; if (cx) dsRender(); dzBox.classList.toggle('rb-dss-on', on || cx); document.documentElement.classList.toggle('rb-dss-act', on); if (lenBox && !lenBox.classList.contains('rb-len-ab')) lenBox.style.display = on || cx ? 'none' : '';
    if (on && !S.dsMine && !dsBox.__on) { var w0 = dw(); if (!w0 || !w0.wlCapture) { clearTimeout(dsTimer); dsTimer = setTimeout(dsSync, 400); return; }
      dsBox.__on = true; S.dsPhotoI = 0; var wid = S.wrapId; setTimeout(function () { if (wid === 'dragon' || wid === '2axis-dragon') return;   /* no presets on the dragon scales */ var p0 = presetsFor()[0]; if (p0 && !S.dsMine && S.wrapId === wid && dsOn()) presetApply(p0).then(function () { setTimeout(dsRender, 200); }); }, 1500); }   // the designer opens on Preset 1 (once the wrap has loaded in it)
    dsBox.__on = on;
    if (on) try { dsRender(); } catch (e) { try { console.error('dsRender', e); } catch (x) {} } }
  var cur = 0, reached = 0;
  var cur = 0, reached = 0;
  // the site menu only counts when it really stays pinned to the top of the window while the page scrolls
  function navH() { var n = document.querySelector('.nav'); if (!n) return 0; var pos = getComputedStyle(n).position;
    if (pos === 'fixed') return n.offsetHeight;
    if (pos === 'sticky' && n.parentElement && (n.parentElement === document.body || n.parentElement.offsetHeight > innerHeight)) return n.offsetHeight;
    return 0; }
  function setTop() { top.style.setProperty('--rb-top', navH() + 'px'); }
  setTop(); addEventListener('resize', setTop);
  function skipOn(k) { return !!(STEPS[k] && STEPS[k].skip && STEPS[k].skip()); }
  function stepBy(i, d) { var k = i + d; while (k > 0 && k < STEPS.length - 1 && skipOn(k)) k += d; return k; }
  function syncSkips() {   // hidden steps (Trim Bands with the Trim Band wrap): no tab, and Next / Back step over them
    var num = 0; STEPS.forEach(function (s, k) { if (s.tabEl) { s.tabEl.style.display = skipOn(k) ? 'none' : ''; var nb = s.tabEl.querySelector('.rb-n'); if (nb && !skipOn(k)) nb.textContent = ++num; }   // the tabs count up without gaps
      if (s.nextEl) { var nx = STEPS[stepBy(k, 1)]; s.nextEl.innerHTML = 'Next: ' + (nx.tab || nx.title) + ' →'; } });
    if (skipOn(cur)) go(stepBy(cur, 1));
  }
  // the wrap examples are ideas, not something to order: Add to Cart needs Customize or Builder's Choice
  function slotReady(o) { return !o.noWrap && (o.wrapMode === 'build' || o.wrapMode === 'random' || o.wrapId === 'abalone' || !presetOf(o.wrapId)); }
  function wrapReady() { var o = slotDiff() ? otherSlot() : null; return slotReady(S) && (!o || slotReady(o)); }   // Both + Different: the split wrap can't be an example either
  function cartGate() { var ob = document.getElementById('order-btn'); if (!ob) return; var ok = wrapReady(), n = document.getElementById('rb-cart-note');
    ob.classList.toggle('rb-blocked', !ok); ob.setAttribute('aria-disabled', String(!ok));
    [].forEach.call(document.querySelectorAll('#rod-wrap-options .rb-exs'), function (b) { b.classList.toggle('rb-exmode', !ok); });   // a hint under the example buttons
    if (!ok && !n) { n = el('div', 'rb-cart-note'); n.id = 'rb-cart-note'; ob.parentNode.insertBefore(n, ob); }
    if (n) { n.style.display = ok ? 'none' : ''; n.innerHTML = 'The wrap examples are for ideas. To order, go to <a href="#" id="rb-cart-go">Wrap</a> and pick <b>Customize</b>' + (slotDiff() && !slotReady(slotDiff() && S.wrapSlot !== 'split' ? S.splitDesign || S : S) ? ' on the split wrap too' : '') + ' (start from the example and make it yours) or <b>Builder\'s Choice</b>.';
      var g = document.getElementById('rb-cart-go'); if (g) g.onclick = function (e) { e.preventDefault(); toWrapStep(); }; } }
  function toWrapStep() { for (var k = 0; k < STEPS.length; k++) if (STEPS[k].view === 'wrap' && /Wrap/.test(STEPS[k].tab || STEPS[k].title) && !/Guide/.test(STEPS[k].tab || STEPS[k].title)) { go(k, true); return; } }
  (function () { var ob = document.getElementById('order-btn'); if (!ob) return;
    ob.addEventListener('click', function (e) { if (S.wrapSlot === 'split') try { slotSwap('main'); } catch (er) {} if (wrapReady()) return; e.preventDefault(); e.stopImmediatePropagation(); cartGate();
      var n = document.getElementById('rb-cart-note'); if (n) { n.classList.remove('rb-flash'); void n.offsetWidth; n.classList.add('rb-flash'); } }, true);
    setInterval(cartGate, 800); })();   /* (cheap: keeps the button in step with the wrap mode) */
  function go(i, scroll) {
    cur = Math.max(0, Math.min(STEPS.length - 1, i)); reached = Math.max(reached, cur);
    if (S.wrapSlot === 'split' && STEPS[cur].view !== 'wrap') try { slotSwap('main'); } catch (e) {}   // the other steps work on the main wrap
    STEPS.forEach(function (s, k) {
      s.panel.classList.toggle('on', k === cur); s.tabEl.classList.toggle('on', k === cur); if (k === cur) try { var tb = s.tabEl.parentNode; if (tb.scrollWidth > tb.clientWidth) tb.scrollTo({ left: s.tabEl.offsetLeft - (tb.clientWidth - s.tabEl.offsetWidth) / 2, behavior: 'smooth' }); } catch (e) {}
      s.tabEl.classList.toggle('done', k < reached && k !== cur || (k < cur)); s.tabEl.setAttribute('aria-selected', k === cur);
    });
    lastView = null; view(STEPS[cur].view, true); if (tbEl) setTimeout(renderTB, 0);
    updTop();
    if (typeof placeLengths === 'function') { placeLengths(); moreLinks(); }
    if (scroll) { var y = top.getBoundingClientRect().top + scrollY - navH() - 6; if (Math.abs(scrollY - y) > 4) scrollTo({ top: y, behavior: 'smooth' }); }
    if (typeof window.sfswTrack === 'function') { try { window.sfswTrack('rod_builder_step', STEPS[cur].tab || STEPS[cur].title.replace(/<[^>]+>/g, '')); } catch (e) {} }
  }
  stage.querySelector('.rb-hide').onclick = function () { stage.classList.add('rb-min'); };
  showBtn.onclick = function () { stage.classList.remove('rb-min'); };

  // ───────────────────────── the 3D rod ─────────────────────────
  var frame = el('iframe'); frame.title = '3D preview of the rod you are building'; frame.src = CFG.engine; stage.insertBefore(frame, stage.firstChild);
  var gapT = null, rod = null, lastView = null, lastSent = '', dzBusy = false, lastMain = null, busyT = null;
  var stepAt = 0;
  // "Loading" over the page until the 3D rod, its first wrap and the wrap designer are all ready (at most 25 s, and never on a device without 3D)
  var loadEl = document.getElementById('rb-load0') || el('div', 'rb-load', '<div class="rb-load-in"><div class="rb-load-sp"></div><b>Loading the Rod Builder…</b><span>Setting up your 3D rod</span></div>');
  window.__rbLoadOwned = true; if (!loadEl.parentNode) document.body.appendChild(loadEl); document.documentElement.classList.add('rb-loading');
  var loadAt = Date.now(), loadT = setInterval(function () {
    var fw = null; try { fw = frame && frame.contentWindow; } catch (e) {}
    var ready = !frame.isConnected || (rod && fw && fw.__sfswDone >= 1 && !fw.__sfswHoldMain && S.customDesign && S.customDesign.sfsw && dw() && dw().wlCapture);
    if (ready || Date.now() - loadAt > 25000) { clearInterval(loadT); loadEl.classList.add('rb-load-out'); document.documentElement.classList.remove('rb-loading', 'rb-loading0'); setTimeout(function () { loadEl.remove(); }, 450); }
  }, 150);
  function tbOther() { var K = otherKind(); return !!K && (dgSlot({ wrapId: S.wrapId }) || (S.wrapId === 'abalone' ? !!S.oaOpen : S.tbEdit === 'other')); }   // editing the other trim bands (split / above the foregrip), not the wrap's own
  function view(v, step) { if (v === 'trim' && wrapLoc() === 'split' && STEPS[cur] && STEPS[cur].view === 'trim') v = tbOther() ? 'trim' : 'splitwrap';   // the main trim bands are on the split wrap
    else if (tbOther() && v === 'trim' && STEPS[cur] && STEPS[cur].view === 'trim' && otherKind() === 'split') v = 'splitwrap';
    if (v === 'wrap' && STEPS[cur] && STEPS[cur].view === 'wrap') { var lc = wrapLoc(); v = lc === 'split' ? 'splitwrap' : lc === 'both' ? (slotDiff() ? (S.wrapSlot === 'split' ? 'splitwrap' : 'wrap') : 'both') : 'wrap'; }   // Both + Different: the one being designed   // the wrap on the split, or both wraps in view
    if (!v || (v === lastView && !step)) return; lastView = v; if (step) stepAt = Date.now(); if (rod) rod.view(v, !!step); }
  var poll = setInterval(function () {
    try { var w = frame.contentWindow; if (w && w.SFSW_rod) { rod = w.SFSW_rod; clearInterval(poll); clearTimeout(giveUp); lastSent = ''; sync(); var v = lastView; lastView = null; rod.ready.then(function () { setTimeout(function () { view(v || STEPS[cur].view); }, 300); }); } } catch (e) {}
  }, 200);
  // no 3D on this device (WebGL off, or Chrome blocked it after a graphics reset): say so in the 3D box; the steps still work
  function no3D(lost) { if (rod && !lost) return; if (stage.querySelector('.rb-no3d')) return; clearInterval(poll); clearTimeout(giveUp); frame.remove();
    var m = el('div', 'rb-no3d', '<div><b>The 3D preview can\u2019t start in this browser right now.</b><br>Quit and reopen your browser, then reload this page. Your picks still work below.</div>');
    stage.appendChild(m); }
  var giveUp = setTimeout(no3D, 30000);
  addEventListener('message', function (e) { if (e.data && e.data.sfswRod === 'lost' && e.source === frame.contentWindow) no3D(true); });   // the graphics chip dropped the 3D: stop, don't retry
  (function () { try { var c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'); if (!g) setTimeout(no3D, 0); else { var lx = g.getExtension('WEBGL_lose_context'); if (lx) lx.loseContext(); } } catch (e) { setTimeout(no3D, 0); } })();   // quick check, then give the context straight back
  frame.addEventListener('load', function () { try { frame.contentWindow.addEventListener('error', function (e) { if (/WebGL/i.test(String(e.message))) no3D(); }); } catch (e) {} });

  // the camera follows what is being picked
  panels.addEventListener('click', function (e) {
    var body = e.target.closest('.cfg-section-body'), card = e.target.closest('.rb-acc'); if (card && card.dataset.rb === 'decals') return;   // the decals pick their own view (top or bottom, main or split)
    var v = card ? ({ heatshrink: 'handle', trim: 'handle', hookkeeper: 'handle', decals: null })[card.dataset.rb] : body && VIEW_OF[body.id];
    var at = cur; if (v) setTimeout(function () { if (cur === at) view(v); }, 60);   // skip it if the customer already moved to another tab
  }, true);

  // ── what was picked → what the 3D rod shows ──
  var CORK_AS = { 'burl-horizontal': 'burl-camo', 'burl-vertical': 'burl-tiger', 'burnt': 'rubber', 'burnt-mix': 'rubber-chunk', 'cactus-1': 'burl-green', 'cactus-2': 'burl-green',
    'cactus-3': 'burl-green', 'green': 'spk-green', 'meadow': 'burl-green', 'red': 'burl-red', 'stacked-1': 'sandwich', 'stacked-2': 'sandwich', 'stacked-3': 'sandwich' };
  var SHRINK_AS = { xwrap: 'xflock', scale: 'fish', honey: 'honey' };
  var TRIM_AS = { 'at-trim': 'step', 'alps-trim': 'dimple', 'matagi-trim': 'slim' };
  var TRIM_COL = { Gunsmoke: 'Gunmetal', 'Pale Gold': 'Champagne', 'Dark Gunmetal': 'Gunmetal' };
  // rod wraps the 3D rod can lay thread for; the rest show the thread colors as a plain wrap
  var WRAP_AS = { 'trim-band': ['trim', 2], 'diam-2': ['diamond', 2], 'chev-2': ['chevron', 2], 'chev-4': ['chevron', 4], 'diam-4': ['diamond', 4],
    'closed-4': ['diamond', 8], 'axis-16': ['diamond', 16], 'dragon': ['dragon', 8], '2axis-dragon': ['dragon', 8, true], 'trim-bands': ['trim', 2] };
  var hexOf = function (i) { var W = val('WRAP_COLORS') || [], c = W[i]; return c && /^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex.toLowerCase() : '#1a1a1a'; };
  var rings = function (pieces) { var out = []; (pieces || []).forEach(function (p) { var n = +p.inches || 0, m = CORK_AS[p.patternId] || 'burl';
    while (n > 1e-6) { var t = n >= 0.5 ? 0.5 : 0.25; out.push({ m: m, t: t }); n -= t; } }); return out; };
  var total = function (r) { return r.reduce(function (a, x) { return a + x.t; }, 0); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  function wrapSpec(id, main, sup, design, notes, label) {
    var trims = { on: true, mm: 12, c: main, bands: sup[0] ? [{ c: sup[0], t: 3 }] : [], ends: sup[1] ? [{ c: sup[1], t: 2 }] : [] };
    var stripes = sup.length ? [{ c: main, t: 6 }].concat(sup.map(function (c, i) { return { c: c, t: i ? 2 : 3 }; })) : [{ c: main, t: 8 }];
    if (design) {
      if (!/cross/i.test(design.kind || '') && design.setup && Array.isArray(design.setup.stripes)) return underOn() ? { setup: design.setup, blank: S.under.c } : { setup: design.setup };
      notes.push('your ' + label + ' design'); return { pattern: 'trim', axes: 2, stripes: stripes, trims: trims };
    }
    var m = WRAP_AS[id];
    if (!m) { notes.push('the ' + label + ' pattern'); return { pattern: 'trim', axes: 2, stripes: stripes, trims: trims }; }
    var spec = { pattern: m[0], axes: m[1], stripes: stripes, trims: trims };
    if (m[0] === 'dragon') spec.dragon = { line: sup[0] || '#1a1a1a', metal: main, over: { on: !!m[2], pattern: 'chevron', axes: 2 } };
    if (m[0] === 'trim') spec.trims = { on: true, mm: 20, c: main, bands: sup[0] ? [{ c: sup[0], t: 4 }] : [], ends: sup[1] ? [{ c: sup[1], t: 2 }] : [] };
    return spec;
  }
  function guideWrapSpec(id, main, sup, notes) {
    var a = sup[0] || main, b = sup[1] || sup[0] || main;
    if (id === 'blacked-out') return { under: false, underC: '#1a1a1a', footC: '#1a1a1a', bands: [{ c: '#1a1a1a', t: 4 }], trims: [{ c: '#1a1a1a', t: 3 }] };
    if (id === 'gw-abalone' || id === 'dragon-scale') return { under: true, underC: GW_SENT, footC: main, bands: [{ c: GW_SENT, t: 1 }], trims: [{ c: a, t: 2 }, { c: main, t: 1 }, { c: a, t: 2 }], uTex: gwUnderSpec() };
    if (id === 'under-wrapped') return { under: true, underC: a, footC: main, bands: [{ c: b, t: 1 }], trims: [{ c: b, t: 2 }] };
    if (id !== 'gw-advanced' && id !== 'gw-signature') notes.push('the guide wrap pattern');
    return { under: true, underC: a, footC: main, bands: [{ c: main, t: 2 }, { c: b, t: 1 }, { c: main, t: 2 }, { c: b, t: 1 }], trims: [{ c: a, t: 2 }, { c: main, t: 1 }, { c: a, t: 2 }] };
  }

  function spec() {
    var notes = [], v = call('getVariant') || {}, grip = call('getGrip') || {}, seat = call('getSeat') || {}, guide = call('getGuide') || {}, grp = call('getGuideGroup') || {};
    var m = /(\d+)\s*'\s*(\d+)?/.exec(v.length || ''), len = m ? +m[1] * 12 + (+m[2] || 0) : 84;
    var p = { type: CFG.type, len: len, mat: grip.mat === 'eva' ? 'eva' : 'cork', style: grip.style === 'full' ? 'full' : 'split', eva: 'black', shrink: 'none' };
    if (CFG.handle) ['seatAt', 'gButt', 'gRear', 'gFore', 'gripSpan'].forEach(function (k) { if (CFG.handle[k] != null) p[k] = CFG.handle[k]; });
    if (gsOn()) { if (!gsFull()) p.gButt = p.gRear = gsSplit(); p.gFore = gsFore(); }   // the split pieces and fore grip lengths they picked
    if (CFG.wrap && CFG.wrap.dB) p.wrapD = +CFG.wrap.dB;   // the blank is this thick where the wrap starts
    var EV = val('EVA_COLORS');
    if (call('isCustomEvaGrip') && EV && EV[S.evaColorIdx]) p.eva = EV[S.evaColorIdx].id;
    if (S.heatShrinkId && SHRINK_AS[S.heatShrinkId]) { if (p.mat === 'eva') p.shrink = SHRINK_AS[S.heatShrinkId]; }
    // custom cork: the pieces picked on the page, ring by ring
    p.cork = null;
    var RGs = rgOn() ? rgState() : null;
    if (RGs) {
      p.cork = JSON.parse(JSON.stringify(RGs.g));
      if (p.style === 'split') { if (rgLen(p.cork.butt)) p.gButt = clamp(rgLen(p.cork.butt), 0.5, 20); else p.gButt = 0;   /* butt piece taken off */ if (rgLen(p.cork.rear)) p.gRear = clamp(rgLen(p.cork.rear), 0.5, 12); }
      if (rgLen(p.cork.fore)) p.gFore = clamp(rgLen(p.cork.fore), 0.5, 12);
    } else if (call('isCustomCorkGrip') && S.customCork) {
      var bot = rings(S.customCork.bottom), mid = rings(S.customCork.middle), tp = rings(S.customCork.top);
      if (p.style === 'split') {
        p.cork = { butt: bot, rear: mid.length ? mid : bot.slice(-1), fore: tp };
        if (total(bot)) p.gButt = clamp(total(bot), 1, 20); if (total(mid)) p.gRear = clamp(total(mid), 1, 12); if (total(tp)) p.gFore = clamp(total(tp), 1, 12);
      } else { p.cork = { full: bot.concat(mid), fore: tp }; if (total(tp)) p.gFore = clamp(total(tp), 1, 12); }
      Object.keys(p.cork).forEach(function (k) { if (!p.cork[k].length) delete p.cork[k]; });
      notes.push('custom cork');
    }
    p.seat = seat.id; var sc = call('selectedSeatColor'); p.seatCol = sc ? sc.name : null;
    p.lockOn = !!call('lockingRingActive'); var lc = call('selectedLockingRingColor'); if (lc) p.lockCol = lc.name;
    var bid = S.gimbalId || S.buttId; p.butt = bid; p.buttCol = (S.gimbalId ? (S.gimbalColor || {})[bid] : (S.buttColor || {})[bid]) || null;
    p.guide = guide.frame || grp.frame || null;
    var gn = guide.name || '';
    p.ring = /torzite/i.test(gn) ? 'Titanium Torzite' : /titanium/i.test(gn) && /sic/i.test(gn) ? 'Titanium SiC' : /sic/i.test(gn) ? 'SiC' : /ti-?forged/i.test(gn) ? 'TiForged' : 'Alconite';
    var gc = call('guideColorAt', S.guideColorIdx); p.gCol = gc ? gc.name : null;
    // trim rings sit on the fore grip first, then between the split grips
    var TL = trimLoc(), ck = function (id) { var tc = (S.trimRingColor || {})[id]; return { t: TRIM_AS[id] || 'slim', c: TRIM_COL[tc] || tc || 'Silver' }; };
    p.chkFore = !!TL.fore; p.chkSplit = !!TL.split && p.style === 'split';
    p.ckF = TL.fore ? ck(TL.fore) : null; p.ckS = p.chkSplit ? ck(TL.split) : null;
    p.ckR = TL.seat && seatSpot() ? ck(TL.seat) : null;   // between the reel seat and the grip below it
    var k0 = p.ckF || p.ckS; if (k0) { p.checkType = k0.t; p.check = k0.c; }
    // wraps
    var ABW0 = (val('ROD_WRAPS') || []).find(function (w) { return w.id === 'abalone'; }) || { colors: ['Classic'] };   // the split's own abalone (outside slotSpec)
    var AT0 = abTrim(), abSpecTop = function (idx) { var c = ABW0.colors[idx || 0] || 'Classic'; return { abalone: { img: BASE + 'rod-parts/abalone/' + c.toLowerCase() + '.jpg' }, pattern: 'diamond', axes: 2, stripes: [{ c: '#141414', t: 6 }], trims: { on: AT0.on, mm: AT0.mm, c: AT0.c, bands: [], ends: [] }, len: CFG.wrap ? wrapLen() : undefined }; };   // abalone under clear coat, thin gold trim
    function slotSpec(live) {
    var main = hexOf(S.mainIdx), sup = (S.supportIdxs || []).map(hexOf);
    var rnd = S.wrapMode === 'random', dc = !rnd && S.customDesign && S.customDesign.colors && S.customDesign.colors.length ? S.customDesign.colors.map(function (c) { return c.hex; }) : null;
    if (dc) { main = dc[0]; sup = dc.slice(1); }
    var ABW = (val('ROD_WRAPS') || []).find(function (w) { return w.id === 'abalone'; }) || { colors: ['Classic'] };
    var AT = abTrim(), abSpec = function (idx) { var c = ABW.colors[idx || 0] || 'Classic'; return { abalone: { img: BASE + 'rod-parts/abalone/' + c.toLowerCase() + '.jpg' }, pattern: 'diamond', axes: 2, stripes: [{ c: '#141414', t: 6 }], trims: { on: AT.on, mm: AT.mm, c: AT.c, bands: [], ends: [] }, len: CFG.wrap ? wrapLen() : undefined }; };   // abalone under clear coat, thin gold trim
    var q = {};
    if (S.wrapId === 'abalone') q.main = abSpec(S.abaloneColorIdx);
    else if (live && dzBusy && !rnd && presetOf(S.wrapId) && lastMain) q.main = lastMain;
    else if (!rnd && S.customDesign && S.customDesign.setup && S.customDesign.sfsw) q.main = { full: S.customDesign.setup, kind: S.customDesign.sfsw };
    else if (!rnd && wrapLen() === BASE_LEN() && LOOK[(wrapNamed(S.wrapId) || {}).name]) q.main = { full: (function (o) { o.len = fullLen(o); return o; })(Object.assign({}, LOOK[wrapNamed(S.wrapId).name], { unit: 'in' })), kind: 'taper' };   // until the designer is up: the wrap's own design
    else q.main = wrapSpec(S.wrapId, main, sup, rnd ? null : S.customDesign, notes, 'rod wrap');
    if (q.main && !q.main.full && CFG.wrap) q.main.len = wrapLen();
    if (rnd && q.main && !q.main.full && S.wrapId !== 'abalone') q.main.trims = S.wrapId === 'trim-band' ? { on: true, mm: tbLenQ() * 6.35, c: '#111316', bands: [], ends: [] } : Object.assign({}, q.main.trims || {}, { on: false });   // Builder's Choice: no trim bands shown (the Trim Band is just its length)
    if (rnd && q.main && !q.main.full && S.wrapId !== 'abalone') q.main.veil = { colors: (bcDragon() && (val('WRAP_COLORS') || [])[bcScaleIdx()] ? [(val('WRAP_COLORS') || [])[bcScaleIdx()].hex] : []).concat([main].concat(sup)).filter(Boolean), name: ((wrapNamed(S.wrapId) || {}).name || '').replace(/\s*\u2014\s*/g, ' - '), full: S.wrapId === 'trim-band' };   // Builder's Choice: a sheet over the wrap with their colors
    if (live) lastMain = q.main;
    return { main: q.main, c: main, sup: sup }; }
    p.mainOn = !S.noWrap; document.documentElement.classList.toggle('rb-nowrap', !!S.noWrap);   // no wrap until they pick one
    var A = S.wrapSlot === 'split' && slotDiff() ? withSlot(S.mainDesign, 'main', function () { return slotSpec(false); }) : slotSpec(true);   // the main wrap (from its slot when the split one is on screen)
    p.main = A.main; var main = A.c, sup = A.sup;

    var sw = call('isSplitGrip') ? call('getSplitWrap') : null;
    p.splitOn = !!sw; if (sw) p.split = sw.id === 'abalone' ? abSpecTop(S.splitAbaloneColorIdx) : wrapSpec(sw.id, main, sup, null, notes, 'split wrap');
    var loc = wrapLoc();   // Main / Split / Both: the same wrap on the split copies the main design
    if (loc === 'split' || (loc === 'both' && S.splitSame !== false)) { p.splitOn = true; p.split = JSON.parse(JSON.stringify(p.main)); }
    if (S.wrapMode !== 'random' && OVER_IDS[S.wrapId] && p.main && p.main.full) {   // what goes under the wrap: the abalone shell, or (under a cross wrap) the dragon scales
      if (S.wrapId === 'abalone-over') p.main = Object.assign({}, p.main, { under: { img: BASE + 'rod-parts/abalone/' + String((((val('ROD_WRAPS') || []).find(function (x) { return x.id === 'abalone'; }) || { colors: [] }).colors[S.abaloneColorIdx || 0]) || 'Classic').toLowerCase() + '.jpg' } });
      else if (S.overKind === 'cross') p.main = Object.assign({}, p.main, { under: { dragon: S.dgUnder || { metal: '#8c8f94', line: '#141414', sax: 8, angle: '45' } } }); }
    if (p.main && p.main.under && p.split && p.split.full && (loc === 'split' || (loc === 'both' && S.splitSame !== false))) p.split.under = JSON.parse(JSON.stringify(p.main.under));   // the same wrap on the split: the shell / scales under it there too
    if (loc === 'split') p.mainOn = false;
    if (loc === 'split' && otherKind() === 'fore' && !otherNone()) { var TM = JSON.parse(JSON.stringify(LOOK['Trim Band'])), trM = spTrim(); TM.trims = trM; TM.len = ((+trM.mm || 20) / 25.4).toFixed(2); p.main = { full: TM, kind: 'taper' }; p.mainOn = true; }   // the wrap only on the split: a trim band above the foregrip too
    if (slotDiff()) { var B = S.wrapSlot === 'split' ? slotSpec(true) : S.splitDesign ? withSlot(S.splitDesign, 'split', function () { return slotSpec(false); }) : null;   // the split's own wrap
      p.splitOn = !!(B && B.main); if (B && B.main) p.split = JSON.parse(JSON.stringify(B.main)); }
    if (splitSect() && !slotDiff() && loc === 'main' && !otherNone()) { var TS = JSON.parse(JSON.stringify(LOOK['Trim Band'])), tr0 = spTrim(); TS.trims = tr0; TS.len = ((+tr0.mm || 20) / 25.4).toFixed(2); p.splitOn = true; p.split = { full: TS, kind: 'taper' }; }   // nothing wrapped on the split: its 2 trim bands, one at each end
    else if (splitSect() && p.splitOn && p.split && p.split.full && p.split.full.trims) { if (slotDiff() && p.split.full.trims.c) S.spWrapC = p.split.full.trims.c; p.split.full.trims = spTrim(); }   // a wrap on the split: the split's trim bands on it
    if (p.splitOn && p.split && p.split.full && (loc === 'split' || loc === 'both') && !splitTB()) {   // a wrap on the split: grip to grip, and no trim bands on it until the Trim Bands step
      try { var LY = rod && rod.layout && rod.layout(); if (LY && LY.split) { var gp = LY.split[1] - LY.split[0] + 0.01; if (gp > 0.3) p.split.full.len = gp.toFixed(2); } } catch (e) {}
      clearTimeout(gapT); gapT = setTimeout(function () { try { var L2 = rod && rod.layout && rod.layout(); var g2 = L2 && L2.split ? (L2.split[1] - L2.split[0] + 0.01).toFixed(2) : null; if (g2 && g2 !== S.gapLast) { S.gapLast = g2; updateAll(); } } catch (e) {} }, 900);   // grips changed: fit the split wrap to the new gap once the rod has it
      if (!S.trimSeen && !trimTabSkip() && p.split.full.trims) p.split.full.trims = Object.assign({}, p.split.full.trims, { on: false }); }
    p.splitPair = !!(p.splitOn && (splitTB() || splitOnly()));
    (function () { var bc = call('blankColorName'), L = call('blankColors', call('getBlank')); if (bc && L) { var f = L.find(function (c) { return c[0] === bc; }); if (f && bc !== 'Black') { p.blank = f[1]; p.blankMet = f[3] === 'met'; } } if (!p.blank) p.blank = '#16181c'; })();   // St. Croix colored blanks
    p.twill = S.blankId === 'bushido' ? '3k' : S.blankId === 'rs-judge' ? 'judge' : null;   // the blank's carbon finish: Bushido 3K twill, Rainshadow Judge pattern
    p.decals = dcStrips();   // the decals, one picture per spot
    var HKC = { Black: ['#1c1c1e', 0.35], Silver: ['#d6d9dd', 0.18], Gunmetal: ['#55575b', 0.42], Titanium: ['#e4e6e9', 0.08] }, hkc = HKC[(S.hookKeeperColor || {})[S.hookKeeperId]] || HKC.Silver;   // titanium: polished silver; gunmetal: a satin dark grey
    p.hk = S.hookKeeperId ? { at: call('hookKeeperAt') || 'main', col: hkc[0], rough: hkc[1], thread: (function () { var tr = S.customDesign && S.customDesign.setup && S.customDesign.setup.trims; return (tr && tr.c) || main || '#141414'; })(), type: S.hookKeeperId === 'hk-basic' ? 'basic' : S.hookKeeperId === 'hk-dropshot' ? 'dropshot' : 'deluxe', sc: S.hookKeeperId === 'hk-basic' ? 0.42 : S.hookKeeperId === 'hk-dropshot' ? 0.6 : S.hookKeeperSize === 'Large' ? 0.76 : 0.6 } /* real sizes: basic is tiny; deluxe small / large */ : null;   // the hook keeper on the 3D rod
    p.gw = gwCust() ? { full: gwShape(gwCust()), uTex: gwUnderSpec() } : S.guideWrapUserSelected ? guideWrapSpec(S.guideWrapId, main, sup, notes)
      : { under: false, underC: '#1a1a1a', footC: '#1a1a1a', bands: [], trims: [] };   // plain black guide wraps until a guide wrap is picked (wrap examples don't change them)
    return { p: p, notes: notes };
  }

  var syncT = null;
  function sync() {
    clearTimeout(syncT);
    syncT = setTimeout(function () {
      var s; try { s = spec(); } catch (e) { return; }
      approx.hidden = !s.notes.length;
      if (s.notes.length) approx.innerHTML = '<b>3D preview:</b> ' + s.notes.join(', ') + (s.notes.length > 1 ? ' are' : ' is') + ' a close match in your colors. See the photos for the real thing.';
      if (!rod) return;
      if (dzBusy && S.wrapMode !== 'random' && presetOf(S.wrapId)) return;   // a new wrap is being laid out: one update when it's ready, not two
      var key = JSON.stringify(s.p); if (key === lastSent) return; lastSent = key;
      var r0 = rod.set(s.p); if (r0 && r0.then && Date.now() - stepAt < 4000) r0.then(function () { if (rod && lastView) rod.view(lastView, true); });
    }, 40);
  }

  // every pick on the page ends in updateAll(): follow it
  var _update = window.updateAll;
  window.updateAll = function () {
    if (!window.__rbSk) { window.__rbSk = 1; try { syncSkips(); } catch (e) {} window.__rbSk = 0; }   // steps that come and go with the wrap / location (Trim Bands with dragon scales)
    try {   // heat shrink only goes on the foam split and full grips: hidden, and taken off the build, for every other grip
      var gg = call('getGrip') || {}, foam = gg.mat === 'eva' && (gg.id === 'eva-split' || gg.id === 'eva-full'), /* foam split or full only (not custom) */ hs = document.querySelector('.rb-acc[data-rb="heatshrink"]');
      if (hs) hs.style.display = foam ? '' : 'none';
      if (!foam && S.heatShrinkId) { S.heatShrinkId = null; call('renderAccessories'); }
    } catch (e) {}
    try { rgPrice(); } catch (e) {}
    try { abPrice(); } catch (e) {}
    try { locSync(); gsSync(); } catch (e) {}
    try { tbCostPaint(); } catch (e) {}
    try { gwSync(); } catch (e) {}
    var r = _update.apply(this, arguments);
    try { tbsSync(); } catch (e) {}
    try { dsSync(); } catch (e) {}
    try { locSync(); } catch (e) {}
    try { draftSave(); } catch (e) {}
    try {
      if (splitChosen && !S.splitWrapId) splitChosen.textContent = 'Optional · tap to add';
      designerAfterUpdate();
      var LS = STEPS[STEPS.length - 1], pd = $('price-display');   // the running total sits on the Your Build tab
      if (LS && LS.last && pd) LS.tabEl.querySelector('.rb-t').innerHTML = 'Your Build <span class="rb-tot">' + pd.textContent.trim() + '</span>';
    } catch (e) {}
    sync(); return r;
  };

  // ───────────────────────── Wrap Designer ─────────────────────────
  // The rod wraps listed on the page are the presets. Picking one loads it into the Wrap Designer, where the thread
  // colors are picked (Pro-Wrap solids, Pro-Wrap and Fuji metallics). Every change in the designer goes on the 3D rod
  // and into the build; the price is the wrap style the design matches.
  var BASE = CFG.engine.replace(/[^\/]*$/, '');
  var PRESET = {
    'Trim Band': { k: 'taper', p: 'trim', a: 2, recs: [   // a trim band on its own, with a design in the middle
      { trim: '862 Black', stripes: [['862 Black', 1]], tb: { mm: 50.8, c: '862 Black',
        bands: [['9100 Metallic Yellow Gold', 4], ['862 Black', 2], ['807 White', 1, 'mid', '862 Black'], ['807 White', 2], ['', 3, 'fade'], ['862 Black', 6], ['9100 Metallic Yellow Gold', 4], ['9100 Metallic Yellow Gold', 1, 'mid', '862 Black']],
        ends: [['9100 Metallic Yellow Gold', 6]] } },
      { trim: '404 Teal', stripes: [['404 Teal', 1]], tb: Object.assign({ mm: 50.8 }, { c: '404 Teal', bands: [['404 Teal', 2], ['464 Blurple', 4], ['404 Teal', 1, 'tip', '464 Blurple'], ['404 Teal', 3], ['404 Teal', 1, 'tip', '464 Blurple'], ['464 Blurple', 2], ['', 3, 'fade']], noFill: true,
        ends: [['404 Teal', 4], ['', 3, 'fade'], ['434 Maui Surf', 4], ['', 3, 'fade'], ['428 Summer Sky', 4], ['', 3, 'fade'], ['449 Wildberry', 4], ['', 3, 'fade'], ['455 Cobalt', 4], ['', 3, 'fade'], ['464 Blurple', 4], ['', 3, 'fade'], ['455 Cobalt', 4], ['', 3, 'fade'], ['449 Wildberry', 4], ['', 3, 'fade'], ['428 Summer Sky', 4], ['', 3, 'fade'], ['434 Maui Surf', 4], ['', 3, 'fade'], ['404 Teal', 4]] }) },   // example 2: teal to blurple fade
      { trim: '404 Teal', stripes: [['404 Teal', 1]], tb: { mm: 50.8, c: '404 Teal',   // example 3: teal and neon pink
        bands: [['361 Neon Pink', 2], ['862 Black', 2], ['361 Neon Pink', 1, 'mid', '862 Black'], ['361 Neon Pink', 3], ['404 Teal', 1, 'mid', '361 Neon Pink'], ['404 Teal', 4]],
        ends: [['361 Neon Pink', 3], ['', 4, 'fade'], ['404 Teal', 7], ['404 Teal', 1, 'mid', '361 Neon Pink'], ['361 Neon Pink', 3], ['862 Black', 2], ['361 Neon Pink', 2], ['862 Black', 2], ['361 Neon Pink', 3], ['404 Teal', 1, 'mid', '361 Neon Pink'], ['404 Teal', 7], ['', 4, 'fade'], ['361 Neon Pink', 3]] } } ] },
    'Diamond — 2 Axis': { k: 'taper', p: 'diamond', a: 2, recs: [   // one design per photo, in photo order; the first stripe is the center
      { trim: '479 Gulfstream',
        stripes: [['9860 Metallic Silver', 1], ['862 Black', 4], ['9860 Metallic Silver', 4], ['841 Iron Ore', 4], ['479 Gulfstream', 6], ['862S Metallic Twist Black/Silver', 2],
          ['479 Gulfstream', 3], ['841 Iron Ore', 3], ['479 Gulfstream', 4], ['9860 Metallic Silver', 2], ['862 Black', 1]] },
      { trim: '513 Guacamole',
        stripes: [['9520 Metallic Green', 1], ['862 Black', 4], ['9520 Metallic Green', 3], ['807 White', 2], ['513 Guacamole', 6], ['807 White', 2],
          ['9520 Metallic Green', 2], ['862 Black', 2], ['9520 Metallic Green', 1], ['862 Black', 2], ['9520 Metallic Green', 2], ['807 White', 2],
          ['819 Ghost Grey', 6], ['807 White', 2]] },
      { trim: '862 Black',
        stripes: [['9100 Metallic Yellow Gold', 1], ['862 Black', 4], ['9100 Metallic Yellow Gold', 3], ['836 Forged Steel', 6], ['862 Black', 6],
          ['9100 Metallic Yellow Gold', 6], ['819 Ghost Grey', 2], ['862 Black', 2], ['9100 Metallic Yellow Gold', 2]] } ] }, 'Chevron — 2 Axis': { k: 'taper', p: 'chevron', a: 2, recs: [   // example 1 points to the tip, example 2 to the butt
      { trim: '484 Deep Sea', chevTo: 'tip', stripes: [['9860 Metallic Silver', 5], ['484 Deep Sea', 2], ['9860 Metallic Silver', 4], ['484 Deep Sea', 3], ['9860 Metallic Silver', 3], ['484 Deep Sea', 4],
          ['9860 Metallic Silver', 2], ['484 Deep Sea', 5]] },
      { trim: '862 Black', chevTo: 'butt', stripes: [['807 White', 5], ['862 Black', 2], ['807 White', 4], ['862 Black', 3], ['807 White', 3], ['862 Black', 4],
          ['807 White', 2], ['862 Black', 5], ['9860 Metallic Silver', 2]] } ] },
    'Dragon Scale': { k: 'taper', p: 'dragon', a: 8, recs: [   // photo 1: metallic green scales, photo 3: metallic silver at 30°, photo 2: metallic blue; the trim bands start in the scales' metallic
      { trim: '9520 Metallic Green', stripes: [['862 Black', 1]], dragon: { metal: '9520 Metallic Green', line: '862 Black' } },
      { trim: '9860 Metallic Silver', angle: '30', stripes: [['862 Black', 1]], dragon: { metal: '9860 Metallic Silver', line: '862 Black' } },
      { trim: '9460 Metallic Deep Blue', stripes: [['862 Black', 1]], dragon: { metal: '9460 Metallic Deep Blue', line: '862 Black' } } ] }, 'Chevron — 4 Axis': { k: 'taper', p: 'chevron', a: 4, recs: [
      { trim: '484 Deep Sea', chevTo: 'butt', stripes: [['807 White', 2], ['9860 Metallic Silver', 4], ['807 White', 3], ['9860 Metallic Silver', 3], ['807 White', 4], ['9860 Metallic Silver', 2], ['484 Deep Sea', 2], ['807 White', 4],
          ['484 Deep Sea', 3], ['807 White', 3], ['484 Deep Sea', 4], ['807 White', 2], ['9120 Metallic Goldenrod', 2], ['484 Deep Sea', 3], ['9120 Metallic Goldenrod', 3], ['484 Deep Sea', 2], ['9120 Metallic Goldenrod', 4]] },   // example 1; example 2:
      { trim: '862 Black', stripes: [['807 White', 5], ['862 Black', 2], ['807 White', 4], ['862 Black', 3], ['807 White', 3], ['862 Black', 4], ['807 White', 2], ['862 Black', 5],
          ['9860 Metallic Silver', 2], ['862 Black', 4], ['9860 Metallic Silver', 3], ['862 Black', 3], ['9860 Metallic Silver', 4], ['862 Black', 2], ['9860 Metallic Silver', 5]] },   // example 3 has a chevron pattern between, against the main pattern, pointing to the butt
      { trim: '862 Black', chevTo: 'butt', stripes: [['807 White', 3], ['850 Storm Cloud', 1], ['807 White', 2], ['850 Storm Cloud', 2], ['807 White', 1], ['850 Storm Cloud', 3], ['862 Black', 1], ['850 Storm Cloud', 2],
          ['862 Black', 2], ['850 Storm Cloud', 1], ['862 Black', 3], ['325 Fire Red', 8], ['862 Black', 3]],
        inner: { pattern: 'chevron', place: 'against', chevTo: 'tip', stripes: [['325 Fire Red', 2], ['807 White', 4], ['325 Fire Red', 2], ['807 White', 4], ['325 Fire Red', 4]] } }] },
    'Chevron — 8 Axis': { k: 'taper', p: 'chevron', a: 8, recs: [   // Brett's three 8 axis examples (all point toward the tip)
      { trim: '9470 Metallic Bluefin', chevTo: 'tip', stripes: [['807 White', 4], ['9470 Metallic Bluefin', 4], ['807 White', 4], ['9470 Metallic Bluefin', 4]] },
      { trim: '9470 Metallic Bluefin', chevTo: 'tip', stripes: [['807 White', 4], ['9300 Metallic Red', 4], ['807 White', 2], ['9470 Metallic Bluefin', 2], ['807 White', 2], ['9470 Metallic Bluefin', 2],
          ['807 White', 2], ['9470 Metallic Bluefin', 2]] },
      { trim: '862 Black', chevTo: 'tip', stripes: [['807 White', 3], ['9300 Metallic Red', 1], ['807 White', 2], ['9300 Metallic Red', 2], ['807 White', 1], ['9300 Metallic Red', 3],
          ['862 Black', 1], ['9300 Metallic Red', 2], ['862 Black', 2], ['9300 Metallic Red', 1], ['862 Black', 3]] } ] }, 'Chevron — 16 Axis': { k: 'taper', p: 'chevron', a: 16, recs: [   // Brett's three 16 axis examples (all point toward the tip)
      { trim: '9600 Metallic Purple', chevTo: 'tip', stripes: [['862 Black', 3], ['9600 Metallic Purple', 1], ['862 Black', 2], ['807 White', 2], ['862 Black', 2],
          ['9600 Metallic Purple', 3], ['862 Black', 1]] },
      { trim: '519 Rainforest', chevTo: 'tip', stripes: [['862 Black', 3], ['519 Rainforest', 2], ['862 Black', 2], ['519 Rainforest', 3], ['862 Black', 2]] },
      { trim: '404 Teal', chevTo: 'tip', stripes: [['404 Teal', 2], ['862 Black', 2], ['404 Teal', 2], ['862 Black', 2], ['404 Teal', 2]] } ] },
    'Diamond — 4 Axis': { k: 'taper', p: 'diamond', a: 4, recs: [   // examples 1-3, in photo order; the first stripe is the center
      { trim: '479 Gulfstream',
        stripes: [['9860 Metallic Silver', 1], ['862 Black', 3], ['9860 Metallic Silver', 4], ['479 Gulfstream', 8], ['862S Metallic Twist Black/Silver', 2], ['862 Black', 3]] },
      { trim: '9470 Metallic Bluefin',
        stripes: [['9870 Metallic Gunmetal', 1], ['807 White', 2], ['9870 Metallic Gunmetal', 4], ['807 White', 3], ['9470 Metallic Bluefin', 2], ['807 White', 3],
          ['9470 Metallic Bluefin', 4], ['807 White', 1]] },
      { trim: '479 Gulfstream',
        stripes: [['9860 Metallic Silver', 1], ['862 Black', 3], ['9860 Metallic Silver', 3], ['479 Gulfstream', 8], ['862S Metallic Twist Black/Silver', 2], ['862 Black', 3],
          ['479 Gulfstream', 1], ['862 Black', 2], ['479 Gulfstream', 2], ['862 Black', 1], ['479 Gulfstream', 3], ['9860 Metallic Silver', 1]] },
      { trim: '479 Gulfstream',   // example 4
        stripes: [['9860 Metallic Silver', 6], ['479 Gulfstream', 3], ['455 Cobalt', 1], ['479 Gulfstream', 2], ['455 Cobalt', 2], ['479 Gulfstream', 1], ['455 Cobalt', 3], ['836 Forged Steel', 1],
          ['455 Cobalt', 2], ['836 Forged Steel', 2], ['455 Cobalt', 1], ['836 Forged Steel', 3], ['807 White', 1], ['836 Forged Steel', 2], ['807 White', 2]] } ] },
    '8 Axis Wrap': { k: 'taper', p: 'diamond', a: 8, recs: [   // our own designs in the style of the 4 axis examples (fewer threads per color with more axes)
      { trim: '479 Gulfstream', stripes: [['9860 Metallic Silver', 1], ['862 Black', 2], ['9860 Metallic Silver', 2], ['479 Gulfstream', 4], ['862S Metallic Twist Black/Silver', 1], ['862 Black', 2]] },
      { trim: '9470 Metallic Bluefin', stripes: [['9870 Metallic Gunmetal', 1], ['807 White', 1], ['9470 Metallic Bluefin', 2], ['807 White', 2], ['9870 Metallic Gunmetal', 2], ['807 White', 1]] },
      { trim: '862 Black', stripes: [['9100 Metallic Yellow Gold', 1], ['862 Black', 2], ['9100 Metallic Yellow Gold', 2], ['479 Gulfstream', 3], ['862 Black', 1], ['9860 Metallic Silver', 2]] } ] },
    '16 Axis Wrap': { k: 'taper', p: 'diamond', a: 16, recs: [
      { trim: '479 Gulfstream', stripes: [['9860 Metallic Silver', 1], ['862 Black', 1], ['479 Gulfstream', 2], ['862S Metallic Twist Black/Silver', 1], ['862 Black', 1]] },
      { trim: '9470 Metallic Bluefin', stripes: [['807 White', 1], ['9470 Metallic Bluefin', 1], ['9870 Metallic Gunmetal', 2], ['807 White', 1], ['9470 Metallic Bluefin', 1]] },
      { trim: '862 Black', stripes: [['9100 Metallic Yellow Gold', 1], ['862 Black', 1], ['9860 Metallic Silver', 1], ['479 Gulfstream', 2], ['862 Black', 1]] } ] },
    'Wrap Over Dragon Scales': { k: 'taper', p: 'dragon', a: 8, over: true, recs: [   // sax / angle: the scales; over: the diamond wrap on top
      { trim: '479 Gulfstream', sax: 16, angle: '45', dragon: { metal: '9870 Metallic Gunmetal', line: '862 Black', over: { on: true, pattern: 'diamond', axes: 2, angle: 60 } },
        stripes: [['9120 Metallic Goldenrod', 6], ['862 Black', 2], ['479 Gulfstream', 5], ['862 Black', 2], ['850 Storm Cloud', 5], ['807 White', 3], ['325 Fire Red', 5],
          ['807 White', 3], ['862 Black', 2], ['9120 Metallic Goldenrod', 5], ['862 Black', 2]] },
      { trim: '9860 Metallic Silver', sax: 8, angle: '30', dragon: { metal: '9860 Metallic Silver', line: '862 Black', over: { on: true, pattern: 'diamond', axes: 2, angle: 45 } },
        stripes: [['Light Blue', 6], ['850 Storm Cloud', 5], ['807 White', 1], ['9470 Metallic Bluefin', 5], ['Light Blue', 5], ['850 Storm Cloud', 4], ['807 White', 1], ['9470 Metallic Bluefin', 5], ['807 White', 1]] },
      { trim: '9120 Metallic Goldenrod', sax: 8, angle: '45', dragon: { metal: '9120 Metallic Goldenrod', line: '862 Black', over: { on: true, pattern: 'diamond', axes: 2, angle: 45 } },
        stripes: [['807 White', 10], ['9120 Metallic Goldenrod', 3], ['862 Black', 5], ['9120 Metallic Goldenrod', 3], ['807 White', 5], ['9120 Metallic Goldenrod', 3], ['862 Black', 4]] } ] },
    'Snowflake Wrap': { k: 'cross', pat: 'Snowflake', a: 2 }, '2 Axis Cross Wrap': { k: 'cross', a: 2, other: true, recs: [   // Example 1: Snowflake with a diamond pattern between; Example 2: Flamingo at 100%
      { pat: 'Snowflake', cs: [['807 White', 1], ['807 White', 3], ['9460 Metallic Deep Blue', 3], ['807 White', 3], ['9870 Metallic Gunmetal', 3], ['9460 Metallic Deep Blue', 3], ['807 White', 3], ['9870 Metallic Gunmetal', 3]],
        between: { kind: 'diamond', order: 'after', cs: [['9300 Metallic Red', 8], ['862 Black', 31]] } },
      { pat: 'Flamingo', size: 100, cs: [['9520 Metallic Green', 0], ['9600 Metallic Purple', 0], ['9600 Metallic Purple', 0], ['9600 Metallic Purple', 0],
        ['9520 Metallic Green', 3, 't'], ['9600 Metallic Purple', 3, 't'], ['9520 Metallic Green', 4, 't'], ['9600 Metallic Purple', 2, 't'], ['9520 Metallic Green', 5, 't'], ['9600 Metallic Purple', 1, 't'], ['9520 Metallic Green', 6, 't']] },
      { pat: 'Flamingo', size: 0, cs: [['404 Teal', 0], ['361 Neon Pink', 0], ['361 Neon Pink', 0], ['862 Black', 0], ['361 Neon Pink', 5, 't'], ['862 Black', 4, 't'], ['807 White', 1, 't']],
        between: { kind: 'diamond', order: 'after', cs: [['807 White', 2], ['361 Neon Pink', 4], ['404 Teal', 4], ['807 White', 1], ['862 Black', 32]] } } ] }, '4 Axis Cross Wrap': { k: 'cross', a: 4, other: true, recs: [{ pat: 'Green Lantern' }, { pat: 'Bloodline' }, { pat: 'Day of the Dead' }] }   // each in its pattern's own colors
  };
  var WRAPS = val('ROD_WRAPS') || [];
  var wrapById = function (id) { return WRAPS.find(function (w) { return w.id === id; }); };
  var idByName = function (n) { var w = WRAPS.find(function (x) { return x.name === n; }); return w ? w.id : null; };
  // wraps over dragon scales / abalone: the wrap on top can be a diamond, chevron or cross wrap, 2 or 4 axis (S.overKind, S.overAx)
  var OVER_IDS = { '2axis-dragon': 1, 'abalone-over': 1 };
  PRESET['Wrap Over Abalone'] = { k: 'taper', p: 'diamond', a: 2, recs: [   // open diamonds / chevrons, the shell shows inside them
    { trim: '862 Black', stripes: [['9860 Metallic Silver', 1], ['862 Black', 2], ['9860 Metallic Silver', 1]] },
    { trim: '484 Deep Sea', stripes: [['9100 Metallic Gold', 1], ['484 Deep Sea', 2], ['807 White', 1], ['484 Deep Sea', 2]] },
    { trim: '862 Black', chev: true, stripes: [['862 Black', 2], ['9440 Metallic Turquoise', 1], ['862 Black', 2]] }] };
  var overCross = function (id) { var b = PRESET['2 Axis Cross Wrap'] || {}; return { k: 'cross', a: S.overAx === 4 ? 4 : 2, recs: [{ pat: 'Aurora' }].concat(b.recs || []).filter(function (r) { return r && (r.cs || r.pat); }).map(function (r) { var o = Object.assign({}, r); delete o.between; return o; }) }; };   // no pattern between: the shell / scales show between the cross wraps
  var presetOf = function (id) { var w = wrapById(id); if (!w) return null;
    if (OVER_IDS[id] && S.overKind === 'cross') return overCross(id);
    if (id === 'abalone-over') return Object.assign({}, PRESET[w.name], { p: S.overKind === 'chevron' ? 'chevron' : 'diamond', a: S.overAx === 4 ? 4 : 2 });
    return PRESET[w.name]; };
  var wrapSec = $('sec-rod-wraps'), colorSec = secOf('sec-wrap-color'), optList = $('rod-wrap-options');
  if (optList) { var dwT = null; new MutationObserver(function (ms) {   // however and whenever the list gets drawn, it gets its Diamond / Chevron rows and examples
    var it = optList.querySelector('.option-item'); if (!it || it.__rbd) return;   // only a freshly drawn list (our own moves inside it don't count)
    clearTimeout(dwT); dwT = setTimeout(function () { var f = optList.querySelector('.option-item'); if (!f || f.__rbd) return; [].forEach.call(optList.querySelectorAll('.option-item'), function (o) { o.__rbd = true; }); try { dressWraps(); } catch (e) {} }, 0); }).observe(optList, { childList: true }); }
  setTimeout(function () { if (optList && optList.querySelector('.option-item')) try { dressWraps(); } catch (e) {} }, 0);   // the list the page drew before this script ran
  function dzCostVis() { if (!dzBox) return; var ds = [].filter.call(dzBox.querySelectorAll('details.rb-edit'), function (d) { return d.offsetParent; });   // the list of extras shows while editing: an open Edit This Wrap / Build Your Own, or a designer with no presets (dragon, abalone, cross)
    dzBox.classList.toggle('rb-dz-cost', !ds.length || ds.some(function (d) { return d.open; })); }
  document.addEventListener('toggle', function (e) { if (e.target && e.target.matches && e.target.matches('details.rb-edit')) dzCostVis(); }, true);
  var dzBox = null, dz = null, dzKind = null, dzReady = null, readT = null, lastKind = null, modeEl = null, wphoto = null;
  if (!S.under) S.under = { on: false, c: null };
  if (!S.wrapMode) S.wrapMode = S.customDesign && S.customDesign.sfsw ? 'build' : 'example';
  if (wrapSec && optList && WRAPS.length) {
    wphoto = el('div', 'rb-wphoto'); wphoto.title = 'See it bigger'; wphoto.hidden = true; optList.insertAdjacentElement('beforebegin', wphoto);
    optList.insertAdjacentHTML('beforebegin', '<div class="rb-presets-lbl">Our wraps · pick one to start</div>');
    [].forEach.call(wrapSec.querySelectorAll('p'), function (x) { if (/Design Your Own/.test(x.textContent)) x.style.display = 'none'; });   // the old pop-up designer's note
    dzBox = el('div', 'rb-dz', '<div class="rb-dz-head"><span class="rb-dz-now"></span></div>' +
      '<div class="rb-dz-note">Pick a preset or tap a color to change it and set the thread counts. Every change shows on the 3D rod. 3 different colors included (the same color in more thread lines is free) · +$10 each extra color · metallics included · Ultra-UV metallics and Metallic Twists +$10 each.</div><div class="rb-dz-load">Loading the designer…</div>');
    dz = el('iframe'); dz.id = 'sfsw-designer'; dz.title = 'Wrap Designer'; dz.setAttribute('scrolling', 'no');
    dzBox.appendChild(dz);
    var setMore = function () {   // the designer always shows its full settings; the Trim Band wrap shows only its trim settings
      try { dz.contentDocument.documentElement.classList.remove('sfsws'); dz.contentDocument.documentElement.classList.toggle('sfswtb', S.wrapId === 'trim-band'); } catch (e) {} };
    var fitDz = function () { try { var d = dz.contentDocument, w = d.querySelector('.wrap'); if (!w) return; var b = w.getBoundingClientRect().bottom;
      [].forEach.call(d.querySelectorAll('.cpop'), function (pp) { if (pp.offsetParent) b = Math.max(b, pp.getBoundingClientRect().bottom + 12); });   // room for an open color picker
      dz.style.height = Math.ceil(b + d.defaultView.scrollY) + 4 + 'px'; } catch (e) {} };
    dz.addEventListener('load', function () { setMore();
      try { var dd = dz.contentDocument, ob = dd.getElementById('openBox'), iw = dd.getElementById('innerWrap'); if (ob && iw) iw.parentNode.insertBefore(ob, iw);   // Color filler right under the thread colors
        underBox(dd, iw); presetBox(dd); axisHook(dd); tgSkin(dd); fillNote(dd);
        if (dd.getElementById('pat')) { var rbx = dd.getElementById('repBox'); if (rbx) rbx.style.setProperty('display', 'none', 'important');   // cross wraps: repetitions fill the wrap on their own; no blank color here
          var bcx = dd.getElementById('blankC'), bf = bcx && bcx.closest('.f'); if (bf) bf.style.display = 'none';
          try { var tgT = null; new dz.contentWindow.MutationObserver(function () { clearTimeout(tgT); tgT = setTimeout(function () { tgSkin(dd); }, 30); }).observe(dd.body, { childList: true, subtree: true }); } catch (e) {} } trimPresetBox(dd, dz.contentWindow, function () { clearTimeout(readT); readT = setTimeout(readDesign, 150); });
        try { new dz.contentWindow.MutationObserver(function () { tgSkin(dd); }).observe(dd.getElementById('innerWrap').parentNode, { childList: true, subtree: true }); } catch (e) {}
        try { var rb = dd.getElementById('resetThreads'); if (rb && !rb.__sfsw) { rb.__sfsw = true;   // reset goes back to the picked preset, or to the wrap the customizer started with
          rb.addEventListener('click', function (e) { e.preventDefault(); e.stopImmediatePropagation(); var pr = lastPreset;
            if (pr === 'scratch') presetScratch(); else presetApply(pr || presetsFor()[0]);
            rb.textContent = 'Reset'; setTimeout(function () { rb.textContent = 'Reset threads to original'; }, 1200); }, true); } } catch (e) {}
        try { var ab = dd.getElementById('armsBtn'); if (ab && !ab.querySelector('.sfswFee')) ab.insertAdjacentHTML('beforeend', ' <small class="sfswFee" style="color:#d4a73c;font-weight:600">+$20</small>'); } catch (e) {}
        [].forEach.call(dd.querySelectorAll('span,label,div,small'), function (x) { if (/^\s*Thread size\s*$/.test(x.textContent) && !x.querySelector('input,button,select')) x.style.display = 'none'; });   // the leftover "Thread size" label
        dd.addEventListener('change', function (e) { if (!e.target || e.target.id !== 'innerOn' || !e.target.checked) return;   // a pattern between starts with a thread line to customize
          setTimeout(function () { try { var w = dz.contentWindow, c = w.wlCapture(); if (c.inner && c.inner.on) { var ms = (c.stripes || []).slice().reverse(); c.inner.stripes = ms.map(function (x, i) { var t = Math.max(i ? 1 : 3, Math.round(x.t * 0.35)); if (i === 0 && t % 2 === 0) t += 1; return { c: x.c, t: t }; }); if (!c.inner.stripes.length) c.inner.stripes = [{ c: '#1e1617', t: 3 }]; c.inner.auto = false; c.inner.touched = true; w.wlApply(c); }   /* starts with the wrap's own colors in the opposite order, about a third the threads */ } catch (x) {} }, 30); }, true);
      } catch (e) {}
      try { new dz.contentWindow.ResizeObserver(fitDz).observe(dz.contentDocument.querySelector('.wrap')); new dz.contentWindow.MutationObserver(function () { setTimeout(fitDz, 0); }).observe(dz.contentDocument.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'hidden', 'class'] }); } catch (e) {} fitDz(); }); setMore();
    // three ways to get a wrap: one of our examples, build your own in the designer, or pick colors and let us lay it out (Random)
    modeEl = el('div', 'rb-modes');
    modeEl.innerHTML = (CFG.wrap ? '<div class="rb-len"><span class="rb-len-l">Wrap length <small>' + BASE_LEN() + ' in included · +$15 each added inch</small></span><button type="button" data-d="-1" aria-label="Shorter">−</button><b></b><button type="button" data-d="1" aria-label="Longer">+</button><span class="rb-len-fee"></span></div>' : '') +

      '<div class="rb-dz-slot"></div>' +
      '<div class="rb-rnd-note">Choose a main color and supporting colors, and we will do a unique design of our choice. 1 Main and 2 supporting colors included (3 colors) · +$10 per additional color (Black or White +$5)</div>' +
      '<div class="rb-rnd-slot"><div class="rb-rpal"></div></div>';
    ($('wrap-abalone-colors') || optList).insertAdjacentElement('afterend', modeEl);
    modeEl.querySelector('.rb-dz-slot').appendChild(dzBox);
    rndPal = modeEl.querySelector('.rb-rpal'); rndBar = el('div', 'rb-rbar'); rndPal.parentNode.insertBefore(rndBar, rndPal);   // the color slots sit right above the colors, under the note
    [].forEach.call(modeEl.querySelectorAll('.rb-mode'), function (b) { b.onclick = function () { setMode(b.dataset.m === S.wrapMode ? 'example' : b.dataset.m); }; });
    var lenEl = lenBox = modeEl.querySelector('.rb-len'), lbl0 = wrapSec.querySelector('.rb-presets-lbl'); if (lenEl) { lenEl.style.margin = '0 0 12px'; dzBox.insertBefore(lenEl, dzBox.firstChild); }   // wrap length lives in the wrap designer (Customize)
    [].forEach.call(document.querySelectorAll('.rb-len button'), function (b) { b.onclick = function () { setWrapLen(wrapLen() + +b.dataset.d); }; });
    setTimeout(function () { renderModes(); renderLen(); }, 0);
    addEventListener('message', function (e) { if (dz && e.source === dz.contentWindow && e.data && e.data.wlH) fitDz(); });
  }
  var dw = function () { try { return dz && dz.contentWindow; } catch (e) { return null; } };
  function waitFor(test, ms) { return new Promise(function (res) { var t0 = Date.now(); (function tick() { var w = dw(); try { if (w && test(w)) return res(w); } catch (e) {} if (Date.now() - t0 > (ms || 30000)) return res(null); setTimeout(tick, 120); })(); }); }
  function loadKind(kind) {
    if (dzKind === kind && dzReady) return dzReady.then(function (w) { if (w) return w; if (dzReady && dzReady.__null) { dzReady = null; return loadKind(kind); } return w; });   // a designer that never got ready isn't kept: try again
    dzKind = kind; dz.src = BASE + (kind === 'cross' ? 'cross.html' : 'taper.html');
    var mine = dzReady = waitFor(function (w) { return w.location.href.indexOf(kind === 'cross' ? 'cross.html' : 'taper.html') > 0 && w.wlCapture && w.wlApply && w.WL_unrolled && w.__wlRod && w.document.readyState === 'complete'; }, 120000).then(function (w) {
      if (!w) { mine.__null = true; return w; } if (mine !== dzReady) return w; var ld = dzBox.querySelector('.rb-dz-load'); if (ld) ld.remove();
      [].forEach.call(w.document.querySelectorAll('label,span,div'), function (x) { if (x.id !== 'thrSize' && !x.children.length && x.textContent.trim() === 'Thread size') x.style.display = 'none'; });   // a label left behind by the thread size row
      var ts = w.document.getElementById('thrSize'); if (ts) { ts.style.display = 'none';   // no thread size choice: we pick it
        for (var up = ts.parentElement, k = 0; up && k < 3; up = up.parentElement, k++) if (up.textContent.replace(ts.textContent, '').trim() === 'Thread size') { up.style.display = 'none'; break; } }
      /* the cross wraps' Pattern Size slider stays (Brett wants it) */
      ['input', 'change', 'click', 'keyup'].forEach(function (t) { w.document.addEventListener(t, function (e) {
        if (t !== 'change' && e.target && e.target.tagName === 'SELECT') return; clearTimeout(readT); readT = setTimeout(readDesign, 350); }, true); });
      return w; });
    return dzReady;
  }
  // every color in a design is one of the SFSW threads (Pro-Wrap solids, Pro-Wrap and Fuji metallics)
  var START = { stripes: [{ c: '#1e1617', t: 6 }, { c: '#e7e5e3', t: 3 }, { c: '#dabd66', t: 2 }], trim: '#1e1617' };   // 862 Black, 807 White, 9130 Metallic Gold
  function snap(w, cap) {
    var B = w.WL_THREADS && w.WL_THREADS.BRANDS && w.WL_THREADS.BRANDS.sfsw; if (!B) return cap;
    var pal = []; B.groups.forEach(function (g) { g[1].forEach(function (x) { pal.push(x[1].toLowerCase()); }); });
    var ok = {}; pal.forEach(function (h) { ok[h] = 1; });
    var near = function (h) { h = String(h || '').toLowerCase(); if (ok[h] || !/^#[0-9a-f]{6}$/.test(h)) return h; var v = parseInt(h.slice(1), 16), best = pal[0], bd = 1e12;
      pal.forEach(function (p) { var q = parseInt(p.slice(1), 16), d = Math.pow((v >> 16) - (q >> 16), 2) * .3 + Math.pow((v >> 8 & 255) - (q >> 8 & 255), 2) * .59 + Math.pow((v & 255) - (q & 255), 2) * .11; if (d < bd) { bd = d; best = p; } }); return best; };
    var walk = function (x) { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) return x.forEach(walk);
      ['c', 'c2', 'line', 'metal'].forEach(function (k) { if (typeof x[k] === 'string') x[k] = near(x[k]); });
      ['stripes', 'bands', 'ends', 'trims', 'center', 'inner', 'dragon'].forEach(function (k) { if (x[k]) walk(x[k]); }); };
    walk(cap); if (cap.fillC) cap.fillC = near(cap.fillC); return cap;
  }
  // "Create your own" cross wraps stay in the builders' tool, not the customer's designer
  function noCustom(w) { var sel = w.document.getElementById('pat'); if (!sel) return;
    var drop = function () { [].slice.call(sel.options).forEach(function (o) { if (/create your own/i.test(o.value)) o.remove(); }); };
    drop(); if (!sel.__rb) { sel.__rb = 1; new MutationObserver(drop).observe(sel, { childList: true }); } }
  var press = function (w, sel) { var b = w.document.querySelector(sel); if (b && !b.hidden && b.getAttribute('aria-pressed') !== 'true') b.click(); };
  var clean = function (o) { o = JSON.parse(JSON.stringify(o)); delete o.saved; delete o.name; return o; };
  function colorsOf(cap, kind) {
    var out = [], seen = {}, add = function (c, t) { c = String(c || '').toLowerCase(); if (!/^#[0-9a-f]{6}$/.test(c)) return; if (seen[c]) { if (t) seen[c].threads = (seen[c].threads || 0) + t; return; } seen[c] = { hex: c, threads: t || null }; out.push(seen[c]); };
    var dragon = kind === 'taper' && cap.pattern === 'dragon', over = dragon && cap.dragon && cap.dragon.over && cap.dragon.over.on;
    if (dragon) { add(cap.dragon && cap.dragon.metal); add(cap.dragon && cap.dragon.line); }
    var tb = kind === 'taper' && cap.pattern === 'trim';   // the Trim Band wrap: only its trim band's colors (the wrap under it never shows)
    if (!tb && (!dragon || over)) (cap.stripes || []).forEach(function (x) { add(x.c, +x.t || 0); });
    if (cap.center && cap.center.on) add(cap.center.c);
    if (cap.inner && cap.inner.on) (cap.inner.stripes || []).forEach(function (x) { add(x.c); });
    if (cap.inner && cap.inner.on && cap.inner.fillOn && cap.inner.pattern !== 'chevron') (cap.inner.fill || []).forEach(function (x) { add(x.c); });   // filler colors count too
    if (cap.arms === 'cover') add(cap.fillC);
    var T = cap.trims; if (T && T.on !== false) { if (!T.noFill) add(T.c); (T.bands || []).concat(T.ends || []).forEach(function (x) { if (!x.fade) { add(x.c); if (x.saw) add(x.c2); } }); }   // the trim bands' stripes are colors on the wrap too   // main trim color only when it's on; a saw blade's second color counts
    return out;
  }
  function wrapIdFor(cap, kind) {
    if (OVER_IDS[S.wrapId]) return S.wrapId;   // the wrap over dragon scales / abalone stays itself whatever its top pattern
    var ax = +cap.axes || 2;
    if (kind === 'cross') return idByName(ax >= 4 ? '4 Axis Cross Wrap' : '2 Axis Cross Wrap');   // a snowflake is a 2 axis cross wrap
    if (cap.pattern === 'trim') return idByName('Trim Band');
    if (cap.pattern === 'dragon') return idByName(cap.dragon && cap.dragon.over && cap.dragon.over.on ? 'Wrap Over Dragon Scales' : 'Dragon Scale');
    if (ax >= 16) return idByName(cap.pattern === 'chevron' ? 'Chevron — 16 Axis' : '16 Axis Wrap');
    if (ax >= 8) return idByName(cap.pattern === 'chevron' ? 'Chevron — 8 Axis' : '8 Axis Wrap');
    return idByName((cap.pattern === 'chevron' ? 'Chevron' : 'Diamond') + ' — ' + (ax >= 4 ? 4 : 2) + ' Axis');
  }
  function nearestIdx(hex) {   // a WRAP_COLORS entry, only so the page counts the colors (never the +$10 UV metallics)
    var W = val('WRAP_COLORS') || [], h = parseInt(hex.slice(1), 16), r = h >> 16, g = h >> 8 & 255, b = h & 255, best = 0, bd = 1e12;
    W.forEach(function (c, i) { if (c.group === 'uv-metallic' || !/^#[0-9a-f]{6}$/i.test(c.hex)) return; var v = parseInt(c.hex.slice(1), 16), d = Math.pow(r - (v >> 16), 2) * .3 + Math.pow(g - (v >> 8 & 255), 2) * .59 + Math.pow(b - (v & 255), 2) * .11; if (d < bd) { bd = d; best = i; } });
    return best;
  }
  // Underwrap (+$20): a thread color under the wrap only. The designer's "Blank color" becomes it; the rod's blank keeps its own color.
  var UNDER_FEE = 25, under0 = null;
  function underBox(dd, iw) {
    var bc = dd.getElementById('blankC'); if (!bc || !iw || dd.getElementById('sfswUnder')) return;
    if (under0 == null) under0 = bc.value || '#101010';
    var lab = bc.closest('label'), box = dd.createElement('div'); box.id = 'sfswUnder';
    box.innerHTML = '<label class="chk"><input type="checkbox" id="underOn"> Underwrap <small style="color:var(--muted)">+$' + UNDER_FEE + ' · a thread color laid under the wrap (the blank keeps its color)</small></label><div class="sfswUrow"></div>';
    iw.parentNode.insertBefore(box, iw);
    if (lab) { [].slice.call(lab.childNodes).forEach(function (n) { if (n.nodeType === 3 && /Blank color/.test(n.textContent)) n.textContent = 'Underwrap color '; }); box.querySelector('.sfswUrow').appendChild(lab); }
    var cb = box.querySelector('#underOn');
    var put = function (hex) { bc.value = hex; bc.dispatchEvent(new Event('input', { bubbles: true })); bc.dispatchEvent(new Event('change', { bubbles: true })); };
    cb.addEventListener('change', function () { S.under.on = cb.checked; underSync(); put(cb.checked ? (S.under.c || threadHex(dw())('9460 Metallic Deep Blue') || '#2b38af') : under0); clearTimeout(readT); readT = setTimeout(readDesign, 120); });
    bc.addEventListener('input', function () { if (S.under.on && bc.value !== under0) S.under.c = bc.value; });
    underSync();
  }
  // Presets in the customizer: 5 ready-made color sets for the wrap's own pattern. A wrap can have its own 5
  // (CUSTOM_PRESETS['Diamond — 2 Axis'] = [...]); the rest use the 5 below. Each: name, trim color, thread lines (center first).
  var CUSTOM_PRESETS = {};
  var BASE_PRESETS = [   // five different looks: a classic, Brett's black/storm cloud/gold, a striped green, a redfish/copper, a black-out silver
    { name: 'Gulfstream & Gold', trim: '479 Gulfstream', stripes: [['9130 Metallic Gold', 1], ['479 Gulfstream', 4], ['807 White', 2], ['9130 Metallic Gold', 2], ['479 Gulfstream', 3]] },
    { name: 'Black, Storm Cloud & Gold', trim: '862 Black', exact: true, stripes: [['862 Black', 8], ['850 Storm Cloud', 1], ['862 Black', 2], ['850 Storm Cloud', 2], ['862 Black', 1], ['850 Storm Cloud', 3],
      ['9100 Metallic Yellow Gold', 3], ['850 Storm Cloud', 2], ['9100 Metallic Yellow Gold', 2], ['850 Storm Cloud', 1], ['9100 Metallic Yellow Gold', 3]] },
    { name: 'Green Stripes', open: 0.4, trim: '9520 Metallic Green', stripes: [['807 White', 3], ['9520 Metallic Green', 2], ['862 Black', 1], ['9520 Metallic Green', 2], ['862 Black', 1], ['513 Guacamole', 4], ['807 White', 1], ['513 Guacamole', 2]] },
    { name: 'Redfish & Copper', open: 0.4, trim: '319 Redfish', stripes: [['740 Copper', 1], ['862 Black', 2], ['319 Redfish', 5], ['740 Copper', 1], ['862 Black', 1], ['740 Copper', 1], ['319 Redfish', 2]] },
    { name: 'Black-Out Silver', open: 0.4, trim: '862 Black', stripes: [['862 Black', 3], ['9860 Metallic Silver', 1], ['862 Black', 1], ['9860 Metallic Silver', 1], ['841 Iron Ore', 4], ['9860 Metallic Silver', 2]] }];
  // Preset 1-5 (not the photo examples, so no one gets a wrap that's already on someone else's rod); the customizer opens on Preset 1
  // every Chevron Wrap (2 / 4 / 8 / 16 axis): Preset 1-3 are the Chevron 4 Axis examples (counts scaled to the axis count; example 3 has its chevron pattern between)
  // Chevron 2 Axis: Preset 1-2 are its own Examples 1-2; every chevron's Preset 4-5 are the redfish/copper and black-out looks with more thread (about as much as the examples)
  (function () { var ex = (PRESET['Chevron — 4 Axis'] || {}).recs || [], ex2 = (PRESET['Chevron — 2 Axis'] || {}).recs || [];
    var of = function (r, ax) { return r && r.stripes ? { trim: r.trim, stripes: r.stripes, inner: r.inner, chevTo: r.chevTo, exact: true, ax: ax } : null; };
    var more = [3, 4].map(function (i) { var b = BASE_PRESETS[i]; return { trim: b.trim, exact: true, stripes: b.stripes.map(function (x) { return [x[0], Math.max(1, Math.round(x[1] * 2.3))]; }) }; });
    var L4 = [0, 1, 2].map(function (i) { return of(ex[i], 4) || BASE_PRESETS[i]; }).concat(more);
    var L2 = [of(ex2[0], 2) || L4[0], of(ex2[1], 2) || L4[1], L4[2]].concat(more);
    // like the diamonds: every chevron axis gets every chevron axis's examples (its own first, the others at their own counts), then the other looks;
    // on the 16 axis a look with more thread than 1.25x its own biggest example (or 1.25x the 4 axis looks when it has none) is left out
    var AX = [['Chevron — 2 Axis', 2], ['Chevron — 4 Axis', 4], ['Chevron — 8 Axis', 8], ['Chevron — 16 Axis', 16]], EX = {}, seen = {};
    var tot = function (p) { return (p.stripes || []).reduce(function (x, y) { return x + (+y[1] || 1); }, 0); }, sig = function (p) { return p.trim + '|' + JSON.stringify(p.stripes); };
    AX.forEach(function (n) { EX[n[0]] = ((PRESET[n[0]] || {}).recs || []).filter(function (r) { return r && r.stripes; }).map(function (r) { return of(r, n[1]); }); });
    var rest = [L4[2]].concat(more).concat([BASE_PRESETS[0], BASE_PRESETS[1], BASE_PRESETS[2]]);
    AX.forEach(function (n) { var L = EX[n[0]].slice(), have = {};
      AX.forEach(function (o) { if (o[0] !== n[0]) EX[o[0]].forEach(function (p) { L.push({ trim: p.trim, stripes: p.stripes, inner: p.inner, chevTo: p.chevTo, exact: true }); }); });
      L = L.concat(rest).filter(function (p) { var k = sig(p); if (have[k]) return false; have[k] = 1; return true; });   // no repeats
      var DROPC = ['9600 Metallic Purple|862 Black:3,9600 Metallic Purple:1,862 Black:2', '519 Rainforest|862 Black:3,519 Rainforest:2,862 Black:2', '319 Redfish|740 Copper:2,862 Black:5,319 Redfish:12'];   // Brett took these off every chevron
      if (n[1] >= 8) DROPC = DROPC.concat(['484 Deep Sea|807 White:2,9860 Metallic Silver:4,807 White:3', '484 Deep Sea|807 White:5,862 Black:2,807 White:4', '862 Black|807 White:3,850 Storm Cloud:1,807 White:2']);   // and these off the 8 and 16 axis
      L = L.filter(function (p) { return DROPC.indexOf(p.trim + '|' + (p.stripes || []).slice(0, 3).map(function (x) { return x[0] + ':' + x[1]; }).join(',')) < 0; });
      if (n[1] === 16) { var own = EX[n[0]].length ? EX[n[0]] : EX['Chevron — 4 Axis'], cap = Math.max.apply(null, own.map(tot).concat([24])) * 1.25; L = L.filter(function (p) { return tot(p) <= cap; }); }
      CUSTOM_PRESETS[n[0]] = L; }); })();
  // every Diamond wrap (2 / 4 / 8 / 16 axis): its own examples come first as Presets 1-3 (1-4 where there are four), then the white / gunmetal / deep blue look, then the black-out silver
  (function () { var b3 = BASE_PRESETS[3], map = { '319 Redfish': '9460 Metallic Deep Blue', '740 Copper': '807 White', '862 Black': '9870 Metallic Gunmetal' };
    var p4 = { trim: map[b3.trim] || b3.trim, open: b3.open, stripes: b3.stripes.map(function (x) { return [map[x[0]] || x[0], x[1]]; }) };
    // every diamond axis gets every diamond axis's examples (its own first, then the others at their own thread counts), then the base looks;
    // on the 16 axis a look with more thread than its own examples hold (over 1.25x their biggest) is left out
    var AX = [['Diamond — 2 Axis', 2], ['Diamond — 4 Axis', 4], ['8 Axis Wrap', 8], ['16 Axis Wrap', 16]], EX = {};
    var tot = function (p) { return (p.stripes || []).reduce(function (x, y) { return x + (+y[1] || 1); }, 0); };
    AX.forEach(function (n) { EX[n[0]] = ((PRESET[n[0]] || {}).recs || []).filter(function (r) { return r && r.stripes; }).map(function (r) { return { trim: r.trim, stripes: r.stripes, inner: r.inner, exact: true, ax: n[1], ex: true }; }); });
    AX.forEach(function (n) { var L = EX[n[0]].slice();
      AX.forEach(function (o) { if (o[0] !== n[0]) EX[o[0]].forEach(function (p) { L.push({ trim: p.trim, stripes: p.stripes, inner: p.inner, exact: true }); }); });   // another axis's look, same thread counts
      L = L.concat([BASE_PRESETS[0], BASE_PRESETS[1], BASE_PRESETS[2], p4, BASE_PRESETS[4]]);
      if (n[1] <= 4) L.push({ trim: '862 Black', stripes: OVER_PRESETS[0], exact: true, angle: 60 });   // the dragon wrap over's Example 1, as a regular diamond look
      var D24 = ['9470 Metallic Bluefin|807 White:1,9470 Metallic Bluefin:1,9870 Metallic Gunmetal:2', '862 Black|9100 Metallic Yellow Gold:1,862 Black:1,9860 Metallic Silver:1', '479 Gulfstream|9860 Metallic Silver:1,862 Black:2,9860 Metallic Silver:2', '479 Gulfstream|9860 Metallic Silver:1,862 Black:1,479 Gulfstream:2'];   // Brett took these off the 2 and 4 axis
      var DROP = { 2: D24, 4: D24, 8: ['862 Black|862 Black:3,9860 Metallic Silver:1,862 Black:1', '862 Black|9100 Metallic Yellow Gold:1,862 Black:4,9100 Metallic Yellow Gold:3', '513 Guacamole|9520 Metallic Green:1,862 Black:4,9520 Metallic Green:3',
        '479 Gulfstream|9860 Metallic Silver:1,862 Black:3,9860 Metallic Silver:4', '479 Gulfstream|9860 Metallic Silver:1,862 Black:3,9860 Metallic Silver:3', '479 Gulfstream|9860 Metallic Silver:1,862 Black:4,9860 Metallic Silver:4'] }[n[1]];   // Brett took these off the 8 axis
      if (DROP) L = L.filter(function (p) { return DROP.indexOf(p.trim + '|' + (p.stripes || []).slice(0, 3).map(function (x) { return x[0] + ':' + x[1]; }).join(',')) < 0; });
      if (n[1] === 16) { var DROP16 = ['9470 Metallic Bluefin|9870 Metallic Gunmetal:1,807 White:2,9870 Metallic Gunmetal:4', '862 Black|862 Black:8,850 Storm Cloud:1,862 Black:2', '862 Black|862 Black:3,9860 Metallic Silver:1,862 Black:1',
        '479 Gulfstream|9860 Metallic Silver:1,862 Black:3,9860 Metallic Silver:4', '479 Gulfstream|9860 Metallic Silver:1,862 Black:3,9860 Metallic Silver:3', '479 Gulfstream|9860 Metallic Silver:1,862 Black:2,9860 Metallic Silver:2'];   // Brett took these off the 16 axis
      L = L.filter(function (p) { return DROP16.indexOf(p.trim + '|' + (p.stripes || []).slice(0, 3).map(function (x) { return x[0] + ':' + x[1]; }).join(',')) < 0; });
      L = L.map(function (p) { return p.inner ? Object.assign({}, p, { inner: null }) : p; }); var cap = Math.max.apply(null, EX[n[0]].map(tot).concat([24])) * 1.25; L = L.filter(function (p) { return tot(p) <= cap; }); }
      CUSTOM_PRESETS[n[0]] = L; }); })();   // its examples first, then all the other looks (more than 5 is fine)
  window.SFSW_presetsFor = function () { return presetsFor(); };
  function presetsFor() {
    var w = wrapNamed(S.wrapId), L = (w && CUSTOM_PRESETS[w.name]) || BASE_PRESETS;
    var P = (/Diamond|Axis Wrap|Chevron/.test((w && w.name) || '') ? L : L.slice(0, 5)).map(function (x, i) { return { phI: i, pin: x.pin, trim: x.trim, stripes: x.stripes, exact: x.exact, open: x.open, inner: /16$/.test(S.wrapId) ? null : x.inner, ax: x.ax, chevTo: x.chevTo, ex: x.ex, angle: x.angle }; });
    try { var F = P.map(function (p) { return dsPresetFee(p); }); P.sort(function (a, b) { return (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || F[a.phI] - F[b.phI] || a.phI - b.phI; });   /* the wrap-over example stays Preset 1 */ } catch (e) {}   // cheapest first; phI keeps each one's example photo
    P.forEach(function (p, i) { p.name = 'Preset ' + (i + 1); }); return P;
  }
  function presetBox(dd) {
    var tb = dd.getElementById('threadsBox'); if (!tb || dd.getElementById('sfswPresets')) return;
    var box = dd.createElement('div'); box.id = 'sfswPresets'; box.className = 'f'; box.style.cssText = 'margin:0 0 10px';
    box.innerHTML = '<label style="display:flex;align-items:center;gap:10px"><span>Presets</span><select id="sfswPreset" style="min-width:240px;background:#0f141b;color:inherit;border:1px solid rgba(255,255,255,.18);border-radius:8px;padding:7px 10px;font:inherit"></select></label>';
    tb.parentNode.insertBefore(box, tb);
    var sel = box.querySelector('select');
    sel.addEventListener('change', function () {
      if (sel.value === 'scratch') return presetScratch();
      var pr = presetsFor()[+sel.value]; if (pr) presetApply(pr); });
    presetFill();
  }
  // a preset keeps its colors and their ratio; on diamonds the counts are scaled so the diamonds take up as much room as the open space between them
  var lastPreset = null, fitTok = 0;
  // a second, hidden designer just for measuring: the search for the right thread counts runs there, so the customer's
  // designer and the 3D rod only change once, to the final answer (no flicker while it searches)
  var mf = null, mfReady = null;
  function measFrame() {
    if (mfReady) return mfReady;
    mf = el('iframe'); mf.id = 'sfsw-meas'; mf.setAttribute('aria-hidden', 'true'); mf.tabIndex = -1;
    mf.style.cssText = 'position:fixed;left:-10000px;top:0;width:1000px;height:700px;border:0;visibility:hidden;pointer-events:none';
    mfReady = new Promise(function (res) { mf.addEventListener('load', function () { var n = 0, t = setInterval(function () { var fw = mf.contentWindow;
      if ((fw && fw.wlApply && fw.WL_unrolled) || ++n > 100) { clearInterval(t); res(fw && fw.wlApply ? fw : null); } }, 100); }); });
    mf.src = BASE + 'taper.html'; document.body.appendChild(mf); return mfReady;
  }
  // find the total thread count that leaves half the wrap open; mk(T) builds the design for a total of T
  var fitMemo = {};   // the same design on the same wrap again: no need to measure again
  async function fitHalf(mk, lo, hi, tok, target) {
    target = target || 0.5; var key = JSON.stringify(mk(1, true)) + '|' + lo + '|' + hi + '|' + target; if (fitMemo[key]) return fitMemo[key];
    var fw = await measFrame(), sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    if (!fw) return Math.round((lo + hi) / 2);
    while (hi - lo > 2) { if (tok !== fitTok) return null; var mid = Math.round((lo + hi) / 2), c = mk(mid, true); fw.wlApply(c); await sleep(0);
      if (openShare(fw, c) > target) lo = mid; else hi = mid; }
    if (tok !== fitTok) return null; return (fitMemo[key] = Math.round((lo + hi) / 2));
  }
  async function presetApply(pr, fresh) {
    lastPreset = pr; var tok = ++fitTok;
    var w = dw(); if (!w || !w.wlCapture || dzKind === 'cross') return; var hx = threadHex(w), pw = presetOf(S.wrapId);   // (not while the cross wrap designer is still up)
    var keep = clean(w.wlCapture()); if (!keep.pattern) return;   // the designer is still loading
    presetClear(keep);
    if (pr.angle) { keep.angle = String(pr.angle); S.angP = true; } else if (S.angP) { keep.angle = '45'; S.angP = false; }   // a preset made at its own angle (Example 1 at 60°); the next preset goes back to square 45°
    if (fresh && pw) { keep.pattern = pw.p; keep.axes = pw.a; keep.nOverride = null; keep.chevTo = null; keep.center = { on: false, c: hx(pr.stripes[0][0]), t: 1 };
      keep.inner = { on: false, pattern: 'diamond', place: 'center', auto: true, stripes: [] }; keep.unit = 'in'; keep.len = fullLen(keep); }
    var B = presetBuilder(pr, keep, hx), mk = B.mk, sum = B.sum;
    var axK = pr.ax ? pr.ax / (+keep.axes || pr.ax) : 1;   // a preset made for another axis count: scale its counts
    var T = keep.pattern === 'diamond' && !pr.exact ? await fitHalf(mk, 4, 120, tok, pr.open) : sum * axK;
    if (T == null || tok !== fitTok) return;   // another preset was picked meanwhile
    w.wlApply(mk(T)); clearTimeout(readT); readT = setTimeout(readDesign, 20);
  }
  function presetBuilder(pr, keep, hx) {   // the preset as a design on this wrap, at T threads in all
    var base = pr.stripes.map(function (x) { return { c: hx(x[0]), t: x[1] }; }), sum = base.reduce(function (a, x) { return a + x.t; }, 0);
    var mk = function (T, measuring) { var c = JSON.parse(JSON.stringify(keep)), f = T / sum; c.stripes = base.map(function (x, i) { return { c: x.c, t: Math.max(i ? 1 : 2, Math.round(x.t * f)) }; });   /* the center starts with at least 2 threads */
      if (c.trims) { c.trims.c = trimBlack(); c.trims.bands = []; c.trims.noFill = false; c.trims.ends = []; } if (c.pattern === 'chevron') c.chevTo = pr.chevTo || null;   /* the preset's chevron direction */ if (measuring) { c.arms = 'show'; if (c.inner) c.inner.on = false; }
      else if (pr.inner) { c.inner = recInner(pr, hx); c.inner.stripes = c.inner.stripes.map(function (x) { return { c: x.c, t: Math.max(1, Math.round(x.t * f)) }; }); }   // the preset's own pattern between
      return c; };
    return { mk: mk, sum: sum }; }
  // a preset whose threads close up the open space on this axis / angle / length costs the Color filler too (shown in its tile price)
  var closedMemo = {}, closedBusy = false;
  function presetKey(pr) { try { var c = dw().wlCapture(); return [S.wrapId, c.angle, c.len, c.unit, c.axes, c.nOverride, c.dia, JSON.stringify(pr.stripes), JSON.stringify(pr.inner || null), pr.exact ? 1 : 0, pr.ax || 0].join('|'); } catch (e) { return null; } }
  function presetClosedFee(pr) { var k = presetKey(pr); return k && closedMemo[k] ? CLOSED_FEE : 0; }
  async function measureClosed() {
    if (closedBusy || !dsBox) return; var w = dw(); if (!w || !w.wlCapture) return; var L = presetsFor(), todo = L.filter(function (p) { var k = presetKey(p); return k && !(k in closedMemo); }); if (!todo.length) return;
    closedBusy = true; var sel = (L[S.dsPhotoI == null ? 0 : S.dsPhotoI] || {}).phI, hit = false;
    try { var fw = await measFrame(), hx = threadHex(w); if (!fw) return;
      for (var i = 0; i < todo.length; i++) { if (!w.wlCapture || dw() !== w) break; var pr = todo[i], k = presetKey(pr), keep = clean(w.wlCapture());   // (stop if the designer reloaded)
        if ((keep.pattern !== 'diamond' && keep.pattern !== 'chevron') || !pr.exact || (pr.inner && !/16$/.test(S.wrapId))) { closedMemo[k] = false; continue; }   // fitted presets keep open space by design
        presetClear(keep); var B = presetBuilder(pr, keep, hx), c = B.mk(B.sum * (pr.ax ? pr.ax / (+keep.axes || pr.ax) : 1)); c.arms = 'show';
        fw.wlApply(c); await new Promise(function (r) { setTimeout(r, 0); }); var o = fw.__sfswOpen; closedMemo[k] = o != null && o < 0.03; if (closedMemo[k]) hit = true; }
    } catch (e) {} finally { closedBusy = false; }
    if (hit) { var L2 = presetsFor(); if (sel != null && S.dsPhotoI != null && S.dsPhotoI >= 0) L2.forEach(function (p, j) { if (p.phI === sel) S.dsPhotoI = j; }); dsRender(); } }
  // Trim band presets (Trim Band wrap's customizer and the Trim Bands tab): Build your own, then Preset 1-5; Preset 1 is the Trim Band example
  var TRIM_PRESETS = [null];   // Preset 1-3 = the Trim Band examples 1-3 (Preset 1 is filled in where it's used), then Presets 4-5
  (function () { var R = (PRESET['Trim Band'] || {}).recs || []; [1, 2].forEach(function (i) { if (R[i] && R[i].tb) TRIM_PRESETS.push(R[i].tb); }); })();
  TRIM_PRESETS.push(
    { c: '862 Black', bands: [['9520 Metallic Green', 4], ['807 White', 2], ['513 Guacamole', 3], ['', 3, 'fade']], ends: [['9520 Metallic Green', 5]] },
    { c: '484 Deep Sea', bands: [['807 White', 2], ['484 Deep Sea', 3], ['807 White', 1, 'mid', '484 Deep Sea'], ['9860 Metallic Silver', 2]], ends: [['807 White', 5]] },
    { c: '862 Black', bands: [['807 White', 2], ['325 Fire Red', 3], ['807 White', 1, 'mid', '862 Black'], ['807 White', 2]], ends: [['325 Fire Red', 5]] });
  function trimPresetBox(dd, fw, after) {
    var tw = dd.getElementById('trimWrap'); if (!tw || dd.getElementById('sfswTrimPreset')) return;
    var box = dd.createElement('div'); box.className = 'sfswTP'; box.style.cssText = 'margin:4px 0 12px';
    box.innerHTML = '<label style="display:flex;align-items:center;gap:10px"><span style="font-size:15px">Presets</span><select id="sfswTrimPreset" style="min-width:240px;background:#0f141b;color:inherit;border:1px solid rgba(255,255,255,.18);border-radius:8px;padding:7px 10px;font:inherit">'
      + '<option value="scratch">Build your own</option>' + [1, 2, 3, 4, 5, 6].map(function (i) { return '<option value="' + (i - 1) + '">Preset ' + i + '</option>'; }).join('') + '</select></label>';
    tw.parentNode.insertBefore(box, tw);
    var sel = box.querySelector('select');
    trimPresetSync(dd, fw);
    sel.addEventListener('change', function () { try {
      var c = fw.wlCapture(), hx = threadHex(fw), mm = (c.trims && c.trims.mm) || 20, ex = ((PRESET['Trim Band'] || {}).recs || [])[0];
      if (sel.value === 'scratch') c.trims = { on: true, mm: mm, c: (c.trims && c.trims.c) || hx('862 Black'), bands: [], ends: [] };
      else { var T = +sel.value === 0 && ex ? ex.tb : TRIM_PRESETS[+sel.value]; c.trims = tbOf({ mm: S.wrapId === 'trim-band' ? 50.8 : mm, c: T.c, bands: T.bands, ends: T.ends, noFill: T.noFill }, hx); }
      fw.wlApply(c); if (after) after(); } catch (e) {} });
  }
  function trimPresetSync(dd, fw) {   // show Preset 1 for the Trim Band example, Build your own for plain trims
    try { var sel = dd.getElementById('sfswTrimPreset'); if (!sel) return; var t0 = fw.wlCapture().trims || {};
      sel.value = S.wrapId === 'trim-band' ? (S.wrapMode === 'build' ? (sel.value === 'scratch' ? '0' : sel.value) : String(Math.min(recPick['trim-band'] || 0, 2)))   // Trim Band Example 1-3 = Preset 1-3; the customizer starts on Preset 1
        : S.wrapId === 'trim-band' || (t0.bands || []).length || (t0.ends || []).length ? (sel.value === 'scratch' ? '0' : sel.value) : 'scratch'; } catch (e) {}
  }
  function presetClear(c) {   // a new preset starts clean: Underwrap and the pattern between go off
    if (c.inner) c.inner.on = false;
    if (S.under && S.under.on) { S.under.on = false; if (under0) c.blankC = under0; setTimeout(underSync, 0); }
  }
  function presetScratch() {   // Build your own: just a center line to build on
    lastPreset = 'scratch'; fitTok++; var w = dw(); if (!w || !w.wlCapture) return;
    var c = clean(w.wlCapture()), hx = threadHex(w); presetClear(c); c.stripes = [{ c: hx('9470 Metallic Bluefin'), t: 2 }];   /* Build your own: 2 Metallic Bluefin threads in the center */
    c.center = { on: false, c: c.stripes[0].c, t: 1 }; if (c.inner) c.inner.on = false; if (c.trims) { c.trims.bands = []; c.trims.noFill = false; c.trims.ends = []; }
    w.wlApply(c); clearTimeout(readT); readT = setTimeout(readDesign, 150);
  }
  function openShare(w, c) {   // how much of the wrap (between the trims) still looks like bare blank
    var r = w.WL_unrolled(900, 240); if (!r) return 0.5;
    var B = [1, 3, 5].map(function (i) { return parseInt((c.blankC || '#101010').slice(i, i + 2), 16); }), x = r.canvas.getContext('2d'), W = r.canvas.width, H = r.canvas.height;
    var t0 = Math.round((r.trimMM || 0) / (r.lengthMM || 1) * W) + 3, d = x.getImageData(t0, 0, Math.max(1, W - 2 * t0), H).data, bl = 0, n = 0;
    for (var i = 0; i < d.length; i += 16) { n++; if (d[i + 3] < 10 || Math.abs(d[i] - B[0]) + Math.abs(d[i + 1] - B[1]) + Math.abs(d[i + 2] - B[2]) < 80) bl++; }   // thread close to the blank's color (black on black) reads as open, so it counts as open
    return bl / n;
  }


  function presetPick(v) { try { var sel = dz.contentDocument.getElementById('sfswPreset'); if (sel) sel.value = String(v); } catch (e) {} }
  function presetFill() {   // the list for the picked wrap: Build your own, then Preset 1-5
    try { var sel = dz.contentDocument.getElementById('sfswPreset'); if (!sel) return;
      sel.innerHTML = '<option value="scratch">Build your own</option>' + presetsFor().map(function (p, i) { return '<option value="' + i + '">' + p.name + '</option>'; }).join(''); } catch (e) {}
  }
  // Axis lines in the customizer: picking another axis count switches the wrap in the list to that wrap (Diamond 2 → Diamond 4, …),
  // keeps the customer's colors, and scales the thread counts by old/new axes so the wrap keeps the same look and stays even
  function axisWrap(p, a) { var hit = null; WRAPS.forEach(function (w) { var pr = PRESET[w.name]; if (!hit && pr && pr.p === p && pr.a === a && !/Decorative|Dragon/i.test(w.name)) hit = w.id; }); return hit; }
  function axisSync() {
    try { var dd = dz.contentDocument, m = dd.querySelector('.dsrow .mirrow'), seg = dd.querySelector('[data-mirror="axes"]'); if (!m || !seg) return;
      var c = dw().wlCapture(), p = c.pattern, drag = p === 'dragon' && !(c.dragon && c.dragon.over && c.dragon.over.on), ok = (p === 'diamond' || p === 'chevron' || drag) && S.wrapId !== 'trim-band';
      m.style.setProperty('display', ok ? 'flex' : 'none', 'important');
      [].forEach.call(seg.querySelectorAll('button'), function (b) { var show = ok && (drag ? DRAG_AX[+b.dataset.v] != null : axisWrap(p, +b.dataset.v)); if (show && +b.dataset.v === 32) b.style.setProperty('display', 'block', 'important'); else b.style.setProperty('display', show ? '' : 'none'); if (show) b.hidden = false; });   /* 32 is hidden for regular wraps; dragon scales use it */
      [].forEach.call(dd.querySelectorAll('#angle button'), function (b) { var off = drag && +c.axes === 32 && b.dataset.v !== '45'; b.disabled = off; b.style.opacity = off ? '.35' : ''; b.title = off ? '32 axis dragon scales come in 45° only' : ''; });
      var fee = dd.getElementById('sfswAxFee'), cw = drag ? { adder: DRAG_AX[+c.axes] || 0 } : (wrapById(S.wrapId) || {}), sb = seg.querySelector('button[aria-pressed="true"]');   // the upcharge, right under the axis count picked
      if (!fee) { fee = dd.createElement('small'); fee.id = 'sfswAxFee'; fee.style.cssText = 'position:absolute;font-size:12px;font-weight:600;color:#d4a73c;white-space:nowrap;transform:translateX(-50%);pointer-events:none'; m.style.position = 'relative'; m.appendChild(fee); }
      if (ok && sb && cw.adder) { fee.textContent = '+$' + cw.adder; fee.style.display = ''; var rb = sb.getBoundingClientRect(), rm = m.getBoundingClientRect(); fee.style.left = (rb.left - rm.left + rb.width / 2) + 'px'; fee.style.top = (rb.bottom - rm.top + 3) + 'px'; m.style.marginBottom = '14px'; }
      else { fee.style.display = 'none'; m.style.marginBottom = ''; }
    } catch (e) {}
  }
  // Dragon Scale: 8 axis included, 16 +$25, 32 +$50 (32 only at 45°)
  var DRAG_AX = { 8: 0, 16: 25, 32: 50 };
  function setDragonAx(a) {
    S.dragonAx = a; var w = dw(); if (!w || !w.wlCapture) return;
    try { var c = w.wlCapture(); if (c.pattern !== 'dragon') return; c.axes = a; if (a === 32) c.angle = '45'; w.wlApply(c); } catch (e) {}
    clearTimeout(readT); readT = setTimeout(readDesign, 30); setTimeout(exButtons, 60);
  }
  var dgBusy = false;
  async function dgPreset(i) { var id = S.wrapId; if (dgBusy || !OVER_IDS[id]) return; dgBusy = true; S.dgPre = i;   // a preset = that example (or, under a cross wrap, the cross wrap presets), in the customizer
    try { recPick[id] = i; S.wrapMode = 'example'; await toDesigner(id); } catch (e) {}
    S.wrapMode = 'build'; dgBusy = false; try { renderModes(); } catch (e) {} clearTimeout(readT); readT = setTimeout(readDesign, 150); setTimeout(dragonSync, 300); }
  function ovResize(c, k) { if (S.ovSel === 's') return; (c.stripes || []).forEach(function (x) { x.t = Math.max(1, Math.round((+x.t || 1) * k)); }); }   // 2 ↔ 4 axis wrap over: half / double the thread counts so it keeps its look
  function ov4Fee() { return S.overKind === 'cross' ? 50 : 25; }   // a 4 axis wrap over: +$25, a 4 axis cross wrap over +$50
  function overAxFee() { if (!OVER_IDS[S.wrapId]) return 0; var d = designOn(), c = d && d.setup; if (!c) return 0; var o = c.pattern === 'dragon' && c.dragon && c.dragon.over, ax = o ? +o.axes : +c.axes; return (ax === 4 ? ov4Fee() : 0) + (OVER_IDS[S.wrapId] && S.overKind === 'cross' ? 125 : 0); }   /* a cross wrap over the scales: +$125 more ($175 in all, $225 with 4 axis) */   // over wraps: 4 axis +$50   // wrap over dragon scales: 4 axis +$50
  function dragonFee() { var d = designOn(), c = d && d.setup; if (OVER_IDS[S.wrapId] && S.wrapId !== 'abalone-over' && crossOv()) return DRAG_AX[+((S.dgUnder || {}).sax) || 8] || 0; return c && c.pattern === 'dragon' ? (DRAG_AX[+c.axes] || 0) : 0; }   // the scales' axis count: +$ with or without a wrap over them
  // Dragon Scale: the metallic overwrap is picked from all the Metallic and Ultra-UV Metallic threads, shown right here (no color board);
  // a plain Dragon Scale has no "wrap over it" (that's the 2 Axis Wrap Over Dragon Scales), and presets don't apply to dragon scales
  function dragonSync() {
    try { var dd = dz.contentDocument, w = dz.contentWindow, box = dd.getElementById('dragonBox'); if (!box) return;
      var c = w.wlCapture(), drag = c.pattern === 'dragon';
      var ov = dd.getElementById('ovOn'), ovl = ov && ov.closest('label'); if (ovl) ovl.style.display = S.wrapId === 'dragon' ? 'none' : '';
      var pb = dd.getElementById('sfswPresets'); if (pb) pb.style.display = drag ? 'none' : '';
      if (ovl && S.wrapId === '2axis-dragon') ovl.style.display = 'none';   // the wrap over is always on here
      var ovr = dd.getElementById('ovCtl'); if (ovr && S.wrapId === '2axis-dragon') { [].forEach.call(ovr.querySelectorAll('#ovPat,#ovAx'), function (x) { var l = x.previousElementSibling; x.style.display = 'none'; if (l && !l.id) l.style.display = 'none'; }); }   // wrap type and axes are picked above the designer
      if (!drag) return;
      var sw = dd.getElementById('dgSw'), mi = dd.getElementById('dgMetal'), ml = mi && mi.closest('label'); if (sw) sw.style.display = 'none'; if (ml) ml.style.display = 'none';
      var mine = dd.getElementById('sfswDgMet');
      if (!mine) { mine = dd.createElement('div'); mine.id = 'sfswDgMet'; mine.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-top:4px;flex:1 1 100%';
        var G = (w.WL_THREADS.groups([]) || []).filter(function (g) { return /^Metallic ·|^Ultra-UV/.test(g[0]); });
        mine.innerHTML = '<div style="font-size:13px;color:var(--muted)">Metallic overwrap: <b id="sfswDgName" style="color:var(--fg)"></b></div>' + G.map(function (g) {
          return '<div><div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:2px 0 6px">' + g[0] + '</div><div style="display:flex;flex-wrap:wrap;gap:7px">' + g[1].map(function (x) {
            return '<button type="button" data-h="' + x[1] + '" title="' + x[0] + '" aria-label="' + x[0] + '" style="width:30px;height:30px;border-radius:50%;cursor:pointer;border:2px solid rgba(255,255,255,.15);background:radial-gradient(circle at 32% 30%,#fff 0,' + x[1] + ' 38%,' + x[1] + ' 62%,rgba(0,0,0,.55) 100%)"></button>'; }).join('') + '</div></div>'; }).join('');
        sw.parentNode.insertBefore(mine, sw.nextSibling);
        mine.__dg = 1;
        mine.addEventListener('click', function (e) { var b = e.target.closest('button[data-h]'); if (!b) return; try { var c2 = w.wlCapture(); c2.dragon = c2.dragon || {}; c2.dragon.metal = b.dataset.h; if (c2.trims) { c2.trims.c = b.dataset.h; c2.trims.bands = []; c2.trims.ends = []; } w.wlApply(c2); } catch (x) {}
          clearTimeout(readT); readT = setTimeout(readDesign, 30); }); }
      mine.style.display = S.wrapId === 'dragon' ? 'none' : 'flex';
      var cur = String((c.dragon && c.dragon.metal) || mi.value || '').toLowerCase();
      [].forEach.call(mine.querySelectorAll('button[data-h]'), function (b) { var on = b.dataset.h.toLowerCase() === cur; b.style.borderColor = on ? '#d4a73c' : 'rgba(255,255,255,.15)'; b.style.boxShadow = on ? '0 0 0 2px #d4a73c' : 'none'; });
      var nm = dd.getElementById('sfswDgName'); if (nm) { try { nm.textContent = w.WL_THREADS.name(cur) || ''; } catch (x) {} }
    } catch (e) {}
  }
  var axBase = null;   // the design before the axis count was changed (switching 2 → 16 → 2 comes back to it exactly)
  function axisHook(dd) {
    var seg = dd.querySelector('[data-mirror="axes"]'); if (!seg || seg.__sfsw) return; seg.__sfsw = true;
    seg.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var w = dw(); if (!w || !w.wlCapture) return;
      var c0 = w.wlCapture(), a0 = +c0.axes, a1 = +b.dataset.v;
      if (c0.pattern === 'dragon') { if (DRAG_AX[a1] == null) { e.preventDefault(); e.stopImmediatePropagation(); return; } setDragonAx(a1); e.preventDefault(); e.stopImmediatePropagation(); return; }   // dragon scales: 8 / 16 / 32 on the same wrap
      var id = axisWrap(c0.pattern, a1); if (!id || a1 === a0) { if (!id) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
      var cnt = function (c) { return JSON.stringify([c.stripes, c.inner && c.inner.stripes, c.inner && c.inner.fill]); };
      if (!axBase || axBase.last !== cnt(c0)) axBase = { axes: a0, c: JSON.parse(JSON.stringify(c0)) };   // counts were changed by hand since the last axis switch: scale from these
      setTimeout(function () { try {
        var B = axBase.c, c = w.wlCapture(), k = axBase.axes / a1, sc = function (L) { return (L || []).map(function (x, i) { return { c: x.c, t: Math.max(1, Math.round(x.t * k)) }; }); };
        c.axes = a1; c.stripes = sc(B.stripes); if (c.inner && B.inner) { c.inner.stripes = sc(B.inner.stripes); c.inner.fill = sc(B.inner.fill); }
        w.wlApply(c); axBase.last = cnt(w.wlCapture());
        S.wrapId = id; S.wrapUserSelected = true; modeWrap = id; call('renderWraps'); exButtons(); updateAll();
        clearTimeout(readT); readT = setTimeout(readDesign, 150);
      } catch (x) {} }, 60);
    }, true);
    axisSync();
  }
  // Underwrap / Add a pattern between / Filler over it: shown as toggle buttons like Color filler, with the note to the right
  function tgSkin(dd) {
    var ref = dd.getElementById('armsBtn'); if (!ref || !dd.defaultView) return; var cs = dd.defaultView.getComputedStyle(ref), seg = dd.defaultView.getComputedStyle(ref.parentNode);
    ['underOn', 'innerOn', 'innerFillOn', 'btOn'].forEach(function (id) {
      if (id === 'innerOn' || id === 'btOn') { var iI = dd.getElementById(id), sm = iI && iI.closest('label.chk') && iI.closest('label.chk').querySelector('small'); if (sm && !/\+\$/.test(sm.textContent)) sm.textContent = '+$50' + ' · ' + sm.textContent.replace(/^\(|\)$/g, '') + (id === 'innerOn' ? ' · 1 more color included (4 total)' : ''); }
      var inp = dd.getElementById(id), lab = inp && inp.closest('label.chk'); if (!lab) return;
      var btn = lab.querySelector('.sfswTgB');
      if (!btn) {
        var title = '', note = null;
        [].slice.call(lab.childNodes).forEach(function (n) { if (n === inp) return; if (n.nodeType === 3) { title += n.textContent; n.remove(); } else if (n.tagName === 'SMALL') note = n; });
        inp.style.cssText = 'position:absolute;opacity:0;width:1px;height:1px;pointer-events:none';
        var wrap = dd.createElement('span'); wrap.className = 'sfswTg';
        wrap.style.cssText = 'display:inline-flex;border:' + seg.border + ';border-radius:' + seg.borderRadius + ';background:' + seg.backgroundColor + ';overflow:hidden;flex:0 0 auto';
        btn = dd.createElement('span'); btn.className = 'sfswTgB'; btn.textContent = title.trim();
        btn.style.cssText = 'font:' + cs.font + ';padding:' + cs.padding + ';cursor:pointer;white-space:nowrap';
        var fee = (note && /^\s*\+\$\d+/.exec(note.textContent)) ? /\+\$\d+(\/\$\d+)?/.exec(note.textContent)[0] : '';
        if (fee) { btn.insertAdjacentHTML('beforeend', ' <small style="color:#d4a73c;font-weight:600">' + fee + '</small>'); note.textContent = note.textContent.replace(/^\s*\+\$\d+(\/\$\d+)?\s*·\s*/, ''); }
        wrap.appendChild(btn); lab.insertBefore(wrap, lab.firstChild);
        lab.style.gap = '12px'; lab.style.position = 'relative'; lab.style.margin = '6px 0';
        if (note) { note.style.fontSize = '13px'; lab.appendChild(note); }
        inp.addEventListener('change', function () { tgPaint(inp, btn); });
      }
      tgPaint(inp, btn);
    });
  }
  function fillNote(dd) { var ab = dd.getElementById('armsBtn'); if (!ab || dd.getElementById('sfswFillNote')) return; var row = ab.closest('.seg'); if (!row) return;
    row.insertAdjacentHTML('afterend', '<small id="sfswFillNote" style="font-size:13px;color:var(--muted)">' + (dd.getElementById('btOn') ? 'fills the open space between the cross wraps with one thread color · included with a pattern between' : 'fills the open space inside the diamonds with one thread color') + '</small>'); }
  // the color bubbles: one per different color in the design; past the included ones each shows its +$10 in gold
  function bubFill(dd, bub) { var d = designOn(), cs = (d && d.colors) || [], inc = 3 + innerFree(), ex = Math.max(0, cs.length - inc), nm = function (c) { return String(c.name || '').replace(/^\d+[A-Z]?\s+/, ''); };
    var bw = function (c) { return /^(\d+[a-z]?\s+)?(black|white)$/i.test(String(c.name || '').trim()); }, ord = cs.map(function (c, i) { return i; }).sort(function (a, b) { return (bw(cs[a]) ? 1 : 0) - (bw(cs[b]) ? 1 : 0) || a - b; }), free = ord.slice(0, inc);
    var fe = cs.map(function (c, i) { return (free.indexOf(i) < 0 ? (bw(c) ? 5 : 10) : 0) + (c.uv || c.twist ? 10 : 0); }), tot = fe.reduce(function (a, b) { return a + b; }, 0);   // past the included: +$10; Ultra-UV / Metallic Twist: +$10 more
    var h = cs.length ? '<div class="sfswBubH">Your colors <span>' + cs.length + ' · ' + Math.min(cs.length, inc) + ' included</span>' + (tot ? ' <b>+$' + tot + '</b>' : '') + '</div><div class="sfswBubs">'
      + cs.map(function (c, i) { var f = fe[i]; return '<span class="sfswB' + (f ? ' x' : '') + '" title="' + nm(c) + '"><i style="background:' + c.hex + '"></i>' + (f ? '<em>+$' + f + '</em>' : '') + '</span>'; }).join('') + '</div>' : '';
    if (bub.innerHTML !== h) bub.innerHTML = h;
    if (!dd.getElementById('sfswBubCss')) { var css = dd.createElement('style'); css.id = 'sfswBubCss'; css.textContent = '#sfswBub,.sfswBubT{margin:4px 0 12px}.sfswBubH{font-size:13px;color:var(--muted);margin-bottom:6px}.sfswBubH b{color:#e0b13a;margin-left:4px}.sfswBubs{display:flex;flex-wrap:wrap;gap:8px}.sfswB{display:inline-flex;flex-direction:column;align-items:center;gap:3px}.sfswB i{width:28px;height:28px;border-radius:50%;border:2px solid rgba(255,255,255,.25);display:block}.sfswB.x i{border-color:#e0b13a;box-shadow:0 0 0 2px rgba(224,177,58,.35)}.sfswB em{font:700 11px var(--body);font-style:normal;color:#e0b13a}'; dd.head.appendChild(css); } }
  // between the thread colors and Color filler: what the extra colors add (3 different colors included, +$10 each after)
  function extraNote() {
    try { var dd = dz.contentDocument, ob = dd.getElementById('openBox');
      var fe = dd.querySelector('#armsBtn .sfswFee'); if (fe) { var ff = fillFee(); fe.textContent = ff ? '+$' + ff : 'Included'; }   // the filler's price (included with a cross wrap's pattern between)
      if (!ob) { if (window.__sfswTbPaintNow) window.__sfswTbPaintNow(); var st0 = dd.getElementById('stripes'), bx0 = st0 && st0.closest('.f'), bb0 = dd.getElementById('sfswBub'); if (bx0) { if (!bb0) { bb0 = dd.createElement('div'); bb0.id = 'sfswBub'; bx0.parentNode.insertBefore(bb0, bx0); } bubFill(dd, bb0); } return; }
      var n = dd.getElementById('sfswExtra');
      if (!n) { n = dd.createElement('div'); n.id = 'sfswExtra'; n.style.cssText = 'font-size:13px;color:var(--muted);margin:2px 0 10px'; ob.parentNode.insertBefore(n, ob); }
      var total = window.SFSW_designColors ? SFSW_designColors() : null, extra = total == null ? 0 : Math.max(0, total - 3);
      n.innerHTML = extra ? '<b style="color:#d4a73c">+$' + (window.SFSW_colorExtraFee ? SFSW_colorExtraFee() : extra * 10) + '</b> for ' + extra + ' extra color' + (extra > 1 ? 's' : '') + ' <span>(' + total + ' different colors · 3 included · +$10 each extra, Black or White +$5)</span>' : '';
      n.style.display = extra ? '' : 'none';
      // above the thread colors: a bubble for each different color in the design; past the included ones each shows its +$10 in gold
      var st = dd.getElementById('stripes'), box = st && st.closest('.f'), bub = dd.getElementById('sfswBub');
      if (box) { if (!bub) { bub = dd.createElement('div'); bub.id = 'sfswBub'; box.parentNode.insertBefore(bub, box); } bubFill(dd, bub); }
      if (window.__sfswTbPaintNow) window.__sfswTbPaintNow();
    } catch (e) {}
  }
  function tgPaint(inp, btn) { btn.setAttribute('aria-pressed', String(inp.checked)); btn.style.background = inp.checked ? 'var(--ink)' : 'none'; btn.style.color = inp.checked ? '#fff' : 'var(--muted)'; }
  function underOk() { var d = S.customDesign, st = d && d.setup; return S.wrapId !== 'trim-band' && !(st && st.pattern === 'dragon') && S.wrapId !== 'abalone'; }
  function underSync() {   // no Underwrap on the dragon scale wraps (they have their metallic) or the Trim Band
    try { var dd = dz.contentDocument, box = dd.getElementById('sfswUnder'), cb = dd.getElementById('underOn'), bc = dd.getElementById('blankC'); if (!box) return;
      var ok = underOk(); box.style.display = ok ? '' : 'none'; if (!ok && S.under.on) { S.under.on = false; if (bc && under0) { bc.value = under0; bc.dispatchEvent(new Event('input', { bubbles: true })); } }
      cb.checked = S.under.on; var tb = box.querySelector('.sfswTgB'); if (tb) tgPaint(cb, tb); var row = box.querySelector('.sfswUrow'); if (row) row.style.display = S.under.on ? '' : 'none'; } catch (e) {}
  }
  function underOn() { return !!(S.under.on && S.wrapMode === 'build' && designOn() && underOk() && S.under.c); }
  window.SFSW_underwrap = underOn;
  var thumbT = null, dgFixT = null;
  function dgTrimFix() {   // once the dragon wrap has settled: trims solid in the scale metal (only the trims are touched)
    clearTimeout(dgFixT); dgFixT = setTimeout(function () { var w = dw(); if (!w || !w.wlCapture || dzKind !== 'taper') return; var c; try { c = w.wlCapture(); } catch (e) { return; }
      if (c.pattern !== 'dragon' || !c.dragon || !c.dragon.metal || !c.trims) return; var tm = String(c.dragon.metal).toLowerCase(), T = c.trims;
      if (String(T.c || '').toLowerCase() === tm && !(T.bands || []).length && !(T.ends || []).length && T.on !== false) return;
      dsPut(function (d) { d.trims = Object.assign({}, d.trims, { on: true, c: tm, bands: [], ends: [], noFill: false }); }); }, 1500); }
  function readDesign() {
    dzBusy = false; underSync(); axisSync(); dragonSync();
    var w = dw(); if (!w || !w.wlCapture || !presetOf(S.wrapId) || S.wrapMode === 'random') return;
    var cap; try { cap = clean(w.wlCapture()); } catch (e) { return; }
    if (CFG.wrap && S.wrapId !== 'trim-band' && dzKind !== 'cross' && cap.unit === 'in' && Math.abs(+cap.len - +fullLen(cap)) > 0.02 && S.wrapSlot !== 'split') { try { var c3 = w.wlCapture(); c3.len = fullLen(c3); w.wlApply(c3); } catch (e) {} clearTimeout(readT); readT = setTimeout(readDesign, 150); return; }   // trims changed width: keep the wrap itself at its length
    if (dzKind === 'taper' && cap.pattern === 'dragon' && cap.dragon && cap.dragon.metal && cap.trims) dgTrimFix();   // dragon scales: solid trim bands in the scale metal
    var kind = dzKind, cols = colorsOf(cap, kind), name = function (h) { try { return (w.WL_THREADS && (w.WL_THREADS.fullName || w.WL_THREADS.name)(h)) || h; } catch (e) { return h; } };
    var MET = {}, UV = {}; try { w.WL_THREADS.BRANDS.sfsw.metallic.forEach(function (h) { MET[h.toLowerCase()] = 1; }); w.WL_THREADS.BRANDS.fuji.metallic.forEach(function (h) { UV[h.toLowerCase()] = 1; }); } catch (e) {}
    var thumb = (S.customDesign && S.customDesign.thumb) || '';   // the thumbnail (cart / summary) is redrawn just after, out of the way of the 3D rod
    clearTimeout(thumbT); thumbT = setTimeout(function () { try { var u = w.WL_unrolled(900, 220); if (u && u.canvas && S.customDesign) { var c = document.createElement('canvas'); c.width = 640; c.height = Math.round(640 * (u.canvas.height / 2) / u.canvas.width); c.getContext('2d').drawImage(u.canvas, 0, 0, u.canvas.width, u.canvas.height / 2, 0, 0, c.width, c.height); S.customDesign.thumb = c.toDataURL('image/jpeg', .8); } } catch (e) {} }, 900);
    var over = cap.dragon && cap.dragon.over && cap.dragon.over.on;
    var pat = kind === 'cross' ? (cap.pat || 'Cross wrap') : cap.pattern === 'dragon' ? (over ? (cap.dragon.over.pattern === 'diamond' ? 'Diamond' : 'Chevron') + ' over dragon scales' : 'Dragon scale') : cap.pattern === 'trim' ? 'Trim band' : cap.pattern === 'chevron' ? 'Chevron' : 'Diamond';
    var ax = kind === 'taper' && cap.pattern === 'dragon' ? (over ? +cap.dragon.over.axes || 2 : +cap.axes || 8) : +cap.axes || 2;
    S.customDesign = { wrapId: S.wrapId, sfsw: kind, kind: kind === 'cross' ? 'Cross wrap' : 'Wrap Designer', pattern: pat, axes: ax, angle: cap.angle && kind !== 'cross' ? cap.angle + '°' : '', size: '', blank: cap.blankC || '',
      colors: cols.map(function (c) { var uv = !!UV[String(c.hex).toLowerCase()], tw = false; try { tw = !!(w.WL_TWIST && w.WL_TWIST.has(c.hex)); } catch (e) {} return { name: name(c.hex) + (uv ? ' (Ultra-UV)' : ''), hex: c.hex, threads: c.threads, metallic: !!MET[String(c.hex).toLowerCase()], uv: uv, twist: tw }; }), thumb: thumb, setup: cap,
      summary: cap.pattern === 'trim' && kind !== 'cross' ? 'Trim band' : (kind === 'cross' ? pat + ' cross wrap' : pat) + ' · ' + ax + ' axis' + (cap.angle && kind !== 'cross' ? ' · ' + cap.angle + '°' : '') };
    if (cols.length) { S.mainIdx = nearestIdx(cols[0].hex); S.supportIdxs = cols.slice(1).map(function (c) { return nearestIdx(c.hex); }); }
    var id = wrapIdFor(cap, kind) || S.wrapId;
    if (id !== S.wrapId && !(dzHold && Date.now() - dzHold < 10000)) { S.wrapId = id; S.wrapPhotoIdx = 0; }
    S.wrapUserSelected = true;
    call('renderWraps'); updateAll(); extraNote();
  }
  // a preset into the designer: its pattern and axis lines, keeping the customer's colors and the wrap's size on this blank
  var applyN = 0;
  var designCols = function () { return S.customDesign && S.customDesign.colors && S.customDesign.colors.length ? S.customDesign.colors.map(function (c) { return c.hex; }) : null; };
  function tbOf(T, hx) { var it = function (x) { var o = { c: x[0] ? hx(x[0]) : '', t: x[1] }; if (x[2] === 'fade') o.fade = true; else if (x[2]) { o.saw = x[2]; o.c2 = hx(x[3]); } return o; };
    return { on: true, noFill: !!T.noFill, mm: T.mm, c: hx(T.c), bands: T.bands.map(it), ends: (T.ends || []).map(it) }; }
  function threadHex(w) { var m = {}; try { w.WL_THREADS.BRANDS.sfsw.groups.forEach(function (g) { g[1].forEach(function (x) { m[x[0]] = x[1]; }); }); } catch (e) {}
    return function (n) { return m[n] || GONE[n] || '#1e1617'; }; }
  var GONE = { '740 Copper': '#cb4e22', '836 Forged Steel': '#dfdcdd' };   // removed colors an example still uses, until Brett picks their replacements
  var recPick = {}, dzHold = 0;   // which photo design each wrap is on
  function recOf(pr, id) { var r = pr && pr.recs ? pr.recs[Math.min(recPick[id] || 0, pr.recs.length - 1)] : null; return r && (r.stripes || r.pat) ? r : null; }   // a photo-only example has no recipe
  function recInner(R, hx) { var I = R && R.inner; if (!I) return null;   // an example's pattern between
    return { on: true, pattern: I.pattern || 'diamond', place: I.place || 'center', chevTo: I.chevTo || null, top: I.top !== false, auto: false, touched: true, stripes: I.stripes.map(function (x) { return { c: hx(x[0]), t: x[1] }; }), fillOn: false, fill: [] }; }
  // Customize / Builder's Choice open right under the picked wrap: the list is laid out by order (moving the designer would reload it)
  function placeModes(card) {
    if (!modeEl || !optList) return; var par = optList.parentNode; if (modeEl.parentNode !== par) return;
    par.classList.add('rb-wflow'); optList.classList.add('rb-wflat');
    var k = 0, after = null;
    [].forEach.call(par.children, function (c) {
      if (c === optList) { [].forEach.call(optList.children, function (x) { x.style.order = (k += 2); if (x === card) after = k; }); return; }
      if (c === modeEl) return; c.style.order = (k += 2);
    });
    modeEl.style.order = after != null ? after + 1 : k + 1;
  }
  function renderModes() {
    if (!modeEl) return; var id = S.wrapId, pr = presetOf(id), w = wrapNamed(id), ph = wrapPhotos(w), recs = (pr && pr.recs) || [], m = S.wrapMode;
    modeEl.style.display = pr ? '' : 'none';
    exButtons();
    if (lenBox && dzBox && !lenBox.closest('.rb-exs')) {   // Builder's Choice has no designer: the wrap length sits above its color slots
      if (m === 'random' && rndBar) { if (lenBox.nextSibling !== rndBar) rndBar.parentNode.insertBefore(lenBox, rndBar); lenBox.classList.add('rb-len-bc'); renderLen(); }
      else if (lenBox.parentNode !== dzBox) { lenBox.classList.remove('rb-len-bc'); dzBox.insertBefore(lenBox, dzBox.firstChild); } }
    [].forEach.call(modeEl.querySelectorAll('.rb-mode'), function (b) { b.classList.toggle('selected', b.dataset.m === m); });
    if (dzBox) { try { tbsSync(); dsSync(); } catch (e) {} dzBox.classList.toggle('rb-dz-off', m !== 'build'); }   /* the simple designer takes over before the full one can show */
    if (colorSec) colorSec.style.display = 'none'; if (rndPal) rndPal.style.display = m === 'random' ? '' : 'none'; if (rndBar) rndBar.style.display = m === 'random' ? '' : 'none'; modeEl.classList.toggle('rnd', m === 'random'); updTop();
  }
  // what floats under the 3D rod on the Wrap step: the example's photo, and in Random the color slots
  function updTop() {
    if (typeof top === 'undefined' || !top || !STEPS[cur]) return; var onWrap = STEPS[cur].view === 'wrap', rnd = onWrap && S.wrapMode === 'random' && !!modeEl && modeEl.style.display !== 'none';
    if (wphoto && wphoto.parentNode !== top) top.insertBefore(wphoto, approx);
    top.classList.toggle('rb-wtop', onWrap && !!wphoto && !wphoto.hidden && !rnd && S.wrapMode !== 'build');   // no wrap photo while customizing
    if (rnd) renderRandom();
  }
  // customers see color names without thread numbers (Brett's order keeps them)
  function shown(n) { return String(n || '').replace(/^\d+[A-Z]?\s+/, ''); }
  function lumOf(h) { h = String(h || '').replace('#', ''); return .299 * parseInt(h.slice(0, 2), 16) + .587 * parseInt(h.slice(2, 4), 16) + .114 * parseInt(h.slice(4, 6), 16); }
  // Random: tap a slot in the floating bar (Main, Supporting 1, 2 …), then tap colors below to fill it
  var rndBar, rndPal, rndSlot = 'main', bcSnap = null;
  // Builder's Choice on the 2 Axis Wrap Over Dragon Scales: a metallic for the scales, then the 3 included colors for the wrap over them
  function bcDragon() { return S.wrapId === '2axis-dragon'; }
  function bcScaleIdx() { var W = val('WRAP_COLORS') || []; if (!(W[S.bcScale] && W[S.bcScale].metallic)) { var k = -1; W.forEach(function (c, i) { if (k < 0 && c.metallic && c.group !== 'uv-metallic' && /Silver/.test(c.name)) k = i; }); if (k < 0) W.forEach(function (c, i) { if (k < 0 && c.metallic) k = i; }); S.bcScale = k; } return S.bcScale; }
  function bcScaleFee() { if (!bcDragon() || S.wrapMode !== 'random') return 0; var W = val('WRAP_COLORS') || [], c = W[bcScaleIdx()]; return c && c.group === 'uv-metallic' ? 10 : 0; }
  function bcHead() {   // Builder's Choice laid out like the designer: the axis, the wrap length, then the colors (tap one to open the colors under it)
    var slotEl = rndBar && rndBar.parentNode; if (!slotEl) return; slotEl.classList.add('rb-bcs'); var h = slotEl.querySelector('.rb-bch'); if (!h) { h = el('div', 'rb-bch'); slotEl.insertBefore(h, slotEl.firstChild);
      h.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.ax) { if (b.dataset.ax !== S.wrapId) pickHere(b.dataset.ax, b); return; } if (b.dataset.l) { setWrapLen(wrapLen() + +b.dataset.l); bcHead(); updateAll(); } }); }
    var fam = famOf(S.wrapId), ax = fam && !fam.check && fam.ids.length > 1 ? '<div class="rb-tbs-h">Axis</div><div class="rb-tbs-seg rb-ds-axis" style="margin-top:0">' + fam.ids.map(function (fid, k) { var fw = wrapById(fid), a0 = (wrapById(fam.ids[0]) || {}).adder || 0, a = fw && fw.adder ? fw.adder - a0 : 0;
      return '<button type="button" data-ax="' + fid + '" aria-pressed="' + (fid === S.wrapId) + '">' + (fam.labels ? fam.labels[k] : fam.ax[k] + ' Axis') + (a > 0 ? ' <small>+$' + a + '</small>' : '') + '</button>'; }).join('') + '</div>' : '';
    var q = wrapLen(), lf = lenFee(), ln = CFG.wrap && S.wrapId !== 'trim-band' && !isAb() ? '<div class="rb-tbbc" style="margin:6px 0 0"><span>Wrap length</span><button type="button" data-l="-1"' + (q <= MIN_LEN ? ' disabled' : '') + ' aria-label="Shorter">\u2212</button><b>' + q + ' in</b><button type="button" data-l="1"' + (q >= MAX_LEN() ? ' disabled' : '') + ' aria-label="Longer">+</button><small>' + (lf ? '+$' + lf : BASE_LEN() + ' in included') + ' \u00b7 +$' + LEN_RATE() + ' per inch longer</small></div>' : '';
    h.innerHTML = ax + ln + '<div class="rb-tbs-h">Your colors <small>tap one to change it · 3 colors included · +$10 each extra (Black or White +$5)</small></div>';
    document.documentElement.classList.toggle('rb-bc-act', S.wrapMode === 'random'); }
  function renderRandom() {
    var W = val('WRAP_COLORS') || []; if (!rndBar || !W.length) return; var sup = S.supportIdxs || (S.supportIdxs = []), inc = 2, fee = 10;
    var rn = document.querySelector('.rb-rnd-note'); if (rn) rn.textContent = bcDragon() ? 'Builder\u2019s Choice: Choose a metallic for the dragon scales, then a main and supporting colors for the wrap over them, and we will do a unique design of our choice. The scales\u2019 metallic plus 3 colors for the wrap over included · +$10 each extra color.'
      : 'Choose a main color and supporting colors, and we will do a unique design of our choice. 1 Main and 2 supporting colors included (3 colors) · +$10 per additional color (Black or White +$5)';
    var tbb = document.querySelector('.rb-tbbc'); if (S.wrapId === 'trim-band' && rn) { if (!tbb) { tbb = el('div', 'rb-tbbc'); rn.parentNode.insertBefore(tbb, rn.nextSibling);
        tbb.addEventListener('click', function (e) { var b = e.target.closest('button[data-d]'); if (!b) return; S.tbBcQ = Math.max(8, Math.min(48, (S.tbBcQ || 8) + 2 * +b.dataset.d)); renderRandom(); updateAll(); }); }
      var q = S.tbBcQ || 8; tbb.innerHTML = '<span>Trim Band length</span><button type="button" data-d="-1" aria-label="Shorter"' + (q <= 8 ? ' disabled' : '') + '>\u2212</button><b>' + (q / 4) + ' in</b><button type="button" data-d="1" aria-label="Longer">+</button><small>' + (q > 8 ? '+$' + ((q - 8) * 5) : '2 in included') + ' \u00b7 +$20 per inch longer</small>'; tbb.style.display = ''; }
    else if (tbb) tbb.style.display = 'none';
    if (bcDragon() && rndBar.__w !== S.wrapId) rndSlot = 'scale';   // the 2 Axis Wrap Over opens on the scales' metallic
    rndBar.__w = S.wrapId;
    if (rndSlot === 'scale' ? !bcDragon() : (rndSlot !== 'main' && !(rndSlot < sup.length))) rndSlot = bcDragon() ? 'scale' : 'main';
    var slot = function (k, i, label) { var c = W[i] || {}, on = rndSlot === k;   /* (k: 'scale', 'main' or a supporting index) */
      return '<button type="button" class="rb-rs' + (on ? ' on' : '') + '" data-k="' + k + '"><i style="background:' + (c.hex || '#333') + '"></i><span><small>' + label + '</small>' + (shown(c.name) || '—') + '</span>' +
        (k !== 'main' && k !== 'scale' ? '<b data-x="' + k + '" title="Remove">×</b>' : '') + '</button>'; };
    var wrapSlots = slot('main', S.mainIdx, 'Main') + sup.map(function (i, k) { return slot(k, i, 'Supporting ' + (k + 1) + (k >= inc ? ' · +$' + fee : '')); }).join('') +
      '<button type="button" class="rb-rs add">+ Add supporting color' + (sup.length >= inc ? ' <small>+$' + fee + '</small>' : '') + '</button>';
    rndBar.innerHTML = bcDragon()
      ? '<div class="rb-rgrp"><div class="rb-rgh">1 · Dragon Scales <small>metallic · included · Ultra-UV +$10</small></div><div class="rb-rgs">' + slot('scale', bcScaleIdx(), 'Scale color') + '</div></div>' +
        '<div class="rb-rgrp"><div class="rb-rgh">2 · Wrap Over <small>' + incN() + ' colors included · +$' + fee + ' each extra</small></div><div class="rb-rgs">' + wrapSlots + '</div></div>' +
        '<span class="rb-rs-tip">Tap a slot, then tap a color below</span>'
      : wrapSlots + '<span class="rb-rs-tip">Tap a slot, then tap a color below</span>';   /* 2 Axis Wrap Over: the scales' metallic in its own box above the wrap-over colors */
    [].forEach.call(rndBar.querySelectorAll('.rb-rs'), function (b) { b.onclick = function (e) {
      var x = e.target.closest('[data-x]'); if (x) { sup.splice(+x.dataset.x, 1); rndSlot = 'main'; call('renderSupportingRows'); updateAll(); return; }
      if (b.classList.contains('add')) { sup.push(S.mainIdx === 1 ? 0 : 1); rndSlot = sup.length - 1; S.bcOpen = true; call('renderSupportingRows'); updateAll(); return; }
      var k2 = b.dataset.k === 'main' || b.dataset.k === 'scale' ? b.dataset.k : +b.dataset.k; S.bcOpen = !(S.bcOpen && rndSlot === k2); if (S.bcOpen) bcSnap = { m: S.mainIdx, s: sup.slice(), sc: S.bcScale }; rndSlot = k2; renderRandom(); if (S.bcOpen) palShow(rndPal); }; });
    bcHead(); rndPal.style.display = S.bcOpen ? '' : 'none'; [].forEach.call(rndBar.querySelectorAll('.rb-rs.on'), function (x) { if (!S.bcOpen) x.classList.remove('on'); });
    var cur2 = rndSlot === 'scale' ? bcScaleIdx() : rndSlot === 'main' ? S.mainIdx : sup[rndSlot], groups = [['', 'Colors'], ['metallic', 'Metallic'], ['uv-metallic', 'Ultra-UV Metallic · +$10']];
    // the thread colors in the designer's own groups and order (Black & White, Greys, Blues ... each lightest to darkest); the metallics after
    var TT = null, dgs = null; try { TT = (dw() || {}).WL_THREADS; dgs = TT && TT.groups([]); } catch (e) { dgs = null; }
    if (dgs && dgs.length) { var twg = dgs.filter(function (g) { return /twist/i.test(g[0]); }); dgs = dgs.filter(function (g) { return !/twist/i.test(g[0]); }).concat(twg); }   // Metallic Twist after Ultra-UV
    if (dgs && dgs.length) groups = dgs.map(function (g) { var met = /metallic/i.test(g[0]), uv = /ultra-uv/i.test(g[0]), tw = /twist/i.test(g[0]);
        return [g[1].map(function (x) { var hx = String(x[1]).toLowerCase(), k = -1;
          W.forEach(function (c, i) { if (k < 0 && !!c.twist === tw && !!c.metallic === met && (!met || (c.group === 'uv-metallic') === uv) && String(c.hex).toLowerCase() === hx) k = i; });
          if (k < 0 && (!met || tw)) { W.push({ name: (TT.fullName ? TT.fullName(x[1]) : x[0]) || x[0], hex: x[1], group: tw ? 'twist' : '', metallic: tw || undefined, twist: tw || undefined }); k = W.length - 1; }   // designer colors the page list lacks (Metallic Twists too)   // a designer color the page list lacks
          return k; }).filter(function (k) { return k >= 0; }), uv ? 'Ultra-UV Metallic · +$10 each' : /twist/i.test(g[0]) ? 'Metallic Twist · +$10 each' : met ? 'Metallic' : g[0]]; }).filter(function (g) { return g[0].length && (rndSlot !== 'scale' || /Metallic/.test(g[1])); });   // the scales: metallics only   // (Builder's Choice has no metallic twist)
    rndPal.innerHTML = groups.map(function (g) { var items = Array.isArray(g[0]) ? g[0].map(function (i) { return [W[i], i]; }) : W.map(function (c, i) { return [c, i]; }).filter(function (x) { return (x[0].group || '') === g[0]; }).sort(function (a, b) { return lumOf(b[0].hex) - lumOf(a[0].hex); }); if (!items.length) return '';   /* lightest to darkest */
      return '<div class="rb-rp-h">' + g[1] + '</div><div class="rb-rp">' + items.map(function (x) { return '<button type="button" class="' + (x[1] === cur2 ? 'on' : '') + '" data-i="' + x[1] + '" title="' + shown(x[0].name) + '" style="background:' + x[0].hex + '"></button>'; }).join('') + '</div>'; }).join('');
    rndPal.insertAdjacentHTML('afterbegin', PAL_BTNS); rndPal.querySelector('.rb-pal-done').onclick = function () { bcSnap = null; S.bcOpen = false; renderRandom(); };
    rndPal.querySelector('.rb-pal-cancel').onclick = function () { if (bcSnap) { S.mainIdx = bcSnap.m; sup.length = 0; [].push.apply(sup, bcSnap.s); S.bcScale = bcSnap.sc; bcSnap = null; call('renderSupportingRows'); updateAll(); } S.bcOpen = false; renderRandom(); };
    [].forEach.call(rndPal.querySelectorAll('.rb-rp button'), function (b) { b.onclick = function () { var i = +b.dataset.i; if (rndSlot === 'scale') { S.bcScale = i; renderRandom(); updateAll(); return; } if (rndSlot === 'main') S.mainIdx = i; else sup[rndSlot] = i; call('renderSupportingRows'); updateAll(); }; });
  }
  // wrap length: starts at the rod type's length (9 in here); each extra inch is +$10
  // wrap length: included length per wrap (cross wraps 8 in, the rest this rod type's length); longer costs per inch (cross wraps +$20, the rest +$10); shorter is allowed and doesn't lower the price
  function isCrossWrap() { var pr = presetOf(S.wrapId); return !!(pr && pr.k === 'cross'); }
  function BASE_LEN() { return 8; }   // every rod wrap (diamond, chevron, dragon scale, cross) starts at 8 in included
  function LEN_RATE() { return S.wrapId === '2axis-dragon' ? 30 : isCrossWrap() ? 25 : 15; }   // +$15 each added inch (cross wraps +$25, a wrap over dragon scales +$30)
  function MAX_LEN() { return isAb() ? 9 : BASE_LEN() + 12; }
  var MIN_LEN = 3, lenBox;   // lenBox: the wrap length box (in the designer, or beside the abalone colors)
  function trimIn(c) { var t = c && c.trims; return t && t.on !== false && +t.mm ? 2 * (+t.mm) / 25.4 : 0; }   // both end trims, in inches
  function fullLen(c) { return (wrapLen() + (S.wrapId === 'trim-band' || dzKind === 'cross' ? 0 : trimIn(c))).toFixed(2); }   // the designer's length = the wrap itself + its trims (the length picked doesn't count the trims)
  function isAb() { return S.wrapId === 'abalone' || S.wrapId === 'abalone-over'; }
  function wrapLen() { if (isAb()) return Math.min(9, Math.max(MIN_LEN, +S.abLen || 4));   // abalone: its pattern starts at 4 in
    return Math.min(MAX_LEN(), Math.max(MIN_LEN, +S.wrapLen || BASE_LEN())); }
  // the Trim Band wrap: its band length in quarter inches; 2 in included, +$20 each extra inch ($5 a quarter inch)
  function tbLenQ() { if (S.wrapId === 'trim-band' && S.wrapMode === 'random') return S.tbBcQ || 8;   // Builder's Choice: 2 in to start, longer at the same rate
    var d = S.customDesign, t = d && d.setup && d.setup.trims; if (t && +t.actMM) return Math.max(Math.round((+t.userMM || 50.8) / 6.35), Math.floor((+(t.desMM || 0) + 0.6) / 6.35), 1);   // the band's real length (threads past the set width make it longer); a part-filled quarter inch isn't charged
    return Math.max(1, Math.round(((t && +t.mm) || 50.8) / 6.35)); }
  // the Trim Band wrap, counted per side (each one is mirrored on the other side): 2 saw blades and 3 fades included, +$10 each extra
  var TB_SAW = 2, TB_FADE = 3, TB_EACH = 10, TB_FADE_EACH = 5;   // 2 saw blades included (+$10 each extra), 3 fades included (+$5 each extra), counted per side
  function tbCount(t) { var o = { saw: 0, fade: 0 }; if (!t) return o; var b = t.bands || [], e = t.ends || [];
    b.concat(e).forEach(function (x) { if (x.saw) o.saw++; else if (x.fade) o.fade++; });
    if (t.noFill && b.length > 1 && e.length && b[b.length - 1].fade && e[e.length - 1].fade) o.fade--;   // main color off: the center's last fade and the end bands' last fade meet as one fade
    return o; }
  function tbParts() { var d = S.customDesign; return tbCount(d && d.setup && d.setup.trims); }
  function tbFeeOf(o) { return Math.max(0, o.saw - TB_SAW) * TB_EACH + Math.max(0, o.fade - TB_FADE) * TB_FADE_EACH; }
  function tbPartFee() { if (S.wrapId !== 'trim-band' || S.wrapMode === 'random') return 0; return tbFeeOf(tbParts()); }
  // in the Trim Band wrap's designer: the add buttons show +$5 once the included ones are used, and a line shows the count and the charge
  function tbFeeHook(w) { try { if (!w || w.__sfswTbFee) return; var d = w.document; w.__sfswTbFee = true;
    var paint = function () { var tw = d.getElementById('trimWrap'); if (!tw) return; var on = S.wrapId === 'trim-band' && d.documentElement.classList.contains('sfswtb'), t = null;
      var cp = null; try { cp = w.wlCapture(); t = cp.trims; } catch (e) {} var o = tbCount(t);
      // the Trim Length follows the design: once the threads reach the next quarter inch past the length set, it goes up to it (and is charged)
      if (on && t && w.WLTrim) try { var need = Math.floor(w.WLTrim.width(t, +cp.tsize || 0.21) / 6.35 + 0.02),   /* a quarter inch counts once the band reaches it (2.02 in stays 2 in; 2.25 in is 2.25) */ q = Math.max(1, Math.round((t.mm || 20) / 6.35)), tl = d.getElementById('tlmm');
        if (need > q && tl && need <= 36) { tl.value = (need / 4).toFixed(2); tl.dispatchEvent(new w.Event('change')); return; } } catch (e) {}
      [['saw', 'saw blade', o.saw >= TB_SAW], ['fade', 'fade', o.fade >= TB_FADE]].forEach(function (k) { var b = tw.querySelector('.addbtn[data-k="' + k[0] + '"]'); if (!b) return;
        var txt = '+ Add ' + k[1] + (on && k[2] ? '  +$' + (k[0] === 'fade' ? TB_FADE_EACH : TB_EACH) : ''); if (b.textContent !== txt) b.textContent = txt; b.classList.toggle('sfswPaid', !!(on && k[2])); });
      var row = tw.querySelector('.addbtn[data-k="saw"]'); row = row && row.parentNode; if (!row) return; var ln = tw.querySelector('.sfswTbFee');
      if (!on) { if (ln) ln.remove(); return; }
      if (!ln) { ln = d.createElement('div'); ln.className = 'sfswTbFee'; row.parentNode.insertBefore(ln, row.nextSibling); }
      var f = tbFeeOf(o), h = 'Saw blades: <b>' + o.saw + '</b> each side (' + TB_SAW + ' included) · Fades: <b>' + o.fade + '</b> each side (' + TB_FADE + ' included)' + (f ? ' · <b class="sfswTbAdd">+$' + f + '</b>' : ' · <b>no extra charge</b>');
      if (ln.innerHTML !== h) ln.innerHTML = h;
      var bt = tw.querySelector('.sfswBubT'); if (!bt) { bt = d.createElement('div'); bt.className = 'sfswBubT'; ln.parentNode.insertBefore(bt, ln.nextSibling); } bubFill(d, bt); };
    var st = d.createElement('style'); st.textContent = '.sfswTbFee{font-size:13.5px;margin:8px 0 10px;opacity:.9}.sfswTbFee .sfswTbAdd{color:#e0b13a}.addbtn.sfswPaid{border-color:#c9941a!important;color:#e0b13a!important}'; d.head.appendChild(st);
    var mo = new w.MutationObserver(function () { clearTimeout(w.__sfswTbT); w.__sfswTbT = setTimeout(paint, 30); });
    mo.observe(d.body, { childList: true, subtree: true }); d.addEventListener('input', function () { setTimeout(paint, 60); }, true); d.addEventListener('change', function () { setTimeout(paint, 60); }, true);
    w.__sfswTbPaint = paint; window.__sfswTbPaintNow = function () { try { if (dz && dz.contentWindow === w) paint(); } catch (e) {} }; paint(); } catch (e) {} }
  // the cross wraps' Pattern Size: +$5 each 10% (100% = +$50)
  function sizeFeeOf(pct) { var n = Math.floor((+pct || 0) / 10 + 1e-9); return 5 * n; }
  function crossTrimThreads() { if (!isCrossWrap() || S.wrapMode !== 'build') return 0; var d = S.customDesign, st = (d && d.setup && d.setup.stripes) || []; return st.reduce(function (a, x) { return a + (x && x.d === 't' ? Math.max(0, +x.t || 0) : 0); }, 0); }
  function crossTrimFee() { return crossTrimThreads();  }   // the cross wrap's added trims: +$1 a thread
  function crossSizeFee() { if (!isCrossWrap() || S.wrapMode !== 'build') return 0; var d = S.customDesign; return sizeFeeOf(d && d.setup && d.setup.sizePct); }
  function crossSizeHook(w) { try { if (!w || w.__sfswSz) return; var d = w.document, sp = d.getElementById('sizePct'), out = d.getElementById('sizeOut'); if (!sp || !out) return; w.__sfswSz = true;
    sp.step = '5'; sp.value = String(Math.round((+sp.value || 0) / 5) * 5);   // 5% at a time
    var tag = d.createElement('b'); tag.id = 'sfswSizeFee'; tag.style.cssText = 'margin-left:10px;color:#e0b13a;font-weight:700;min-width:4ch'; out.parentNode.insertBefore(tag, out.nextSibling);
    var note = d.getElementById('sizeNote'); if (note) note.insertAdjacentHTML('beforeend', ' <span style="color:#e0b13a;font-weight:600">· +$5 each 10%</span>');
    var tst = d.createElement('style'); tst.textContent = '#addTrim::after{content:" \\00B7  +$1 per thread";color:#e0b13a;font-weight:600}#btKind [data-v="pattern"]::after{content:" +$50";color:#e0b13a;font-weight:600}'; d.head.appendChild(tst);   // added trims: +$1 a thread
    var paint = function () { var f = sizeFeeOf(sp.value); tag.textContent = f ? '+$' + f : 'Included'; };
    sp.addEventListener('input', paint); sp.addEventListener('change', paint); w.__sfswSzPaint = paint; paint(); } catch (e) {} }
  function tbLenFee() { return S.wrapId === 'trim-band' ? Math.max(0, tbLenQ() - 8) * 5 : 0; }
  function lenFee() { return CFG.wrap && S.wrapId !== 'trim-band' && wrapLoc() !== 'split' && !(slotDiff() && S.wrapSlot === 'split') ? Math.max(0, wrapLen() - BASE_LEN()) * LEN_RATE() : 0; }   // the Trim Band wrap has no length to pick
  function setWrapLen(n) {
    if (isAb()) S.abLen = Math.max(MIN_LEN, Math.min(9, n)); else S.wrapLen = Math.max(MIN_LEN, Math.min(MAX_LEN(), n)); renderLen();
    var w = dw(); if (w && w.wlCapture && S.wrapMode !== 'random') { try { var c = w.wlCapture(); c.unit = 'in'; c.len = fullLen(c); w.wlApply(c); } catch (e) {} clearTimeout(readT); readT = setTimeout(readDesign, 300); }
    updateAll();
  }
  // abalone: 5 in and under +$30, 6-9 in +$60
  function abBase() { var L = Math.min(9, Math.max(MIN_LEN, +S.abLen || 4)); return L <= 5 ? 30 : 60; }
  function abFee() { var lc = wrapLoc(); if (lc === 'split' || (lc === 'both' && !slotDiff())) return 60;   // abalone on the split is +$60 for the whole split, and main + split together are +$60, whatever the length
    if (slotDiff() && S.wrapSlot === 'split') return 60; return abBase(); }
  function abOvFee() { var L = Math.min(9, Math.max(MIN_LEN, +S.abLen || 4)), lc = wrapLoc(), m = L <= 5 ? 50 : 75;   // the wrap over the shell: main +$50 up to 5 in, +$75 over 5 in; on the split +$50
    if (lc === 'split' || (slotDiff() && S.wrapSlot === 'split')) return 50; if (lc === 'both' && !slotDiff()) return m + 50; return m; }
  function abPrice() { var w = (val('ROD_WRAPS') || []).find(function (x) { return x.id === 'abalone'; }); if (w) w.adder = abFee(); var wo = (val('ROD_WRAPS') || []).find(function (x) { return x.id === 'abalone-over'; }); if (wo) wo.adder = abFee() + abOvFee(); }   // the wrap over: shell + $50 up to 5 in, + $75 for 6-9 in (+$50 on the split)
  function renderLen() { var b = lenBox; if (!b) return; var f = lenFee(), ab = isAb(); try { var l0 = b.querySelector('.rb-len-l'); if (l0 && l0.firstChild && l0.firstChild.nodeType === 3) l0.firstChild.textContent = ab ? 'Pattern length ' : 'Wrap length '; } catch (e) {}
    b.querySelector('b').textContent = wrapLen() + ' in'; b.querySelector('.rb-len-fee').textContent = ab ? '+$' + (S.wrapId === 'abalone-over' ? abOvFee() + abFee() : abFee()) : f ? '+$' + f : 'Included'; b.querySelector('[data-d="-1"]').disabled = wrapLen() <= MIN_LEN; var lab = b.querySelector('.rb-len-l small'); if (lab) lab.textContent = ab ? (S.wrapId === 'abalone-over' ? '5 in & under +$80 · 6-9 in +$135' : '5 in & under +$30 · 6-9 in +$60') : BASE_LEN() + ' in included · +$' + LEN_RATE() + ' each added inch';
    var off = S.wrapId === 'trim-band'; b.classList.toggle('rb-len-off', off); b.title = off ? 'Wrap length is set for the Trim Band wrap. Pick another wrap to change it.' : '';
    [].forEach.call(b.querySelectorAll('button'), function (x) { if (off) x.disabled = true; else if (x.dataset.d === '1') x.disabled = wrapLen() >= MAX_LEN(); }); }
  // Trim bands: on/off, width and thread color, written straight into the wrap design
  var tbEl;   // (set by tbBox while the steps are built, earlier in the file)
  function tbBox() { tbEl = el('div', 'cfg-section rb-tb'); tbEl.innerHTML = '<div class="rb-tb-body"></div>'; setTimeout(renderTB, 0); return tbEl; }
  function trimBlack() { try { var w = dw(), h = w && threadHex(w)('862 Black'); if (/^#[0-9a-f]{6}$/i.test(h || '')) return String(h).toLowerCase(); } catch (e) {} return '#1e1617'; }   // trim bands always start out 862 Black
  function trimFreeHex() {   // black or white used only in trim bands: always free there (never one of the 3, never charged)
    var d = S.customDesign, c = d && d.setup, F = {}, W = {}; if (!c) return F; var on = function (h) { h = String(h || '').toLowerCase(); if (h) W[h] = 1; };
    (c.stripes || []).forEach(function (x) { on(x.c); }); if (c.inner && c.inner.on) (c.inner.stripes || []).concat(c.inner.fillOn ? c.inner.fill || [] : []).forEach(function (x) { on(x.c); }); if (c.center && c.center.on) on(c.center.c); if (c.arms === 'cover') on(c.fillC); if (c.pattern === 'dragon' && c.dragon) { on(c.dragon.metal); on(c.dragon.line); }
    var tr = function (T) { if (!T || T.on === false) return; [T.c].concat((T.bands || []).concat(T.ends || []).map(function (x) { return x.c; }), (T.bands || []).concat(T.ends || []).map(function (x) { return x.saw ? x.c2 : ''; })).forEach(function (h) { h = String(h || '').toLowerCase(); if (h && bwHex(h) && !W[h]) F[h] = 1; }); };
    tr(c.trims); try { if (otherKind() && !otherNone()) tr(spTrim()); } catch (e) {} if (S.wrapId === 'abalone') tr(abTrim()); return F; }
  function abTrim() { return S.abTrim || (S.abTrim = { on: true, mm: 10, c: '#1e1617' }); }   // abalone's own trim bands (default 862 Black)
  function tbCap() { if (S.wrapId === 'abalone') return { trims: abTrim() }; var w = dw(); try { return w && w.wlCapture ? w.wlCapture() : null; } catch (e) { return null; } }
  function tbSet(fn) { if (S.wrapId === 'abalone') { fn(abTrim()); updateAll(); setTimeout(renderTB, 60); return; } var w = dw(), c = tbCap(); if (!c || !c.trims) return; fn(c.trims); try { w.wlApply(c); } catch (e) {} clearTimeout(readT); readT = setTimeout(readDesign, 200); setTimeout(renderTB, 260); }
  // the Trim Bands tab: the designer's own trim band settings, in a second designer that shows only them;
  // what's set there goes onto the wrap (only the trims; the wrap itself stays put)
  var tf = null, tfReady = null, tfT = null, tfSync = false;
  function tfFit() { try { var d = tf.contentDocument, w = d.querySelector('.wrap'); var b = w.getBoundingClientRect().bottom;
    [].forEach.call(d.querySelectorAll('.cpop'), function (pp) { if (pp.offsetParent) b = Math.max(b, pp.getBoundingClientRect().bottom + 12); });
    tf.style.height = Math.ceil(b + 8) + 'px'; } catch (e) {} }
  function tfPull() {   // the main wrap's trims into the trims designer
    var w = dw(), fw = tf && tf.contentWindow; if (!w || !w.wlCapture || !fw || !fw.wlApply) return;
    try { tfSync = true; fw.wlApply(clean(w.wlCapture())); } catch (e) {} setTimeout(function () { tfSync = false; tfFit(); try { trimPresetSync(tf.contentDocument, fw); } catch (e) {} }, 60);
  }
  function tfPush() {   // the trims designer's trims onto the main wrap
    if (tfSync) return; var w = dw(), fw = tf && tf.contentWindow; if (!w || !w.wlApply || !fw || !fw.wlCapture) return;
    clearTimeout(tfT); tfT = setTimeout(function () { try { var c = w.wlCapture(), t = fw.wlCapture().trims; if (!t || JSON.stringify(t) === JSON.stringify(c.trims)) return;
      c.trims = JSON.parse(JSON.stringify(t)); w.wlApply(c); clearTimeout(readT); readT = setTimeout(readDesign, 150); } catch (e) {} }, 180);
  }
  function tbFrame(body) {
    if (!tf) {
      tf = el('iframe'); tf.id = 'sfsw-trims'; tf.title = 'Trim band settings'; tf.setAttribute('scrolling', 'no'); tf.style.cssText = 'display:block;width:100%;height:420px;border:0;background:transparent';
      tfReady = new Promise(function (res) { tf.addEventListener('load', function () { var tries = 0, t = setInterval(function () { var fw = tf.contentWindow;
        if ((fw && fw.wlCapture && fw.wlApply) || ++tries > 80) { clearInterval(t); try { var dd = tf.contentDocument; dd.documentElement.classList.remove('sfsws');
          ['input', 'change', 'click'].forEach(function (ev) { dd.addEventListener(ev, function () { setTimeout(tfPush, 0); }, true); });
          new fw.MutationObserver(function () { setTimeout(tfFit, 0); }).observe(dd.body, { childList: true, subtree: true, attributes: true });
          trimPresetBox(dd, fw, function () { setTimeout(tfPush, 0); }); } catch (e) {}
          res(); } }, 100); }); });
      tf.src = BASE + 'taper.html';
    }
    if (tf.parentNode !== body) { body.innerHTML = ''; body.appendChild(tf); }
    tfReady.then(function () { tfPull(); setTimeout(tfFit, 200); });
  }
  addEventListener('message', function (e) { if (tf && e.source === tf.contentWindow && e.data && e.data.wlH) tfFit(); });
  function renderTB() {
    if (!tbEl || !tbEl.offsetParent) return;   // only once the Trim Bands tab is open (its designer loads then, not with the page)
    if (!tbEl) return; var body = tbEl.querySelector('.rb-tb-body'), c = tbCap(), w = dw();
    if (S.wrapMode === 'random' && S.wrapId !== 'abalone') { body.innerHTML = '<p class="rb-tb-note">Random wraps get trim bands in your main color. Pick an example or Customize on the Wrap step to choose them here.</p>'; return; }
    if (!c || !c.trims) { body.innerHTML = '<p class="rb-tb-note">Loading…</p>'; setTimeout(renderTB, 600); return; }
    if (!S.trimSeen) { S.trimSeen = true; try { updateAll(); } catch (e) {} }   // the split wrap's trim bands show from here on
    if (!tbsSplitBox) { tbsSplitBox = tbsMakeBox(); tbsSplitBox.classList.add('rb-tbs-sp'); } if (!tbCostEl) tbCostEl = el('div', 'rb-tb-cost');
    if (S.wrapId !== 'abalone') { if (slotDiff() && S.wrapSlot === 'split') try { slotSwap('main'); } catch (e) {}   // the main wrap's trims (the split's are below)
      if (!tbsStepBox) tbsStepBox = tbsMakeBox(); if (tbsStepBox.parentNode !== body || tbCostEl.parentNode !== body) { body.innerHTML = ''; body.appendChild(tbsStepBox); body.appendChild(tbsSplitBox); body.appendChild(tbCostEl); } tbsBox = tbsStepBox; return tbsAll(); }
    var T = c.trims, N = tbsNames(), wq = Math.round((+T.mm || 10) / 3.175), on = T.on !== false;   // abalone: a solid trim band at each end, same simple layout
    body.innerHTML = '<div class="rb-tbs rb-tbs-ab"><div class="rb-tbs-seg"><button type="button" data-on="1" aria-pressed="' + on + '">Trim bands</button><button type="button" data-on="0" aria-pressed="' + !on + '">No trim bands</button></div>' +
      (on ? '<div class="rb-tbbc"><span>Width at each end</span><button type="button" data-tw="-1"' + (wq <= 2 ? ' disabled' : '') + ' aria-label="Narrower">−</button><b>' + (wq / 8) + ' in</b><button type="button" data-tw="1"' + (wq >= 12 ? ' disabled' : '') + ' aria-label="Wider">+</button></div>' +
        '<div class="rb-tbs-uc"><span>Your colors <small>tap to change it</small></span><div>' + colorDots([String(T.c).toLowerCase()], N, 99, S.abPal ? 'u0' : null, 'Trim', function (h) { return N[h] || 'Color'; }) + '</div></div>' + (S.abPal ? tbsPalette() : '') + tbsSplitRow() : '') + '</div>';
    var box = body.firstChild; palMark(box, 'u0'); body.appendChild(tbsSplitBox); body.appendChild(tbCostEl); tbsBox = box; tbsAll();
    box.onclick = function (e) { var x = e.target.closest('button'); if (!x) return; var d = x.dataset;
      if (tbSplitClick(d)) return;
      if (d.c === 'sp0') { if (tbsPal === 'sp0') { palCancel(); tbsPal = null; } else { palOpen(); tbsPal = 'sp0'; tbsPalOwner = box; } return renderTB(); }
      if (d.h && tbsPal === 'sp0') { spState().c = d.h; updateAll(); return renderTB(); }
      if ((d.pc != null || d.pd != null) && tbsPal === 'sp0') { if (d.pc != null) palCancel(); palSnapSp = null; tbsPal = null; return renderTB(); }
      if (d.on) return tbSet(function (t) { t.on = d.on === '1'; });
      if (d.tw) return tbSet(function (t) { t.mm = Math.max(2, Math.min(12, Math.round((+t.mm || 10) / 3.175) + +d.tw)) * 3.175; });
      if (d.c) { S.abPal = !S.abPal; return renderTB(); }
      if (d.h) { S.abPal = false; return tbSet(function (t) { t.c = d.h; }); }
      if (d.pc != null || d.pd != null) { S.abPal = false; return renderTB(); }
 };
  }
  // Customize starts from a plain 3-color wrap of the picked style, with the threads set so the diamonds
  // take up as much of the wrap as the open space between them
  function genericDesign() { var pr = presetOf(S.wrapId); if (!pr || pr.k !== 'taper' || !/diamond|chevron/.test(pr.p)) return; presetFill(); var L = presetsFor(), k = 0; presetPick(k); return presetApply(L[k], true); }   // the customizer opens on Preset 1 (on Chevron 4 Axis, whose presets are its examples: the preset of the example picked)

  // the pattern between brings up to 2 new colors free; colors it shares with the main wrap are free anyway
  function innerFree() { var d = designOn(), c = d && d.setup; if (c && isCrossWrap() && !OVER_IDS[S.wrapId]) return c.between && c.between.on && S.wrapMode === 'build' ? 1 : 0;   // a cross wrap's pattern between: 5 colors in all
    if (!c || !c.inner || !c.inner.on || S.wrapMode !== 'build' || innerN(c) < 10) return 0;   // the free color comes with a pattern between of 10+ threads
    var lc = function (x) { return String(x || '').toLowerCase(); }, main = {}; (c.stripes || []).forEach(function (x) { main[lc(x.c)] = 1; }); if (c.center && c.center.on) main[lc(c.center.c)] = 1;
    if (c.trims && c.trims.on !== false) { main[lc(c.trims.c)] = 1; (c.trims.bands || []).concat(c.trims.ends || []).forEach(function (x) { main[lc(x.c)] = 1; if (x.c2) main[lc(x.c2)] = 1; }); }   // colors already used anywhere on the wrap stay included
    var nw = {}; (c.inner.stripes || []).forEach(function (x) { if (!main[lc(x.c)]) nw[lc(x.c)] = 1; }); return Math.min(1, Object.keys(nw).length); }   // the pattern between brings 1 more color in free (4 total) at 10+ threads
  // Colors past the 3 included: +$10 each, but plain Black or White only +$5 (the 3 included cover the dearest ones first)
  var isBW = function (n) { return /^(\d+[a-z]?\s+)?(black|white)$/i.test(String(n || '').trim()); };
  function extraColorFee(names, inc) { var c = names.map(function (n) { return isBW(n) ? 5 : 10; }).sort(function (a, b) { return b - a; }); return c.slice(inc).reduce(function (a, x) { return a + x; }, 0); }
  function scalesFree(c) {   // a wrap over the scales: the scales' own metallic and outline are not counted as colors (unless the wrap over uses them too)
    if (!c || !c.dragon || !OVER_IDS[S.wrapId] || abOn()) return function () { return true; };
    var used = (c.stripes || []).map(function (x) { return String(x.c).toLowerCase(); }), sc = [c.dragon.metal, c.dragon.line].map(function (h) { return String(h || '').toLowerCase(); });
    return function (h) { h = String(h || '').toLowerCase(); return sc.indexOf(h) < 0 || used.indexOf(h) >= 0; }; }
  window.SFSW_colorExtraFee = function () { var d = designOn(); if (exView() || S.wrapId === 'dragon' || S.wrapId === 'abalone') return 0;   /* scales only: one metallic, no color charges */
        if (d) { var keep = scalesFree(S.wrapId === '2axis-dragon' && !crossOv() ? d.setup : null); var FRx = trimFreeHex(), NM = d.colors.filter(function (c) { return keep(c.hex) && !FRx[String(c.hex).toLowerCase()]; }).map(function (c) { return bwHex(c.hex) ? 'Black' : c.name; }), HX = d.colors.map(function (c) { return String(c.hex).toLowerCase(); });
          if (otherKind() && !otherNone()) { var TN = tbsNames(); tbsColors(spTrim()).forEach(function (h) { if (HX.indexOf(h) < 0 && !FRx[h]) { HX.push(h); NM.push(bwHex(h) ? 'Black' : (TN[h] || h)); } }); }   // the split's trim bands: a new color there is an extra color too
          var GN = tbsNames(); gwHexes().forEach(function (h) { var blk = bwHex(h) && Math.max(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)) < 0x60; if (HX.indexOf(h) < 0 && !blk) { HX.push(h); NM.push(GN[h] || h); } });   // custom guide wraps: one color pool with the wrap and trims (a color paid once is included everywhere; black is always free there)
          return extraColorFee(NM, incN() + innerFree()); }
    var W = val('WRAP_COLORS') || [], L = [S.mainIdx]; (S.supportIdxs || []).forEach(function (i) { if (L.indexOf(i) < 0) L.push(i); });
    return extraColorFee(L.map(function (i) { return (W[i] || {}).name; }), 3); };
  window.SFSW_designColors = function () { if (exView()) return 1; var d = designOn(); return d && d.colors ? d.colors.length - innerFree() : null; };
  function setMode(m, quiet) { if (m === 'random' && S.wrapMode !== 'random') S.bcOpen = false;   // Builder's Choice opens with its color list closed
    var was = S.wrapMode; S.wrapMode = m; try { syncSkips(); } catch (e) {}   // Builder's Choice hides the Trim Bands step
    if (m === 'build' && was === 'example' && OVER_IDS[S.wrapId] && !dgBusy) setTimeout(function () { if (dgBusy || S.wrapMode !== 'build' || Date.now() - (S.dgAutoT || 0) < 6000) return; S.dgAutoT = Date.now(); dgPreset(0); }, 300);   /* once, not again while a preset is loading (that flips the mode back and forth) */   // the wrap over dragon scales: Customize opens on Preset 1
    if (m === 'build' && was !== 'build') { lastPreset = null; presetFill(); genericDesign(); if (S.wrapId === 'trim-band') try { var tps = dz.contentDocument.getElementById('sfswTrimPreset'); if (tps) { tps.value = '0'; tps.dispatchEvent(new Event('change')); } } catch (e) {}   /* every customizer starts on Preset 1 */ if (typeof setMore === 'function') { setMore(); setTimeout(fitDz, 60); } }
    if (m === 'random' && was !== 'random') {   // Builder's Choice starts with 3 random colors: a main and 2 supporting (3 included)
      var W = (val('WRAP_COLORS') || []).map(function (c, i) { return [c, i]; }).filter(function (x) { return !x[0].metallic && !/uv/i.test(x[0].group || ''); }).map(function (x) { return x[1]; });
      for (var i = W.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = W[i]; W[i] = W[j]; W[j] = t; }
      if (W.length >= 3) { S.mainIdx = W[0]; S.supportIdxs = [W[1], W[2]]; } else S.supportIdxs = (S.supportIdxs || []).slice(0, 2);
      call('renderSupportingRows'); call('renderMainColors'); }
    renderModes(); updTop(); if (quiet) return;
    if (was === 'random' && m !== 'random') { clearTimeout(readT); readT = setTimeout(readDesign, 50); }
    updateAll();
  }
  function crossRec(w, c2, REC) {   // a cross wrap example (or Preset 1-3): its pattern colors, trims, size and pattern between
    var hxc = threadHex(w);
    c2.stripes = REC.cs.map(function (x) { var o = { c: hxc(x[0]), t: x[1] }; if (x[2]) o.d = x[2]; return o; });
    c2.sizePct = String(REC.size || 0);
    if (c2.trims) { c2.trims.c = trimBlack(); c2.trims.bands = []; c2.trims.noFill = false; c2.trims.ends = []; }
    if (REC.between && c2.between) c2.between = Object.assign({}, c2.between, { on: true, auto: false, kind: REC.between.kind, order: REC.between.order || 'after', stripes: REC.between.cs.map(function (x) { return { c: hxc(x[0]), t: x[1] }; }), colors: null });
    else if (c2.between) c2.between = Object.assign({}, c2.between, { on: false });
  }
  // the cross wrap designer: Preset 1-3 (the 2 Axis Cross Wrap examples) at the top of the pattern list, above Aurora
  var lastDesWrap = null;
  async function toDesigner(id, restore, prevCols) {
    dzBusy = true; clearTimeout(busyT); busyT = setTimeout(function () { dzBusy = false; }, 6000);   // (safety: never hold the rod for long)
    if (!dz) return; var n = ++applyN; dzHold = Date.now();   // while the designer switches (pattern, then axis lines), a read in between doesn't re-pick the wrap
    var pr = presetOf(id);
    dzBox.style.display = pr ? '' : 'none';
    if (!pr) return;
    var fam0 = lastDesWrap && famOf(lastDesWrap), axisOnly = fam0 && fam0 === famOf(id) && !OVER_IDS[id] && !OVER_IDS[lastDesWrap];   // another axis of the same wrap keeps the design (and its edits)
    renderModes(); var fresh = !restore && id !== lastDesWrap && !axisOnly; lastDesWrap = id;
    if (fresh) { S.dsMine = false; S.tbsMine = false; S.ovSel = OVER_IDS[id] ? 1 : null; S.dsPhotoI = 0; S.tbsSel = null; S.dsInSel = null; S.editOpen = false; S.editOpenI = false; S.cxSel = 0; S.cxBSel = null; dsPal = null; tbsPal = null; recPick[id] = recPick[id] || 0; if (dsBox) dsBox.__on = false; }   // a different wrap starts clean: nothing carries over from the last one
    var REC = S.wrapMode === 'example' || fresh ? recOf(pr, id) : null;
    if (fresh && id === '2axis-dragon' && REC) { REC = Object.assign({}, REC, { stripes: OVER_PRESETS[1] }); if (REC.dragon) REC.dragon = Object.assign({}, REC.dragon, { over: Object.assign({}, REC.dragon.over || {}, { angle: 45, pattern: 'diamond' }) }); }   // the wrap over opens straight on its Preset 1, in one step
    if (fresh && S.wrapMode === 'build' && id === 'cross-2') REC = { pat: 'Aurora' };   // Customize on the cross wrap opens on plain Aurora
    var prev = prevCols || designCols(), first = !prev, switched = false;
    switched = !!(lastKind && lastKind !== (restore ? restore.sfsw : pr.k));
    var w = await loadKind(restore ? restore.sfsw : pr.k); if (!w || n !== applyN) return; tbFeeHook(w); crossSizeHook(w); if (w.__sfswSzPaint) setTimeout(w.__sfswSzPaint, 200);
    var WS0 = (window.SFSW_BUILDER || {}).wrap, fit = null; if (!WS0) try { if (rod && rod.fit) fit = await rod.fit(); } catch (e) {}   // this rod type sets the wrap's size itself: no need to wait for the 3D rod
    var cap = restore ? JSON.parse(JSON.stringify(restore.setup)) : w.wlCapture();
    if (restore && restore.setup && restore.setup.unit === 'in' && +restore.setup.len && !isAb() && (!restore.wrapId || restore.wrapId === S.wrapId)) S.wrapLen = Math.max(MIN_LEN, Math.round(+restore.setup.len - (restore.sfsw === 'cross' ? 0 : trimIn(restore.setup))));   // the design's own length, without its trims, in whole inches
    if (fit) { cap.unit = fit.unit; cap.len = fit.len; cap.dB = fit.dB; cap.dM = fit.dM; cap.dT = fit.dT; }
    var WS = (window.SFSW_BUILDER || {}).wrap;   // this rod type's wrap: length (in) and butt / tip diameters (mm)
    if (WS && !restore) { cap.unit = 'in'; cap.len = fullLen(cap); cap.dB = (+WS.dB).toFixed(1); cap.dT = (+WS.dT).toFixed(1); cap.dM = ((+WS.dB + +WS.dT) / 2).toFixed(1); }
    if (!restore && dzKind === 'cross') { noCustom(w); cap.reps = null; }   // repetitions: auto, to fill the wrap
    if (!restore && REC && REC.stripes) { var hx0 = threadHex(w);   // the wrap's own design goes in first, so nothing else ever shows
      cap.stripes = REC.stripes.map(function (x) { return { c: hx0(x[0]), t: x[1] }; }); if (cap.trims) { cap.trims.c = trimBlack(); cap.trims.bands = []; cap.trims.noFill = false; cap.trims.ends = []; } if (REC.tb) cap.trims = tbOf(REC.tb, hx0); if (REC.dragon && cap.dragon) { cap.dragon.metal = hx0(REC.dragon.metal); cap.dragon.line = hx0(REC.dragon.line); if (REC.dragon.over) cap.dragon.over = Object.assign({}, cap.dragon.over, REC.dragon.over); } if (REC.sax) cap.axes = REC.sax; var ri0 = recInner(REC, hx0); if (ri0) cap.inner = ri0; else if (cap.inner) cap.inner.on = false; if (REC.chevTo) cap.chevTo = REC.chevTo; if (REC.angle || REC.dragon) cap.angle = REC.angle || '45'; }
    if (!restore && pr.p !== 'trim' && cap.trims && !(REC && REC.tb)) { cap.trims.mm = 20; cap.trims.bands = []; cap.trims.noFill = false; cap.trims.ends = []; }
    else if (!restore && !prev && dzKind === 'taper') { cap.stripes = JSON.parse(JSON.stringify(START.stripes)); if (cap.trims) { cap.trims.c = trimBlack(); cap.trims.bands = []; cap.trims.noFill = false; cap.trims.ends = []; } }
    if (!restore) snap(w, cap);
    var same = !restore && !switched && !first && REC && pr.k === 'taper' && cap.pattern === pr.p && +cap.axes === +pr.a && pr.p !== 'dragon';   // same wrap, another example: nothing else to set up
    if (same) { cap.nOverride = null; cap.chevTo = (REC && REC.chevTo) || null; if (cap.inner && !REC.inner) cap.inner.on = false; }
    try { w.wlApply(cap); } catch (e) {}
    lastKind = dzKind;
    if (same) { clearTimeout(readT); readT = setTimeout(function () { dzHold = 0; readDesign(); }, 20); return; }
    if (!restore) {
      await new Promise(function (r) { setTimeout(r, 80); });
      if (pr.k === 'taper') {
        press(w, '#pattern [data-v="' + pr.p + '"]');
        var ov = w.document.getElementById('ovOn');
        if (pr.p === 'dragon' && ov && ov.checked !== !!pr.over) ov.click();
        if (pr.over) { press(w, '#ovPat [data-v="chevron"]'); press(w, '#ovAx [data-v="2"]'); }
        press(w, '#axes [data-v="' + pr.a + '"]');
      } else {
        var sel = w.document.getElementById('pat');
        if (sel) { var want = (REC && REC.pat) || pr.pat || ([].find.call(sel.options, function (o) { return !/snowflake/i.test(o.value); }) || {}).value;
          if (want && sel.value !== want && [].some.call(sel.options, function (o) { return o.value === want; })) { sel.value = want; sel.dispatchEvent(new Event('change', { bubbles: true })); } }
        press(w, '#axes [data-v="' + pr.a + '"]');
      }
      // the customer's colors carry over to the new wrap (a cross wrap's pattern brings its own recipe colors; a first visit starts on SFSW colors)
      await new Promise(function (r) { setTimeout(r, 120); });
      if (n !== applyN) return;
      var cols = prev || START.stripes.map(function (x) { return x.c; });
      var c2 = w.wlCapture();
      if (REC && REC.cs && dzKind === 'cross') { crossRec(w, c2, REC);
      } else if (REC && REC.stripes) {   // this wrap's own recipe (the design in its photo)
        var hx = threadHex(w), R = REC;
        c2.stripes = R.stripes.map(function (x) { return { c: hx(x[0]), t: x[1] }; });
        if (c2.trims) { c2.trims.c = trimBlack(); c2.trims.bands = []; c2.trims.noFill = false; c2.trims.ends = []; }
        if (R.tb) c2.trims = tbOf(R.tb, hx);
        if (R.dragon && c2.dragon) { c2.dragon.metal = hx(R.dragon.metal); c2.dragon.line = hx(R.dragon.line); if (R.dragon.over) c2.dragon.over = Object.assign({}, c2.dragon.over, R.dragon.over); }
        var ri = recInner(R, hx); if (ri) c2.inner = ri; else if (c2.inner) c2.inner.on = false;
        if (R.chevTo) c2.chevTo = R.chevTo;   // which way the chevrons point
        if (R.angle || R.dragon) c2.angle = R.angle || '45';   // an example's thread angle (dragon scale examples go back to 45 unless set)
      } else if (REC && REC.pat && dzKind === 'cross') { c2.sizePct = '0'; if (c2.between) c2.between = Object.assign({}, c2.between, { on: false }); if (c2.trims) { c2.trims.c = trimBlack(); c2.trims.bands = []; c2.trims.noFill = false; c2.trims.ends = []; }   // a pattern-only example: the pattern's own colors
      } else if (dzKind === 'cross' || switched || first) { (c2.stripes || []).forEach(function (x, i) { x.c = cols[i % cols.length]; }); if (c2.trims) { c2.trims.c = trimBlack(); c2.trims.bands = []; c2.trims.noFill = false; c2.trims.ends = []; } }
      if (pr.p !== 'trim' && c2.trims && !(R && R.tb)) { c2.trims.mm = 20; c2.trims.bands = []; c2.trims.noFill = false; c2.trims.ends = []; }   // the Trim Band's wide band doesn't carry over
      if (pr.k === 'taper' && pr.p !== 'trim') { c2.pattern = pr.p; c2.axes = pr.a; if (pr.p === 'dragon' && c2.dragon) { c2.dragon.over = Object.assign({}, c2.dragon.over, (R && R.dragon && R.dragon.over) || {}, { on: !!pr.over }); } }   // each wrap starts on its own pattern and axis count (a hidden axis button can miss the press)
      if (pr.p === 'dragon' && S.dragonAx && !pr.over) { c2.axes = S.dragonAx; if (S.dragonAx === 32) c2.angle = '45'; }
      if (R && R.sax) c2.axes = R.sax;   // the scales' own axis lines under a wrap over them   // the dragon scale axes they picked stay
      try { w.wlApply(snap(w, c2)); } catch (e) {}
    }
    clearTimeout(readT); readT = setTimeout(function () { if (n === applyN) dzHold = 0; readDesign(); }, 120);
  }
  if (dz) {
    var _pick = window.pickWrap, _render = window.renderWraps;
    window.pickWrap = function (id) {
      var stay0 = window.__sfswStay && Date.now() - window.__sfswStay < 1500, first = !!S.noWrap; S.noWrap = false;
      if (!stay0 && !first && S.wrapId && rowId(id) === rowId(S.wrapId)) { var shut = !document.documentElement.classList.contains('rb-wrap-shut'); document.documentElement.classList.toggle('rb-wrap-shut', shut); return; }   // tapping the open wrap again folds its Customize / Builder's Choice away (tap again to open)
      document.documentElement.classList.remove('rb-wrap-shut');
      if (id !== S.wrapId) { S.editOpen = false; S.editOpenI = false; S.editOpenT = false; }   // a new wrap shows its Edit This Wrap closed
      var prev = designCols(); var f0 = famOf(S.wrapId), f1 = famOf(id); if (id !== S.wrapId && !(f0 && f0 === f1)) { S.wrapLen = null; S.abLen = null; S.dsPhotoI = null; S.dsMine = false; }
      if (id !== S.wrapId && OVER_IDS[id]) { S.overKind = 'diamond'; S.overAx = 2; S.dgPre = 0; S.ovSel = 1; S.ovFresh = id === 'abalone-over'; }   // turning a wrap over on starts on the diamond Example 1, never the last wrap over's pattern   // a new wrap type starts at its own length; another axis of the same wrap keeps it
      var axSw = id !== S.wrapId && f0 && f0 === f1 && !OVER_IDS[id] && !OVER_IDS[S.wrapId], selSig = null;
      if (axSw && isCrossWrap()) selSig = 'cross';
      else if (axSw && S.dsPhotoI != null && S.dsPhotoI >= 0) { var P0 = presetsFor()[S.dsPhotoI]; if (P0) selSig = presetSig(P0); }
      _pick(id); try { tbsSync(); dsSync(); } catch (e) {}   /* swap to the simple designer right away: the full designer never flashes */
      setTimeout(function () { var pr = toDesigner(id, null, prev); if (!selSig || !pr || !pr.then) return;
        pr.then(function () { setTimeout(function () { if (isCrossWrap()) return cxPreset(0);   /* a cross wrap's presets differ by axis: Preset 1 */ var P = presetsFor(), k = -1; P.forEach(function (p, i) { if (k < 0 && presetSig(p) === selSig) k = i; });
          if (k >= 0) { S.dsPhotoI = k; dsRender(); } else if (P[0]) { S.dsPhotoI = 0; presetApply(P[0]).then(function () { setTimeout(dsRender, 200); }); } }, 300); }); }, 40); };   // the picked preset stays (edits and all) on another axis; one that axis doesn't have goes back to Preset 1
    // the wrap the design is priced as stays lit in the list
    if (typeof _render === 'function') window.renderWraps = function () { var r = _render.apply(this, arguments);
      if (S.customDesign && optList && !S.noWrap) [].forEach.call(optList.querySelectorAll('.option-item'), function (o) { o.classList.toggle('selected', (o.getAttribute('onclick') || '').indexOf("'" + rowId(S.wrapId) + "'") > 0); });
      dressWraps(); return r; };
    try { window.renderWraps(); } catch (e) {}   // the list may have been drawn before this hook was in place: draw it again through it
  }
  // each wrap gets a small photo (tap for the full photos), split into Included and Upgrades
  function wrapPhotos(w) { if (!w) return []; if (w.photo) return [w.photo]; var a = []; if (w.photoNums) return w.photoNums.map(function (i) { return '../preview/rod-wraps/' + (w.photoSlug || w.id) + '-' + i + '.png'; }); for (var i = 1; i <= (w.photoCount || 0); i++) a.push('../preview/rod-wraps/' + (w.photoSlug || w.id) + '-' + i + '.png'); return a; }
  // wrap families: one row in the list ("Diamond Wrap"), with the axis count picked inside it; the row stays put while the axis changes
  var FAMILIES = [{ name: 'Diamond Wrap', ids: ['diam-2', 'diam-4', 'closed-4', 'axis-16'], ax: [2, 4, 8, 16] },
                  { name: 'Chevron Wrap', ids: ['chev-2', 'chev-4', 'chev-8', 'chev-16'], ax: [2, 4, 8, 16] },
                  { name: 'Dragon Scale', ids: ['dragon', '2axis-dragon'], labels: ['Scales Only', 'Wrap Over'], check: 'Add a wrap over' },
                  { name: 'Abalone', ids: ['abalone', 'abalone-over'], labels: ['Shell Only', 'Wrap Over'], check: 'Add a wrap over' },
                  { name: 'Cross Wrap', ids: ['cross-2', 'cross-4'], ax: [2, 4] }];   // the wrap over the scales is a switch in the Dragon Scale row
  function famOf(id) { for (var i = 0; i < FAMILIES.length; i++) if (FAMILIES[i].ids.indexOf(id) >= 0) return FAMILIES[i]; return null; }
  function rowId(id) { var f = famOf(id); return f ? f.ids[0] : id; }   // the list row a wrap shows in
  function dressFamilies() {
    [].forEach.call(optList.querySelectorAll('.option-item'), function (o) {
      var m = (o.getAttribute('onclick') || '').match(/pickWrap\('([^']+)'\)/); if (!m) return; var f = famOf(m[1]); if (!f) return;
      if (m[1] !== f.ids[0]) { o.style.display = 'none'; return; }
      var nm = o.querySelector('.option-item-name'); if (nm) nm.textContent = f.name;
      o.classList.toggle('selected', !S.noWrap && f.ids.indexOf(S.wrapId) >= 0);
      var pe = o.querySelector('.option-item-price'), on = f.ids.indexOf(S.wrapId) >= 0 ? wrapById(S.wrapId) : null; if (pe && on) pe.textContent = on.adder ? '+$' + on.adder : 'Included';   // the row shows the picked one's price
    });
  }
  function dressWraps() {
    if (!optList) return; [].forEach.call(optList.querySelectorAll('.option-item'), function (o) { o.__rbd = true; }); var upg = false;
    [].forEach.call(optList.querySelectorAll('.option-item'), function (o) {
      var m = (o.getAttribute('onclick') || '').match(/pickWrap\('([^']+)'\)/); if (!m) return; var w = wrapById(m[1]); if (!w) return;
      // one list (no Included / Upgrades headings); wraps that cost extra show their price
      return;   // photos show in the slot above the list
      var ph = wrapPhotos(w); if (!ph.length || o.querySelector('.rb-wth')) return;
      var th = el('span', 'rb-wth', ph.length > 1 ? '<b>' + ph.length + '</b>' : ''); th.style.backgroundImage = 'url("' + ph[0] + '")'; th.title = 'See photos';
      th.onclick = function (e) { e.stopPropagation(); lightbox(w); }; o.insertBefore(th, o.firstChild); });
    dressFamilies(); exButtons();
  }
  // the picked wrap's examples (Example 1, 2, 3 … one per photo) sit in its own card; the photo slot above the list shows the one picked
  var modeWrap = null;
  function exButtons() {
    var stay = window.__sfswStay && Date.now() - window.__sfswStay < 3000;
    var sameFam = modeWrap && famOf(modeWrap) && famOf(modeWrap) === famOf(S.wrapId);   // another axis of the same wrap is not another wrap
    if (optList && S.wrapMode === 'build' && modeWrap && modeWrap !== S.wrapId && !dzBusy && !stay && !sameFam) {   // another wrap picked while the designer was open: close it and go to that wrap
      S.wrapMode = 'example'; if (dzBox) dzBox.classList.add('rb-dz-off');
      setTimeout(function () { var c = optList.querySelector('.option-item.selected'); if (c) { var y = c.getBoundingClientRect().top + scrollY - navH() - (top ? top.offsetHeight : 0) - 16; scrollTo({ top: y, behavior: 'smooth' }); } }, 60); }
    if (S.wrapMode === 'random' && modeWrap && modeWrap !== S.wrapId && !stay && !sameFam) { S.wrapMode = 'example'; setTimeout(function () { renderModes(); updTop(); updateAll(); }, 0); }   // another wrap picked: leave Builder's Choice, show that wrap's example
    modeWrap = S.wrapId;
    if (!optList) return; var id = S.wrapId, w = wrapNamed(id), pr = presetOf(id), recs = (pr && pr.recs) || [], ph = wrapPhotos(w), n = Math.max(ph.length, recs.length), cur = recPick[id] || 0;
    if (lenBox && dzBox && lenBox.closest('.rb-exs')) { lenBox.classList.remove('rb-len-ab'); dzBox.insertBefore(lenBox, dzBox.firstChild); }   // the length box goes back into the designer
    [].forEach.call(optList.querySelectorAll('.rb-exs'), function (x) { x.remove(); });
    var card = [].find.call(optList.querySelectorAll('.option-item'), function (o) { return (o.getAttribute('onclick') || '').indexOf("'" + rowId(id) + "'") > 0; });
    if (card) {
      var box = el('div', 'rb-exs'); box.addEventListener('click', function (e) { e.stopPropagation(); });
      var fam = famOf(id), abChk = null; if (fam && fam.check && id !== 'dragon' && id !== '2axis-dragon' && id !== 'abalone-over') {   // a checkbox for the wrap over (Dragon Scale); Scales Only has it in its designer
        var on2 = id === fam.ids[1], fw2 = wrapById(fam.ids[1]), a02 = (wrapById(fam.ids[0]) || {}).adder || 0, lb = el('label', 'rb-fchk', '<input type="checkbox"' + (on2 ? ' checked' : '') + '> ' + fam.check + (fw2 && fw2.adder > a02 ? ' <small>+$' + (fw2.adder - a02) + '</small>' : ''));
        lb.querySelector('input').onchange = function () { pickHere(this.checked ? fam.ids[1] : fam.ids[0], lb); }; if (id === 'abalone') abChk = lb; else { box.appendChild(lb); box.appendChild(el('div', 'rb-fbr')); } }
      if (fam && !fam.check) { var ax = el('div', 'rb-fax');   // 2 / 4 / 8 / 16 axis: each shows its own examples
        fam.ids.forEach(function (fid, k) { var fw = wrapById(fid), b = el('button', fid === id ? 'on' : '', (fam.labels ? fam.labels[k] : fam.ax[k] + ' Axis') + (function () { var a0 = (wrapById(fam.ids[0]) || {}).adder || 0, a = fw && fw.adder ? fw.adder - a0 : 0; return a > 0 ? ' <small>+$' + a + '</small>' : ''; })());   /* each axis count's own upcharge */ b.type = 'button';
          b.onclick = function () { if (fid !== S.wrapId) pickHere(fid, b); }; ax.appendChild(b); });
        box.appendChild(ax); box.appendChild(el('div', 'rb-fbr')); }
      if (pr && pr.p === 'dragon' && !pr.over && id !== 'dragon') { var dax = el('div', 'rb-fax'), curA = (designOn() && designOn().setup && +designOn().setup.axes) || S.dragonAx || 8;   // dragon scales: 8 / 16 / 32 axis
        [8, 16, 32].forEach(function (a) { var b = el('button', a === curA ? 'on' : '', a + ' Axis' + (DRAG_AX[a] ? ' <small>+$' + DRAG_AX[a] + '</small>' : '')); b.type = 'button'; b.onclick = function () { setDragonAx(a); }; dax.appendChild(b); });
        box.appendChild(dax); box.appendChild(el('div', 'rb-fbr')); }
      var noEx = id === 'trim-band' || (pr && pr.k === 'taper' && (pr.p === 'diamond' || pr.p === 'chevron') && !OVER_IDS[id]) || (pr && pr.k === 'cross' && !OVER_IDS[id]);   // cross wraps: no examples either   // chevrons too: no examples   // the Trim Band and the diamonds have no examples: their designer opens with the presets
      if (noEx && S.wrapMode === 'example') setTimeout(function () { setMode('build', true); exButtons(); }, 0);   // the Trim Band has no examples: its designer opens with the presets
      if ((id === '2axis-dragon' || id === 'abalone-over') && S.wrapMode !== 'build') setTimeout(function () { setMode('build', true); exButtons(); }, 0);   // the wrap over opens in the dragon designer too
      if (id === 'dragon') {   // Scales Only: the scales' metallic right here; no examples, it goes straight to the designer
        if (S.wrapMode !== 'build') setTimeout(function () { setMode('build', true); exButtons(); }, 0);
        var dm = el('div', 'rb-dgm'), W = dw(), G = []; try { G = W.WL_THREADS.groups([]).filter(function (g) { return /^Metallic ·|^Ultra-UV/.test(g[0]); }); } catch (e) {}
        var cm = ''; try { cm = String(W.wlCapture().dragon.metal || '').toLowerCase(); } catch (e) {}
        dm.innerHTML = '<span>Scales metallic</span>' + G.map(function (g) { return '<div class="rb-dgg"><small>' + g[0] + '</small><div>' + g[1].map(function (x) { return '<button type="button" data-h="' + x[1] + '" title="' + x[0] + '" class="' + (String(x[1]).toLowerCase() === cm ? 'on' : '') + '" style="background:radial-gradient(circle at 32% 30%,#fff 0,' + x[1] + ' 38%,' + x[1] + ' 62%,#000 130%)"></button>'; }).join('') + '</div></div>'; }).join('');
        dm.addEventListener('click', function (e) { var b = e.target.closest('button[data-h]'); if (!b) return; try { var w2 = dw(), c2 = w2.wlCapture(); c2.dragon = c2.dragon || {}; c2.dragon.metal = b.dataset.h; w2.wlApply(c2); } catch (x) {} clearTimeout(readT); readT = setTimeout(function () { readDesign(); exButtons(); }, 60); });
        if (0) box.appendChild(dm); }   // the scales' metallic and the wrap over now live in the designer
      for (var i = 0; i < (id === 'abalone' || id === 'abalone-over' || id === 'dragon' || id === '2axis-dragon' || noEx ? 0 : n); i++) { var b = el('button', i === cur && S.wrapMode === 'example' ? 'on' : '', 'Example ' + (i + 1)); b.type = 'button'; b.dataset.i = i;
        b.onclick = function () { var k = +this.dataset.i; recPick[id] = k; var was = S.wrapMode;
          if (recs[k] && (recs[k].stripes || recs[k].pat || (recs.some(function (r) { return r && r.pat; }) && pr.k === 'cross'))) { setMode('example', true); toDesigner(id, null, null); } else { setMode('example', was === 'example'); exButtons(); } }; box.appendChild(b); }
      var abw = id === 'abalone-over' ? (val('ROD_WRAPS') || []).find(function (x) { return x.id === 'abalone'; }) : w;
      if (id === 'abalone' && abw && abw.colors) {   // abalone: shell color, pattern length, then the wrap over, centered like the other designers
        var abx = el('div', 'rb-abx'), L0 = wrapLen(), sh = S.abaloneColorIdx || 0;
        abx.innerHTML = '<div class="rb-tbs-h">Shell color</div><div class="rb-abx-sh">' + abw.colors.map(function (c, k) { return '<button type="button" data-abc="' + k + '" class="' + (sh === k ? 'on' : '') + '">' + c + '</button>'; }).join('') + '</div>' +
          '<div class="rb-tbbc"><span>Pattern length</span><button type="button" data-abl="-1"' + (L0 <= MIN_LEN ? ' disabled' : '') + ' aria-label="Shorter">\u2212</button><b>' + L0 + ' in</b><button type="button" data-abl="1"' + (L0 >= 9 ? ' disabled' : '') + ' aria-label="Longer">+</button><em>+$' + abFee() + '</em></div>' +
          '<small class="rb-tbbcn">5 in & under +$30 \u00b7 6\u20139 in +$60</small>' +
          (id === 'abalone' ? '<label class="rb-ds-ex rb-dg-over rb-abx-ov"><input type="checkbox" data-abo="1"> <b>Add a wrap over</b> <em>+$' + abOvFee() + '</em></label>' : '');
        abx.addEventListener('click', function (e) { var b = e.target.closest('[data-abc],[data-abl]'); if (!b) return;
          if (b.dataset.abc != null) { call('pickAbaloneColor', b.dataset.abc); return setTimeout(exButtons, 30); }
          setWrapLen(wrapLen() + +b.dataset.abl); try { abPrice(); window.renderWraps(); } catch (x) {} setTimeout(exButtons, 30); });   // the price on the right follows the length
        var abo = abx.querySelector('[data-abo]'); if (abo) abo.onchange = function () { if (this.checked) pickHere('abalone-over', abx); };
        if (lenBox) lenBox.style.display = 'none';
        box.appendChild(abx); abChk = null;
      }
      if (pr && id !== 'dragon') [['build', 'Customize'], ['random', 'Builder\u2019s Choice']].forEach(function (x) { var b = el('button', 'rb-exm' + (S.wrapMode === x[0] ? ' on' : ''), x[1]); b.type = 'button';
        b.onclick = function () { setMode(S.wrapMode === x[0] ? (noEx ? 'build' : 'example') : x[0]); exButtons(); }; box.appendChild(b); });
      (card.querySelector('.option-item-body') || card).appendChild(box);
    }
    placeModes(card); syncSkips(); renderLen(); try { dz.contentDocument.documentElement.classList.toggle('sfswtb', S.wrapId === 'trim-band'); } catch (e) {}
    if (wphoto) { var src = ph[Math.min(cur, ph.length - 1)]; wphoto.hidden = !src; wphoto.classList.toggle('rb-wph-full', id === 'abalone'); if (src) { wphoto.style.backgroundImage = 'url("' + src + '")'; wphoto.onclick = function () { lightbox(w, Math.min(cur, ph.length - 1)); }; } updTop(); }
  }
  function lightbox(w, start) {
    var ph = wrapPhotos(w), i = Math.min(start || 0, Math.max(0, ph.length - 1)), box = el('div', 'rb-lb', '<button class="rb-lbx" aria-label="Close">×</button><img alt=""><div class="rb-lbt"></div>' +
      (ph.length > 1 ? '<button class="rb-lbp" aria-label="Previous photo">‹</button><button class="rb-lbn" aria-label="Next photo">›</button>' : ''));
    var img = box.querySelector('img'), cap = box.querySelector('.rb-lbt');
    var show = function () { img.src = ph[i]; cap.innerHTML = w.name + (ph.length > 1 ? '<span>' + (i + 1) + ' / ' + ph.length + '</span>' : ''); };
    var close = function () { box.remove(); removeEventListener('keydown', key); };
    var key = function (e) { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') { i = (i + 1) % ph.length; show(); } if (e.key === 'ArrowLeft') { i = (i - 1 + ph.length) % ph.length; show(); } };
    box.onclick = function (e) { var t = e.target; if (t === box || t.classList.contains('rb-lbx')) close();
      else if (t.classList.contains('rb-lbn')) { i = (i + 1) % ph.length; show(); } else if (t.classList.contains('rb-lbp')) { i = (i - 1 + ph.length) % ph.length; show(); } };
    addEventListener('keydown', key); document.body.appendChild(box); show();
  }
  // the photos at the top of Rod Wrap are always the real photos of the wrap picked; the customer's own design shows on the 3D rod and in the designer
  var _preview = window.renderWrapPreview;
  if (dz && typeof _preview === 'function') window.renderWrapPreview = function () {
    var d = S.customDesign; S.customDesign = null;
    try { return _preview.apply(this, arguments); } finally { S.customDesign = d; } };
  var dzNow = dzBox && dzBox.querySelector('.rb-dz-now');
  // the page's own swatches: every Pro-Wrap metallic (included) and every Fuji metallic (Ultra-UV, +$10)
  (function () { var W = val('WRAP_COLORS'); if (!W || W.__sfsw) return; W.__sfsw = 1;
    var PM = [["9860 Metallic Silver","#e0e0e2"], ["9870 Metallic Gunmetal","#b9b9bb"], ["9160 Metallic Pale Gold","#e3d096"], ["9130 Metallic Gold","#d4b460"], ["9100 Metallic Yellow Gold","#d6be39"], ["9120 Metallic Goldenrod","#e4bd2f"], ["9440 Metallic Turquoise","#1e7d8e"], ["9410 Metallic Aqua","#2599c0"], ["9470 Metallic Bluefin","#193f87"], ["9460 Metallic Deep Blue","#2936ae"], ["9510 Metallic Lime","#8cbb65"], ["9520 Metallic Green","#1da34d"], ["9530 Metallic Forest Green","#1d5252"], ["9620 Metallic Mauve","#c47786"], ["9610 Metallic Fuchsia","#ae1f65"], ["9600 Metallic Purple","#b32cab"], ["9630 Metallic Lavender","#a663a9"], ["9710 Metallic Copper","#bb5522"], ["9720 Metallic Red Copper","#b6431a"], ["9300 Metallic Red","#a62927"], ["9880 Metallic Pearl","#e5d5cd"]], FM = [["903 Metallic Silver","#e4e2dc"],["902 Metallic Pale Gold","#b49453"],["911 Metallic True Gold","#caaa40"],["901 Metallic Gold","#efbf5c"],["910 Metallic Aqua","#33b8aa"],["908 Metallic Ice Blue","#0f8fbd"],["912 Metallic Royal Blue","#0c35a3"],["914 Metallic Lime Green","#9dca65"],["904 Metallic Green","#006232"],["906 Metallic Purple","#6848c2"],["905 Metallic Copper","#fbbf92"],["909 Metallic Red","#b40f1e"]];
    for (var i = W.length - 1; i >= 0; i--) if (W[i].group === 'metallic' || W[i].group === 'uv-metallic') W.splice(i, 1);
    PM.forEach(function (x) { W.push({ name: x[0], hex: x[1], group: 'metallic', metallic: true }); });
    FM.forEach(function (x) { W.push({ name: x[0], hex: x[1], group: 'uv-metallic', metallic: true, adder: 10 }); });
    if (S.mainIdx >= W.length) S.mainIdx = 0; S.supportIdxs = (S.supportIdxs || []).filter(function (i) { return i < W.length; }); })();
  function designerAfterUpdate() {
    var ab = !presetOf(S.wrapId);   // Abalone: no designer and no thread colors (its shell color is picked in its card)
    if (colorSec) colorSec.style.display = (!ab && !dz) ? '' : 'none';
    if (S.wrapMode === 'random') updTop();
    if (modeEl) modeEl.style.display = !ab ? '' : 'none';
    dzCostVis();
    if (dzNow) { var w = wrapById(S.wrapId), add = w ? (w.adder || 0) + feeHere() + overAxFee() + (call('supportExtraFee') || 0) : 0; dzNow.innerHTML = w ? '<b>' + (add > 0 ? '+$' + Math.round(add * 100) / 100 : 'Included') + '</b>' : ''; }
    var d = designOn();
    if (d) {   // the summary's colors line: the real threads from the design
      var names = d.colors.map(function (c) { return c.name; }), fee = (call('supportExtraFee') || 0) + metFee();
      [].forEach.call(document.querySelectorAll('#summary .summary-line'), function (l) { var a = l.querySelector('.sl-label'), v = l.querySelector('.sl-val');
        if (a && v && a.textContent === 'Colors') { var ex = call('extraSupportCount') || 0, uvs = d.colors.filter(function (c) { return c.uv; }).length, tws = d.colors.filter(function (c) { return c.twist; }).length, why = [];
          if (ex) why.push('+$' + ex * 10 + ' for ' + ex + ' extra color' + (ex > 1 ? 's' : '') + ' (3 included)'); if (uvs) why.push('+$' + uvs * 10 + ' for ' + uvs + ' Ultra-UV metallic' + (uvs > 1 ? 's' : '')); if (tws) why.push('+$' + tws * 10 + ' for ' + tws + ' Metallic Twist' + (tws > 1 ? 's' : ''));
          v.textContent = names.join(' / ') + (fee ? '  +$' + fee : '');   /* the charges, spelled out under the colors */
          if (why.length) { var sm = document.createElement('small'); sm.style.cssText = 'display:block;margin-top:4px;color:#e0b13a;font-weight:600'; sm.textContent = why.join(' · '); v.appendChild(sm); } } });
      var cc = $('chosen-wrap-color'); if (cc) cc.textContent = names.join(' / ');
      var cw = $('chosen-rod-wrap'), wn = wrapById(S.wrapId); if (cw && wn) cw.textContent = wn.name;
    }
  }
  function designOn() { return S.wrapMode !== 'random' && presetOf(S.wrapId) && S.customDesign && S.customDesign.colors && S.customDesign.colors.length ? S.customDesign : null; }
  var metFee = function () { var d = designOn(); if (d) return d.colors.filter(function (c) { return c.uv || c.twist; }).length * 10;   // Ultra-UV (Fuji) metallics and Metallic Twists +$10 each, Pro-Wrap metallics included
    var W = val('WRAP_COLORS') || []; return [S.mainIdx].concat(S.supportIdxs || []).reduce(function (a, i) { return a + (W[i] && W[i].group === 'uv-metallic' ? 10 : 0); }, 0); };
  // Color filler (+$20): the designer's filler that covers the open space inside the diamonds
  var FILL_FEE = 25, CLOSED_FEE = 25;   // Color filler +$25 · a closed-in wrap (threads close the open space) +$20
  var INNER_FEE = 50;
  function innerOn() { var d = designOn(), c = d && d.setup; return !!(S.wrapMode === 'build' && c && ((c.inner && c.inner.on && (c.inner.stripes || []).length) || (d.sfsw === 'cross' && c.between && c.between.on))); }
  // diamond / chevron pattern between, priced by its thread count: +$5 a thread, $75 at most
  function innerTierFee(inr) { var n = ((inr && inr.stripes) || []).reduce(function (x, s) { return x + (+(s.t != null ? s.t : s[1]) || 1); }, 0); return Math.min(75, 5 * Math.max(2, n)); }   // 2 threads minimum   // $5 a thread up to 10, then $50 flat (25 threads max)
  var INNER_MAX = 25;
  function innerN(c) { var L = c && c.inner ? (Array.isArray(c.inner) ? c.inner : c.inner.stripes) : null; return (L || []).reduce(function (x, s) { return x + (+(s.t != null ? s.t : s[1]) || 1); }, 0); }
  function inAxFee(c) { if (!c) return 0; if (isCrossWrap()) return +c.axes >= 4 ? 50 : 0;   // a cross wrap's pattern between on 4 axis: +$50
    var a = c.inner && c.inner.on && +c.inner.axes ? Math.min(+c.inner.axes, +c.axes) : +c.axes; return a >= 4 ? 25 : 0; }   // a 2 axis pattern between on a 4 axis wrap: no extra   // a pattern between on a 4 axis (or more) wrap: +$25
  function innerFee() { var d = designOn(), c = d && d.setup; if (!isCrossWrap()) return innerTierFee(c && c.inner) + inAxFee(c); var b = c && c.between; return (b && b.kind === 'pattern' ? 100 : innerTierFee(b)) + inAxFee(c); }   // a cross wrap's pattern between: $5 a thread (2 min, $75 max) like the others; +$100 another cross wrap
  function fillFee() { return FILL_FEE; }   // on a cross wrap the filler is the underwrap   // on a cross wrap with a pattern between, Color filler is included
  function closedIn() { var d = designOn(), c = d && d.setup, o = null; if (!(S.wrapMode === 'build' && c && (c.pattern === 'diamond' || c.pattern === 'chevron') && c.arms !== 'cover' && d.sfsw !== 'cross') || (c.inner && c.inner.on)) return false;   /* a pattern between: no closed-in charge */ try { o = dw().__sfswOpen; } catch (e) {} return o != null && o < 0.03; }   // threads added until no blank shows: priced like Color filler, so it can't be dodged
  window.SFSW_closedIn = closedIn;
  function fillerOn() { var d = designOn(), c = d && d.setup; return !!(S.wrapMode === 'build' && c && c.arms === 'cover' && (c.pattern === 'diamond' || d.sfsw === 'cross')); }
  function slotFee() {   // Both + Different wrap: +$50, plus the wrap that isn't on screen (its price, extra colors and add-ons)
    if (!slotDiff()) return 0; var o = otherSlot(); if (!o) return 50;
    var w = (val('ROD_WRAPS') || []).find(function (x) { return x.id === o.wrapId; }) || {};
    var oSplit = S.wrapSlot !== 'split', curAb = S.wrapId === 'abalone' || S.wrapId === 'abalone-over', oAb = o.wrapId === 'abalone' || o.wrapId === 'abalone-over';
    return 50 + withSlot(o, S.wrapSlot === 'split' ? 'main' : 'split', function () { var wa = w.adder || 0; if (oAb) { var ab0 = curAb ? (oSplit ? Math.max(0, 60 - abBase()) : 0) : (oSplit ? 60 : abBase()); wa = wa - (w.adder || 0) + ab0 + (o.wrapId === 'abalone-over' ? abOvFee() : 0); }   // abalone on both: +$60 in all
      return wa + (call('supportExtraFee') || 0) + feeHere() - pairFee() - gsFee() - mainTrimFee() - splitTrimFee(); }); }
  function exView() { return S.wrapMode === 'example' && S.wrapId !== 'abalone' && !!presetOf(S.wrapId); }   // an example is for ideas: only the wrap's own price shows
  window.calcUVMetallicFee = function () { return gwFee() + slotFee() + feeHere() + (call('blankColorFee') || 0) + (exView() ? 0 : overAxFee()); };   // + a colored Judge blank
  function feeHere() { if (exView()) return pairFee() + gsFee() + mainTrimFee() + splitTrimFee(); return pairFee() + gsFee() + mainTrimFee() + splitTrimFee() + metFee() + lenFee() + (underOn() ? UNDER_FEE : 0) + (fillerOn() ? fillFee() : closedIn() ? CLOSED_FEE : 0) + (innerOn() ? innerFee() : 0) + dragonFee() + tbLenFee() + tbPartFee() + crossSizeFee() + crossTrimFee() + bcScaleFee(); };   // (the wrap length rides along here)
  var _order = window.buildOrderItem;
  if (typeof _order === 'function') window.buildOrderItem = function () {
    var it = _order.apply(this, arguments), d = designOn();
    if (it.lines && bcDragon() && S.wrapMode === 'random') { var scW = (val('WRAP_COLORS') || [])[bcScaleIdx()]; if (scW) it.lines.push({ label: 'Dragon Scales (Builder\u2019s Choice)', value: scW.name + (bcScaleFee() ? '  +$' + bcScaleFee() : '') }); }
    if (it.lines && call('isSplitGrip')) { var lc = wrapLoc(); it.lines.push({ label: 'Wrap Location', value: lc === 'split' ? 'Split (between the rear grips)' : lc === 'both' ? 'Both (above the fore grip and on the split)' : 'Main (above the fore grip)' });
      if (lc === 'both' && S.splitSame !== false) it.lines.forEach(function (l) { if (l.label === 'Split Wrap') l.value = l.value.replace(/^([^+]*?)(\s*\+\$|$)/, '$1 (same as the main wrap)$2'); }); }
    if (it.lines && gsOn()) it.lines.push({ label: 'Grip Lengths', value: (gsFull() ? '' : 'Split pieces ' + gsSplit() + ' in · ') + 'fore grip ' + gsFore() + ' in' + (gsFee() ? '  +$' + gsFee() : '') });
    if (it.lines && slotDiff() && S.splitDesign) { var sd = S.splitDesign, sw0 = (val('ROD_WRAPS') || []).find(function (x) { return x.id === sd.wrapId; }) || {};
      it.lines.push({ label: 'Split Wrap', value: (sw0.name || sd.wrapId) + (sd.wrapMode === 'random' ? " (Builder's Choice)" : sd.customDesign && sd.customDesign.summary ? ' · ' + sd.customDesign.summary : '') + (sd.customDesign && sd.customDesign.colors ? ' · ' + sd.customDesign.colors.map(function (c) { return c.name; }).join(', ') : '') + '  +$' + slotFee() }); }
    if (it.lines && dcList().length) { var PL = {}; dcPlaces().forEach(function (q) { PL[q[0]] = q[1]; });
      it.lines.push({ label: 'Decals', value: dcList().map(function (d) { return dcName(d) + (d.k === 'text' ? ' "' + (d.lines || []).filter(Boolean).join(' / ') + '"' : d.k === 'other' ? (d.desc ? ': ' + d.desc : '') + (d.img ? ' (photo attached)' : '') : '') + ' (' + (DC_COL[d.c] || DC_COL.white)[0] + ', ' + (PL[d.at || 'above'] || 'Above the main wrap') + ', ' + (d.side === 'bottom' ? 'bottom' : 'top') + ' of the blank)'; }).join('; ') + '  +$' + (call('decalAdder') || 0) }); }
    if (it.lines && OVER_IDS[S.wrapId] && S.wrapMode === 'build') { var ab0 = S.wrapId === 'abalone-over', AC = ((val('ROD_WRAPS') || []).find(function (x) { return x.id === 'abalone'; }) || { colors: [] }).colors;
      it.lines.push({ label: ab0 ? 'Wrap Over Abalone' : 'Wrap Over Dragon Scales', value: ({ diamond: 'Diamond', chevron: 'Chevron', cross: 'Cross wrap' })[S.overKind || 'diamond'] + ' · ' + (S.overAx === 4 ? '4 axis +$50' : '2 axis') + (ab0 ? ' · ' + (AC[S.abaloneColorIdx || 0] || 'Classic') + ' shell' : S.overKind === 'cross' && S.dgUnder ? ' · scales ' + S.dgUnder.metal : '') }); }
    if (it.lines && trimStepOn()) { var TT = trimsNow(), TN0 = tbsNames(), mf0 = mainTrimFee(), sl0 = S.tbsSelS == null || !trimUnits(TT) ? 'solid' : !trimFromStep() ? 'wrap' : String(S.tbsSelS); if (TT && TT.on !== false) it.lines.push({ label: 'Trim Bands', value: (sl0 === 'solid' ? 'Solid \u00b7 ' + (TN0[String(TT.c).toLowerCase()] || 'main color') : tbSelName(sl0)) + (mf0 ? '  +$' + mf0 : '') }); }
    if (it.lines && otherKind() && !otherNone()) { var so0 = spState(), sf0 = splitTrimFee(), ST = spTrim(), TN1 = tbsNames(); it.lines.push({ label: otherKind() === 'fore' ? 'Trim Band on Foregrip' : 'Trim Bands on Split', value: (so0.mode === 'same' ? 'Same as the main trim bands' : so0.mode === 'custom' ? tbSelName(!trimUnits(ST) ? 'solid' : String(so0.sel || 'scratch')) : 'Solid \u00b7 ' + (TN1[String(ST.c).toLowerCase()] || 'color')) + (otherKind() === 'fore' ? ' (above the foregrip)' : ' (one at each end)') + (sf0 ? '  +$' + sf0 : '') }); }
    if (it.lines && splitTB()) it.lines.push({ label: 'Trim Band on Split', value: 'One at each end of the split' });
    if (it.lines && crossTrimFee()) it.lines.push({ label: 'Cross Wrap Trims', value: crossTrimThreads() + ' thread' + (crossTrimThreads() === 1 ? '' : 's') + '  +$' + crossTrimFee() });
    if (it.lines && crossSizeFee()) it.lines.push({ label: 'Cross Wrap Pattern Size', value: (+S.customDesign.setup.sizePct || 0) + '%  +$' + crossSizeFee() });
    if (it.lines && S.wrapId === 'trim-band' && S.wrapMode !== 'random') { var tp = tbParts(); it.lines.push({ label: 'Saw Blades / Fades', value: tp.saw + ' / ' + tp.fade + ' each side' + (tbPartFee() ? '  +$' + tbPartFee() : '') }); }
    if (it.lines && S.wrapId === 'trim-band') it.lines.push({ label: 'Trim Band Length', value: (tbLenQ() / 4) + ' in' + (tbLenFee() ? '  +$' + tbLenFee().toFixed(2).replace(/\.00$/, '') : '') });
    if (CFG.wrap && it.lines && S.wrapId !== 'trim-band' && wrapLen() !== BASE_LEN()) it.lines.push({ label: 'Wrap Length', value: wrapLen() + ' in' + (lenFee() ? '  +$' + lenFee() : ' (shorter than standard)') });
    if (dragonFee() && it.lines) it.lines.push({ label: 'Dragon Scale', value: designOn().setup.axes + ' axis  +$' + dragonFee() });
    if (innerOn() && it.lines) { var ds0 = designOn().setup, ic = ds0.inner || { pattern: ds0.between && ds0.between.kind === 'pattern' ? 'cross' : (ds0.between && ds0.between.kind) || 'cross' }; it.lines.push({ label: 'Pattern Between', value: (ic.pattern === 'cross' ? 'Cross' : ic.pattern === 'chevron' ? 'Chevron' : 'Diamond') + (ic.fillOn && ic.pattern !== 'chevron' ? ' with filler over it' : '') + '  +$' + innerFee() + ' (1 more color included (4 total))' }); }
    if (it.lines && S.wrapId === '2axis-dragon' && overAxFee()) it.lines.push({ label: 'Wrap Over Scales', value: (S.overKind === 'cross' ? 'cross wrap' : (S.overKind || 'diamond')) + ', ' + (S.overAx === 4 ? 4 : 2) + ' axis  +$' + overAxFee() });
    if (!fillerOn() && closedIn() && it.lines) it.lines.push({ label: 'Closed-in wrap', value: 'threads close the open space  +$' + CLOSED_FEE });
    if (fillerOn() && it.lines) { var fn; try { fn = (dw().WL_THREADS.fullName || dw().WL_THREADS.name)(designOn().setup.fillC); } catch (e) {} it.lines.push({ label: 'Color Filler', value: (fn || designOn().setup.fillC || '') + (fillFee() ? '  +$' + fillFee() : '  (included with the pattern between)') }); }
    if (underOn() && it.lines) { var un; try { un = (dw().WL_THREADS.fullName || dw().WL_THREADS.name)(S.under.c); } catch (e) {} it.lines.push({ label: 'Underwrap', value: (un || S.under.c) + '  +$' + UNDER_FEE }); }
    if (!d) return it;
    var fee = call('supportExtraFee') || 0, extra = call('extraSupportCount') || 0, mets = d.colors.filter(function (c) { return c.uv; }).length, twists = d.colors.filter(function (c) { return c.twist; }).length;
    var notes = []; if (fee) notes.push('+$' + fee + ' for ' + extra + ' extra color' + (extra > 1 ? 's' : '')); if (mets) notes.push('+$' + mets * 10 + ' for ' + mets + ' Ultra-UV metallic' + (mets > 1 ? 's' : '')); if (twists) notes.push('+$' + twists * 10 + ' for ' + twists + ' Metallic Twist' + (twists > 1 ? 's' : ''));
    (it.lines || []).forEach(function (l) { if (l.label === 'Colors') l.value = 'Colors (from the wrap design): ' + d.colors.map(function (c, i) { return (i ? '' : 'Main: ') + c.name; }).join(', ') + (notes.length ? '  (' + notes.join(', ') + ')' : ''); });
    (it.buildStrip || []).forEach(function (b) { if (b.label === 'Colors') { b.name = d.colors.map(function (c) { return c.name; }).join(' / ');
      b.colors = d.colors.map(function (c, i) { return { label: i ? (i === 1 ? 'Supporting' : 'Supporting ' + i) : 'Main', hex: c.hex, name: c.name }; }); } });
    return it;
  };
  // start: the design from the cart (Edit), or the wrap already picked
  // the colors section loads once the 3D rod has its wrap, so the rod gets the computer to itself first (at most 10 s)
  if (dz) (function () { var t0 = Date.now(), go = function () {
      if (S.customDesign && S.customDesign.setup && S.customDesign.sfsw) toDesigner(S.wrapId, S.customDesign); else toDesigner(S.wrapId); };
    (function wait() { var f = stage && stage.querySelector('iframe'), inn = false; try { inn = f && f.contentWindow.__sfswHoldMain === false; } catch (e) {}
      if (inn || !f || Date.now() - t0 > 10000) go(); else setTimeout(wait, 150); })(); })();


  // ───────────────────────── Custom grips: ring by ring ─────────────────────────
  // Custom cork and custom EVA are designed like the WrapLab Rod Builder: pick a grip piece, pick a cork or EVA ring,
  // pick the ring size, then tap rings on the strip. The 3D rod shows every ring. The grip's price is the page's own.
  var RG_KIND = { 'ccork-custom-split': 'cork', 'ccork-custom-full': 'cork', 'eva-custom': 'eva', 'eva-custom-full': 'eva' };
  var RGB = BASE + 'rod-parts/', rgList = { cork: [], eva: [] }, rgReal = false, rgEl = null, rgUi = { piece: null, m: null, t: 0.5, tab: null };
  fetch(BASE + 'rings.json').then(function (r) { return r.json(); }).then(function (d) { rgList = d; rgRender(); try { gsxRender(); } catch (e) {} }).catch(function () {});
  var rgOn = function () { return !!RG_KIND[S.gripId]; };
  var rgIsEva = function (id) { return id.indexOf('eva:') === 0; };
  var rgName = function (id) { var e = rgIsEva(id), l = e ? rgList.eva : rgList.cork, k = e ? id.slice(4) : id, f = l.find(function (x) { return x[0] === k; }); return (e ? 'Foam ' : '') + (f ? f[1] : k); };
  var rgChip = function (id) { return rgIsEva(id) ? RGB + 'eva/' + id.slice(4) + '.webp' : RGB + 'cork/' + id + '-chip.webp'; };
  var rgKeys = function () { var g = call('getGrip') || {}; return g.style === 'full' ? [['full', 'Rear grip'], ['fore', 'Fore grip']] : [['butt', 'Butt piece'], ['rear', 'Rear piece'], ['fore', 'Fore grip']]; };
  // put one ring of color m (w in long) right in the middle of the grip; if the middle ring is already EVA, just recolor it
  function rgCenter(r, m, w) {
    var L = rgLen(r), c = L / 2, a = 0;
    for (var i = 0; i < r.length; i++) { var b = a + r[i].t; if (c >= a - 1e-6 && c <= b + 1e-6 && rgIsEva(r[i].m) && Math.abs(r[i].t - w) < 1e-6) { r[i] = { m: m, t: r[i].t }; return r; } a = b; }
    var lo = Math.max(0, c - w / 2), hi = Math.min(L, c + w / 2), out = [], put = false; a = 0;
    r.forEach(function (x) { var b = a + x.t;
      if (b <= lo + 1e-6 || a >= hi - 1e-6) { if (a >= hi - 1e-6 && !put) { out.push({ m: m, t: hi - lo }); put = true; } out.push(x); }
      else { if (a < lo - 1e-6) out.push({ m: x.m, t: +(lo - a).toFixed(3) }); if (!put) { out.push({ m: m, t: +(hi - lo).toFixed(3) }); put = true; } if (b > hi + 1e-6) out.push({ m: x.m, t: +(b - hi).toFixed(3) }); }
      a = b; });
    if (!put) out.push({ m: m, t: hi - lo });
    return out;
  }
  // the pieces a change goes to: on split grips, every lit piece (tap a piece to light it or turn it off); otherwise the one picked
  var rgOnList = function () { return rgKeys().length > 1 && rgUi.on && rgUi.on.length ? rgUi.on : [rgUi.piece]; };
  function rgShare(G, r) { var L0 = rgLen(r); rgOnList().forEach(function (k) { var o = G.g[k] || [];   // the lit pieces take the design; one of another length keeps its own rings and takes the colors by position (center to center)
    if (k === rgUi.piece || !o.length || Math.abs(rgLen(o) - L0) < 1e-6) { G.g[k] = JSON.parse(JSON.stringify(r)); return; }
    var n1 = r.length, n2 = o.length; G.g[k] = o.map(function (x, j) { var i = Math.min(n1 - 1, Math.max(0, Math.round((j + 0.5) / n2 * n1 - 0.5))); return { m: r[i].m, t: x.t }; }); }); }
  var rgLen = function (r) { return (r || []).reduce(function (a, x) { return a + x.t; }, 0); };
  function rgFill(len, m) { var out = [], n = len; while (n > 1e-6) { var t = n >= 0.5 ? 0.5 : 0.25; out.push({ m: m, t: t }); n -= t; } return out; }
  // the rings live in S, so they go into the cart and come back with Edit
  function rgState() {
    if (!rgOn()) return null;
    var kind = RG_KIND[S.gripId], H = CFG.handle || {};
    if (!S.gripRings || S.gripRings.grip !== S.gripId) {
      var m0 = kind === 'eva' ? 'eva:black' : 'burl', len = { butt: H.gButt || 2.5, rear: H.gRear || 2.5, fore: H.gFore || 2.5, full: H.gripSpan || 10.5 };
      S.gripRings = { grip: S.gripId, g: {} };
      rgKeys().forEach(function (k) { S.gripRings.g[k[0]] = rgFill(len[k[0]], m0); });
      rgUi = { piece: null, m: m0, t: 0.5, tab: kind, on: rgKeys().map(function (k) { return k[0]; }) };   // every piece lit to start, so they match (tap one to design it on its own)
      rgUi.sel = Math.max(0, Math.floor(((S.gripRings.g[rgKeys()[0][0]] || []).length - 1) / 2));   // starts on the center ring, lit up and ready for a new cork or foam
    }
    if (!rgUi.m) { rgUi.m = kind === 'eva' ? 'eva:black' : 'burl'; rgUi.tab = kind; }
    if (!rgKeys().some(function (k) { return k[0] === rgUi.piece; })) rgUi.piece = rgKeys()[0][0];
    return S.gripRings;
  }
  function rgBuild() {
    rgEl = el('div', 'rb-rg');
    rgEl.innerHTML = '<div class="rb-rg-lbl rb-rg-pl">Grip to design</div><div class="rb-rg-top"><div class="rb-seg rb-big" data-k="piece"></div><div class="rb-rg-sz">Ring size <div class="rb-seg" data-k="size"><button type="button" data-v="0.25">0.25 in</button><button type="button" data-v="0.5">0.5 in</button></div></div>' +
      '<div class="rb-rg-stripbox"><div class="rb-rg-lbl"><b class="rb-rg-now"></b> · <span class="rb-rg-hint"></span></div><div class="rb-stripline"><div class="rb-strip"></div>' +
      '<div class="rb-grow"><button type="button" class="rb-pm" data-a="add" title="Make this grip longer">+</button><button type="button" class="rb-pm" data-a="del" title="Make this grip shorter">−</button></div></div>' +
      '<div class="rb-rg-row"><span class="rb-rg-len"></span></div><div class="rb-rg-used"></div></div></div>' +
'<div class="rb-rg-lbl"><span class="rb-rg-kind"></span>: <b class="rb-rg-name"></b></div><div class="rb-rg-tabs"><div class="rb-seg" data-k="tab"><button type="button" data-v="cork">Cork</button><button type="button" data-v="eva">Foam <span class="rb-tp">+$10</span></button></div><span class="rb-rg-price"></span></div>' +
      '<div class="rb-chips"></div>' +
      '<div class="rb-rg-row rb-rg-fillrow"><button type="button" class="rb-mini" data-a="fill">Fill the whole grip with it</button></div>';   // under the colors
        var rgSz = rgEl.querySelector('.rb-rg-sz'), rgTabs = rgEl.querySelector('.rb-rg-tabs'); var rgGrow = rgEl.querySelector('.rb-grow'); var rgSL = rgEl.querySelector('.rb-stripline'); if (rgSz && rgSL) { rgSz.classList.add('rb-rg-sz3'); rgSL.parentNode.insertBefore(rgSz, rgSL.nextSibling); }   /* ring size: centered under the strip */   // ring size sits right next to + / −, where it's seen   // Ring size sits to the right of the Cork/EVA row
    (function () {   // drag and drop: drag a ring along the strip to move it, or drag a cork/foam onto a ring to put it there
      var dr = null, ghost = null, noClick = false;
      var ringAt = function (x, y) { var t = document.elementFromPoint(x, y), b = t && t.closest && t.closest('.rb-rings button'); return b && rgEl.contains(b) && !b.closest('.rb-rg-prev') ? b : null; };
      var mark = function (b) { [].forEach.call(rgEl.querySelectorAll('.rb-rings button.rb-drop'), function (x) { if (x !== b) x.classList.remove('rb-drop'); }); if (b) b.classList.add('rb-drop'); };
      rgEl.addEventListener('pointerdown', function (e) { if (e.button) return; var b = e.target.closest('button'); if (!b || b.closest('.rb-rg-prev')) return;
        var ring = b.closest('.rb-rings') && b.dataset.i != null, chip = b.dataset.m && b.closest('.rb-chips');
        if (!ring && !chip) return; dr = { b: b, x: e.clientX, y: e.clientY, i: ring ? +b.dataset.i : null, m: chip ? b.dataset.m : null, on: false, id: e.pointerId }; });
      window.addEventListener('pointermove', function (e) { if (!dr || e.pointerId !== dr.id) return; var dx = e.clientX - dr.x, dy = e.clientY - dr.y;
        if (!dr.on) { if (Math.hypot(dx, dy) < 8) return; if (dr.m && Math.abs(dx) > Math.abs(dy) && e.pointerType !== 'mouse') { dr = null; return; }   /* sideways on a phone: that's scrolling the colors */
          dr.on = true; var img = dr.m ? dr.b.querySelector('img') : null; ghost = el('div', 'rb-rg-ghost'); var r = dr.b.getBoundingClientRect();
          ghost.style.width = (dr.m ? 46 : Math.max(18, r.width)) + 'px'; ghost.style.height = (dr.m ? 46 : r.height) + 'px';
          if (img) ghost.style.backgroundImage = 'url("' + img.src + '")'; else { var rr = (rgState().g[rgUi.piece] || [])[dr.i]; if (rr) ghost.style.backgroundImage = 'url("' + rgChip(rr.m) + '")'; }
          document.body.appendChild(ghost); }
        e.preventDefault(); ghost.style.left = (e.clientX - ghost.offsetWidth / 2) + 'px'; ghost.style.top = (e.clientY - ghost.offsetHeight / 2) + 'px'; mark(ringAt(e.clientX, e.clientY)); }, { passive: false });
      var end = function (e) { if (!dr || e.pointerId !== dr.id) return; var d = dr; dr = null; if (ghost) { ghost.remove(); ghost = null; } mark(null); if (!d.on) return;
        noClick = true; setTimeout(function () { noClick = false; }, 60); var tb = e.type === 'pointerup' ? ringAt(e.clientX, e.clientY) : null; if (!tb) return;
        var G = rgState(); if (!G) return; var to = +tb.dataset.i, r = (G.g[rgUi.piece] || []).map(function (x) { return { m: x.m, t: x.t }; });
        if (d.m) { rgUi.m = d.m; rgUi.sel = null; var old = r[to]; if (!old) return; r[to] = { m: d.m, t: old.t }; }   // a cork/foam dropped on a ring: that ring takes it
        else { if (d.i === to || !r[d.i]) return; var mv = r.splice(d.i, 1)[0]; r.splice(to, 0, mv); rgUi.sel = to; }   // a ring dropped somewhere else on the strip: it moves there
        rgShare(G, r); rgRender(); call('renderGripPreview'); updateAll(); };
      window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
      rgEl.addEventListener('dragstart', function (e) { e.preventDefault(); });   // no browser image drag: ours instead
      rgEl.addEventListener('click', function (e) { if (noClick) { e.stopPropagation(); e.preventDefault(); } }, true);
    })();
    rgEl.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest('button'); if (!b) return;
      var seg = b.closest('.rb-seg'), G = rgState(); if (!G) return;
      var cur = function () { return (G.g[rgUi.piece] || []).map(function (r) { return { m: r.m, t: r.t }; }); };
      var set = function (r) { rgShare(G, r); changed(); };
      if (seg) { var k = seg.dataset.k, v = b.dataset.v;
        if (k === 'piece') { rgUi.sel = null;
          if (rgKeys().length > 1) { var on = (rgUi.on || []).slice(), at = on.indexOf(v);   // light a piece up, or turn it off (one always stays lit)
            if (at >= 0) { if (on.length > 1) on.splice(at, 1); } else on.push(v);
            rgUi.on = rgKeys().map(function (x) { return x[0]; }).filter(function (x) { return on.indexOf(x) >= 0; }); rgUi.piece = at >= 0 ? rgUi.on[0] : v; }
          else rgUi.piece = v; } else if (k === 'tab') rgUi.tab = v; else if (k === 'size') { rgUi.t = +v;   // 0.25: every ring in every piece splits into 0.25 in rings; 0.5: same-color 0.25 pairs join back up
          Object.keys(G.g).forEach(function (q) { var rs = G.g[q] || [], o = [];
            if (+v === 0.25) rs.forEach(function (r) { for (var n = Math.round(r.t / 0.25); n > 0; n--) o.push({ m: r.m, t: 0.25 }); });
            else for (var i = 0; i < rs.length; i++) { if (rs[i].t === 0.25 && rs[i + 1] && rs[i + 1].t === 0.25 && rs[i + 1].m === rs[i].m) { o.push({ m: rs[i].m, t: 0.5 }); i++; } else o.push(rs[i]); }
            G.g[q] = o; });
          var cp = G.g[rgUi.piece] || []; rgUi.sel = cp.length ? Math.floor((cp.length - 1) / 2) : null; return changed(); }
        return rgRender(); }
      var paint = function (i) { var r = cur(); i = Math.min(i, r.length - 1); var old = r[i], t = rgUi.t;   // the picked cork/foam goes in ring i (at the ring size picked), the grip keeps its length
        if (t < old.t) r.splice(i, 1, { m: rgUi.m, t: t }, { m: old.m, t: old.t - t });
        else if (t > old.t && r[i + 1]) { r[i] = { m: rgUi.m, t: t }; var nx = r[i + 1]; if (nx.t > t - old.t) nx.t -= t - old.t; else r.splice(i + 1, 1); }
        else r[i] = { m: rgUi.m, t: old.t };
        set(r); };
      if (b.dataset.i != null) { var ti = +b.dataset.i, rr = cur()[ti];   // tap a ring: it takes the picked cork/foam (tap a ring that already has it to pick it)
        if (rr && rr.m !== rgUi.m) { rgUi.sel = null; return paint(ti); }
        rgUi.sel = rgUi.sel === ti ? null : ti; return rgRender(); }
      if (b.dataset.a === 'fill') { var fm = rgUi.m, c0 = cur(), fr = RG_KIND[S.gripId] === 'cork' ? (rgIsEva(fm) ? rgCenter(c0, fm, rgUi.t) : c0.map(function (x) { return { m: rgIsEva(x.m) ? x.m : fm, t: x.t }; })) : c0.map(function (x) { return { m: fm, t: x.t }; });
        rgUi.sel = Math.max(0, Math.floor((fr.length - 1) / 2)); return set(fr); }   // filled: back on the center ring, so the next color tapped changes the center
      else if (b.dataset.m && rgUi.sel == null) { rgUi.m = b.dataset.m; return rgRender(); }   // tapping a cork/foam picks it; then tap rings to place it
      if (b.dataset.m) { rgUi.m = b.dataset.m;
        if (rgUi.sel == null && RG_KIND[S.gripId] === 'cork') {   // custom cork grip, no ring picked: an EVA color goes in the center ring; a cork color fills the cork rings (EVA rings stay)
          if (rgIsEva(rgUi.m)) return set(rgCenter(cur(), rgUi.m, rgUi.t));
          return set(cur().map(function (x) { return { m: rgIsEva(x.m) ? x.m : rgUi.m, t: x.t }; })); }
        if (rgUi.sel == null) return set(cur().map(function (x) { return { m: rgUi.m, t: x.t }; }));   // no ring picked: the whole grip takes the color
        // a ring picked: just that ring takes the color (and the ring size), keeping the grip's length
        var r = cur(), i = Math.min(rgUi.sel, r.length - 1), old = r[i], t = rgUi.t;
        if (t < old.t) r.splice(i, 1, { m: rgUi.m, t: t }, { m: old.m, t: old.t - t });
        else if (t > old.t && r[i + 1]) { r[i] = { m: rgUi.m, t: t }; var nx = r[i + 1]; if (nx.t > t - old.t) nx.t -= t - old.t; else r.splice(i + 1, 1); }
        else r[i] = { m: rgUi.m, t: old.t };
        return set(r); }
      var a = b.dataset.a;
      if (a === 'add') { var r2 = cur(); if (rgLen(r2) + rgUi.t <= Math.min.apply(null, rgOnList().map(rgMax)) + 1e-6) { r2.push({ m: (r2[r2.length - 1] || {}).m || rgUi.m, t: rgUi.t }); set(r2); } }   // + : one more ring (the ring size picked) of the grip's end cork
      if (a === 'del') { var r3 = cur(), mn = rgOnList().every(function (k) { return k === 'butt'; }) ? 0 : 0.5, last = r3[r3.length - 1];   // − : any piece down to 0.5 in, the butt piece all the way off (no refund for going shorter)
        if (last && rgLen(r3) - last.t >= mn - 1e-6) { r3.pop(); if (rgUi.sel != null && rgUi.sel >= r3.length) rgUi.sel = null; set(r3); }
        else if (last && last.t > 0.25 && rgLen(r3) - 0.25 >= mn - 1e-6) { last.t = +(last.t - 0.25).toFixed(2); set(r3); } }
    });
    function changed() { rgRender(); call('renderGripPreview'); updateAll(); }
  }
  function rgPaint(host, rings, maxW, h) {   // a strip of rings, lit like a round grip (the rod's own textures when 3D is up)
    var len = rgLen(rings) || 1, ppi = Math.max(18, Math.min(160, (maxW - 2) / len));
    var wrap = el('div', 'rb-rings' + (rgReal ? '' : ' flat')); wrap.style.width = Math.round(len * ppi) + 'px'; if (h) wrap.style.height = h + 'px';
    if (rgReal && rod && rod.paintRings) { var cv = document.createElement('canvas'); wrap.appendChild(cv); try { rod.paintRings(cv, rings, ppi); } catch (e) {} }
    rings.forEach(function (r, i) { var b = el('button', null, ''); b.type = 'button'; b.dataset.i = i; b.title = rgName(r.m) + ', ' + r.t + ' in';
      b.style.width = (r.t * ppi) + 'px'; if (rgUi.sel === i) b.className = 'on'; if (!rgReal) b.style.backgroundImage = 'url("' + rgChip(r.m) + '")'; wrap.appendChild(b); });
    host.appendChild(wrap);
  }
  function rgRender() {
    if (!rgEl || !rgOn()) return; var G = rgState(); if (!G) return;
    var seg = function (k) { return rgEl.querySelector('.rb-seg[data-k="' + k + '"]'); };
    if (rgKeys().length > 1 && !rgUi.on) rgUi.on = rgKeys().map(function (k) { return k[0]; });
    if (rgKeys().length === 3 && rgUi.on.indexOf(rgUi.piece) < 0) rgUi.piece = rgUi.on[0];
    var pfee = function (k) { if (RG_KIND[S.gripId] !== 'cork' || (G.g.full && k !== 'fore')) return 0; return Math.ceil(Math.max(0, rgLen(G.g[k] || []) - 2.5) / 0.5 - 1e-9) * 2.5; };   // each piece's extra-length cost, shown under its name
    seg('piece').innerHTML = rgKeys().map(function (k) { var f = pfee(k[0]); return '<button type="button" data-v="' + k[0] + '" aria-pressed="' + (rgOnList().indexOf(k[0]) >= 0) + '">' + k[1] + '<small class="rb-rg-pf">' + (f ? '+$' + f.toFixed(2) : 'included') + '</small></button>'; }).join('');
    var evaOnly = RG_KIND[S.gripId] === 'eva';   // custom EVA grips are EVA rings only; custom cork grips can mix in EVA
    if (evaOnly) { rgUi.tab = 'eva'; if (!rgIsEva(rgUi.m)) rgUi.m = 'eva:black'; }
    seg('tab').style.display = evaOnly ? 'none' : '';
    rgEl.querySelector('.rb-rg-price').innerHTML = evaOnly ? '<b>+$10</b> for each additional color'
      : (rgUi.tab === 'eva' ? '<b>+$10</b> for each foam color in the grip' : '');
    (function () { var U = rgEl.querySelector('.rb-rg-used'); if (!U) return; var seen = [], eo = RG_KIND[S.gripId] === 'eva';   // the colors in the grip, with what each one adds
      Object.keys(G.g).forEach(function (k) { (G.g[k] || []).forEach(function (r) { if (seen.indexOf(r.m) < 0) seen.push(r.m); }); });
      var tot = 0, it = seen.map(function (m, i) { var f = eo ? (i ? 10 : 0) : (rgIsEva(m) ? 10 : 0); tot += f; return '<span class="rb-rg-uc"><i>' + rgName(m) + '</i><b>' + (f ? '+$' + f : 'Included') + '</b></span>'; });
      U.innerHTML = seen.length ? '<div class="rb-rg-ul">Colors in your grip</div><div class="rb-rg-uw">' + it.join('') + '</div>' + (tot ? '<div class="rb-rg-ut">Extra colors <b>+$' + tot + '</b></div>' : '') : ''; })();
    [].forEach.call(seg('tab').children, function (b) { b.setAttribute('aria-pressed', b.dataset.v === rgUi.tab); });
    [].forEach.call(seg('size').children, function (b) { b.setAttribute('aria-pressed', +b.dataset.v === rgUi.t); });
    rgEl.querySelector('.rb-rg-kind').textContent = rgIsEva(rgUi.m) ? 'Foam' : 'Cork';
    rgEl.querySelector('.rb-rg-name').textContent = rgIsEva(rgUi.m) ? rgName(rgUi.m).slice(5) : rgName(rgUi.m);
    var list = rgUi.tab === 'eva' ? rgList.eva.map(function (x) { return 'eva:' + x[0]; }) : rgList.cork.map(function (x) { return x[0]; });
    if (!rgEl._fill) rgEl._fill = rgEl.querySelector('.rb-rg-fillrow');   // keep the Fill button: it moves under the picked color's row
    rgEl.querySelector('.rb-chips').innerHTML = list.map(function (id) { return '<button type="button" data-m="' + id + '" aria-pressed="' + (id === rgUi.m) + '"><img src="' + rgChip(id) + '" alt="" loading="lazy"><span>' + (rgIsEva(id) ? rgName(id).slice(5) : rgName(id)) + '</span></button>'; }).join('');
    (function () { var F = rgEl._fill, C = rgEl.querySelector('.rb-chips'); if (!F || !C) return; var bs = [].slice.call(C.querySelectorAll('button[data-m]')), on = bs.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; })[0];
      if (!on || !C.offsetParent) { C.parentNode.insertBefore(F, C.nextSibling); return; } var t = on.offsetTop, last = on; bs.forEach(function (b) { if (b.offsetTop === t) last = b; }); C.insertBefore(F, last.nextSibling);
      var fb = F.querySelector('button'); if (fb) { fb.style.marginLeft = '0px'; var fr = F.getBoundingClientRect(), ob = on.getBoundingClientRect(), w = fb.offsetWidth; fb.style.marginLeft = Math.max(0, Math.min(fr.width - w, ob.left + ob.width / 2 - fr.left - w / 2)) + 'px'; } })();   // centered under the picked color
    var rings = G.g[rgUi.piece] || [], strip = rgEl.querySelector('.rb-strip'); strip.innerHTML = '';
    rgPaint(strip, rings, Math.max(200, (rgEl.querySelector('.rb-stripline').clientWidth || 710) - (innerWidth <= 700 ? 4 : 110)));   // phones: the strip runs the full width
    var onL = rgOnList(), nm = function (k) { return (rgKeys().find(function (x) { return x[0] === k; }) || ['', 'Grip'])[1]; };
    var name = onL.length === 3 ? 'All 3 pieces' : onL.map(nm).join(' + ');
    rgEl.querySelector('.rb-rg-pl').innerHTML = rgKeys().length === 3 ? 'Grips to design <span style="text-transform:none;letter-spacing:0;font-weight:400">· lit pieces share the design</span>' : 'Grip to design';
    rgEl.querySelector('.rb-rg-now').textContent = name + ' · ' + rgLen(rings).toFixed(2) + ' in';
    rgEl.querySelector('.rb-rg-hint').textContent = rgUi.sel == null ? (RG_KIND[S.gripId] === 'cork' ? 'pick a cork or foam below, then tap a ring (or drag it onto one) · drag rings to move them' : 'pick a color below, then tap a ring (or drag it onto one) · drag rings to move them') : 'ring ' + (rgUi.sel + 1) + ' picked · tap a color for it · tap the ring again for the whole grip';
    rgEl.querySelector('.rb-rg-len').innerHTML = rgUi.piece === 'full' ? 'The rear grip fills the handle on this rod' : 'Tap <b>+</b> to make it longer (one ' + rgUi.t + ' in ring each' + (RG_KIND[S.gripId] === 'cork' ? '' : ', no charge') + ') · <b>−</b> to shorten';
    rgEl.querySelector('.rb-grow').style.display = rgUi.piece === 'full' ? 'none' : '';
    var x = rgExtra(), xs = rgEl.querySelector('.rb-rg-extra'); if (!xs) { xs = el('div', 'rb-rg-lbl rb-rg-extra'); rgEl.appendChild(xs); }
    var parts = []; if (x.len) parts.push('extra length +$' + x.len.toFixed(2)); if (x.eva) parts.push('Foam colors +$' + x.eva); if (x.colors) parts.push('extra colors +$' + x.colors);
    xs.innerHTML = parts.length ? '<b>Grip extras:</b> ' + parts.join(' · ') : '';
  }
  // ── the simple custom grip: 1 lengths, 2 main color, 3 accent rings (optional); ring by ring stays under "Advanced" ──
  var gsx = null;
  function gsxSt() { var G = rgState(); if (!G) return null; var kind = RG_KIND[S.gripId];
    if (!S.gripSimple || S.gripSimple.grip !== S.gripId) S.gripSimple = { grip: S.gripId, main: kind === 'eva' ? 'eva:black' : 'burl', acc: 'none', ac: kind === 'eva' ? 'eva:blue' : 'eva:black',
      len: { butt: 2.5, rear: 2.5, fore: 2.5 } };
    return S.gripSimple; }
  var GSX_LEN = { butt: [2, 2.5, 3, 3.5], rear: [2, 2.5, 3, 3.5], fore: [2, 2.5, 3.5, 5] };
  var GSX_ACC = [['none', 'None'], ['center', 'Center band'], ['ends', 'Both ends'], ['stripes', 'Three stripes']];
  function gsxRings(len, X) {   // the rings for one piece, from the simple picks (quarter-inch steps, merged into half-inch rings)
    var n = Math.round(len / 0.25), u = []; for (var i = 0; i < n; i++) u.push(X.main);
    if (X.acc === 'center') { var c = Math.floor(n / 2) - 1; u[Math.max(0, c)] = X.ac; u[Math.min(n - 1, c + 1)] = X.ac; }
    if (X.acc === 'ends') { u[0] = X.ac; u[n - 1] = X.ac; }
    if (X.acc === 'stripes') [0.25, 0.5, 0.75].forEach(function (f) { u[Math.min(n - 1, Math.round(n * f) - (f === 0.5 ? 1 : 0))] = X.ac; });
    var out = []; u.forEach(function (m) { var l = out[out.length - 1]; if (l && l.m === m && l.t < 0.5) l.t = 0.5; else out.push({ m: m, t: 0.25 }); }); return out; }
  function gsxApply() { var X = gsxSt(), G = rgState(); if (!X || !G) return; var span = (CFG.handle && CFG.handle.gripSpan) || 10.5;
    rgKeys().forEach(function (k) { var L = k[0] === 'full' ? span : X.len[k[0]]; G.g[k[0]] = gsxRings(L, X); });
    rgUi.sel = null; rgRender(); gsxRender(); call('renderGripPreview'); updateAll(); }
  function gsxChips(list, cur, act) { return list.map(function (id) { return '<button type="button" data-' + act + '="' + id + '" aria-pressed="' + (id === cur) + '"><img src="' + rgChip(id) + '" alt="" loading="lazy"><span>' + (rgIsEva(id) ? rgName(id).slice(5) : rgName(id)) + '</span></button>'; }).join(''); }
  function gsxRender() { if (!gsx) return; var X = gsxSt(); if (!X) return; var kind = RG_KIND[S.gripId], cork = rgList.cork.map(function (x) { return x[0]; }), eva = rgList.eva.map(function (x) { return 'eva:' + x[0]; });
    var keys = rgKeys().filter(function (k) { return k[0] !== 'full'; });
    var lenRows = keys.map(function (k) { return '<div class="gsx-row"><span class="gsx-l">' + k[1] + '</span><div class="rb-seg" data-len="' + k[0] + '">' + GSX_LEN[k[0]].map(function (v) {
      var fee = kind === 'cork' ? Math.ceil(Math.max(0, v - 2.5) / 0.5 - 1e-9) * 2.5 : 0; return '<button type="button" data-v="' + v + '" aria-pressed="' + (X.len[k[0]] === v) + '">' + v + ' in' + (fee ? ' <small>+$' + fee.toFixed(2).replace(/\.00$/, '') + '</small>' : '') + '</button>'; }).join('') + '</div></div>'; }).join('');
    gsx.innerHTML =
      '<div class="gsx-step"><div class="gsx-h"><i>1</i>Grip lengths' + (rgKeys().length === 2 ? ' <small>the rear grip fills the handle</small>' : '') + '</div>' + lenRows + '</div>' +
      '<div class="gsx-step"><div class="gsx-h"><i>2</i>Main ' + (kind === 'eva' ? 'foam color' : 'cork') + '</div><div class="rb-chips gsx-chips">' + gsxChips(kind === 'eva' ? eva : cork, X.main, 'main') + '</div></div>' +
      '<div class="gsx-step"><div class="gsx-h"><i>3</i>Accent rings <small>optional' + (kind === 'eva' ? ' · +$10 for the extra color' : ' · foam accents +$10 per color') + '</small></div><div class="rb-seg gsx-acc">' + GSX_ACC.map(function (a) { return '<button type="button" data-acc="' + a[0] + '" aria-pressed="' + (X.acc === a[0]) + '">' + a[1] + '</button>'; }).join('') + '</div>' +
        (X.acc !== 'none' ? '<div class="rb-chips gsx-chips">' + gsxChips(kind === 'eva' ? eva : eva.concat(cork), X.ac, 'ac') + '</div>' : '') + '</div>' +
      '<details class="gsx-adv"><summary>Advanced: design it ring by ring</summary></details>';
    gsx.querySelector('.gsx-adv').appendChild(rgEl); rgRender(); }
  function gsxMount(slot) { if (!gsx) { gsx = el('div', 'gsx');
      gsx.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || e.target.closest('.rb-rg')) return; e.stopPropagation(); var X = gsxSt(); if (!X) return;
        var lp = b.closest('[data-len]'); if (lp) X.len[lp.dataset.len] = +b.dataset.v;
        else if (b.dataset.main) X.main = b.dataset.main; else if (b.dataset.acc) X.acc = b.dataset.acc; else if (b.dataset.ac) X.ac = b.dataset.ac; else return;
        gsxApply(); }); }
    var first = !S.gripSimple || S.gripSimple.grip !== S.gripId;
    slot.appendChild(gsx); gsxRender(); if (first) gsxApply(); }
  // how long each piece may get: the rear grip(s) share the room from the butt cap to the seat; the fore grip up to 12 in
  function rgMax(k) { var span = (CFG.handle && CFG.handle.gripSpan) || 10.5, G = S.gripRings;
    if (k === 'fore') return 12; if (k === 'full') return span;
    var other = G && G.g[k === 'butt' ? 'rear' : 'butt']; return Math.max(0.5, span - rgLen(other) - 0.5); }
  // custom grip pricing: the grip's own price plus length and color extras
  //   custom cork: +$2.50 per 0.5 in past 2.5 in (any piece on split, the fore grip on full); EVA rings +$10 per EVA color
  //   custom EVA:  +$10 per color past the first; length is free
  var rgPriced = null;
  function rgExtra() {
    var G = rgState(); if (!G) return { len: 0, eva: 0, colors: 0, total: 0 };
    var kind = RG_KIND[S.gripId], over = function (r) { return Math.ceil(Math.max(0, rgLen(r) - 2.5) / 0.5 - 1e-9) * 2.5; }, out = { len: 0, eva: 0, colors: 0 };
    var cols = {}; Object.keys(G.g).forEach(function (k) { (G.g[k] || []).forEach(function (r) { cols[r.m] = 1; }); });
    if (kind === 'cork') {
      (G.g.full ? ['fore'] : ['butt', 'rear', 'fore']).forEach(function (k) { out.len += over(G.g[k]); });
      out.eva = Object.keys(cols).filter(rgIsEva).length * 10;
    } else out.colors = Math.max(0, Object.keys(cols).length - 1) * 10;
    out.total = out.len + out.eva + out.colors; return out;
  }
  function rgPrice() {   // runs before the page adds up the total
    var g = call('getGrip'); if (rgPriced && rgPriced !== g && rgPriced.rbBase != null) { rgPriced.adder = rgPriced.rbBase; }
    if (!g) return; if (g.rbBase == null) g.rbBase = g.adder;
    g.adder = g.rbBase + (rgOn() ? rgExtra().total : 0); rgPriced = g;
  }
  function rgSummary() {
    var G = rgState(); if (!G) return '';
    return rgKeys().map(function (k) { var n = {}, rs = G.g[k[0]] || [];
      rs.forEach(function (r) { var key = rgName(r.m) + ' ' + r.t + '"'; n[key] = (n[key] || 0) + 1; });
      return k[1] + ' ' + rgLen(rs).toFixed(2) + ' in: ' + Object.keys(n).map(function (x) { return n[x] + ' × ' + x; }).join(', '); }).join(' | ') +
      (function () { var x = rgExtra(), t = []; if (x.len) t.push('extra length +$' + x.len.toFixed(2)); if (x.eva) t.push('Foam colors +$' + x.eva); if (x.colors) t.push('extra colors +$' + x.colors); return t.length ? ' (' + t.join(', ') + ')' : ''; })();
  }
  // the ring designer takes the place of the page's "pick up to 3 cork designs" grid and EVA color list
  window.corkSelectionHtml = function () { return '<div class="rb-rg-slot"></div>'; };
  var _rgGrips = window.renderGrips;
  if (typeof _rgGrips === 'function') window.renderGrips = function () {
    try { (val('GRIPS') || []).forEach(function (grp) { grp.items.forEach(function (it) { if (it.rbBase != null && it.id !== S.gripId) it.adder = it.rbBase; }); }); rgPrice(); } catch (e) {}   // list shows each grip's own price
    var r = _rgGrips.apply(this, arguments);
    var sel = document.querySelector('select[onchange*="pickEvaColor"]');
    if (sel) { var box = sel.closest('div'); var slot = el('div', 'rb-rg-slot'); box.replaceWith(slot); }
    if (rgOn() && !document.querySelector('.rb-rg-slot')) { var it = [].find.call(document.querySelectorAll('#sec-grip .option-item'), function (o) { return (o.getAttribute('onclick') || '').indexOf("'" + S.gripId + "'") > 0; });
      if (it) it.insertAdjacentElement('afterend', el('div', 'rb-rg-slot')); }
    var slot2 = document.querySelector('.rb-rg-slot');
    if (slot2 && rgOn()) { if (!rgEl) rgBuild(); slot2.appendChild(rgEl); rgRender(); }
    try { rowPlace(); } catch (e) {}
    return r;
  };
  // the photo at the top of Grips: the customer's rings, piece by piece
  var _rgPrev = window.renderGripPreview;
  if (typeof _rgPrev === 'function') window.renderGripPreview = function () {
    var r = _rgPrev.apply(this, arguments);
    var photo = $('grip-photo'), strip = $('grip-photo-cork-strip'), G = rgState();
    if (G && photo && strip) {
      photo.style.display = 'none'; strip.style.display = ''; strip.innerHTML = '';
      var box = el('div', 'rb-rg-prev');
      rgKeys().forEach(function (k) { var row = el('div', 'rb-rg-prow'); row.appendChild(el('div', 'rb-rg-plbl', k[1] + ' · ' + rgLen(G.g[k[0]]).toFixed(2) + ' in'));
        rgPaint(row, G.g[k[0]] || [], Math.min(560, (strip.clientWidth || 600) - 20), 46); box.appendChild(row); });
      strip.appendChild(box);
    }
    return r;
  };
  var _rgOrder = window.buildOrderItem;
  if (typeof _rgOrder === 'function') window.buildOrderItem = function () {
    var it = _rgOrder.apply(this, arguments);
    if (rgOn()) { var sm = rgSummary(); (it.lines || []).forEach(function (l) { if (l.label === 'Grip') l.value = l.value + ' — Rings: ' + sm; }); it.gripRings = JSON.parse(JSON.stringify(S.gripRings)); }
    return it;
  };
  // once the rod's textures are in, the strips look like the real rings
  (function waitKit() { if (!rod || !rod.ringKit) return setTimeout(waitKit, 500);
    rod.ringKit().then(function (ok) { rgReal = !!ok; if (rgOn()) { rgRender(); call('renderGripPreview'); } }); })();

  // ───────────────────────── Blanks: square cards ─────────────────────────
  // The blanks sit in a grid of square cards; the picked blank's lengths and powers open underneath the grid.
  var _blanks = window.renderBlankCards, blOpen = {}, blShow = false;
  window.SFSW_blPick = function (id) { if (id === S.blankId && blShow) { blShow = false; call('renderBlankCards'); return; } blShow = true; if (id === S.blankId) call('renderBlankCards'); else call('pickBlank', id); };
  window.SFSW_blMore = function (id) { blOpen[id] = !blOpen[id]; call('renderBlankCards'); };
  if (typeof _blanks === 'function' && val('BLANKS')) window.renderBlankCards = function () {
    var host = $('blank-cards'); if (!host) return _blanks.apply(this, arguments);
    var B = val('BLANKS') || [], esc = function (t) { return String(t == null ? '' : t); };
    var price = function (b) { return '$' + b.price; };
    var cards = B.map(function (b) {
      var sel = b.id === S.blankId, v = sel ? b.variants[S.variantIdx] : null;
      var tight = (b.madeInUSA ? 1 : 0) + (b.name.length > 16 ? 1 : 0) + (b.name.length > 30 ? 1 : 0);   // fewer description lines when the name or badge takes room
      return '<div role="button" tabindex="0" class="rb-bl rb-t' + tight + (sel ? ' selected' : '') + (blOpen[b.id] ? ' open' : '') + '" data-id="' + b.id + '" onclick="SFSW_blPick(\'' + b.id + '\')">' +
        '<span class="rb-bl-name">' + esc(b.name) + '</span>' +
        (b.madeInUSA ? '<span class="rb-bl-usa">★ Made in USA</span>' : '') +
        (b.desc ? '<span class="rb-bl-desc">' + esc(b.desc) + '</span><button type="button" class="rb-bl-more" onclick="event.stopPropagation();SFSW_blMore(\'' + b.id + '\')">' + (blOpen[b.id] ? 'Show less' : 'Read more') + '</button>' : '') +
        '<span class="rb-bl-foot"><span class="rb-bl-len">' + (v ? esc(v.length) + ' · ' + esc(v.lineWt) : b.variants.length + ' length' + (b.variants.length > 1 ? 's' : '')) + '</span>' +
        '<span class="rb-bl-price">' + price(b) + '</span></span></div>';
    }).join('');
    var sb = B.find(function (b) { return b.id === S.blankId; }), rows = '';
    if (sb && blShow) rows = '<div class="rb-bl-var"><div class="rb-bl-var-h">' + esc(sb.name) + ' · pick the length and power</div>' +
      '<table class="variant-table"><thead><tr><th class="radio-th"></th><th>Length / Line WT</th><th>Lure WT</th><th>Blank WT</th></tr></thead><tbody>' +
      sb.variants.map(function (v, i) { var c = i === S.variantIdx;
        return '<tr class="variant-row ' + (c ? 'checked' : '') + '" onclick="pickVariant(\'' + sb.id + '\',' + i + ',' + (v.adder || 0) + ')"><td class="radio-cell"><span class="radio-dot"></span></td>' +
          '<td>' + esc(v.length) + ' — ' + esc(v.lineWt) + (v.adder ? ' <span class="variant-adder">+$' + v.adder + '</span>' : '') + '</td><td>' + esc(v.lureWt) + '</td><td>' + esc(v.blankWt) + '</td></tr>'; }).join('') +
      '</tbody></table>' + (function () {   // the blank's colors (St. Croix, Judge)
        var L = call('blankColors', sb), cn = call('blankColorName'); if (!L) return '';
        return '<div class="blank-colors"><div class="blank-colors-l">Blank color: <b>' + cn + '</b></div><div class="blank-colors-row">' + L.map(function (c) { return '<button type="button" title="' + c[0] + (c[2] ? ' +$' + c[2] : '') + '" class="' + (cn === c[0] ? 'on' : '') + '" style="background:' + c[1] + '" onclick="event.stopPropagation();pickBlankColor(\'' + c[0] + '\')"></button>'; }).join('') +
          (L.some(function (c) { return c[2]; }) ? '<small class="blank-colors-p">' + L.filter(function (c) { return c[2]; }).map(function (c) { return c[0] + ' +$' + c[2]; }).join(' · ') + '</small>' : '') + '</div>' +
          (cn !== 'Black' && (val('BLANK_COLOR_LEAD') || {})[sb.colors] ? '<div class="blank-colors-note">Colored blanks extend the lead time 3-6 weeks.</div>' : '') + '</div>'; })() + '</div>';
    host.className = 'rb-blanks'; host.innerHTML = '<div class="rb-bl-grid">' + cards + rows + '</div>';
    placeLengths(); moreLinks();
  };
  // "Read more" only where the description is cut off (always on an open card, to close it)
  function moreLinks() { if (!document.querySelector('.rb-bl-grid') || !document.querySelector('.rb-bl-grid').offsetParent) return; [].forEach.call(document.querySelectorAll('.rb-bl'), function (c) {
    var d = c.querySelector('.rb-bl-desc'), m = c.querySelector('.rb-bl-more'); if (!d || !m) return;
    var cut = c.classList.contains('open') || getComputedStyle(d).display === 'none' || d.scrollHeight > d.clientHeight + 2;
    m.style.display = cut ? '' : 'none'; }); }
  // the lengths open right under the row of the picked blank, pointing at it
  function placeLengths() {
    var grid = document.querySelector('.rb-bl-grid'), pan = grid && grid.querySelector('.rb-bl-var'); if (!pan) return;
    var cards = [].slice.call(grid.querySelectorAll('.rb-bl')), i = cards.findIndex(function (c) { return c.classList.contains('selected'); }); if (i < 0) return;
    if (!grid.offsetParent) return;   // step not on screen yet: placed again when it opens
    var cols = cards.filter(function (c) { return c.offsetTop === cards[0].offsetTop; }).length || 1;
    var last = Math.min(cards.length, Math.ceil((i + 1) / cols) * cols) - 1;
    cards[last].insertAdjacentElement('afterend', pan);
    var c = cards[i], gx = grid.getBoundingClientRect().left;
    pan.style.setProperty('--caret', Math.round(c.getBoundingClientRect().left - gx + c.offsetWidth / 2 - 9) + 'px');
  }
  addEventListener('resize', function () { clearTimeout(placeLengths.t); placeLengths.t = setTimeout(function () { placeLengths(); moreLinks(); }, 80); });
  call('renderBlankCards');

  // ───────────────────────── Reel seats: a picture beside each one, like the butt caps ─────────────────────────
  function seatThumb(seat) {
    if (seat.id === S.seatId) { var cur = call('seatPhotoSrc'); if (cur) return cur; }
    var SC = val('SEAT_COLORS') || {}, list = seat.colors && SC[seat.colors];
    if (seat.id === 'alps-mvt' || !list || !list.length) return '../preview/seats/' + seat.id + '.png';
    var slug = fn('slugSeatColor') || function (n) { return String(n).toLowerCase().replace(/\s+/g, '-'); };
    return (seat.colorPhotoPath || '../preview/seats/' + seat.id) + '-' + slug(list[0].name) + '.png';
  }
  var _seats = window.renderSeats;
  if (typeof _seats === 'function' && val('SEATS')) window.renderSeats = function () {
    var host = $('seat-options'); if (!host) return _seats.apply(this, arguments);
    host.innerHTML = val('SEATS').map(function (it) {
      var src = seatThumb(it), sel = it.id === S.seatId;
      return '<div class="option-item has-thumb ' + (sel ? 'selected' : '') + '" onclick="pickSeat(\'' + it.id + '\')">' +
        '<div class="acc-thumb rb-seat-thumb" data-seat="' + it.id + '" onclick="event.stopPropagation();openLightbox(this.querySelector(\'img\').src,\'' + it.name.replace(/'/g, '') + '\')"><img src="' + src + '" alt="' + it.name + '" loading="lazy" onerror="this.parentNode.style.visibility=\'hidden\'"></div>' +
        '<div class="option-item-body"><span class="option-item-name">' + it.name + '</span>' + (it.desc ? '<span class="option-item-desc">' + it.desc + '</span>' : '') + '</div>' +
        '<span class="option-item-price">' + (it.adder === 0 ? 'Included' : '+$' + it.adder) + '</span></div>';
    }).join('');
    placeSeatOpts();
  };
  // the picked seat's colors (and soft-touch option) sit inside that seat's own card
  var seatOpts = null;
  function placeSeatOpts() {
    var card = document.querySelector('#seat-options .option-item.selected'); if (!card) return;
    if (!seatOpts) { seatOpts = el('div', 'rb-seat-opts'); seatOpts.addEventListener('click', function (e) { e.stopPropagation(); });
      [$('seat-color-block'), $('seat-softtouch-wrap')].forEach(function (x) { if (x) seatOpts.appendChild(x); }); }
    var home = card.querySelector('.option-item-body') || card; if (seatOpts.parentNode !== home) home.appendChild(seatOpts);
  }
  // the picked seat's picture follows its color
  var _seatPrev = window.renderSeatPreview;
  if (typeof _seatPrev === 'function') window.renderSeatPreview = function () {
    var r = _seatPrev.apply(this, arguments);
    var t = document.querySelector('.rb-seat-thumb[data-seat="' + S.seatId + '"] img'), src = call('seatPhotoSrc');
    if (t && src && t.getAttribute('src') !== src) { t.parentNode.style.visibility = ''; t.src = src; }
    placeSeatOpts(); return r;
  };
  call('renderSeats');

  // ───────────────────────── Trim rings: tick where they go ─────────────────────────
  // Full grips: one on the fore grip (tap the ring). Split grips: the fore grip (1) and/or between the split grips (2).
  // Each spot holds one kind of ring; the count and price follow from the ticks.
  function isSplitGrip() { var g = call('getGrip'); return !!g && g.style !== 'full'; }
  function seatSpot() { return ((call('getSeat') || {}).id) === 'alps-alum'; }   // the ALPS Trim Ring can also sit between the ALPS Aluminum seat and the grip below it
  function trimLoc() {
    if (!S.trimLoc) { S.trimLoc = { fore: null, split: null }; var q = S.trimRingQty || {};   // from a saved cart item
      Object.keys(q).forEach(function (k) { var n = q[k] || 0; if (n % 2 && !S.trimLoc.fore) S.trimLoc.fore = k; if (n >= 2 && !S.trimLoc.split) S.trimLoc.split = k; }); }
    if (!isSplitGrip()) S.trimLoc.split = null;
    if (!seatSpot()) S.trimLoc.seat = null;
    return S.trimLoc;
  }
  function syncTrimQty() { var TL = trimLoc(), q = S.trimRingQty || (S.trimRingQty = {});
    (val('TRIM_RINGS') || []).forEach(function (t) { q[t.id] = (TL.fore === t.id ? 1 : 0) + (TL.split === t.id ? 2 : 0) + (TL.seat === t.id ? 1 : 0); }); }
  window.SFSW_trim = function (id, spot) { var TL = trimLoc(); TL[spot] = TL[spot] === id ? null : id; syncTrimQty(); call('renderAccessories'); updateAll(); };
  function renderTrims() {
    var host = $('acc-trim-options'), T = val('TRIM_RINGS'), D = val('TRIM_COLOR_DEFS') || {}; if (!host || !T) return;
    var TL = trimLoc(), split = isSplitGrip(); syncTrimQty();
    host.innerHTML = T.map(function (t) {
      var ss = t.id === 'alps-trim' && seatSpot(), many = split || ss, on = TL.fore === t.id || TL.split === t.id || TL.seat === t.id, n = (TL.fore === t.id ? 1 : 0) + (TL.split === t.id ? 2 : 0) + (TL.seat === t.id ? 1 : 0), col = (S.trimRingColor || {})[t.id];
      var sw = (t.colors || []).map(function (cn) { var c = D[cn] || { name: cn, hex: '#666' };
        return '<div class="trim-swatch ' + (col === c.name ? 'active' : '') + '" style="background:' + c.hex + '" title="' + c.name + '" onclick="event.stopPropagation();pickTrimColor(\'' + t.id + '\',\'' + c.name + '\')"></div>'; }).join('');
      var spots = many ? '<div class="rb-trim-spots">' +
          '<button type="button" class="' + (TL.fore === t.id ? 'on' : '') + '" onclick="event.stopPropagation();SFSW_trim(\'' + t.id + '\',\'fore\')"><i></i>Fore grip</button>' +
          (split ? '<button type="button" class="' + (TL.split === t.id ? 'on' : '') + '" onclick="event.stopPropagation();SFSW_trim(\'' + t.id + '\',\'split\')"><i></i>Split grips</button>' : '') +
          (ss ? '<button type="button" class="' + (TL.seat === t.id ? 'on' : '') + '" onclick="event.stopPropagation();SFSW_trim(\'' + t.id + '\',\'seat\')"><i></i>Below the reel seat</button>' : '') + '</div>' : '';
      return '<div class="option-item has-thumb rb-trim ' + (on ? 'selected' : '') + '"' + (many ? '' : ' onclick="SFSW_trim(\'' + t.id + '\',\'fore\')"') + '>' +
        (t.photo ? '<div class="acc-thumb" onclick="event.stopPropagation();openLightbox(\'' + t.photo + '\',\'' + t.name + '\')"><img src="' + t.photo + '" alt="' + t.name + '" loading="lazy"></div>' : '') +
        '<div class="option-item-body"><span class="option-item-name">' + t.name + '</span>' + (t.desc ? '<span class="option-item-desc">' + t.desc + '</span>' : '') +
        '<div class="rb-trim-opts" onclick="event.stopPropagation()">' + spots + (sw ? '<div class="trim-color-row">' + sw + '</div><div class="trim-color-name">Color: ' + (col || '—') + '</div>' : '') + '</div></div>' +
        '<span class="option-item-price">' + (n ? '+$' + n * t.adder : '+$' + t.adder + (many ? ' each' : '')) + '</span></div>';
    }).join('');
  }
  var _acc = window.renderAccessories;
  if (typeof _acc === 'function') window.renderAccessories = function () { var r = _acc.apply(this, arguments); renderTrims(); return r; };
  var _gwr = window.renderGuideWraps; if (typeof _gwr === 'function') window.renderGuideWraps = function () { var r = _gwr.apply(this, arguments); try { gwSync(); } catch (e) {} return r; };
  var _seats2 = window.renderSeats;   // the ALPS Aluminum seat brings the 'below the reel seat' spot for the ALPS Trim Ring
  if (typeof _seats2 === 'function') window.renderSeats = function () { var r = _seats2.apply(this, arguments); var had = S.trimLoc && S.trimLoc.seat; trimLoc(); syncTrimQty(); renderTrims(); if (had && !S.trimLoc.seat) updateAll(); return r; };
  var _grips2 = window.renderGrips;   // full grips can't have the split rings
  if (typeof _grips2 === 'function') window.renderGrips = function () { var r = _grips2.apply(this, arguments); var had = S.trimLoc && S.trimLoc.split; trimLoc(); syncTrimQty(); renderTrims(); if (had && !S.trimLoc.split) updateAll(); return r; };
  renderTrims();

  // ───────────────────────── Guides: compact ring picker ─────────────────────────
  // Each frame is a row of small ring cards (name + price). The picked ring's details open under its frame:
  // what it is, frame color (titanium comes in silver only) and the tip upgrades it allows.
  var TIP_NAMES = { sic: 'SiC', titaniumSic: 'Titanium SiC', torzite: 'Titanium Torzite', titTorzite: 'Titanium Torzite' };
  var _guides = window.renderGuides;
  if (typeof _guides === 'function' && val('GUIDES')) window.renderGuides = function () {
    var host = $('guide-groups'); if (!host) return _guides.apply(this, arguments);
    var fee = val('TIP_UPGRADE_FEES') || {}, money = function (n) { return n ? '+$' + n : 'Included'; };
    host.innerHTML = val('GUIDES').map(function (g) {
      var picked = g.items.find(function (it) { return it.id === S.guideId; });
      var cards = g.items.map(function (it) {
        return '<button type="button" class="rb-gd' + (it.id === S.guideId ? ' selected' : '') + '" onclick="pickGuide(\'' + it.id + '\')">' +
          '<span class="rb-gd-name">' + it.name + '</span><span class="rb-gd-price">' + money(it.adder) + '</span></button>'; }).join('');
      var det = '';
      if (picked) {
        var cols = call('guideColorList') || [], ups = call('tipUpgradeEligibleOptions') || [];
        var ci = Math.min(S.guideColorIdx || 0, Math.max(0, cols.length - 1));
        var colorHtml = cols.length > 1
          ? '<div class="rb-gd-row"><span class="rb-gd-k">Frame color</span><span class="rb-gd-sw">' + cols.map(function (c, i) {
              return '<button type="button" title="' + c.name + '" class="' + (i === ci ? 'on' : '') + '" style="background:' + c.hex + '" onclick="pickGuideColor(' + i + ')"></button>'; }).join('') +
              '</span><span class="rb-gd-v">' + cols[ci].name + '</span></div>'
          : (cols.length === 1 ? '<div class="rb-gd-row"><span class="rb-gd-k">Frame color</span><span class="rb-gd-sw"><button type="button" class="on" style="background:' + cols[0].hex + '"></button></span><span class="rb-gd-v">' + cols[0].name + ' only' + '</span></div>' : '');
        var tipHtml = ups.length ? '<div class="rb-gd-row"><span class="rb-gd-k">Upgrade the tip</span><span class="rb-gd-tips">' + ups.slice().sort(function (a, b) { return (fee[a] || 0) - (fee[b] || 0); }).map(function (k) {
            return '<button type="button" class="' + (S.tipUpgrade === k ? 'on' : '') + '" onclick="pickTipUpgrade(event,\'' + k + '\')"><span class="rb-gd-box"></span>' + TIP_NAMES[k] + ' <b>+$' + fee[k] + '</b></button>'; }).join('') + '</span></div>' : '';
        det = '<div class="rb-gd-det"><div class="rb-gd-det-h">' + picked.name + ' <span>' + money(picked.adder) + '</span></div>' +
          (picked.desc ? '<div class="rb-gd-desc">' + picked.desc + '</div>' : '') + colorHtml + tipHtml + '</div>';
      }
      return '<div class="rb-gd-group"><div class="rb-gd-head"><b>' + g.group + '</b>' + (g.desc ? '<span>' + g.desc + '</span>' : '') + '</div>' +
        '<div class="rb-gd-grid">' + cards + '</div>' + det + '</div>';
    }).join('');
  };
  var _gPrev = window.renderGuidePreview;
  if (typeof _gPrev === 'function') window.renderGuidePreview = function () { var r = _gPrev.apply(this, arguments); call('renderGuides'); return r; };
  call('renderGuides');

  // a refresh keeps their build (wrap, trims, guide wraps, everything): saved as they go, read back by the page before it draws
  var DRAFT = 'sfswDraft:' + location.pathname, draftT = null, draftOk = false;
  function draftSave() { if (!draftOk) return; clearTimeout(draftT); draftT = setTimeout(function () { try { var o = JSON.parse(JSON.stringify(S)); o.bcOpen = false; o.__step = cur; o.__at = Date.now(); localStorage.setItem(DRAFT, JSON.stringify(o)); } catch (e) {} }, 400); }
  (function () { var ob = document.getElementById('order-btn'); if (ob) ob.addEventListener('click', function () { if (wrapReady()) try { localStorage.removeItem(DRAFT); draftOk = false; } catch (e) {} }); })();   // in the cart now: the next visit starts fresh
  var st0 = typeof S.__step === 'number' ? S.__step : 0; delete S.__step; delete S.__at;
  go(st0, false); draftOk = true;
  window.updateAll();
})();
