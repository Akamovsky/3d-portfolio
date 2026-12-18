/** Shared glow/string-light constants for the gallery windows. */

// Dim string lighting inside each window opening (recessed behind the glass):
// a thin dark wire hugging the inner reveal with small glowing bulbs spaced
// along it, plus a point light living inside the opening so the backlight
// clearly comes from the window itself.
export const BULB_Z_OFF = -0.15 // recessed inside the opening depth
// The glow light sits at the glass plane, INSIDE the room: a recessed light
// was nearly edge-on to the TV chassis (dotNL ≈ 0.18), so its corners never
// caught any light. From the glass plane the incidence angle is 2.4× better
// and the warm wash spills into the corridor like real window light.
export const GLOW_LIGHT_Z_OFF = 0.05
export const BULB_EMISSIVE = 2.2 // strong — the glow must reach the TV frame corners
export const GLOW_LIGHT_INTENSITY = 4.0
export const GLOW_LIGHT_DISTANCE = 5.0 // wide enough to wrap the TV's full frame
export const GLOW_LIGHT_COLOR = 0xffdca8
// The gallery is otherwise pitch dark: the flashlight is dead inside the window
// zone and the glow light only ramps up when you stand at a window. That left
// the broadcast cart and its TV frame invisible from the corridor. This floor
// keeps a dim warm wash on the cart at all times so the TV reads as an object
// even before it tunes in; the proximity glow still adds the full brightness.
export const GLOW_LIGHT_IDLE_FLOOR = 0.16
