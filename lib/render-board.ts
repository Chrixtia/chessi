import {
  AmbientLight,
  BufferAttribute,
  CanvasTexture,
  DirectionalLight,
  Mesh,
  MeshLambertMaterial,
  OrthographicCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { boards, pieceSets, type SetName } from "./shop";

// The three board meshes share a nine-unit footprint. Project the Blender
// texture onto the top, keeping the bevels and the legs in the geometry.
export async function mountBoard(
  canvas: HTMLCanvasElement,
  name: SetName,
  preview: boolean,
  signal: AbortSignal,
) {
  const path = "/sets/" + pieceSets[name].dir;
  const image = new Image();
  image.src = path + ".webp";
  const [response] = await Promise.all([
    fetch(path + ".glb", { signal }),
    image.decode(),
  ]);
  if (!response.ok) throw new Error("Board model unavailable");
  const model = await new GLTFLoader().parseAsync(
    await response.arrayBuffer(),
    "",
  );
  if (signal.aborted) return;
  const board = model.scene.children[0] as Mesh;
  const geometry = board.geometry;
  const pos = geometry.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = 0.5 + pos.getX(i) / 9;
    uv[i * 2 + 1] = 0.5 - pos.getZ(i) / 9;
  }
  geometry.setAttribute("uv", new BufferAttribute(uv, 2));

  const surface = document.createElement("canvas");
  surface.width = surface.height = image.naturalWidth;
  const paint = surface.getContext("2d")!;
  paint.drawImage(image, 0, 0);
  if (preview) {
    // During play the free palette is applied in CSS to both render paths.
    const colors = boards[pieceSets[name].color];
    const unit = surface.width / 9;
    paint.globalCompositeOperation = "multiply";
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        paint.fillStyle = (row + col) % 2 ? colors.dark : colors.light;
        paint.fillRect((col + 0.5) * unit, (row + 0.5) * unit, unit, unit);
      }
    }
  }
  const texture = new CanvasTexture(surface);
  texture.colorSpace = SRGBColorSpace;
  const material = new MeshLambertMaterial({ map: texture });
  if (!Array.isArray(board.material)) board.material.dispose();
  board.material = material;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  const size = preview ? 768 : image.naturalWidth;
  renderer.setSize(size, size, false);
  const scene = new Scene();
  const light = new DirectionalLight(0xffffff, 2.2);
  light.position.set(-3, 9, 4);
  scene.add(board, light, new AmbientLight(0xffffff, 1.22));
  const edge = preview ? 6.55 : 4.5;
  const camera = new OrthographicCamera(-edge, edge, edge, -edge, 0.1, 50);
  camera.up.set(0, 0, -1);
  camera.position.set(0, 15, preview ? 17 : 0);
  camera.lookAt(0, 0, 0);

  function draw(degrees: number) {
    board.rotation.y = (degrees * Math.PI) / 180;
    renderer.render(scene, camera);
  }
  signal.addEventListener(
    "abort",
    () => {
      geometry.dispose();
      material.dispose();
      texture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
    { once: true },
  );
  draw(preview ? 24 : 0);
  return draw;
}
