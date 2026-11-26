import { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { decimal, money, type Product, type ProductInput } from '../../src/billing';
import { deleteProduct, getProducts, saveProduct } from '../../src/data';
import { ItemEditor } from '../../src/item-editor';
import { useApp } from '../../src/state';
import { Button, Card, Empty, Heading, IconButton, Loading, Mark, Page, Search, Txt, ui } from '../../src/ui';

export default function Products() {
  const db = useSQLiteContext();
  const { colors, refresh, revision, notify } = useApp();
  const [products, setProducts] = useState<Product[]>();
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(30);
  const [editor, setEditor] = useState<Product | 'new' | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    getProducts(db).then((rows) => { if (active) { setProducts(rows); setError(false); } })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [db, revision]));

  async function submit(value: ProductInput) {
    await saveProduct(db, value, editor && editor !== 'new' ? editor.id : undefined);
    notify(editor === 'new' ? 'Product added.' : 'Product updated.');
    setEditor(null);
    refresh();
  }
  function remove(product: Product) {
    Alert.alert('Delete product?', 'Remove ' + product.name + ' from your catalogue?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => {
        void deleteProduct(db, product.id).then(() => {
          notify('Product deleted.');
          refresh();
        }).catch(() => notify('Could not delete the product.'));
      } },
    ]);
  }

  const matches = products?.filter((product) => product.name.toLowerCase().includes(query.trim().toLowerCase()));
  return <Page>
    <Heading title="Products" subtitle="Manage your catalogue and prices." action={<Mark icon="cube-outline" size={48} />} />
    <Button label="Add product" icon="add" onPress={() => setEditor('new')} />
    <Search value={query} onChange={(value) => { setQuery(value); setLimit(30); }} placeholder="Search products" />
    {error ? <Empty icon="alert-circle-outline" title="Catalogue unavailable" description="Reopen this tab to try again." /> :
      !matches ? <Loading /> : matches.length === 0 ?
        <Empty icon="cube-outline" title={query.trim() ? 'No matching products' : 'Your catalogue is empty'}
          description={query.trim() ? 'Try another product name.' : 'Add a product to use it on your next bill.'} /> :
        <View style={{ gap: 9 }}>
          {matches.slice(0, limit).map((product) => <Card key={product.id} style={[ui.row, { padding: 12, gap: 9 }]}>
            <View style={[ui.fill, { gap: 4 }]}>
              <Txt kind="label">{product.name}</Txt>
              <Txt kind="small"><Txt kind="label" style={{ color: colors.accent }}>{money(product.price)}</Txt>
                {'  ·  ' + decimal(product.rate).replace(/\.00$/, '') + '% tax'}</Txt>
            </View>
            <IconButton label={'Edit ' + product.name} icon="create-outline" onPress={() => setEditor(product)} />
            <IconButton label={'Delete ' + product.name} icon="trash-outline" onPress={() => remove(product)} danger />
          </Card>)}
          {matches.length > limit && <Button label="Show more products" variant="secondary" onPress={() => setLimit(limit + 30)} />}
        </View>}
    {!!editor && <ItemEditor initial={editor === 'new' ? undefined : editor}
      title={editor === 'new' ? 'Add product' : 'Edit product'} action="Save product"
      onCancel={() => setEditor(null)} onSave={submit} />}
  </Page>;
}
