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
const BALL_MASS = 45; // a little more than the whole tower
const BALL_START = -0.95;
const PIVOT = new THREE.Vector3(0, 13.2, 0);
// The ball comes from the viewer's side, so the wreckage lands in view.
const SWING = new THREE.Vector3(0.42, 0, -0.907);
const UP = new THREE.Vector3(0, 1, 0);
const LEVEL = new THREE.Quaternion();
const spin = new THREE.Quaternion();
const reach = new THREE.Vector3();

// Every body is one of these. A block being driven out turns slick, so it
// slides from under its load instead of dragging or launching it.
const WOOD = new CANNON.Material('wood');
const SLICK = new CANNON.Material('slick');
const FLOOR = new CANNON.Material('floor');
const CONTACTS = [
  [WOOD, WOOD, 0.4],
  [WOOD, FLOOR, 1],
  [SLICK, WOOD, 0.04],
];

const { DYNAMIC, KINEMATIC, SLEEPING } = CANNON.Body;

function setType(body, type) {
  body.type = type;
  body.mass = type === DYNAMIC ? body.restMass : 0;
  body.updateMassProperties();
  body.velocity.setZero();
  body.angularVelocity.setZero();
  body.target = null;
}

/** Forget where a body came from, so interpolation starts from where it is. */
function resetHistory(body) {
  body.previousPosition.copy(body.position);
  body.previousQuaternion.copy(body.quaternion);
}

export default class TowerScene extends Stage {
  static async create(container, props) {
    await loadLabelFont();
    const tower = new TowerScene(container, props);
    await tower.start();
    return tower;
  }

  constructor(container, props) {
    super(container, { fov: 26 });
    this.props = props;
    this.stageId = props.stage;
    this.accumulator = 0;
    this.timers = [];
    this.extras = [];
    this.leaving = [];
    this.look = { x: 0, y: 0 };
    this.lookTarget = { x: 0, y: 0 };

    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -14, 0) });
    world.allowSleep = true;
    world.broadphase = new CANNON.SAPBroadphase(world);
    world.solver.iterations = 25;
    world.defaultContactMaterial.friction = 0.3;
    world.defaultContactMaterial.restitution = 0.02;
    for (const [a, b, friction] of CONTACTS) {
      world.addContactMaterial(new CANNON.ContactMaterial(a, b, { friction, restitution: 0.02 }));
    }
    const ground = new CANNON.Body({
      type: CANNON.Body.STATIC,
      shape: new CANNON.Plane(),
      material: FLOOR,
    });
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
  }

  addItem(block, home, id) {
    const [w, h, d] = block.size;
    const body = new CANNON.Body({
      type: KINEMATIC,
      shape: new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)),
      position: new CANNON.Vec3(home.x, home.y, home.z),
      material: WOOD,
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
    this.parkBall();
    for (const prop of [this.scanner, this.rig]) {
      if (prop.visible) this.hoist(prop, () => (prop.visible = false));
    }
    for (const { block, body } of this.extras) {
      this.world.removeBody(body);
      this.hoist(block, () => {
        this.scene.remove(block);
        Stage.release(block);
      });
    }
    this.extras = [];
    for (const { id, block, body } of this.items) {
      body.material = WOOD;
      block.paint(null);
      if (id === 'reason-a') block.setLabel('Reason');
    }
    this.dirty = true;
  }

  /** What came in from above goes back up, rather than blinking out. */
  hoist(object, done) {
    if (this.leaving.some((l) => l.object === object)) return;
    if (this.reduced) done();
    else this.leaving.push({ object, speed: 0, done });
  }

  /** Bring a prop back on stage, even if it is still on its way out. */
  summon(object) {
    this.leaving = this.leaving.filter((l) => l.object !== object);
    object.visible = true;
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
      resetHistory(body);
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
      ({ block, home }) =>
        block.position.distanceTo(home) > 0.06 || block.quaternion.angleTo(LEVEL) > 0.04
    );
    if (!moved) {
      this.settle();
      then();
      return;
    }
    this.ready = false;
    const from = this.items.map(({ block, body }) => {
      setType(body, KINEMATIC);
      return { p: block.position.clone(), q: block.quaternion.clone() };
    });
    const place = (t) => {
      this.items.forEach(({ block, body, home }, i) => {
        block.position.lerpVectors(from[i].p, home, t);
        // Arc forward, so blocks pass in front of each other on the way back.
        block.position.z += Math.sin(Math.PI * t) * (0.5 + i * 0.12);
        block.quaternion.slerpQuaternions(from[i].q, LEVEL, t);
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
    const top = 10; // above the frame
    // Rest on the joint under the weak block, clear of its lettering.
    const weakY = this.byId['reason-a'].home.y - this.byId['reason-a'].block.size[1] / 2 - 0.1;
    this.summon(scanner);
    scanner.position.y = top;
    this.tween(1.8, (t) => {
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
          labelSize: 0.34,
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
    const out = new THREE.Vector3(-0.9, 0, 2.6);
    this.drive(body, block.position.clone(), out, 0.85, () => this.markDisturbed());
  }

  /** Slide a block along `by`, whatever rests on it, then let it fall. */
  drive(body, from, by, seconds, done = () => {}) {
    setType(body, KINEMATIC);
    body.material = SLICK;
    this.wakeAll();
    this.tween(seconds, (t) => {
      body.target = from.clone().addScaledVector(by, t * t * (3 - 2 * t));
      // A hair of clearance. A scripted body cannot be pushed back, so one
      // that presses down on its support would tip the whole tower.
      body.target.y += 0.04 * Math.min(t * 6, 1);
    }, () => {
      setType(body, DYNAMIC);
      body.material = WOOD;
      body.wakeUp();
      done();
    });
  }

  // Devil's Advocate: the strongest opposing case, as a wrecking ball.
  testImpact() {
    this.summon(this.rig);
    const held = PIVOT.clone().addScaledVector(SWING, Math.sin(BALL_START) * CABLE);
    held.y -= Math.cos(BALL_START) * CABLE;
    this.hangBall(held);
    this.tween(0.7, (t) => {
      this.rig.position.y = 11 * (1 - easeOut(t));
    }, () => this.after(0.15, () => {
      const { ballBody } = this;
      ballBody.position.copy(held);
      resetHistory(ballBody);
      setType(ballBody, DYNAMIC);
      ballBody.linearDamping = 0.01;
      this.swinging = true;
      this.struck = false;
      this.wakeAll();
    }));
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
    this.ballBody = new CANNON.Body({
      type: KINEMATIC,
      shape: new CANNON.Sphere(1.05),
      fixedRotation: true,
    });
    this.ballBody.restMass = BALL_MASS;
    this.ballBody.allowSleep = false;
    this.ballBody.addEventListener('collide', () => {
      if (this.struck) return;
      this.struck = true;
      // Spent after the hit: the swing dies down instead of going on for ever.
      this.ballBody.linearDamping = 0.5;
      this.after(0.6, () => this.markDisturbed());
    });
    this.world.addBody(this.ballBody);
    this.parkBall();
  }

  parkBall() {
    this.swinging = false;
    setType(this.ballBody, KINEMATIC);
    this.ballBody.position.set(0, 60, 0);
    resetHistory(this.ballBody);
  }

  /** Draw the ball at `p`, with the cable running from the pivot to it. */
  hangBall(p) {
    this.ball.position.copy(p);
    this.cable.position.lerpVectors(PIVOT, p, 0.5);
    this.cable.quaternion.setFromUnitVectors(UP, reach.subVectors(PIVOT, p).normalize());
  }

  /** Keep the ball at the end of its cable: gravity and the hit do the rest. */
  holdCable() {
    const { position, velocity } = this.ballBody;
    reach.copy(position).sub(PIVOT).normalize();
    const along = reach.dot(velocity);
    velocity.set(
      velocity.x - reach.x * along,
      velocity.y - reach.y * along,
      velocity.z - reach.z * along
    );
    position.copy(reach.multiplyScalar(CABLE).add(PIVOT));
    if (this.struck && position.y < PIVOT.y - CABLE + 0.002 && velocity.length() < 0.05) {
      this.swinging = false;
      setType(this.ballBody, KINEMATIC);
    }
  }

  wakeAll() {
    [...this.items, ...this.extras].forEach(({ body }) => body.wakeUp());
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
    const push = this.raycaster.ray.direction.clone().setY(0).setLength(2.7);
    this.drive(body, new THREE.Vector3().copy(body.position), push, 0.38);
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
    this.view = this.wantedView();
    this.placeCamera();
  }

  get yaw() {
    return this.wide ? -0.36 : -0.3;
  }

  /** Where to look from: square on to the tower, or fitted to the rubble. */
  wantedView() {
    // On phones the tower sits lower, clear of the navigation.
    if (!this.disturbed || !this.ready)
      return { x: 0, z: 0, focus: this.wide ? 3.15 : 3.75, rise: this.wide ? 3.45 : 2.25, distance: this.distance };

    // Measure the rubble across and along the line of sight.
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const spots = [...this.items, ...this.extras].map(({ block }) => {
      const { x, z } = block.position;
      return {
        across: x * cos - z * sin,
        along: x * sin + z * cos,
        radius: Math.hypot(...block.size) * 0.48,
      };
    });
    const middle = (key) => {
      const low = Math.min(...spots.map((s) => s[key] - s.radius));
      const high = Math.max(...spots.map((s) => s[key] + s.radius));
      return (low + high) / 2;
    };
    const across = middle('across');
    const along = middle('along');
    // The copy takes the left of a wide screen, so only part of it is free.
    const half =
      Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) *
      this.camera.aspect *
      (this.wide ? 0.54 : 0.92);
    const needed = spots.map(
      (s) => (Math.abs(s.across - across) + s.radius) / half + (s.along - along)
    );
    const distance = clamp(Math.max(...needed), this.distance * 1.05, this.distance * 1.7);
    return {
      x: across * cos + along * sin,
      z: along * cos - across * sin,
      // Phones keep the bottom of the frame clear for the restack button.
      focus: this.wide ? 1.2 : 0.1,
      rise: distance * 0.3,
      distance,
    };
  }

  /** Drift towards the wanted view. Returns true while still moving. */
  followView(dt) {
    const wanted = this.wantedView();
    const k = this.reduced ? 1 : 1 - Math.exp(-3.2 * dt);
    let gap = 0;
    for (const key in wanted) {
      gap += Math.abs(wanted[key] - this.view[key]);
      this.view[key] += (wanted[key] - this.view[key]) * k;
    }
    return gap > 0.004;
  }

  placeCamera() {
    const yaw = this.yaw + this.look.x * 0.09;
    const { x, z, focus, rise, distance } = this.view;
    this.camera.position.set(
      x + Math.sin(yaw) * distance,
      focus + rise - this.look.y * 0.7,
      z + Math.cos(yaw) * distance
    );
    this.camera.lookAt(x, focus, z);
  }

  tick(dt) {
    let moved = this.timers.length > 0;

    // Choreography and physics advance together in small slices. In one big
    // slice, a slow frame would teleport the ball and launch the blocks.
    for (let rest = dt; rest > 1e-6; rest -= STEP) {
      const slice = Math.min(rest, STEP);
      this.runTimers(slice);
      this.accumulator += slice;
      if (this.accumulator >= STEP) {
        this.accumulator -= STEP;
        this.steerKinematics();
        this.world.step(STEP);
        if (this.swinging) this.holdCable();
      }
    }

    // Draw between the last two physics steps. Screens rarely refresh in time
    // with them, and snapping to the latest one shows up as judder.
    const blend = this.accumulator / STEP;
    for (const { block, body } of [...this.items, ...this.extras]) {
      if (body.sleepState !== SLEEPING && this.ready) {
        block.position.lerpVectors(body.previousPosition, body.position, blend);
        block.quaternion.copy(body.previousQuaternion).slerp(spin.copy(body.quaternion), blend);
        moved = true;
      }
      if (block.tickColor(dt)) moved = true;
    }
    if (this.swinging) {
      const { previousPosition, position } = this.ballBody;
      this.hangBall(new THREE.Vector3().lerpVectors(previousPosition, position, blend));
      moved = true;
    }

    for (const prop of [...this.leaving]) {
      prop.speed += 55 * dt;
      prop.object.position.y += prop.speed * dt;
      moved = true;
      if (prop.object.position.y > 14) {
        this.leaving = this.leaving.filter((l) => l !== prop);
        prop.done();
      }
    }

    let panned = this.followView(dt);
    const dx = this.lookTarget.x - this.look.x;
    const dy = this.lookTarget.y - this.look.y;
    if (Math.abs(dx) + Math.abs(dy) > 0.001) {
      const k = 1 - Math.exp(-4 * dt);
      this.look.x += dx * k;
      this.look.y += dy * k;
      panned = true;
    }
    if (panned) this.placeCamera();
    return moved || (panned && 'camera');
  }

  runTimers(dt) {
    for (const timer of [...this.timers]) {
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

  /** Move scripted bodies by velocity, so what they touch gets pushed. */
  steerKinematics() {
    for (const { body } of [...this.items, ...this.extras]) {
      if (!body.target) continue;
      body.velocity.set(
        (body.target.x - body.position.x) / STEP,
        (body.target.y - body.position.y) / STEP,
        (body.target.z - body.position.z) / STEP
      );
    }
  }
}
