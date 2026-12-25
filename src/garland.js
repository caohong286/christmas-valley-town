import { Box3, Float32BufferAttribute, Vector3 } from "three";

export function giveBulbsPathIndices(mesh, centers) {
  const geometry = mesh.geometry;
  const vertices = geometry.getAttribute("position");
  const faces = geometry.index;
  const parent = Uint32Array.from({ length: vertices.count }, (_, index) => index);
  const firstAtPosition = new Map();
  const position = new Vector3();
  const bounds = new Map();

  function root(index) {
    while (parent[index] !== index) {
      parent[index] = parent[parent[index]];
      index = parent[index];
    }
    return index;
  }

  for (let vertex = 0; vertex < vertices.count; vertex++) {
    position.fromBufferAttribute(vertices, vertex);
    const key = `${position.x},${position.y},${position.z}`;
    if (firstAtPosition.has(key)) parent[vertex] = firstAtPosition.get(key);
    else firstAtPosition.set(key, vertex);
  }
  for (let i = 0; i < (faces?.count ?? vertices.count); i += 3) {
    const a = root(faces ? faces.getX(i) : i);
    const b = root(faces ? faces.getX(i + 1) : i + 1);
    const c = root(faces ? faces.getX(i + 2) : i + 2);
    parent[b] = a;
    parent[c] = a;
  }
  for (let vertex = 0; vertex < vertices.count; vertex++) {
    const id = root(vertex);
    if (!bounds.has(id)) bounds.set(id, new Box3());
    bounds.get(id).expandByPoint(position.fromBufferAttribute(vertices, vertex));
  }

  const bulbByShell = new Map();
  for (const [id, box] of bounds) {
    box.getCenter(position).applyMatrix4(mesh.matrixWorld);
    let best = Infinity;
    let index = 0;
    for (let bulb = 0; bulb < centers.length; bulb++) {
      const [x, y, z] = centers[bulb];
      const distance = (position.x - x) ** 2 + (position.y - y) ** 2 + (position.z - z) ** 2;
      if (distance < best) {
        best = distance;
        index = bulb;
      }
    }
    bulbByShell.set(id, index);
  }

  const indices = Float32Array.from(parent, (_, vertex) => bulbByShell.get(root(vertex)));
  geometry.setAttribute("garlandBulb", new Float32BufferAttribute(indices, 1));
}

export function animateGarland(material, time) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.garlandTime = time;
    shader.vertexShader = "attribute float garlandBulb; flat varying float bulbIndex;\n" +
      shader.vertexShader.replace("#include <project_vertex>",
        "bulbIndex = garlandBulb;\n#include <project_vertex>");
    shader.fragmentShader = "flat varying float bulbIndex; uniform float garlandTime;\n" +
      shader.fragmentShader.replace("#include <emissivemap_fragment>", `
        #include <emissivemap_fragment>
        float wave = bulbIndex / 7.0 - garlandTime * 1.2;
        float transition = smoothstep(.70, 1.0, fract(wave));
        float hue = fract((floor(wave) + transition) * .381966);
        vec3 color = clamp(abs(mod(hue * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
        color = mix(vec3(.04), color, .96);
        float pulse = pow(.5 + .5 * cos(wave * 6.2831853), 3.0);
        diffuseColor.rgb = color * .42;
        totalEmissiveRadiance = color * (1.2 + pulse * 3.6);
      `);
  };
  material.customProgramCacheKey = () => "town-garland-per-bulb";
}
