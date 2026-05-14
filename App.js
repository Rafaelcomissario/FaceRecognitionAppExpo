import React, { useRef, useState, useEffect } from 'react';
import { Button, View, Alert, StyleSheet } from 'react-native';
import { Camera } from 'expo-camera';

export const VERIFICATION_API_URL = 'https://api.seudominio.com/verify-facial';

/**e
 * @typedef {'center' | 'left' | 'right' | 'up' | 'down'} PoseKey
 */

/**
 * @typedef {Record<PoseKey, string>} CapturesByPose
 */
function fileUri(path) {
  const normalized = path.replace(/\\/g, '/');
  if (normalized.startsWith('file://')) {
    return normalized;
  }
  return `file://${normalized}`;
}

async function submitFaceVerification(endpoint, captures) {
  const form = new FormData();
  Object.entries(captures).forEach(([pose, filePath]) => {
    form.append(
      pose,
      {
        uri: fileUri(filePath),
        type: 'image/jpeg',
        name: `${pose}.jpg`,
      }
    );
  });

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: form,
  });

  const text = await response.text();
  if (!response.ok) throw new Error(text || `HTTP ${response.status}`);

  try {
    const data = JSON.parse(text);
    if (typeof data === 'boolean') return data;
    if (data?.verified !== undefined) return data.verified;
    if (data?.success !== undefined) return data.success;
    if (data?.match !== undefined) return data.match;
  } catch {}
  return text.trim().toLowerCase() === 'true';
}

export default function App() {
  const cameraRef = useRef(null);
  const [permission, setPermission] = useState(null);
  const [captures, setCaptures] = useState({});

  useEffect(() => {
    (async () => {
      const { status } = await Camera.requestCameraPermissionsAsync();
      setPermission(status === 'granted');
    })();
  }, []);

  const takePhoto = async (pose) => {
    if (cameraRef.current) {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      setCaptures((prev) => ({ ...prev, [pose]: photo.uri }));
      Alert.alert(`Foto capturada: ${pose}`);
    }
  };

  const verify = async () => {
    if (Object.keys(captures).length === 5) {
      try {
        const result = await submitFaceVerification(VERIFICATION_API_URL, captures);
        Alert.alert(result ? 'Verificação OK' : 'Falhou');
      } catch (err) {
        Alert.alert('Erro', err.message);
      }
    } else {
      Alert.alert('Capture todas as poses primeiro!');
    }
  };

  if (!permission) {
    return <View style={styles.container}><Button title="Permitir câmera" onPress={() => {}} /></View>;
  }

  return (
    <View style={{ flex: 1 }}>
      <Camera style={{ flex: 1 }} ref={cameraRef} />
      <View style={styles.buttons}>
        <Button title="Center" onPress={() => takePhoto('center')} />
        <Button title="Left" onPress={() => takePhoto('left')} />
        <Button title="Right" onPress={() => takePhoto('right')} />
        <Button title="Up" onPress={() => takePhoto('up')} />
        <Button title="Down" onPress={() => takePhoto('down')} />
      </View>
      <Button title="Verify" onPress={verify} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  buttons: { flexDirection: 'row', justifyContent: 'space-around' },
});
