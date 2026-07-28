import { View, Text, StyleSheet, FlatList, SectionList, ActivityIndicator, TouchableOpacity, TextInput, Alert } from 'react-native';
import { useState, useCallback, useMemo } from 'react';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { LogoWatermark } from '../components/LogoWatermark';
import { useShoppingList } from '../hooks/useShoppingList';
import { usePantry } from '../hooks/usePantry';
import { useTheme } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';
import { ShoppingListItem, PantryItem } from '../types';
import { categorizeIngredient, CATEGORY_ORDER } from '../lib/ingredientCategories';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';

const escapeHtml = (str: string) => str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

type ViewMode = 'list' | 'pantry';

export const ShoppingListScreen = () => {
  const theme = useTheme();
  const navigation = useNavigation<any>();
  const shoppingList = useShoppingList();
  const pantry = usePantry();

  const [view, setView] = useState<ViewMode>('list');
  const [itemName, setItemName] = useState('');
  const [itemAmount, setItemAmount] = useState('');
  const [itemUnit, setItemUnit] = useState('');

  useFocusEffect(useCallback(() => {
    shoppingList.refresh();
    pantry.refresh();
  }, []));

  const resetInput = () => { setItemName(''); setItemAmount(''); setItemUnit(''); };

  const handleAdd = async () => {
    if (!itemName.trim()) return;
    const amount = itemAmount.trim() ? parseFloat(itemAmount) : undefined;
    if (view === 'list') {
      await shoppingList.addManualItem(itemName, amount, itemUnit);
    } else {
      await pantry.addItem(itemName, amount, itemUnit);
    }
    resetInput();
  };

  const confirmRemoveListItem = (id: string) => {
    Alert.alert('Eintrag entfernen?', 'Möchtest du diesen Eintrag aus der Einkaufsliste löschen?', [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Entfernen', style: 'destructive', onPress: () => shoppingList.removeItem(id) },
    ]);
  };

  const confirmRemovePantryItem = (id: string) => {
    Alert.alert('Eintrag entfernen?', 'Möchtest du diese Zutat aus dem Lager löschen?', [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Entfernen', style: 'destructive', onPress: () => pantry.removeItem(id) },
    ]);
  };

  const confirmClearPantry = () => {
    Alert.alert('Lager leeren?', 'Alle Einträge im Lager werden gelöscht. Das kann nicht rückgängig gemacht werden.', [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Leeren', style: 'destructive', onPress: () => pantry.clearAll() },
    ]);
  };

  const exportCsv = async () => {
    if (shoppingList.items.length === 0) return;
    try {
      const header = 'Zutat,Menge,Einheit,Erledigt';
      const rows = shoppingList.items.map(i =>
        [i.name, i.amount ?? '', i.unit ?? '', i.checked ? 'ja' : 'nein']
          .map(v => `"${String(v).replace(/"/g, '""')}"`)
          .join(',')
      );
      const csv = [header, ...rows].join('\n');

      const file = new File(Paths.cache, `einkaufsliste-${Date.now()}.csv`);
      file.create({ overwrite: true });
      file.write(csv);

      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        Alert.alert('Teilen nicht verfügbar', 'Auf diesem Gerät ist keine Teilen-Funktion verfügbar.');
        return;
      }
      await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Einkaufsliste teilen' });
    } catch (err) {
      console.error(err);
      Alert.alert('Fehler', 'Einkaufsliste konnte nicht exportiert werden.');
    }
  };

  const exportPdf = async () => {
    if (shoppingList.items.length === 0) return;
    try {
      const sectionsHtml = listSections.map(section => `
        <h2>${escapeHtml(section.title)}</h2>
        <ul>
          ${section.data.map(item => {
            const line = escapeHtml(`${item.amount != null ? item.amount + ' ' : ''}${item.unit ? item.unit + ' ' : ''}${item.name}`);
            return `<li${item.checked ? ' style="text-decoration: line-through; color: #888;"' : ''}>${line}</li>`;
          }).join('')}
        </ul>
      `).join('');
      const html = `
        <html>
          <body style="font-family: -apple-system, Helvetica, sans-serif; padding: 24px;">
            <h1>Einkaufsliste</h1>
            ${sectionsHtml}
          </body>
        </html>
      `;

      const { uri } = await Print.printToFileAsync({ html });

      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        Alert.alert('Teilen nicht verfügbar', 'Auf diesem Gerät ist keine Teilen-Funktion verfügbar.');
        return;
      }
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Einkaufsliste teilen' });
    } catch (err) {
      console.error(err);
      Alert.alert('Fehler', 'Einkaufsliste konnte nicht als PDF exportiert werden.');
    }
  };

  const findRecipes = () => {
    if (pantry.items.length === 0) {
      Alert.alert('Lager leer', 'Trage zuerst ein paar Zutaten ein, die du zuhause hast.');
      return;
    }
    Alert.alert(
      'Rezepte finden',
      'Wie möchtest du fortfahren?',
      [
        { text: 'Neu eingeben', onPress: () => pantry.clearAll() },
        { text: 'Letzte Sitzung übernehmen', onPress: () => navigation.navigate('PantryMatches') },
        { text: 'Letzte Sitzung aktualisieren', onPress: () => {} },
        { text: 'Abbrechen', style: 'cancel' },
      ]
    );
  };

  const listSections = useMemo(() => {
    const unchecked = shoppingList.items.filter(i => !i.checked);
    const checked = shoppingList.items.filter(i => i.checked);

    const grouped: Record<string, ShoppingListItem[]> = {};
    for (const item of unchecked) {
      const category = categorizeIngredient(item.name);
      if (!grouped[category]) grouped[category] = [];
      grouped[category].push(item);
    }

    const sections = CATEGORY_ORDER
      .filter(category => grouped[category]?.length)
      .map(category => ({ title: category, data: grouped[category] }));

    if (checked.length > 0) sections.push({ title: 'Erledigt', data: checked });

    return sections;
  }, [shoppingList.items]);

  const activeLoading = view === 'list' ? shoppingList.loading : pantry.loading;
  const activeError = view === 'list' ? shoppingList.error : pantry.error;

  const inputStyle = [styles.input, { borderColor: theme.border, color: theme.text }];

  const renderListItem = ({ item }: { item: ShoppingListItem }) => (
    <View style={[styles.row, { backgroundColor: theme.card }]}>
      <TouchableOpacity onPress={() => shoppingList.toggleChecked(item.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Text style={{ fontSize: 18, color: item.checked ? theme.accent : theme.subtext, marginRight: 10 }}>
          {item.checked ? '☑' : '☐'}
        </Text>
      </TouchableOpacity>
      <Text
        style={[
          styles.rowText,
          { color: item.checked ? theme.subtext : theme.text, textDecorationLine: item.checked ? 'line-through' : 'none' },
        ]}
      >
        {item.amount != null ? `${item.amount} ` : ''}{item.unit ? `${item.unit} ` : ''}{item.name}
      </Text>
      <TouchableOpacity onPress={() => confirmRemoveListItem(item.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Text style={styles.removeText}>✕</Text>
      </TouchableOpacity>
    </View>
  );

  const renderPantryItem = ({ item }: { item: PantryItem }) => (
    <View style={[styles.row, { backgroundColor: theme.card }]}>
      <Text style={[styles.rowText, { color: theme.text, marginLeft: 0 }]}>
        {item.amount != null ? `${item.amount} ` : ''}{item.unit ? `${item.unit} ` : ''}{item.name}
      </Text>
      <TouchableOpacity onPress={() => confirmRemovePantryItem(item.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Text style={styles.removeText}>✕</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <LogoWatermark />
      <Text style={[styles.header, { color: theme.text }]}>Einkaufsliste</Text>

      <View style={styles.segmentRow}>
        <TouchableOpacity
          style={[styles.segment, { borderColor: theme.border }, view === 'list' && { backgroundColor: theme.accent, borderColor: theme.accent }]}
          onPress={() => setView('list')}
        >
          <Text style={[styles.segmentText, { color: view === 'list' ? theme.bg : theme.text }]}>Liste</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segment, { borderColor: theme.border }, view === 'pantry' && { backgroundColor: theme.accent, borderColor: theme.accent }]}
          onPress={() => setView('pantry')}
        >
          <Text style={[styles.segmentText, { color: view === 'pantry' ? theme.bg : theme.text }]}>Lager</Text>
        </TouchableOpacity>
      </View>

      {view === 'list' && shoppingList.items.length > 0 && (
        <View style={styles.pantryActions}>
          <TouchableOpacity onPress={exportCsv}>
            <Text style={[styles.exportText, { color: theme.accent }]}>📤 CSV exportieren</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={exportPdf}>
            <Text style={[styles.exportText, { color: theme.accent }]}>📄 PDF exportieren</Text>
          </TouchableOpacity>
        </View>
      )}

      {view === 'pantry' && (
        <View style={styles.pantryActions}>
          <TouchableOpacity style={[styles.findButton, { backgroundColor: theme.accent }]} onPress={findRecipes}>
            <Text style={[styles.findButtonText, { color: theme.bg }]}>🍳 Rezepte finden</Text>
          </TouchableOpacity>
          {pantry.items.length > 0 && (
            <TouchableOpacity onPress={confirmClearPantry}>
              <Text style={styles.clearText}>Lager leeren</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <View style={[styles.addRow, { backgroundColor: theme.card }]}>
        <TextInput
          style={[...inputStyle, styles.addName]}
          placeholder={view === 'list' ? 'Zutat hinzufügen…' : 'Zutat im Lager…'}
          placeholderTextColor={theme.subtext}
          value={itemName}
          onChangeText={setItemName}
        />
        <TextInput
          style={[...inputStyle, styles.addAmount]}
          placeholder="Menge"
          placeholderTextColor={theme.subtext}
          value={itemAmount}
          onChangeText={setItemAmount}
          keyboardType="numeric"
        />
        <TextInput
          style={[...inputStyle, styles.addUnit]}
          placeholder="Einheit"
          placeholderTextColor={theme.subtext}
          value={itemUnit}
          onChangeText={setItemUnit}
        />
        <TouchableOpacity style={[styles.addBtn, { backgroundColor: theme.accent }]} onPress={handleAdd}>
          <Text style={[styles.addBtnText, { color: theme.bg }]}>+</Text>
        </TouchableOpacity>
      </View>

      {activeLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.text} />
        </View>
      ) : activeError ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{activeError}</Text>
        </View>
      ) : view === 'list' ? (
        listSections.length === 0 ? (
          <View style={styles.centered}>
            <Text style={[styles.emptyText, { color: theme.text }]}>Deine Liste ist leer</Text>
            <Text style={[styles.emptySubtext, { color: theme.subtext }]}>Füge Zutaten aus einem Rezept oder manuell hinzu</Text>
          </View>
        ) : (
          <SectionList
            sections={listSections}
            keyExtractor={item => item.id}
            renderItem={renderListItem}
            renderSectionHeader={({ section }) => (
              <Text style={[styles.sectionHeader, { color: theme.subtext, backgroundColor: theme.bg }]}>{section.title}</Text>
            )}
            contentContainerStyle={styles.listContent}
            stickySectionHeadersEnabled={false}
          />
        )
      ) : pantry.items.length === 0 ? (
        <View style={styles.centered}>
          <Text style={[styles.emptyText, { color: theme.text }]}>Dein Lager ist leer</Text>
          <Text style={[styles.emptySubtext, { color: theme.subtext }]}>Trage ein, was du zuhause hast</Text>
        </View>
      ) : (
        <FlatList data={pantry.items} keyExtractor={item => item.id} renderItem={renderPantryItem} contentContainerStyle={styles.listContent} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  header: { fontFamily: fonts.display, fontSize: 22, textAlign: 'center', marginTop: 60, marginBottom: 12 },
  segmentRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 12 },
  segment: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  segmentText: { fontFamily: fonts.bodyMedium, fontSize: 14 },
  pantryActions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginBottom: 12, gap: 12 },
  findButton: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  findButtonText: { fontFamily: fonts.label, fontSize: 14 },
  clearText: { fontFamily: fonts.body, fontSize: 13, color: '#e24b4a', textDecorationLine: 'underline' },
  exportText: { fontFamily: fonts.body, fontSize: 13, textDecorationLine: 'underline' },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: 16, marginBottom: 12, padding: 10, borderRadius: 12 },
  input: { borderWidth: 1, borderRadius: 8, padding: 8, fontSize: 14 },
  addName: { flex: 3 },
  addAmount: { flex: 1.3 },
  addUnit: { flex: 1.3 },
  addBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  addBtnText: { fontSize: 18, fontFamily: fonts.label, lineHeight: 20 },
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  sectionHeader: {
    fontFamily: fonts.label, fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5,
    paddingTop: 12, paddingBottom: 6,
  },
  row: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 12, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
  },
  rowText: { flex: 1, fontFamily: fonts.body, fontSize: 15, marginLeft: 4 },
  removeText: { fontSize: 16, color: '#e24b4a', paddingHorizontal: 4 },
  errorText: { fontFamily: fonts.body, fontSize: 16, color: '#e24b4a' },
  emptyText: { fontFamily: fonts.display, fontSize: 18, marginBottom: 8 },
  emptySubtext: { fontFamily: fonts.body, fontSize: 14, textAlign: 'center' },
});
