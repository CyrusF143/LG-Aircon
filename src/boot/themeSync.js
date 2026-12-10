import { defineBoot } from '#q-app/wrappers'
import { startThemeSync } from 'src/composables/useTheme'

// Load the signed-in account's theme (and save choices to it). Runs after
// boot/firebase; boot/theme.js has already applied this browser's copy.
export default defineBoot(() => {
  startThemeSync()
})
