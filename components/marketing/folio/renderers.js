import { locate } from "./markets";
const RAD = Math.PI / 180,
  TAU = Math.PI * 2;
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const fragSrc = `#version 300 es
precision highp float;
uniform vec2 camera;
uniform vec3 focus;
uniform float size,rows,phase;
uniform sampler2D atlas;
out vec4 frag;
const float PI=3.141592654;
float hash(vec2 p){
  vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*size)/(.395*size);
 float r=length(p),outward=max(0.,r-1.),aa=2.55/size;
 vec3 n=vec3(p/max(r,1.),sqrt(max(0.,1.-r*r)));
 float sun=dot(n,normalize(vec3(-.65,.83,.32)));
 float lamp=smoothstep(-.85,.86,sun),scatter=.22+.78*lamp;
 float rim=pow(1.-n.z,2.5);
 vec3 cloud=mix(vec3(.09,.30,1.),vec3(.19,.78,1.),lamp);
 vec3 halo=mix(vec3(.09,.34,.92),cloud,exp(-outward*17.))+.22*exp(-outward*165.);
 float opacity=(1.-smoothstep(.12,.265,outward))*scatter*(.38*exp(-outward*14.)+.35*exp(-outward*86.));
 if(r>1.+aa){frag=vec4(halo,opacity);return;}
 // Orthographic inverse of the projected sphere. The land mask is uploaded only once.
 vec2 cs=vec2(cos(camera.y),sin(camera.y));
 vec2 geo=vec2(atan(n.x,n.z*cs.x-n.y*cs.y)+camera.x,asin(clamp(n.y*cs.x+n.z*cs.y,-1.,1.)));
 vec2 uv=vec2(.5,.5)+vec2(.5,-1.)*geo/PI;
 float scale=rows*2.;
 float layer=floor(uv.y*rows);
 float across=max(3.,floor(scale*sin(PI*(layer+.5)/rows)+.5));
 vec2 cell=vec2(uv.x*across+mod(layer,2.)*.5,uv.y*rows);
 vec2 center=vec2((floor(cell.x)+.5-mod(layer,2.)*.5)/across,(layer+.5)/rows);
 float land=textureLod(atlas,center,1.1).r;
 float mass=textureLod(atlas,uv,2.5).r;
 float textureSeed=hash(vec2(floor(fract(center.x)*across+.01),layer));
 float axis=length(fract(cell)-.5);
 float blur=min(.27,aa*rows/(PI*max(.37,n.z))*.58);
 float dots=(1.-smoothstep(.269-blur,.269+blur,axis))*land;
 vec2 grid=abs(fract(geo*12./PI+.5)-.5);
 float stroke=clamp(aa*2.0/max(.45,n.z),.001,.034);
 float graticule=(1.-smoothstep(0.,stroke*1.55,min(grid.x,grid.y)))*smoothstep(.04,.26,n.z);
 float local=exp(-dot(n-focus,n-focus)*9.0);
 vec3 ocean=mix(vec3(.006,.021,.065),vec3(.038,.14,.295),lamp);
 ocean+=cloud*(.045*mass+.055*graticule+.33*rim*scatter+.06*local);
 vec3 light=mix(vec3(.086,.26,.56),vec3(.405,.845,1.),lamp);
 float twinkle=(.67+.39*textureSeed)+.11*sin(phase*1.45+textureSeed*63.);
 float dusk=smoothstep(-.8,.4,sun);
 vec3 body=mix(ocean,light*(twinkle+.27*local),dots*(.68+.32*dusk)*(.85+.15*n.z));
 body+=vec3(.13,.48,1.)*rim*(.33+.51*lamp);
 body+=vec3(.52,.86,1.)*scatter*exp(-max(0.,1.-r)*113.)*.87;
 body+=vec3(.15,.62,1.)*local*.11;
 body+=vec3(.35,.87,1.)*pow(textureSeed,38.)*dots*(.48+.37*sin(phase*1.43+layer));
 float edge=smoothstep(1.-aa,1.+aa,r);
 frag=vec4(mix(body,halo,edge)+(hash(gl_FragCoord.xy)-.5)/190.,mix(1.,opacity,edge));
}
`;
export function shaderRenderer(gl, mask) {
  const prog = gl.createProgram();
  for (const [type, src] of [
    [
      gl.VERTEX_SHADER,
      `#version 300 es
 void main(){gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0.,1.);}`,
    ],
    [gl.FRAGMENT_SHADER, fragSrc],
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
    gl.deleteShader(s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const t = gl.createTexture(),
    T = gl.TEXTURE_2D;
  gl.bindTexture(T, t);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(T, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
  gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(T);
  const U = Object.fromEntries(
    ["camera", "focus", "size", "rows", "phase"].map((k) => [
      k,
      gl.getUniformLocation(prog, k),
    ]),
  );
  const world = gl.canvas;
  const draw = (camera, clock, point, R) => {
    gl.viewport(0, 0, world.width, world.height);
    gl.uniform1f(U.size, world.width);
    gl.uniform1f(U.rows, Math.round(clamp(R * 0.86, 123, 230)));
    gl.uniform1f(U.phase, clock);
    gl.uniform2f(U.camera, camera.x, camera.y);
    gl.uniform3fv(U.focus, point);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return {
    draw,
    dispose() {
      gl.deleteTexture(t);
      gl.deleteProgram(prog);
    },
  };
}
// Low-power 2D alternative when the browser cannot create a WebGL2 context.
export function cpuRenderer(world, mask) {
  const buf = document.createElement("canvas");
  buf.width = mask.width;
  buf.height = mask.height;
  const b = buf.getContext("2d", { willReadFrequently: true });
  if (mask.naturalWidth) b.drawImage(mask, 0, 0);
  const data = mask.naturalWidth
      ? b.getImageData(0, 0, buf.width, buf.height).data
      : null,
    land = [];
  for (let i = 0; i < 153; i++) {
    const lat = 90 - ((i + 0.5) * 180) / 153,
      n = Math.round(306 * Math.cos(lat * RAD));
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5 * (i % 2)) / n;
      if (
        data &&
        data[
          4 *
            (Math.floor(((i + 0.5) * buf.height) / 153) * buf.width +
              Math.floor(u * buf.width))
        ] > 128
      )
        land.push(...locate(lat, 360 * u - 180));
    }
  }
  const earth = world.getContext("2d");
  let cacheW = -1,
    cache = document.createElement("canvas");
  const paints = [
    "#163868",
    "#265391",
    "#2969a8",
    "#3578bb",
    "#4796d6",
    "#58b3ef",
    "#7accf9",
    "#a5efff",
    "#d3faff",
  ];
  return {
    dispose() {
      cache.width = 0;
    },
    draw(camera) {
      const co = Math.cos(camera.x),
        si = Math.sin(camera.x),
        ct = Math.cos(camera.y),
        st = Math.sin(camera.y);
      const w = world.width,
        h = w / 2,
        r = w * 0.395;
      if (w !== cacheW) {
        cacheW = cache.width = cache.height = w;
        const c = cache.getContext("2d");
        const glow = c.createRadialGradient(h, h, 0.85 * r, h, h, 1.25 * r);
        glow.addColorStop(0, "#0c3c91");
        glow.addColorStop(0.4, "#227fe195");
        glow.addColorStop(1, "#11388400");
        c.fillStyle = glow;
        c.fillRect(0, 0, w, w);
        const gr = c.createRadialGradient(h, h, 0, h, h, r);
        gr.addColorStop(0, "#102b55");
        gr.addColorStop(0.72, "#081936");
        gr.addColorStop(0.9, "#102f61");
        gr.addColorStop(0.98, "#1a5ab2");
        gr.addColorStop(1, "#72cdff");
        c.fillStyle = gr;
        c.beginPath();
        c.arc(h, h, r, 0, TAU);
        c.fill();
        const shade = c.createLinearGradient(0, 0, w * 0.84, w);
        shade.addColorStop(0, "#269aff44");
        shade.addColorStop(0.47, "#051c4100");
        shade.addColorStop(1, "#020714e9");
        c.fillStyle = shade;
        c.fill();
      }
      earth.clearRect(0, 0, w, w);
      earth.drawImage(cache, 0, 0);
      for (let i = 0; i < land.length; i += 3) {
        const x = land[i],
          y = land[i + 1],
          z = land[i + 2],
          f = x * si + z * co,
          n = y * st + f * ct;
        if (n <= 0) continue;
        const u = x * co - z * si,
          v = y * ct - f * st,
          sz = r * 0.0095 * (0.61 + 0.45 * n);
        earth.fillStyle =
          paints[
            clamp(Math.floor(3 - 2.2 * u + 3 * v + n + (i % 13) * 0.16), 0, 8)
          ];
        earth.fillRect(h + u * r - sz / 2, h - v * r - sz / 2, sz, sz);
      }
    },
  };
}
