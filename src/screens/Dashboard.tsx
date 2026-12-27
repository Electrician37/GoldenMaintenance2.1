import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { Alert, FlatList, Linking, Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PLACES } from '../catalog';
import { Bars, Donut } from '../charts';
import { fmtDate, isOverdue, isToday, ltr } from '../logic';
import type { Nav } from '../nav';
import { photoFile, sharePdf } from '../services/files';
import { useStore } from '../store';
import { PRIORITIES, STATUSES, type Priority, type Status, type Task } from '../types';
import { Button, Card, Dropdown, Field, Screen, T, useConfirm, type IconName } from '../ui';
import { useReportRow } from './TaskDetail';

export const statusColor: Record<Status, string> = { scheduled: '#3B82F6', progress: '#F59E0B', waiting: '#A855F7', done: '#22A55A' };
type Tab = 'all' | 'overdue' | 'today' | Status;
let lastTab: Tab = 'all'; // survives leaving and reopening the dashboard

/** Short card: what the job is, where, and its state. A long press opens the actions. */
export function TaskCard({ task, nav, onHold }: { task: Task; nav: Nav; onHold?: (t: Task) => void }) {
  const { t, theme, components, roomName, branchName } = useStore();
  const late = isOverdue(task, Date.now());
  const room = components.find((c) => c.code === task.componentCode)?.room;
  const where = room === undefined ? `${branchName(task.branchId)} · ${task.place}` : `${roomName(room)} · ${ltr(task.componentCode)}`;
  return (
    <Pressable
      onPress={() => nav.push({ name: 'detail', taskId: task.id })} onLongPress={onHold && (() => onHold(task))} delayLongPress={350}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: theme.radius,
        backgroundColor: theme.card, opacity: pressed ? 0.7 : 1,
      })}
    >
      <View style={{ width: 5, alignSelf: 'stretch', borderRadius: 3, backgroundColor: statusColor[task.status] }} />
      <View style={{ flex: 1, gap: 2 }}>
        <T bold size={16} numberOfLines={2}>{task.title || task.fault}</T>
        <T muted size={12} numberOfLines={1}>{where}</T>
      </View>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, backgroundColor: `${statusColor[task.status]}30` }}>
          <T bold size={12}>{t(task.status)}</T>
        </View>
        <T size={11} color={late ? theme.danger : theme.muted}>{late ? `${t('overdue')} · ` : ''}{ltr(fmtDate(task.at))}</T>
      </View>
    </Pressable>
  );
}

export function Dashboard({ nav }: { nav: Nav }) {
  const store = useStore();
  const { data, t, theme, branches, types, components, roomName, typeName } = store;
  const [tab, setTab] = useState<Tab>(lastTab);
  const [query, setQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [searching, setSearching] = useState(false);
  const [held, setHeld] = useState<Task | null>(null);
  const confirm = useConfirm();
  const [branch, setBranch] = useState('');
  const [type, setType] = useState('');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [room, setRoom] = useState(-1);
  const reportRow = useReportRow();
  const [notif, setNotif] = useState<{ granted: boolean; canAskAgain: boolean } | null>(null);
  useEffect(() => { Notifications.getPermissionsAsync().then(setNotif); }, []);
  const now = Date.now();
  const roomOf = (task: Task) => components.find((c) => c.code === task.componentCode)?.room;

  const q = query.trim().toLowerCase();
  const filtered = data.tasks.filter((x) =>
    (!branch || x.branchId === branch) && (!type || x.typeId === type) && (!priority || x.priority === priority) &&
    (room < 0 || roomOf(x) === room) &&
    (!q || [x.componentCode, x.place, x.fault, x.cause, x.repair, x.parts, x.technician, typeName(x.typeId)].some((v) => v.toLowerCase().includes(q))));
  const inTab = (x: Task, k: Tab) => k === 'all' || (k === 'overdue' ? isOverdue(x, now) : k === 'today' ? isToday(x, now) : x.status === k);
  const tabs: Tab[] = ['all', 'overdue', 'today', ...STATUSES];
  const list = filtered.filter((x) => inTab(x, tab)).sort((a, b) => (tab === 'done' || tab === 'all' ? b.at - a.at : a.at - b.at));

  const open = filtered.filter((x) => x.status !== 'done');
  const done = filtered.length - open.length;
  const byRoom = PLACES.map((r) => ({ label: roomName(r), value: open.filter((x) => roomOf(x) === r).length })).filter((x) => x.value);
  const byType = types.map((ty) => ({ label: ty.name, value: open.filter((x) => x.typeId === ty.id).length }))
    .filter((x) => x.value).sort((a, b) => b.value - a.value).slice(0, 6);
  const months = [5, 4, 3, 2, 1, 0].map((back) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - back);
    const value = filtered.filter((x) => x.doneAt && new Date(x.doneAt).getMonth() === d.getMonth() && new Date(x.doneAt).getFullYear() === d.getFullYear()).length;
    return { label: ltr(`${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`), value, color: statusColor.done };
  });

  const share = (items: Task[]) =>
    sharePdf(t('report'), store.lang === 'ar', items.map(reportRow), items).catch(() => Alert.alert('', t('failure')));
  const setStatus = (task: Task, status: Status) => store.update((d) => ({
    ...d, tasks: d.tasks.map((x) => (x.id === task.id ? { ...x, status, doneAt: status === 'done' ? x.doneAt ?? Date.now() : undefined } : x)),
  }));
  const remove = (task: Task) => confirm(t('confirmDelete'), () => {
    store.update((d) => ({ ...d, tasks: d.tasks.filter((x) => x.id !== task.id) }));
    task.photos.forEach((p) => { const f = photoFile(p.file); if (f.exists) f.delete(); });
  });
  const actions: [IconName, string, (task: Task) => void][] = [
    ['share-social', t('share'), (x) => share([x])],
    ['documents', t('shareAll'), () => share(list)],
    ['camera', t('photo'), (x) => nav.push({ name: 'camera', taskId: x.id })],
    ['create', t('edit'), (x) => nav.push({ name: 'form', taskId: x.id })],
    ['time', t('markProgress'), (x) => setStatus(x, 'progress')],
    ['checkmark-circle', t('markDone'), (x) => setStatus(x, 'done')],
    ['trash', t('delete'), remove],
  ];
  const filtering = !!branch || !!type || !!priority || room >= 0;
  const headerButton = (icon: IconName, label: string, on: boolean, press: () => void) => (
    <Pressable onPress={press} accessibilityRole="button" accessibilityLabel={label} style={{ padding: 10, borderRadius: 24, backgroundColor: on ? theme.accent : 'transparent' }}>
      <Ionicons name={icon} size={26} color={on ? theme.onAccent : theme.text} />
    </Pressable>
  );
  const pending = filtered.length - done;
  const late = filtered.filter((x) => isOverdue(x, now)).length;

  return (
    <Screen title={t('dashboard')} onMenu={nav.menu} scroll={false}
      actions={
        <View style={{ flexDirection: 'row' }}>
          {headerButton('search', t('search'), searching, () => { setSearching(!searching); setQuery(''); })}
          {headerButton('filter', t('filters'), filtering, () => setShowFilters(true))}
        </View>
      }
      footer={<Button icon="add" label={t('newTask')} onPress={() => nav.push({ name: 'form' })} />}>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 12, paddingBottom: 8 }}>
          {tabs.map((k) => {
            const on = k === tab;
            return (
              <Pressable key={k} onPress={() => { lastTab = k; setTab(k); }} accessibilityRole="tab"
                style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 22, backgroundColor: on ? theme.accent : theme.card }}>
                <T bold={on} color={on ? theme.onAccent : theme.text}>{t(k)}</T>
                <T bold color={on ? theme.onAccent : k === 'overdue' ? theme.danger : theme.accent}>{ltr(filtered.filter((x) => inTab(x, k)).length)}</T>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      {searching ? <View style={{ paddingHorizontal: 12 }}><Field label={t('search')} value={query} onChange={setQuery} /></View> : null}
      <FlatList
        data={list} keyExtractor={(x) => x.id} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 12, gap: 8 }}
        renderItem={({ item }) => <TaskCard task={item} nav={nav} onHold={setHeld} />}
        ListEmptyComponent={<T muted style={{ textAlign: 'center', padding: 24 }}>{t('empty')}</T>}
        ListHeaderComponent={
          <View style={{ gap: 8 }}>
            {!data.profile.name ? <Card onPress={() => nav.push({ name: 'profile' })} color={theme.accent}><T>{t('setProfile')}</T></Card> : null}
            {notif && !notif.granted ? (
              <Card>
                <T>{t(notif.canAskAgain ? 'whyNotif' : 'denied')}</T>
                <Button outline icon="notifications" label={t(notif.canAskAgain ? 'allow' : 'openSettings')}
                  onPress={async () => (notif.canAskAgain ? setNotif(await Notifications.requestPermissionsAsync()) : Linking.openSettings())} />
              </Card>
            ) : null}
            {tab === 'all' ? (
              <Card>
                <View style={{ flexDirection: 'row' }}>
                  {([[t('pending'), pending, statusColor.scheduled], [t('overdue'), late, theme.danger], [t('done'), done, statusColor.done]] as const).map(([label, value, color]) => (
                    <View key={label} style={{ flex: 1, alignItems: 'center' }}>
                      <T bold size={28} color={color}>{ltr(value)}</T>
                      <T muted size={12}>{label}</T>
                    </View>
                  ))}
                </View>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: theme.line, flexDirection: 'row', overflow: 'hidden' }}>
                  <View style={{ width: `${filtered.length ? (done / filtered.length) * 100 : 0}%`, backgroundColor: statusColor.done }} />
                </View>
                <T muted size={12}>{t('completion')}: {ltr(`${filtered.length ? Math.round((done / filtered.length) * 100) : 0}%`)}</T>
              </Card>
            ) : null}
            {list.length ? <T muted size={12}>{t('holdHint')}</T> : null}
          </View>
        }
        ListFooterComponent={tab === 'all' && filtered.length ? (
          <View style={{ gap: 8, paddingTop: 8 }}>
            <Donut title={t('chartStatus')} caption={t('total')} center={String(filtered.length)}
              slices={STATUSES.map((s) => ({ label: t(s), value: filtered.filter((x) => x.status === s).length, color: statusColor[s] }))} />
            <Bars title={t('chartRoom')} items={byRoom} />
            <Bars title={t('chartType')} items={byType} />
            <Bars title={t('chartMonths')} items={months} />
          </View>
        ) : undefined}
      />

      <Modal visible={showFilters} transparent animationType="fade" onRequestClose={() => setShowFilters(false)}>
        <View style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'flex-start' }}>
          <SafeAreaView edges={['top']} style={{ backgroundColor: theme.bg }}>
            <View style={{ padding: 16, gap: 10 }}>
              <Dropdown label={t('branch')} value={branch} onChange={setBranch} options={[{ value: '', label: t('all') }, ...branches.map((b) => ({ value: b.id, label: b.name }))]} />
              <Dropdown label={t('location')} value={room} onChange={setRoom} options={[{ value: -1, label: t('all') }, ...PLACES.map((r) => ({ value: r, label: roomName(r) }))]} />
              <Dropdown label={t('type')} value={type} onChange={setType} options={[{ value: '', label: t('all') }, ...types.map((x) => ({ value: x.id, label: x.name }))]} />
              <Dropdown label={t('priority')} value={priority} onChange={setPriority} options={[{ value: '' as const, label: t('all') }, ...PRIORITIES.map((p) => ({ value: p, label: t(p) }))]} />
              <Button label={t('ok')} onPress={() => setShowFilters(false)} />
              <Button outline label={t('reset')} onPress={() => { setBranch(''); setType(''); setPriority(''); setRoom(-1); setShowFilters(false); }} />
            </View>
          </SafeAreaView>
        </View>
      </Modal>

      <Modal visible={!!held} transparent animationType="fade" onRequestClose={() => setHeld(null)}>
        <Pressable style={{ flex: 1, backgroundColor: '#0008' }} onPress={() => setHeld(null)}>
          {/* flex-end is the left side in Arabic */}
          <SafeAreaView edges={['top']} style={{ alignItems: 'flex-end', padding: 8 }}>
            <View style={{ minWidth: 240, maxWidth: '85%', backgroundColor: theme.card, borderRadius: theme.radius, paddingVertical: 6, elevation: 8 }}>
              <T bold numberOfLines={1} style={{ padding: 14 }}>{held?.title || held?.fault}</T>
              {actions.map(([icon, label, run]) => (
                <Pressable key={label} onPress={() => { const task = held!; setHeld(null); run(task); }}
                  style={{ minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderTopWidth: 1, borderColor: theme.line }}>
                  <Ionicons name={icon} size={22} color={icon === 'trash' ? theme.danger : theme.accent} />
                  <T color={icon === 'trash' ? theme.danger : theme.text}>{label}</T>
                </Pressable>
              ))}
            </View>
          </SafeAreaView>
        </Pressable>
      </Modal>
    </Screen>
  );
}
