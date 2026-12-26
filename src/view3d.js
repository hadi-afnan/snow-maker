// ---------- Small 3D viewer: orbit camera, print bed, and a layer-by-layer cut ----------
class View3D {
  constructor(cv) {
    this.cv = cv; const g = this.g = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true }); if (!g) return;
    this.yaw = -.45; this.pitch = .22; this.dist = 170; this.tz = 28; this.fov = rad(28); this.clip = 1e6; this.bed = '#1B4260'; this.shadow = 20; this.mono = null; this.sel = -1; this.pulse = 0; this.head = null;
    const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, '#version 300 es\nprecision highp float;' + s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o; };
    const p = this.p = g.createProgram();
    g.attachShader(p, sh(g.VERTEX_SHADER, 'in vec3 aP;in vec3 aN;in vec4 aC;uniform mat4 uM,uW;uniform vec3 uO;out vec3 vP;out vec3 vN;out vec4 vC;void main(){vP=(uW*vec4(aP,1.)).xyz+uO;vN=mat3(uW)*aN;vC=aC;gl_Position=uM*vec4(vP,1.);}'));
    g.attachShader(p, sh(g.FRAGMENT_SHADER, `in vec3 vP;in vec3 vN;in vec4 vC;out vec4 o;uniform int uMode;uniform vec3 uE,uMono,uBed;uniform float uClip,uSel,uPulse,uShadow,uLines,uUseMono;
void main(){
 if(uMode==1){float r=length(vP.xy);vec2 q=abs(fract(vP.xy/10.+.5)-.5)*10.;float w=fwidth(vP.x)+fwidth(vP.y);float l=1.-smoothstep(0.,w,min(q.x,q.y));
  vec3 c=mix(uBed,vec3(1.),l*.14);float s=smoothstep(uShadow*1.5,uShadow*.55,length(vP.xy-vec2(uShadow*.18,uShadow*.12)));c*=1.-.45*s;o=vec4(c,1.-smoothstep(52.,60.,r));return;}
 vec3 dx=dFdx(vP),dy=dFdy(vP);vec3 v=normalize(uE-vP);
 if(vP.z>uClip&&uMode==0)discard;
 vec3 b=mix(vC.rgb,uMono,uUseMono);
 if(uMode==0&&!gl_FrontFacing){vec3 d=vP-uE;vec2 q=(uE+d*((uClip-uE.z)/d.z)).xy;float k=min(abs(fract((q.x+q.y)/4.)-.5),abs(fract((q.x-q.y)/4.)-.5));o=vec4(mix(b*.62,b*1.02,smoothstep(.12,.2,.5-k<.0?0.:k<.13?1.:0.)),1.);return;}
 vec3 n=length(vN)<.1?normalize(cross(dx,dy)):normalize(vN);if(dot(n,v)<0.&&length(vN)<.1)n=-n;
 float k=max(dot(n,normalize(vec3(-.5,-.62,.75))),0.),f=.5+.5*n.z;
 vec3 c=b*(mix(vec3(.46,.55,.68),vec3(.72,.78,.86),f)+vec3(.62,.56,.47)*k*.75);
 c+=.16*pow(max(dot(reflect(-normalize(vec3(-.5,-.62,.75)),n),v),0.),24.);
 if(uLines>0.)c*=1.-.13*smoothstep(.25,.0,abs(fract(vP.z/uLines)-.5))*(1.-abs(n.z));
 if(abs(vC.a*255.-uSel)<.5)c=mix(c,vec3(1.,.82,.25),uPulse);
 o=vec4(c,1.);}`));
    ['aP', 'aN', 'aC'].forEach((a, i) => g.bindAttribLocation(p, i, a)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
    this.u = {}; for (const n of ['uM', 'uW', 'uO', 'uMode', 'uE', 'uMono', 'uBed', 'uClip', 'uSel', 'uPulse', 'uShadow', 'uLines', 'uUseMono']) this.u[n] = g.getUniformLocation(p, n);
    const q = 64, Z = -.02; this.floor = this.make([-q, -q, Z, q, -q, Z, q, q, Z, -q, -q, Z, q, q, Z, -q, q, Z]);
    this.nozzle = this.make(...View3D.nozzleMesh()); this.lines = 0;
  }
  static nozzleMesh() { // brass tip and yellow body, tip at the origin
    const P = [], C = [], ring = (r0, z0, r1, z1, c) => { for (let i = 0; i < 20; i++) { const a = i * TAU / 20, b = (i + 1) * TAU / 20, p = (r, t, z) => [r * Math.cos(t), r * Math.sin(t), z]; P.push(...p(r0, a, z0), ...p(r0, b, z0), ...p(r1, b, z1), ...p(r0, a, z0), ...p(r1, b, z1), ...p(r1, a, z1)); for (let k = 0; k < 6; k++) C.push(...c, 0); } };
    const met = [196, 208, 218], yel = [255, 210, 63]; ring(.6, 0, 3, 4, met); ring(3, 4, 3, 7, met); ring(3, 7, 6.5, 7, yel); ring(6.5, 7, 6.5, 17, yel); ring(6.5, 17, 0, 17, yel); return [P, null, C];
  }
  make(pos, nor, col, idx) {
    const g = this.g, vao = g.createVertexArray(), bufs = [], n = pos.length / 3; g.bindVertexArray(vao);
    const put = (i, arr, size, type, norm) => { const b = g.createBuffer(); bufs.push(b); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, arr, g.STATIC_DRAW); g.enableVertexAttribArray(i); g.vertexAttribPointer(i, size, type, norm, 0, 0); };
    put(0, new Float32Array(pos), 3, g.FLOAT, false); if (nor) put(1, new Float32Array(nor), 3, g.FLOAT, false); if (col) put(2, new Uint8Array(col), 4, g.UNSIGNED_BYTE, true);
    if (idx) { const b = g.createBuffer(); bufs.push(b); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, b); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), g.STATIC_DRAW); }
    g.bindVertexArray(null); return { vao, bufs, n: idx ? idx.length : n, idx: !!idx };
  }
  free(m) { m.bufs.forEach(b => this.g.deleteBuffer(b)); this.g.deleteVertexArray(m.vao); }
  setMesh(...a) { if (this.mesh) this.free(this.mesh); this.setParts([]); this.mesh = this.make(...a); }
  setParts(list) { (this.parts || []).forEach(p => this.free(p.m)); this.parts = list.map(a => ({ m: this.make(...a), at: null })); if (list.length && this.mesh) { this.free(this.mesh); this.mesh = null; } } // several pieces, each with its own place
  eye() { const c = Math.cos(this.pitch); return [Math.sin(this.yaw) * c * this.dist, -Math.cos(this.yaw) * c * this.dist, this.tz + Math.sin(this.pitch) * this.dist]; }
  axes() { const e = this.eye(), f = v3.norm([-e[0], -e[1], this.tz - e[2]]), r = v3.norm(v3.cross(f, [0, 0, 1])); return { e, f, r, u: v3.cross(r, f) }; }
  fit(w, h) { return Math.tan(this.fov / 2) * (w < h ? h / w : 1); } // keep the model whole on narrow screens
  ray(x, y) { const b = this.cv.getBoundingClientRect(), t = this.fit(b.width, b.height), { e, f, r, u } = this.axes(), X = ((x - b.left) / b.width * 2 - 1) * t * b.width / b.height, Y = (1 - (y - b.top) / b.height * 2) * t; return { e, d: v3.norm(f.map((q, i) => q + r[i] * X + u[i] * Y)) }; }
  screen(p) { const b = this.cv.getBoundingClientRect(), t = this.fit(b.width, b.height), { e, f, r, u } = this.axes(), w = p.map((q, i) => q - e[i]), z = v3.dot(w, f); return [b.left + b.width / 2 * (1 + v3.dot(w, r) / z / t * b.height / b.width), b.top + b.height / 2 * (1 - v3.dot(w, u) / z / t)]; }
  mmPerPx() { const b = this.cv.getBoundingClientRect(); return 2 * this.dist * this.fit(b.width, b.height) / b.height; }
  draw() {
    const g = this.g, cv = this.cv; if (!g) return; const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round((cv.clientWidth || cv.width) * dpr), H = Math.round((cv.clientHeight || cv.height) * dpr);
    if (cv.isConnected && W && H && (cv.width !== W || cv.height !== H)) { cv.width = W; cv.height = H; }
    const w = cv.width, h = cv.height, { e, f, r, u } = this.axes(), s = 1 / this.fit(w, h), a = s * h / w, n = 5, F = 900, A = -(F + n) / (F - n), B = -2 * F * n / (F - n), de = v => -v3.dot(v, e);
    const M = []; for (let i = 0; i < 3; i++) M.push(r[i] * a, u[i] * s, -f[i] * A, f[i]); M.push(de(r) * a, de(u) * s, -de(f) * A + B, de(f));
    const c = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16) / 255), U = this.u;
    g.viewport(0, 0, w, h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.enable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE_MINUS_SRC_ALPHA); g.useProgram(this.p);
    g.uniformMatrix4fv(U.uM, false, M); g.uniform3fv(U.uE, e); g.uniform1f(U.uClip, this.clip); g.uniform1f(U.uSel, this.sel); g.uniform1f(U.uPulse, this.pulse); g.uniform1f(U.uShadow, this.shadow); g.uniform1f(U.uLines, this.lines); g.uniform3fv(U.uMono, c(this.mono || '#ffffff')); g.uniform1f(U.uUseMono, this.mono ? this.plain ?? 1 : 0); g.uniform3fv(U.uBed, c(this.bed || '#000000'));
    const still = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], go = (m, mode, o = [0, 0, 0], W = still) => { g.uniform1i(U.uMode, mode); g.uniformMatrix4fv(U.uW, false, W); g.uniform3fv(U.uO, o); g.bindVertexArray(m.vao); m.idx ? g.drawElements(g.TRIANGLES, m.n, g.UNSIGNED_INT, 0) : g.drawArrays(g.TRIANGLES, 0, m.n); };
    if (this.bed) go(this.floor, 1); if (this.mesh) go(this.mesh, 0); for (const p of this.parts || []) { const a = p.at; go(p.m, 0, a.o, [...a.u, 0, ...a.v, 0, ...a.w, 0, 0, 0, 0, 1]); }
    if (this.head) { g.uniform1f(U.uUseMono, 0); g.uniform1f(U.uLines, 0); g.uniform1f(U.uSel, -1); go(this.nozzle, 2, this.head); }
    g.bindVertexArray(null);
  }
}
