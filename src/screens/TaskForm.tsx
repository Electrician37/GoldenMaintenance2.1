import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { equipment, equipmentLabel, faults, pick, PLACES } from '../catalog';
import { fmtDateTime, ltr, newId } from '../logic';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { MAIN_BRANCH, PRIORITIES, STATUSES, type Task } from '../types';
import { Button, Dropdown, Field, Screen, T } from '../ui';

export function pickDateTime(initial: number, onPicked: (t: number) => void) {
  DateTimePickerAndroid.open({
    value: new Date(initial), mode: 'date',
    onValueChange: (_, day) => {
      DateTimePickerAndroid.open({
        value: day, mode: 'time', is24Hour: true,
        onValueChange: (__, time) => {
          const d = new Date(day);
          d.setHours(time.getHours(), time.getMinutes(), 0, 0);
          onPicked(d.getTime());
        },
      });
    },
  });
}

const CUSTOM = '__custom';

export function TaskForm({ nav, taskId, componentCode }: { nav: Nav; taskId?: string; componentCode?: string }) {
  const { data, update, t, lang, theme, types, branches, components, componentName, roomName } = useStore();
  const existing = data.tasks.find((x) => x.id === taskId);
  const preset = components.find((c) => c.code === (existing?.componentCode || componentCode));
  const [task, setTask] = useState<Task>(() => existing ?? {
    id: newId(), branchId: MAIN_BRANCH, componentCode: preset?.code ?? '', place: '', typeId: 'electric', fault: '',
    status: 'scheduled', priority: 'normal', at: Date.now() + 3_600_000, createdAt: Date.now(), technician: data.profile.name,
    cause: '', repair: '', parts: '', current: '', resistance: '', insulation: '', reminder: true, preventive: false, photos: [],
  });
  const [room, setRoom] = useState<number | undefined>(preset?.room);
  const [equip, setEquip] = useState<string | undefined>(preset?.equipment);
  const [custom, setCustom] = useState(false);
  const [details, setDetails] = useState(!!existing);
  const [error, setError] = useState(false);
  const set = (change: Partial<Task>) => { setTask((x) => ({ ...x, ...change })); setError(false); };

  const main = task.branchId === MAIN_BRANCH;
  const component = components.find((c) => c.code === task.componentCode);
  const known = component ? faults[component.kind].map((f) => pick(f, lang)) : [];
  const freeText = custom || !main || (!!task.fault && !known.includes(task.fault));

  const save = (photo: boolean) => {
    if (!(main ? task.componentCode : task.place.trim()) || !task.fault.trim()) return setError(true);
    const final: Task = {
      ...task, componentCode: main ? task.componentCode : '', place: main ? '' : task.place.trim(),
      fault: task.fault.trim(), title: task.title?.trim(), doneAt: task.status === 'done' ? task.doneAt ?? Date.now() : undefined,
    };
    update((d) => ({ ...d, tasks: existing ? d.tasks.map((x) => (x.id === final.id ? { ...final, photos: x.photos } : x)) : [final, ...d.tasks] }));
    if (photo) nav.replace({ name: 'camera', taskId: final.id });
    else if (existing) nav.back();
    else nav.replace({ name: 'detail', taskId: final.id });
  };

  return (
    <Screen title={t(existing ? 'editTask' : 'newTask')} onBack={nav.back} footer={
      <>
        {error ? <T color={theme.danger}>{t('required')}</T> : null}
        <Button icon="checkmark" label={t('save')} onPress={() => save(false)} />
        <Button outline icon="camera" label={t('savePhoto')} onPress={() => save(true)} />
      </>
    }>
      <T muted size={13}>{t('technician')}: {task.technician || '—'}</T>
      <Dropdown label={t('branch')} value={task.branchId} onChange={(v) => set({ branchId: v, componentCode: '', fault: '' })}
        options={branches.map((b) => ({ value: b.id, label: b.name }))} />
      {main ? (
        <>
          <Dropdown label={t('location')} value={room} onChange={(v) => {
            const list = equipment.filter((e) => e.room === v);
            const only = list.length === 1 ? list[0].code : undefined;
            setRoom(v); setEquip(only); set({ componentCode: '', fault: '' });
          }}
            options={PLACES.map((r) => ({ value: r, label: roomName(r) }))} />
          <Dropdown label={t('equipment')} value={equip} onChange={(v) => {
            setEquip(v);
            const parts = components.filter((c) => c.equipment === v);
            set({ componentCode: parts.length === 1 ? parts[0].code : '', fault: '' });
          }}
            options={equipment.filter((e) => e.room === room).map((e) => ({ value: e.code, label: equipmentLabel(e, lang) }))} />
          <Dropdown label={t('component')} value={task.componentCode} onChange={(v) => set({ componentCode: v, fault: '' })}
            options={components.filter((c) => c.equipment === equip).map((c) => ({ value: c.code, label: `${componentName(c)} (${ltr(c.code)})` }))} />
        </>
      ) : <Field label={t('place')} value={task.place} onChange={(v) => set({ place: v })} />}
      <Dropdown label={t('type')} value={task.typeId} onChange={(v) => set({ typeId: v })} options={types.map((x) => ({ value: x.id, label: x.name }))} />
      {known.length ? (
        <Dropdown label={t('fault')} value={freeText ? CUSTOM : task.fault}
          onChange={(v) => { setCustom(v === CUSTOM); set({ fault: v === CUSTOM ? '' : v }); }}
          options={[...known.map((f) => ({ value: f, label: f })), { value: CUSTOM, label: t('otherFault') }]} />
      ) : null}
      {freeText || !known.length ? <Field label={t('fault')} value={task.fault} onChange={(v) => { setCustom(true); set({ fault: v }); }} multiline /> : null}
      <Field label={t('shortTitle')} value={task.title ?? ''} onChange={(v) => set({ title: v })} />
      <Dropdown label={t('priority')} value={task.priority} onChange={(v) => set({ priority: v })} options={PRIORITIES.map((p) => ({ value: p, label: t(p) }))} />
      <Dropdown label={t('status')} value={task.status} onChange={(v) => set({ status: v })} options={STATUSES.map((s) => ({ value: s, label: t(s) }))} />
      <Button outline icon="calendar" label={`${t('date')}: ${ltr(fmtDateTime(task.at))}`} onPress={() => pickDateTime(task.at, (at) => set({ at }))} />
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <T style={{ flex: 1 }}>{t('reminder')}</T>
        <Switch value={task.reminder} onValueChange={(v) => set({ reminder: v })} />
      </View>
      <Button outline icon={details ? 'chevron-up' : 'chevron-down'} label={t('details')} onPress={() => setDetails(!details)} />
      {details ? (
        <>
          <Field label={t('cause')} value={task.cause} onChange={(v) => set({ cause: v })} multiline />
          <Field label={t('repair')} value={task.repair} onChange={(v) => set({ repair: v })} multiline />
          <Field label={t('parts')} value={task.parts} onChange={(v) => set({ parts: v })} />
          <Field label={t('current')} value={task.current} onChange={(v) => set({ current: v })} numeric />
          <Field label={t('resistance')} value={task.resistance} onChange={(v) => set({ resistance: v })} numeric />
          <Field label={t('insulation')} value={task.insulation} onChange={(v) => set({ insulation: v })} numeric />
        </>
      ) : null}
    </Screen>
  );
}
