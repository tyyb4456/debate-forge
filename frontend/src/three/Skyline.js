// Profile scene: every finished debate as a tower. Height is its average
// argument strength, drawn with a near-flat lens so heights stay comparable.
import * as THREE from 'three';
import { Block, PAINT, Stage, loadLabelFont } from './stage';

const UNIT = 0.42; // world height per score point
const GAP = 1.5;

export default class Skyline extends Stage {
  static async create(container, props) {
    await loadLabelFont();
    const skyline = new Skyline(container, props);
    await skyline.start();
    return skyline;
  }

  constructor(container, props) {
    super(container, { fov: 12 });
    this.props = props;
    this.row = new THREE.Group();
    this.scene.add(this.row);
    this.towers = props.debates.map((d, i) => {
      const h = Math.max(d.strength * UNIT, 0.5);
      const block = new Block({
        size: [1.2, h, 1.2],
        color: d.strength < 5 ? PAINT.brick : PAINT.butter,
        label: d.strength.toFixed(1),
        labelSize: Math.min(0.55, 0.46 / h),
      });
      block.position.set((i - (props.debates.length - 1) / 2) * GAP, h / 2, 0);
      this.row.add(block);
      return { block, h, left: this.reduced ? 0 : 0.6, delay: i * 0.05 };
    });
    // Hidden until its turn to rise, so nothing floats before the animation.
    if (!this.reduced) this.towers.forEach(({ block }) => (block.visible = false));
    this.active = -1;
    this.bindPointer();
  }

  update(props) {
    this.props = props;
    this.highlight(props.active);
  }

  highlight(index) {
    if (index === this.active) return;
    this.active = index;
    this.towers.forEach(({ block }, i) =>
      block.paint(i === index ? PAINT.chalk : null)
    );
  }

  bindPointer() {
    const indexAt = (e) => {
      const hit = this.pick(e, this.row);
      return this.towers.findIndex((t) => t.block === hit?.block);
    };
    this.on('pointermove', (e) => {
      const i = indexAt(e);
      this.renderer.domElement.style.cursor = i >= 0 ? 'pointer' : '';
      if (i !== this.active) this.props.onHover?.(i);
    });
    this.on('pointerleave', () => this.props.onHover?.(-1));
    this.on('click', (e) => {
      const i = indexAt(e);
      if (i >= 0) this.props.onOpen?.(i);
    });
  }

  frame(w, h) {
    // Fit the full row and a ten-point tower, whichever is tighter.
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const width = this.towers.length * GAP + 2.4;
    const distance = Math.max(width / (2 * tan * (w / h)), 5.1 / (2 * tan));
    this.camera.position.set(-distance * 0.2, 2 + distance * 0.19, distance * 0.96);
    this.camera.lookAt(0, 1.75, 0);
    const reach = Math.max(11, width * 0.65);
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach });
    this.sun.shadow.camera.updateProjectionMatrix();
  }

  tick(dt) {
    let moved = false;
    for (const t of this.towers) {
      if (t.left > 0) {
        moved = true;
        if (t.delay > 0) {
          t.delay -= dt;
        } else {
          t.block.visible = true;
          t.left = Math.max(0, t.left - dt);
          const s = 1 - Math.pow(t.left / 0.6, 3);
          t.block.scale.y = Math.max(s, 0.001);
          t.block.position.y = (t.h * t.block.scale.y) / 2;
        }
      }
      if (t.block.tickColor(dt)) moved = true;
    }
    return moved;
  }
}
