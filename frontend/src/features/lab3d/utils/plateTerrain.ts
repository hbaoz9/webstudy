import * as THREE from "three";
import type { TectonicBoundaryMode } from "../types";

type Point = [number, number];
type Register = (object: THREE.Object3D, hotspotId: string) => void;

const rockMaterial = (color: number) => new THREE.MeshStandardMaterial({
  color, roughness: 0.93, metalness: 0, side: THREE.DoubleSide,
});

// A continuous sampled terrain surface and a separate stratified front face.
// The profile can describe a ridge, trench or broad mountain without boxes.
function terrain(profile: Point[], bottom: number, depth: number, surfaceColor: number, strataColor: number) {
  const group = new THREE.Group();
  const top = new THREE.BufferGeometry();
  const topVertices: number[] = [];
  const topIndices: number[] = [];
  profile.forEach(([x, y], i) => {
    topVertices.push(x, y, -depth / 2, x, y, depth / 2);
    if (i) {
      const a = 2 * (i - 1), b = 2 * i;
      topIndices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  });
  top.setAttribute("position", new THREE.Float32BufferAttribute(topVertices, 3));
  top.setIndex(topIndices);
  top.computeVertexNormals();
  group.add(new THREE.Mesh(top, rockMaterial(surfaceColor)));

  const face = new THREE.BufferGeometry();
  const faceVertices: number[] = [];
  const faceColors: number[] = [];
  const faceIndices: number[] = [];
  const base = new THREE.Color(strataColor);
  profile.forEach(([x, y], i) => {
    for (let level = 0; level <= 5; level++) {
      const fraction = level / 5;
      faceVertices.push(x, THREE.MathUtils.lerp(y, bottom, fraction), depth / 2);
      const shade = base.clone().multiplyScalar(1 - fraction * 0.3 + Math.sin(level * 3.8) * 0.035);
      faceColors.push(shade.r, shade.g, shade.b);
      if (i && level) {
        const a = (i - 1) * 6 + level - 1;
        const b = i * 6 + level - 1;
        faceIndices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  });
  face.setAttribute("position", new THREE.Float32BufferAttribute(faceVertices, 3));
  face.setAttribute("color", new THREE.Float32BufferAttribute(faceColors, 3));
  face.setIndex(faceIndices);
  face.computeVertexNormals();
  group.add(new THREE.Mesh(face, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })));
  for (const fraction of [0.24, 0.5, 0.76]) {
    group.add(line(profile.map(([x, y]) => new THREE.Vector3(x, THREE.MathUtils.lerp(y, bottom, fraction), depth / 2 + 0.006)), 0xc7b7a0, 0.006));
  }
  return group;
}

function sample(start: number, end: number, fn: (x: number) => number, count = 36): Point[] {
  return Array.from({ length: count + 1 }, (_, i) => {
    const x = start + (end - start) * i / count;
    return [x, fn(x)];
  });
}

function line(points: THREE.Vector3[], color: number, width = 0.025) {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 48, width, 7, false), rockMaterial(color));
}

function motionArrow(direction: THREE.Vector3, origin: THREE.Vector3, color: number) {
  return new THREE.ArrowHelper(direction.clone().normalize(), origin, 0.62, color, 0.16, 0.1);
}

function oceanSurface(start: number, end: number) {
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(end - start, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x39a4c7, transparent: true, opacity: 0.28, roughness: 0.35, side: THREE.DoubleSide, depthWrite: false }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set((start + end) / 2, -0.09, 0);
  return water;
}

export function buildPlateScenes(root: THREE.Group, register: Register) {
  const scenes: Partial<Record<TectonicBoundaryMode, THREE.Group>> = {};
  const moving: Partial<Record<TectonicBoundaryMode, [THREE.Group, THREE.Group]>> = {};
  const create = (mode: TectonicBoundaryMode) => {
    const group = new THREE.Group();
    const left = new THREE.Group();
    const right = new THREE.Group();
    group.add(left, right);
    root.add(group);
    scenes[mode] = group;
    moving[mode] = [left, right];
    return { group, left, right };
  };

  const divergent = create("divergent");
  const ridge = (x: number) => -0.24 + 0.43 * Math.exp(-(((Math.abs(x) - 0.15) / 0.52) ** 2)) - 0.1 * Math.exp(-(((Math.abs(x) - 0.03) / 0.12) ** 2));
  divergent.left.add(terrain(sample(-2.9, -0.075, ridge), -1.02, 2.2, 0x718f9a, 0x455d70));
  divergent.right.add(terrain(sample(0.075, 2.9, ridge), -1.02, 2.2, 0x718f9a, 0x455d70));
  divergent.left.add(oceanSurface(-2.9, -0.52));
  divergent.right.add(oceanSurface(0.52, 2.9));
  const rising = line([new THREE.Vector3(0, -1.5, 0.5), new THREE.Vector3(0, -0.85, 0.5), new THREE.Vector3(0, -0.36, 0.5)], 0xe09b62, 0.075);
  divergent.group.add(rising);
  divergent.group.add(motionArrow(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(-0.8, 0.58, 0.4), 0x9ee0dd));
  divergent.group.add(motionArrow(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0.8, 0.58, 0.4), 0x9ee0dd));
  register(divergent.left, "mantle-convection");
  register(divergent.right, "mantle-convection");
  register(rising, "mantle-convection");

  const convergent = create("convergent");
  // The oceanic crust curves below the continental lithosphere at the trench.
  const slabTop = sample(-2.9, 1.38, (x) => x < -0.38 ? -0.34 : -0.34 - 0.34 * (x + 0.38) ** 1.55, 48);
  const slabBottom = slabTop.map(([x, y]) => [x, y - 0.22] as Point).reverse();
  const slabShape = new THREE.Shape();
  [...slabTop, ...slabBottom].forEach(([x, y], i) => i ? slabShape.lineTo(x, y) : slabShape.moveTo(x, y));
  slabShape.closePath();
  const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(slabShape, { depth: 2.2, bevelEnabled: false, curveSegments: 12 }), rockMaterial(0x526b7c));
  slab.position.z = -1.1;
  convergent.left.add(slab);
  convergent.left.add(oceanSurface(-2.9, -0.48));
  convergent.left.add(line(slabTop.map(([x, y]) => new THREE.Vector3(x, y + 0.015, 1.11)), 0x9fc0c7, 0.016));
  register(convergent.left, "subduction-zone");
  const continentalSurface = (x: number) => -0.13 + 0.45 * Math.exp(-(((x - 1.58) / 0.48) ** 2)) + 0.13 * Math.exp(-(((x - 0.92) / 0.29) ** 2));
  convergent.right.add(terrain(sample(0.18, 2.9, continentalSurface), -0.87, 2.2, 0x859a76, 0x685c51));
  const magma = line([new THREE.Vector3(0.72, -1.14, 0.95), new THREE.Vector3(1.1, -0.91, 0.95), new THREE.Vector3(1.47, -0.29, 0.95)], 0xe29868, 0.047);
  convergent.group.add(magma);
  register(magma, "magma-volcano");
  convergent.group.add(motionArrow(new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1.2, 0.36, 0.5), 0x9ee0dd));
  convergent.group.add(motionArrow(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(1.65, 0.74, 0.5), 0xf5c48c));

  const transform = create("transform");
  const subdued = (x: number) => -0.18 + 0.025 * Math.sin(x * 5);
  transform.left.add(terrain(sample(-2.9, -0.055, subdued), -0.85, 2.2, 0x91a77c, 0x6f765f));
  transform.right.add(terrain(sample(0.055, 2.9, subdued), -0.85, 2.2, 0x87a17b, 0x686f5c));
  // A continuous pale marker is displaced along the fault as the plates slide.
  transform.left.add(line([new THREE.Vector3(-2.2, -0.14, 0.14), new THREE.Vector3(-1.3, -0.13, 0.14), new THREE.Vector3(-0.06, -0.16, 0.14)], 0xf1d5a1, 0.033));
  transform.right.add(line([new THREE.Vector3(0.06, -0.16, 0.14), new THREE.Vector3(1.2, -0.13, 0.14), new THREE.Vector3(2.2, -0.14, 0.14)], 0xf1d5a1, 0.033));
  const fault = line([new THREE.Vector3(0, -0.17, -1.1), new THREE.Vector3(0, -0.17, 1.1)], 0xeac28b, 0.025);
  transform.group.add(fault);
  register(transform.left, "transform-fault");
  register(transform.right, "transform-fault");
  register(fault, "transform-fault");
  transform.group.add(motionArrow(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-0.8, 0.36, 0), 0x9ee0dd));
  transform.group.add(motionArrow(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0.8, 0.36, 0), 0xf5c48c));

  return { scenes, moving };
}
