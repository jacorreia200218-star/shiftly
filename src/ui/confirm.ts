import { Alert, Platform } from 'react-native';

/** Confirmação nativa (Alert no iOS; window.confirm na pré-visualização web). */
export function confirm(title: string, message: string, onOk: () => void, okLabel = 'Eliminar', destructive = true) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onOk();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancelar', style: 'cancel' },
    { text: okLabel, style: destructive ? 'destructive' : 'default', onPress: onOk },
  ]);
}
