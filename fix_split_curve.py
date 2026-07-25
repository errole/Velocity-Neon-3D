import re

with open('src/game/GameEngine.ts', 'r') as f:
    content = f.read()

old_str = r"""    const splitCurve = new THREE.CatmullRomCurve3(splitPoints, false, "catmullrom", 0.3);
    const samples = 120;
    const geo = new THREE.BufferGeometry();
    const pos: number[] = [];
    const uvs: number[] = [];
    const normals: number[] = [];

    const splitMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(neonHex),
      emissive: new THREE.Color(neonHex),
      emissiveIntensity: 0.9,
      metalness: 0.8,
      roughness: 0.1,
    });

    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const pt = splitCurve.getPointAt(t);
      const tangent = splitCurve.getTangentAt(t).normalize();
      const up = new THREE.Vector3(0, 1, 0);
      const side = new THREE.Vector3().crossVectors(tangent, up).normalize();
      const normal = new THREE.Vector3().crossVectors(side, tangent).normalize();"""

new_str = r"""    const splitCurve = new THREE.CatmullRomCurve3(splitPoints, false, "catmullrom", 0.3);
    const splitFrames = splitCurve.computeFrenetFrames(120, false);
    const samples = 120;
    const geo = new THREE.BufferGeometry();
    const pos: number[] = [];
    const uvs: number[] = [];
    const normals: number[] = [];

    const splitMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(neonHex),
      emissive: new THREE.Color(neonHex),
      emissiveIntensity: 0.9,
      metalness: 0.8,
      roughness: 0.1,
    });

    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const pt = splitCurve.getPointAt(t);
      
      const frameIdx = Math.min(i, splitFrames.tangents.length - 1);
      const tangent = splitFrames.tangents[frameIdx];
      const normal = splitFrames.normals[frameIdx];
      const side = splitFrames.binormals[frameIdx];"""

content = content.replace(old_str, new_str)

with open('src/game/GameEngine.ts', 'w') as f:
    f.write(content)
