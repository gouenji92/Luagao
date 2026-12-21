"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  AlertTriangle,
  Droplets,
  Eye,
  Layers,
  MapPin,
  RotateCw,
  Tag,
} from "lucide-react";
import type { PlotHealth, PlotSummary, ZoneCode } from "@/lib/st25-ui-data";

export interface Field3DSceneProps {
  plots: PlotSummary[];
  selectedPlotId: string;
  onSelectPlot: (plot: PlotSummary) => void;
  mode: "main5ha" | "pilot2027";
  zoneFilter: "ALL" | ZoneCode;
  staffFilterPlotIds?: ReadonlySet<string> | null;
  assigneeByPlot?: Record<string, string>;
}

type CameraPresetId = "overview" | "top" | "zoneA" | "zoneTN" | "zoneBC";

interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

interface PlotRect {
  x: number;
  z: number;
  w: number;
  d: number;
}

interface PlotVisualHandle {
  plot: PlotSummary;
  rect: PlotRect;
  group: THREE.Group;
  canopy: THREE.Mesh;
  canopyMat: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  dimColor: THREE.Color;
  baseCanopyY: number;
  waterMesh?: THREE.Mesh;
  alertRing?: THREE.Mesh;
  alertPin?: THREE.Group;
}

interface HoveredTooltip {
  plot: PlotSummary;
  x: number;
  y: number;
}

interface StaticBadgeAnchor {
  id: string;
  text: string;
  sub?: string;
  kind: "zone" | "canal" | "device";
  position: THREE.Vector3;
}

const CAMERA_PRESETS: readonly CameraPreset[] = [
  {
    id: "overview",
    label: "Toàn cảnh 3D",
    position: [-5.5, 19.5, 22.5],
    target: [0, 0.2, 0.2],
  },
  {
    id: "top",
    label: "Góc đỉnh",
    position: [0, 29.5, 4.8],
    target: [0, 0, 0],
  },
  {
    id: "zoneA",
    label: "Khu A · 32 ô",
    position: [-8.2, 13.5, 6.2],
    target: [-6.8, 0.2, -5.3],
  },
  {
    id: "zoneTN",
    label: "Khu TN · RCBD",
    position: [11.2, 12.6, 6.0],
    target: [9.7, 0.2, -5.3],
  },
  {
    id: "zoneBC",
    label: "Khu B & C",
    position: [0.4, 15.2, 19.5],
    target: [0.5, 0.2, 5.6],
  },
];

const STATIC_BADGES: readonly StaticBadgeAnchor[] = [
  {
    id: "zone-A",
    text: "Khu A · 1,0 ha",
    sub: "32 ô · Hạt gạo tôi trồng",
    kind: "zone",
    position: new THREE.Vector3(-6.8, 1.35, -10.55),
  },
  {
    id: "zone-TN",
    text: "Khu TN · 0,5 ha",
    sub: "12 ô RCBD · CT1–CT4",
    kind: "zone",
    position: new THREE.Vector3(9.7, 1.35, -10.55),
  },
  {
    id: "zone-B",
    text: "Khu B · 2,9 ha",
    sub: "10 thửa quy trình ST25",
    kind: "zone",
    position: new THREE.Vector3(-5.4, 1.35, 10.65),
  },
  {
    id: "zone-C",
    text: "Khu C · 0,5 ha",
    sub: "Đối chứng tập quán",
    kind: "zone",
    position: new THREE.Vector3(11.15, 1.35, 10.65),
  },
  {
    id: "canal-main",
    text: "Mương tưới tiêu chính",
    kind: "canal",
    position: new THREE.Vector3(-1.2, 0.55, 0.5),
  },
  {
    id: "dev-t1",
    text: "Trạm T1",
    kind: "device",
    position: new THREE.Vector3(-15.85, 3.85, -10.3),
  },
  {
    id: "dev-t2",
    text: "Trạm T2",
    kind: "device",
    position: new THREE.Vector3(15.85, 3.85, -10.3),
  },
  {
    id: "dev-gw",
    text: "Gateway",
    kind: "device",
    position: new THREE.Vector3(-16.15, 2.35, 2.6),
  },
];

function computePlotRect(plot: PlotSummary): PlotRect {
  if (plot.zone === "A") {
    const gap = 0.2;
    const w = (18.0 - 7 * gap) / 8;
    const d = (9.6 - 3 * gap) / 4;
    return {
      x: -15.8 + plot.gridCol * (w + gap) + w / 2,
      z: -10.1 + plot.gridRow * (d + gap) + d / 2,
      w,
      d,
    };
  }
  if (plot.zone === "TN") {
    const gap = 0.26;
    const w = (12.2 - 3 * gap) / 4;
    const d = (9.6 - 2 * gap) / 3;
    return {
      x: 3.6 + plot.gridCol * (w + gap) + w / 2,
      z: -10.1 + plot.gridRow * (d + gap) + d / 2,
      w,
      d,
    };
  }
  if (plot.zone === "B") {
    const gap = 0.26;
    const w = (20.8 - 4 * gap) / 5;
    const d = (8.6 - gap) / 2;
    return {
      x: -15.8 + plot.gridCol * (w + gap) + w / 2,
      z: 1.5 + plot.gridRow * (d + gap) + d / 2,
      w,
      d,
    };
  }
  return { x: 11.15, z: 5.8, w: 9.3, d: 8.6 };
}

function getPlotBaseColor(plot: PlotSummary): number {
  if (plot.zone === "C") return 0x8ea643;
  if (plot.status === "alert") return 0xb58634;
  if (plot.status === "warn") return 0x9eb038;
  if (plot.zone === "TN") {
    return plot.waterRegime === "flooded" ? 0x3b8f42 : 0x529e40;
  }
  if (plot.zone === "B") return 0x3f9142;
  return 0x55a844;
}

function createRiceCanopyTexture(
  palette: [string, string, string],
  rowCount: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = palette[0];
    ctx.fillRect(0, 0, 256, 256);

    const step = 256 / rowCount;
    for (let i = 0; i < rowCount; i++) {
      const y = i * step;
      ctx.fillStyle = palette[1];
      ctx.fillRect(0, y + step * 0.14, 256, step * 0.56);
      ctx.fillStyle = palette[2];
      ctx.fillRect(0, y + step * 0.28, 256, step * 0.22);
    }

    // Deterministic leaf speckle for organic ST25 canopy feel
    let seed = rowCount * 97 + 13;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 900; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const w = 1.5 + rand() * 3.5;
      const h = 1.5 + rand() * 3.0;
      ctx.fillStyle = rand() > 0.45 ? "rgba(255,244,188,0.16)" : "rgba(18,52,20,0.16)";
      ctx.fillRect(x, y, w, h);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createWaterFlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, "#126fa3");
    grad.addColorStop(0.5, "#289ad4");
    grad.addColorStop(1, "#126fa3");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    ctx.strokeStyle = "rgba(224, 246, 255, 0.36)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const x = (i * 37) % 256;
      const y = 10 + ((i * 23) % 108);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 28, y + (i % 2 === 0 ? 1.5 : -1.5));
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoilTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#5f4b37";
    ctx.fillRect(0, 0, 128, 128);
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rand() > 0.5 ? "rgba(138,112,82,0.22)" : "rgba(46,34,24,0.25)";
      ctx.fillRect(rand() * 128, rand() * 128, 3, 3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildWeatherStation(
  x: number,
  z: number,
  matWhite: THREE.Material,
  matSteel: THREE.Material,
  matSolar: THREE.Material,
  matLed: THREE.Material
): { group: THREE.Group; anemometer: THREE.Group } {
  const group = new THREE.Group();
  group.position.set(x, 0.22, z);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.62), matSteel);
  plinth.position.y = 0.11;
  plinth.castShadow = true;
  group.add(plinth);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 3.1, 10), matWhite);
  mast.position.y = 1.65;
  mast.castShadow = true;
  group.add(mast);

  const crossArm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.055, 0.055), matWhite);
  crossArm.position.set(0, 2.75, 0);
  group.add(crossArm);

  // Radiation shield
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 10), matWhite);
  shield.position.set(-0.42, 2.6, 0);
  group.add(shield);

  // Tilted solar panel
  const panelFrame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.48), matSteel);
  panelFrame.position.set(0.18, 2.05, 0.22);
  panelFrame.rotation.x = 0.52;
  panelFrame.castShadow = true;
  group.add(panelFrame);

  const panelCells = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.048, 0.42), matSolar);
  panelCells.position.copy(panelFrame.position);
  panelCells.rotation.copy(panelFrame.rotation);
  group.add(panelCells);

  // Data logger box + LED
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.22), matWhite);
  box.position.set(0, 1.35, 0.15);
  group.add(box);

  const led = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), matLed);
  led.position.set(0.09, 1.44, 0.27);
  group.add(led);

  // Spinning 3-cup anemometer
  const anemometer = new THREE.Group();
  anemometer.position.set(0, 3.24, 0);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 8), matSteel);
  anemometer.add(hub);
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 6), matSteel);
    arm.rotation.z = Math.PI / 2;
    arm.rotation.y = angle;
    arm.position.set(Math.cos(angle) * 0.17, 0.02, -Math.sin(angle) * 0.17);
    anemometer.add(arm);

    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), matWhite);
    cup.position.set(Math.cos(angle) * 0.34, 0.02, -Math.sin(angle) * 0.34);
    anemometer.add(cup);
  }
  group.add(anemometer);

  return { group, anemometer };
}

function buildCameraPole(
  x: number,
  z: number,
  yaw: number,
  matWhite: THREE.Material,
  matSteel: THREE.Material,
  matDark: THREE.Material,
  matCyanLed: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, 0.22, z);
  group.rotation.y = yaw;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.25, 8), matWhite);
  pole.position.y = 1.125;
  pole.castShadow = true;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.34), matSteel);
  arm.position.set(0, 2.15, 0.16);
  group.add(arm);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.32, 10), matWhite);
  body.rotation.x = Math.PI / 2 + 0.32;
  body.position.set(0, 2.08, 0.33);
  body.castShadow = true;
  group.add(body);

  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.04, 10), matDark);
  lens.rotation.x = Math.PI / 2 + 0.32;
  lens.position.set(0, 2.02, 0.48);
  group.add(lens);

  const led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), matCyanLed);
  led.position.set(0.06, 2.13, 0.36);
  group.add(led);

  return group;
}

function buildSluiceGate(
  x: number,
  z: number,
  rotateY: number,
  matSteel: THREE.Material,
  matGateBlue: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0.12, z);
  g.rotation.y = rotateY;

  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.16), matSteel);
  pillarL.position.set(-0.34, 0.24, 0);
  g.add(pillarL);

  const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.16), matSteel);
  pillarR.position.set(0.34, 0.24, 0);
  g.add(pillarR);

  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.1, 0.16), matSteel);
  topBeam.position.set(0, 0.52, 0);
  g.add(topBeam);

  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.06), matGateBlue);
  plate.position.set(0, 0.2, 0);
  g.add(plate);

  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 14), matGateBlue);
  wheel.rotation.x = Math.PI / 2;
  wheel.position.set(0, 0.68, 0);
  g.add(wheel);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.32, 6), matSteel);
  stem.position.set(0, 0.52, 0);
  g.add(stem);

  return g;
}

function buildGatewayStation(
  x: number,
  z: number,
  matWhite: THREE.Material,
  matSteel: THREE.Material,
  matDark: THREE.Material,
  matCyanGlow: THREE.MeshBasicMaterial
): { group: THREE.Group; pulseRing: THREE.Mesh } {
  const group = new THREE.Group();
  group.position.set(x, 0.22, z);

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.0, 8), matSteel);
  stand.position.y = 0.5;
  group.add(stand);

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.64, 0.4), matWhite);
  cabinet.position.y = 1.15;
  cabinet.castShadow = true;
  group.add(cabinet);

  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.04), matDark);
  panel.position.set(0, 1.2, 0.21);
  group.add(panel);

  for (const offsetX of [-0.18, 0.18]) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.85, 6), matDark);
    ant.position.set(offsetX, 1.85, 0);
    group.add(ant);
  }

  const pulseRing = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.38, 28), matCyanGlow);
  pulseRing.rotation.x = -Math.PI / 2;
  pulseRing.position.y = 0.08;
  group.add(pulseRing);

  return { group, pulseRing };
}

function buildUavModel(
  matWhite: THREE.Material,
  matDark: THREE.Material,
  matAccent: THREE.Material
): { group: THREE.Group; rotors: THREE.Mesh[]; scanCone: THREE.Mesh } {
  const group = new THREE.Group();

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.54), matWhite);
  body.castShadow = true;
  group.add(body);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.24), matAccent);
  stripe.position.y = 0.06;
  group.add(stripe);

  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 10), matDark);
  lens.position.y = -0.14;
  group.add(lens);

  const rotors: THREE.Mesh[] = [];
  const rotorMat = new THREE.MeshBasicMaterial({
    color: 0xd9f5ff,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });

  const offsets: [number, number][] = [
    [-0.58, -0.48],
    [0.58, -0.48],
    [-0.58, 0.48],
    [0.58, 0.48],
  ];
  for (const [ox, oz] of offsets) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.045, 0.055), matDark);
    arm.position.set(ox * 0.5, 0.02, oz * 0.5);
    arm.rotation.y = Math.atan2(-oz, ox);
    group.add(arm);

    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 8), matDark);
    motor.position.set(ox, 0.06, oz);
    group.add(motor);

    const blade = new THREE.Mesh(new THREE.CircleGeometry(0.32, 16), rotorMat);
    blade.rotation.x = -Math.PI / 2;
    blade.position.set(ox, 0.12, oz);
    group.add(blade);
    rotors.push(blade);
  }

  const scanCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.75, 4.1, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.11,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  scanCone.position.y = -2.2;
  group.add(scanCone);

  return { group, rotors, scanCone };
}

function buildSelectionFrame(matGold: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const barThickness = 0.09;
  const barHeight = 0.09;
  const north = new THREE.Mesh(new THREE.BoxGeometry(1, barHeight, barThickness), matGold);
  north.name = "north";
  const south = new THREE.Mesh(new THREE.BoxGeometry(1, barHeight, barThickness), matGold);
  south.name = "south";
  const east = new THREE.Mesh(new THREE.BoxGeometry(barThickness, barHeight, 1), matGold);
  east.name = "east";
  const west = new THREE.Mesh(new THREE.BoxGeometry(barThickness, barHeight, 1), matGold);
  west.name = "west";
  group.add(north, south, east, west);
  return group;
}

function positionSelectionFrame(frame: THREE.Group, rect: PlotRect, y: number): void {
  const pad = 0.1;
  const w = rect.w + pad * 2;
  const d = rect.d + pad * 2;
  frame.position.set(rect.x, y, rect.z);
  const north = frame.getObjectByName("north");
  const south = frame.getObjectByName("south");
  const east = frame.getObjectByName("east");
  const west = frame.getObjectByName("west");
  if (north) {
    north.scale.set(w, 1, 1);
    north.position.set(0, 0, -d / 2);
  }
  if (south) {
    south.scale.set(w, 1, 1);
    south.position.set(0, 0, d / 2);
  }
  if (east) {
    east.scale.set(1, 1, d);
    east.position.set(w / 2, 0, 0);
  }
  if (west) {
    west.scale.set(1, 1, d);
    west.position.set(-w / 2, 0, 0);
  }
}

function statusVietnamese(status: PlotHealth): { label: string; className: string } {
  if (status === "alert") {
    return { label: "Cảnh báo AWD ≤ -15 cm", className: "bg-red-600/90 text-white" };
  }
  if (status === "warn") {
    return { label: "Cận ngưỡng AWD", className: "bg-amber-500/95 text-slate-950" };
  }
  return { label: "Ổn định", className: "bg-emerald-600/90 text-white" };
}

function formatAwd(val: number): string {
  const sign = val > 0 ? "+" : "";
  return `${sign}${val.toFixed(1).replace(".", ",")} cm`;
}

export function Field3DScene({
  plots,
  selectedPlotId,
  onSelectPlot,
  mode,
  zoneFilter,
  staffFilterPlotIds = null,
  assigneeByPlot,
}: Field3DSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const badgeNodesRef = useRef<Record<string, HTMLDivElement | null>>({});
  const plotLabelNodesRef = useRef<Record<string, HTMLDivElement | null>>({});
  const uavBadgeRef = useRef<HTMLDivElement | null>(null);

  const [webglError, setWebglError] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId>("overview");
  const [autoRotate, setAutoRotate] = useState(false);
  const [showPlotLabels, setShowPlotLabels] = useState(true);
  const [hovered, setHovered] = useState<HoveredTooltip | null>(null);

  // Refs synced with React props so animation & pointer callbacks read fresh values without recreating WebGL
  const propsRef = useRef({
    plots,
    selectedPlotId,
    onSelectPlot,
    mode,
    zoneFilter,
    staffFilterPlotIds,
    autoRotate,
    showPlotLabels,
  });
  propsRef.current = {
    plots,
    selectedPlotId,
    onSelectPlot,
    mode,
    zoneFilter,
    staffFilterPlotIds,
    autoRotate,
    showPlotLabels,
  };

  const cameraTweenRef = useRef<{
    active: boolean;
    toPos: THREE.Vector3;
    toTarget: THREE.Vector3;
  }>({
    active: false,
    toPos: new THREE.Vector3(-5.5, 19.5, 22.5),
    toTarget: new THREE.Vector3(0, 0.2, 0.2),
  });

  const applyPreset = (presetId: CameraPresetId) => {
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePreset(presetId);
    cameraTweenRef.current = {
      active: true,
      toPos: new THREE.Vector3(...preset.position),
      toTarget: new THREE.Vector3(...preset.target),
    };
  };

  // Focus gently when zoneFilter changes
  useEffect(() => {
    if (zoneFilter === "A") applyPreset("zoneA");
    else if (zoneFilter === "TN") applyPreset("zoneTN");
    else if (zoneFilter === "B" || zoneFilter === "C") applyPreset("zoneBC");
    else applyPreset("overview");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoneFilter]);

  const alertCount = useMemo(
    () => plots.filter((p) => p.status === "alert").length,
    [plots]
  );

  useEffect(() => {
    const host = canvasHostRef.current;
    const container = containerRef.current;
    if (!host || !container) return;

    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = reducedMotionQuery.matches;
    const handleMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (e.matches) setAutoRotate(false);
    };
    reducedMotionQuery.addEventListener("change", handleMotionChange);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglError(
        "Trình duyệt hoặc thiết bị hiện chưa hỗ trợ WebGL 3D. Vui lòng chuyển sang chế độ Lưới 2D chi tiết."
      );
      return () => {
        reducedMotionQuery.removeEventListener("change", handleMotionChange);
      };
    }

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglError("Ngữ cảnh đồ họa 3D tạm gián đoạn. Vui lòng tải lại hoặc dùng Lưới 2D.");
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd7eaf5);
    scene.fog = new THREE.Fog(0xdcecf5, 42, 78);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.4, 120);
    camera.position.set(-5.5, 19.5, 22.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.minPolarAngle = 0.14;
    controls.maxPolarAngle = Math.PI / 2 - 0.14;
    controls.minDistance = 8.5;
    controls.maxDistance = 42;
    controls.target.set(0, 0.2, 0.2);
    controls.update();

    const cancelTweenOnUserStart = () => {
      cameraTweenRef.current.active = false;
    };
    controls.addEventListener("start", cancelTweenOnUserStart);

    // Lighting — warm agricultural daylight + soft sky bounce
    const hemiLight = new THREE.HemisphereLight(0xe4f5ff, 0x3b4e2b, 1.05);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff7e2, 1.85);
    sunLight.position.set(18, 28, 14);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 6;
    sunLight.shadow.camera.far = 68;
    sunLight.shadow.camera.left = -22;
    sunLight.shadow.camera.right = 22;
    sunLight.shadow.camera.top = 18;
    sunLight.shadow.camera.bottom = -18;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x9bd7ff, 0.48);
    rimLight.position.set(-20, 14, -18);
    scene.add(rimLight);

    // Procedural Textures (zero external network fetches)
    const riceOkTex = createRiceCanopyTexture(["#2f6f2c", "#4b9c3e", "#87bf4d"], 12);
    const riceWarnTex = createRiceCanopyTexture(["#5f6f27", "#9ba635", "#d3be4e"], 12);
    const riceAlertTex = createRiceCanopyTexture(["#6e5423", "#a87a2d", "#d4a448"], 12);
    const riceControlTex = createRiceCanopyTexture(["#5b742c", "#859f41", "#b7be58"], 10);
    const waterFlowTex = createWaterFlowTexture();
    const soilTex = createSoilTexture();

    // Shared materials
    const matPlinthSide = new THREE.MeshStandardMaterial({
      color: 0x3f3124,
      roughness: 0.92,
      metalness: 0.02,
    });
    const matSoilBed = new THREE.MeshStandardMaterial({
      map: soilTex,
      color: 0x7c654c,
      roughness: 0.92,
      metalness: 0.02,
    });
    const matBund = new THREE.MeshStandardMaterial({
      color: 0x67523a,
      roughness: 0.9,
      metalness: 0.02,
    });
    const matGrassTrim = new THREE.MeshStandardMaterial({
      color: 0x4c7138,
      roughness: 0.85,
    });
    const matCanalWall = new THREE.MeshStandardMaterial({
      color: 0x7d8a8e,
      roughness: 0.8,
      metalness: 0.1,
    });
    const matCanalWater = new THREE.MeshStandardMaterial({
      map: waterFlowTex,
      color: 0x2ba4dc,
      roughness: 0.16,
      metalness: 0.25,
      transparent: true,
      opacity: 0.9,
    });
    const matPlotWater = new THREE.MeshStandardMaterial({
      color: 0x2ea6d9,
      roughness: 0.14,
      metalness: 0.28,
      transparent: true,
      opacity: 0.78,
    });
    const matWhite = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.35,
      metalness: 0.15,
    });
    const matSteel = new THREE.MeshStandardMaterial({
      color: 0xb8c4cc,
      roughness: 0.32,
      metalness: 0.65,
    });
    const matSolar = new THREE.MeshStandardMaterial({
      color: 0x163868,
      roughness: 0.22,
      metalness: 0.45,
    });
    const matDark = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.5,
      metalness: 0.3,
    });
    const matGateBlue = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.38,
      metalness: 0.35,
    });
    const matEmeraldLed = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const matCyanLed = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const matCyanGlow = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
    });
    const matAlertRed = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.55,
      roughness: 0.35,
    });
    const matUavAccent = new THREE.MeshStandardMaterial({
      color: 0x1b5e20,
      roughness: 0.35,
    });
    const matSelectionGold = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const matHoverOutline = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
    });

    // Ambient surrounding terrain plane
    const groundPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({ color: 0xc5dcc8, roughness: 0.96 })
    );
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.position.y = -0.82;
    groundPlane.receiveShadow = true;
    scene.add(groundPlane);

    // Subtle SCADA ground grid under the field plinth
    const gridHelper = new THREE.GridHelper(56, 28, 0x94b5a2, 0xb0ccbc);
    gridHelper.position.y = -0.8;
    scene.add(gridHelper);

    // Raised dark-earth 5,0 ha diorama plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(33.8, 0.82, 22.2),
      [
        matPlinthSide,
        matPlinthSide,
        matSoilBed,
        matPlinthSide,
        matPlinthSide,
        matPlinthSide,
      ]
    );
    plinth.position.y = -0.41;
    plinth.receiveShadow = true;
    scene.add(plinth);

    // Raised earthen bund beds under each of the 4 zones (shows crisp individual plot bunds in gaps)
    const zoneBeds: [number, number, number, number][] = [
      [-6.8, -5.3, 18.4, 10.0], // Khu A
      [9.7, -5.3, 12.6, 10.0], // Khu TN
      [-5.4, 5.8, 21.2, 9.0], // Khu B
      [11.15, 5.8, 9.7, 9.0], // Khu C
    ];
    for (const [bx, bz, bw, bd] of zoneBeds) {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.14, bd), matBund);
      bed.position.set(bx, 0.07, bz);
      bed.receiveShadow = true;
      scene.add(bed);
    }

    // Perimeter "Bờ ngăn, cống điều tiết" embankment walls with green shoulder trim
    const perimeterSpecs: [number, number, number, number][] = [
      [0, -10.8, 33.4, 0.52], // North
      [0, 10.8, 33.4, 0.52], // South
      [-16.55, 0, 0.52, 21.6], // West
      [16.55, 0, 0.52, 21.6], // East
    ];
    for (const [px, pz, pw, pd] of perimeterSpecs) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.24, pd), matBund);
      wall.position.set(px, 0.12, pz);
      wall.castShadow = true;
      wall.receiveShadow = true;
      scene.add(wall);

      const grass = new THREE.Mesh(new THREE.BoxGeometry(pw * 0.96, 0.04, pd * 0.96), matGrassTrim);
      grass.position.set(px, 0.25, pz);
      scene.add(grass);
    }

    // Center Horizontal Canal — Mương tưới tiêu chính + North/South feeder channels
    const mainCanalWallN = new THREE.Mesh(new THREE.BoxGeometry(32.5, 0.16, 0.1), matCanalWall);
    mainCanalWallN.position.set(0, 0.08, -0.1);
    scene.add(mainCanalWallN);

    const mainCanalWallS = new THREE.Mesh(new THREE.BoxGeometry(32.5, 0.16, 0.1), matCanalWall);
    mainCanalWallS.position.set(0, 0.08, 1.1);
    scene.add(mainCanalWallS);

    const mainWater = new THREE.Mesh(new THREE.PlaneGeometry(32.5, 1.12), matCanalWater);
    mainWater.rotation.x = -Math.PI / 2;
    mainWater.position.set(0, 0.095, 0.5);
    mainWater.receiveShadow = true;
    scene.add(mainWater);

    // Vertical feeder canal between Khu A and Khu TN
    const northFeederWater = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 10.4), matCanalWater);
    northFeederWater.rotation.x = -Math.PI / 2;
    northFeederWater.position.set(2.9, 0.09, -5.25);
    scene.add(northFeederWater);

    // Vertical feeder canal between Khu B and Khu C
    const southFeederWater = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 9.4), matCanalWater);
    southFeederWater.rotation.x = -Math.PI / 2;
    southFeederWater.position.set(5.75, 0.09, 5.8);
    scene.add(southFeederWater);

    // Sluice gates ("cống điều tiết") along main canal & zone intakes
    const sluiceSpecs: [number, number, number][] = [
      [-15.9, 0.5, Math.PI / 2],
      [15.9, 0.5, Math.PI / 2],
      [2.9, -0.1, 0],
      [5.75, 1.1, 0],
      [-6.8, -0.1, 0],
      [-5.4, 1.1, 0],
    ];
    for (const [sx, sz, rot] of sluiceSpecs) {
      scene.add(buildSluiceGate(sx, sz, rot, matSteel, matGateBlue));
    }

    // Build all 55 Plots
    const plotHandles: PlotVisualHandle[] = [];
    const pickableMeshes: THREE.Object3D[] = [];

    const qrStakeGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6);
    const qrCapGeo = new THREE.BoxGeometry(0.09, 0.09, 0.025);
    const awdTubeGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.24, 10);
    const sensorPostGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.62, 8);
    const sensorHeadGeo = new THREE.BoxGeometry(0.14, 0.1, 0.14);
    const alertPinConeGeo = new THREE.ConeGeometry(0.14, 0.34, 8);
    const alertPinOrbGeo = new THREE.SphereGeometry(0.13, 10, 10);

    for (const plot of propsRef.current.plots) {
      const rect = computePlotRect(plot);
      const group = new THREE.Group();
      group.position.set(rect.x, 0, rect.z);

      const isFlooded = plot.waterRegime === "flooded";
      const canopyHeight =
        plot.zone === "C" ? 0.32 : plot.status === "alert" ? 0.28 : 0.36;

      // Water surface or moist soil floor inside the plot
      let waterMesh: THREE.Mesh | undefined;
      if (isFlooded) {
        waterMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(rect.w - 0.06, rect.d - 0.06),
          matPlotWater
        );
        waterMesh.rotation.x = -Math.PI / 2;
        waterMesh.position.y = 0.165;
        group.add(waterMesh);
      }

      const canopyTex =
        plot.zone === "C"
          ? riceControlTex
          : plot.status === "alert"
          ? riceAlertTex
          : plot.status === "warn"
          ? riceWarnTex
          : riceOkTex;

      const baseColor = new THREE.Color(getPlotBaseColor(plot));
      const dimColor = baseColor.clone().lerp(new THREE.Color(0x526158), 0.72);

      const canopyMat = new THREE.MeshStandardMaterial({
        map: canopyTex,
        bumpMap: canopyTex,
        bumpScale: 0.04,
        color: baseColor.clone(),
        roughness: 0.76,
        metalness: 0.03,
      });

      // Flooded plots leave a narrow gleaming water border around the rice canopy
      const inset = isFlooded ? 0.22 : 0.06;
      const canopyGeo = new THREE.BoxGeometry(
        Math.max(0.4, rect.w - inset),
        canopyHeight,
        Math.max(0.4, rect.d - inset)
      );
      const canopy = new THREE.Mesh(canopyGeo, canopyMat);
      const baseCanopyY = 0.14 + canopyHeight / 2;
      canopy.position.y = baseCanopyY;
      canopy.castShadow = true;
      canopy.receiveShadow = true;
      canopy.userData = { plotId: plot.id };
      group.add(canopy);
      pickableMeshes.push(canopy);

      // Tiny QR stake on front-left corner
      const stake = new THREE.Mesh(qrStakeGeo, matWhite);
      stake.position.set(-rect.w / 2 + 0.16, 0.32, rect.d / 2 - 0.16);
      group.add(stake);
      const qrCap = new THREE.Mesh(qrCapGeo, matDark);
      qrCap.position.set(-rect.w / 2 + 0.16, 0.54, rect.d / 2 - 0.16);
      group.add(qrCap);

      // Khu TN equipment: silver automatic water-level sensor post on all 12 plots + AWD tube on CT2/CT3
      if (plot.hasAutoWaterSensor) {
        const post = new THREE.Mesh(sensorPostGeo, matSteel);
        post.position.set(rect.w / 2 - 0.26, 0.44, -rect.d / 2 + 0.26);
        post.castShadow = true;
        group.add(post);

        const head = new THREE.Mesh(sensorHeadGeo, matWhite);
        head.position.set(rect.w / 2 - 0.26, 0.76, -rect.d / 2 + 0.26);
        group.add(head);

        const led = new THREE.Mesh(
          new THREE.SphereGeometry(0.038, 6, 6),
          plot.status === "alert" ? matAlertRed : matEmeraldLed
        );
        led.position.set(rect.w / 2 - 0.26, 0.84, -rect.d / 2 + 0.26);
        group.add(led);
      }

      if (plot.zone === "TN" && plot.waterRegime === "awd") {
        const tube = new THREE.Mesh(awdTubeGeo, matWhite);
        tube.position.set(-rect.w / 2 + 0.38, 0.24, -rect.d / 2 + 0.32);
        group.add(tube);
      }

      // Alert beacon ring + rising warning pin for AWD <= -15 cm
      let alertRing: THREE.Mesh | undefined;
      let alertPin: THREE.Group | undefined;
      if (plot.status === "alert") {
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xef4444,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
        });
        const ringRadius = Math.min(rect.w, rect.d) * 0.34;
        alertRing = new THREE.Mesh(
          new THREE.RingGeometry(ringRadius * 0.72, ringRadius, 24),
          ringMat
        );
        alertRing.rotation.x = -Math.PI / 2;
        alertRing.position.y = baseCanopyY + canopyHeight / 2 + 0.06;
        group.add(alertRing);

        alertPin = new THREE.Group();
        const pinTip = new THREE.Mesh(alertPinConeGeo, matAlertRed);
        pinTip.rotation.x = Math.PI;
        pinTip.position.y = 0;
        const pinOrb = new THREE.Mesh(alertPinOrbGeo, matAlertRed);
        pinOrb.position.y = 0.22;
        const pinDot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), matWhite);
        pinDot.position.set(0, 0.22, 0.1);
        alertPin.add(pinTip, pinOrb, pinDot);
        alertPin.position.y = 1.08;
        group.add(alertPin);
      }

      scene.add(group);
      plotHandles.push({
        plot,
        rect,
        group,
        canopy,
        canopyMat,
        baseColor,
        dimColor,
        baseCanopyY,
        waterMesh,
        alertRing,
        alertPin,
      });
    }

    // Physical 3D AIoT Equipment Models
    const t1 = buildWeatherStation(-15.85, -10.3, matWhite, matSteel, matSolar, matEmeraldLed);
    const t2 = buildWeatherStation(15.85, -10.3, matWhite, matSteel, matSolar, matEmeraldLed);
    scene.add(t1.group, t2.group);

    // 04 Camera quan sát around central canal & corners
    const camSpecs: [number, number, number][] = [
      [-15.65, 0.5, Math.PI * 0.45],
      [2.9, 0.5, Math.PI * 0.15],
      [15.65, 0.5, -Math.PI * 0.45],
      [-15.65, 10.2, Math.PI * 0.72],
    ];
    for (const [cx, cz, cyaw] of camSpecs) {
      scene.add(buildCameraPole(cx, cz, cyaw, matWhite, matSteel, matDark, matCyanLed));
    }

    // Gateway Truyền dữ liệu on left bank
    const gateway = buildGatewayStation(-16.15, 2.6, matWhite, matSteel, matDark, matCyanGlow);
    scene.add(gateway.group);

    // Hovering / Patrolling Agricultural UAV
    const uav = buildUavModel(matWhite, matDark, matUavAccent);
    uav.group.position.set(-2.5, 4.4, -3.2);
    scene.add(uav.group);

    // Selection & Hover 3D frames
    const selectedFrame = buildSelectionFrame(matSelectionGold);
    scene.add(selectedFrame);

    const hoverFrame = buildSelectionFrame(matHoverOutline);
    hoverFrame.visible = false;
    scene.add(hoverFrame);

    // Pointer Raycasting (Hover + Click)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let hoveredPlotId: string | null = null;
    let pointerDownPos: { x: number; y: number } | null = null;

    const getIntersectedPlot = (clientX: number, clientY: number): PlotVisualHandle | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(pickableMeshes, false);
      if (hits.length === 0) return null;
      const plotId = hits[0].object.userData?.plotId as string | undefined;
      if (!plotId) return null;
      return plotHandles.find((h) => h.plot.id === plotId) ?? null;
    };

    const onPointerMove = (ev: PointerEvent) => {
      const hit = getIntersectedPlot(ev.clientX, ev.clientY);
      if (hit) {
        hoveredPlotId = hit.plot.id;
        renderer.domElement.style.cursor = "pointer";
        const bounds = container.getBoundingClientRect();
        const tx = Math.min(bounds.width - 215, Math.max(12, ev.clientX - bounds.left + 14));
        const ty = Math.min(bounds.height - 108, Math.max(12, ev.clientY - bounds.top - 12));
        setHovered({ plot: hit.plot, x: tx, y: ty });
      } else {
        if (hoveredPlotId !== null) {
          hoveredPlotId = null;
          renderer.domElement.style.cursor = "grab";
          setHovered(null);
        }
      }
    };

    const onPointerLeave = () => {
      hoveredPlotId = null;
      renderer.domElement.style.cursor = "grab";
      setHovered(null);
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (!pointerDownPos) return;
      const dx = ev.clientX - pointerDownPos.x;
      const dy = ev.clientY - pointerDownPos.y;
      pointerDownPos = null;
      if (Math.hypot(dx, dy) > 6) return;
      const hit = getIntersectedPlot(ev.clientX, ev.clientY);
      if (hit) {
        propsRef.current.onSelectPlot(hit.plot);
      }
    };

    renderer.domElement.style.cursor = "grab";
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerleave", onPointerLeave);
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    // ResizeObserver for crisp responsive viewport
    const resizeObserver = new ResizeObserver(() => {
      const nextW = Math.max(container.clientWidth, 300);
      const nextH = Math.max(container.clientHeight, 300);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    });
    resizeObserver.observe(container);

    // Reusable vector for 3D -> 2D HTML label projection
    const projVec = new THREE.Vector3();
    const uavAnchorVec = new THREE.Vector3();
    const clock = new THREE.Clock();
    let rafId = 0;

    const projectToOverlay = (
      worldPos: THREE.Vector3,
      el: HTMLDivElement | null,
      viewW: number,
      viewH: number,
      visible: boolean
    ) => {
      if (!el) return;
      if (!visible) {
        el.style.opacity = "0";
        return;
      }
      projVec.copy(worldPos).project(camera);
      const inView =
        projVec.z >= -1 &&
        projVec.z <= 1 &&
        projVec.x >= -0.96 &&
        projVec.x <= 0.96 &&
        projVec.y >= -0.92 &&
        projVec.y <= 0.92;
      if (!inView) {
        el.style.opacity = "0";
        return;
      }
      const px = (projVec.x * 0.5 + 0.5) * viewW;
      const py = (-projVec.y * 0.5 + 0.5) * viewH;
      el.style.opacity = "1";
      el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`;
    };

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const {
        selectedPlotId: curSelectedId,
        mode: curMode,
        zoneFilter: curZone,
        staffFilterPlotIds: curStaffPlotIds,
        autoRotate: curAutoRotate,
        showPlotLabels: curShowLabels,
      } = propsRef.current;

      // Camera preset tween
      if (cameraTweenRef.current.active) {
        const lerpAlpha = reducedMotion ? 1 : Math.min(1, dt * 5.2);
        camera.position.lerp(cameraTweenRef.current.toPos, lerpAlpha);
        controls.target.lerp(cameraTweenRef.current.toTarget, lerpAlpha);
        if (
          camera.position.distanceTo(cameraTweenRef.current.toPos) < 0.06 &&
          controls.target.distanceTo(cameraTweenRef.current.toTarget) < 0.06
        ) {
          cameraTweenRef.current.active = false;
        }
      }

      controls.autoRotate = !reducedMotion && curAutoRotate;
      controls.autoRotateSpeed = 0.55;
      controls.update();
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -16, 16);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0, 3);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -11, 11);

      // Animate flowing water, weather anemometers, gateway pulse, and patrolling UAV
      if (!reducedMotion) {
        waterFlowTex.offset.x -= dt * 0.34;
        t1.anemometer.rotation.y += dt * 4.2;
        t2.anemometer.rotation.y += dt * 4.8;

        const gwPhase = (elapsed * 0.9) % 1;
        const gwScale = 1 + gwPhase * 2.2;
        gateway.pulseRing.scale.set(gwScale, gwScale, 1);
        matCyanGlow.opacity = (1 - gwPhase) * 0.72;

        // Smooth figure-8 patrol over 5,0 ha field
        const uavT = elapsed * 0.22;
        const nextX = Math.sin(uavT) * 11.2;
        const nextZ = Math.sin(uavT * 2) * 5.4;
        const dx = Math.cos(uavT) * 11.2;
        const dz = Math.cos(uavT * 2) * 10.8;
        uav.group.position.set(nextX, 4.35 + Math.sin(elapsed * 2.2) * 0.12, nextZ);
        uav.group.rotation.y = Math.atan2(dx, dz);
        uav.group.rotation.z = Math.sin(uavT) * 0.06;
        for (const r of uav.rotors) {
          r.rotation.z += dt * 26;
        }
      }

      // Update 55 plots (filter dimming, wind sway, hover lift, alert beacons, selection frame)
      const viewW = container.clientWidth;
      const viewH = container.clientHeight;
      let selectedHandle: PlotVisualHandle | null = null;
      let hoverHandle: PlotVisualHandle | null = null;

      for (const h of plotHandles) {
        const matchesZone = curZone === "ALL" || h.plot.zone === curZone;
        const matchesMode = curMode === "main5ha" || Boolean(h.plot.pilotIncluded);
        const matchesStaff = !curStaffPlotIds || curStaffPlotIds.has(h.plot.id);
        const isMatched = matchesZone && matchesMode && matchesStaff;
        const isSelected = h.plot.id === curSelectedId;
        const isHovered = h.plot.id === hoveredPlotId;

        if (isSelected) selectedHandle = h;
        if (isHovered) hoverHandle = h;

        const targetColor = isMatched ? h.baseColor : h.dimColor;
        h.canopyMat.color.lerp(targetColor, Math.min(1, dt * 8));
        h.canopyMat.emissive.setHex(
          isSelected ? 0x264d16 : isHovered ? 0x1a3812 : 0x000000
        );
        h.canopyMat.emissiveIntensity = isSelected ? 0.55 : isHovered ? 0.35 : 0;

        const lift = isHovered ? 0.14 : isSelected ? 0.09 : isMatched ? 0 : -0.08;
        const targetY = h.baseCanopyY + lift;
        h.canopy.position.y += (targetY - h.canopy.position.y) * Math.min(1, dt * 10);

        // Subtle ST25 canopy wind sway
        if (!reducedMotion && isMatched) {
          const wave = Math.sin(elapsed * 1.7 + h.rect.x * 0.25 + h.rect.z * 0.2);
          h.canopy.rotation.z = wave * 0.012;
        } else {
          h.canopy.rotation.z = 0;
        }

        // Alert ring + rising warning pin animation
        if (h.alertRing && h.alertPin) {
          h.alertRing.visible = isMatched;
          h.alertPin.visible = isMatched;
          if (isMatched && !reducedMotion) {
            const p = (elapsed * 1.25 + h.rect.x * 0.1) % 1;
            const s = 0.88 + p * 0.45;
            h.alertRing.scale.set(s, s, 1);
            (h.alertRing.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.85;
            h.alertPin.position.y = 1.05 + Math.sin(elapsed * 3.1 + h.rect.z) * 0.12;
            h.alertPin.rotation.y += dt * 1.4;
          }
        }

        // Project crisp HTML plot label
        const labelEl = plotLabelNodesRef.current[h.plot.id] ?? null;
        const showThisLabel = curShowLabels && (isMatched || isSelected);
        if (labelEl) {
          projVec.set(h.rect.x, h.baseCanopyY + 0.34, h.rect.z);
          projectToOverlay(projVec, labelEl, viewW, viewH, showThisLabel);
        }
      }

      if (selectedHandle) {
        selectedFrame.visible = true;
        const pulse = reducedMotion ? 0 : Math.sin(elapsed * 4) * 0.03;
        positionSelectionFrame(
          selectedFrame,
          selectedHandle.rect,
          selectedHandle.baseCanopyY + 0.22 + pulse
        );
      } else {
        selectedFrame.visible = false;
      }

      if (hoverHandle && hoverHandle !== selectedHandle) {
        hoverFrame.visible = true;
        positionSelectionFrame(
          hoverFrame,
          hoverHandle.rect,
          hoverHandle.baseCanopyY + 0.25
        );
      } else {
        hoverFrame.visible = false;
      }

      // Project Zone, Canal & Equipment HTML Badges
      for (const badge of STATIC_BADGES) {
        projectToOverlay(
          badge.position,
          badgeNodesRef.current[badge.id] ?? null,
          viewW,
          viewH,
          true
        );
      }

      uavAnchorVec.set(
        uav.group.position.x,
        uav.group.position.y + 0.58,
        uav.group.position.z
      );
      projectToOverlay(uavAnchorVec, uavBadgeRef.current, viewW, viewH, true);

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      reducedMotionQuery.removeEventListener("change", handleMotionChange);
      resizeObserver.disconnect();
      controls.removeEventListener("start", cancelTweenOnUserStart);
      controls.dispose();
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerleave", onPointerLeave);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            for (const m of obj.material) m.dispose();
          } else {
            obj.material.dispose();
          }
        }
      });
      riceOkTex.dispose();
      riceWarnTex.dispose();
      riceAlertTex.dispose();
      riceControlTex.dispose();
      waterFlowTex.dispose();
      soilTex.dispose();
      renderer.dispose();
      if (host.contains(renderer.domElement)) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div className="flex h-full min-h-[420px] w-full flex-col items-center justify-center rounded-2xl border border-emerald-900/20 bg-emerald-950/5 p-6 text-center">
        <AlertTriangle className="mb-3 h-8 w-8 text-amber-700" aria-hidden="true" />
        <p className="text-base font-semibold text-slate-900">
          Không thể khởi tạo khung hình 3D WebGL
        </p>
        <p className="mt-1 max-w-md text-sm text-slate-600">{webglError}</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative h-full min-h-[440px] w-full overflow-hidden rounded-2xl border border-emerald-900/20 bg-[#d7eaf5] select-none"
      aria-label="Bản đồ 3D tương tác cánh đồng ST25 5,0 ha xã Đồng Tiến"
    >
      {/* WebGL Canvas Host */}
      <div ref={canvasHostRef} className="h-full w-full" />

      {/* Projected 3D -> 2D Sharp Vietnamese HTML Badges */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {STATIC_BADGES.map((badge) => (
          <div
            key={badge.id}
            ref={(el) => {
              badgeNodesRef.current[badge.id] = el;
            }}
            style={{ opacity: 0, willChange: "transform" }}
            className={
              badge.kind === "zone"
                ? "absolute top-0 left-0 rounded-lg border border-white/25 bg-[#0b1f13]/88 px-2.5 py-1 text-white shadow-md backdrop-blur-xs"
                : badge.kind === "canal"
                ? "absolute top-0 left-0 rounded-full border border-sky-200/50 bg-[#0c4a6e]/90 px-2.5 py-0.5 text-[11px] font-semibold tracking-tight text-sky-50 shadow-sm"
                : "absolute top-0 left-0 rounded-md border border-emerald-300/40 bg-[#0f291a]/90 px-2 py-0.5 text-[10px] font-semibold text-emerald-100 shadow-sm"
            }
          >
            <div className="whitespace-nowrap text-[11px] font-bold leading-tight">
              {badge.text}
            </div>
            {badge.sub && (
              <div className="whitespace-nowrap text-[10px] font-medium text-emerald-200/90 leading-tight">
                {badge.sub}
              </div>
            )}
          </div>
        ))}

        {/* Moving UAV Badge */}
        <div
          ref={uavBadgeRef}
          style={{ opacity: 0, willChange: "transform" }}
          className="absolute top-0 left-0 rounded-full border border-sky-300/60 bg-[#0b1f13]/90 px-2 py-0.5 text-[10px] font-bold text-sky-200 shadow-sm"
        >
          UAV · Chuyến 3/8
        </div>

        {/* Crisp Plot Code Labels */}
        {plots.map((plot) => {
          const isSelected = plot.id === selectedPlotId;
          const isAlert = plot.status === "alert";
          return (
            <div
              key={plot.id}
              ref={(el) => {
                plotLabelNodesRef.current[plot.id] = el;
              }}
              style={{ opacity: 0, willChange: "transform" }}
              className={`num absolute top-0 left-0 whitespace-nowrap rounded px-1 py-0.5 text-[9px] font-bold leading-none shadow-xs sm:text-[10px] ${
                isSelected
                  ? "border border-amber-300 bg-amber-400 text-slate-950 shadow-md"
                  : isAlert
                  ? "border border-red-200/80 bg-red-700/95 text-white"
                  : plot.status === "warn"
                  ? "border border-amber-200/70 bg-amber-900/85 text-amber-100"
                  : "border border-white/20 bg-[#0b1f13]/72 text-white"
              }`}
            >
              {plot.id}
            </div>
          );
        })}
      </div>

      {/* Unified Top HUD Bar (Camera Presets + Scene Toggles — fits 1 single row cleanly) */}
      <div className="pointer-events-none absolute top-2.5 right-2.5 left-2.5 z-20 flex flex-wrap items-center justify-between gap-1.5">
        <div className="pointer-events-auto flex max-w-full flex-wrap items-center gap-0.5 rounded-xl border border-white/15 bg-[#0b1f13]/88 p-1 shadow-lg backdrop-blur-md">
          {CAMERA_PRESETS.map((preset) => {
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`min-h-[36px] cursor-pointer whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-300 ${
                  active
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-emerald-100/90 hover:bg-white/10 hover:text-white"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="pointer-events-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => setAutoRotate((prev) => !prev)}
            aria-pressed={autoRotate}
            aria-label="Tự xoay nhẹ"
            className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1 text-[11px] font-semibold shadow-md backdrop-blur-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-300 ${
              autoRotate
                ? "border-emerald-400/60 bg-emerald-700/95 text-white"
                : "border-white/15 bg-[#0b1f13]/88 text-emerald-100 hover:bg-[#143522]"
            }`}
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Xoay 3D</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPlotLabels((prev) => !prev)}
            aria-pressed={showPlotLabels}
            aria-label="Hiện nhãn ô"
            className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1 text-[11px] font-semibold shadow-md backdrop-blur-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-300 ${
              showPlotLabels
                ? "border-emerald-400/60 bg-emerald-700/95 text-white"
                : "border-white/15 bg-[#0b1f13]/88 text-emerald-100 hover:bg-[#143522]"
            }`}
          >
            {showPlotLabels ? (
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">Nhãn ô</span>
          </button>
        </div>
      </div>

      {/* Bottom Legend & Interaction Hint */}
      <div className="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 z-20 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/15 bg-[#0b1f13]/88 px-3 py-1.5 text-[11px] font-medium text-emerald-50 shadow-md backdrop-blur-md">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            Ổn định
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            Cận ngưỡng (-13..-14,5 cm)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
            <span className="num">Vượt AWD -15 cm ({alertCount} ô)</span>
          </span>
          <span className="hidden items-center gap-1.5 sm:inline-flex">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
            Ngập nước (CT1/CT4/C01)
          </span>
        </div>

        <span className="hidden items-center gap-1.5 rounded-xl border border-white/15 bg-[#0b1f13]/82 px-2.5 py-1.5 text-[11px] text-emerald-100/90 backdrop-blur-md lg:inline-flex">
          <Layers className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
          Kéo xoay 3D · Cuộn thu phóng · Nhấn chọn ô ruộng
        </span>
      </div>

      {/* Crisp Hover Tooltip */}
      {hovered && (
        <div
          style={{ left: hovered.x, top: hovered.y }}
          className="pointer-events-none absolute z-30 w-[205px] rounded-xl border border-white/20 bg-[#0b1f13]/95 p-2.5 text-white shadow-xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="num inline-flex items-center gap-1 text-xs font-bold text-amber-300">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {hovered.plot.id} · Khu {hovered.plot.zone}
            </span>
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                statusVietnamese(hovered.plot.status).className
              }`}
            >
              {hovered.plot.status === "alert"
                ? "≤ -15 cm"
                : hovered.plot.status === "warn"
                ? "Cận ngưỡng"
                : "Ổn định"}
            </span>
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="rounded bg-white/8 px-1.5 py-1">
              <div className="text-[10px] text-emerald-200/80">Mực nước AWD</div>
              <div className="num font-bold text-sky-200">
                <Droplets className="mr-0.5 inline h-3 w-3" aria-hidden="true" />
                {formatAwd(hovered.plot.awdCm)}
              </div>
            </div>
            <div className="rounded bg-white/8 px-1.5 py-1">
              <div className="text-[10px] text-emerald-200/80">Độ ẩm đất</div>
              <div className="num font-bold text-emerald-200">
                {hovered.plot.soilMoisturePct}%
              </div>
            </div>
          </div>
          <div className="mt-1.5 truncate text-[10px] text-emerald-100/85">
            {hovered.plot.stage}
          </div>
          {assigneeByPlot?.[hovered.plot.id] && (
            <div className="mt-1 truncate border-t border-white/10 pt-1 text-[10px] font-semibold text-amber-200">
              Trực ô: {assigneeByPlot[hovered.plot.id]}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default Field3DScene;
