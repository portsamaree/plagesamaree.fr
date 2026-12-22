// La houle de ce matin sur toute la côte. Une journée, une matinée, pas de zoom : la suite est dans l'appli.
(async () => {
  const boite = document.querySelector('.matin'); if (!boite) return;
  const toile = boite.querySelector('canvas'), heure = boite.querySelector('output'), bouton = boite.querySelector('button');
  const aujourdhui = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(new Date());
  const O = -5.9, E = 2.9, S = 43.25, N = 51.25;
  const gonfle = async t => new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(t), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  let d, gl;
  try {
    const r = await fetch('/houle-matin.json', { cache: 'no-cache' }); if (!r.ok) return; d = await r.json();
    if (d.jour !== aujourdhui()) return;
    gl = toile.getContext('webgl2', { alpha: false, antialias: false }); if (!gl) return;
    const VS = `#version 300 es
in vec2 p;out vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}`;
    const FS = `#version 300 es
precision highp float;precision highp sampler2DArray;
in vec2 uv;out vec4 sortie;
uniform sampler2DArray hs,ph;uniform vec4 cadre,gH,gP,famille[2],reglage[2];uniform vec2 heures;uniform float part,onde;
float lire(sampler2DArray t,float couche,vec2 g){ivec2 n=textureSize(t,0).xy,b=ivec2(floor(g));vec2 f=g-vec2(b);float v=0.,w=0.;
 for(int k=0;k<4;k++){ivec2 q=b+ivec2(k&1,k>>1);if(q.x<0||q.y<0||q.x>=n.x||q.y>=n.y)continue;float z=texelFetch(t,ivec3(q,int(couche)),0).r;if(z<0.)continue;
  float c=((k&1)==1?f.x:1.-f.x)*((k>>1)==1?f.y:1.-f.y);v+=c*z;w+=c;}return w>.001?v/w:-1.;}
vec3 classe(float h){vec3 v=vec3(.482,.784,.424),b=vec3(.243,.557,.871),o=vec3(.949,.6,.29),r=vec3(.898,.325,.239),m=vec3(.627,.4,.91);
 float e=.12;return mix(mix(mix(mix(v,b,smoothstep(.5-e,.5+e,h)),o,smoothstep(1.25-e,1.25+e,h)),r,smoothstep(2.5-e,2.5+e,h)),m,smoothstep(4.-e,4.+e,h));}
float crete(float couche,float m,vec2 g){if(couche<0.)return 0.;float p=lire(ph,couche,g);return p<0.?0.:cos(p*m-onde);}
void main(){if(uv.x>.996||uv.y>.996){sortie=vec4(.91,.835,.69,1);return;}float lon=mix(cadre.x,cadre.y,uv.x),lat=degrees(2.*atan(exp(mix(cadre.z,cadre.w,uv.y)))-1.5707963);
 vec2 a=vec2((lon-gH.x)/gH.z-.5,(gH.y-lat)/gH.w-.5),g=vec2((lon-gP.x)/gP.z,(gP.y-lat)/gP.w);
 float h0=lire(hs,heures.x,a),h1=lire(hs,heures.y,a);if(h0<0.&&h1<0.){sortie=vec4(.12,.435,.698,1);return;}
 if(h0<0.)h0=h1;if(h1<0.)h1=h0;float h=mix(h0,h1,part)*255./20.;
 float c=0.;for(int k=0;k<2;k++){float w=k==0?1.-part:part;
  c+=w*(sqrt(1.-reglage[k].x)*crete(famille[k].x,famille[k].y,g)+sqrt(reglage[k].x)*crete(famille[k].z,famille[k].w,g));}
 float force=pow(clamp(h/1.5,0.,1.),.7);vec3 eau=classe(h);
 eau=mix(eau,vec3(1),.62*force*pow(clamp(c,0.,1.),2.2));eau*=1.-.26*force*clamp(-c,0.,1.);sortie=vec4(eau,1);}`;
    const prog = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(o); gl.attachShader(prog, o); }
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw gl.getProgramInfoLog(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog); gl.useProgram(prog); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(prog, n);
    // hauteurs (5 cm par unité) et phases en nombres flottants ; négatif : rien
    const texture = (unite, nx, ny, couches) => { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
      gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.R32F, nx, ny, couches.length, 0, gl.RED, gl.FLOAT, null);
      couches.forEach((c, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, nx, ny, 1, gl.RED, gl.FLOAT, c)); };
    const g = d.grille, l = d.lignes;
    const H = await Promise.all(d.heures.map(async x => Float32Array.from(await gonfle(x.hs), v => v === 255 ? -1 : v / 255)));
    const P = await Promise.all(d.champs.map(async x => Float32Array.from(new Uint16Array((await gonfle(x.u16)).buffer), v => v === 65535 ? -1 : v)));
    texture(0, g.nx, g.ny, H); texture(1, l.nx, l.ny, P); gl.uniform1i(U('hs'), 0); gl.uniform1i(U('ph'), 1);
    const y = a => Math.log(Math.tan(Math.PI / 4 + a * Math.PI / 360));
    gl.uniform4f(U('cadre'), O, E, y(N), y(S)); gl.uniform4f(U('gH'), g.lon0, g.lat0, g.pas, g.pas); gl.uniform4f(U('gP'), l.lon0, l.lat0, l.pas_lon, l.pas_lat);
    const uF = U('famille'), uR = U('reglage'), uH = U('heures'), uP = U('part'), uO = U('onde');
    boite.hidden = false;
    const n = d.heures.length - 1, DUREE = 3200;
    let t = 0, avant = 0, marche = !matchMedia('(prefers-reduced-motion: reduce)').matches, visible = true, demande = 0;
    if (!marche) t = DUREE * 2;
    const dessine = () => {
      const large = toile.clientWidth, haut = toile.clientHeight, r = Math.min(devicePixelRatio || 1, 2);
      const w = Math.round(large * r), hh = Math.round(haut * r); if (toile.width !== w || toile.height !== hh) { toile.width = w; toile.height = hh; gl.viewport(0, 0, w, hh); }
      const pos = Math.min((t / DUREE) % (n + .6), n), i = Math.min(Math.floor(pos), n - 1), a = d.heures[i], b = d.heures[i + 1];
      // une crête dessinée pour M vraies crêtes, assez pour les espacer d'une trentaine de points
      const km = (E - O) * 111.32 * Math.cos(47.3 * Math.PI / 180) / large * 32;
      const f = k => k < 0 ? [-1, 0] : [k, d.champs[k].pas / Math.max(1, Math.ceil(km * 1000 / (1.56 * d.champs[k].periode ** 2)))];
      gl.uniform4fv(uF, [...f(a.a), ...f(a.b), ...f(b.a), ...f(b.b)]); gl.uniform4fv(uR, [a.part, 0, 0, 0, b.part, 0, 0, 0]);
      gl.uniform2f(uH, i, i + 1); gl.uniform1f(uP, pos - i); gl.uniform1f(uO, (t / 1000 * .4 % 1) * 2 * Math.PI);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const texte = `${d.heures[Math.round(pos)].h} h`; if (heure.value !== texte) heure.value = texte;
    };
    const tourne = m => { demande = 0; if (!marche || !visible) return; t += Math.max(0, Math.min(m - avant, 60)); avant = m; dessine(); demande = requestAnimationFrame(tourne); };
    const lance = () => { dessine(); if (marche && visible && !demande) { avant = performance.now(); demande = requestAnimationFrame(tourne); } };
    const etat = () => { bouton.textContent = marche ? 'Pause' : 'Lecture'; };
    bouton.onclick = () => { marche = !marche; etat(); lance(); };
    new IntersectionObserver(e => { visible = e[e.length - 1].isIntersecting; lance(); }).observe(toile);
    new ResizeObserver(dessine).observe(toile); etat(); lance();
    // une page restée ouverte passé minuit ne montre pas la houle d'hier
    document.addEventListener('visibilitychange', () => { if (d.jour !== aujourdhui()) { boite.hidden = true; marche = false; } });
  } catch (x) { console.warn(x); boite.hidden = true; }
})();
