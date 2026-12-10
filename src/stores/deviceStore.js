import { defineStore } from 'pinia'
import { ref } from 'vue'

const STORAGE_KEY = 'selectedDevice'

// localStorage (not sessionStorage) so the chosen device survives new tabs
// and browser restarts. Falls back to the old sessionStorage copy once.
function readStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? sessionStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export const useDeviceStore = defineStore('device', () => {
  /** { deviceId, name, type, model? } */
  const selectedDevice = ref(readStored())
  const selectedDateRange = ref(null)
  const selectedPeriodType = ref('DAILY')

  const setDevice = (device) => {
    selectedDevice.value = device
    localStorage.setItem(STORAGE_KEY, JSON.stringify(device))
    sessionStorage.removeItem(STORAGE_KEY)
  }

  const setDateRange = (dateRange, periodType) => {
    selectedDateRange.value = dateRange
    selectedPeriodType.value = periodType
  }

  const clearDevice = () => {
    selectedDevice.value = null
    selectedDateRange.value = null
    selectedPeriodType.value = 'DAILY'
    localStorage.removeItem(STORAGE_KEY)
    sessionStorage.removeItem(STORAGE_KEY)
  }

  return {
    selectedDevice,
    selectedDateRange,
    selectedPeriodType,
    setDevice,
    setDateRange,
    clearDevice
  }
})
