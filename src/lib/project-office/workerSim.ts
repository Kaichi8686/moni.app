import { deskForStage, furnitureSlot } from "@/lib/project-office/furnitureSlots";
import type {
  ExpansionStage,
  OfficePresenceMeta,
  PlacedOfficeItem,
} from "@/lib/project-office/types";

/**
 * オフィスの人たちが勝手に動いて作業する様子のシミュレーション（描画には依存しない）。
 * 座標は部屋の中心が原点、奥の壁が -z、右の壁が +x。
 */
export type WorkerPose =
  | "stand"
  | "walk"
  /** 椅子に座ってノートPC */
  | "type"
  /** 床に座ってひざの上でノートPC */
  | "floor"
  /** ソファでノートPC */
  | "sofa"
  /** 立ってタブレットにメモ */
  | "notes"
  /** ホワイトボードや本棚に手を伸ばす */
  | "reach"
  /** コーヒーマシンなどを操作する */
  | "operate";

export type WorkerMotion = {
  x: number;
  z: number;
  /** 0 で手前（+z）向き */
  yaw: number;
  pose: WorkerPose;
  /** 外に出ていて部屋にいない */
  hidden?: boolean;
};

type Point = readonly [x: number, z: number];

export type WorkSpot = {
  id: string;
  x: number;
  z: number;
  yaw: number;
  pose: Exclude<WorkerPose, "walk">;
  /** 選ばれやすさ */
  weight: number;
  /** とどまる秒数 */
  stay: readonly [min: number, max: number];
  /** 開けた床からこの場所へ入る（出るときは逆順にたどる）通り道 */
  approach: readonly Point[];
};

const FACE_FRONT = 0;
const FACE_BACK = Math.PI;
const FACE_RIGHT = Math.PI / 2;
const FACE_LEFT = -Math.PI / 2;

const WORK_STAY = [16, 32] as const;
const SHORT_STAY = [6, 12] as const;

/** 出入り口のドアの位置（手前の壁の内側） */
export function roomDoor(stage: ExpansionStage) {
  return { x: -stage.width * 0.15, z: stage.height / 2 };
}

/** 机の前の椅子の位置。レベル1以上は作り付けの机が左右にふたつある */
export function deskChairs(stage: ExpansionStage): { id: string; x: number; z: number; deskX: number; deskZ: number }[] {
  const desk = deskForStage(stage);
  if (stage.level <= 0) {
    return [{ id: "desk", x: desk.x - 0.1, z: desk.z + 0.72, deskX: desk.x, deskZ: desk.z }];
  }
  const z = desk.z + 0.8;
  return [
    { id: "desk-left", x: desk.x, z, deskX: desk.x, deskZ: desk.z },
    // 右の壁ぎわのコーヒーマシンの前と重ならないよう、少し中央へ寄せる
    { id: "desk-right", x: -desk.x - 0.3, z, deskX: -desk.x, deskZ: desk.z },
  ];
}

export function buildWorkSpots(
  stage: ExpansionStage,
  placedItems: readonly PlacedOfficeItem[],
): WorkSpot[] {
  const hw = stage.width / 2;
  const hd = stage.height / 2;
  const spots: WorkSpot[] = deskChairs(stage).map((chair) => {
    // 椅子の横から回り込んで座る（部屋の中央寄りの側から）
    const side = chair.x + (chair.deskX < 0 ? 0.55 : -0.55);
    const z = chair.z - 0.1;
    return {
      id: chair.id,
      x: chair.x,
      z,
      yaw: FACE_BACK,
      pose: "type",
      weight: 4,
      stay: WORK_STAY,
      approach: [
        [side, chair.z + 0.85],
        [side, z],
      ],
    };
  });

  // 家具がなくてもできる作業。狭い倉庫では、カメラの足元で見切れないよう奥に寄せる
  const compact = stage.level <= 0;
  spots.push(
    { id: "floor", x: compact ? -0.3 : 0.3, z: compact ? 0 : 0.75, yaw: 0.5, pose: "floor", weight: 2, stay: WORK_STAY, approach: [] },
    { id: "notes-right", x: hw * (compact ? 0.36 : 0.5), z: -hd * (compact ? 0.36 : 0.2), yaw: -0.5, pose: "notes", weight: 2, stay: [9, 18], approach: [] },
    { id: "notes-left", x: -hw * 0.35, z: hd * 0.35, yaw: 0.9, pose: "notes", weight: 1.5, stay: [9, 18], approach: [] },
  );

  const owned = new Set(placedItems.map((p) => p.itemId));
  if (owned.has("whiteboard")) {
    const [x, , z] = furnitureSlot("whiteboard", stage).position;
    spots.push({ id: "whiteboard", x: x + 0.62, z: z + 0.25, yaw: FACE_LEFT, pose: "reach", weight: 3, stay: [10, 20], approach: [] });
  }
  if (owned.has("bookshelf")) {
    const [x, , z] = furnitureSlot("bookshelf", stage).position;
    spots.push({ id: "bookshelf", x: x - 0.1, z: z + 0.62, yaw: FACE_BACK, pose: "reach", weight: 1.5, stay: SHORT_STAY, approach: [[x - 0.1, z + 1.7]] });
  }
  if (owned.has("coffee_machine")) {
    const [x, , z] = furnitureSlot("coffee_machine", stage).position;
    spots.push({ id: "coffee", x: x - 0.58, z: z + 0.15, yaw: FACE_RIGHT, pose: "operate", weight: 1.5, stay: SHORT_STAY, approach: [[x - 1, z + 0.95]] });
  }
  if (owned.has("water_cooler")) {
    const [x, , z] = furnitureSlot("water_cooler", stage).position;
    spots.push({ id: "cooler", x: x - 0.68, z, yaw: FACE_RIGHT, pose: "operate", weight: 1, stay: SHORT_STAY, approach: [] });
  }
  if (owned.has("sofa")) {
    const [x, , z] = furnitureSlot("sofa", stage).position;
    spots.push({ id: "sofa", x: x + 0.1, z: z + 0.28, yaw: FACE_RIGHT, pose: "sofa", weight: 2, stay: WORK_STAY, approach: [[x + 0.95, z + 0.28]] });
  }
  return spots;
}

export type WorkerInput = {
  id: string;
  /** 本人が操作しているときの実際の位置。無ければ勝手に動く */
  remote?: { x: number; z: number; facing: OfficePresenceMeta["facing"] } | null;
};

type Agent = {
  id: string;
  motion: WorkerMotion;
  spot: WorkSpot | null;
  path: Point[];
  /** この場所にとどまる残り秒数 */
  wait: number;
  walkTime: number;
  remote: WorkerInput["remote"];
  /** 部屋の出入り。inside=中にいる、leaving=ドアへ向かっている、away=外、entering=入ってきたところ */
  transit: "inside" | "leaving" | "away" | "entering";
};

/** 外に出る人への指示 */
export type OutingOrder = "inside" | "leave" | "away";

const WALK_SPEED = 1.05;
const PERSONAL_SPACE = 0.7;
const REMOTE_YAW: Record<OfficePresenceMeta["facing"], number> = {
  down: FACE_FRONT,
  up: FACE_BACK,
  left: FACE_LEFT,
  right: FACE_RIGHT,
};

export function turnToward(yaw: number, target: number, amount: number) {
  const diff = Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw));
  return yaw + diff * amount;
}

export class OfficeWorkerSim {
  private agents = new Map<string, Agent>();
  private spots: WorkSpot[] = [];
  private bounds = { x: 0, z: 0 };
  private door = { x: 0, z: 0 };
  private roomKey = "";

  constructor(private readonly random: () => number = Math.random) {}

  /** 部屋・家具・人の変化を反映する */
  sync(stage: ExpansionStage, placedItems: readonly PlacedOfficeItem[], people: readonly WorkerInput[]) {
    const roomKey = `${stage.level}:${placedItems.map((p) => p.itemId).sort().join(",")}`;
    if (roomKey !== this.roomKey) {
      this.roomKey = roomKey;
      this.spots = buildWorkSpots(stage, placedItems);
      this.bounds = { x: stage.width / 2 - 0.4, z: stage.height / 2 - 0.4 };
      this.door = roomDoor(stage);
      this.agents.clear();
    }
    const ids = new Set(people.map((p) => p.id));
    for (const id of this.agents.keys()) if (!ids.has(id)) this.agents.delete(id);
    for (const p of people) {
      const agent = this.agents.get(p.id);
      if (!agent) {
        this.spawn(p);
        continue;
      }
      if (agent.remote && !p.remote) {
        // 操作をやめたら、また自分で作業に戻る
        agent.spot = null;
        agent.wait = 1;
      }
      agent.remote = p.remote;
    }
  }

  motionOf(id: string): WorkerMotion | undefined {
    return this.agents.get(id)?.motion;
  }

  /**
   * 外出する人を決める。毎フレーム呼んでよい（同じ指示のあいだは何もしない）。
   * 指示の対象でなくなった人は、ドアから戻ってくる。
   */
  direct(id: string | null, order: OutingOrder) {
    for (const agent of this.agents.values()) {
      const wanted = agent.id === id && !agent.remote ? order : "inside";
      if (wanted === "leave") {
        if (agent.transit === "inside") this.startLeaving(agent);
      } else if (wanted === "away") {
        if (agent.transit !== "away") this.goAway(agent);
      } else if (agent.transit === "away" || agent.transit === "leaving") {
        this.comeIn(agent);
      }
    }
  }

  /** 誰かがドアを通っているか（ドアの開け閉めに使う） */
  isDoorInUse() {
    for (const a of this.agents.values()) {
      if (a.transit !== "leaving" && a.transit !== "entering") continue;
      if (Math.hypot(a.motion.x - this.door.x, a.motion.z - this.door.z) < 1.3) return true;
    }
    return false;
  }

  private startLeaving(agent: Agent) {
    const exit = agent.spot && agent.path.length === 0 ? [...agent.spot.approach].reverse() : [];
    agent.spot = null;
    agent.path = [...exit, [this.door.x, this.door.z - 0.7], [this.door.x, this.door.z + 0.4]];
    agent.walkTime = 0;
    agent.transit = "leaving";
  }

  private goAway(agent: Agent) {
    agent.spot = null;
    agent.path = [];
    agent.transit = "away";
    agent.motion.hidden = true;
  }

  private comeIn(agent: Agent) {
    if (agent.transit === "away") {
      agent.motion.x = this.door.x;
      agent.motion.z = this.door.z + 0.4;
      agent.motion.yaw = FACE_BACK;
      agent.motion.hidden = false;
    }
    // 戻ってきたら、空いていれば机に向かう
    const taken = new Set([...this.agents.values()].map((a) => a.spot?.id));
    const spot = this.spots.find((s) => s.pose === "type" && !taken.has(s.id)) ?? this.pickSpot(null);
    const end = spot ?? this.randomOpenPoint();
    agent.spot = spot;
    agent.path = [[this.door.x, this.door.z - 0.7], ...(spot?.approach ?? []), [end.x, end.z]];
    agent.wait = 14 + this.random() * 8;
    agent.walkTime = 0;
    agent.transit = "entering";
  }

  /** stayPut: 歩き回らせない（視差効果を減らす設定のとき） */
  step(dt: number, stayPut = false) {
    for (const agent of this.agents.values()) {
      if (agent.remote) this.stepRemote(agent, dt);
      else if (agent.transit === "away") continue;
      else if (agent.path.length > 0) this.stepWalk(agent, dt);
      else this.stepWork(agent, dt, stayPut);
    }
  }

  private spawn(p: WorkerInput) {
    // 最初から作業中の状態で始める（空いていれば机から）
    const first = this.agents.size === 0;
    const spot = p.remote ? null : this.pickSpot(null);
    const start = p.remote ?? spot ?? this.randomOpenPoint();
    this.agents.set(p.id, {
      id: p.id,
      motion: { x: start.x, z: start.z, yaw: spot?.yaw ?? 0, pose: spot?.pose ?? "notes" },
      spot,
      path: [],
      wait: first ? 9 : 4 + this.random() * 14,
      walkTime: 0,
      remote: p.remote,
      transit: "inside",
    });
  }

  private pickSpot(current: WorkSpot | null): WorkSpot | null {
    const taken = new Set<string>();
    for (const a of this.agents.values()) if (a.spot) taken.add(a.spot.id);
    const free = this.spots.filter((s) => !taken.has(s.id) && s.id !== current?.id);
    if (free.length === 0) return null;
    // 誰も座っていない最初のひとりは必ず机に向かう
    if (this.agents.size === 0) return free[0]!;
    let r = this.random() * free.reduce((sum, s) => sum + s.weight, 0);
    for (const s of free) {
      r -= s.weight;
      if (r <= 0) return s;
    }
    return free[free.length - 1]!;
  }

  /** 作業場所が埋まっているとき用の、開けた床の一点 */
  private randomOpenPoint() {
    let best = { x: 0, z: 0 };
    let bestGap = -1;
    // 候補をいくつか出して、ほかの人や作業場所からいちばん離れた所を選ぶ
    for (let i = 0; i < 16; i += 1) {
      const p = {
        x: (this.random() - 0.5) * 2 * (this.bounds.x - 0.8),
        z: this.random() * this.bounds.z,
      };
      let gap = Infinity;
      for (const a of this.agents.values()) {
        const [ax, az] = a.path[a.path.length - 1] ?? [a.motion.x, a.motion.z];
        gap = Math.min(gap, Math.hypot(ax - p.x, az - p.z));
      }
      for (const s of this.spots) gap = Math.min(gap, Math.hypot(s.x - p.x, s.z - p.z));
      if (gap > bestGap) {
        bestGap = gap;
        best = p;
      }
    }
    return best;
  }

  private stepWork(agent: Agent, dt: number, stayPut: boolean) {
    const { motion, spot } = agent;
    motion.pose = spot?.pose ?? "notes";
    if (spot) {
      motion.yaw = turnToward(motion.yaw, spot.yaw, 1 - Math.exp(-dt * 7));
      const ease = 1 - Math.exp(-dt * 8);
      motion.x += (spot.x - motion.x) * ease;
      motion.z += (spot.z - motion.z) * ease;
    }
    agent.wait -= dt;
    if (stayPut || agent.wait > 0) return;

    const next = this.pickSpot(spot);
    const exit = spot ? [...spot.approach].reverse() : [];
    if (next) {
      agent.path = [...exit, ...next.approach, [next.x, next.z]];
      agent.wait = next.stay[0] + this.random() * (next.stay[1] - next.stay[0]);
    } else {
      const p = this.randomOpenPoint();
      agent.path = [...exit, [p.x, p.z]];
      agent.wait = 8 + this.random() * 8;
    }
    agent.spot = next;
    agent.walkTime = 0;
  }

  private stepWalk(agent: Agent, dt: number) {
    const target = agent.path[0]!;
    agent.walkTime += dt;
    // 最後の一歩や、長く引っかかったときは人をよけずに進む
    const avoid = agent.path.length > 1 || this.distance(agent, target) > 0.9;
    if (!this.walkToward(agent, target, dt, avoid && agent.walkTime < 20)) return;
    agent.path.shift();
    if (agent.transit === "entering") agent.transit = "inside";
    else if (agent.transit === "leaving" && agent.path.length === 0) this.goAway(agent);
  }

  private stepRemote(agent: Agent, dt: number) {
    const remote = agent.remote!;
    agent.path = [];
    agent.spot = null;
    agent.transit = "inside";
    agent.motion.hidden = false;
    const gap = this.distance(agent, [remote.x, remote.z]);
    if (gap > 0.06) {
      // 位置はとびとびに届くので、近いほどゆっくり追いかけて、歩く・止まるを細かく繰り返さないようにする
      const speed = Math.max(0.8, Math.min(3.5, gap * 5));
      this.walkToward(agent, [remote.x, remote.z], dt, false, speed);
      return;
    }
    agent.motion.pose = "stand";
    agent.motion.yaw = turnToward(agent.motion.yaw, REMOTE_YAW[remote.facing], 1 - Math.exp(-dt * 7));
  }

  private distance(agent: Agent, [x, z]: Point) {
    return Math.hypot(x - agent.motion.x, z - agent.motion.z);
  }

  /** 目標へ歩く。着いたら true */
  private walkToward(agent: Agent, target: Point, dt: number, avoid: boolean, speed = WALK_SPEED) {
    const m = agent.motion;
    const dist = this.distance(agent, target);
    const step = speed * dt;
    if (dist <= Math.max(step, 0.04)) {
      m.x = target[0];
      m.z = target[1];
      return true;
    }
    let dx = (target[0] - m.x) / dist;
    let dz = (target[1] - m.z) / dist;
    if (avoid) {
      const fx = dx;
      const fz = dz;
      for (const other of this.agents.values()) {
        if (other === agent) continue;
        const ox = m.x - other.motion.x;
        const oz = m.z - other.motion.z;
        const d = Math.hypot(ox, oz);
        if (d >= PERSONAL_SPACE || d < 1e-4) continue;
        // 押し離しつつ、互いに右側へよけてすれ違う
        const push = (1 - d / PERSONAL_SPACE) * 1.6;
        dx += (ox / d) * push - fz * push;
        dz += (oz / d) * push + fx * push;
      }
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
    }
    m.pose = "walk";
    m.yaw = turnToward(m.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 9));
    m.x = Math.max(-this.bounds.x, Math.min(this.bounds.x, m.x + dx * step));
    // ドアを通るときだけ、手前の壁の先まで行ける
    const maxZ = Math.max(this.bounds.z, m.z, target[1]);
    m.z = Math.max(-this.bounds.z, Math.min(maxZ, m.z + dz * step));
    return false;
  }
}
