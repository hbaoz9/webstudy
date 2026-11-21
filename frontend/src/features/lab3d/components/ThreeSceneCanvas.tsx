import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { Lab3DCameraPreset, Lab3DModelId, TectonicBoundaryMode } from "../types";
import { pointOnEarth } from "../utils/earthCoordinates";
import { createAnnularCutFace, CUT_START, CUT_LENGTH } from "../utils/cutawayGeometry";
import { buildPlateScenes } from "../utils/plateTerrain";

function assignHotspotToObject(obj: THREE.Object3D, hotspotId: string) {
  obj.userData.hotspotId = hotspotId;
  obj.traverse((child) => {
    child.userData.hotspotId = hotspotId;
  });
}

export function ThreeSceneCanvas({
  modelId,
  activeHotspotId,
  onSelectHotspot,
  isPaused,
  speed,
  explodeFactor,
  exaggerateCrust,
  tectonicMode,
  tectonicStep,
  showGridLines,
  cameraPreset,
  resetCounter,
  onWebGLError,
}: {
  modelId: Lab3DModelId;
  activeHotspotId: string;
  onSelectHotspot?: (hotspotId: string) => void;
  isPaused: boolean;
  speed: number;
  explodeFactor: number;
  exaggerateCrust: boolean;
  tectonicMode: TectonicBoundaryMode;
  tectonicStep: number;
  showGridLines: boolean;
  cameraPreset?: Lab3DCameraPreset | null;
  resetCounter: number;
  onWebGLError: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredHotspotId, setHoveredHotspotId] = useState<string | null>(null);

  const controlsStateRef = useRef({
    isPaused,
    speed,
    explodeFactor,
    tectonicMode,
    tectonicStep,
    resetCounter,
    activeHotspotId,
    showGridLines,
    onSelectHotspot,
  });
  controlsStateRef.current = {
    isPaused,
    speed,
    explodeFactor,
    tectonicMode,
    tectonicStep,
    resetCounter,
    activeHotspotId,
    showGridLines,
    onSelectHotspot,
  };

  const cameraSphericalRef = useRef({
    radius: 6.4,
    theta: 0.45,
    phi: 1.22,
  });

  useEffect(() => {
    cameraSphericalRef.current = {
      radius: modelId === "atmosphere-layers" ? 7.2 : 6.4,
      theta: 0.45,
      phi: 1.2,
    };
  }, [resetCounter, modelId]);

  useEffect(() => {
    if (!cameraPreset) return;
    cameraSphericalRef.current = {
      radius: cameraPreset.radius,
      theta: cameraPreset.theta,
      phi: cameraPreset.phi,
    };
  }, [cameraPreset]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      onWebGLError();
      return;
    }

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 340);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.setClearColor(0x060c18, 1);

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);

    // Bầu trời sao nền vũ trụ
    const starPositions = new Float32Array(220 * 3);
    for (let i = 0; i < 220; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 34;
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 24;
      starPositions[i * 3 + 2] = -6 - Math.random() * 14;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({ color: 0x94a3b8, size: 0.08 });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);
    let disposed = false;

    const pickableObjects: THREE.Object3D[] = [];
    const registerPickable = (obj: THREE.Object3D, hotspotId: string) => {
      assignHotspotToObject(obj, hotspotId);
      pickableObjects.push(obj);
    };

    // Các tham chiếu phục vụ cập nhật động theo frame
    let earthSpinGroup: THREE.Group | null = null;
    let cloudMesh: THREE.Mesh | null = null;
    let gridRingGroup: THREE.Group | null = null;
    const layerMeshes: {
      id: string;
      group: THREE.Group;
      baseOffset: number;
      materials: THREE.MeshStandardMaterial[];
    }[] = [];
    const plateScenes: Partial<Record<TectonicBoundaryMode, THREE.Group>> = {};
    const movingPlates: Partial<Record<TectonicBoundaryMode, [THREE.Group, THREE.Group]>> = {};

    if (modelId === "earth-rotation") {
      // Ánh sáng Mặt Trời chiếu song song từ bên phải (+X) tạo nửa cầu Sáng và nửa cầu Tối rõ rệt
      const ambient = new THREE.AmbientLight(0x1e293b, 0.38);
      scene.add(ambient);
      const sunLight = new THREE.DirectionalLight(0xfffbeb, 3.1);
      sunLight.position.set(10, 1.2, 1.5);
      scene.add(sunLight);

      // Visual cues only: the directional light above remains the source of day/night.
      // A small sprite keeps the Sun soft without adding another light or heavy model.
      const sunGroup = new THREE.Group();
      const sunCanvas = document.createElement("canvas");
      sunCanvas.width = sunCanvas.height = 128;
      const sunContext = sunCanvas.getContext("2d");
      if (sunContext) {
        const glow = sunContext.createRadialGradient(64, 64, 7, 64, 64, 64);
        glow.addColorStop(0, "rgba(255, 253, 226, 1)");
        glow.addColorStop(0.27, "rgba(255, 224, 139, 0.98)");
        glow.addColorStop(0.42, "rgba(255, 205, 111, 0.48)");
        glow.addColorStop(1, "rgba(255, 205, 111, 0)");
        sunContext.fillStyle = glow;
        sunContext.fillRect(0, 0, 128, 128);
      }
      const sun = new THREE.Sprite(new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(sunCanvas),
        transparent: true,
        depthWrite: false,
      }));
      sun.position.set(2.75, 0.25, 0);
      sun.scale.set(1.6, 1.6, 1);
      sunGroup.add(sun);

      const rayCanvas = document.createElement("canvas");
      rayCanvas.width = 128;
      rayCanvas.height = 16;
      const rayContext = rayCanvas.getContext("2d");
      if (rayContext) {
        const pixels = rayContext.createImageData(128, 16);
        for (let y = 0; y < 16; y++) {
          for (let x = 0; x < 128; x++) {
            const index = (y * 128 + x) * 4;
            const along = Math.sin((Math.PI * x) / 127) ** 1.5;
            const across = Math.exp(-(((y - 7.5) / 3) ** 2));
            pixels.data.set([255, 243, 196, Math.round(105 * along * across)], index);
          }
        }
        rayContext.putImageData(pixels, 0, 0);
      }
      const rayTexture = new THREE.CanvasTexture(rayCanvas);
      [-0.72, -0.24, 0.24, 0.72].forEach((yOffset) => {
        const ray = new THREE.Sprite(new THREE.SpriteMaterial({
          map: rayTexture,
          transparent: true,
          opacity: 0.35,
          depthWrite: false,
        }));
        ray.position.set(2.3, yOffset, -0.08);
        ray.scale.set(1, 0.05, 1);
        sunGroup.add(ray);
      });
      rootGroup.add(sunGroup);

      // The Moon is a quiet background reference, with no orbit or phase simulation.
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0xb6c4d5, transparent: true, opacity: 0.78 }),
      );
      moon.position.set(-2.55, 1.35, -1.1);
      rootGroup.add(moon);

      // Nhóm trục nghiêng 23°27' (23.44 độ)
      const tiltedGroup = new THREE.Group();
      tiltedGroup.rotation.z = -THREE.MathUtils.degToRad(23.44);
      rootGroup.add(tiltedGroup);

      earthSpinGroup = new THREE.Group();
      tiltedGroup.add(earthSpinGroup);

      const earthGeo = new THREE.SphereGeometry(1.78, 56, 42);
      const earthMat = new THREE.MeshStandardMaterial({
        color: 0x075780,
        roughness: 0.82,
        metalness: 0,
      });
      const earthMesh = new THREE.Mesh(earthGeo, earthMat);
      earthSpinGroup.add(earthMesh);
      new THREE.TextureLoader().load(
        "/textures/earth-natural-earth-110m.png",
        (texture) => {
          if (disposed) {
            texture.dispose();
            return;
          }
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.wrapS = THREE.RepeatWrapping;
          // SphereGeometry starts its UV seam at Greenwich; the map starts at 180°W.
          texture.offset.x = 0.5;
          earthMat.map = texture;
          earthMat.color.set(0xffffff);
          earthMat.needsUpdate = true;
        },
      );

      // Lớp mây mỏng bán trong suốt
      const cloudGeo = new THREE.SphereGeometry(1.805, 40, 32);
      const cloudMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.14,
        roughness: 0.9,
      });
      cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
      earthSpinGroup.add(cloudMesh);

      // Ghim mốc tọa độ Việt Nam (16°B, 106°Đ) gắn trực tiếp trên bề mặt quả cầu
      const vnMarkerGroup = new THREE.Group();
      const marker = pointOnEarth(16, 106, 1.82);
      vnMarkerGroup.position.set(marker.x, marker.y, marker.z);
      const vnPinSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      );
      const vnHalo = new THREE.Mesh(
        new THREE.RingGeometry(0.13, 0.21, 20),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide }),
      );
      vnHalo.lookAt(vnMarkerGroup.position.clone().multiplyScalar(2));
      vnMarkerGroup.add(vnPinSphere, vnHalo);
      earthSpinGroup.add(vnMarkerGroup);
      registerPickable(vnMarkerGroup, "vietnam-meridian");

      // Trục tự quay nghiêng 23°27' + Nón chỉ cực Bắc (N)
      const axisGroup = new THREE.Group();
      const axisRod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 4.6, 14),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
      );
      const northCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.12, 0.28, 14),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
      );
      northCone.position.set(0, 2.38, 0);
      axisGroup.add(axisRod, northCone);
      tiltedGroup.add(axisGroup);
      registerPickable(axisGroup, "axis-tilt");

      // Vòng phân chia Sáng – Tối (Terminator) cố định vuông góc với tia sáng Mặt Trời
      const terminatorGroup = new THREE.Group();
      const termRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.84, 0.032, 16, 72),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      );
      termRing.rotation.y = Math.PI / 2;
      terminatorGroup.add(termRing);
      rootGroup.add(terminatorGroup);
      registerPickable(terminatorGroup, "terminator-line");

      // Vòng Xích đạo (0°) & Mũi tên lệch hướng Coriolis
      gridRingGroup = new THREE.Group();
      const eqRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.82, 0.026, 14, 72),
        new THREE.MeshBasicMaterial({ color: 0x10b981 }),
      );
      eqRing.rotation.x = Math.PI / 2;
      gridRingGroup.add(eqRing);

      // Hai vòng Chí tuyến Bắc & Nam (23°27')
      [-0.71, 0.71].forEach((yPos) => {
        const tropicRing = new THREE.Mesh(
          new THREE.TorusGeometry(1.63, 0.014, 10, 64),
          new THREE.MeshBasicMaterial({
            color: 0xa7f3d0,
            transparent: true,
            opacity: 0.65,
          }),
        );
        tropicRing.rotation.x = Math.PI / 2;
        tropicRing.position.y = yPos;
        gridRingGroup!.add(tropicRing);
      });

      tiltedGroup.add(gridRingGroup);
      registerPickable(gridRingGroup, "coriolis-equator");
    } else if (modelId === "earth-layers") {
      scene.add(new THREE.HemisphereLight(0xdbeafe, 0x172033, 1.5));
      const dirLight = new THREE.DirectionalLight(0xfff4df, 2.1);
      dirLight.position.set(4, 5, 8);
      scene.add(dirLight);
      const rimLight = new THREE.DirectionalLight(0x8fc8de, 0.7);
      rimLight.position.set(-5, -1, -4);
      scene.add(rimLight);

      // Approximate radial boundaries: a genuinely thin crust by default.
      const crustInner = exaggerateCrust ? 1.88 : 1.949;
      const layersSpec = [
        { id: "inner-core", inner: 0, outer: 0.38, color: 0xffdf83, edge: 0xfff0b0, offset: 0.54, roughness: 0.34, metalness: 0.28 },
        { id: "outer-core", inner: 0.38, outer: 1.07, color: 0xd9774f, edge: 0xf4aa6a, offset: 0.42, roughness: 0.55, metalness: 0.12 },
        { id: "lower-mantle", inner: 1.07, outer: 1.75, color: 0x865163, edge: 0xb47a80, offset: 0.3, roughness: 0.92, metalness: 0 },
        { id: "upper-mantle", inner: 1.75, outer: crustInner, color: 0xb47b64, edge: 0xdba782, offset: 0.18, roughness: 0.88, metalness: 0 },
        { id: "crust", inner: crustInner, outer: 1.96, color: 0x367c76, edge: 0x8cc9ae, offset: 0.05, roughness: 0.95, metalness: 0 },
      ];

      layersSpec.forEach((spec) => {
        const layerGroup = new THREE.Group();
        const materials: THREE.MeshStandardMaterial[] = [];
        // Remove the front-right quadrant. The two radial faces expose each
        // concentric layer instead of covering the interior with flat discs.
        const shellGeo = new THREE.SphereGeometry(spec.outer, 96, 64, CUT_START, CUT_LENGTH);
        const shellMat = new THREE.MeshStandardMaterial({
          color: spec.color,
          emissive: spec.edge,
          emissiveIntensity: 0.06,
          roughness: spec.roughness,
          metalness: spec.metalness,
          side: THREE.DoubleSide,
        });
        materials.push(shellMat);
        layerGroup.add(new THREE.Mesh(shellGeo, shellMat));

        const capMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: true,
          emissive: spec.edge,
          emissiveIntensity: 0.08,
          roughness: 1,
          metalness: 0,
          side: THREE.DoubleSide,
          flatShading: true,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        materials.push(capMat);
        const faceA = new THREE.Mesh(createAnnularCutFace(spec.inner, spec.outer, CUT_START, spec.edge), capMat);
        const faceB = new THREE.Mesh(createAnnularCutFace(spec.inner, spec.outer, CUT_START + CUT_LENGTH, spec.edge), capMat);
        layerGroup.add(faceA, faceB);

        rootGroup.add(layerGroup);
        registerPickable(layerGroup, spec.id);
        layerMeshes.push({
          id: spec.id,
          group: layerGroup,
          baseOffset: spec.offset,
          materials,
        });
      });
    } else if (modelId === "plate-tectonics") {
      scene.add(new THREE.HemisphereLight(0xdceaf3, 0x2b3542, 1.5));
      const keyLight = new THREE.DirectionalLight(0xffefd9, 2);
      keyLight.position.set(4, 7, 6);
      scene.add(keyLight);
      const built = buildPlateScenes(rootGroup, registerPickable);
      Object.assign(plateScenes, built.scenes);
      Object.assign(movingPlates, built.moving);
    }

    // Raycaster chọn trực tiếp bộ phận 3D trên Canvas
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const findHitHotspotId = (clientX: number, clientY: number): string | null => {
      const rect = domElem.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const intersects = raycaster.intersectObjects(pickableObjects, true);
      for (const hit of intersects) {
        let cur: THREE.Object3D | null = hit.object;
        while (cur) {
          if (typeof cur.userData?.hotspotId === "string") {
            return cur.userData.hotspotId;
          }
          cur = cur.parent;
        }
      }
      return null;
    };

    // Xử lý kéo chuột / cảm ứng xoay góc nhìn (Orbit), click chọn 3D (Raycast) và cuộn thu phóng
    let dragging = false;
    let downX = 0;
    let downY = 0;
    let prevX = 0;
    let prevY = 0;
    const domElem = renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      downX = e.clientX;
      downY = e.clientY;
      prevX = e.clientX;
      prevY = e.clientY;
      domElem.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) {
        const hoveredId = findHitHotspotId(e.clientX, e.clientY);
        setHoveredHotspotId(hoveredId);
        domElem.style.cursor = hoveredId ? "pointer" : "grab";
        return;
      }
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;

      cameraSphericalRef.current.theta -= dx * 0.008;
      cameraSphericalRef.current.phi = Math.max(
        0.32,
        Math.min(Math.PI - 0.32, cameraSphericalRef.current.phi - dy * 0.008),
      );
    };

    const onPointerUp = (e: PointerEvent) => {
      const movedDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      dragging = false;
      if (movedDist < 6) {
        const hitHotspot = findHitHotspotId(e.clientX, e.clientY);
        if (hitHotspot && controlsStateRef.current.onSelectHotspot) {
          controlsStateRef.current.onSelectHotspot(hitHotspot);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cameraSphericalRef.current.radius = Math.max(
        3.5,
        Math.min(10.5, cameraSphericalRef.current.radius + e.deltaY * 0.004),
      );
    };

    domElem.addEventListener("pointerdown", onPointerDown);
    domElem.addEventListener("pointermove", onPointerMove);
    domElem.addEventListener("pointerup", onPointerUp);
    domElem.addEventListener("pointercancel", onPointerUp);
    domElem.addEventListener("wheel", onWheel, { passive: false });

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 280);
      const h = Math.max(container.clientHeight, 320);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
    };
    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);
    window.addEventListener("resize", handleResize);

    let animFrameId = 0;
    let clockTime = 0;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let lastTimestamp = performance.now();
    let lastPlateMode = controlsStateRef.current.tectonicMode;
    let lastResetCounter = controlsStateRef.current.resetCounter;

    const animate = (now: number) => {
      animFrameId = window.requestAnimationFrame(animate);
      if (document.visibilityState === "hidden") {
        lastTimestamp = now;
        return;
      }

      const dt = Math.min((now - lastTimestamp) / 1000, 0.1);
      lastTimestamp = now;

      const ctrl = controlsStateRef.current;
      if (modelId === "plate-tectonics" && (ctrl.tectonicMode !== lastPlateMode || ctrl.resetCounter !== lastResetCounter)) {
        clockTime = 0;
        lastPlateMode = ctrl.tectonicMode;
        lastResetCounter = ctrl.resetCounter;
      }
      if (!ctrl.isPaused && (modelId === "earth-rotation" || !reducedMotion)) {
        clockTime += dt * ctrl.speed;
      }

      const { radius, theta, phi } = cameraSphericalRef.current;
      camera.position.x = radius * Math.sin(phi) * Math.sin(theta);
      camera.position.y = radius * Math.cos(phi);
      camera.position.z = radius * Math.sin(phi) * Math.cos(theta);
      camera.lookAt(0, 0, 0);

      if (modelId === "earth-rotation") {
        if (earthSpinGroup && !ctrl.isPaused) {
          // Tự quay từ Tây sang Đông (ngược chiều kim đồng hồ nhìn từ cực Bắc xuống)
          earthSpinGroup.rotation.y += dt * 0.72 * ctrl.speed;
        }
        if (cloudMesh && !ctrl.isPaused) {
          cloudMesh.rotation.y += dt * 0.12 * ctrl.speed;
        }
        if (gridRingGroup) {
          gridRingGroup.visible = ctrl.showGridLines;
        }
      } else if (modelId === "earth-layers") {
        layerMeshes.forEach((item) => {
          const isSelected = item.id === ctrl.activeHotspotId;
          const shift = ctrl.explodeFactor * item.baseOffset * 1.38 + (isSelected ? 0.07 : 0);
          item.group.position.set(0, shift * 0.35, shift);
          item.materials.forEach((mat) => {
            mat.emissiveIntensity = isSelected
              ? reducedMotion ? 0.45 : 0.45 + 0.15 * Math.sin(clockTime * 4)
              : item.id === "inner-core"
                ? 0.3
                : 0.08;
          });
        });
      } else if (modelId === "plate-tectonics") {
        const progress = Math.min(1, clockTime * 0.1 + ctrl.tectonicStep);
        for (const mode of ["convergent", "divergent", "transform"] as const) {
          const group = plateScenes[mode];
          const pair = movingPlates[mode];
          if (!group || !pair) continue;
          group.visible = mode === ctrl.tectonicMode;
          if (mode === "convergent") {
            pair[0].position.set(progress * 0.18, -progress * 0.09, 0);
            pair[1].position.set(-progress * 0.07, 0, 0);
          } else if (mode === "divergent") {
            pair[0].position.set(-progress * 0.35, 0, 0);
            pair[1].position.set(progress * 0.35, 0, 0);
          } else {
            pair[0].position.set(0, 0, -progress * 0.42);
            pair[1].position.set(0, 0, progress * 0.42);
          }
        }
      }

      renderer.render(scene, camera);
    };

    animFrameId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(animFrameId);
      resizeObserver?.disconnect();
      window.removeEventListener("resize", handleResize);
      domElem.removeEventListener("pointerdown", onPointerDown);
      domElem.removeEventListener("pointermove", onPointerMove);
      domElem.removeEventListener("pointerup", onPointerUp);
      domElem.removeEventListener("pointercancel", onPointerUp);
      domElem.removeEventListener("wheel", onWheel);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Sprite || obj instanceof THREE.Line) {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else if (obj.material) {
            const mat = obj.material as THREE.MeshStandardMaterial | THREE.SpriteMaterial;
            mat.map?.dispose();
            mat.dispose();
          }
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [modelId, onWebGLError, exaggerateCrust]);

  return (
    <div className="relative">
      <div
        ref={containerRef}
        data-testid="lab3d-webgl-canvas"
        aria-label="Khung nhìn mô hình 3D tương tác — bấm trực tiếp vào bộ phận 3D để chọn, kéo để xoay, cuộn để thu phóng"
        className="h-[380px] w-full cursor-grab touch-none overflow-hidden rounded-2xl bg-[#060c18] active:cursor-grabbing sm:h-[460px]"
      />
      {modelId === "plate-tectonics" && (
        <div className="pointer-events-none absolute right-3 top-3 max-w-[180px] rounded-xl border border-white/15 bg-slate-950/80 px-3 py-2 text-[10px] leading-4 text-slate-100 sm:max-w-[230px] sm:text-xs">
          <strong className="block text-emerald-300">{tectonicMode === "convergent" ? "HỘI TỤ · HÚT CHÌM" : tectonicMode === "divergent" ? "PHÂN KÌ · TÁCH GIÃN" : "TRƯỢT NGANG · ĐỨT GÃY"}</strong>
          <span>{tectonicMode === "convergent" ? "Đại dương → rãnh sâu → mảng chúi xuống · núi lửa" : tectonicMode === "divergent" ? "Hai mảng tách xa · sống núi · vỏ đại dương mới" : "Hai mảng trượt dọc đứt gãy · mốc địa hình bị lệch"}</span>
        </div>
      )}
      {hoveredHotspotId && (
        <div className="pointer-events-none absolute left-3 top-3 rounded-full border border-emerald-400/50 bg-slate-900/85 px-3 py-1 text-xs font-extrabold text-emerald-300 shadow-lg">
          🎯 Bấm để xem chi tiết bộ phận đang trỏ trên mô hình 3D
        </div>
      )}
    </div>
  );
}
