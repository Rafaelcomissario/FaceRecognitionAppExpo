import React, { useCallback, useState } from 'react';
import { View, Alert, StyleSheet } from 'react-native';
import FaceLivenessCamera from './components/FaceLivenessCamera';

export const VERIFICATION_API_URL = 'https://api.seudominio.com/verify-facial';

function fileUri(path) {
  const normalized = path.replace(/\\/g, '/');
  if (normalized.startsWith('file://')) return normalized;
  return `file://${normalized}`;
}

async function submitFaceVerification(endpoint, photoUri) {
  const form = new FormData();
  form.append('face', {
    uri: fileUri(photoUri),
    type: 'image/jpeg',
    name: 'face.jpg',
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
  const [processing, setProcessing] = useState(false);

  const handleCapture = useCallback(async (uri) => {
    setProcessing(true);
    try {
      const result = await submitFaceVerification(VERIFICATION_API_URL, uri);
      Alert.alert(result ? 'Verification OK' : 'Verification Failed');
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setProcessing(false);
    }
  }, []);

  return (
    <View style={styles.container}>
      <FaceLivenessCamera
        size={300}
        onCapture={handleCapture}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
});
