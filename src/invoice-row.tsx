import { Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { dateTime, money } from './billing';
import type { InvoiceSummary } from './data';
import { useApp } from './state';
import { Card, Mark, Txt, ui } from './ui';

export function InvoiceRow({ invoice }: { invoice: InvoiceSummary }) {
  const { colors } = useApp();
  return <Pressable accessibilityRole="button" accessibilityLabel={invoice.number + ', ' + money(invoice.total)}
    onPress={() => router.push({ pathname: '/invoice/[id]', params: { id: invoice.id } })}
    style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
    <Card style={[ui.apart, { padding: 13 }]}>
      <Mark icon="receipt-outline" size={38} />
      <View style={[ui.fill, { gap: 4 }]}>
        <Txt kind="label" numberOfLines={1}>{invoice.number}</Txt>
        <Txt kind="small">{dateTime(invoice.created)}</Txt>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 3 }}>
        <Txt kind="label" style={{ color: colors.accent }}>{money(invoice.total)}</Txt>
        <Ionicons name="chevron-forward" size={13} color={colors.muted} />
      </View>
    </Card>
  </Pressable>;
}
