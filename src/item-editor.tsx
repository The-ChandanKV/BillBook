import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { decimal, MAX_PRICE, parseDecimal, type ProductInput } from './billing';
import { useApp } from './state';
import { Button, Card, Field, Txt, ui } from './ui';

export function ItemEditor({ initial, title, action, onCancel, onSave }: {
  initial?: ProductInput; title: string; action: string;
  onCancel: () => void; onSave: (value: ProductInput) => Promise<void> | void;
}) {
  const { colors } = useApp();
  const [name, setName] = useState(initial?.name ?? '');
  const [price, setPrice] = useState(initial ? decimal(initial.price) : '');
  const [rate, setRate] = useState(initial ? decimal(initial.rate) : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    const parsedPrice = parseDecimal(price, MAX_PRICE);
    const parsedRate = parseDecimal(rate.trim() || '0', 10000);
    if (!name.trim() || parsedPrice === null || parsedRate === null) {
      setError('Enter a name, a price from ₹0 to ₹99,999.99 and a tax rate from 0% to 100%. Use up to two decimal places.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await onSave({ name: name.trim(), price: parsedPrice, rate: parsedRate });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save this item.');
    } finally {
      setBusy(false);
    }
  }

  return <Modal animationType="fade" transparent onRequestClose={() => { if (!busy) onCancel(); }}>
    <SafeAreaView style={[ui.fill, { backgroundColor: '#00000085' }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={ui.fill}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{
          flexGrow: 1, justifyContent: 'center', padding: 19,
        }}>
          <View style={{ width: '100%', maxWidth: 460, alignSelf: 'center' }}>
            <Card>
              <Txt kind="section" accessibilityRole="header">{title}</Txt>
              <Field label="Item name" value={name} onChangeText={setName} maxLength={80} autoCapitalize="words" />
              <Field label="Unit price (₹)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="0.00" maxLength={8} />
              <Field label="Tax (%)" value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder="0" maxLength={6} />
              {!!error && <Txt style={{ color: colors.danger }} accessibilityLiveRegion="polite">{error}</Txt>}
              <Button label={action} busy={busy} onPress={() => void submit()} />
              <Button label="Cancel" variant="quiet" disabled={busy} onPress={onCancel} />
            </Card>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </Modal>;
}
