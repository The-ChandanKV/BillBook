import { useCallback, useRef, useState } from 'react';
import { Alert, Modal, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  decimal, MAX_LINES, MAX_QUANTITY, money, parseDecimal, totals,
  type CartItem, type Discount, type Product, type ProductInput,
} from '../../src/billing';
import { getProducts, getShop, saveInvoice } from '../../src/data';
import { ItemEditor } from '../../src/item-editor';
import { useApp } from '../../src/state';
import { Button, Card, Choice, Empty, Field, Heading, IconButton, Loading, Mark, Page, Search, Txt, ui } from '../../src/ui';

function Catalogue({ products, onAdd, onClose }: { products: Product[]; onAdd: (product: Product) => void; onClose: () => void }) {
  const { colors } = useApp();
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(30);
  const matching = products.filter((product) => product.name.toLowerCase().includes(query.trim().toLowerCase()));
  return <Modal animationType="fade" onRequestClose={onClose}>
    <SafeAreaView style={[ui.fill, { backgroundColor: colors.background }]}>
      <View style={{ padding: 19, gap: 14, width: '100%', maxWidth: 680, alignSelf: 'center', flex: 1 }}>
        <View style={ui.apart}>
          <Txt kind="section" accessibilityRole="header">Add from catalogue</Txt>
          <IconButton label="Close catalogue" icon="close" onPress={onClose} />
        </View>
        <Search value={query} onChange={(value) => { setQuery(value); setLimit(30); }} placeholder="Search products" />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 9, paddingBottom: 12 }}>
          {matching.slice(0, limit).map((product) => <Card key={product.id} style={ui.row}>
            <View style={ui.fill}>
              <Txt kind="label">{product.name}</Txt>
              <Txt kind="small">{money(product.price)} · {decimal(product.rate).replace(/\.00$/, '')}% tax</Txt>
            </View>
            <IconButton label={'Add ' + product.name} icon="add" onPress={() => onAdd(product)} />
          </Card>)}
          {matching.length > limit && <Button label="Show more products" variant="secondary" onPress={() => setLimit(limit + 30)} />}
          {!matching.length && <Empty icon="cube-outline" title="No products found" description="Try a different search or add a custom item." />}
        </ScrollView>
      </View>
    </SafeAreaView>
  </Modal>;
}

export default function NewBill() {
  const db = useSQLiteContext();
  const { colors, revision, refresh, notify } = useApp();
  const [products, setProducts] = useState<Product[]>();
  const [profileReady, setProfileReady] = useState<boolean>();
  const [loadError, setLoadError] = useState(false);
  const [items, setItems] = useState<CartItem[]>([]);
  const [picker, setPicker] = useState<'catalogue' | 'custom' | null>(null);
  const [discountKind, setDiscountKind] = useState<Discount['kind']>('fixed');
  const [discountText, setDiscountText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nextItem = useRef(0);
  const saving = useRef(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    Promise.all([getProducts(db), getShop(db)]).then(([next, shop]) => {
      if (active) { setProducts(next); setProfileReady(!!shop); setLoadError(false); }
    }).catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [db, revision]));

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discountValue = parseDecimal(discountText.trim() || '0', discountKind === 'fixed' ? subtotal : 10000);
  const discount: Discount = { kind: discountKind, value: discountValue ?? 0 };
  const amounts = totals(items, discount);

  function editQuantity(key: string, change: number) {
    setItems((old) => old.map((item) => item.key === key
      ? { ...item, quantity: Math.max(1, Math.min(MAX_QUANTITY, item.quantity + change)) }
      : item));
    setError('');
  }
  function add(value: ProductInput, key: string) {
    const existing = items.find((item) => item.key === key);
    if (existing && existing.quantity >= MAX_QUANTITY) throw new Error('An item can have up to 999 units.');
    if (!existing && items.length >= MAX_LINES) throw new Error('An invoice can have up to 40 different items.');
    if (existing) editQuantity(key, 1);
    else setItems((old) => [...old, { ...value, key, quantity: 1 }]);
    setError('');
    setPicker(null);
  }
  function chooseProduct(product: Product) {
    try {
      // If a price changed while a bill was open, keep the older line at its original price.
      add(product, 'product-' + [product.id, product.name, product.price, product.rate].join(':'));
    } catch (failure) {
      setPicker(null);
      notify(failure instanceof Error ? failure.message : 'Could not add this item.');
    }
  }
  function reset() {
    setItems([]);
    setDiscountKind('fixed');
    setDiscountText('');
    setError('');
  }
  async function finish() {
    if (saving.current || discountValue === null) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      const invoice = await saveInvoice(db, items, discount);
      reset();
      refresh();
      notify('Invoice saved.');
      router.push({ pathname: '/invoice/[id]', params: { id: invoice.id } });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save the bill.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return <Page>
    <Heading title="New bill" subtitle="Build a bill and create a UPI invoice." action={<Mark icon="bag-add-outline" size={48} />} />
    {profileReady === false && <Card>
      <Txt kind="label">Set up your shop</Txt>
      <Txt kind="muted">Save your shop details and UPI ID to complete a bill.</Txt>
      <Button label="Go to settings" variant="secondary" onPress={() => router.navigate('/settings')} />
    </Card>}
    {loadError && <Txt style={{ color: colors.danger }}>Shop or catalogue unavailable. Reopen this tab to try again.</Txt>}
    <View style={ui.row}>
      <View style={ui.fill}><Button label="Catalogue" icon="cube-outline" disabled={!products || busy}
        onPress={() => setPicker('catalogue')} /></View>
      <View style={ui.fill}><Button label="Custom item" icon="add" variant="secondary" disabled={busy}
        onPress={() => setPicker('custom')} /></View>
    </View>
    <View style={ui.apart}>
      <Txt kind="section" accessibilityRole="header">Items ({items.length})</Txt>
      {items.length > 0 && <Button label="Clear bill" compact variant="danger" disabled={busy} onPress={() =>
        Alert.alert('Clear this bill?', 'All draft items and the discount will be removed.', [
          { text: 'Cancel', style: 'cancel' }, { text: 'Clear', style: 'destructive', onPress: reset },
        ])} />}
    </View>
    {!items.length ? <Empty icon="basket-outline" title="Your bill is empty" description="Add a catalogue product or enter a custom item." /> :
      <View style={{ gap: 9 }}>
        {items.map((item) => <Card key={item.key} style={{ padding: 13 }}>
          <View style={ui.apart}>
            <View style={ui.fill}>
              <Txt kind="label">{item.name}</Txt>
              <Txt kind="small">{money(item.price)} each · {decimal(item.rate).replace(/\.00$/, '')}% tax</Txt>
            </View>
            <IconButton label={'Remove ' + item.name} icon="trash-outline" danger disabled={busy}
              onPress={() => { setItems((old) => old.filter((entry) => entry.key !== item.key)); setError(''); }} />
          </View>
          <View style={ui.apart}>
            <View style={[ui.row, { gap: 9 }]}>
              <IconButton label={'Decrease ' + item.name + ' quantity'} icon="remove"
                disabled={busy || item.quantity === 1} onPress={() => editQuantity(item.key, -1)} />
              <Txt kind="label" accessibilityLabel={'Quantity ' + item.quantity}>{item.quantity}</Txt>
              <IconButton label={'Increase ' + item.name + ' quantity'} icon="add"
                disabled={busy || item.quantity === MAX_QUANTITY} onPress={() => editQuantity(item.key, 1)} />
            </View>
            <Txt kind="label" style={{ flexShrink: 1, textAlign: 'right' }}>{money(item.price * item.quantity)}</Txt>
          </View>
        </Card>)}
        <Card>
          <Txt kind="section">Bill summary</Txt>
          <View style={ui.wrap}>
            <Choice label="Amount (₹)" active={discountKind === 'fixed'} onPress={() => {
              if (!busy && discountKind !== 'fixed') { setDiscountKind('fixed'); setDiscountText(''); setError(''); }
            }} />
            <Choice label="Percent (%)" active={discountKind === 'percent'} onPress={() => {
              if (!busy && discountKind !== 'percent') { setDiscountKind('percent'); setDiscountText(''); setError(''); }
            }} />
          </View>
          <Field label={discountKind === 'fixed' ? 'Discount amount (₹)' : 'Discount rate (%)'} value={discountText}
            onChangeText={(value) => { setDiscountText(value); setError(''); }} placeholder="0.00"
            keyboardType="decimal-pad" editable={!busy} maxLength={discountKind === 'fixed' ? 14 : 6} />
          {discountValue === null && <Txt kind="small" style={{ color: colors.danger }}>
            Enter up to two decimal places and a discount within the subtotal or 0–100%.
          </Txt>}
          <View style={ui.apart}><Txt kind="muted">Subtotal</Txt><Txt>{money(amounts.subtotal)}</Txt></View>
          <View style={ui.apart}><Txt kind="muted">Discount</Txt><Txt>−{money(amounts.discount)}</Txt></View>
          <View style={ui.apart}><Txt kind="muted">Tax</Txt><Txt>{money(amounts.tax)}</Txt></View>
          <View style={[ui.apart, ui.rule, { borderColor: colors.line, flexWrap: 'wrap' }]}>
            <Txt kind="label">Total payable</Txt><Txt kind="amount" style={{ color: colors.accent }}>{money(amounts.total)}</Txt>
          </View>
          {discountValue !== null && amounts.total === 0 && <Txt kind="small">A UPI invoice needs a payable amount of at least ₹0.01.</Txt>}
          {!!error && <Txt style={{ color: colors.danger }} accessibilityLiveRegion="polite">{error}</Txt>}
          {profileReady === undefined && !loadError && <Loading />}
          <Button label="Save and preview invoice" icon="receipt-outline" busy={busy}
            disabled={!profileReady || discountValue === null || amounts.total === 0} onPress={() => void finish()} />
        </Card>
      </View>}
    {picker === 'catalogue' && !!products && <Catalogue products={products} onAdd={chooseProduct} onClose={() => setPicker(null)} />}
    {picker === 'custom' && <ItemEditor title="Add custom item" action="Add to bill" onCancel={() => setPicker(null)}
      onSave={(value) => add(value, 'custom-' + ++nextItem.current)} />}
  </Page>;
}
