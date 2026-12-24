"use strict";
window.WatchShore = function(T, { kind, field, seed }) {
  const root = new T.Group(), clock = { value: 0 };
  const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => (x = clamp(x), x * x * (3 - 2 * x));
  const noise = GloryAtlas.noise, phase = (seed || 0) % 47;
  function ground(geometry, material) {
    const mesh = new T.Mesh(geometry, material);
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  function farm() {
    const soil = GloryFields.paint({ ...field, angle: 0 }, { wet: () => false, altitude: () => 5 }, { x: 0, y: 0 }, seed);
    const c = document.createElement("canvas");
    c.width = c.height = 720;
    const d = c.getContext("2d");
    d.drawImage(soil, 0, 0, 720, 720);
    d.globalCompositeOperation = "source-atop";
    d.translate(360, 360);
    d.scale(10, 10);
    for (let row = -42; row <= 42; row++) {
      const u = row / 45;
      if (Math.abs(row) < 4) continue;
      d.beginPath();
      for (let j = -22; j <= 22; j++) {
        const v = j / 24, [x, z] = field.plot(u, v);
        if (j === -22) d.moveTo(x, z);
        else d.lineTo(x, z);
      }
      d.lineWidth = 0.064 + noise(seed, row) * 0.115;
      d.strokeStyle = row % 2 ? "#e9d18847" : "#40361839";
      d.stroke();
    }
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const material = new T.MeshLambertMaterial({ map, transparent: true, depthWrite: false });
    material.addEventListener("dispose", () => map.dispose());
    material.onBeforeCompile = (shader) => {
      shader.uniforms.harvest = clock;
      shader.fragmentShader = "uniform float harvest;\n" + shader.fragmentShader.replace("#include <map_fragment>", `
        #include <map_fragment>
        vec2 p = vMapUv * 72.;
        float gust=sin(p.x*.42 + sin(p.y*.38) - harvest*1.65);
        float awns=sin(p.x*2.3+p.y*1.12+gust*1.8+harvest*3.);
        diffuseColor.rgb *= 1. + (.049*gust + .021*awns) * smoothstep(.02,.13,abs(vMapUv.x-.5));`);
    };
    ground(new T.PlaneGeometry(72, 72).rotateX(-Math.PI / 2).translate(0, 0.065, 0), material);
  }
  function coast() {
    const cols = 256, rows = 70, soil = new T.PlaneGeometry(1, 1, cols, rows);
    const sea = new T.PlaneGeometry(1, 1, cols, rows);
    const colors = [], waterDepth = [], tint = new T.Color();
    for (let i = 0; i <= cols; i++) {
      const u = i - cols / 2, x = 0.53 * u + Math.sign(u) * 363 * clamp((Math.abs(u) - 95) / 33) ** 3;
      const side = ease((Math.abs(x) - 24) / 16);
      const beach = -9.6 + side * (6 + 6 * Math.sin(0.094 * x) + 7 * (noise(x * 0.092, phase) - 0.5) + 2 * (noise(x * 0.5, 9) - 0.5));
      for (let j = 0; j <= rows; j++) {
        const k = j * (cols + 1) + i, d = (rows - j) * 0.86, z = beach - d;
        const rough = noise(x * 0.27, z * 0.31) - 0.5, brush = noise(x * 0.058, z * 0.057) - 0.5;
        const bank = ease(d / 11.8), inland = ease((d - 20) / 34);
        const h = (5.32 + side * (rough * 0.65 + brush * 1.5)) * bank * (1 - inland) - 0.24 * inland;
        soil.attributes.position.setXYZ(k, x, h, z);
        const sand = 1 - ease((d - 2.4 + rough * 2) / 7);
        const path = 1 - ease((Math.abs(x - 4 - 4 * Math.sin(0.093 * (z + 21.8))) - 1.9 + rough) / 2.2);
        const dirt = Math.max(path, 1 - ease((Math.hypot(x, z + 14) - 19 + rough * 2) / 12));
        const m = brush * 31 + rough * 24 + noise(x * 2, z * 2) * 21 - 11 - 32 * (1 - ease(d / 2.4));
        tint.setRGB(
          (113 + 43 * dirt + 48 * sand + m) / 255,
          (125 + 12 * dirt + 26 * sand + m) / 255,
          (78 + 19 * dirt + 40 * sand + m) / 255,
          T.SRGBColorSpace
        );
        tint.toArray(colors, 3 * k);
        const range = j * 0.86 + 384 * clamp((j - 53) / 17) ** 3;
        sea.attributes.position.setXYZ(k, x, 0.17, beach - 2.4 + range);
        waterDepth[k] = range - 2.4;
      }
    }
    soil.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    soil.computeVertexNormals();
    ground(soil, GloryAtlas.finish(T, new T.MeshLambertMaterial({ vertexColors: true }), "earth"));
    sea.setAttribute("depthFromBank", new T.Float32BufferAttribute(waterDepth, 1));
    sea.computeVertexNormals();
    const pixels = new Uint8Array(128 * 128 * 4);
    for (let i = 0; i < pixels.length; i++) pixels[i] = noise(i % 128, Math.floor(i / 128)) * 255;
    const swell = new T.DataTexture(pixels, 128, 128);
    swell.wrapS = swell.wrapT = T.RepeatWrapping;
    swell.magFilter = T.LinearFilter;
    swell.minFilter = T.LinearMipmapLinearFilter;
    swell.generateMipmaps = true;
    swell.needsUpdate = true;
    const water = new T.MeshLambertMaterial();
    water.addEventListener("dispose", () => swell.dispose());
    water.onBeforeCompile = (shader) => {
      shader.uniforms.swell = { value: swell };
      shader.uniforms.tide = clock;
      const common = "uniform float tide; varying vec3 harbor;\n";
      shader.vertexShader = common + "attribute float depthFromBank;\n" + shader.vertexShader.replace("#include <begin_vertex>", `
        #include <begin_vertex>
        harbor=vec3(position.xz,depthFromBank);
        transformed.y+=.042*sin(position.z*1.31+tide*1.16+position.x*.35)
          +.032*sin(position.x*.78+position.z*.43-tide*1.44)+.023*sin(position.z*2.27+tide*2.31);`);
      shader.fragmentShader = common + "uniform sampler2D swell;\n" + shader.fragmentShader.replace("#include <color_fragment>", `
        #include <color_fragment>
        vec2 p=harbor.xy;
        float coast=max(0.,harbor.z);
        float stone=length(max(vec2(abs(p.x)-24.,p.y+8.2),0.));
        float shoal=exp(-coast*.062);
        float breeze=texture2D(swell,(p*vec2(.31,.59)+tide*vec2(.08,.65))/128.).r;
        vec2 slope=vec2(.24*p.x,.32*p.x+1.8*p.y+.86*breeze);
        float chop=texture2D(swell,(slope+vec2(tide*.12,tide*1.07))/128.).g;
        float crest=texture2D(swell,(slope*vec2(3.5,2.7)-vec2(.28,.94)*tide)/128.).b;
        float edge=sin(2.2*coast+.91*breeze+tide*2.07);
        float foam=smoothstep(.45,1.,edge)*exp(-coast*.58)+.35*exp(-stone*1.24);
        float sparkle=smoothstep(.71,.94,chop*.5+.33*crest+.17*breeze);
        vec3 seaTint=mix(vec3(.012,.053,.104),vec3(.047,.204,.221),shoal);
        diffuseColor.rgb=seaTint*(.79+.21*breeze+.27*chop+.075*crest)
          +vec3(.71,.89,1.)*(.159*sparkle+foam*(.036+.19*crest));`);
    };
    ground(sea, water);
  }
  if (kind === "port") coast();
  if (kind === "farmland") farm();
  return { root, seek(t) {
    clock.value = 12 * t;
  } };
};
