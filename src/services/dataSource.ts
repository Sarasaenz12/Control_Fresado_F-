// ===== De dónde salen los datos =====
// `local` (por defecto): el prototipo con IndexedDB. `api`: los módulos ya migrados leen del backend (VITE_API_URL).
// Se migra módulo por módulo; con `api` las pantallas migradas exigen sesión real (llega con F1 · inicio de sesión).
export const USE_API: boolean = import.meta.env.VITE_DATA_SOURCE === 'api'
