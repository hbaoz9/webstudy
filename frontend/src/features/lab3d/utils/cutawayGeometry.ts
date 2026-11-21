import * as THREE from "three";

// SphereGeometry maps azimuth to x=-cos(phi), z=sin(phi). These two faces
// exactly seal the removed front quadrant (pi/2..pi), without a flat disc.
export const CUT_START = Math.PI;
export const CUT_LENGTH = Math.PI * 1.5;

export function createAnnularCutFace(inner: number, outer: number, azimuth: number, color: number): THREE.BufferGeometry {
  const angularSteps = 96;
  const radialSteps = 8;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const base = new THREE.Color(color);

  for (let radial = 0; radial <= radialSteps; radial++) {
    const radius = inner + (outer - inner) * radial / radialSteps;
    for (let angular = 0; angular <= angularSteps; angular++) {
      const theta = Math.PI * angular / angularSteps;
      positions.push(-radius * Math.cos(azimuth) * Math.sin(theta), radius * Math.cos(theta), radius * Math.sin(azimuth) * Math.sin(theta));
      const grain = 0.95 + 0.035 * Math.sin(radial * 0.9);
      const shade = base.clone().multiplyScalar(grain);
      colors.push(shade.r, shade.g, shade.b);
      if (radial === radialSteps || angular === angularSteps) continue;
      const a = radial * (angularSteps + 1) + angular;
      const b = a + angularSteps + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
