import { useEffect, useRef, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { File, Paths } from 'expo-file-system';
import { requestPermissionsAsync, saveToLibraryAsync } from 'expo-media-library';
import { Asset } from 'expo-media-library/next';
import * as Sharing from 'expo-sharing';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import QRCode from 'react-native-qrcode-svg';
import { dateTime, decimal, money, upiUri } from '../../src/billing';
import { getInvoice, type Invoice } from '../../src/data';
import { useApp } from '../../src/state';
import { Button, Empty, Loading, Page, Txt, ui } from '../../src/ui';

const receipt = StyleSheet.create({
  paper: { backgroundColor: '#FFFFFF', padding: 15, gap: 15 },
  header: { borderBottomWidth: 2, borderColor: '#0D654B', paddingBottom: 14, gap: 5 },
  label: { fontSize: 11, fontWeight: '800', color: '#0D654B', letterSpacing: 1 },
  shop: { fontSize: 23, fontWeight: '800', color: '#10251E', flexShrink: 1 },
  text: { fontSize: 12, color: '#10251E', lineHeight: 17 },
  muted: { fontSize: 11, color: '#52675B', lineHeight: 15 },
  item: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#C8D9CE', paddingVertical: 8, gap: 3 },
  total: { backgroundColor: '#E4F2E9', padding: 10, borderRadius: 8, flexWrap: 'wrap' },
  qr: { alignItems: 'center', gap: 5, paddingTop: 3, borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#C8D9CE' },
  bold: { fontWeight: '700' },
});

function Receipt({ invoice, paper, qrSize, onLayout, onLogoReady }: {
  invoice: Invoice; paper: React.RefObject<View | null>; qrSize: number; onLayout: () => void; onLogoReady: () => void;
}) {
  const { shop, amounts } = invoice;
  return <View ref={paper} collapsable={false} style={receipt.paper} onLayout={onLayout}>
    <View style={receipt.header}>
      <Text style={receipt.label}>INVOICE</Text>
      <View style={ui.row}>
        {shop.logo && <Image source={{ uri: shop.logo }} onLoadEnd={onLogoReady}
          style={{ width: 49, height: 49, borderRadius: 8 }} accessibilityLabel="Shop logo" />}
        <Text style={receipt.shop}>{shop.name}</Text>
      </View>
      <Text style={receipt.text}>{shop.owner}</Text>
      <Text style={receipt.muted}>{shop.address}</Text>
      <Text style={receipt.muted}>{shop.phone}{shop.gst ? '  ·  GSTIN ' + shop.gst : ''}</Text>
    </View>
    <View style={{ gap: 3 }}>
      <Text style={[receipt.text, receipt.bold]}>{invoice.number}</Text>
      <Text style={receipt.muted}>{dateTime(invoice.created)}</Text>
    </View>
    <View>
      <View style={ui.apart}>
        <Text style={receipt.label}>ITEMS</Text>
        <Text style={receipt.label}>AMOUNT</Text>
      </View>
      {amounts.lines.map((item, index) => <View key={index} style={receipt.item}>
        <View style={[ui.apart, { alignItems: 'flex-start' }]}>
          <Text style={[receipt.text, receipt.bold, ui.fill]}>{item.name}</Text>
          <Text style={[receipt.text, receipt.bold, { flexShrink: 1, textAlign: 'right' }]}>{money(item.gross)}</Text>
        </View>
        <Text style={receipt.muted}>{item.quantity} × {money(item.price)}  ·  {decimal(item.rate).replace(/\.00$/, '')}% tax</Text>
      </View>)}
    </View>
    <View style={{ gap: 6 }}>
      <View style={ui.apart}><Text style={receipt.text}>Subtotal</Text><Text style={receipt.text}>{money(amounts.subtotal)}</Text></View>
      <View style={ui.apart}><Text style={receipt.text}>Discount</Text><Text style={receipt.text}>−{money(amounts.discount)}</Text></View>
      <View style={ui.apart}><Text style={receipt.text}>Tax</Text><Text style={receipt.text}>{money(amounts.tax)}</Text></View>
      <View style={[ui.apart, receipt.total]}>
        <Text style={receipt.label}>TOTAL PAYABLE</Text>
        <Text style={[receipt.text, { fontSize: 18, lineHeight: 24, fontWeight: '800' }]}>{money(amounts.total)}</Text>
      </View>
    </View>
    <View style={receipt.qr}>
      <View accessible accessibilityLabel={'UPI payment QR code for ' + money(amounts.total)}>
        <QRCode value={upiUri(shop, invoice.number, amounts.total)} size={qrSize} quietZone={26} ecl="M" />
      </View>
      <Text style={receipt.label}>SCAN TO PAY VIA UPI</Text>
      <Text style={[receipt.muted, { textAlign: 'center' }]}>{shop.upi}</Text>
    </View>
  </View>;
}

export default function InvoiceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const { colors, notify } = useApp();
  const { width } = useWindowDimensions();
  const paper = useRef<View>(null);
  const inProgress = useRef(false);
  const [invoice, setInvoice] = useState<Invoice | null>();
  const [error, setError] = useState('');
  const [layout, setLayout] = useState(false);
  const [logoReady, setLogoReady] = useState(false);
  const [action, setAction] = useState<'save' | 'share'>();
  useEffect(() => {
    let active = true;
    setInvoice(undefined);
    setError('');
    setLayout(false);
    setLogoReady(false);
    const numericId = Number(id);
    if (!Number.isSafeInteger(numericId) || numericId <= 0) { setInvoice(null); return; }
    getInvoice(db, numericId).then((value) => { if (active) setInvoice(value); })
      .catch(() => { if (active) setError('Could not open the saved invoice.'); });
    return () => { active = false; };
  }, [db, id]);

  async function exportImage(mode: 'save' | 'share') {
    if (!invoice || !paper.current || !layout || inProgress.current) return;
    inProgress.current = true;
    setAction(mode);
    setError('');
    let captured: string | undefined;
    try {
      if (mode === 'share' && !await Sharing.isAvailableAsync()) throw new Error('The device share sheet is unavailable.');
      if (mode === 'save' && Platform.OS === 'android' && Number(Platform.Version) < 30) {
        const permission = await requestPermissionsAsync(true);
        if (!permission.granted) { setError('Allow photo storage access to save the invoice.'); return; }
      }
      captured = await captureRef(paper, { format: 'png', result: 'tmpfile' });
      const file = new File(Paths.cache, invoice.number + '.png');
      if (file.exists) file.delete();
      new File(captured).copy(file);
      if (mode === 'save') {
        if (Platform.OS === 'android') await Asset.create(file.uri);
        else await saveToLibraryAsync(file.uri);
        notify('Invoice image saved to Photos.');
      } else {
        await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share invoice' });
      }
    } catch {
      setError(mode === 'save'
        ? 'Could not save the image. Check photo permissions and available storage, then try again.'
        : 'Could not open the share sheet for this invoice. Try again.');
    } finally {
      if (captured) releaseCapture(captured);
      inProgress.current = false;
      setAction(undefined);
    }
  }

  return <Page nested>
    {!!error && <Txt style={{ color: colors.danger }} accessibilityLiveRegion="polite">{error}</Txt>}
    {invoice === undefined ? !error && <Loading /> : invoice === null ?
      <Empty icon="receipt-outline" title="Invoice not found" description="Return to History to open a saved invoice." /> :
      <>
        <View style={ui.row}>
          <View style={ui.fill}>
            <Button label="Save image" icon="download-outline" variant="secondary" busy={action === 'save'}
              disabled={!layout || (!!invoice.shop.logo && !logoReady) || !!action} onPress={() => void exportImage('save')} />
          </View>
          <View style={ui.fill}>
            <Button label="Share" icon="share-social-outline" busy={action === 'share'}
              disabled={!layout || (!!invoice.shop.logo && !logoReady) || !!action} onPress={() => void exportImage('share')} />
          </View>
        </View>
        <Txt kind="small">The QR requests payment. BillBook does not verify payment status.</Txt>
        <View style={{ borderColor: colors.line, borderWidth: 1, borderRadius: 13, overflow: 'hidden' }}>
          <Receipt invoice={invoice} paper={paper} qrSize={Math.min(170, Math.max(108, width - 130))}
            onLayout={() => setLayout(true)} onLogoReady={() => setLogoReady(true)} />
        </View>
      </>}
  </Page>;
}
