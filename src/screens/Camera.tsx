import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState, type ComponentRef } from 'react';
import { Alert, Image, Linking, ScrollView, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { fmtDateTime, ltr, newId } from '../logic';
import type { Nav } from '../nav';
import { keepImage, saveToGallery } from '../services/files';
import { useStore } from '../store';
import { Button, Field, Screen, T } from '../ui';

type Shot = { uri: string; width: number; height: number };

export function Camera({ nav, taskId }: { nav: Nav; taskId: string }) {
  const { data, update, t, components, roomName, branchName, typeName, taskTitle } = useStore();
  const [permission, request] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const stamped = useRef<ComponentRef<typeof View>>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shot, setShot] = useState<Shot | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [note, setNote] = useState('');
  const task = data.tasks.find((x) => x.id === taskId);
  if (!task) return <Screen title={t('photo')} onBack={nav.back}><T>{t('empty')}</T></Screen>;
  const room = components.find((c) => c.code === task.componentCode)?.room;

  // Text burned onto the picture: place, task, type, state, technician, date.
  const lines = [
    `GOLDEN LOGISTICS${room === undefined ? ` · ${branchName(task.branchId)}` : ` · ${roomName(room)}`}`,
    taskTitle(task),
    `${t('type')}: ${typeName(task.typeId)}`,
    `${t('task')}: ${task.fault}`,
    `${t('status')}: ${t(task.status)}${task.technician ? ` · ${task.technician}` : ''}`,
    ltr(fmtDateTime(Date.now())),
    note.trim(),
  ].filter(Boolean);

  const capture = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const p = await camera.current!.takePictureAsync({ quality: 0.85 });
      setLoaded(false);
      setShot({ uri: p.uri, width: p.width, height: p.height });
    } catch {
      Alert.alert('', t('failure'));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (busy || !shot) return;
    setBusy(true);
    try {
      const width = Math.min(shot.width, 1600);
      const uri = await captureRef(stamped, { format: 'jpg', quality: 0.9, result: 'tmpfile', width, height: Math.round((width * shot.height) / shot.width) });
      const fileUri = uri.startsWith('file:') ? uri : `file://${uri}`;
      const file = await keepImage(fileUri, task.componentCode || 'task');
      update((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === taskId ? { ...x, photos: [...x.photos, { id: newId(), file, note: note.trim(), at: Date.now() }] } : x)) }));
      const inGallery = await saveToGallery(fileUri);
      Alert.alert('', t(inGallery ? 'savedGallery' : 'savedAppOnly'));
      nav.back();
    } catch {
      Alert.alert('', t('failure'));
      setBusy(false);
    }
  };

  if (shot) {
    return (
      <Screen title={t('photo')} onBack={() => setShot(null)} scroll={false} footer={
        <>
          <Button icon="save" label={t('save')} disabled={busy || !loaded} onPress={save} />
          <Button outline icon="refresh" label={t('retake')} disabled={busy} onPress={() => setShot(null)} />
        </>
      }>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 12, gap: 10 }}>
          <View ref={stamped} collapsable={false} style={{ width: '100%', aspectRatio: shot.width / shot.height }}>
            <Image source={{ uri: shot.uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" onLoadEnd={() => setLoaded(true)} />
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: '#000000AA', padding: 8 }}>
              {lines.map((l, i) => (
                <Text key={i} allowFontScaling={false} style={{ color: '#FFF', fontSize: 12, fontWeight: i < 2 ? '700' : '400', textAlign: 'left' }}>{l}</Text>
              ))}
            </View>
          </View>
          <Field label={t('note')} value={note} onChange={setNote} />
        </ScrollView>
      </Screen>
    );
  }

  return (
    <Screen title={t('photo')} onBack={nav.back} scroll={false}
      footer={permission?.granted ? <Button icon="camera" label={t('capture')} disabled={!ready || busy} onPress={capture} /> : null}>
      {permission?.granted ? (
        <CameraView ref={camera} style={{ flex: 1 }} facing="back" onCameraReady={() => setReady(true)} />
      ) : (
        <View style={{ padding: 16, gap: 12 }}>
          <T>{t('whyCamera')}</T>
          {permission && !permission.canAskAgain ? (
            <>
              <T>{t('denied')}</T>
              <Button label={t('openSettings')} onPress={() => Linking.openSettings()} />
            </>
          ) : <Button label={t('allow')} onPress={request} />}
        </View>
      )}
    </Screen>
  );
}
