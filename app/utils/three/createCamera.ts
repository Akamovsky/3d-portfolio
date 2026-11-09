import * as THREE from 'three'
import { cameraConfig } from '~/config/three/camera.config'
import { computeAspect } from './math'

export function createPerspectiveCamera(width: number, height: number): THREE.PerspectiveCamera {
  return new THREE.PerspectiveCamera(
    cameraConfig.fov,
    computeAspect(width, height),
    cameraConfig.near,
    cameraConfig.far
  )
}

export function updateCameraAspect(camera: THREE.PerspectiveCamera, width: number, height: number): void {
  camera.aspect = computeAspect(width, height)
  camera.updateProjectionMatrix()
}
