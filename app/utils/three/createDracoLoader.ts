import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { publicPath } from '~/utils/publicPath'

/**
 * Shared DRACOLoader — Sketchfab GLBs carry KHR_draco_mesh_compression, which
 * GLTFLoader refuses to parse without a decoder instance. The WASM decoder is
 * served locally from /draco/ (copied from three's own libs), so no CDN
 * request is involved. One instance is reused across all loads and remounts.
 */
let dracoLoader: DRACOLoader | null = null

export function getDracoLoader(): DRACOLoader {
  if (!dracoLoader) {
    dracoLoader = new DRACOLoader()
    dracoLoader.setDecoderPath(publicPath('/draco/'))
  }
  return dracoLoader
}
