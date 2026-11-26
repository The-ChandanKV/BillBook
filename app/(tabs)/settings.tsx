import { useEffect, useState } from 'react';
import { Alert, Image, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { emptyShop, validateShop, type Appearance, type Shop } from '../../src/billing';
import { demoShop, getShop, saveShop } from '../../src/data';
import { useApp } from '../../src/state';
import { Button, Card, Choice, Field, Heading, Loading, Mark, Page, Txt, ui } from '../../src/ui';

const modes: { value: Appearance; label: string }[] = [
  { value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' },
];
type ShopField = Exclude<keyof Shop, 'logo'>;

export default function Settings() {
  const db = useSQLiteContext();
  const { appearance, changeAppearance, colors, notify, refresh } = useApp();
  const [shop, setShop] = useState<Shop>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [changingMode, setChangingMode] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    getShop(db).then((value) => { if (active) { setShop(value ?? emptyShop); setError(''); } })
      .catch(() => { if (active) setError('Could not load your shop profile.'); });
    return () => { active = false; };
  }, [db, reload]);

  function edit(field: ShopField, value: string) {
    setShop((old) => old && { ...old, [field]: value });
    setError('');
  }
  async function pickLogo() {
    setPicking(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
      if (result.canceled) return;
      const asset = result.assets[0];
      const size = asset.height > asset.width
        ? { height: Math.min(asset.height, 256) }
        : { width: Math.min(asset.width || 256, 256) };
      const context = ImageManipulator.manipulate(asset.uri);
      try {
        context.resize(size);
        const image = await context.renderAsync();
        try {
          const rendered = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.78, base64: true });
          if (!rendered.base64) throw new Error('Could not encode the logo.');
          setShop((old) => old && { ...old, logo: 'data:image/jpeg;base64,' + rendered.base64 });
          notify('Logo selected. Save the profile to keep it.');
        } finally {
          image.release();
        }
      } finally {
        context.release();
      }
    } catch {
      notify('Could not open or process the selected image.');
    } finally {
      setPicking(false);
    }
  }
  async function submit() {
    if (!shop || busy || picking) return;
    const cleaned = {
      name: shop.name.trim(), owner: shop.owner.trim(), address: shop.address.trim(), phone: shop.phone.trim(),
      upi: shop.upi.trim(), gst: shop.gst.trim().toUpperCase(), logo: shop.logo,
    };
    const validation = validateShop(cleaned);
    if (validation) { setError(validation); return; }
    setBusy(true);
    try {
      await saveShop(db, cleaned);
      setShop(cleaned);
      setError('');
      refresh();
      notify('Shop profile saved.');
    } catch {
      setError('Could not save your shop profile. Try again.');
    } finally {
      setBusy(false);
    }
  }
  async function setMode(value: Appearance) {
    if (changingMode) return;
    setChangingMode(true);
    try { await changeAppearance(value); }
    catch { notify('Could not save appearance.'); }
    finally { setChangingMode(false); }
  }

  return <Page>
    <Heading title="Settings" subtitle="Manage your shop profile and appearance." action={<Mark icon="settings-outline" size={48} />} />
    <Card>
      <Txt kind="section" accessibilityRole="header">Shop profile</Txt>
     ={!shop ? error ? <>
        <Txt style={{ color: colors.danger }}>{error}</Txt>
        <Button label="Retry" onPress={() => { setError(''); setReload((value) => value + 1); }} />
      </> : <Loading /> : <>
        <View style={ui.row}>
          {shop.logo ? <Image source={{ uri: shop.logo }} accessibilityLabel="Shop logo"
            style={{ width: 61, height: 61, borderRadius: 12 }} /> : <Mark icon="storefront-outline" size={61} />}
          <View style={[ui.fill, { gap: 4 }]}>
            <Button label={shop.logo ? 'Change logo' : 'Choose logo'} variant="secondary" compact icon="image-outline"
              busy={picking} disabled={busy} onPress={() => void pickLogo()} />
            {!!shop.logo && <Button label="Remove logo" variant="quiet" compact disabled={busy || picking}
              onPress={() => setShop({ ...shop, logo: null })} />}
          </View>
        </View>
        <Field label="Shop name" value={shop.name} onChangeText={(value) => edit('name', value)} maxLength={80} editable={!busy} />
        <Field label="Owner name" value={shop.owner} onChangeText={(value) => edit('owner', value)} maxLength={80} editable={!busy} />
        <Field label="Address" value={shop.address} onChangeText={(value) => edit('address', value)}
          maxLength={240} multiline editable={!busy} />
        <Field label="Phone number" value={shop.phone} onChangeText={(value) => edit('phone', value)}
          keyboardType="phone-pad" maxLength={24} editable={!busy} />
        <Field label="UPI ID" value={shop.upi} onChangeText={(value) => edit('upi', value)} placeholder="name@bank"
          autoCapitalize="none" autoCorrect={false} keyboardType="email-address" maxLength={133} editable={!busy} />
        <Field label="GSTIN (optional)" value={shop.gst} onChangeText={(value) => edit('gst', value)} autoCapitalize="characters"
          autoCorrect={false} maxLength={15} editable={!busy} />
        {!!error && <Txt style={{ color: colors.danger }} accessibilityLiveRegion="polite">{error}</Txt>}
        <Button label="Save profile" icon="checkmark" busy={busy} disabled={picking} onPress={() => void submit()} />
        <Button label="Fill demo profile" variant="quiet" disabled={busy || picking} onPress={() =>
          Alert.alert('Fill with sample details?', 'This fills the form with fictional information and a placeholder UPI ID.',
            [{ text: 'Cancel', style: 'cancel' }, { text: 'Fill form', onPress: () => { setShop(demoShop); setError(''); } }])} />
      </>}
    </Card>
    <Card>
      <Txt kind="section" accessibilityRole="header">Appearance</Txt>
      <View style={ui.wrap}>{modes.map(({ value, label }) =>
        <Choice key={value} label={label} active={appearance === value} onPress={() => void setMode(value)} />)}</View>
    </Card>
  </Page>;
}
