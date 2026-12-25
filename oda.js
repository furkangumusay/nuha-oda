(() => {
  const sahne = document.getElementById('sahne'), tuval = document.getElementById('tuval'), ipucu = document.getElementById('ipucu');
  const dugmeler = [...document.querySelectorAll('[data-durak]')];
  const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Karşılaştırma çizgisi 360 görünümden bağımsız çalışır
  const kiyas = document.getElementById('kiyas'), sur = kiyas.querySelector('input');
  sur.addEventListener('input', () => kiyas.style.setProperty('--k', sur.value + '%'));

  // yaw 0 makam duvarına, 180 kapıya bakar
  const BASLA = { giris: [-12, -6], oturma: [8, -8], makam: [180, -8], cekim: [0, -8], tavan: [0, 38] };
  const gl = tuval.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) { ipucu.textContent = 'Bu tarayıcı 360 derece görünümü açamıyor. Aşağıdaki görsellere bakabilirsiniz.'; document.querySelector('.duraklar').hidden = true; return; }

  const golge = (tur, kod) => { const g = gl.createShader(tur); gl.shaderSource(g, kod); gl.compileShader(g); return g; };
  const p = gl.createProgram();
  gl.attachShader(p, golge(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(p, golge(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 v;uniform sampler2D r;uniform vec2 b,o;
    void main(){vec3 d=normalize(vec3(v*o,1.));float c=cos(b.y),s=sin(b.y);d=vec3(d.x,c*d.y+s*d.z,c*d.z-s*d.y);
    float y=atan(d.x,d.z)+b.x;gl_FragColor=texture2D(r,vec2(fract(y/6.2831853+.5),.5-asin(clamp(d.y,-1.,1.))/3.14159265));}`));
  gl.linkProgram(p); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const yer = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(yer); gl.vertexAttribPointer(yer, 2, gl.FLOAT, false, 0, 0);
  const uB = gl.getUniformLocation(p, 'b'), uO = gl.getUniformLocation(p, 'o'), RAD = Math.PI / 180;

  let yaw = BASLA.giris[0], egim = BASLA.giris[1], aci = 75, hizX = 0, hizY = 0, bekliyor = false, dokundu = false, sonIstek = 0, etkin = null;
  const dokular = {};
  function ciz() {
    bekliyor = false;
    const o = Math.min(devicePixelRatio || 1, 2), g = Math.round(sahne.clientWidth * o), y = Math.round(sahne.clientHeight * o);
    if (tuval.width !== g || tuval.height !== y) { tuval.width = g; tuval.height = y; }
    gl.viewport(0, 0, g, y);
    // dar ekranda dikey açı sabit kalır, geniş ekranda yatay açı sınırlanır
    const t = Math.tan(aci * RAD / 2), oran = g / y, dik = oran > 1.45 ? t * 1.45 / oran : t;
    gl.uniform2f(uO, dik * oran, dik); gl.uniform2f(uB, yaw * RAD, egim * RAD);
    gl.bindTexture(gl.TEXTURE_2D, etkin); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (Math.abs(hizX) + Math.abs(hizY) > .02) { don(hizX, hizY); hizX *= .93; hizY *= .93; }
  }
  const iste = () => { if (!bekliyor) { bekliyor = true; requestAnimationFrame(ciz); } };
  function don(x, y) { yaw = (yaw + x + 540) % 360 - 180; egim = Math.max(-75, Math.min(75, egim + y)); iste(); }

  const enCok = gl.getParameter(gl.MAX_TEXTURE_SIZE), nokta = innerWidth * (devicePixelRatio || 1);
  const boy = nokta > 900 && enCok >= 4096 ? 4096 : 2048;
  // büyük ekranda önce 4096 açılır, 8192 hazır olunca yerine geçer
  const keskin = enCok >= 8192 && Math.min(innerWidth, innerHeight) >= 600 && nokta > 1000 && !navigator.connection?.saveData;
  const yukle = (ad, b = boy) => dokular[ad + b] ||= (async () => {
    const im = new Image(); im.src = `gorsel/360-${ad}-${b}.jpg`;
    // görüntü ekranı bekletmeden çözülür
    try { await im.decode(); } catch (h) { delete dokular[ad + b]; throw h; }
    const d = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, d);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return d;
  })();
  async function git(ad) {
    const n = ++sonIstek;
    dugmeler.forEach(b => b.setAttribute('aria-pressed', b.dataset.durak === ad));
    if (!dokundu || n > 1) ipucu.textContent = 'Görünüm yükleniyor';
    try {
      const d = await yukle(ad); if (n !== sonIstek) return;
      etkin = d; [yaw, egim] = BASLA[ad]; hizX = hizY = 0;
      iste(); tuval.classList.add('hazir'); ipucu.textContent = 'Çevreye bakmak için sürükleyin';
      if (keskin) yukle(ad, 8192).then(d8 => {
        if (n !== sonIstek) return;
        etkin = d8; iste();
        // bellekte tek büyük görüntü kalır
        for (const k of Object.keys(dokular)) if (k.endsWith('8192') && k !== ad + 8192) { dokular[k].then(x => gl.deleteTexture(x), () => {}); delete dokular[k]; }
      }, () => {});
    } catch { if (n === sonIstek) ipucu.textContent = 'Görünüm yüklenemedi. Bağlantınızı kontrol edip düğmeye yeniden basın.'; }
  }
  dugmeler.forEach(b => b.addEventListener('click', () => git(b.dataset.durak)));

  const parmak = new Map(); let ara = 0;
  sahne.addEventListener('pointerdown', e => { parmak.set(e.pointerId, [e.clientX, e.clientY]); sahne.setPointerCapture(e.pointerId); hizX = hizY = 0; dokundu = true; });
  sahne.addEventListener('pointermove', e => {
    const once = parmak.get(e.pointerId); if (!once) return;
    const x = e.clientX - once[0], y = e.clientY - once[1]; parmak.set(e.pointerId, [e.clientX, e.clientY]);
    if (parmak.size === 2) { const [a, b] = [...parmak.values()], u = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ara) yakinlas((ara - u) * .15); ara = u; return; }
    const k = aci / sahne.clientHeight * 1.1; hizX = azHareket ? 0 : -x * k * .6; hizY = azHareket || e.pointerType === 'touch' ? 0 : y * k * .6;
    don(-x * k, y * k);
  });
  const birak = e => { parmak.delete(e.pointerId); ara = 0; iste(); };
  sahne.addEventListener('pointerup', birak); sahne.addEventListener('pointercancel', birak);
  function yakinlas(d) { aci = Math.max(40, Math.min(90, aci + d)); iste(); }
  sahne.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); yakinlas(e.deltaY * .1); } }, { passive: false });
  sahne.addEventListener('dragstart', e => e.preventDefault());
  sahne.addEventListener('keydown', e => {
    const t = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key];
    if (t) { e.preventDefault(); don(...t); } else if (e.key === '+') yakinlas(-6); else if (e.key === '-') yakinlas(6);
  });
  new ResizeObserver(iste).observe(sahne);
  git('giris');
})();
