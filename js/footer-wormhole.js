/* =====================================================================
   NAMIKAZE footer · wormhole cursor
   WebGL paints the card's ember glow and the giant wordmark. Hovering the
   wordmark opens a wormhole at the pointer: letters near it are twisted and
   pinched into the throat, fragments are stripped off and spiral in, and the
   part of the word it passes over is eaten, then slowly re-forms.
   The <h2> stays in the DOM for screen readers and as the no-WebGL fallback.
   ===================================================================== */
(function () {
  'use strict';

  var card = document.querySelector('[data-wormhole-card]');
  if (!card) return;
  var zone = card.querySelector('[data-wormhole]');
  var title = zone && zone.querySelector('.nk-word__text');
  var glCanvas = card.querySelector('.nk-canvas');
  var fxCanvas = card.querySelector('.nk-debris');
  if (!zone || !title || !glCanvas || !fxCanvas) return;

  var WORD = (title.textContent || '').trim() || 'NAMIKAZE';
  var FAMILY = '"Open Sans", Arial, sans-serif';   // the site's typeface
  var WEIGHT = 600, TRACK = -0.025;                 // matches the site's headings
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var noHover = window.matchMedia('(hover: none)');

  var gl = glCanvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false });
  var fx = fxCanvas.getContext('2d');
  if (!gl || !fx) return;

  /* ---------- shaders ---------- */
  var VERT = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    'precision highp float;',
    'varying vec2 vUv;',
    'uniform sampler2D uText;uniform sampler2D uBlur;uniform sampler2D uTrail;',
    'uniform vec2 uRes;uniform vec2 uMouse;uniform vec4 uBox;',
    'uniform float uStr;uniform float uTime;uniform float uR;',
    'vec2 rot(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}',
    'float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}',
    // letters: crisp at the top of the caps, melting into blur toward the bottom; minus what the wormhole ate
    'float ink(vec2 uv){',
    '  float by=clamp((uv.y-uBox.y)/(uBox.w-uBox.y),0.,1.);',
    '  float soft=smoothstep(.95,.0,by);',
    '  float m=mix(texture2D(uText,uv).a,texture2D(uBlur,uv).a,soft*.9);',
    '  float eaten=smoothstep(.07,.65,texture2D(uTrail,uv).r);',
    '  return m*(1.-eaten);',
    '}',
    'void main(){',
    '  vec2 px=vUv*uRes;',
    '  vec2 d=px-uMouse;',
    '  float r=length(d);',
    '  float k=clamp(1.-r/uR,0.,1.);',
    '  float k2=k*k;',
    '  vec2 dir=r>.001?d/r:vec2(1.,0.);',
    // twist grows toward the throat; sample from farther out so the word is pinched inward
    '  float ang=uStr*(k2*4.4+k2*k2*6.);',
    '  float rs=r+uStr*uR*.62*pow(k,1.5);',
    '  float m=ink((uMouse+rot(dir,ang)*rs)/uRes)*.4;',
    '  for(int i=1;i<4;i++){',
    '    float fi=float(i);',
    '    m+=ink((uMouse+rot(dir,ang+fi*.09*uStr*k)*(rs+fi*uR*.012*uStr*k))/uRes)*.2;',
    '  }',
    // card: the header's #1c1c1c lit by a soft white haze from the bottom-right (same recipe as the CSS fallback)
    '  vec2 asp=vec2(uRes.x/uRes.y,1.);',
    '  float gd=length((vUv-vec2(.97,-.2))*asp);',
    '  vec3 col=vec3(.11);',
    '  col=mix(col,vec3(.145),smoothstep(1.7,.45,gd));',
    '  col=mix(col,vec3(.26),smoothstep(1.05,.05,gd)*.9);',
    '  col=mix(col,vec3(.45),smoothstep(.55,.0,gd)*.8);',
    '  col*=1.-.6*uStr*exp(-r/(uR*.42));',
    // wordmark in the site ink (#f0f0ee): faint on the dark side, brighter in the haze, hot near the throat
    '  float gt=smoothstep(1.75,.25,gd);',
    '  vec3 tc=vec3(.941,.941,.933);',
    '  float ta=m*mix(.09,.4,gt)*(1.+1.8*uStr*k2);',
    '  col=mix(col,tc,clamp(ta,0.,1.));',
    // accretion ring, halo and event horizon
    '  float ringR=max(uR*.2*uStr,.5);',
    '  float a=atan(d.y,d.x);',
    '  float ring=exp(-pow((r-ringR)/(uR*.032),2.));',
    '  ring*=.62+.38*sin(a*3.+uTime*5.5-r*.035);',
    '  float halo=exp(-max(r-ringR,0.)/(uR*.16));',
    '  col+=vec3(.941,.941,.933)*(ring*.9+halo*.3)*uStr;',
    '  float hole=1.-smoothstep(ringR*.7,ringR*.93,r);',
    '  col=mix(col,vec3(.02),hole*smoothstep(.03,.25,uStr));',
    '  col+=(hash(gl_FragCoord.xy+fract(uTime))-.5)*(1.6/255.);',
    '  gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  var vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;
  var prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var U = {};
  ['uText', 'uBlur', 'uTrail', 'uRes', 'uMouse', 'uBox', 'uStr', 'uTime', 'uR'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  function makeTex(unit) {
    var t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  var texText = makeTex(0), texBlur = makeTex(1), texTrail = makeTex(2);
  gl.uniform1i(U.uText, 0); gl.uniform1i(U.uBlur, 1); gl.uniform1i(U.uTrail, 2);
  function upload(unit, tex, source) {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  /* ---------- layout + textures ---------- */
  var textCanvas = document.createElement('canvas'), tctx = textCanvas.getContext('2d');
  var blurCanvas = document.createElement('canvas'), bctx = blurCanvas.getContext('2d');
  var trailCanvas = document.createElement('canvas'), rctx = trailCanvas.getContext('2d');
  var TRAIL = 0.25;                       // trail map resolution, relative to CSS px
  var dpr = 1, cssW = 0, cssH = 0, R = 140, capH = 100;
  var inkMap = null, mapW = 0, mapH = 0, MAP = 0.2;
  var built = false, lastW = -1;

  function layout() {
    var cs = getComputedStyle(zone);
    var padL = parseFloat(cs.paddingLeft) || 0, padR = parseFloat(cs.paddingRight) || 0;
    var avail = zone.clientWidth - padL - padR;
    tctx.font = WEIGHT + ' 100px ' + FAMILY;
    tctx.letterSpacing = (TRACK * 100) + 'px';
    var m = tctx.measureText(WORD);
    var inkW = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    var size = 100 * avail / inkW;
    capH = m.actualBoundingBoxAscent * size / 100;
    var gapTop = Math.max(capH * 0.55, 40), padBottom = Math.max(16, avail * 0.02);
    zone.style.height = Math.round(gapTop + capH + padBottom) + 'px';
    title.style.fontSize = size + 'px';
    R = Math.max(96, Math.min(250, capH * 1.25));

    cssW = card.clientWidth; cssH = card.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var maxPx = 3.4e6;                    // keep the full-card shader affordable on big/retina screens
    if (cssW * cssH * dpr * dpr > maxPx) dpr = Math.sqrt(maxPx / (cssW * cssH));
    var W = Math.round(cssW * dpr), H = Math.round(cssH * dpr);
    glCanvas.width = fxCanvas.width = textCanvas.width = W;
    glCanvas.height = fxCanvas.height = textCanvas.height = H;

    var cardTop = card.getBoundingClientRect().top, zoneTop = zone.getBoundingClientRect().top - cardTop;
    var baseline = zoneTop + gapTop + capH;
    var x = zone.offsetLeft + padL + m.actualBoundingBoxLeft * size / 100;
    tctx.clearRect(0, 0, W, H);
    tctx.fillStyle = '#fff';
    tctx.font = WEIGHT + ' ' + (size * dpr) + 'px ' + FAMILY;
    tctx.letterSpacing = (TRACK * size * dpr) + 'px';
    tctx.textBaseline = 'alphabetic';
    tctx.fillText(WORD, x * dpr, baseline * dpr);

    // soft copy for the melting lower half of the letters
    blurCanvas.width = Math.ceil(W / 2); blurCanvas.height = Math.ceil(H / 2);
    var blurPx = capH * 0.075;
    if (typeof bctx.filter === 'string') {
      bctx.filter = 'blur(' + blurPx.toFixed(1) + 'px)';
      bctx.drawImage(textCanvas, 0, 0, blurCanvas.width, blurCanvas.height);
      bctx.filter = 'none';
    } else {
      var tiny = document.createElement('canvas');
      tiny.width = Math.max(1, Math.round(W / 14)); tiny.height = Math.max(1, Math.round(H / 14));
      var tc = tiny.getContext('2d'); tc.imageSmoothingQuality = 'high';
      tc.drawImage(textCanvas, 0, 0, tiny.width, tiny.height);
      bctx.imageSmoothingQuality = 'high';
      bctx.drawImage(tiny, 0, 0, blurCanvas.width, blurCanvas.height);
    }

    // low-res ink map so debris only spawns where there are letters
    mapW = Math.max(1, Math.round(cssW * MAP)); mapH = Math.max(1, Math.round(cssH * MAP));
    var mc = document.createElement('canvas'); mc.width = mapW; mc.height = mapH;
    var mctx = mc.getContext('2d', { willReadFrequently: true });
    mctx.drawImage(textCanvas, 0, 0, mapW, mapH);
    var data = mctx.getImageData(0, 0, mapW, mapH).data;
    inkMap = new Uint8Array(mapW * mapH);
    for (var i = 0; i < inkMap.length; i++) inkMap[i] = data[i * 4 + 3];

    trailCanvas.width = Math.max(1, Math.round(cssW * TRAIL)); trailCanvas.height = Math.max(1, Math.round(cssH * TRAIL));
    rctx.fillStyle = '#000'; rctx.fillRect(0, 0, trailCanvas.width, trailCanvas.height);

    upload(0, texText, textCanvas);
    upload(1, texBlur, blurCanvas);
    upload(2, texTrail, trailCanvas);
    gl.viewport(0, 0, W, H);
    gl.uniform2f(U.uRes, W, H);
    gl.uniform4f(U.uBox, padL / cssW, 1 - baseline / cssH, (cssW - padR) / cssW, 1 - (baseline - capH) / cssH);
    gl.uniform1f(U.uR, R * dpr);
    built = true; lastW = cssW;
  }

  function inkAt(x, y) {
    var mx = Math.round(x * MAP), my = Math.round(y * MAP);
    if (mx < 0 || my < 0 || mx >= mapW || my >= mapH) return 0;
    return inkMap[my * mapW + mx] / 255;
  }

  /* ---------- state ---------- */
  var tgt = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  var hovering = false, str = 0, time = 0, last = 0, running = false, lastActive = -10;
  var decayAcc = 0, spawnAcc = 0, particles = [];

  function updateTrail(dt) {
    // fixed 30 Hz decay steps so 8-bit rounding can't freeze the healing on high-refresh screens
    decayAcc += dt;
    rctx.globalCompositeOperation = 'source-over';
    while (decayAcc >= 1 / 30) {
      decayAcc -= 1 / 30;
      rctx.fillStyle = 'rgba(0,0,0,0.038)';
      rctx.fillRect(0, 0, trailCanvas.width, trailCanvas.height);
    }
    if (str > 0.05) {
      var x = cur.x * TRAIL, y = cur.y * TRAIL, rad = R * 0.44 * str * TRAIL;
      var a = Math.min(1, dt * 12) * str;
      var g = rctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, 'rgba(255,0,0,' + a + ')');
      g.addColorStop(0.55, 'rgba(255,0,0,' + (a * 0.75) + ')');
      g.addColorStop(1, 'rgba(255,0,0,0)');
      rctx.globalCompositeOperation = 'lighter';
      rctx.fillStyle = g; rctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      rctx.globalCompositeOperation = 'source-over';
    }
    upload(2, texTrail, trailCanvas);
  }

  function updateParticles(dt, speed) {
    if (hovering && str > 0.2 && inkMap) {
      spawnAcc = Math.min(spawnAcc + dt * str * (60 + Math.min(speed, 2400) * 0.1), 4);
      while (spawnAcc >= 1 && particles.length < 260) {
        spawnAcc -= 1;
        for (var tries = 0; tries < 5; tries++) {
          var th = Math.random() * Math.PI * 2, rho = R * (0.48 + Math.random() * 0.7);
          if (inkAt(cur.x + Math.cos(th) * rho, cur.y + Math.sin(th) * rho) > 0.45) {
            particles.push({ th: th, rho: rho, life: 0, size: 0.7 + Math.random() * 1.7, warm: Math.random() });
            break;
          }
        }
      }
    }
    var rEnd = R * 0.19 * Math.max(str, 0.35);
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.w = 2.3 * Math.pow(R / p.rho, 1.35);
      p.th += p.w * dt;
      p.rho -= dt * R * (0.3 + 0.6 * Math.pow(R * 0.3 / p.rho, 1.2)) * (hovering ? 0.45 + 0.55 * str : 2.6);
      p.life += dt;
      if (p.rho < rEnd || p.life > 3) particles.splice(i, 1);
    }
  }

  function drawParticles() {
    fx.setTransform(1, 0, 0, 1, 0, 0);
    fx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    if (!particles.length) return;
    fx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fx.globalCompositeOperation = 'lighter';
    fx.lineCap = 'round';
    var rEnd = R * 0.19 * Math.max(str, 0.35);
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var hx = cur.x + Math.cos(p.th) * p.rho, hy = cur.y + Math.sin(p.th) * p.rho;
      var tail = p.th - Math.min(0.5, p.w * 0.045);
      var tx = cur.x + Math.cos(tail) * (p.rho + 3), ty = cur.y + Math.sin(tail) * (p.rho + 3);
      var fade = Math.min(1, p.life / 0.18) * Math.min(1, Math.max(0, (p.rho - rEnd) / (rEnd * 1.4))) * Math.min(1, str * 2.2);
      var v = Math.round(170 + 70 * p.warm);   // ink to mid-grey, like the site's #f0f0ee / #888
      fx.strokeStyle = 'rgba(' + v + ',' + v + ',' + (v - 2) + ',' + (0.8 * fade).toFixed(3) + ')';
      fx.lineWidth = p.size;
      fx.beginPath(); fx.moveTo(tx, ty); fx.lineTo(hx, hy); fx.stroke();
    }
    fx.globalCompositeOperation = 'source-over';
  }

  function render() {
    gl.uniform2f(U.uMouse, cur.x * dpr, (cssH - cur.y) * dpr);
    gl.uniform1f(U.uStr, str);
    gl.uniform1f(U.uTime, time);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    drawParticles();
  }

  function tick(now) {
    var dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now; time += dt;
    var px = cur.x, py = cur.y;
    var follow = 1 - Math.exp(-dt * 14);
    cur.x += (tgt.x - cur.x) * follow; cur.y += (tgt.y - cur.y) * follow;
    var speed = Math.sqrt((cur.x - px) * (cur.x - px) + (cur.y - py) * (cur.y - py)) / dt;
    str += ((hovering ? 1 : 0) - str) * (1 - Math.exp(-dt * (hovering ? 6 : 3.4)));
    if (str > 0.01) lastActive = time;
    updateTrail(dt);
    updateParticles(dt, speed);
    render();
    if (hovering || time - lastActive < 3.8 || particles.length) requestAnimationFrame(tick);
    else { running = false; str = 0; render(); }
  }

  function start() {
    if (running || !built || reduceMotion.matches) return;
    running = true; last = performance.now();
    requestAnimationFrame(tick);
  }

  /* ---------- pointer ---------- */
  function local(e) {
    var r = card.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function aim(e, snap) {
    var p = local(e);
    tgt.x = p.x; tgt.y = p.y;
    if (snap) { cur.x = p.x; cur.y = p.y; }
  }
  function setHover(on) {
    hovering = on;
    // the site-wide Billie Jean floor tile would sit on top of the wormhole
    document.body.classList.toggle('is-wormholing', on);
    if (!on) { tgt.x = cur.x; tgt.y = cur.y; }   // collapse in place
  }
  zone.addEventListener('pointerenter', function (e) {
    if (e.pointerType !== 'mouse') return;
    aim(e, str < 0.05); setHover(true); start();
  });
  zone.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'mouse' || hovering) { aim(e, false); if (e.pointerType === 'mouse' && !hovering) setHover(true); start(); }
  });
  zone.addEventListener('pointerleave', function () { setHover(false); });
  zone.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse') return;
    aim(e, true); setHover(true); start();
  });
  ['pointerup', 'pointercancel'].forEach(function (t) {
    zone.addEventListener(t, function (e) { if (e.pointerType !== 'mouse') setHover(false); });
  });

  /* ---------- one-time pass on touch screens, so the effect is discoverable ---------- */
  var demoDone = false;
  function demo() {
    if (demoDone || reduceMotion.matches || !noHover.matches) return;
    demoDone = true;
    var zr = zone.getBoundingClientRect(), cr = card.getBoundingClientRect();
    var y0 = zr.bottom - cr.top - capH * 0.6, x0 = zr.left - cr.left, w = zr.width;
    var t0 = performance.now(), D = 2600;
    cur.x = tgt.x = x0 + w * 0.12; cur.y = tgt.y = y0;
    hovering = true; start();   // no setHover: a touch demo shouldn't toggle the floor tile
    (function step(now) {
      var k = Math.min(1, (now - t0) / D);
      tgt.x = x0 + w * (0.12 + 0.76 * k);
      tgt.y = y0 + Math.sin(k * Math.PI * 2) * capH * 0.25;
      if (k < 1) requestAnimationFrame(step); else setHover(false);
    })(t0);
  }

  /* ---------- boot ---------- */
  function boot() {
    layout();
    card.classList.add('is-live');
    render();
  }
  var fontReady = (document.fonts && document.fonts.load) ? document.fonts.load(WEIGHT + ' 100px "Open Sans"').catch(function () {}) : Promise.resolve();
  var booted = false;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      if (!booted) { booted = true; fontReady.then(function () { boot(); if (en.intersectionRatio > 0.4) demo(); }); }
      else if (en.intersectionRatio > 0.4) demo();
    });
  }, { rootMargin: '300px 0px', threshold: [0, 0.45] });
  io.observe(card);

  var resizeTimer = null;
  if ('ResizeObserver' in window) {
    new ResizeObserver(function () {
      if (!built || card.clientWidth === lastW) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { layout(); render(); }, 120);
    }).observe(card);
  }
  glCanvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); card.classList.remove('is-live'); });
})();
