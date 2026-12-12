import { useEffect, useRef } from 'react';

/**
 * Mounts a three.js scene. `load` is a dynamic import, so pages paint their
 * text before any 3D code arrives. Without WebGL the space simply stays empty:
 * everything a scene shows is also on the page as text.
 */
export default function SceneCanvas({ load, sceneProps, className = '' }) {
  const containerRef = useRef(null);
  const sceneRef = useRef(null);
  const propsRef = useRef(sceneProps);

  useEffect(() => {
    propsRef.current = sceneProps;
    sceneRef.current?.update(sceneProps);
  }, [sceneProps]);

  useEffect(() => {
    let cancelled = false;
    load()
      .then((module) =>
        cancelled ? null : module.default.create(containerRef.current, propsRef.current)
      )
      .then((scene) => {
        if (!scene) return;
        if (cancelled) {
          scene.dispose();
          return;
        }
        sceneRef.current = scene;
        scene.update(propsRef.current);
      })
      .catch((error) => console.warn('3D scene unavailable:', error));

    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [load]);

  return <div ref={containerRef} className={className} aria-hidden="true" />;
}
