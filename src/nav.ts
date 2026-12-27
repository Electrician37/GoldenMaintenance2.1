export type Route =
  | { name: 'dashboard' | 'equipment' | 'preventive' | 'settings' | 'profile' | 'about' }
  | { name: 'form'; taskId?: string; componentCode?: string }
  | { name: 'detail'; taskId: string }
  | { name: 'camera'; taskId: string }
  | { name: 'history'; code: string };
export type Nav = { push: (r: Route) => void; replace: (r: Route) => void; back: () => void; menu: () => void };
