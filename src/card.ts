// Markup of the exercise card, shared by the overlay (index.html) and the settings preview (settings.html).

const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
  <filter id="ink" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".055" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.4" xChannelSelector="R" yChannelSelector="G"/></filter>
  <symbol id="K" viewBox="0 0 60 72"><g class="g" stroke-width="7.5" stroke-linejoin="miter"><path d="M20 4V68M6 4H34M6 68H34M47 4L21 36M36 4H58M24.5 32L49 68M38 68H60"/></g></symbol>
  <mask id="mc" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect width="100" height="100" fill="#fff"/><use href="#K" x="21" y="18" width="46" height="55" style="--kc:#000;color:#000"/></mask>
  <symbol id="C" viewBox="0 0 100 100">
   <rect class="sh" x="14" y="14" width="80" height="80" stroke-width="3"/>
   <g filter="url(#ink)" transform="rotate(-3 46 46)"><rect class="bk" x="5" y="5" width="82" height="82" mask="url(#mc)"/></g>
   <circle class="bk" cx="93" cy="8" r="2.4"/><circle class="bk" cx="97" cy="16" r="1.4"/><circle class="bk" cx="6" cy="96" r="1.6"/>
  </symbol>
  <symbol id="ok" viewBox="0 0 20 20"><path d="M3 11l5 5L17 4"/></symbol>
  <symbol id="no" viewBox="0 0 20 20"><path d="M4 4l12 12M16 4L4 16"/></symbol>
</defs></svg>`;

const INNER = `<div class="rule"></div>
  <p class="tag" id="ptag"></p>
  <svg class="logo card-logo" width="44" height="44" viewBox="0 0 100 100" role="img" aria-label="Logo de tekla"><use href="#C"/></svg>
  <div class="slide" id="slide">
    <h2 id="ptitle"></h2>
    <div class="kbd" id="pkbd" aria-hidden="true"></div>
    <p class="body" id="pbody"></p>
    <p class="scoach" id="pcoach"><svg class="mk off" id="pmk" viewBox="0 0 20 20" aria-hidden="true"><use id="pmku" href="#ok"/></svg><span id="pct"></span></p>
    <p class="hint" id="phint"><kbd>Enter</kbd> seguir<span id="phb"> &nbsp;·&nbsp; <kbd>←</kbd> volver</span></p>
  </div>
  <div class="ex" id="ex">
    <p class="task" id="task"></p>
    <p class="txt" id="text"></p>
    <div class="vimbox" id="vbox">
      <div class="nv" role="group" aria-label="Buffer de Vim simulado">
        <div class="nvtab"><b id="vfile"></b></div>
        <div class="buf" id="vbuf"></div>
        <div class="stl"><span class="mode" id="vmode"></span><span class="sf" id="vsfile"></span><span class="sp" id="vpos"></span></div>
      </div>
      <div class="cmd"><span class="ks" id="vkeys" aria-label="Teclas usadas"></span><span class="ct" id="vcount"></span></div>
    </div>
    <div class="coach"><span class="l l1"><svg class="mk off" id="mk" viewBox="0 0 20 20" aria-hidden="true"><use id="mku" href="#ok"/></svg><span id="l1"></span></span><span class="l l2" id="l2"></span></div>
    <div class="kbd exk" id="exk" aria-hidden="true" hidden></div>
  </div>
  <div class="prog" id="pprog"></div>
  <span class="tm" id="tm"></span>
  <button class="post" id="postpone" type="button"></button>
  <p class="sr" id="sr" role="status" aria-live="polite"></p>`;

/** Fills `card` with the card's contents and adds the shared SVG definitions to the page. */
export function mountCard(card: HTMLElement) {
  document.body.insertAdjacentHTML("afterbegin", DEFS);
  card.innerHTML = INNER;
}
