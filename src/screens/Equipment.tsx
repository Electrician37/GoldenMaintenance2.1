import { useState } from 'react';
import { equipment, equipmentLabel, PLACES } from '../catalog';
import { fmtDateTime, isRepeated, ltr, newId } from '../logic';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { Button, Card, Dropdown, Field, Screen, T, useConfirm } from '../ui';
import { TaskCard } from './Dashboard';
import { pickDateTime } from './TaskForm';

export function Equipment({ nav }: { nav: Nav }) {
  const { update, t, lang, components, componentName, roomName } = useStore();
  const [room, setRoom] = useState(1);
  const [equip, setEquip] = useState<string>();
  const [name, setName] = useState('');
  const inRoom = equipment.filter((e) => e.room === room);
  const addComponent = () => {
    let n = 1;
    while (components.some((c) => c.code === `${equip}-X${n}`)) n++;
    update((d) => ({ ...d, components: [...d.components, { code: `${equip}-X${n}`, equipment: equip!, name: name.trim() }] }));
    setName('');
  };
  return (
    <Screen title={t('equipment')} onMenu={nav.menu}>
      <Dropdown label={t('location')} value={room} onChange={(r) => { setRoom(r); setEquip(undefined); }} options={PLACES.map((r) => ({ value: r, label: roomName(r) }))} />
      <Dropdown label={t('equipment')} value={equip} onChange={setEquip} options={inRoom.map((e) => ({ value: e.code, label: equipmentLabel(e, lang) }))} />
      {components.filter((c) => c.equipment === equip).map((c) => (
        <Card key={c.code} onPress={() => nav.push({ name: 'history', code: c.code })}>
          <T bold>{ltr(c.code)}</T>
          <T>{componentName(c)}</T>
        </Card>
      ))}
      {equip ? (
        <>
          <Field label={t('addComponent')} value={name} onChange={setName} />
          <Button outline icon="add" label={t('add')} disabled={!name.trim()} onPress={addComponent} />
        </>
      ) : null}
    </Screen>
  );
}

export function History({ nav, code }: { nav: Nav; code: string }) {
  const { data, t, theme, components, componentName } = useStore();
  const history = data.tasks.filter((x) => x.componentCode === code).sort((a, b) => b.createdAt - a.createdAt);
  return (
    <Screen title={ltr(code)} onBack={nav.back} footer={<Button icon="add" label={t('newTask')} onPress={() => nav.push({ name: 'form', componentCode: code })} />}>
      <T bold size={18}>{componentName(components.find((c) => c.code === code))}</T>
      {isRepeated(history, Date.now()) ? <Card color={theme.danger}><T color={theme.danger} bold>{t('repeated')}</T></Card> : null}
      {history.length ? history.map((x) => <TaskCard key={x.id} task={x} nav={nav} />) : <T muted>{t('empty')}</T>}
    </Screen>
  );
}

export function Preventive({ nav }: { nav: Nav }) {
  const { data, update, t, theme, components, componentName } = useStore();
  const confirm = useConfirm();
  const [adding, setAdding] = useState(false);
  const [code, setCode] = useState<string>();
  const [title, setTitle] = useState('');
  const [days, setDays] = useState('30');
  const [first, setFirst] = useState(() => Date.now() + 86_400_000);
  const interval = Number(days);
  const valid = !!code && !!title.trim() && Number.isInteger(interval) && interval >= 1 && interval <= 3650;
  return (
    <Screen title={t('preventive')} onMenu={nav.menu}>
      <Button icon="add" label={t('newPlan')} onPress={() => setAdding(!adding)} />
      {adding ? (
        <Card color={theme.accent}>
          <Dropdown label={t('component')} value={code} onChange={setCode} options={components.map((c) => ({ value: c.code, label: `${ltr(c.code)} · ${componentName(c)}` }))} />
          <Field label={t('planTitle')} value={title} onChange={setTitle} />
          <Field label={t('days')} value={days} onChange={setDays} numeric />
          <Button outline icon="calendar" label={ltr(fmtDateTime(first))} onPress={() => pickDateTime(first, setFirst)} />
          <Button label={t('save')} disabled={!valid} onPress={() => {
            update((d) => ({ ...d, plans: [...d.plans, { id: newId(), componentCode: code!, title: title.trim(), days: interval, next: first, active: true }] }));
            setAdding(false);
            setTitle('');
          }} />
        </Card>
      ) : null}
      {data.plans.map((p) => (
        <Card key={p.id}>
          <T bold>{ltr(p.componentCode)} · {p.title}</T>
          <T>{t('days')}: {ltr(p.days)}</T>
          <T muted>{ltr(fmtDateTime(p.next))}</T>
          <Button outline danger icon="trash" label={t('delete')} onPress={() => confirm(t('confirmDelete'), () => update((d) => ({ ...d, plans: d.plans.filter((x) => x.id !== p.id) })))} />
        </Card>
      ))}
    </Screen>
  );
}
