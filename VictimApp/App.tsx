import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  PermissionsAndroid,
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import { BleManager } from 'react-native-ble-plx';
import PushNotification from 'react-native-push-notification';

const APP_NAME = 'Alerta Protetivo';
const TARGET_NAME = 'ESP32_TAG';
let RSSI_THRESHOLD = -70;
const SAMPLES_FOR_ALERT = 3;
const COOLDOWN_MS = 10_000;

export default function App(): JSX.Element {
  const [scanning, setScanning] = useState(false);
  const [lastRssi, setLastRssi] = useState<number | null>(null);
  const [seenName, setSeenName] = useState<string | null>(null);
  const [lastAlertTime, setLastAlertTime] = useState<string | null>(null);

  const mgrRef = useRef<BleManager | null>(null);
  const consecutiveRef = useRef<number>(0);
  const lastAlertTs = useRef<number>(0);

  useEffect(() => {
    PushNotification.createChannel(
      {
        channelId: 'proximity-channel',
        channelName: 'Proximity Alerts',
        importance: 4,
        vibrate: true,
      },
      () => {}
    );
  }, []);

  useEffect(() => {
    mgrRef.current = new BleManager();

    (async () => {
      await requestAndroidPermissions();
      startScan();
    })();

    return () => {
      stopScan();
      mgrRef.current?.destroy();
      mgrRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function requestAndroidPermissions(): Promise<void> {
    if (Platform.OS !== 'android') return;

    const toRequest: string[] = [];
    toRequest.push(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
    toRequest.push(PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN);
    toRequest.push(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT);

    if (Platform.Version >= 33) {
      toRequest.push(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    }

    try {
      await PermissionsAndroid.requestMultiple(toRequest);
    } catch {}
  }

  function startScan(): void {
    const mgr = mgrRef.current;
    if (!mgr || scanning) return;

    setScanning(true);
    consecutiveRef.current = 0;
    setLastRssi(null);

    mgr.startDeviceScan(null, { allowDuplicates: true }, (error, device) => {
      if (error) return;
      if (!device) return;

      const name = (device.name || (device as any).localName || '').trim();
      if (!name) return;
      setSeenName(name);

      if (name === TARGET_NAME) {
        const rssi = device.rssi ?? -127;
        setLastRssi(rssi);

        if (rssi >= RSSI_THRESHOLD) {
          consecutiveRef.current += 1;
        } else {
          consecutiveRef.current = 0;
        }

        if (consecutiveRef.current >= SAMPLES_FOR_ALERT) {
          consecutiveRef.current = 0;
          triggerAlertIfAllowed(rssi);
        }
      }
    });
  }

  function stopScan(): void {
    setScanning(false);
    try {
      mgrRef.current?.stopDeviceScan();
    } catch {}
    consecutiveRef.current = 0;
  }

  function triggerAlertIfAllowed(rssi: number): void {
    const now = Date.now();
    if (now - lastAlertTs.current < COOLDOWN_MS) return;
    lastAlertTs.current = now;

    const timeStr = new Date(now).toLocaleTimeString('pt-BR', { hour12: false });
    setLastAlertTime(timeStr);

    Vibration.vibrate(800);

    PushNotification.localNotification({
      channelId: 'proximity-channel',
      title: 'Alerta de Aproximação',
      message: 'Agressor se aproximando. Afaste-se e busque um local seguro.',
      playSound: true,
      soundName: 'default',
      importance: 'high',
    });

    Alert.alert(
      'ALERTA',
      'Aproximação do agressor detectada. Afaste-se e procure um local seguro. Acione a polícia imediatamente.',
      [{ text: 'OK' }]
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.appTitle}>{APP_NAME}</Text>
          <Text style={styles.badge}>⚠️</Text>
        </View>

        <View style={styles.statusBox}>
          <Text style={styles.statusDot}>{scanning ? '🟢' : '⏸️'}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.statusTitle}>
              {scanning ? 'Escaneando…' : 'Pausado'}
            </Text>
            <Text style={styles.statusSub}>
              • Alvo: {TARGET_NAME}
              {'\n'}
              • Último Alerta: {lastAlertTime ? `às ${lastAlertTime}` : ''}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.actionBtn, !scanning ? styles.btnPrimary : styles.btnSecondary]}
            onPress={() => (scanning ? stopScan() : startScan())}
          >
            <Text style={styles.actionBtnText}>
              {scanning ? 'Pausar' : 'Retomar'}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.securityLabel}>Para sua segurança:</Text>

        <View style={styles.card}>
          <Text style={styles.cardIcon}>📍</Text>
          <Text style={styles.cardText}>
            Informe amigos e familiares sobre sua rotina e localização.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardIcon}>🤝</Text>
          <Text style={styles.cardText}>
            Mantenha contato com pessoas de confiança. Combine palavras-chave de emergência.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardIcon}>🔒</Text>
          <Text style={styles.cardText}>
            Mantenha sempre o telefone carregado, com Bluetooth e internet ativos.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardIcon}>🚨</Text>
          <Text style={styles.cardText}>
            Se o agressor se aproximar, vá para um local seguro e acione a polícia (190) imediatamente.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

/** =================== STYLES =================== **/
const BG = '#0E2A47';
const CARD = '#173A5F';
const TEXT = '#EAF2FB';
const MUTED = '#ADC6DB';
const ACCENT = '#FFB300';
const CTA = '#4DB6FF';

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  container: { flex: 1, paddingHorizontal: 20, paddingTop: 80 },

  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  appTitle: { flex: 1, color: TEXT, fontSize: 25, fontWeight: '800' },
  badge: {
    backgroundColor: '#FF3B30',
    color: 'white',
    fontSize: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    overflow: 'hidden',
  },

  securityLabel: {
    color: TEXT,
    fontSize: 20,
    fontWeight: '700',
    marginVertical: 8,
    opacity: 0.9,
  },

  card: {
    backgroundColor: CARD,
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  cardIcon: { fontSize: 30 },
  cardText: { color: TEXT, fontSize: 16, lineHeight: 22, flex: 1 },

  statusBox: {
    backgroundColor: CARD,
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  statusDot: { fontSize: 20 },
  statusTitle: { color: TEXT, fontSize: 16, fontWeight: '700' },
  statusSub: { color: MUTED, fontSize: 13, marginTop: 2 },

  actionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MUTED,
  },
  btnPrimary: {
    backgroundColor: CTA,
    borderColor: 'transparent',
  },
  btnSecondary: {
    backgroundColor: 'transparent',
  },
  actionBtnText: { color: 'white', fontWeight: '700' },
});
