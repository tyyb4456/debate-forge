// Landing scene: an argument built from blocks, resting under real physics.
// Each specialist runs one test on it; visitors can knock blocks out too.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import {
  Block,
  PAINT,
  Stage,
  clamp,
  easeInOut,
  easeOut,
  loadLabelFont,
} from './stage';

const STEP = 1 / 60;

// Bottom to top. Piers carry beams, beams carry the claim, so removing any
// pier really does bring down whatever was leaning on it.
const PLAN = [
  { id: 'evidence-a', label: 'Evidence', color: PAINT.sky, size: [1.75, 1.25, 1.6], x: -1.2, y: 0 },
  { id: 'evidence-b', label: 'Example', color: PAINT.sky, size: [1.75, 1.25, 1.6], x: 1.2, y: 0 },
  { id: 'reason-a', label: 'Reason', color: PAINT.lilac, size: [4.4, 0.95, 1.6], x: 0, y: 1.25 },
  { id: 'assumption', label: 'Assumption', color: PAINT.rose, size: [1.75, 1.35, 1.6], x: -0.98, y: 2.2, labelSize: 0.24 },
  { id: 'evidence-c', label: 'Evidence', color: PAINT.sky, size: [1.55, 1.35, 1.6], x: 1.05, y: 2.2, labelSize: 0.3 },
  { id: 'reason-b', label: 'Reason', color: PAINT.lilac, size: [3.7, 0.95, 1.6], x: 0, y: 3.55 },
  { id: 'claim', label: 'Claim', color: PAINT.butter, size: [3.4, 1.6, 1.6], x: 0, y: 4.5, labelSize: 0.36 },
];

const SOURCES = [
  { label: 'Study', x: -0.95 },
  { label: 'Report', x: 0.95 },
  { label: 'Data', x: 0.02 },
];

const CABLE = 9;
const PIVOT = new THREE.Vector3(0, 13.2, 0);
// The ball comes from the viewer's side, so the wreckage lands in view.
const SWING = new THREE.Vector3(0.42, 0, -0.907);
const SWING_AXIS = new THREE.Vector3().crossVectors(SWING, new THREE.Vector3(0, 1, 0));

const { DYNAMIC, KINEMATIC, SLEEPING } = CANNON.Body;

function setType(body, type) {
  body.type = type;
  body.mass = type === DYNAMIC ? body.restMass : 0;
  body.updateMassProperties();
  body.velocity.setZero();
  body.angularVelocity.setZero();
  body.target = null;
}

export default class TowerScene extends Stage {
  static async create(container, props) {
    await loadLabelFont();
    return new TowerScene(container, props);
  }

  constructor(container, props) {
    super(container, { fov: 26 });
    this.props = props;
    this.stageId = props.stage;
    this.accumulator = 0;
    this.timers = [];
    this.extras = [];
    this.look = { x: 0, y: 0 };
    this.lookTarget = { x: 0, y: 0 };

    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -14, 0) });
    world.allowSleep = true;
    world.broadphase = new CANNON.SAPBroadphase(world);
    world.solver.iterations = 25;
    world.defaultContactMaterial.friction = 0.8;
    world.defaultContactMaterial.restitution = 0.02;
    const ground = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane() });
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    world.addBody(ground);
    this.world = world;

    this.items = PLAN.map((plan) => {
      const block = new Block(plan);
      const home = new THREE.Vector3(plan.x, plan.y + plan.size[1] / 2, 0);
      return this.addItem(block, home, plan.id);
    });
    this.byId = Object.fromEntries(this.items.map((i) => [i.id, i]));
    this.byId.claim.block.setLabel(props.claim);

    this.buildScanner();
    this.buildBall();
    this.bindPointer();

    if (this.reduced) this.settle();
    else this.enter();
    this.start();
  }

  addItem(block, home, id) {
    const [w, h, d] = block.size;
    const body = new CANNON.Body({
      type: KINEMATIC,
      shape: new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)),
      position: new CANNON.Vec3(home.x, home.y, home.z),
      sleepSpeedLimit: 0.12,
      sleepTimeLimit: 0.5,
      linearDamping: 0.3,
      angularDamping: 0.35,
    });
    body.restMass = w * h * d;
    this.world.addBody(body);
    block.position.copy(home);
    this.scene.add(block);
    return { id, block, body, home };
  }

  // ── Props from React ────────────────────────────────────────────────
  update(props) {
    this.props = props;
    this.byId.claim.block.setLabel(props.claim);
    this.dirty = true;
    if (props.stage !== this.stageId) {
      this.stageId = props.stage;
      this.runStage();
    }
    if (props.restackKey !== this.restackKey) {
      const first = this.restackKey === undefined;
      this.restackKey = props.restackKey;
      if (!first) this.restack();
    }
  }

  // ── Choreography ────────────────────────────────────────────────────
  after(seconds, run) {
    this.timers.push({ left: seconds, run });
  }

  tween(duration, update, done) {
    this.timers.push({ left: duration, duration, update, run: done ?? (() => {}) });
  }

  clearRun() {
    this.timers = [];
    this.scanner.visible = false;
    this.rig.visible = false;
    this.parkBall();
    for (const { block, body } of this.extras) {
      this.scene.remove(block);
      Stage.release(block);
      this.world.removeBody(body);
    }
    this.extras = [];
    for (const { id, block } of this.items) {
      block.paint(null);
      if (id === 'reason-a') block.setLabel('Reason');
    }
    this.dirty = true;
  }

  /** Page load: blocks land one by one, foundations first. */
  enter() {
    this.entering = true;
    this.items.forEach((item, i) => {
      const from = item.home.y + 9 + i * 0.6;
      const place = (y) => {
        item.block.position.y = y;
        item.body.position.y = y;
      };
      place(from);
      this.after(0.1 + i * 0.11, () =>
        this.tween(
          0.5,
          (t) => place(THREE.MathUtils.lerp(from, item.home.y, t * t)),
          () => place(item.home.y)
        )
      );
    });
    this.after(1.5, () => {
      this.entering = false;
      this.settle();
      this.runStage();
    });
  }

  settle() {
    for (const { body } of this.items) {
      setType(body, DYNAMIC);
      body.sleep();
    }
    this.ready = true;
    this.disturbed = false;
    this.props.onDisturbed?.(false);
  }

  /** Lift every block back to where it belongs, then hand it back to physics. */
  restack(then = () => {}) {
    if (this.entering) return;
    this.clearRun();
    const moved = this.items.some(
      ({ block, home }) => block.position.distanceTo(home) > 0.06
    );
    if (!moved) {
      this.settle();
      then();
      return;
    }
    this.ready = false;
    const level = new THREE.Quaternion();
    const from = this.items.map(({ block, body }) => {
      setType(body, KINEMATIC);
      return { p: block.position.clone(), q: block.quaternion.clone() };
    });
    const place = (t) => {
      this.items.forEach(({ block, body, home }, i) => {
        block.position.lerpVectors(from[i].p, home, t);
        // Arc forward, so blocks pass in front of each other on the way back.
        block.position.z += Math.sin(Math.PI * t) * (0.5 + i * 0.12);
        block.quaternion.slerpQuaternions(from[i].q, level, t);
        body.position.copy(block.position);
        body.quaternion.copy(block.quaternion);
      });
    };
    const finish = () => {
      place(1);
      this.settle();
      then();
    };
    if (this.reduced) finish();
    else this.tween(0.75, (t) => place(easeInOut(t)), finish);
  }

  runStage() {
    // The entrance calls back in here once the tower is standing.
    if (this.entering) return;
    const tests = {
      analyzer: () => this.testJoints(),
      researcher: () => this.testLoad(),
      socratic_questioner: () => this.testAssumption(),
      devils_advocate: () => this.testImpact(),
    };
    this.restack(() => {
      if (this.reduced) this.markTarget();
      else if (tests[this.stageId]) this.after(0.25, tests[this.stageId]);
    });
  }

  /** Reduced motion: show which block each specialist goes after, no movement. */
  markTarget() {
    const target = {
      analyzer: 'reason-a',
      researcher: 'evidence-a',
      socratic_questioner: 'assumption',
      devils_advocate: 'claim',
    }[this.stageId];
    if (target) this.byId[target].block.paint(PAINT.brick);
  }

  // Analyzer: a frame passes over every joint and flags the weak one.
  testJoints() {
    const { scanner } = this;
    const top = 6.4;
    const weakY = this.byId['reason-a'].home.y;
    scanner.visible = true;
    this.tween(1.5, (t) => {
      scanner.position.y = THREE.MathUtils.lerp(top, 0.1, easeInOut(t));
    }, () => {
      this.tween(0.7, (t) => {
        scanner.position.y = THREE.MathUtils.lerp(0.1, weakY, easeOut(t));
      }, () => {
        this.byId['reason-a'].block.paint(PAINT.brick);
        this.byId['reason-a'].block.setLabel('Weak reason');
      });
    });
  }

  // Researcher: sources land on the claim and it has to carry them.
  testLoad() {
    SOURCES.forEach((source, i) => {
      this.after(i * 0.38, () => {
        const block = new Block({
          label: source.label,
          color: PAINT.sky,
          size: [1.5, 0.85, 1.4],
        });
        const y = i === 2 ? 11.4 : 10;
        const item = this.addItem(block, new THREE.Vector3(source.x * 0.85, y, 0), `source-${i}`);
        setType(item.body, DYNAMIC);
        item.body.wakeUp();
        this.wakeAll();
        this.extras.push(item);
      });
    });
  }

  // Socratic: slide out the assumption and watch what was resting on it.
  testAssumption() {
    const { block, body } = this.byId.assumption;
    setType(body, KINEMATIC);
    this.wakeAll();
    const from = block.position.clone();
    this.tween(0.85, (t) => {
      const k = easeInOut(t);
      body.target = new CANNON.Vec3(from.x - 0.9 * k, from.y, from.z + 2.6 * k);
    }, () => {
      setType(body, DYNAMIC);
      body.wakeUp();
      this.markDisturbed();
    });
  }

  // Devil's Advocate: the strongest opposing case, as a wrecking ball.
  testImpact() {
    this.rig.visible = true;
    this.wakeAll();
    const start = -0.9;
    this.placeBall(start, false);
    this.after(0.35, () => {
      this.tween(4, (t) => {
        const seconds = t * 4;
        const angle = start * Math.cos(seconds * 2) * Math.exp(-seconds * 0.75);
        this.placeBall(angle, true);
      }, () => {
        // Let it hang beside the wreckage.
        this.markDisturbed();
      });
    });
  }

  // ── Props in the scene ──────────────────────────────────────────────
  buildScanner() {
    const material = new THREE.MeshStandardMaterial({
      color: PAINT.chalk,
      emissive: PAINT.lilac,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const group = new THREE.Group();
    const [w, d, t] = [5.3, 2.5, 0.11];
    const bar = (sx, sz, x, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, t, sz), material);
      m.position.set(x, 0, z);
      m.castShadow = true;
      group.add(m);
    };
    bar(w, t, 0, d / 2);
    bar(w, t, 0, -d / 2);
    bar(t, d, w / 2, 0);
    bar(t, d, -w / 2, 0);
    group.visible = false;
    this.scanner = group;
    this.scene.add(group);
  }

  buildBall() {
    this.rig = new THREE.Group();
    this.ball = new THREE.Mesh(
      new THREE.SphereGeometry(1.05, 48, 32),
      new THREE.MeshStandardMaterial({ color: PAINT.brick, roughness: 0.42 })
    );
    this.ball.castShadow = true;
    this.cable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, CABLE, 8),
      new THREE.MeshStandardMaterial({ color: PAINT.ink, roughness: 0.6 })
    );
    this.rig.add(this.ball, this.cable);
    this.rig.visible = false;
    this.scene.add(this.rig);
    this.ballBody = new CANNON.Body({ type: KINEMATIC, shape: new CANNON.Sphere(1.05) });
    this.ballBody.allowSleep = false;
    this.world.addBody(this.ballBody);
    this.parkBall();
  }

  parkBall() {
    this.ballBody.target = null;
    this.ballBody.velocity.setZero();
    this.ballBody.position.set(0, 60, 0);
  }

  placeBall(angle, swing) {
    const p = PIVOT.clone().addScaledVector(SWING, Math.sin(angle) * CABLE);
    p.y -= Math.cos(angle) * CABLE;
    this.ball.position.copy(p);
    this.cable.position.lerpVectors(PIVOT, p, 0.5);
    this.cable.quaternion.setFromAxisAngle(SWING_AXIS, angle);
    if (swing) this.ballBody.target = p;
    else this.ballBody.position.copy(p);
  }

  wakeAll() {
    this.items.forEach(({ body }) => body.wakeUp());
  }

  markDisturbed() {
    if (this.disturbed) return;
    this.disturbed = true;
    this.props.onDisturbed?.(true);
  }

  // ── Pointer ─────────────────────────────────────────────────────────
  bindPointer() {
    const el = this.renderer.domElement;
    this.on('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      el.style.cursor = this.ready && this.pick(e) ? 'pointer' : '';
      if (this.reduced) return;
      this.lookTarget.x = this.pointer.x;
      this.lookTarget.y = this.pointer.y;
    });
    this.on('click', (e) => {
      if (!this.ready) return;
      const hit = this.pick(e);
      if (!hit) return;
      const item = [...this.items, ...this.extras].find((i) => i.block === hit.block);
      if (item?.body.type !== DYNAMIC) return;
      this.knockOut(item.body);
      this.markDisturbed();
    });
  }

  /** Drive a block straight out from under its load, away from the viewer. */
  knockOut(body) {
    const push = this.raycaster.ray.direction.clone().setY(0).normalize();
    const from = new THREE.Vector3().copy(body.position);
    setType(body, KINEMATIC);
    this.wakeAll();
    this.tween(0.32, (t) => {
      body.target = from.clone().addScaledVector(push, 2.9 * easeOut(t));
    }, () => {
      setType(body, DYNAMIC);
      body.wakeUp();
    });
  }

  // ── Frame ───────────────────────────────────────────────────────────
  frame(w, h) {
    const wide = this.container.clientWidth >= 1024;
    this.wide = wide;
    const aspect = w / h;
    this.distance = wide ? clamp(24 + (1.6 - aspect) * 8, 22, 32) : clamp(21.5 / Math.min(aspect, 1.15), 20, 26);
    // Push the tower into the right half on desktop, beside the copy.
    if (wide) this.camera.setViewOffset(w, h, -w * 0.215, 0, w, h);
    else this.camera.clearViewOffset();
    this.placeCamera();
  }

  placeCamera() {
    const yaw = (this.wide ? -0.36 : -0.3) + this.look.x * 0.09;
    const height = (this.wide ? 6.6 : 6) - this.look.y * 0.7;
    this.camera.position.set(
      Math.sin(yaw) * this.distance,
      height,
      Math.cos(yaw) * this.distance
    );
    // On phones the tower sits lower, clear of the navigation.
    this.camera.lookAt(0, this.wide ? 3.15 : 3.75, 0);
  }

  tick(dt) {
    let moved = false;

    const timers = this.timers;
    if (timers.length) {
      moved = true;
      for (const timer of [...timers]) {
        // A callback may have cleared the run; skip what is gone.
        if (!this.timers.includes(timer)) continue;
        timer.left -= dt;
        timer.update?.(clamp(1 - timer.left / timer.duration, 0, 1));
        if (timer.left <= 0) {
          this.timers = this.timers.filter((t) => t !== timer);
          timer.run();
        }
      }
    }

    this.accumulator = Math.min(this.accumulator + dt, STEP * 4);
    while (this.accumulator >= STEP) {
      this.accumulator -= STEP;
      this.steerKinematics();
      this.world.step(STEP);
    }

    for (const { block, body } of [...this.items, ...this.extras]) {
      if (body.sleepState !== SLEEPING && this.ready) {
        block.position.copy(body.position);
        block.quaternion.copy(body.quaternion);
        moved = true;
      }
      if (block.tickColor(dt)) moved = true;
    }

    const dx = this.lookTarget.x - this.look.x;
    const dy = this.lookTarget.y - this.look.y;
    if (Math.abs(dx) + Math.abs(dy) > 0.001) {
      const k = 1 - Math.exp(-4 * dt);
      this.look.x += dx * k;
      this.look.y += dy * k;
      this.placeCamera();
      moved = true;
    }
    return moved;
  }

  /** Move scripted bodies by velocity, so what they touch gets pushed. */
  steerKinematics() {
    const scripted = [this.ballBody, ...this.items.map((i) => i.body)];
    for (const body of scripted) {
      if (!body.target) continue;
      body.velocity.set(
        (body.target.x - body.position.x) / STEP,
        (body.target.y - body.position.y) / STEP,
        (body.target.z - body.position.z) / STEP
      );
    }
  }
}
