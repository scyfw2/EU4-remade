"use strict";
window.GloryStreetView = function(T, plots, districts) {
  const points = Array.from({ length: 12 }, () => new T.Vector4());
  const controls = /* @__PURE__ */ new WeakMap(), active = /* @__PURE__ */ new Set();
  function bind(material) {
    if (controls.has(material)) return controls.get(material);
    const mask = new T.Vector3();
    controls.set(material, mask);
    const finish = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + ".street";
    material.onBeforeCompile = (shader, renderer) => {
      finish.call(material, shader, renderer);
      shader.uniforms.streetMask = { value: mask };
      shader.uniforms.streetTargets = { value: points };
      const varying = "varying vec3 streetWorld;\n";
      shader.vertexShader = varying + shader.vertexShader.replace("#include <project_vertex>", `
        streetWorld=(modelMatrix*vec4(transformed,1.)).xyz;
        #include <project_vertex>`);
      shader.fragmentShader = varying + `
        uniform vec3 streetMask;
        uniform vec4 streetTargets[${points.length}];
      ` + shader.fragmentShader.replace("#include <alphatest_fragment>", `
        #include <alphatest_fragment>
        if(streetMask.x>0. && streetWorld.y>streetMask.z){
          vec3 eye=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
          float cover=0.;
          for(int j=0;j<${points.length};j++){
            if(float(j)>=streetMask.x)break;
            vec4 target=streetTargets[j];
            vec3 offset=streetWorld-target.xyz;
            float depth=dot(offset,eye);
            vec3 lateral=offset-eye*depth;
            float gap=dot(lateral,lateral)/(target.w*target.w);
            cover=max(cover,smoothstep(0.,.85,depth)*(1.-smoothstep(.24,1.,gap)));
          }
          // A single screen-space threshold cuts through all the layers of
          // a roof, retaining depth, shadows and the opaque paving below.
          float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          float wall=smoothstep(0.,.8,streetWorld.y-streetMask.z);
          if(grain<.82*streetMask.y*wall*cover)discard;
        }`);
    };
    material.needsUpdate = true;
    return mask;
  }
  function sync(cell, targets, amount = 1) {
    const plot = (targets == null ? void 0 : targets.length) && amount > 0 && plots.get(cell);
    const wasActive = active.size > 0;
    if (!plot && !wasActive) return false;
    for (const mask of active) mask.x = 0;
    active.clear();
    if (!plot) return wasActive;
    let count = 0;
    for (const { x, y, z, radius = 6 } of targets) {
      if (!Number.isFinite(x + y + z + radius) || radius <= 0) continue;
      points[count++].set(x, y, z, radius);
      if (count === points.length) break;
    }
    if (!count) return wasActive;
    function enable(mesh) {
      if (!(mesh == null ? void 0 : mesh.material)) return;
      const mask = bind(mesh.material);
      mask.set(count, Math.min(1, amount), plot.origin.y + 0.65);
      active.add(mask);
    }
    enable(plot.mesh);
    for (const group of districts.groups) if (group.cells.includes(cell)) enable(group.mesh);
    return wasActive || active.size > 0;
  }
  return { sync };
};
