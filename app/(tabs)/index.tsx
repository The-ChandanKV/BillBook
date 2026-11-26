import { useCallback, useState } from 'react';
import { AppState, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { dayStart, money } from '../../src/billing';
import { getDashboard, getShop } from '../../src/data';
import { InvoiceRow } from '../../src/invoice-row';
import { useApp } from '../../src/state';
import { Button, Card, Empty, Heading, Loading, Mark, Page, Txt, ui } from '../../src/ui';

export default function Dashboard() {
  const db = useSQLiteContext();
  const { colors, revision } = useApp();
  const [sales, setSales] = useState<Awaited<ReturnType<typeof getDashboard>>>();
  const [shop, setShop] = useState('');
  const [error, setError] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    let currentDay = dayStart().getTime();
    function load() {
      currentDay = dayStart().getTime();
      Promise.all([getDashboard(db), getShop(db)]).then(([next, profile]) => {
        if (active) { setSales(next); setShop(profile?.name ?? ''); setError(false); }
      }).catch(() => { if (active) setError(true); });
    }
    load();
    const timer = setInterval(() => { if (dayStart().getTime() !== currentDay) load(); }, 30000);
    const subscription = AppState.addEventListener('change', (value) => { if (value === 'active') load(); });
    return () => { active = false; clearInterval(timer); subscription.remove(); };
  }, [db, revision]));

  return <Page>
    <Heading title="Dashboard" subtitle={shop || 'BillBook · Smart Offline Billing'} action={<Mark icon="storefront-outline" size={50} />} />
    {error ? <Empty icon="alert-circle-outline" title="Sales unavailable" description="Reopen this tab to try again." /> : !sales ? <Loading /> : <>
      <View style={{ backgroundColor: colors.hero, borderRadius: 23, padding: 21, gap: 16 }}>
        <View style={{ gap: 7 }}>
          <Txt kind="overline" style={{ color: colors.heroMuted }}>TODAY’S SALES</Txt>
          <Txt adjustsFontSizeToFit numberOfLines={1} style={{ color: colors.heroText, fontSize: 42, lineHeight: 51,
            fontWeight: '800', letterSpacing: -1.5 }}>{money(sales.today)}</Txt>
        </View>
        <View style={[ui.apart, { borderTopWidth: 1, borderColor: '#FFFFFF32', paddingTop: 13 }]}>
          <View style={ui.fill}>
            <Txt kind="small" style={{ color: colors.heroMuted }}>Bills today</Txt>
            <Txt kind="amount" style={{ color: colors.heroText }}>{sales.count}</Txt>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt kind="small" style={{ color: colors.heroMuted }}>Average bill today</Txt>
            <Txt kind="amount" style={{ color: colors.heroText }}>{money(sales.average)}</Txt>
          </View>
        </View>
      </View>
      <Card style={ui.row}>
        <Mark icon="wallet-outline" />
        <View style={ui.fill}>
          <Txt kind="small">Total recorded sales</Txt>
          <Txt kind="amount">{money(sales.lifetime)}</Txt>
        </View>
      </Card>
      <Button label="Create a bill" icon="add" onPress={() => router.navigate('/new-bill')} />
      <View style={ui.apart}>
        <Txt kind="section" accessibilityRole="header">Recent transactions</Txt>
        <Button label="View all" variant="quiet" compact onPress={() => router.navigate('/history')} />
      </View>
      {sales.recent.length ? <View style={{ gap: 9 }}>
        {sales.recent.map((invoice) => <InvoiceRow key={invoice.id} invoice={invoice} />)}
      </View> : <Empty icon="receipt-outline" title="No bills yet" description="Your saved invoices will appear here." />}
    </>}
  </Page>;
}
