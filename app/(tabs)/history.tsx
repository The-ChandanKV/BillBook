import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { dayOffset, dayStart } from '../../src/billing';
import { listInvoices, type InvoiceSummary } from '../../src/data';
import { InvoiceRow } from '../../src/invoice-row';
import { Button, Choice, Empty, Heading, Loading, Mark, Page, Search, ui } from '../../src/ui';

const filters = ['All dates', 'Today', 'Last 7 days', 'This month'] as const;
type Filter = typeof filters[number];
const pageSize = 20;

function range(filter: Filter) {
  const today = dayStart();
  if (filter === 'All dates') return [0, Number.MAX_SAFE_INTEGER] as const;
  const end = dayOffset(today, 1).getTime();
  if (filter === 'Today') return [today.getTime(), end] as const;
  if (filter === 'Last 7 days') return [dayOffset(today, -6).getTime(), end] as const;
  return [new Date(today.getFullYear(), today.getMonth(), 1).getTime(), end] as const;
}

export default function History() {
  const db = useSQLiteContext();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('All dates');
  const [visible, setVisible] = useState(pageSize);
  const [invoices, setInvoices] = useState<InvoiceSummary[]>();
  const [error, setError] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    function load() {
      listInvoices(db, query, ...range(filter), visible + 1).then((next) => {
        if (active) { setInvoices(next); setError(false); }
      }).catch(() => { if (active) setError(true); });
    }
    const delay = setTimeout(load, 90);
    const timer = setInterval(load, 30000);
    return () => { active = false; clearTimeout(delay); clearInterval(timer); };
  }, [db, query, filter, visible]));

  return <Page>
    <Heading title="History" subtitle="Find, preview and share saved invoices." action={<Mark icon="receipt-outline" size={48} />} />
    <Search value={query} onChange={(value) => { setQuery(value); setVisible(pageSize); }}
      placeholder="Search invoice, shop or item" />
    <View style={ui.wrap}>
      {filters.map((value) => <Choice key={value} label={value} active={filter === value}
        onPress={() => { setFilter(value); setVisible(pageSize); }} />)}
    </View>
    {error ? <Empty icon="alert-circle-outline" title="History unavailable" description="Reopen this tab to try again." /> :
      !invoices ? <Loading /> : !invoices.length ?
        <Empty icon="receipt-outline" title="No invoices found"
          description={filter !== 'All dates' || !!query ? 'Try another search or date filter.' : 'Saved bills will appear here.'} /> :
        <View style={{ gap: 9 }}>
          {invoices.slice(0, visible).map((invoice) => <InvoiceRow invoice={invoice} key={invoice.id} />)}
          {invoices.length > visible && <Button label="Show more invoices" variant="secondary"
            onPress={() => setVisible(visible + pageSize)} />}
        </View>}
  </Page>;
}
