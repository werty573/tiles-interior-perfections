/* Room view: lays any tile on the floor or wall of a pre-rendered room, at true size, in WebGL2.
   Light, reflections and masks were rendered in Blender; the tile layout is computed per pixel from the camera. */
(function () {
  const VS = `#version 300 es
in vec2 p;out vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
  const FS = `#version 300 es
precision highp float;precision highp int;
in vec2 v;out vec4 o;
uniform sampler2D uA,uG,uM,uPrev,uF,uW0,uW1,uW2;
uniform vec4 uCrop;uniform mat3 uHF,uHW;uniform float uT,uExp;uniform vec2 uC;
struct S{vec4 size;vec4 opt;vec3 grout;vec2 org;};
uniform S f,w;uniform vec3 uRows;uniform vec3 uKW;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
/* returns tile id (xy), uv inside the tile (zw) in metres, flip flag through ref */
void lay(vec2 p,S s,out vec2 id,out vec2 q,out vec2 dim,out vec2 ctr,out bool vert){
  float L=s.size.x,H=s.size.y;int pat=int(s.opt.x+.5);vert=false;p-=s.org;vec2 p0=p;float r=0.;
  if(pat==3){r=.7853982;}
  if(s.opt.w>.5)r+=1.5707963;
  mat2 R=mat2(cos(r),-sin(r),sin(r),cos(r));p=R*p;dim=vec2(L,H);
  if(pat==2){
    float n=floor(L/H+.5);float U=H;vec2 c=floor(p/U);float d=mod(c.x-c.y,2.*n);
    if(d<n){id=vec2(c.x-d,c.y);q=p-id*U;dim=vec2(n*U,U);ctr=(id+vec2(n*.5,.5))*U;}
    else{float a=2.*n-d-1.;id=vec2(c.x,c.y-a);vec2 z=p-id*U;q=vec2(z.y,U-z.x);dim=vec2(n*U,U);ctr=(id+vec2(.5,n*.5))*U;id+=.5;vert=true;}
  }else{
    float row=floor(p.y/H);float off=0.;
    if(pat==1)off=(L/H>4.?fract(row*.3333+.001)*L:mod(row,2.)*.5*L);
    float col=floor((p.x+off)/L);id=vec2(col,row);q=vec2(p.x+off-col*L,p.y-row*H);ctr=vec2((col+.5)*L-off,(row+.5)*H);
  }
  ctr=transpose(R)*ctr+s.org;
}
vec3 tile(vec2 p,S s,bool wall,out float g,out vec2 ctr){
  vec2 id,q,dim;bool vert;lay(p,s,id,q,dim,ctr,vert);
  vec2 dx=dFdx(p),dy=dFdy(p);
  float r=(int(s.opt.x+.5)==3?.7853982:0.)+(s.opt.w>.5?1.5707963:0.);mat2 R=mat2(cos(r),-sin(r),sin(r),cos(r));dx=R*dx;dy=R*dy;
  if(vert){dx=vec2(dx.y,-dx.x);dy=vec2(dy.y,-dy.x);}
  int band=0;float K=s.size.z;
  if(wall&&uRows.z>.5){band=id.y<uRows.x?2:(id.y<uRows.x+uRows.y?1:0);K=band==0?uKW.x:(band==1?uKW.y:uKW.z);}
  float k=floor(hash(id+vec2(3.7,9.1))*K);float turn=step(.5,hash(id+7.3))*s.size.w;
  vec2 uv=q/dim;vec2 sg=vec2(1.);if(turn>.5){uv=1.-uv;sg=-sg;}
  uv=clamp(uv,.004,.996);vec2 sc=vec2(1.,-1./K)/dim*sg;vec2 t=vec2(uv.x,(k+1.-uv.y)/K);
  vec2 gx=dx*sc,gy=dy*sc;vec3 c;
  if(!wall)c=textureGrad(uF,t,gx,gy).rgb;else if(band==0)c=textureGrad(uW0,t,gx,gy).rgb;else if(band==1)c=textureGrad(uW1,t,gx,gy).rgb;else c=textureGrad(uW2,t,gx,gy).rgb;
  c=lin(c);
  vec2 e=min(q,dim-q);vec2 aa=vec2(length(vec2(dx.x,dy.x)),length(vec2(dx.y,dy.y)))+1e-6;vec2 gw=vec2(s.opt.y);vec2 ww=max(gw,aa);
  vec2 cov=(1.-smoothstep(ww*.5-aa*.5,ww*.5+aa*.5,e))*min(vec2(1.),gw/ww);float gr=max(cov.x,cov.y);
  g=s.opt.z*(1.-gr*.9);return mix(c,s.grout,gr);
}
vec3 tone(vec3 x){x*=uExp*1.45;vec3 y=x*(1.+x/7.)/(1.+x);y=mix(y,y*y*(3.-2.*y),.42);float l=dot(y,vec3(.21,.72,.07));y=mix(vec3(l),y,1.1);return pow(clamp(y,0.,1.),vec3(1./2.2));}
void main(){
  vec2 u=uCrop.xy+v*uCrop.zw;vec2 t=vec2(u.x,1.-u.y);
  vec3 A=lin(texture(uA,t).rgb)*3.;vec3 m=texture(uM,t).rgb;vec3 c=A;
  vec3 n=vec3(u*2.-1.,1.);vec3 a=uHF*n,b=uHW*n;vec2 pf=a.xy/a.z,pw=b.xy/b.z;
  float g1,g2;vec2 c1,c2;vec3 tf=tile(pf,f,false,g1,c1),tw=tile(pw,w,true,g2,c2);
  vec3 G0=lin(texture(uG,t).rgb)*1.5,G1=lin(textureLod(uG,t,4.5).rgb)*1.5;
  vec3 ff=A/.8*tf+mix(G1*.6,G0,smoothstep(.2,.8,g1))*g1*2.1,fw=A/.8*tw+mix(G1*.6,G0,smoothstep(.2,.8,g2))*g2*1.9;
  float ms=max(m.r+m.g,.0001);
  if(m.r>.004)c=mix(c,ff,m.r);
  if(m.g>.004)c=mix(c,fw,m.g);
  c=tone(c);
  if(uT<1.){float d=m.g>m.r?distance(c2,vec2(uC.x,1.))*.8:distance(c1,vec2(uC.x,uC.y))*.55;d+=hash(floor((m.g>m.r?c2:c1)*50.))*.25;
    if(m.r+m.g>.02&&d>uT*4.2-.3)c=texture(uPrev,v).rgb;}
  o=vec4(c,1.);
}`;
  const IN = .0254, D = window.TIP;
  const cache = {};
  const loadImg = src => cache[src] || (cache[src] = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }));
  const hex = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  const PAT = { straight: 0, brick: 1, herringbone: 2, diagonal: 3 };

  class RoomView {
    constructor(canvas, opt) {
      this.cv = canvas; this.focus = opt.focus || null; this.base = opt.base || '';
      const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
      if (!gl) throw new Error('no webgl2');
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
      const p = this.pr = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const l = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      this.u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); this.u[a.name] = gl.getUniformLocation(p, a.name); }
      ['uA', 'uG', 'uM', 'uPrev', 'uF', 'uW0', 'uW1', 'uW2'].forEach((k, i) => gl.uniform1i(this.u[k], i));
      this.tx = {}; this.t = 1; this.an = gl.getExtension('EXT_texture_filter_anisotropic');
      this.prev = this.mk(3); this.job = 0; this.ready = false;
      new ResizeObserver(() => this.size()).observe(canvas);
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); canvas.dispatchEvent(new Event('roomfail')); });
    }
    mk(unit) { const g = this.gl, t = g.createTexture(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, 1, 1, 0, g.RGB, g.UNSIGNED_BYTE, new Uint8Array([200, 200, 200])); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); return t; }
    async tex(path, mip) {
      if (this.tx[path]) return this.tx[path];
      const i = await loadImg(this.base + path), g = this.gl; if (this.tx[path]) return this.tx[path];
      const t = g.createTexture(); g.activeTexture(g.TEXTURE8); g.bindTexture(g.TEXTURE_2D, t);
      g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, i);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      if (mip) { g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); if (this.an) g.texParameterf(g.TEXTURE_2D, this.an.TEXTURE_MAX_ANISOTROPY_EXT, 8); } else g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
      return this.tx[path] = t;
    }
    /* st: {room, floor:{tile,pattern,grout,turn}, wall:{tile,pattern,grout,turn,rows}} ; tile is a product slug */
    async set(st, animate) {
      const job = ++this.job, R = D.rooms[st.room], P = s => D.tiles.find(t => t.slug === s), fT = P(st.floor.tile), wT = st.wall ? P(st.wall.tile) : fT;
      const wf = wT.set || [wT.face, wT.face, wT.face], img = f => 'assets/tiles/' + f + '.webp';
      const [a, g, m, tf, w0, w1, w2] = await Promise.all([this.tex(`assets/rooms/${st.room}-a.webp`), this.tex(`assets/rooms/${st.room}-g.webp`, true), this.tex(`assets/rooms/${st.room}-m.webp`), this.tex(img(fT.set ? fT.set[0] : fT.face), true), ...wf.map(f => this.tex(img(f), true))]);
      if (job !== this.job) return false;
      const same = this.st && this.st.room === st.room;
      this.st = st; this.b = [a, g, m, null, tf, w0, w1, w2]; this.R = R; this.fT = fT; this.wT = wT; this.ready = true;
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (animate && same && !reduce && this.cv.width > 1) {
        const G = this.gl; G.activeTexture(G.TEXTURE3); G.bindTexture(G.TEXTURE_2D, this.prev); this.draw0(); G.activeTexture(G.TEXTURE3); G.copyTexImage2D(G.TEXTURE_2D, 0, G.RGB, 0, 0, this.cv.width, this.cv.height, 0);
        const t0 = performance.now(), run = n => { if (job !== this.job) return; this.t = Math.min(1, (n - t0) / 750); this.draw(); if (this.t < 1) requestAnimationFrame(run); }; this.t = 0; requestAnimationFrame(run);
      } else { this.t = 1; this.size(true); }
      return true;
    }
    /* repaint the last finished frame before copying it (keeps the old tile under the new one) */
    draw0() { if (this.last) this.paint(this.last, 1); }
    size(force) {
      const r = this.cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), k = Math.min(1, 1920 / (r.width * d || 1)), W = Math.max(1, Math.round(r.width * d * k)), H = Math.max(1, Math.round(r.height * d * k));
      if (W !== this.cv.width || H !== this.cv.height) { this.cv.width = W; this.cv.height = H; force = true; }
      if (force && this.ready) this.draw();
    }
    draw() { const s = { b: this.b, R: this.R, fT: this.fT, wT: this.wT, st: this.st }; this.paint(s, this.t); if (this.t >= 1) this.last = s; }
    paint(s, T) {
      const g = this.gl, u = this.u, W = this.cv.width, H = this.cv.height, ar = W / H, ia = 16 / 9; g.viewport(0, 0, W, H);
      s.b.forEach((t, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, i === 3 ? this.prev : t); });
      let cw = 1, ch = 1, fx = (this.focus || s.R.focus)[0], fy = (this.focus || s.R.focus)[1]; if (ar < ia) cw = ar / ia; else ch = ia / ar;
      g.uniform4f(u.uCrop, Math.max(0, Math.min(1 - cw, fx - cw / 2)), Math.max(0, Math.min(1 - ch, fy - ch / 2)), cw, ch);
      g.uniformMatrix3fv(u.uHF, true, s.R.floor.flat()); g.uniformMatrix3fv(u.uHW, true, (s.R.wall || s.R.floor).flat());
      g.uniform1f(u.uT, T); g.uniform1f(u.uExp, s.R.exp); g.uniform2f(u.uC, s.R.c[0], s.R.c[1]);
      const S = (n, t, o, org) => {
        const w = t.w * IN, h = t.h * IN, gr = (o.gap || t.gap) / 1000;
        g.uniform4f(u[n + '.size'], w + gr, h + gr, t.k, t.turn ? 1 : 0); g.uniform4f(u[n + '.opt'], PAT[o.pattern || 'straight'], gr, t.gloss, o.turn ? 1 : 0); g.uniform3fv(u[n + '.grout'], hex(o.grout || t.grout)); g.uniform2f(u[n + '.org'], org[0], org[1]);
      };
      S('f', s.fT, s.st.floor, s.R.of || [0, 0]); S('w', s.wT, s.st.wall || {}, s.R.ow || [0, 0]);
      const rows = s.wT.set ? (s.st.wall && s.st.wall.rows || s.R.rows || [3, 1]) : [0, 0]; g.uniform3f(u.uRows, rows[0], rows[1], s.wT.set ? 1 : 0);
      g.uniform3fv(u.uKW, s.wT.set ? s.wT.sk : [s.wT.k, s.wT.k, s.wT.k]);
      g.drawArrays(g.TRIANGLES, 0, 3);
    }
  }
  window.TIPRoom = { View: RoomView, preload: f => loadImg(f) };
})();
