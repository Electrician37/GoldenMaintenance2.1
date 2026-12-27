import { Ionicons } from '@expo/vector-icons';
import { reloadAppAsync } from 'expo';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import Storage from 'expo-sqlite/kv-store';
import { useEffect, useState } from 'react';
import { BackHandler, I18nManager, Image, Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ltr } from './src/logic';
import type { Nav, Route } from './src/nav';
import { Camera } from './src/screens/Camera';
import { Dashboard } from './src/screens/Dashboard';
import { Equipment, History, Preventive } from './src/screens/Equipment';
import { About, applyDirection, Profile, Settings } from './src/screens/Settings';
import { TaskDetail } from './src/screens/TaskDetail';
import { TaskForm } from './src/screens/TaskForm';
import { photoFile } from './src/services/files';
import { StoreProvider, useStore } from './src/store';
import { T, type IconName } from './src/ui';

const menuItems = [
  ['dashboard', 'grid'], ['equipment', 'construct'], ['preventive', 'repeat'], ['profile', 'person'],
  ['settings', 'settings'], ['about', 'information-circle'],
] as const;

function Main() {
  const { data, t, theme, lang } = useStore();
  const [stack, setStack] = useState<Route[]>([{ name: 'dashboard' }]);
  const [drawer, setDrawer] = useState(false);
  const route = stack[stack.length - 1];
  const nav: Nav = {
    push: (r) => setStack((s) => [...s, r]),
    replace: (r) => setStack((s) => [...s.slice(0, -1), r]),
    back: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)),
    menu: () => setDrawer(true),
  };

  // First start in Arabic needs one reload to mirror the layout. The flag prevents a reload loop.
  useEffect(() => {
    const rtl = lang === 'ar';
    if (I18nManager.isRTL === rtl) Storage.removeItemSync('dirTried');
    else if (!Storage.getItemSync('dirTried')) {
      Storage.setItemSync('dirTried', '1');
      applyDirection(lang);
      reloadAppAsync();
    }
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length <= 1) return false;
      nav.back();
      return true;
    });
    return () => sub.remove();
  }, [stack.length]);

  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const taskId = response?.notification.request.content.data?.taskId;
    if (typeof taskId === 'string') {
      nav.push({ name: 'detail', taskId });
      Notifications.clearLastNotificationResponse();
    }
  }, [response]);

  const screen = () => {
    switch (route.name) {
      case 'dashboard': return <Dashboard nav={nav} />;
      case 'form': return <TaskForm nav={nav} taskId={route.taskId} componentCode={route.componentCode} />;
      case 'detail': return <TaskDetail nav={nav} taskId={route.taskId} />;
      case 'camera': return <Camera nav={nav} taskId={route.taskId} />;
      case 'history': return <History nav={nav} code={route.code} />;
      case 'equipment': return <Equipment nav={nav} />;
      case 'preventive': return <Preventive nav={nav} />;
      case 'settings': return <Settings nav={nav} />;
      case 'profile': return <Profile nav={nav} />;
      case 'about': return <About nav={nav} />;
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      {/* The key resets a screen's local state when the destination changes. */}
      <View key={`${stack.length}-${route.name}`} style={{ flex: 1 }}>{screen()}</View>
      <Modal visible={drawer} transparent animationType="fade" onRequestClose={() => setDrawer(false)}>
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <SafeAreaView style={{ width: '78%', backgroundColor: theme.card }}>
            <ScrollView contentContainerStyle={{ padding: 12, gap: 6 }}>
              <Pressable onPress={() => { setDrawer(false); setStack([{ name: 'dashboard' }, { name: 'profile' }]); }}
                style={{ backgroundColor: theme.accent, borderRadius: theme.radius, padding: 14, gap: 10, marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  {data.profile.photo
                    ? <Image source={{ uri: photoFile(data.profile.photo).uri }} style={{ width: 62, height: 62, borderRadius: 31, borderWidth: 2, borderColor: theme.onAccent }} />
                    : <Ionicons name="person-circle" size={62} color={theme.onAccent} />}
                  <View style={{ flex: 1 }}>
                    <T bold size={18} color={theme.onAccent}>{data.profile.name || t('profile')}</T>
                    <T size={13} color={theme.onAccent}>{data.profile.job || 'GOLDEN LOGISTICS'}</T>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 16 }}>
                  <T bold color={theme.onAccent}>{t('pending')}: {ltr(data.tasks.filter((x) => x.status !== 'done').length)}</T>
                  <T bold color={theme.onAccent}>{t('done')}: {ltr(data.tasks.filter((x) => x.status === 'done').length)}</T>
                </View>
              </Pressable>
              {menuItems.map(([name, icon]) => (
                <Pressable key={name} onPress={() => { setDrawer(false); setStack(name === 'dashboard' ? [{ name }] : [{ name: 'dashboard' }, { name }]); }}
                  style={{ minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 12, borderRadius: theme.radius, backgroundColor: route.name === name ? theme.bg : 'transparent' }}>
                  <Ionicons name={icon as IconName} size={24} color={theme.accent} />
                  <T size={16}>{t(name)}</T>
                </Pressable>
              ))}
            </ScrollView>
          </SafeAreaView>
          <Pressable style={{ flex: 1, backgroundColor: '#0008' }} onPress={() => setDrawer(false)} />
        </View>
      </Modal>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Main />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
