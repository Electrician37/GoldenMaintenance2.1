import Storage from 'expo-sqlite/kv-store';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, useColorScheme } from 'react-native';
import { allComponents, areaNames, kindNames, pick, taskTypes, type Component } from './catalog';
import { translate, type Key } from './i18n';
import { generateDue, ltr } from './logic';
import { syncNotifications } from './services/notifications';
import { MAIN_BRANCH, type Data, type Task } from './types';

const KEY = 'data';
export const emptyData: Data = {
  settings: { lang: 'ar', mode: 'system', accent: '#0D5C8C', corners: 14, fontScale: 1, reminders: true, summary: true, summaryHour: 7 },
  profile: { name: '', job: '', photo: '' },
  branches: [], taskTypes: [], components: [], tasks: [], plans: [],
};

function load(): Data {
  const raw = Storage.getItemSync(KEY);
  if (!raw) return emptyData;
  try {
    const d = JSON.parse(raw);
    return { ...emptyData, ...d, settings: { ...emptyData.settings, ...d.settings } };
  } catch {
    // Keep the unreadable copy instead of overwriting it.
    Storage.setItemSync(`${KEY}-damaged-${Date.now()}`, raw);
    return emptyData;
  }
}
export const persist = (d: Data) => Storage.setItemSync(KEY, JSON.stringify(d));

function useStoreValue() {
  const [data, setData] = useState<Data>(load);
  const system = useColorScheme();
  const ref = useRef(data);

  /** Saves immediately, so nothing is lost if Android closes the app. */
  const update = (change: (d: Data) => Data) => {
    ref.current = change(ref.current);
    persist(ref.current);
    setData(ref.current);
  };

  const preventive = () => {
    const made = generateDue(ref.current.tasks, ref.current.plans, Date.now(), ref.current.profile.name);
    if (made) update((d) => ({ ...d, ...made }));
  };
  useEffect(() => {
    preventive();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && preventive());
    const timer = setInterval(preventive, 60_000);
    return () => { sub.remove(); clearInterval(timer); };
  }, []);
  useEffect(() => preventive(), [data.plans]);

  useEffect(() => {
    const timer = setTimeout(() => { syncNotifications(ref.current).catch(() => {}); }, 800);
    return () => clearTimeout(timer);
  }, [data.tasks, data.plans, data.settings]);

  const { lang, mode, accent, corners, fontScale } = data.settings;
  const dark = mode === 'dark' || (mode === 'system' && system === 'dark');
  const theme = useMemo(() => ({
    dark, accent: dark ? lighten(accent) : accent, onAccent: dark ? '#10151C' : '#FFFFFF',
    bg: dark ? '#10151C' : '#F2F4F7', card: dark ? '#1B232D' : '#FFFFFF', text: dark ? '#EDF1F5' : '#17202A',
    muted: dark ? '#9AA7B4' : '#5D6D7E', line: dark ? '#2E3946' : '#D5DBE1', danger: dark ? '#FF8A80' : '#C62828',
    radius: corners, fontScale,
  }), [dark, accent, corners, fontScale]);

  const t = (key: Key) => translate(key, lang);
  const components = useMemo(() => allComponents(data.components), [data.components]);
  const types = [
    ...taskTypes.map(([id, ar, fr]) => ({ id, name: pick([ar, fr], lang) })),
    ...data.taskTypes,
  ];
  const branches = [{ id: MAIN_BRANCH, name: `GOLDEN LOGISTICS - ${t('mainBranch')}` }, ...data.branches];
  const componentName = (c?: Component) =>
    !c ? '' : c.name ?? (c.n ? `${pick(kindNames[c.kind], lang)} ${ltr(c.n)}` : pick(kindNames[c.kind], lang));
  const roomName = (room: number) =>
    areaNames[room] ? pick(areaNames[room], lang) : room ? `${t('room')} ${ltr(room)}` : t('general');
  const typeName = (id: string) => types.find((x) => x.id === id)?.name ?? '';
  const branchName = (id: string) => branches.find((x) => x.id === id)?.name ?? '';
  const taskTitle = (task: Task) =>
    task.componentCode
      ? `${ltr(task.componentCode)} · ${componentName(components.find((c) => c.code === task.componentCode))}`
      : task.place;

  return { data, update, theme, lang, t, components, types, branches, componentName, roomName, typeName, branchName, taskTitle };
}

function lighten(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (v: number) => Math.round(v + (255 - v) * 0.5);
  return `#${((mix(n >> 16) << 16) | (mix((n >> 8) & 255) << 8) | mix(n & 255)).toString(16).padStart(6, '0')}`;
}

export type Store = ReturnType<typeof useStoreValue>;
const Context = createContext<Store | null>(null);
export function StoreProvider({ children }: { children: ReactNode }) {
  return <Context.Provider value={useStoreValue()}>{children}</Context.Provider>;
}
export const useStore = () => useContext(Context)!;
