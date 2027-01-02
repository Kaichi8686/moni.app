import { deskForStage, furnitureSlot } from "@/lib/project-office/furnitureSlots";
import type {
  ExpansionStage,
  OfficeItemId,
  OfficePresenceMeta,
  PlacedOfficeItem,
} from "@/lib/project-office/types";
import { deskChairs, turnToward, type WorkerMotion } from "@/lib/project-office/workerSim";

/**
 * オフィスの中で自分が操作するアバターと、その後ろについていくカメラ（描画には依存しない）。
 * 座標は workerSim と同じ。向きは 0 で手前（+z）、π で奥（-z）。
 */

type Rect = { x: number; z: number; halfX: number; halfZ: number };
type Vec3 = { x: number; y: number; z: number };

const WALK_SPEED = 2.1;
/** 体の半径。家具や壁にこれ以上近づけない */
const BODY_RADIUS = 0.28;
/** ほかの人との間隔 */
const PERSON_GAP = 0.5;
const WALL_GAP = 0.4;
/** スティックをこれ以上倒したら歩く */
const DEAD_ZONE = 0.12;

/** カメラが見る高さ（頭のあたり） */
const HEAD_Y = 1.3;
const CAMERA_DISTANCE = 2.7;
/** 壁ぎわで下がれないとき、代わりに上へ逃げて保つ距離 */
const CAMERA_MIN_DISTANCE = 1.9;
const CAMERA_WALL_GAP = 0.3;
/** アバターの少し先を見て、進む方向を広く映す */
const LOOK_AHEAD = 0.9;
const DEFAULT_PITCH = 0.26;
const MIN_PITCH = -0.1;
const MAX_PITCH = 1.05;
/** カメラが自動で後ろへ回り込む速さの上限（ラジアン/秒） */
const CAMERA_TURN_SPEED = 2.6;
const LOOK_PER_PIXEL = 0.006;

/** 家具の大きさの半分 [横, 奥行き]。ないものは上を歩ける・机の上にある */
const FURNITURE_HALF: Partial<Record<OfficeItemId, readonly [number, number]>> = {
  plant_small: [0.18, 0.18],
  plant_large: [0.24, 0.24],
  coffee_machine: [0.42, 0.28],
  sofa: [0.84, 0.36],
  whiteboard: [0.64, 0.25],
  water_cooler: [0.22, 0.24],
  bookshelf: [0.56, 0.2],
  aquarium: [0.5, 0.24],
};

function buildObstacles(stage: ExpansionStage, placedItems: readonly PlacedOfficeItem[]): Rect[] {
  const desk = deskForStage(stage);
  const halfZ = stage.level <= 0 ? 0.4 : 0.33;
  const rects: Rect[] = [{ x: desk.x, z: desk.z, halfX: desk.halfW, halfZ }];
  if (stage.level > 0) rects.push({ x: -desk.x, z: desk.z, halfX: desk.halfW, halfZ });
  for (const chair of deskChairs(stage)) rects.push({ x: chair.x, z: chair.z, halfX: 0.23, halfZ: 0.22 });
  for (const { itemId } of placedItems) {
    const half = FURNITURE_HALF[itemId];
    if (!half) continue;
    const { position, rotationY } = furnitureSlot(itemId, stage);
    // 家具の向きは 90 度単位なので、横向きなら縦横を入れ替えるだけでよい
    const sideways = Math.abs(Math.sin(rotationY)) > 0.5;
    rects.push({
      x: position[0],
      z: position[2],
      halfX: sideways ? half[1] : half[0],
      halfZ: sideways ? half[0] : half[1],
    });
  }
  return rects;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export class OfficePlayer {
  readonly motion: WorkerMotion = { x: 0, z: 0, yaw: Math.PI, pose: "stand" };
  /** スティック・キーの入力（画面の上が前、-1〜1） */
  private input = { forward: 0, right: 0 };
  /** 床をタップして決めた行き先 */
  private target: { x: number; z: number } | null = null;
  private stuckTime = 0;
  private cameraYaw = Math.PI;
  private cameraPitch = DEFAULT_PITCH;
  /** アバターからカメラまでの水平の距離 */
  private cameraReach = CAMERA_DISTANCE;
  private looking = false;
  /** 歩いたあと、カメラを真後ろへ戻している途中か */
  private settling = false;
  private stage: ExpansionStage | null = null;
  private obstacles: Rect[] = [];

  /** 部屋に入る。奥を向いて、後ろにカメラが下がれる位置に立つ */
  enter(stage: ExpansionStage, placedItems: readonly PlacedOfficeItem[]) {
    const hd = stage.height / 2;
    Object.assign(this.motion, { x: 0.5, z: Math.min(hd - 2.8, hd * 0.3), yaw: Math.PI, pose: "stand" });
    this.cameraYaw = Math.PI;
    this.cameraPitch = DEFAULT_PITCH;
    this.target = null;
    this.settling = false;
    this.setRoom(stage, placedItems);
    this.cameraReach = this.clearReach();
  }

  /** 部屋の広さや家具の変化を反映する（立っている場所はそのまま） */
  setRoom(stage: ExpansionStage, placedItems: readonly PlacedOfficeItem[]) {
    this.stage = stage;
    this.obstacles = buildObstacles(stage, placedItems);
  }

  setInput(forward: number, right: number) {
    const len = Math.max(1, Math.hypot(forward, right));
    this.input = { forward: forward / len, right: right / len };
  }

  walkTo(x: number, z: number) {
    this.target = { x, z };
    this.stuckTime = 0;
  }

  setLooking(looking: boolean) {
    this.looking = looking;
  }

  /** 画面をなぞった分だけ、アバターのまわりでカメラを回す */
  look(dxPixels: number, dyPixels: number) {
    this.cameraYaw -= dxPixels * LOOK_PER_PIXEL;
    this.cameraPitch = clamp(this.cameraPitch + dyPixels * LOOK_PER_PIXEL, MIN_PITCH, MAX_PITCH);
    this.settling = false;
  }

  step(dt: number, others: readonly WorkerMotion[] = []) {
    if (!this.stage) return;
    const m = this.motion;
    const power = Math.hypot(this.input.forward, this.input.right);
    let dx = 0;
    let dz = 0;
    let speed = 0;
    if (power > DEAD_ZONE) {
      this.target = null;
      const sin = Math.sin(this.cameraYaw);
      const cos = Math.cos(this.cameraYaw);
      dx = (sin * this.input.forward - cos * this.input.right) / power;
      dz = (cos * this.input.forward + sin * this.input.right) / power;
      speed = WALK_SPEED * power;
    } else if (this.target) {
      const dist = Math.hypot(this.target.x - m.x, this.target.z - m.z);
      if (dist < 0.05) {
        this.target = null;
      } else {
        dx = (this.target.x - m.x) / dist;
        dz = (this.target.z - m.z) / dist;
        speed = Math.min(WALK_SPEED, dist / Math.max(dt, 1e-4));
      }
    }

    const fromX = m.x;
    const fromZ = m.z;
    m.x += dx * speed * dt;
    m.z += dz * speed * dt;
    this.resolveCollisions(others);

    if (speed > 0) {
      const heading = Math.atan2(dx, dz);
      m.pose = "walk";
      m.yaw = turnToward(m.yaw, heading, 1 - Math.exp(-dt * 11));
      if (this.target) {
        // 家具に引っかかって進めなくなったら、そこで止まる
        const moved = Math.hypot(m.x - fromX, m.z - fromZ);
        this.stuckTime = moved < speed * dt * 0.25 ? this.stuckTime + dt : 0;
        if (this.stuckTime > 0.25) this.target = null;
      }
      if (!this.looking) {
        if (power > DEAD_ZONE) {
          // 入力はカメラ基準なので、真後ろへ歩くときは回さない（回すとその場で回り続ける）
          this.cameraYaw += Math.sin(heading - this.cameraYaw) * 1.4 * power * dt;
        } else {
          this.swingCamera(heading, dt);
        }
      }
      this.settling = true;
    } else {
      m.pose = "stand";
      if (this.settling && !this.looking) {
        this.swingCamera(m.yaw, dt);
      }
    }
    // 壁ぎわで少し向きを変えただけで急に寄らないよう、なめらかに変える
    this.cameraReach += (this.clearReach() - this.cameraReach) * (1 - Math.exp(-dt * 7));
  }

  /** カメラを指定の向きへ回す。振り向くときも酔わないよう、速さに上限をつける */
  private swingCamera(yaw: number, dt: number) {
    const turn = turnToward(this.cameraYaw, yaw, 1 - Math.exp(-dt * 3)) - this.cameraYaw;
    const max = CAMERA_TURN_SPEED * dt;
    this.cameraYaw += clamp(turn, -max, max);
  }

  /** 真後ろへ、壁に当たらずに下がれる水平の距離 */
  private clearReach() {
    const sin = Math.sin(this.cameraYaw);
    const cos = Math.cos(this.cameraYaw);
    const maxX = this.stage!.width / 2 - CAMERA_WALL_GAP;
    const maxZ = this.stage!.height / 2 - CAMERA_WALL_GAP;
    let reach = CAMERA_DISTANCE * Math.cos(this.cameraPitch);
    if (Math.abs(sin) > 1e-4) reach = Math.min(reach, (maxX + Math.sign(sin) * this.motion.x) / Math.abs(sin));
    if (Math.abs(cos) > 1e-4) reach = Math.min(reach, (maxZ + Math.sign(cos) * this.motion.z) / Math.abs(cos));
    return reach;
  }

  /** カメラの位置と注視点。壁の外には出ず、下がれない分は上から見下ろす */
  cameraView(): { position: Vec3; target: Vec3 } {
    const { x, z } = this.motion;
    const sin = Math.sin(this.cameraYaw);
    const cos = Math.cos(this.cameraYaw);
    // 寄りきる前に壁の外へ出そうなときは、そのあいだだけ壁ぎわに沿わせる
    const maxX = (this.stage?.width ?? 0) / 2 - CAMERA_WALL_GAP;
    const maxZ = (this.stage?.height ?? 0) / 2 - CAMERA_WALL_GAP;
    const cx = clamp(x - sin * this.cameraReach, -maxX, maxX);
    const cz = clamp(z - cos * this.cameraReach, -maxZ, maxZ);
    const flat = Math.hypot(cx - x, cz - z);
    const escape = Math.sqrt(Math.max(0, CAMERA_MIN_DISTANCE ** 2 - flat ** 2));
    const rise = Math.max(CAMERA_DISTANCE * Math.sin(this.cameraPitch), escape);
    return {
      position: { x: cx, y: HEAD_Y + rise, z: cz },
      target: { x: x + sin * LOOK_AHEAD, y: HEAD_Y - 0.1, z: z + cos * LOOK_AHEAD },
    };
  }

  /** ほかの人に送る位置（マス目の座標）と向き */
  presence(): Pick<OfficePresenceMeta, "x" | "y" | "facing"> {
    const { x, z, yaw } = this.motion;
    const round = (v: number) => Math.round(v * 100) / 100;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    return {
      x: round(x + (this.stage?.width ?? 0) / 2 - 0.5),
      y: round(z + (this.stage?.height ?? 0) / 2 - 0.5),
      facing: Math.abs(sin) > Math.abs(cos) ? (sin < 0 ? "left" : "right") : cos < 0 ? "up" : "down",
    };
  }

  private resolveCollisions(others: readonly WorkerMotion[]) {
    const m = this.motion;
    for (const o of others) {
      if (o.hidden) continue;
      const d = Math.hypot(m.x - o.x, m.z - o.z);
      if (d >= PERSON_GAP) continue;
      // ぴったり重なっていたら手前へ押し出す
      m.x = o.x + (d > 1e-4 ? (m.x - o.x) / d : 0) * PERSON_GAP;
      m.z = o.z + (d > 1e-4 ? (m.z - o.z) / d : 1) * PERSON_GAP;
    }
    // 家具どうしが近い所では、片方から押し出された先がもう片方に当たるので繰り返す
    for (let i = 0; i < 3; i += 1) {
      for (const r of this.obstacles) pushOut(m, r);
      const maxX = this.stage!.width / 2 - WALL_GAP;
      const maxZ = this.stage!.height / 2 - WALL_GAP;
      m.x = clamp(m.x, -maxX, maxX);
      m.z = clamp(m.z, -maxZ, maxZ);
    }
  }
}

/** 四角い家具から、体の半径だけ外へ押し出す */
function pushOut(m: { x: number; z: number }, r: Rect) {
  const lx = m.x - r.x;
  const lz = m.z - r.z;
  const nx = clamp(lx, -r.halfX, r.halfX);
  const nz = clamp(lz, -r.halfZ, r.halfZ);
  const d = Math.hypot(lx - nx, lz - nz);
  if (d >= BODY_RADIUS) return;
  if (d > 1e-4) {
    m.x = r.x + nx + ((lx - nx) / d) * BODY_RADIUS;
    m.z = r.z + nz + ((lz - nz) / d) * BODY_RADIUS;
    return;
  }
  // 中に入り込んでいるときは、いちばん近い辺から出す
  if (r.halfX - Math.abs(lx) < r.halfZ - Math.abs(lz)) m.x = r.x + (lx < 0 ? -1 : 1) * (r.halfX + BODY_RADIUS);
  else m.z = r.z + (lz < 0 ? -1 : 1) * (r.halfZ + BODY_RADIUS);
}
