export interface Vector3Config {
  x: number
  y: number
  z: number
}

export interface FogConfig {
  enabled: boolean
  color: number
  near: number
  far: number
}

export interface SceneConfig {
  backgroundColor: number
  fog: FogConfig
}

export type ToneMappingName = 'NoToneMapping' | 'LinearToneMapping' | 'ReinhardToneMapping' | 'CineonToneMapping' | 'ACESFilmicToneMapping' | 'AgXToneMapping' | 'NeutralToneMapping'

export type ShadowMapName = 'BasicShadowMap' | 'PCFShadowMap' | 'PCFSoftShadowMap' | 'VSMShadowMap'

export interface CameraConfig {
  fov: number
  near: number
  far: number
}

export interface RendererConfig {
  antialias: boolean
  alpha: boolean
  maxPixelRatio: number
  shadowsEnabled: boolean
  shadowMapType: ShadowMapName
  toneMapping: ToneMappingName
  toneMappingExposure: number
}

export interface AmbientLightConfig {
  color: number
  intensity: number
}

export interface DirectionalLightConfig {
  color: number
  intensity: number
  position: Vector3Config
  target: Vector3Config
  castShadow: boolean
  shadow: ShadowFrustumConfig
}

export interface ShadowFrustumConfig {
  mapSize: number
  left: number
  right: number
  top: number
  bottom: number
  near: number
  far: number
  bias: number
  normalBias: number
}

export interface HemisphereLightConfig {
  skyColor: number
  groundColor: number
  intensity: number
}
export interface LightingConfig {
  ambient: AmbientLightConfig
}

export interface FlashlightShadowConfig {
  mapSize: number
  bias: number
  normalBias: number
  near: number
  far: number
}

export interface FlashlightLensConfig {
  color: number
  emissiveIntensity: number
}

export interface FlashlightBrightnessConfig {
  start: number
  min: number
  max: number
  step: number
}

export interface FlashlightConfig {
  color: number
  intensity: number
  distance: number
  angleDeg: number
  penumbra: number
  decay: number
  lens: FlashlightLensConfig
  brightness: FlashlightBrightnessConfig
  transition: { speed: number }
  castShadow: boolean
  startsOn: boolean
  targetDistance: number
  handOffset: Vector3Config
  shadow: FlashlightShadowConfig
}

export interface BloomConfig {
  strength: number
  radius: number
  threshold: number
}

export interface PostProcessingConfig {
  enabled: boolean
  bloom: BloomConfig
}

export interface BobbingConfig {
  frequency: number
  verticalAmplitude: number
  horizontalAmplitude: number
}

export interface TouchConfig {
  /** Radians of look rotation per pixel of touch drag. */
  lookSensitivity: number
  /** Joystick magnitude (0..1) below which the stick reads as centered. */
  deadzone: number
  /**
   * Render pixel-ratio cap on touch devices. Phone panels run at DPR 2–3:
   * rendering at the desktop 1x cap upscales a CSS-sized framebuffer and
   * everything (labels, paper text) turns to mush. 2x is the quality/
   * performance balance (full 3x fill-rate on a bloom chain is wasteful).
   */
  maxPixelRatio: number
}

export interface PlayerConfig {
  eyeHeight: number
  walkSpeed: number
  /** Full sprint speed in m/s while Shift is held. */
  sprintSpeed: number
  acceleration: number
  lookSensitivity: number
  pitchLimitDeg: number
  playerRadius: number
  interactKey: string
  bobbing: BobbingConfig
  /** Extra vertical FOV (degrees) while sprinting — speed sensation. */
  sprintFovKick: number
  /** Bobbing cadence multiplier at full sprint. */
  sprintCadenceFactor: number
  /** Bobbing amplitude multiplier at full sprint. */
  sprintAmplitudeBoost: number
  /** Touch-controls tuning (virtual joystick + drag-to-look). */
  touch: TouchConfig
}

export interface RoomConfig {
  width: number
  depth: number
  height: number
  wallThickness: number
  floorColor: number
  wallColor: number
  ceilingColor: number
}

export interface DeskConfig {
  width: number
  depth: number
  height: number
  topThickness: number
  legSize: number
  position: { x: number; z: number }
  woodColor: number
}

export interface InspectionLightConfig {
  color: number
  intensity: number
  distance: number
  decay: number
  offset: Vector3Config
}

export interface PaperConfig {
  width: number
  depth: number
  position: { x: number; y: number; z: number }
  rotationDeg: number
  interactionRange: number
  aimToleranceDeg: number
  readingPose: { position: Vector3Config; tiltDegZ: number }
  inspectionLight: InspectionLightConfig
}

export interface SpawnConfig {
  position: { x: number; z: number }
  yawDeg: number
  pitchDeg: number
}

export interface NeonConfig {
  position: Vector3Config
  color: number
  glowColor: number
  offColor: number
  glowLight: {
    intensity: number
    distance: number
  }
}

export interface StageEnvironmentConfig {
  room: RoomConfig
  desk: DeskConfig
  paper: PaperConfig
  spawn: SpawnConfig
  neon: NeonConfig
  neon2: NeonConfig
}
