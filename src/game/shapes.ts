import * as THREE from 'three';

export function clay(color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0 });
}

export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function ball(radius: number, material: THREE.Material): THREE.Mesh {
  return mesh(new THREE.SphereGeometry(radius, 20, 14), material);
}

export function limb(radius: number, length: number, material: THREE.Material): THREE.Mesh {
  return mesh(new THREE.CapsuleGeometry(radius, length, 6, 16), material);
}

export function box(x: number, y: number, z: number, material: THREE.Material): THREE.Mesh {
  return mesh(new THREE.BoxGeometry(x, y, z), material);
}

export function canvasTexture(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Canvas 2D no disponible');
  draw(c);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
