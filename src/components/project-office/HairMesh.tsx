"use client";

/**
 * アバターの髪（男性16種・女性16種）。
 * 頭の輪郭に沿った厚みのある面を、毛束の塊・分け目・毛先の細りで髪らしくする。
 * - かぶりは頭頂の束と毛流れで輪郭がうねる。根元は暗く、稜線にハイライト
 * - 前髪は毛先が細く、端は横髪へ丸くつながる
 * - ロングやボブは顔に沿って落ち、表面の束で輪郭が一本の板にならない
 * - ポニーテール・おだんご・三つ編みは、ねじれた束として組む
 * 座標：正面が +z。角度 phi は正面が 0、右（+x）が +π/2。
 */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { AvatarLook } from "@/lib/project-office/types";
import { resolveHairStyleId } from "@/lib/project-office/avatarLooks";

/**
 * 頭の形（中心の高さと半径）。profile があれば、その高さでの頭の実際の半径を使う
 * （四角顔・面長など、楕円より角ばった顔でも髪が浮かないように）。
 */
export type HeadShape = { cy: number; rx: number; ry: number; profile?: (y: number) => number };

type Fringe =
  | "none"
  | "bangs"
  | "heavy"
  | "side"
  | "center"
  | "curtain"
  | "messy"
  | "crop"
  | "slick";

type Back = "short" | "ears" | "bowl" | "bob" | "lob" | "long" | "longer";

type Extra =
  | "none"
  | "spikes"
  | "curls"
  | "fauxhawk"
  | "ponytail"
  | "pigtails"
  | "bun"
  | "halfbun"
  | "braid"
  | "updo";

type Style = {
  fringe: Fringe;
  back: Back;
  extra?: Extra;
  /** 毛先のウェーブ */
  waves?: number;
  /** 毛先の向き：+ で外はね、- で内巻き */
  flip?: number;
  /** ふんわり度（かぶりの厚み） */
  volume?: number;
  /** 前髪の流れる向き（side 用） */
  dir?: 1 | -1;
};

const STYLES: Record<string, Style> = {
  m_messy: { fringe: "messy", back: "short", volume: 1.18 },
  m_center_part: { fringe: "center", back: "short", volume: 1.02 },
  m_bowl: { fringe: "heavy", back: "bowl", volume: 1.08 },
  m_spiky: { fringe: "crop", back: "short", extra: "spikes", volume: 0.92 },
  m_wavy: { fringe: "side", back: "ears", waves: 1.15, volume: 1.16, dir: -1 },
  m_curtain: { fringe: "curtain", back: "ears", volume: 1.06 },
  m_side_sweep: { fringe: "side", back: "short", dir: 1, volume: 1.04 },
  m_crop: { fringe: "crop", back: "short", volume: 0.88 },
  m_buzz: { fringe: "none", back: "short", volume: 0.38 },
  m_mushroom: { fringe: "bangs", back: "bowl", volume: 1.2 },
  m_formal_part: { fringe: "slick", back: "short", dir: 1, volume: 0.82 },
  m_split_fringe: { fringe: "center", back: "short", volume: 1.08 },
  m_curly: { fringe: "messy", back: "short", extra: "curls", volume: 1.08 },
  m_textured: { fringe: "messy", back: "short", volume: 1.02 },
  m_fauxhawk: { fringe: "slick", back: "short", extra: "fauxhawk", volume: 0.74 },
  m_schoolboy: { fringe: "bangs", back: "short", volume: 0.96 },

  f_long_bangs: { fringe: "bangs", back: "long", volume: 1.04 },
  f_shoulder_bob: { fringe: "side", back: "lob", flip: 0.55, dir: 1, volume: 1.06 },
  f_blunt_bob: { fringe: "bangs", back: "bob", flip: -0.35, volume: 1.05 },
  f_long_waves: { fringe: "center", back: "longer", waves: 1.55, volume: 1.1 },
  f_ponytail: { fringe: "side", back: "short", extra: "ponytail", dir: -1, volume: 0.78 },
  f_pigtails: { fringe: "bangs", back: "short", extra: "pigtails", volume: 0.92 },
  f_aline_bob: { fringe: "center", back: "lob", flip: -0.28, volume: 1.04 },
  f_side_braid: { fringe: "side", back: "short", extra: "braid", dir: 1, volume: 0.96 },
  f_high_bun: { fringe: "slick", back: "short", extra: "bun", dir: -1, volume: 0.8 },
  f_braided_updo: { fringe: "bangs", back: "short", extra: "updo", volume: 0.9 },
  f_wavy_bob: { fringe: "side", back: "bob", waves: 1.25, flip: 0.45, dir: -1, volume: 1.08 },
  f_long_center: { fringe: "center", back: "long", volume: 1.05 },
  f_half_bun: { fringe: "bangs", back: "long", extra: "halfbun", volume: 1.02 },
  f_long_blunt: { fringe: "heavy", back: "longer", volume: 1.06 },
  f_layered: { fringe: "curtain", back: "long", waves: 0.7, flip: 0.42, volume: 1.1 },
  f_inward_curl: { fringe: "bangs", back: "bob", flip: -1, volume: 1.06 },
};

/** 後ろ髪の長さ（頭の中心からの下がり幅）と、横の生え際の低さ */
const BACK_LEN: Record<Back, { drop: number; side: number }> = {
  short: { drop: 0, side: 0.5 },
  ears: { drop: 0.06, side: 0.57 },
  bowl: { drop: 0, side: 0.58 },
  bob: { drop: 0.22, side: 0.62 },
  lob: { drop: 0.36, side: 0.62 },
  long: { drop: 0.72, side: 0.62 },
  longer: { drop: 0.9, side: 0.62 },
};

function smooth01(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

function clamp(x: number, a: number, b: number) {
  return Math.min(b, Math.max(a, x));
}

/** 正面からの角度の差（0〜π） */
function fromFront(phi: number) {
  const a = Math.atan2(Math.sin(phi), Math.cos(phi));
  return Math.abs(a);
}

function hash01(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** 束の稜線。谷を深く、山を丸くして髪の束に見せる */
function strandRidge(t: number, freq: number, phase = 0) {
  return Math.sin((t * freq + phase) * Math.PI * 2);
}

function partDepth(phi: number, partPhi: number, width: number) {
  let d = Math.abs(Math.atan2(Math.sin(phi - partPhi), Math.cos(phi - partPhi)));
  d = Math.min(d, Math.PI * 2 - d);
  const g = Math.exp(-((d / width) ** 2));
  return g;
}

type Surf = (u: number, v: number, inset: number) => THREE.Vector3;
type Shade = (u: number, v: number, inset: number) => number;

/**
 * 厚みのある面をつくる。surf(u, v, inset) は、外側(inset=0)・内側(inset=1)の点を返す。
 * u は横方向、v は上(0)→下(1)。外面・内面・下の縁・左右の縁を貼り合わせる。
 */
function buildSolid(surf: Surf, nu: number, nv: number, closedU = false, shade?: Shade): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const cols = closedU ? nu : nu + 1;
  const grid = (inset: number) => {
    const base = pos.length / 3;
    for (let j = 0; j <= nv; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const u = i / nu;
        const v = j / nv;
        const p = surf(u, v, inset);
        pos.push(p.x, p.y, p.z);
        uv.push(u, 1 - v);
        const s = shade ? shade(u, v, inset) : inset > 0.5 ? 0.58 : 1;
        col.push(s, s, s);
      }
    }
    return base;
  };
  const outer = grid(0);
  const inner = grid(1);
  const at = (base: number, i: number, j: number) => base + j * cols + (closedU ? i % nu : i);
  for (let j = 0; j < nv; j += 1) {
    for (let i = 0; i < nu; i += 1) {
      const a = at(outer, i, j);
      const b = at(outer, i + 1, j);
      const c = at(outer, i, j + 1);
      const d = at(outer, i + 1, j + 1);
      idx.push(a, c, b, b, c, d);
      const a2 = at(inner, i, j);
      const b2 = at(inner, i + 1, j);
      const c2 = at(inner, i, j + 1);
      const d2 = at(inner, i + 1, j + 1);
      idx.push(a2, b2, c2, b2, d2, c2);
    }
  }
  for (let i = 0; i < nu; i += 1) {
    const a = at(outer, i, nv);
    const b = at(outer, i + 1, nv);
    const c = at(inner, i, nv);
    const d = at(inner, i + 1, nv);
    idx.push(a, c, b, b, c, d);
  }
  if (!closedU) {
    for (let j = 0; j < nv; j += 1) {
      for (const i of [0, nu]) {
        const a = at(outer, i, j);
        const b = at(outer, i, j + 1);
        const c = at(inner, i, j);
        const d = at(inner, i, j + 1);
        if (i === 0) idx.push(a, b, c, c, b, d);
        else idx.push(a, c, b, c, d, b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeTangents();
  return g;
}

/** 楕円体の表面上の点（theta: 頭頂0→下π、phi: 正面0） */
function onHead(h: HeadShape, theta: number, phi: number, k: number) {
  const y = h.cy + h.ry * Math.cos(theta);
  const r = h.profile ? h.profile(y) : h.rx * Math.sin(theta);
  return new THREE.Vector3(r * k * Math.sin(phi), h.cy + h.ry * k * Math.cos(theta), r * k * Math.cos(phi));
}

function radiusAt(h: HeadShape, y: number) {
  if (h.profile) return Math.max(0.04, h.profile(y));
  const t = clamp((y - (h.cy - h.ry)) / (h.ry * 2), 0, 1);
  return h.rx * Math.sin(t * Math.PI);
}

function HairSolid({ geometry, mat }: { geometry: THREE.BufferGeometry; mat: THREE.Material }) {
  return <mesh geometry={geometry} material={mat} castShadow receiveShadow />;
}

function styleSeed(style: Style) {
  return (
    style.fringe.length * 17 +
    style.back.length * 9 +
    (style.extra?.length ?? 0) * 5 +
    Math.round((style.volume ?? 1) * 10) +
    (style.dir ?? 0) * 3
  );
}

function strandCount(style: Style) {
  if (style.extra === "curls") return 14;
  if (style.fringe === "none") return 22;
  if (style.back === "long" || style.back === "longer") return 16;
  if (style.waves) return 13;
  if (style.fringe === "messy" || style.extra === "spikes") return 12;
  return 18;
}

function strandAmp(style: Style) {
  if (style.fringe === "none") return 0.008;
  if (style.extra === "curls") return 0.02;
  if (style.waves) return 0.02;
  if (style.fringe === "messy") return 0.02;
  if (style.fringe === "slick") return 0.011;
  return 0.017;
}

function partPhiOf(style: Style): number | null {
  if (style.fringe === "center" || style.fringe === "curtain") return 0;
  if (style.fringe === "slick" || style.fringe === "side") {
    return (style.dir ?? 1) * 0.42;
  }
  return null;
}

export function HairMesh({ look, color, head }: { look: AvatarLook; color: string; head: HeadShape }) {
  const id = resolveHairStyleId(look.hair);
  const style = STYLES[id] ?? STYLES.m_messy!;

  const mats = useMemo(() => {
    const base = new THREE.Color(color);
    return {
      main: new THREE.MeshPhysicalMaterial({
        color: base,
        roughness: 0.46,
        metalness: 0.02,
        sheen: 1,
        sheenRoughness: 0.36,
        sheenColor: base.clone().offsetHSL(0.02, 0.04, 0.1),
        anisotropy: 0.7,
        anisotropyRotation: Math.PI / 2,
        vertexColors: true,
        side: THREE.DoubleSide,
      }),
      deep: new THREE.MeshPhysicalMaterial({
        color: base.clone().multiplyScalar(0.62),
        roughness: 0.58,
        metalness: 0.01,
        sheen: 0.32,
        sheenRoughness: 0.55,
        sheenColor: base.clone().multiplyScalar(0.7),
        anisotropy: 0.4,
        anisotropyRotation: Math.PI / 2,
        vertexColors: true,
      }),
      shine: new THREE.MeshPhysicalMaterial({
        color: base.clone().offsetHSL(0, -0.02, 0.06),
        roughness: 0.28,
        metalness: 0.03,
        sheen: 1,
        sheenRoughness: 0.2,
        sheenColor: new THREE.Color("#f0dcc4"),
        anisotropy: 0.86,
        anisotropyRotation: Math.PI / 2,
        vertexColors: true,
        side: THREE.DoubleSide,
      }),
      card: new THREE.MeshPhysicalMaterial({
        color: base,
        roughness: 0.58,
        metalness: 0.0,
        sheen: 0.4,
        sheenRoughness: 0.55,
        sheenColor: base.clone().offsetHSL(0.01, 0.02, 0.06),
        anisotropy: 0.35,
        anisotropyRotation: Math.PI / 2,
        vertexColors: true,
        side: THREE.DoubleSide,
      }),
      tie: new THREE.MeshStandardMaterial({ color: "#c4485c", roughness: 0.42 }),
      extra: new THREE.MeshPhysicalMaterial({
        color: base,
        roughness: 0.5,
        metalness: 0.02,
        sheen: 1,
        sheenRoughness: 0.38,
        sheenColor: base.clone().offsetHSL(0.015, 0.02, 0.1),
      }),
      extraDeep: new THREE.MeshPhysicalMaterial({
        color: base.clone().multiplyScalar(0.62),
        roughness: 0.58,
        metalness: 0.01,
        sheen: 0.32,
        sheenRoughness: 0.55,
        sheenColor: base.clone().multiplyScalar(0.7),
      }),
      extraShine: new THREE.MeshPhysicalMaterial({
        color: base.clone().offsetHSL(0, -0.02, 0.06),
        roughness: 0.36,
        metalness: 0.02,
        sheen: 1,
        sheenRoughness: 0.28,
        sheenColor: new THREE.Color("#e7d3bc"),
      }),
    };
  }, [color]);

  const geos = useMemo(() => buildHair(style, head), [style, head]);

  useEffect(() => {
    return () => {
      for (const g of geos.main) g.dispose();
      for (const g of geos.deep) g.dispose();
      for (const g of geos.shine) g.dispose();
    };
  }, [geos]);

  return (
    <group>
      {geos.deep.map((g, i) => (
        <HairSolid key={`d${i}`} geometry={g} mat={mats.deep} />
      ))}
      {geos.main.map((g, i) => (
        <HairSolid key={`m${i}`} geometry={g} mat={mats.main} />
      ))}
      {geos.shine.map((g, i) => (
        <HairSolid key={`s${i}`} geometry={g} mat={mats.shine} />
      ))}
      <HairLocks style={style} head={head} mats={mats} />
      <HairExtras style={style} head={head} mats={mats} />
    </group>
  );
}

function hairShade(style: Style, u: number, v: number, inset: number, ridge: number, part: number) {
  if (inset > 0.5) return 0.5 + 0.08 * (1 - v);
  const root = 0.7 + 0.26 * smooth01(v * 1.15);
  const tip = 1 + 0.08 * smooth01((v - 0.72) / 0.28);
  const groove = 0.52 + 0.48 * (0.5 + 0.5 * ridge);
  const partShade = 1 - 0.32 * part;
  const band = 1 + 0.12 * Math.exp(-(((v - 0.28) / 0.16) ** 2)) * (style.fringe === "none" ? 0.4 : 1);
  return clamp(root * tip * groove * partShade * band, 0.42, 1.22);
}

function buildHair(style: Style, h: HeadShape) {
  const main: THREE.BufferGeometry[] = [];
  const deep: THREE.BufferGeometry[] = [];
  const shine: THREE.BufferGeometry[] = [];
  const vol = style.volume ?? 1;
  const kOut = 1.028 + 0.046 * vol;
  const thick = 0.038 + 0.022 * vol;
  const back = BACK_LEN[style.back];
  const frontLine =
    style.fringe === "none"
      ? 0.3
      : 0.2;
  const seed = styleSeed(style);
  const freq = strandCount(style);
  const amp = strandAmp(style);
  const partPhi = partPhiOf(style);
  const buzz = style.fringe === "none";

  /** 生え際（theta）を正面・横・後ろでなめらかにつなぐ。産毛っぽくわずかに揺らす */
  const hairline = (phi: number) => {
    const a = fromFront(phi) / Math.PI;
    const sideT = back.side * Math.PI;
    const backT = (style.back === "short" || style.back === "ears" ? 0.68 : 0.72) * Math.PI;
    const front = frontLine * Math.PI;
    const base =
      a < 0.5 ? front + (sideT - front) * smooth01((a - 0.1) / 0.4) : sideT + (backT - sideT) * smooth01((a - 0.5) / 0.5);
    const wobble = buzz ? 0.005 : 0.01;
    const frontFade = fromFront(phi) < 0.55 ? 0.2 : 1;
    const tuft = buzz ? 0 : (style.fringe === "messy" || style.fringe === "crop" ? 0.024 : 0.014) * Math.max(0, strandRidge(phi / (Math.PI * 2), freq * 0.45, seed * 0.03));
    return (
      base +
      tuft +
      frontFade * (wobble * Math.sin(phi * 9 + seed) + wobble * 0.45 * Math.sin(phi * 17 + seed * 0.3))
    );
  };

  const capSurf: Surf = (u, v, inset) => {
    const phi = u * Math.PI * 2;
    const theta = Math.max(0.001, v * hairline(phi));
    const ridge = strandRidge(u, freq, seed * 0.01);
    const clump = 0.35 * strandRidge(u, freq * 0.5, 0.17 + seed * 0.02);
    const flow = 0.18 * Math.sin(v * Math.PI * 2.2 + u * Math.PI * 4);
    const part = partPhi == null ? 0 : partDepth(phi, partPhi, style.fringe === "slick" ? 0.16 : 0.2);
    const crown = 0.034 * vol * (1 - v) * (0.65 + 0.35 * Math.cos(phi * 2));
    const nape = 0.02 * vol * smooth01((fromFront(phi) / Math.PI - 0.45) / 0.4) * Math.sin(v * Math.PI);
    const hairlineFade = 1 - smooth01((v - 0.82) / 0.18);
    const partCut = part * 0.05 * (1 - v * 0.35);
    const curlBump =
      style.extra === "curls"
        ? 0.018 * Math.max(0, Math.sin(phi * 9 + seed) * Math.sin(v * Math.PI * 5 + phi * 3))
        : 0;
    const textured = style.fringe === "messy" || style.fringe === "crop" || !!style.waves || style.extra === "spikes";
    const lobe = Math.max(0, strandRidge(u, Math.max(3, freq * 0.22), 0.4 + seed * 0.02));
    const clumpLift = buzz
      ? 0
      : ((textured ? 0.034 : 0.026) * Math.max(0, strandRidge(u, Math.max(4, freq * 0.34), seed * 0.04)) +
          0.028 * lobe) *
          vol *
          (0.45 + 0.55 * (1 - v)) +
        curlBump;
    // 生え際は頭に沿わせ、かぶりが浮いた帯に見えないようにする
    const scalpHug = 0.028 * smooth01((v - 0.84) / 0.16);
    const k = kOut - inset * thick + crown + nape - partCut + clumpLift - scalpHug;
    const p = onHead(h, theta, phi, k);
    // k は半径の倍率なので、毛束の溝は頭の大きさに合わせた実寸で押し出す
    if (inset <= 0.5) {
      const n = new THREE.Vector3(p.x, (p.y - h.cy) * 0.85, p.z);
      if (n.lengthSq() > 1e-6) n.normalize();
      const grooveAmp = buzz ? 0.005 : 0.015;
      const groove =
        hairlineFade *
        (grooveAmp * (0.5 + 0.55 * v) * (ridge + 0.4 * clump) +
          0.005 * flow +
          0.008 * Math.sin(phi * (freq * 0.35) + seed) * smooth01((v - 0.45) / 0.55));
      p.addScaledVector(n, groove);
    }
    return p;
  };

  main.push(
    buildSolid(capSurf, 80, 32, true, (u, v, inset) => {
      const ridge = strandRidge(u, freq, seed * 0.01);
      const part = partPhi == null ? 0 : partDepth(u * Math.PI * 2, partPhi, 0.2);
      return hairShade(style, u, v, inset, ridge, part);
    }),
  );

  // 内側の影のかぶり（頭頂の透けを防ぐ）
  deep.push(
    buildSolid(
      (u, v, inset) => {
        const phi = u * Math.PI * 2;
        const theta = Math.max(0.001, v * hairline(phi) * 0.98);
        return onHead(h, theta, phi, kOut - thick * 0.55 - inset * 0.012);
      },
      36,
      12,
      true,
      (_u, v, inset) => (inset > 0.5 ? 0.42 : 0.7 + 0.1 * v),
    ),
  );

  const fr = fringeGeometry(style, h, kOut + 0.028, thick, freq, amp, seed, partPhi);
  if (fr) main.push(fr);

  if (back.drop > 0 || style.back === "bowl" || style.back === "ears") {
    main.push(hangGeometry(style, h, kOut, thick, freq, amp, seed, false));
    // 垂れた髪の内側シェルは、ウェーブの谷で横段に見えるので外側の厚みだけで閉じる
  }

  // 頭頂の薄いハイライト帯
  if (!buzz) {
    shine.push(
      buildSolid(
        (u, v, inset) => {
          const phi = -0.7 + u * 1.4;
          const theta = 0.22 * Math.PI + v * 0.2 * Math.PI;
          const ridge = strandRidge(u, 6, 0.2);
          return onHead(h, theta, phi, kOut + 0.012 + 0.004 * ridge - inset * 0.006);
        },
        18,
        6,
        false,
        (u, v, inset) => (inset > 0.5 ? 0.8 : 1.05 + 0.08 * strandRidge(u, 6, 0.2) - 0.06 * v),
      ),
    );
  }

  return { main, deep, shine };
}

/** 前髪：下の縁の高さ（theta）を u（左→右）の関数で決めた面 */
function fringeGeometry(
  style: Style,
  h: HeadShape,
  k: number,
  thick: number,
  freq: number,
  amp: number,
  seed: number,
  partPhi: number | null,
) {
  const span = style.fringe === "curtain" || style.fringe === "center" || style.fringe === "bangs" || style.fringe === "heavy" ? 0.74 : 0.64;
  const phi0 = -Math.PI * span;
  const phi1 = Math.PI * span;
  const dir = style.dir ?? 1;
  let bottom: ((u: number) => number) | null = null;
  const P = Math.PI;
  switch (style.fringe) {
    case "bangs":
      bottom = (u) => {
        const side = smooth01((Math.abs(u - 0.5) - 0.34) / 0.14);
        return (
          P *
          (0.372 +
            0.014 * (0.5 + 0.5 * Math.sin(u * P * 7.4 + 0.3)) +
            0.008 * (0.5 + 0.5 * Math.sin(u * P * 13.1 + 1.1)) +
            0.07 * side)
        );
      };
      break;
    case "heavy":
      bottom = (u) => {
        const side = smooth01((Math.abs(u - 0.5) - 0.32) / 0.16);
        return (
          P *
          (0.378 +
            0.012 * (0.5 + 0.5 * Math.sin(u * P * 6.2)) +
            0.008 * (0.5 + 0.5 * Math.sin(u * P * 11.4 + 0.6)) +
            0.07 * side)
        );
      };
      break;
    case "side":
      bottom = (u) => {
        const t = dir > 0 ? u : 1 - u;
        return P * (0.31 + 0.08 * smooth01(t * 1.1) + 0.03 * Math.pow(Math.abs(u - 0.5) * 2, 3));
      };
      break;
    case "center":
      bottom = (u) => {
        const d = Math.abs(u - 0.5) * 2;
        const side = smooth01((d - 0.62) / 0.24);
        return P * (0.275 + 0.07 * smooth01(d * 1.2) + 0.012 * d * d + 0.035 * side);
      };
      break;
    case "curtain":
      bottom = (u) => {
        const d = Math.abs(u - 0.5) * 2;
        const side = smooth01((d - 0.6) / 0.26);
        return P * (0.3 + 0.08 * smooth01(d * 1.1) + 0.035 * side);
      };
      break;
    case "messy":
      bottom = (u) => {
        const wave = 0.5 + 0.5 * Math.sin(u * P * 4.2 + 0.4);
        const jag = 0.028 * hash01(Math.floor(u * 13) + seed);
        const side = smooth01((Math.abs(u - 0.5) - 0.34) / 0.16);
        return P * (0.362 + 0.046 * wave + jag * 1.35 + 0.04 * side);
      };
      break;
    case "crop":
      bottom = (u) => {
        const side = smooth01((Math.abs(u - 0.5) - 0.3) / 0.2);
        return P * (0.36 + 0.016 * (0.5 + 0.5 * Math.sin(u * P * 5.5)) + 0.04 * side);
      };
      break;
    case "slick":
      bottom = (u) => {
        const t = dir > 0 ? u : 1 - u;
        return P * (0.368 + 0.02 * smooth01(t));
      };
      break;
    default:
      return null;
  }
  const top = 0.03 * P;
  const f = bottom;
  const fringeFreq = Math.max(8, Math.round(freq * 0.7));
  const surf: Surf = (u, v, inset) => {
      const phi = phi0 + (phi1 - phi0) * u;
      // 前髪の左右端を短くして、横髪へ角ばらずつなぐ
      const end = 1 - smooth01(Math.min(u, 1 - u) * 9);
      const theta = top + (f(u) - top) * v - end * 0.004 * smooth01((v - 0.45) / 0.55);
      const part = partPhi == null ? 0 : partDepth(phi, partPhi, 0.18);
      const tipThin = 1 - 0.38 * smooth01((v - 0.7) / 0.3);
      // 付け根はかぶりに埋め、頭頂との境が棚に見えないようにする
      const rootSink = 0.02 * (1 - smooth01(v / 0.16));
      const kk =
        k -
        rootSink -
        inset * thick * 0.72 * tipThin +
        0.014 * Math.sin(v * Math.PI) +
        (inset > 0.5 ? 0 : -part * 0.03) -
        end * 0.004;
      const p = onHead(h, clamp(theta, 0.02, Math.PI * 0.62), phi, kk);
      if (inset <= 0.5) {
        const n = new THREE.Vector3(p.x, (p.y - h.cy) * 0.6, p.z);
        if (n.lengthSq() > 1e-6) n.normalize();
        const ridge = strandRidge(u, fringeFreq, seed * 0.02);
        p.addScaledVector(
          n,
          0.008 * ridge * smooth01((v - 0.2) / 0.35) * (1 - smooth01((v - 0.78) / 0.18)) * (1 - 0.5 * part),
        );
      }
      // 毛先を少し前へ落とし、分け目では額に沿わせる
      p.z += 0.01 * Math.sin(v * Math.PI) - part * 0.006 - 0.003 * end;
      // 毛先だけ少し落とし、中央は眉の上で止める
      p.y -= 0.008 * smooth01((v - 0.86) / 0.14);
      p.y -= 0.012 * end * smooth01((v - 0.55) / 0.45);
      return p;
    };
  return buildSolid(surf, 64, 24, false, (u, v, inset) => {
    const ridge = strandRidge(u, fringeFreq, seed * 0.02);
    const phi = phi0 + (phi1 - phi0) * u;
    const part = partPhi == null ? 0 : partDepth(phi, partPhi, 0.18);
    return hairShade(style, u, v, inset, ridge, part);
  });
}

/** 頭から下へ垂れる髪（ボブ・ロング） */
function hangGeometry(
  style: Style,
  h: HeadShape,
  k: number,
  thick: number,
  freq: number,
  amp: number,
  seed: number,
  under: boolean,
) {
  const back = BACK_LEN[style.back];
  const isBowl = style.back === "bowl";
  const isEars = style.back === "ears";
  const isBob = style.back === "bob" || style.back === "lob";
  const isLong = style.back === "long" || style.back === "longer";
  // 横髪を頬の横まで寄せ、正面から顔が空きすぎないようにする
  const open = isBowl ? 0.21 : isEars ? 0.23 : isBob ? 0.2 : 0.175;
  const startTheta = 0.24 * Math.PI;
  const yStart = h.cy + h.ry * Math.cos(startTheta);
  const drop = isBowl ? 0.062 : isEars ? 0.06 : back.drop;
  const yEnd = h.cy - h.ry * 0.18 - drop * (under ? 0.84 : 1);
  const waves = style.waves ?? 0;
  const flip = style.flip ?? 0;
  const hangFreq = Math.max(10, Math.round(freq * (isLong ? 0.85 : 0.75)));
  return buildSolid(
    (u, v, inset) => {
      const ridge = strandRidge(u, hangFreq, seed * 0.015);
      const clump = strandRidge(u, Math.max(4, hangFreq * 0.42), 0.21 + seed * 0.01);
      const waveY = waves * 0.01 * Math.sin(u * Math.PI * 3.2 + v * 4.2 + seed) * smooth01(v);
      // 毛先の長さはなめらかにずらし、切り口がギザギザにならないようにする
      const layer = 0.55 * Math.sin(u * Math.PI * 2.4 + seed) + 0.45 * Math.sin(u * Math.PI * 5.1 + 0.7);
      const len = 1 - (isLong ? 0.055 : 0.028) * Math.max(0, layer);
      let y = yStart + (yEnd - yStart) * v * len + waveY;
      // 眉より上の額だけ横髪を前へ寄せ、目の高さでは顔を空ける
      const browY = h.cy + h.ry * 0.33;
      const temple = isLong || isBob ? smooth01((y - browY) / (h.ry * 0.38)) : 0;
      const openV = open - (isLong ? 0.078 : 0.064) * temple;
      const phi0 = Math.PI * openV;
      const phi1 = Math.PI * (2 - openV);
      const phi = phi0 + (phi1 - phi0) * u;
      // あごより下では顔の半径がすぼむので、頭の横幅を保ったまま落とす
      const jawY = h.cy - h.ry * 0.48;
      const headR = Math.max(h.rx * 0.92, radiusAt(h, Math.max(y, jawY)));
      const below = smooth01((jawY - y) / Math.max(0.12, drop + 0.08));
      let r = headR * k * (isLong ? 1.05 : isBob ? 1.035 : 1.01);
      // 肩のあたりで少し広がり、毛先は内側へ落ちる
      if (isLong) r += 0.018 * Math.sin(Math.min(1, below) * Math.PI) - 0.01 * below * below;
      else if (isBob) r += 0.008 * Math.sin(v * Math.PI);
      // かぶりとの境で段差が出ないよう、付け根は頭の厚みに合わせる
      const join = 1 - smooth01(v / 0.16);
      const rootR = Math.max(h.rx * 0.9, radiusAt(h, yStart)) * k * 0.99;
      r = rootR * join + r * (1 - join);
      r -= join * 0.012;
      r += (under ? 0.005 : 0.011) * (ridge * 0.4 + clump * 0.6) * (0.25 + 0.75 * v);
      if (isLong) {
        // 外側の輪郭をゆるくうねらせ、まっすぐな板に見えないようにする
        const outer = smooth01((0.5 - Math.min(u, 1 - u)) / 0.28);
        r += 0.02 * Math.sin(v * Math.PI * 1.35 + seed) * smooth01((v - 0.18) / 0.4) * (0.35 + 0.65 * outer);
        r -= 0.016 * smooth01((v - 0.84) / 0.16);
      }
      const waveScale = isBowl || isEars ? 0.12 : isBob ? 0.38 : 1;
      // ウェーブは外側へだけ膨らませ、内側へ食い込んで隙間ができないようにする
      const wave =
        waves *
        waveScale *
        0.02 *
        (0.5 + 0.5 * Math.sin(v * Math.PI * (isBob ? 1.4 : 1.7) + u * 1.1 + seed)) *
        smooth01((v - 0.12) / 0.42);
      if (isBob && waves) r -= 0.012 * smooth01((v - 0.78) / 0.22);
      r += flip * (isBob && waves ? 0.012 : 0.024) * smooth01((v - 0.68) / 0.32);
      if (isBob) r = Math.min(r, headR * k * 1.08 + wave);
      const sideT = Math.min(u, 1 - u);
      const edge = 1 - smooth01(sideT * (isBowl || isEars || isBob ? 5.6 : 4.2));
      r += wave * (1 - 0.75 * edge);
      // 前端の溝を抑えて、切り口が階段に見えないようにする
      r -= edge * 0.008 * ridge * (1 - inset);
      // 眉より上の前端は前髪の裏へ寄せ、額に四角い切り口を出さない
      r -= temple * edge * 0.02;
      // 前端は頬の横に残し、少しだけ後ろへ回して切り口を丸める
      let phiE = phi;
      const tuck = isBowl || isEars ? 0.008 : isBob ? 0.012 : 0.014 + 0.012 * v;
      if (u < 0.5) phiE += edge * tuck;
      else phiE -= edge * tuck;
      r *= 1 - edge * (isBowl || isEars ? 0.01 : isBob ? 0.01 : 0.012 + 0.006 * v);
      if (isBowl || isEars) {
        // 横の毛先を短く内側へ丸め、耳の横で先がとがらないようにする
        y += edge * 0.13 * smooth01((v - 0.12) / 0.88);
        r -= edge * 0.048 * smooth01((v - 0.22) / 0.78);
      }
      const tip = smooth01((v - 0.86) / 0.14);
      r -= tip * (under ? 0.01 : 0.006);
      // 毛先を束ごとに少しずらし、切り口を一本の線にしない
      y -= (isLong ? 0.028 : isBob ? 0.016 : 0.008) * Math.max(0, clump) * smooth01((v - 0.78) / 0.22);
      r -= inset * (thick * 0.9 + 0.012) * (1 - 0.15 * tip);
      const backness = 0.5 - 0.5 * Math.cos(phiE);
      const xScale = isLong ? 1.02 : 1.01;
      const zScale = isLong ? 0.98 + 0.04 * backness : 1.0;
      const sway = waves * waveScale * 0.012 * Math.sin(v * Math.PI * 2.2 + seed) * smooth01(v) * Math.sign(Math.sin(phiE) || 1);
      // 前端を前へ回して厚みを見せ、板の切り口に見えないようにする
      const frontRoll = (isLong || isBob ? 0.04 : 0.014) * edge * (1 - 0.35 * v) * (1 + 0.6 * temple);
      return new THREE.Vector3(
        r * xScale * Math.sin(phiE) + sway,
        y - tip * 0.008,
        r * zScale * Math.cos(phiE) - 0.008 + frontRoll,
      );
    },
    64,
    26,
    false,
    (u, v, inset) => {
      const ridge = strandRidge(u, hangFreq, seed * 0.015);
      const shade = hairShade(style, u, v, inset, ridge * 0.7, 0);
      const sideHi = 1 + 0.1 * Math.exp(-(((Math.min(u, 1 - u) - 0.16) / 0.12) ** 2)) * (1 - inset);
      return shade * sideHi * (under ? 0.9 : 1);
    },
  );
}

type Mats = {
  main: THREE.Material;
  deep: THREE.Material;
  shine: THREE.Material;
  card: THREE.Material;
  extra: THREE.Material;
  extraDeep: THREE.Material;
  extraShine: THREE.Material;
  tie: THREE.Material;
};

function Lump({
  p,
  s,
  mat,
  rot,
}: {
  p: [number, number, number];
  s: [number, number, number];
  mat: THREE.Material;
  rot?: [number, number, number];
}) {
  return (
    <mesh position={p} scale={s} rotation={rot} material={mat} castShadow>
      <sphereGeometry args={[1, 20, 16]} />
    </mesh>
  );
}

/** 先細りの毛束チューブ */
function hairTube(points: THREE.Vector3[], r0: number, r1: number, radial = 12, tubular = 28) {
  const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.35);
  const frames = curve.computeFrenetFrames(tubular, false);
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= tubular; i += 1) {
    const t = i / tubular;
    const p = curve.getPointAt(t);
    const n = frames.normals[i]!;
    const b = frames.binormals[i]!;
    const r = r0 + (r1 - r0) * t;
    const shade = 0.78 + 0.22 * t;
    for (let j = 0; j <= radial; j += 1) {
      const a = (j / radial) * Math.PI * 2;
      const ridge = 1 + 0.1 * Math.sin(a * 6 + t * 10);
      const cx = Math.cos(a) * r * ridge;
      const cy = Math.sin(a) * r * ridge;
      pos.push(p.x + n.x * cx + b.x * cy, p.y + n.y * cx + b.y * cy, p.z + n.z * cx + b.z * cy);
      uv.push(j / radial, t);
      const groove = 0.84 + 0.16 * Math.sin(a * 6 + t * 10);
      const s = shade * groove;
      col.push(s, s, s);
    }
  }
  const stride = radial + 1;
  for (let i = 0; i < tubular; i += 1) {
    for (let j = 0; j < radial; j += 1) {
      const a = i * stride + j;
      const b = a + stride;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeTangents();
  return g;
}

function HairTubeMesh({
  points,
  r0,
  r1,
  mat,
}: {
  points: THREE.Vector3[];
  r0: number;
  r1: number;
  mat: THREE.Material;
}) {
  const geo = useMemo(() => hairTube(points, r0, r1), [points, r0, r1]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} material={mat} castShadow />;
}

/** 幅のある毛束カード。先が細く、中央がわずかにふくらむ */
function hairCard(points: THREE.Vector3[], w0: number, w1: number, center: THREE.Vector3, segments = 10) {
  const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.35);
  const across = 4;
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    // 幅は頭の外側へ向け、落ちる毛束が正面から刃に見えないようにする
    const outward = p.clone().sub(center);
    if (outward.lengthSq() < 1e-6) outward.set(0, 1, 0);
    outward.normalize();
    const side = new THREE.Vector3().crossVectors(outward, tangent);
    if (side.lengthSq() < 1e-6) side.crossVectors(new THREE.Vector3(0, 1, 0), tangent);
    side.normalize();
    const normal = new THREE.Vector3().crossVectors(tangent, side).normalize();
    if (normal.dot(outward) < 0) normal.negate();
    const w = w0 + (w1 - w0) * smooth01(t);
    const shade = 0.7 + 0.28 * t;
    for (let j = 0; j <= across; j += 1) {
      const s = (j / across) * 2 - 1;
      const arch = (1 - s * s) * w * 0.12;
      const q = p.clone().addScaledVector(side, s * w).addScaledVector(normal, arch);
      pos.push(q.x, q.y, q.z);
      uv.push((s + 1) * 0.5, t);
      const edge = 1 - 0.22 * Math.abs(s);
      const c = shade * edge;
      col.push(c, c, c);
    }
  }
  const stride = across + 1;
  for (let i = 0; i < segments; i += 1) {
    for (let j = 0; j < across; j += 1) {
      const a = i * stride + j;
      const b = a + stride;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeTangents();
  return g;
}

function HairCardMesh({
  points,
  w0,
  w1,
  center,
  mat,
}: {
  points: THREE.Vector3[];
  w0: number;
  w1: number;
  center: THREE.Vector3;
  mat: THREE.Material;
}) {
  const geo = useMemo(() => hairCard(points, w0, w1, center), [points, w0, w1, center]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} material={mat} castShadow />;
}

/** かぶりの上に重ねる毛束。輪郭と前髪の切り口を一本の面にしない */
function HairLocks({ style, head: h, mats }: { style: Style; head: HeadShape; mats: Mats }) {
  if (style.fringe === "none") return null;
  const seed = styleSeed(style);
  const messy = style.fringe === "messy" || style.fringe === "crop" || !!style.waves || style.extra === "spikes";
  const vol = style.volume ?? 1;
  const curls = style.extra === "curls";
  const crownCount = curls ? 0 : messy ? 16 : 13;
  const cards: { key: string; points: THREE.Vector3[]; w0: number; w1: number; shine: boolean }[] = [];
  const center = new THREE.Vector3(0, h.cy, 0);
  // かぶりの外面に沿わせ、先は生え際の内側で止める
  const surface = 1.138 + 0.042 * vol;

  for (let i = 0; i < crownCount; i += 1) {
    const phi0 = (i / crownCount) * Math.PI * 2 + 0.18 + seed * 0.01;
    const front = fromFront(phi0) < 0.95;
    const startT = 0.05 + 0.04 * hash01(i + seed);
    const endT = front ? 0.22 + 0.03 * hash01(i + 4) : 0.4 + 0.04 * hash01(i + 3);
    const drift = (hash01(i + 8) - 0.5) * (messy ? 0.36 : 0.2);
    const points = [0, 0.35, 0.7, 1].map((t) => {
      const theta = (startT + (endT - startT) * t) * Math.PI;
      const phi = phi0 + drift * t;
      const lift = surface + (messy ? 0.01 : 0.006) * Math.sin(t * Math.PI) - 0.012 * t * t;
      return onHead(h, theta, phi, lift);
    });
    cards.push({
      key: `c${i}`,
      points,
      w0: messy ? 0.04 : 0.036,
      w1: 0.022,
      shine: false,
    });
  }

  return (
    <group>
      {cards.map((card) => (
        <HairCardMesh
          key={card.key}
          points={card.points}
          w0={card.w0}
          w1={card.w1}
          center={center}
          mat={mats.card}
        />
      ))}
    </group>
  );
}

function HairExtras({ style, head: h, mats }: { style: Style; head: HeadShape; mats: Mats }) {
  const top = h.cy + h.ry;
  switch (style.extra) {
    case "spikes":
      return (
        <group>
          {Array.from({ length: 22 }, (_, i) => {
            const a = i * 2.39996 + 0.35;
            const t = 0.04 + 0.2 * hash01(i + 3);
            const p = onHead(h, t * Math.PI, a, 1.02);
            const sweep = (hash01(i + 6) - 0.5) * 0.7;
            const lean = new THREE.Vector3(
              Math.sin(a) * 0.62 + Math.cos(a) * sweep,
              0.82 + 0.22 * hash01(i + 1),
              Math.cos(a) * 0.16 - 0.12,
            ).normalize();
            const reach = 0.105 + 0.07 * hash01(i + 8);
            const tip = p.clone().addScaledVector(lean, reach);
            const mid = p.clone().lerp(tip, 0.45);
            mid.y += 0.012;
            mid.x += Math.sin(a) * 0.01;
            const root = p.clone().addScaledVector(lean, -0.018);
            return (
              <HairTubeMesh
                key={i}
                points={[root, p, mid, tip]}
                r0={0.028}
                r1={0.003}
                mat={i % 4 === 0 ? mats.shine : mats.main}
              />
            );
          })}
        </group>
      );
    case "curls":
      return (
        <group>
          {Array.from({ length: 78 }, (_, i) => {
            const a = i * 2.39996 + 0.15;
            const front = fromFront(a) < 1.05;
            const t = 0.05 + (front ? 0.26 : 0.52) * hash01(i + 11);
            const p = onHead(h, t * Math.PI, a, 1.045);
            const out = p.clone().sub(new THREE.Vector3(0, h.cy, 0)).normalize();
            const side = new THREE.Vector3(-out.z, 0.12, out.x).normalize();
            const pts: THREE.Vector3[] = [];
            const turns = 1.35 + 0.7 * hash01(i + 3);
            const rad = 0.026 + 0.02 * hash01(i + 7);
            for (let s = 0; s <= 12; s += 1) {
              const u = s / 12;
              const ang = u * turns * Math.PI * 2 + i;
              pts.push(
                p
                  .clone()
                  .add(out.clone().multiplyScalar(0.002 + rad * 0.55 * Math.cos(ang)))
                  .add(side.clone().multiplyScalar(rad * Math.sin(ang)))
                  .add(new THREE.Vector3(0, -0.016 * u, 0)),
              );
            }
            return <HairTubeMesh key={i} points={pts} r0={0.02} r1={0.01} mat={i % 3 === 0 ? mats.shine : mats.main} />;
          })}
        </group>
      );
    case "fauxhawk":
      return (
        <group>
          <HairTubeMesh
            points={[
              new THREE.Vector3(0, top - 0.02, 0.14),
              new THREE.Vector3(0, top + 0.055, 0.04),
              new THREE.Vector3(0, top + 0.048, -0.1),
              new THREE.Vector3(0, top - 0.005, -0.22),
            ]}
            r0={0.048}
            r1={0.026}
            mat={mats.main}
          />
          {[-0.028, 0, 0.028].map((x, i) => (
            <HairTubeMesh
              key={x}
              points={[
                new THREE.Vector3(x, top - 0.005, 0.1),
                new THREE.Vector3(x * 0.6, top + 0.07 - i * 0.004, 0.0),
                new THREE.Vector3(x * 0.35, top + 0.03, -0.16),
              ]}
              r0={0.02}
              r1={0.008}
              mat={i === 1 ? mats.shine : mats.main}
            />
          ))}
        </group>
      );
    case "ponytail": {
      const root = new THREE.Vector3(0.02, h.cy + h.ry * 0.22, -h.rx * 1.02);
      return (
        <group>
          <mesh position={[root.x, root.y + 0.01, root.z + 0.02]} rotation={[Math.PI / 2 - 0.45, 0.2, 0]} material={mats.tie}>
            <torusGeometry args={[0.046, 0.015, 10, 20]} />
          </mesh>
          <Lump p={[root.x, root.y, root.z]} s={[0.06, 0.05, 0.055]} mat={mats.extraDeep} />
          <HairTubeMesh
            points={[
              root.clone(),
              root.clone().add(new THREE.Vector3(0.07, -0.04, -0.06)),
              root.clone().add(new THREE.Vector3(0.14, -0.18, -0.03)),
              root.clone().add(new THREE.Vector3(0.16, -0.36, 0.02)),
              root.clone().add(new THREE.Vector3(0.13, -0.52, 0.06)),
            ]}
            r0={0.078}
            r1={0.024}
            mat={mats.main}
          />
          <HairTubeMesh
            points={[
              root.clone().add(new THREE.Vector3(-0.012, -0.01, 0.012)),
              root.clone().add(new THREE.Vector3(0.08, -0.16, -0.02)),
              root.clone().add(new THREE.Vector3(0.13, -0.34, 0.03)),
              root.clone().add(new THREE.Vector3(0.1, -0.5, 0.07)),
            ]}
            r0={0.03}
            r1={0.01}
            mat={mats.shine}
          />
          <HairTubeMesh
            points={[
              root.clone().add(new THREE.Vector3(0.018, 0.008, -0.012)),
              root.clone().add(new THREE.Vector3(0.11, -0.15, -0.04)),
              root.clone().add(new THREE.Vector3(0.15, -0.33, 0.01)),
              root.clone().add(new THREE.Vector3(0.12, -0.48, 0.04)),
            ]}
            r0={0.028}
            r1={0.009}
            mat={mats.main}
          />
        </group>
      );
    }
    case "pigtails":
      return (
        <group>
          {([-1, 1] as const).map((s) => {
            const root = new THREE.Vector3(s * h.rx * 1.02, h.cy + 0.02, -0.03);
            return (
              <group key={s}>
                <mesh position={[root.x, root.y, root.z]} rotation={[0.2, 0, (s * Math.PI) / 2]} material={mats.tie}>
                  <torusGeometry args={[0.036, 0.013, 10, 18]} />
                </mesh>
                <HairTubeMesh
                  points={[
                    root.clone().add(new THREE.Vector3(0, 0.03, 0.01)),
                    root.clone(),
                    root.clone().add(new THREE.Vector3(s * 0.055, -0.07, 0.02)),
                    root.clone().add(new THREE.Vector3(s * 0.078, -0.16, 0.01)),
                    root.clone().add(new THREE.Vector3(s * 0.062, -0.28, 0.028)),
                    root.clone().add(new THREE.Vector3(s * 0.074, -0.4, 0.016)),
                    root.clone().add(new THREE.Vector3(s * 0.04, -0.52, 0.022)),
                  ]}
                  r0={0.05}
                  r1={0.012}
                  mat={mats.main}
                />
                <HairTubeMesh
                  points={[
                    root.clone().add(new THREE.Vector3(s * 0.012, -0.01, 0.014)),
                    root.clone().add(new THREE.Vector3(s * 0.07, -0.1, 0.024)),
                    root.clone().add(new THREE.Vector3(s * 0.098, -0.24, 0.018)),
                    root.clone().add(new THREE.Vector3(s * 0.074, -0.4, 0.012)),
                    root.clone().add(new THREE.Vector3(s * 0.05, -0.5, 0.008)),
                  ]}
                  r0={0.02}
                  r1={0.007}
                  mat={mats.shine}
                />
                <HairTubeMesh
                  points={[
                    root.clone().add(new THREE.Vector3(-s * 0.01, 0, -0.012)),
                    root.clone().add(new THREE.Vector3(s * 0.046, -0.09, -0.004)),
                    root.clone().add(new THREE.Vector3(s * 0.07, -0.22, 0.004)),
                    root.clone().add(new THREE.Vector3(s * 0.052, -0.38, 0.01)),
                    root.clone().add(new THREE.Vector3(s * 0.034, -0.47, 0.012)),
                  ]}
                  r0={0.018}
                  r1={0.006}
                  mat={mats.main}
                />
              </group>
            );
          })}
        </group>
      );
    case "bun": {
      const c = new THREE.Vector3(0, top + 0.05, -h.rx * 0.32);
      return (
        <group>
          <mesh position={[c.x, c.y, c.z]} rotation={[0.5, 0.2, 0.3]} material={mats.extra} castShadow>
            <torusGeometry args={[0.07, 0.038, 12, 24]} />
          </mesh>
          <mesh position={[c.x, c.y + 0.01, c.z]} rotation={[1.1, 0.6, 0]} material={mats.extraShine} castShadow>
            <torusGeometry args={[0.052, 0.024, 10, 20]} />
          </mesh>
          <Lump p={[c.x, c.y, c.z]} s={[0.055, 0.048, 0.055]} mat={mats.extraDeep} />
          <mesh position={[0, top - 0.01, -h.rx * 0.3]} rotation={[Math.PI / 2 - 0.3, 0, 0]} material={mats.tie}>
            <torusGeometry args={[0.058, 0.013, 10, 22]} />
          </mesh>
        </group>
      );
    }
    case "halfbun": {
      const c = new THREE.Vector3(0, h.cy + h.ry * 0.98, -h.rx * 0.42);
      return (
        <group>
          <mesh position={[c.x, c.y, c.z]} rotation={[0.55, 0.15, 0.2]} material={mats.extra} castShadow>
            <torusGeometry args={[0.062, 0.032, 10, 22]} />
          </mesh>
          <mesh position={[c.x, c.y + 0.008, c.z]} rotation={[1.05, 0.4, 0]} material={mats.extraShine} castShadow>
            <torusGeometry args={[0.042, 0.018, 8, 18]} />
          </mesh>
          <Lump p={[c.x, c.y, c.z]} s={[0.046, 0.04, 0.044]} mat={mats.extraDeep} />
        </group>
      );
    }
    case "updo": {
      const c = new THREE.Vector3(0, h.cy + h.ry + 0.035, -h.rx * 0.28);
      return (
        <group>
          <mesh position={[c.x, c.y, c.z]} rotation={[0.8, 0.15, 0]} material={mats.extra} castShadow>
            <torusGeometry args={[0.078, 0.034, 12, 22]} />
          </mesh>
          {Array.from({ length: 6 }, (_, i) => {
            const a = (i / 6) * Math.PI * 2;
            return (
              <mesh
                key={i}
                position={[c.x + Math.cos(a) * 0.07, c.y + Math.sin(a) * 0.05, c.z - 0.02]}
                rotation={[0.5, a, 0.4]}
                material={i % 2 ? mats.extra : mats.extraShine}
                castShadow
              >
                <torusGeometry args={[0.028, 0.012, 8, 14]} />
              </mesh>
            );
          })}
        </group>
      );
    }
    case "braid": {
      const s = style.dir ?? 1;
      const x0 = s * h.rx * 0.82;
      const strands = [0, 1, 2].map((k) => {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 8; i += 1) {
          const t = i / 8;
          const y = h.cy - 0.08 - t * 0.58;
          const ang = t * Math.PI * 5 + (k * Math.PI * 2) / 3;
          pts.push(new THREE.Vector3(x0 + Math.cos(ang) * 0.028 * s, y, 0.1 + t * 0.08 + Math.sin(ang) * 0.02));
        }
        return pts;
      });
      return (
        <group>
          <Lump p={[x0, h.cy - 0.08, 0.09]} s={[0.055, 0.05, 0.048]} mat={mats.extraDeep} />
          {strands.map((pts, i) => (
            <HairTubeMesh key={i} points={pts} r0={0.026} r1={0.014} mat={i === 1 ? mats.shine : mats.main} />
          ))}
          <mesh position={[x0, h.cy - 0.68, 0.18]} rotation={[Math.PI / 2, 0, 0]} material={mats.tie}>
            <torusGeometry args={[0.024, 0.01, 8, 16]} />
          </mesh>
          <HairTubeMesh
            points={[
              new THREE.Vector3(x0, h.cy - 0.68, 0.18),
              new THREE.Vector3(x0, h.cy - 0.74, 0.185),
              new THREE.Vector3(x0, h.cy - 0.79, 0.18),
            ]}
            r0={0.02}
            r1={0.01}
            mat={mats.main}
          />
        </group>
      );
    }
    default:
      return null;
  }
}
