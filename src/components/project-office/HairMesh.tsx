"use client";

/**
 * アバターの髪（男性16種・女性16種）。
 * 小さな玉を並べるのをやめ、頭の楕円体に沿った「厚みのある面」で作る。
 * - かぶり（頭頂〜後頭部）は1枚の面で、生え際の高さを前・横・後ろで変える
 * - 前髪は、下の縁の形（ぱっつん・分け目・流し・すき）を関数で決める面
 * - ロングやボブは、頭から下へ垂れる面（毛先は少し外はね／内巻き）
 * - ポニーテール・おだんご・三つ編みなどは、なめらかな小物を足す
 * 座標：正面が +z。角度 phi は正面が 0、右（+x）が +π/2。
 */
import { useMemo } from "react";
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
  m_messy: { fringe: "messy", back: "short", volume: 1.1 },
  m_center_part: { fringe: "center", back: "short" },
  m_bowl: { fringe: "heavy", back: "bowl", volume: 1.05 },
  m_spiky: { fringe: "crop", back: "short", extra: "spikes" },
  m_wavy: { fringe: "side", back: "ears", waves: 1, volume: 1.1, dir: -1 },
  m_curtain: { fringe: "curtain", back: "ears" },
  m_side_sweep: { fringe: "side", back: "short", dir: 1 },
  m_crop: { fringe: "crop", back: "short" },
  m_buzz: { fringe: "none", back: "short", volume: 0.45 },
  m_mushroom: { fringe: "bangs", back: "bowl", volume: 1.15 },
  m_formal_part: { fringe: "slick", back: "short", dir: 1 },
  m_split_fringe: { fringe: "center", back: "short", volume: 1.05 },
  m_curly: { fringe: "messy", back: "short", extra: "curls", volume: 1.1 },
  m_textured: { fringe: "messy", back: "short", volume: 0.9 },
  m_fauxhawk: { fringe: "slick", back: "short", extra: "fauxhawk", volume: 0.7 },
  m_schoolboy: { fringe: "bangs", back: "short" },

  f_long_bangs: { fringe: "bangs", back: "long" },
  f_shoulder_bob: { fringe: "side", back: "lob", flip: 0.6, dir: 1 },
  f_blunt_bob: { fringe: "bangs", back: "bob", flip: -0.4 },
  f_long_waves: { fringe: "center", back: "longer", waves: 1.4 },
  f_ponytail: { fringe: "side", back: "short", extra: "ponytail", dir: -1 },
  f_pigtails: { fringe: "bangs", back: "short", extra: "pigtails" },
  f_aline_bob: { fringe: "center", back: "lob", flip: -0.3 },
  f_side_braid: { fringe: "side", back: "short", extra: "braid", dir: 1 },
  f_high_bun: { fringe: "slick", back: "short", extra: "bun", dir: -1 },
  f_braided_updo: { fringe: "bangs", back: "short", extra: "updo" },
  f_wavy_bob: { fringe: "side", back: "bob", waves: 1.2, flip: 0.5, dir: -1 },
  f_long_center: { fringe: "center", back: "long" },
  f_half_bun: { fringe: "bangs", back: "long", extra: "halfbun" },
  f_long_blunt: { fringe: "heavy", back: "longer" },
  f_layered: { fringe: "curtain", back: "long", waves: 0.6, flip: 0.5 },
  f_inward_curl: { fringe: "bangs", back: "bob", flip: -1 },
};

/** 後ろ髪の長さ（頭の中心からの下がり幅）と、横の生え際の低さ */
const BACK_LEN: Record<Back, { drop: number; side: number }> = {
  short: { drop: 0, side: 0.47 },
  ears: { drop: 0.05, side: 0.55 },
  bowl: { drop: 0, side: 0.56 },
  bob: { drop: 0.2, side: 0.6 },
  lob: { drop: 0.34, side: 0.6 },
  long: { drop: 0.6, side: 0.6 },
  longer: { drop: 0.78, side: 0.6 },
};

function smooth01(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

/** 正面からの角度の差（0〜π） */
function fromFront(phi: number) {
  const a = Math.atan2(Math.sin(phi), Math.cos(phi));
  return Math.abs(a);
}

/**
 * 厚みのある面をつくる。surf(u, v, inset) は、外側(inset=0)・内側(inset=1)の点を返す。
 * u は横方向、v は上(0)→下(1)。外面・内面・下の縁・左右の縁を貼り合わせる。
 */
function buildSolid(
  surf: (u: number, v: number, inset: number) => THREE.Vector3,
  nu: number,
  nv: number,
  closedU = false,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const cols = closedU ? nu : nu + 1;
  const grid = (inset: number) => {
    const base = pos.length / 3;
    for (let j = 0; j <= nv; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const p = surf(i / nu, j / nv, inset);
        pos.push(p.x, p.y, p.z);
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
  // 下の縁
  for (let i = 0; i < nu; i += 1) {
    const a = at(outer, i, nv);
    const b = at(outer, i + 1, nv);
    const c = at(inner, i, nv);
    const d = at(inner, i + 1, nv);
    idx.push(a, c, b, b, c, d);
  }
  if (!closedU) {
    // 左右の縁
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
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 楕円体の表面上の点（theta: 頭頂0→下π、phi: 正面0） */
function onHead(h: HeadShape, theta: number, phi: number, k: number) {
  const r = h.profile ? h.profile(h.cy + h.ry * Math.cos(theta)) : h.rx * Math.sin(theta);
  return new THREE.Vector3(r * k * Math.sin(phi), h.cy + h.ry * k * Math.cos(theta), r * k * Math.cos(phi));
}

function HairSolid({ geometry, mat }: { geometry: THREE.BufferGeometry; mat: THREE.Material }) {
  return <mesh geometry={geometry} material={mat} castShadow />;
}

export function HairMesh({ look, color, head }: { look: AvatarLook; color: string; head: HeadShape }) {
  const id = resolveHairStyleId(look.hair);
  const style = STYLES[id] ?? STYLES.m_messy!;

  const mats = useMemo(() => {
    const base = new THREE.Color(color);
    const deep = base.clone().multiplyScalar(0.72);
    const shine = base.clone().multiplyScalar(1.18);
    return {
      main: new THREE.MeshStandardMaterial({ color: base, roughness: 0.55, metalness: 0.02 }),
      deep: new THREE.MeshStandardMaterial({ color: deep, roughness: 0.7 }),
      shine: new THREE.MeshStandardMaterial({ color: shine, roughness: 0.45 }),
      tie: new THREE.MeshStandardMaterial({ color: "#e85d75", roughness: 0.5 }),
    };
  }, [color]);

  const geos = useMemo(() => buildHair(style, head), [style, head]);

  return (
    <group>
      {geos.main.map((g, i) => (
        <HairSolid key={`m${i}`} geometry={g} mat={mats.main} />
      ))}
      {geos.deep.map((g, i) => (
        <HairSolid key={`d${i}`} geometry={g} mat={mats.deep} />
      ))}
      <HairExtras style={style} head={head} mats={mats} />
    </group>
  );
}

function buildHair(style: Style, h: HeadShape) {
  const main: THREE.BufferGeometry[] = [];
  const deep: THREE.BufferGeometry[] = [];
  const vol = style.volume ?? 1;
  const kOut = 1.035 + 0.04 * vol;
  const thick = 0.045 + 0.02 * vol;
  const back = BACK_LEN[style.back];
  const frontLine = style.fringe === "none" ? 0.3 : 0.33;

  /** 生え際（theta）を正面・横・後ろでなめらかにつなぐ */
  const hairline = (phi: number) => {
    const a = fromFront(phi) / Math.PI; // 0 正面 → 1 後ろ
    const sideT = back.side * Math.PI;
    const backT = (style.back === "short" || style.back === "ears" ? 0.66 : 0.7) * Math.PI;
    const front = frontLine * Math.PI;
    if (a < 0.5) return front + (sideT - front) * smooth01((a - 0.12) / 0.38);
    return sideT + (backT - sideT) * smooth01((a - 0.5) / 0.5);
  };

  // かぶり（頭頂〜後頭部）：1枚の面
  main.push(
    buildSolid(
      (u, v, inset) => {
        const phi = u * Math.PI * 2;
        const theta = v * hairline(phi);
        const k = kOut - inset * thick;
        return onHead(h, Math.max(0.001, theta), phi, k);
      },
      56,
      20,
      true,
    ),
  );

  // 前髪
  const fr = fringeGeometry(style, h, kOut + 0.012, thick);
  if (fr) main.push(fr);

  // 後ろに垂れる髪
  if (back.drop > 0 || style.back === "bowl") {
    main.push(hangGeometry(style, h, kOut, thick));
  }

  // うなじの影（後ろ髪の内側を暗く見せる）
  if (back.drop > 0.15) {
    deep.push(
      buildSolid(
        (u, v, inset) => {
          const phi = Math.PI * 0.62 + u * Math.PI * 0.76;
          const y = h.cy - h.ry * 0.2 - v * back.drop * 0.9;
          const r = h.rx * (0.95 - inset * 0.05);
          return new THREE.Vector3(r * Math.sin(phi), y, r * Math.cos(phi) - 0.01);
        },
        16,
        6,
      ),
    );
  }

  return { main, deep };
}

/** 前髪：下の縁の高さ（theta）を u（左→右）の関数で決めた面 */
function fringeGeometry(style: Style, h: HeadShape, k: number, thick: number) {
  const span = style.fringe === "curtain" || style.fringe === "center" ? 0.62 : 0.5;
  const phi0 = -Math.PI * span;
  const phi1 = Math.PI * span;
  const dir = style.dir ?? 1;
  let bottom: ((u: number) => number) | null = null;
  const P = Math.PI;
  switch (style.fringe) {
    case "bangs":
      bottom = (u) => P * (0.43 + 0.08 * Math.pow(Math.abs(u - 0.5) * 2, 3));
      break;
    case "heavy":
      bottom = (u) => P * (0.455 + 0.1 * Math.pow(Math.abs(u - 0.5) * 2, 2.5));
      break;
    case "side":
      bottom = (u) => {
        const t = dir > 0 ? u : 1 - u;
        return P * (0.34 + 0.12 * smooth01(t * 1.1) + 0.06 * Math.pow(Math.abs(u - 0.5) * 2, 3));
      };
      break;
    case "center":
      bottom = (u) => {
        const d = Math.abs(u - 0.5) * 2;
        return P * (0.3 + 0.16 * smooth01(d * 1.3) + 0.04 * d * d);
      };
      break;
    case "curtain":
      bottom = (u) => {
        const d = Math.abs(u - 0.5) * 2;
        return P * (0.33 + 0.2 * smooth01(d * 1.2));
      };
      break;
    case "messy":
      bottom = (u) => {
        const tooth = Math.abs(Math.sin(u * P * 5.5));
        return P * (0.37 + 0.06 * tooth + 0.05 * Math.pow(Math.abs(u - 0.5) * 2, 2));
      };
      break;
    case "crop":
      bottom = (u) => P * (0.35 + 0.03 * Math.abs(Math.sin(u * P * 7)) + 0.05 * Math.pow(Math.abs(u - 0.5) * 2, 2));
      break;
    case "slick":
      bottom = (u) => {
        const t = dir > 0 ? u : 1 - u;
        return P * (0.27 + 0.07 * smooth01(t));
      };
      break;
    default:
      return null;
  }
  const top = 0.08 * P;
  const f = bottom;
  return buildSolid(
    (u, v, inset) => {
      const phi = phi0 + (phi1 - phi0) * u;
      const theta = top + (f(u) - top) * v;
      // 毛先ほど少し前へふくらませる
      const kk = k - inset * thick * 0.8 + 0.01 * Math.sin(v * Math.PI);
      return onHead(h, theta, phi, kk);
    },
    40,
    12,
  );
}

/** 頭から下へ垂れる髪（ボブ・ロング） */
function hangGeometry(style: Style, h: HeadShape, k: number, thick: number) {
  const back = BACK_LEN[style.back];
  const isBowl = style.back === "bowl";
  // 顔の前は開ける（正面から±の角度）
  // 顔の前は開ける。ロングやボブは、顔のまわりを包むように前まで回す
  const open = isBowl ? 0.3 : style.back === "ears" ? 0.36 : 0.23;
  const phi0 = Math.PI * open;
  const phi1 = Math.PI * (2 - open);
  const startTheta = 0.4 * Math.PI;
  const yStart = h.cy + h.ry * Math.cos(startTheta);
  const drop = isBowl ? 0.08 : back.drop;
  const yEnd = h.cy - h.ry * 0.25 - drop;
  const waves = style.waves ?? 0;
  const flip = style.flip ?? 0;
  return buildSolid(
    (u, v, inset) => {
      const phi = phi0 + (phi1 - phi0) * u;
      const y = yStart + (yEnd - yStart) * v;
      // 頭の横幅から、少しずつ広がる（肩にかかるところでふくらむ）
      let r = h.rx * k * (1 + 0.05 * v + 0.05 * Math.sin(v * Math.PI));
      // ウェーブは縦の束の凹凸として、毛先ほど強く
      r += 0.014 * waves * Math.sin(u * Math.PI * 14) * smooth01(v * 1.5);
      // 毛先：外はね(+)／内巻き(-)
      r += flip * 0.06 * smooth01((v - 0.75) / 0.25);
      // 顔の横の毛先は少し前へ（輪郭を包む）
      const sideT = Math.min(u, 1 - u);
      const tuck = (1 - smooth01(sideT * 4)) * 0.02;
      r -= tuck;
      // 厚み：顔の横から見ても束のボリュームが出るよう、内側へしっかり厚くする
      r -= inset * (thick + 0.05);
      // 前の端は少し短く（Aライン）
      return new THREE.Vector3(r * Math.sin(phi), y, r * Math.cos(phi) - 0.01);
    },
    40,
    14,
  );
}

type Mats = {
  main: THREE.Material;
  deep: THREE.Material;
  shine: THREE.Material;
  tie: THREE.Material;
};

function Lump({ p, s, mat, rot }: { p: [number, number, number]; s: [number, number, number]; mat: THREE.Material; rot?: [number, number, number] }) {
  return (
    <mesh position={p} scale={s} rotation={rot} material={mat} castShadow>
      <sphereGeometry args={[1, 24, 18]} />
    </mesh>
  );
}

/** 髪の束（なめらかなしずく型を並べて、少しずつ細くする） */
function Strand({ from, to, r0, r1, mat }: { from: THREE.Vector3; to: THREE.Vector3; r0: number; r1: number; mat: THREE.Material }) {
  const geo = useMemo(() => {
    const dir = to.clone().sub(from);
    const len = dir.length();
    const g = new THREE.CylinderGeometry(r1, r0, len, 18, 1, false);
    g.translate(0, len / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    g.applyQuaternion(q);
    g.translate(from.x, from.y, from.z);
    return g;
  }, [from, to, r0, r1]);
  return <mesh geometry={geo} material={mat} castShadow />;
}

function Tail({ start, dirs, r, mat }: { start: THREE.Vector3; dirs: THREE.Vector3[]; r: number; mat: THREE.Material }) {
  // 根元から先へ、なめらかに細くなる束
  const pts = useMemo(() => {
    const out = [start.clone()];
    for (const d of dirs) out.push(out[out.length - 1]!.clone().add(d));
    return out;
  }, [start, dirs]);
  return (
    <group>
      {pts.slice(0, -1).map((p, i) => {
        const t0 = i / (pts.length - 1);
        const t1 = (i + 1) / (pts.length - 1);
        const ra = r * (1 - 0.45 * t0);
        const rb = r * (1 - 0.45 * t1);
        return (
          <group key={i}>
            <Strand from={p} to={pts[i + 1]!} r0={ra} r1={rb} mat={mat} />
            <Lump p={[p.x, p.y, p.z]} s={[ra, ra, ra]} mat={mat} />
          </group>
        );
      })}
      <Lump p={[pts[pts.length - 1]!.x, pts[pts.length - 1]!.y, pts[pts.length - 1]!.z]} s={[r * 0.55, r * 0.8, r * 0.55]} mat={mat} />
    </group>
  );
}

function HairExtras({ style, head: h, mats }: { style: Style; head: HeadShape; mats: Mats }) {
  const top = h.cy + h.ry;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  switch (style.extra) {
    case "spikes":
      return (
        <group>
          {Array.from({ length: 11 }, (_, i) => {
            const a = i * 2.39996;
            const t = 0.05 + 0.2 * ((i * 0.618) % 1);
            const p = onHead(h, t * Math.PI, a, 1.0);
            const n = p.clone().sub(new THREE.Vector3(0, h.cy - 0.05, 0)).normalize();
            const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.add(new THREE.Vector3(0, 0, -0.45)).normalize());
            const e = new THREE.Euler().setFromQuaternion(q);
            return (
              <mesh key={i} position={[p.x, p.y + 0.03, p.z]} rotation={[e.x, e.y, e.z]} material={mats.main} castShadow>
                <coneGeometry args={[0.045, 0.12, 14]} />
              </mesh>
            );
          })}
        </group>
      );
    case "curls":
      return (
        <group>
          {Array.from({ length: 30 }, (_, i) => {
            const a = i * 2.39996;
            const t = 0.04 + 0.33 * ((i * 0.618) % 1);
            const p = onHead(h, t * Math.PI, a, 1.07);
            return <Lump key={i} p={[p.x, p.y, p.z]} s={[0.05, 0.045, 0.05]} mat={mats.main} />;
          })}
        </group>
      );
    case "fauxhawk":
      return <Lump p={[0, top + 0.02, -0.02]} s={[0.07, 0.11, 0.24]} mat={mats.main} rot={[-0.2, 0, 0]} />;
    case "ponytail":
      return (
        <group>
          <mesh position={[0, h.cy + h.ry * 0.35, -h.rx * 1.02]} rotation={[Math.PI / 2 - 0.5, 0, 0]} material={mats.tie}>
            <torusGeometry args={[0.045, 0.018, 10, 20]} />
          </mesh>
          <Tail
            start={V(0, h.cy + h.ry * 0.33, -h.rx * 1.08)}
            dirs={[V(0, -0.02, -0.1), V(0, -0.14, -0.04), V(0, -0.16, 0.02), V(0, -0.12, 0.03)]}
            r={0.075}
            mat={mats.main}
          />
        </group>
      );
    case "pigtails":
      return (
        <group>
          {[-1, 1].map((s) => (
            <group key={s}>
              <mesh position={[s * h.rx * 0.98, h.cy + 0.03, -0.04]} rotation={[0, 0, Math.PI / 2]} material={mats.tie}>
                <torusGeometry args={[0.04, 0.016, 10, 20]} />
              </mesh>
              <Tail
                start={V(s * h.rx * 1.05, h.cy + 0.02, -0.05)}
                dirs={[V(s * 0.05, -0.06, 0), V(s * 0.02, -0.13, 0.01), V(0, -0.13, 0.02), V(-s * 0.01, -0.09, 0.02)]}
                r={0.065}
                mat={mats.main}
              />
            </group>
          ))}
        </group>
      );
    case "bun":
      return (
        <group>
          <Lump p={[0, top + 0.06, -h.rx * 0.35]} s={[0.12, 0.11, 0.12]} mat={mats.main} />
          <mesh position={[0, top - 0.01, -h.rx * 0.33]} rotation={[Math.PI / 2 - 0.35, 0, 0]} material={mats.tie}>
            <torusGeometry args={[0.07, 0.016, 10, 22]} />
          </mesh>
        </group>
      );
    case "halfbun":
      return <Lump p={[0, h.cy + h.ry * 0.62, -h.rx * 0.92]} s={[0.085, 0.08, 0.075]} mat={mats.main} />;
    case "updo":
      return (
        <group>
          <Lump p={[0, h.cy + h.ry * 0.5, -h.rx * 1.0]} s={[0.13, 0.1, 0.09]} mat={mats.main} />
          {Array.from({ length: 7 }, (_, i) => {
            const a = (i / 7) * Math.PI * 2;
            return (
              <Lump
                key={i}
                p={[Math.cos(a) * 0.11, h.cy + h.ry * 0.5 + Math.sin(a) * 0.075, -h.rx * 1.02 - 0.03]}
                s={[0.045, 0.04, 0.04]}
                mat={mats.main}
              />
            );
          })}
        </group>
      );
    case "braid": {
      // 片側の肩の前へ下りる三つ編み
      const s = style.dir ?? 1;
      const x0 = s * h.rx * 0.78;
      return (
        <group>
          <Lump p={[x0, h.cy - 0.1, 0.1]} s={[0.07, 0.08, 0.06]} mat={mats.main} />
          {Array.from({ length: 7 }, (_, i) => {
            const y = h.cy - 0.17 - i * 0.068;
            const r = 0.054 - i * 0.004;
            return (
              <Lump
                key={i}
                p={[x0 + (i % 2 ? 0.014 : -0.014) * s, y, 0.13 + i * 0.006]}
                s={[r, r * 0.9, r * 0.85]}
                mat={i % 2 ? mats.main : mats.shine}
                rot={[0, 0, (i % 2 ? 0.45 : -0.45) * s]}
              />
            );
          })}
          <mesh position={[x0, h.cy - 0.66, 0.17]} rotation={[Math.PI / 2, 0, 0]} material={mats.tie}>
            <torusGeometry args={[0.026, 0.011, 8, 16]} />
          </mesh>
          <Lump p={[x0, h.cy - 0.71, 0.17]} s={[0.032, 0.05, 0.03]} mat={mats.main} />
        </group>
      );
    }
    default:
      return null;
  }
}
