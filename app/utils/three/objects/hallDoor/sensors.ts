import * as THREE from 'three'
import type { DoorKit } from './doorKit'

/**
 * Ceiling sensor pods on BOTH faces: a machined mount plate with two tiny
 * screws, a low-profile rounded housing, a glossy smoked detector window and
 * one tiny red LED recessed in its socket under the front lip.
 */
export function createDoorSensors(
  kit: DoorKit,
  frame: THREE.Group,
  bandCenterX: number,
  doorCenterZ: number,
  doorHeight: number
): void {
  const { addMesh, rbox, mats, geometries } = kit
  const sensorY = doorHeight + 0.15
  const sensorPlateGeo = rbox(0.016, 0.15, 0.4)
  const sensorBodyGeo = rbox(0.05, 0.07, 0.34)
  const sensorWindowGeo = rbox(0.006, 0.028, 0.24)
  const screwGeo = new THREE.CylinderGeometry(0.0075, 0.0075, 0.006, 12)
  screwGeo.rotateZ(Math.PI / 2)
  geometries.push(screwGeo)
  const ledSocketGeo = new THREE.CylinderGeometry(0.01, 0.012, 0.012, 12)
  geometries.push(ledSocketGeo)
  const ledGeo = new THREE.SphereGeometry(0.008, 12, 10)
  geometries.push(ledGeo)

  for (const face of [1, -1]) {
    const sensor = new THREE.Group()
    sensor.name = 'door-sensor'
    sensor.position.set(bandCenterX, sensorY, doorCenterZ)
    frame.add(sensor)
    // Mount plate + two tiny screws at its ends.
    addMesh(sensorPlateGeo, mats.trackMat, sensor, face * 0.068, 0, 0, false)
    for (const screwZ of [-0.165, 0.165]) {
      addMesh(screwGeo, mats.frameMat, sensor, face * 0.078, 0, screwZ, false)
    }
    // Low-profile housing and its glossy smoked detector window.
    addMesh(sensorBodyGeo, mats.sensorBodyMat, sensor, face * 0.095, 0, 0, false)
    addMesh(sensorWindowGeo, mats.backingMat, sensor, face * 0.119, 0.004, 0, false)
    // LED socket + tiny red LED tucked under the front lip.
    addMesh(ledSocketGeo, mats.trackMat, sensor, face * 0.112, -0.041, 0.105, false)
    const led = new THREE.Mesh(ledGeo, mats.ledMat)
    led.name = 'door-sensor-led'
    led.position.set(face * 0.112, -0.05, 0.105)
    sensor.add(led)
  }
}
