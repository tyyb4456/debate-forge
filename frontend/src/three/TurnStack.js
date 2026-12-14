// Debate scene: one block per turn. Width is the turn's real argument score,
// and a weak turn sits off-centre so the stack visibly leans on it.
import * as THREE from 'three';
import { Block, PAINT, SUN, Stage, clamp, easeOut, loadLabelFont } from './stage';

const HEIGHT = 0.82;
const PLINTH = 0.4;

const widthFor = (score) => (score == null ? 2.4 : 1.5 + (score / 10) * 2.9);
const colorFor = (score) =>
  score == null ? PAINT.chalk : score < 5 ? PAINT.brick : PAINT.butter;
const offsetFor = (score, i) =>
  score == null ? 0 : (i % 2 ? -1 : 1) * Math.max(0, 7 - score) * 0.11;

export default class TurnStack extends Stage {
  static async create(container, props) {
    await loadLabelFont();
    const stack = new TurnStack(container, props);
    await stack.start();
    return stack;
  }

  constructor(container, props) {
    super(container, { fov: 24 });
    this.props = props;
    this.pile = new THREE.Group();
    this.pile.rotation.y = 0.42;
    this.spin = 0.42;
    this.scene.add(this.pile);

    const plinth = new Block({
      size: [4.8, PLINTH, 2.4],
      color: PAINT.chalk,
      label: '',
    });
    plinth.body.userData.block = null;
    plinth.position.y = PLINTH / 2;
    this.pile.add(plinth);

    this.turns = [];
    this.focusY = 1.6;
    this.time = 0;

    this.waiting = new Block({ size: [2.8, HEIGHT, 1.6], color: PAINT.chalk, label: '' });
    this.waiting.body.userData.block = null;
    this.waiting.visible = false;
    this.pile.add(this.waiting);

    this.bindPointer();
    this.update(props);
  }

  update(props) {
    this.props = props;
    const { scores, pending } = props;
    // A different debate: start the stack over.
    if (scores.length < this.turns.length) {
      this.turns.forEach((t) => this.removeTurn(t));
      this.turns = [];
    }
    // The block that was hovering while the panel worked is the one that lands.
    const hovering = this.waiting.visible ? this.waiting.position.y : null;
    const loadingHistory = scores.length - this.turns.length > 1;
    scores.forEach((score, i) => {
      const existing = this.turns[i];
      if (existing?.score === score) return;
      if (existing) this.removeTurn(existing);
      const block = new Block({
        size: [widthFor(score), HEIGHT, 1.6],
        color: colorFor(score),
        label: score == null ? `Turn ${i + 1}` : score.toFixed(1),
        labelSize: score == null ? 0.46 : 0.66,
      });
      const y = PLINTH + HEIGHT / 2 + i * HEIGHT;
      block.position.set(offsetFor(score, i), y, 0);
      block.rotation.y = (((i * 37) % 11) - 5) * 0.011;
      this.pile.add(block);
      const turn = { block, score, y, left: 0 };
      if (!this.reduced) {
        turn.drop = hovering === null ? 6 : Math.max(hovering - y, 0.3);
        turn.left = turn.duration = hovering === null ? 0.5 : 0.36;
        turn.delay = loadingHistory ? i * 0.06 : 0;
        block.position.y = y + turn.drop;
      }
      this.turns[i] = turn;
    });
    this.waiting.visible = Boolean(pending);
    this.dirty = true;
  }

  removeTurn({ block }) {
    this.pile.remove(block);
    Stage.release(block);
  }

  bindPointer() {
    const el = this.renderer.domElement;
    let drag = null;
    el.style.cursor = 'grab';
    this.on('pointerdown', (e) => {
      drag = { x: e.clientX, spin: this.spin, moved: false };
      el.setPointerCapture(e.pointerId);
    });
    this.on('pointermove', (e) => {
      if (!drag) {
        el.style.cursor = this.pick(e, this.pile) ? 'pointer' : 'grab';
        return;
      }
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 4) drag.moved = true;
      if (drag.moved) {
        el.style.cursor = 'grabbing';
        this.spin = drag.spin + dx * 0.008;
      }
    });
    this.on('pointerup', (e) => {
      const wasDrag = drag?.moved;
      drag = null;
      el.style.cursor = 'grab';
      if (wasDrag) return;
      const hit = this.pick(e, this.pile);
      const index = this.turns.findIndex((t) => t.block === hit?.block);
      if (index >= 0) this.props.onSelect?.(index);
    });
    this.on('pointercancel', () => {
      drag = null;
    });
  }

  get top() {
    return PLINTH + this.turns.length * HEIGHT;
  }

  frame() {
    this.placeCamera();
  }

  placeCamera() {
    const distance = clamp(14.2 / Math.min(this.camera.aspect, 1), 14, 23);
    this.camera.position.set(0, this.focusY + 2.6, distance);
    this.camera.lookAt(0, this.focusY, 0);
    this.sun.position.copy(SUN);
    this.sun.position.y += this.focusY;
    this.sun.target.position.set(0, this.focusY, 0);
  }

  tick(dt) {
    let moved = false;
    this.time += dt;

    for (const turn of this.turns) {
      if (turn.left <= 0) continue;
      moved = true;
      if (turn.delay > 0) {
        turn.delay -= dt;
        continue;
      }
      turn.left = Math.max(0, turn.left - dt);
      const t = 1 - turn.left / turn.duration;
      // Fall, touch down at 75%, then a small squash that settles.
      const fall = Math.min(t / 0.75, 1);
      const squash = t > 0.75 ? Math.sin(((t - 0.75) / 0.25) * Math.PI) * 0.07 : 0;
      // Scaling works from the centre, so sink by half to stay on the stack.
      turn.block.position.y =
        turn.y + turn.drop * (1 - fall * fall) - (HEIGHT * squash) / 2;
      turn.block.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    }

    if (this.waiting.visible) {
      const bob = this.reduced ? 0 : Math.sin(this.time * 2.4) * 0.13;
      this.waiting.position.y = this.top + HEIGHT * 1.25 + bob;
      moved = !this.reduced || moved;
    }

    const gap = this.spin - this.pile.rotation.y;
    if (Math.abs(gap) > 0.001) {
      this.pile.rotation.y += gap * (1 - Math.exp(-16 * dt));
      moved = true;
    }

    // Keep the newest turns in view as the stack outgrows the frame.
    const tallest = this.top + (this.waiting.visible ? 1.2 : 0);
    const wanted = Math.max(1.7, tallest - 1.9);
    const rise = wanted - this.focusY;
    if (Math.abs(rise) > 0.002) {
      this.focusY = this.reduced
        ? wanted
        : this.focusY + rise * easeOut(clamp(dt * 1.6, 0, 1));
      this.placeCamera();
      moved = true;
    }
    return moved;
  }
}
