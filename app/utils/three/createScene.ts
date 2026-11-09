import * as THREE from 'three'
import { sceneConfig } from '~/config/three/scene.config'

export function createScene(): THREE.Scene {
  const scene = new THREE.Scene()

  scene.background = new THREE.Color(sceneConfig.backgroundColor)

  if (sceneConfig.fog.enabled) {
    scene.fog = new THREE.Fog(sceneConfig.fog.color, sceneConfig.fog.near, sceneConfig.fog.far)
  }

  return scene
}
