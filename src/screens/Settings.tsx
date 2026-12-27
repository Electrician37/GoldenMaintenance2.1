import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { reloadAppAsync } from 'expo';
import { useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { Alert, AppState, I18nManager, Image, Linking, Pressable, Switch, View } from 'react-native';
import { ltr, newId } from '../logic';
import type { Nav } from '../nav';
import { exportBackup, keepImage, photoFile, readBackup } from '../services/files';
import { useStore } from '../store';
import type { Lang, Settings as S } from '../types';
import { Button, Card, Dropdown, Field, Screen, T, useConfirm } from '../ui';

export function applyDirection(lang: Lang) {
  const rtl = lang === 'ar';
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
}

function NamedList({ title, field }: { title: string; field: 'branches' | 'taskTypes' }) {
  const { data, update, t } = useStore();
  const confirm = useConfirm();
  const [name, setName] = useState('');
  const used = (id: string) => data.tasks.some((x) => (field === 'branches' ? x.branchId : x.typeId) === id);
  return (
    <Card>
      <T bold size={17}>{title}</T>
      {data[field].map((item) => (
        <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T style={{ flex: 1 }}>{item.name}</T>
          <Button outline danger label={t('delete')} onPress={() => used(item.id)
            ? Alert.alert('', t('inUse'))
            : confirm(t('confirmDelete'), () => update((d) => ({ ...d, [field]: d[field].filter((x) => x.id !== item.id) })))} />
        </View>
      ))}
      <Field label={t('name')} value={name} onChange={setName} />
      <Button outline icon="add" label={t('add')} disabled={!name.trim()} onPress={() => {
        update((d) => ({ ...d, [field]: [...d[field], { id: newId(), name: name.trim() }] }));
        setName('');
      }} />
    </Card>
  );
}

export function Settings({ nav }: { nav: Nav }) {
  const { data, update, t, theme } = useStore();
  const s = data.settings;
  const set = (c: Partial<S>) => update((d) => ({ ...d, settings: { ...d.settings, ...c } }));
  const [font, setFont] = useState(s.fontScale);
  const [busy, setBusy] = useState(false);
  const [camera, askCamera] = useCameraPermissions();
  const [notif, setNotif] = useState<{ granted: boolean; canAskAgain: boolean } | null>(null);
  const [exact, setExact] = useState(true);
  const askNotif = async () => setNotif(await Notifications.requestPermissionsAsync());
  useEffect(() => {
    const read = () => {
      Notifications.getPermissionsAsync().then(setNotif);
      Notifications.getExactAlarmPermissionsAsync().then((p) => setExact(p.granted)).catch(() => {});
    };
    read();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && read());
    return () => sub.remove();
  }, []);
  const confirm = useConfirm();

  const permission = (label: string, why: string, state: { granted: boolean; canAskAgain: boolean } | null, ask: () => Promise<unknown>) => (
    <View style={{ gap: 4 }}>
      <T muted size={13}>{why}</T>
      <Button outline={!state?.granted} label={`${label}: ${t(state?.granted ? 'granted' : state && !state.canAskAgain ? 'openSettings' : 'allow')}`}
        onPress={() => (state?.granted || (state && !state.canAskAgain) ? Linking.openSettings() : ask())} />
    </View>
  );
  const run = async (job: () => Promise<unknown>) => {
    setBusy(true);
    try { await job(); } catch { Alert.alert('', t('failure')); }
    setBusy(false);
  };

  return (
    <Screen title={t('settings')} onMenu={nav.menu}>
      <Dropdown label={t('language')} value={s.lang} options={[{ value: 'ar' as Lang, label: 'العربية' }, { value: 'fr' as Lang, label: 'Français' }]}
        onChange={(lang) => { if (lang === s.lang) return; set({ lang }); applyDirection(lang); setTimeout(() => reloadAppAsync(), 100); }} />
      <Card>
        <T bold size={17}>{t('fontSize')}: {ltr(`${Math.round(font * 100)}%`)}</T>
        <Slider minimumValue={0.85} maximumValue={1.4} step={0.05} value={s.fontScale} onValueChange={setFont} onSlidingComplete={(v) => set({ fontScale: v })}
          minimumTrackTintColor={theme.accent} thumbTintColor={theme.accent} maximumTrackTintColor={theme.line} style={{ height: 44 }} />
      </Card>
      <Card>
        <T bold size={17}>{t('appearance')}</T>
        <Dropdown label={t('mode')} value={s.mode} onChange={(mode) => set({ mode })} options={(['system', 'light', 'dark'] as const).map((m) => ({ value: m, label: t(m) }))} />
        <Dropdown label={t('color')} value={s.accent} onChange={(accent) => set({ accent })}
          options={['#0D5C8C', '#0F7B5F', '#8A5A00', '#7B2D8E', '#B03A2E', '#37474F'].map((c, i) => ({ value: c, color: c, label: ltr(i + 1) }))} />
        <Dropdown label={t('shape')} value={s.corners} onChange={(corners) => set({ corners })}
          options={[{ value: 24, label: t('round') }, { value: 14, label: t('soft') }, { value: 2, label: t('square') }]} />
      </Card>
      <NamedList title={t('branches')} field="branches" />
      <NamedList title={t('extraTypes')} field="taskTypes" />
      <Card>
        <T bold size={17}>{t('notifications')}</T>
        {(['reminders', 'summary'] as const).map((k) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T style={{ flex: 1 }}>{t(k === 'reminders' ? 'taskReminders' : 'summary')}</T>
            <Switch value={s[k]} onValueChange={(v) => set({ [k]: v })} />
          </View>
        ))}
        <Dropdown label={t('hour')} value={s.summaryHour} onChange={(summaryHour) => set({ summaryHour })} options={[6, 7, 8, 9, 17, 18].map((h) => ({ value: h, label: ltr(`${h}:00`) }))} />
      </Card>
      <Card>
        <T bold size={17}>{t('permissions')}</T>
        {permission(t('camera'), t('whyCamera'), camera, askCamera)}
        {permission(t('notifications'), t('whyNotif'), notif, askNotif)}
        <Button outline={!exact} disabled={exact} label={`${t('exactAlarm')}: ${t(exact ? 'granted' : 'allow')}`}
          onPress={() => Notifications.requestExactAlarmPermissionsAsync().then((p) => setExact(p.granted)).catch(() => Linking.openSettings())} />
      </Card>
      <Card>
        <T bold size={17}>{t('backup')}</T>
        <Button icon="cloud-upload" label={t('doBackup')} disabled={busy} onPress={() => run(() => exportBackup(data))} />
        <Button outline icon="cloud-download" label={t('restore')} disabled={busy} onPress={() => confirm(t('confirmRestore'), () => run(async () => {
          const restored = await readBackup();
          if (!restored) return;
          update(() => restored);
          applyDirection(restored.settings.lang);
          Alert.alert('', t('success'), [{ text: t('ok'), onPress: () => reloadAppAsync() }], { cancelable: false });
        }))} />
      </Card>
    </Screen>
  );
}

export function Profile({ nav }: { nav: Nav }) {
  const { data, update, t, theme } = useStore();
  const p = data.profile;
  const set = (c: Partial<typeof p>) => update((d) => ({ ...d, profile: { ...d.profile, ...c } }));
  const choose = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6 });
      if (!r.canceled) set({ photo: await keepImage(r.assets[0].uri, 'profile') });
    } catch {
      Alert.alert('', t('failure'));
    }
  };
  const month = new Date().toISOString().slice(0, 7);
  const stats = [
    [t('total'), data.tasks.length],
    [t('done'), data.tasks.filter((x) => x.status === 'done').length],
    [t('thisMonth'), data.tasks.filter((x) => x.doneAt && new Date(x.doneAt).toISOString().slice(0, 7) === month).length],
  ] as const;
  return (
    <Screen title={t('profile')} onMenu={nav.menu}>
      <Card>
        <Pressable onPress={choose} accessibilityLabel={t('choosePhoto')} style={{ alignSelf: 'center' }}>
          {p.photo
            ? <Image source={{ uri: photoFile(p.photo).uri }} style={{ width: 130, height: 130, borderRadius: 65, borderWidth: 3, borderColor: theme.accent }} />
            : <Ionicons name="person-circle" size={130} color={theme.muted} />}
          <View style={{ position: 'absolute', bottom: 4, end: 4, backgroundColor: theme.accent, borderRadius: 20, padding: 8 }}>
            <Ionicons name="camera" size={20} color={theme.onAccent} />
          </View>
        </Pressable>
        <T bold size={20} style={{ textAlign: 'center' }}>{p.name}</T>
        {p.job ? <T muted style={{ textAlign: 'center' }}>{p.job}</T> : null}
      </Card>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {stats.map(([label, value]) => (
          <View key={label} style={{ flex: 1 }}>
            <Card>
              <T bold size={24} color={theme.accent} style={{ textAlign: 'center' }}>{ltr(value)}</T>
              <T muted size={12} style={{ textAlign: 'center' }}>{label}</T>
            </Card>
          </View>
        ))}
      </View>
      <Field label={t('name')} value={p.name} onChange={(name) => set({ name })} />
      <Field label={t('job')} value={p.job} onChange={(job) => set({ job })} />
    </Screen>
  );
}

export function About({ nav }: { nav: Nav }) {
  const { t, theme } = useStore();
  return (
    <Screen title={t('about')} onMenu={nav.menu}>
      <Card>
        <T bold size={22}>GOLDEN LOGISTICS</T>
        <T>{t('developer')}: BARAKA SAID</T>
        <T>{t('version')}: {ltr('2.1.0')}</T>
        <T muted>{t('contact')}:</T>
        <T color={theme.accent} bold onPress={() => Linking.openURL('mailto:saidbaraka605@gmail.com').catch(() => {})}>{ltr('saidbaraka605@gmail.com')}</T>
      </Card>
    </Screen>
  );
}
