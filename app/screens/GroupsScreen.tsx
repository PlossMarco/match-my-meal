import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Modal, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { useState } from 'react';
import { LogoWatermark } from '../components/LogoWatermark';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGroups } from '../hooks/useGroups';
import { useTheme } from '../lib/SettingsContext';
import { usePurchases } from '../hooks/usePurchases';
import { fonts } from '../lib/theme';
import { Group } from '../types';

export const GroupsScreen = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { groups, loading, createGroup, joinByCode, reload } = useGroups();
  const { isPro } = usePurchases();

  const [createVisible, setCreateVisible] = useState(false);
  const [joinVisible, setJoinVisible] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupType, setGroupType] = useState<'temporary' | 'permanent'>('permanent');
  const [joinCode, setJoinCode] = useState('');
  const [saving, setSaving] = useState(false);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  const handleCreate = async () => {
    if (!groupName.trim()) return;
    if (!isPro && groups.length >= 1) {
      setCreateVisible(false);
      navigation.navigate('Paywall');
      return;
    }
    setSaving(true);
    const group = await createGroup(groupName, groupType);
    setSaving(false);
    setCreateVisible(false);
    setGroupName('');
    if (group) navigation.navigate('GroupDetail', { groupId: group.id });
    else Alert.alert('Fehler', 'Gruppe konnte nicht erstellt werden.');
  };

  const handleJoin = async () => {
    if (!joinCode.trim()) return;
    setSaving(true);
    const result = await joinByCode(joinCode);
    setSaving(false);
    setJoinVisible(false);
    setJoinCode('');
    if (result === 'not_found') Alert.alert('Nicht gefunden', 'Keine Gruppe mit diesem Code.');
    else if (result === 'already') Alert.alert('Bereits Mitglied', 'Du bist schon in dieser Gruppe.');
    else if (result === 'error') Alert.alert('Fehler', 'Beitritt fehlgeschlagen.');
  };

  const renderGroup = ({ item }: { item: Group }) => (
    <TouchableOpacity
      style={[styles.groupCard, { backgroundColor: theme.card, borderColor: theme.border }]}
      onPress={() => navigation.navigate('GroupDetail', { groupId: item.id })}
      activeOpacity={0.7}
    >
      <View style={{ flex: 1 }}>
        <Text style={[styles.groupName, { color: theme.text }]}>{item.name}</Text>
        <Text style={[styles.groupMeta, { color: theme.subtext }]}>
          {item.members?.length ?? 0}{' '}
          {item.members?.length === 1 ? 'Mitglied' : 'Mitglieder'}
        </Text>
      </View>
      <View style={[styles.typeBadge, item.type === 'temporary' ? styles.typeTmp : styles.typePerm]}>
        <Text style={styles.typeBadgeText}>
          {item.type === 'temporary' ? 'Temporär' : 'Dauerhaft'}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <LogoWatermark />
      <View style={[styles.header, { paddingTop: insets.top + 12, borderBottomColor: theme.border }]}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Gruppen</Text>
      </View>

      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={() => setCreateVisible(true)}
          activeOpacity={0.7}
        >
          <Text style={[styles.btnText, { color: theme.text }]}>+ Erstellen</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={() => setJoinVisible(true)}
          activeOpacity={0.7}
        >
          <Text style={[styles.btnText, { color: theme.text }]}>Code eingeben</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={theme.text} />
      ) : groups.length === 0 ? (
        <View style={styles.empty}>
          <Text style={[styles.emptyText, { color: theme.subtext }]}>
            Noch keine Gruppen.{'\n'}Erstelle eine oder tritt mit einem Code bei.
          </Text>
        </View>
      ) : (
        <FlatList
          data={groups}
          keyExtractor={g => g.id}
          renderItem={renderGroup}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          onRefresh={reload}
          refreshing={loading}
        />
      )}

      {/* Modal: Gruppe erstellen */}
      <Modal visible={createVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Gruppe erstellen</Text>
            <TextInput
              style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.bg }]}
              placeholder="Gruppenname"
              placeholderTextColor={theme.subtext}
              value={groupName}
              onChangeText={setGroupName}
              autoFocus
            />
            <View style={styles.typeRow}>
              {(['permanent', 'temporary'] as const).map(t => (
                <TouchableOpacity
                  key={t}
                  style={[
                    styles.typeBtn,
                    { borderColor: theme.border },
                    groupType === t && { backgroundColor: theme.accent, borderColor: theme.accent },
                  ]}
                  onPress={() => setGroupType(t)}
                >
                  <Text style={[styles.typeBtnText, { color: groupType === t ? theme.bg : theme.text }]}>
                    {t === 'permanent' ? 'Dauerhaft' : 'Temporär'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={[styles.typeHint, { color: theme.subtext }]}>
              {groupType === 'temporary'
                ? 'Einmalig – wird nach dem Swipen deaktiviert.'
                : 'Bleibt bestehen für regelmäßige Abstimmungen.'}
            </Text>
            <TouchableOpacity
              style={[styles.confirmBtn, { backgroundColor: theme.accent, opacity: (!groupName.trim() || saving) ? 0.5 : 1 }]}
              onPress={handleCreate}
              disabled={saving || !groupName.trim()}
            >
              <Text style={[styles.confirmBtnText, { color: theme.bg }]}>
                {saving ? 'Wird erstellt…' : 'Erstellen'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => { setCreateVisible(false); setGroupName(''); }}
            >
              <Text style={[styles.cancelBtnText, { color: theme.subtext }]}>Abbrechen</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal: Gruppe beitreten */}
      <Modal visible={joinVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Gruppe beitreten</Text>
            <TextInput
              style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.bg }]}
              placeholder="Einladungscode"
              placeholderTextColor={theme.subtext}
              value={joinCode}
              onChangeText={t => setJoinCode(t.toUpperCase())}
              autoCapitalize="characters"
              autoFocus
            />
            <TouchableOpacity
              style={[styles.confirmBtn, { backgroundColor: theme.accent, opacity: (!joinCode.trim() || saving) ? 0.5 : 1 }]}
              onPress={handleJoin}
              disabled={saving || !joinCode.trim()}
            >
              <Text style={[styles.confirmBtnText, { color: theme.bg }]}>
                {saving ? 'Wird geprüft…' : 'Beitreten'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => { setJoinVisible(false); setJoinCode(''); }}
            >
              <Text style={[styles.cancelBtnText, { color: theme.subtext }]}>Abbrechen</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden' },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 0.5,
  },
  headerTitle: { fontFamily: fonts.display, fontSize: 28 },
  buttonRow: { flexDirection: 'row', gap: 10, padding: 16 },
  btn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 0.5,
    alignItems: 'center',
  },
  btnText: { fontFamily: fonts.bodyMedium, fontSize: 15 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyText: { fontFamily: fonts.body, fontSize: 16, textAlign: 'center', lineHeight: 24 },
  groupCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 0.5,
  },
  groupName: { fontFamily: fonts.display, fontSize: 17 },
  groupMeta: { fontFamily: fonts.body, fontSize: 13, marginTop: 2 },
  typeBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  typeTmp: { backgroundColor: '#fff3e0' },
  typePerm: { backgroundColor: '#e8f5e9' },
  typeBadgeText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: '#555' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 40,
  },
  modalTitle: { fontFamily: fonts.display, fontSize: 20, marginBottom: 16 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 14,
  },
  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  typeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  typeBtnText: { fontFamily: fonts.bodyMedium, fontSize: 15 },
  typeHint: { fontFamily: fonts.body, fontSize: 13, marginBottom: 16 },
  confirmBtn: { paddingVertical: 14, borderRadius: 10, alignItems: 'center', marginBottom: 10 },
  confirmBtnText: { fontFamily: fonts.label, fontSize: 16 },
  cancelBtn: { paddingVertical: 10, alignItems: 'center' },
  cancelBtnText: { fontFamily: fonts.body, fontSize: 15 },
});
