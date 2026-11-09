import * as THREE from 'three'

export function createFloorTexture(): THREE.CanvasTexture | null {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.fillStyle = '#2e2b27'
  ctx.fillRect(0, 0, size, size)

  for (let i = 0; i < 4000; i++) {
    const v = Math.random()
    ctx.fillStyle =
      v > 0.5
        ? `rgba(255, 255, 255, ${0.008 + Math.random() * 0.014})`
        : `rgba(0, 0, 0, ${0.01 + Math.random() * 0.02})`
    ctx.fillRect(Math.random() * size, Math.random() * size, 1, 1)
  }

  for (let i = 0; i < 8; i++) {
    ctx.strokeStyle = `rgba(0, 0, 0, ${0.04 + Math.random() * 0.05})`
    ctx.lineWidth = 1
    const y = Math.random() * size
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(size, y + (Math.random() - 0.5) * 12)
    ctx.stroke()
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}
