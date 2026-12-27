import { Image, View } from 'react-native';
import { fmtDateTime, ltr } from '../logic';
import type { Nav } from '../nav';
import { photoFile, sharePdf, type ReportRow } from '../services/files';
import { useStore } from '../store';
import { STATUSES, type Status, type Task } from '../types';
import { Button, Card, Dropdown, Screen, T, useConfirm } from '../ui';

export function useReportRow() {
  const { t, components, roomName, branchName, typeName, taskTitle } = useStore();
  return (x: Task): ReportRow => {
    const room = components.find((c) => c.code === x.componentCode)?.room;
    const m = (v: string) => (v ? ltr(v) : '');
    return {
      title: taskTitle(x),
      fields: [
        [t('branch'), branchName(x.branchId)], [t('location'), room === undefined ? '' : roomName(room)],
        [t('type'), typeName(x.typeId)], [t('fault'), x.fault], [t('status'), t(x.status)], [t('priority'), t(x.priority)],
        [t('date'), ltr(fmtDateTime(x.at))], [t('technician'), x.technician], [t('cause'), x.cause], [t('repair'), x.repair],
        [t('parts'), x.parts], [t('current'), m(x.current)], [t('resistance'), m(x.resistance)], [t('insulation'), m(x.insulation)],
      ],
    };
  };
}

export function TaskDetail({ nav, taskId }: { nav: Nav; taskId: string }) {
  const { data, update, t, lang, theme } = useStore();
  const confirm = useConfirm();
  const reportRow = useReportRow();
  const task = data.tasks.find((x) => x.id === taskId);
  if (!task) return <Screen title={t('task')} onBack={nav.back}><T>{t('empty')}</T></Screen>;
  const row = reportRow(task);
  const change = (c: Partial<Task>) => update((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === taskId ? { ...x, ...c } : x)) }));

  const removePhoto = (id: string) => confirm(t('confirmDelete'), () => {
    const photo = task.photos.find((p) => p.id === id)!;
    change({ photos: task.photos.filter((p) => p.id !== id) });
    const file = photoFile(photo.file);
    if (file.exists) file.delete();
  });

  return (
    <Screen title={t('task')} onBack={nav.back} footer={<Button icon="camera" label={t('photo')} onPress={() => nav.push({ name: 'camera', taskId })} />}>
      <Card color={theme.accent}>
        <T bold size={18}>{row.title}</T>
        {row.fields.filter((f) => f[1]).map(([k, v]) => <T key={k}><T muted>{k}: </T>{v}</T>)}
      </Card>
      <Dropdown label={t('status')} value={task.status} options={STATUSES.map((s) => ({ value: s, label: t(s) }))}
        onChange={(s: Status) => change({ status: s, doneAt: s === 'done' ? task.doneAt ?? Date.now() : undefined })} />
      {task.photos.map((p) => (
        <View key={p.id} style={{ gap: 6 }}>
          <Image source={{ uri: photoFile(p.file).uri }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: theme.radius }} resizeMode="contain" />
          <Button outline danger icon="trash" label={t('delete')} onPress={() => removePhoto(p.id)} />
        </View>
      ))}
      <Button outline icon="create" label={t('edit')} onPress={() => nav.push({ name: 'form', taskId })} />
      <Button outline icon="share-social" label={t('share')} onPress={() => sharePdf(t('report'), lang === 'ar', [row], [task]).catch(() => {})} />
      {task.componentCode ? <Button outline icon="time" label={t('history')} onPress={() => nav.push({ name: 'history', code: task.componentCode })} /> : null}
      <Button outline danger icon="trash" label={t('delete')} onPress={() => confirm(t('confirmDelete'), () => {
        nav.back();
        update((d) => ({ ...d, tasks: d.tasks.filter((x) => x.id !== taskId) }));
        task.photos.forEach((p) => { const f = photoFile(p.file); if (f.exists) f.delete(); });
      })} />
    </Screen>
  );
}
