import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, Share, ActivityIndicator, Modal, FlatList,
} from 'react-native';
import { useState, useEffect, useCallback } from 'react';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { useTheme } from '../lib/SettingsContext';
import { fonts } from '../lib/theme';
import { Group, GroupMember } from '../types';

export const GroupDetailScreen = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { groupId } = (useRoute<any>().params as { groupId: string });

  const [group, setGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [inviteUsername, setInviteUsername] = useState('');
  const [inviting, setInviting] = useState(false);
  const [swipedCount, setSwipedCount] = useState(0);
  const [archiving, setArchiving] = useState(false);

  const [renameVisible, setRenameVisible] = useState(false);
  const [newName, setNewName] = useState('');
  const [renaming, setRenaming] = useState(false);

  const [transferVisible, setTransferVisible] = useState(false);

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setCurrentUserId(session?.user?.id ?? null);

    const { data: g } = await supabase
      .from('groups')
      .select('*')
      .eq('id', groupId)
      .single();

    if (!g) { setLoading(false); return; }
    setGroup(g);

    const { data: memberRows } = await supabase
      .from('group_members')
      .select('group_id, user_id, joined_at, suspended_at')
      .eq('group_id', groupId);

    const userIds = (memberRows ?? []).map((m: GroupMember) => m.user_id);
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, username')
      .in('id', userIds);

    const profileMap = new Map(
      (profiles ?? []).map((p: { id: string; username: string }) => [p.id, p.username])
    );
    setMembers(
      (memberRows ?? []).map((m: GroupMember) => ({
        ...m,
        username: profileMap.get(m.user_id) ?? 'Unbekannt',
      }))
    );

    if (g.type === 'temporary') {
      const { data: swipes } = await supabase
        .from('group_swipes')
        .select('user_id')
        .eq('group_id', groupId);
      const unique = new Set((swipes ?? []).map((s: { user_id: string }) => s.user_id));
      setSwipedCount(unique.size);
    }

    setLoading(false);
  }, [groupId]);

  useEffect(() => { load(); }, [load]);

  const handleShare = () => {
    if (!group) return;
    Share.share({
      message: `Tritt meiner Gruppe "${group.name}" bei! Code: ${group.invite_code}`,
    });
  };

  const handleInvite = async () => {
    if (!inviteUsername.trim()) return;
    setInviting(true);
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', inviteUsername.trim())
      .single();
    if (!profile) {
      setInviting(false);
      Alert.alert('Nicht gefunden', `Kein Nutzer mit dem Namen "${inviteUsername}".`);
      return;
    }
    const { error } = await supabase
      .from('group_members')
      .insert({ group_id: groupId, user_id: profile.id });
    setInviting(false);
    if (error?.code === '23505') {
      Alert.alert('Bereits Mitglied', 'Dieser Nutzer ist schon in der Gruppe.');
    } else if (error) {
      Alert.alert('Fehler', 'Einladung fehlgeschlagen.');
    } else {
      setInviteUsername('');
      await load();
    }
  };

  const handleKick = (userId: string, username?: string) => {
    Alert.alert(
      'Mitglied entfernen',
      `"${username ?? 'Mitglied'}" wird vorübergehend aus der aktiven Mitgliederliste entfernt. Du kannst die Sperre später wieder aufheben.`,
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Entfernen',
          style: 'destructive',
          onPress: async () => {
            const now = new Date().toISOString();
            await supabase
              .from('group_members')
              .update({ suspended_at: now })
              .eq('group_id', groupId)
              .eq('user_id', userId);
            await supabase
              .from('group_swipes')
              .update({ suspended_at: now })
              .eq('group_id', groupId)
              .eq('user_id', userId);
            await load();
          },
        },
      ]
    );
  };

  const handleRestore = (userId: string, username?: string) => {
    Alert.alert(
      'Sperre aufheben',
      `"${username ?? 'Mitglied'}" wieder als aktives Mitglied hinzufügen?`,
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Wiederherstellen',
          onPress: async () => {
            await supabase
              .from('group_members')
              .update({ suspended_at: null })
              .eq('group_id', groupId)
              .eq('user_id', userId);
            await supabase
              .from('group_swipes')
              .update({ suspended_at: null })
              .eq('group_id', groupId)
              .eq('user_id', userId);
            await load();
          },
        },
      ]
    );
  };

  const handlePermanentRemove = (userId: string, username?: string) => {
    Alert.alert(
      'Dauerhaft entfernen',
      `"${username ?? 'Mitglied'}" und alle zugehörigen Swipes dieser Gruppe unwiderruflich löschen?`,
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Endgültig löschen',
          style: 'destructive',
          onPress: async () => {
            await supabase
              .from('group_members')
              .delete()
              .eq('group_id', groupId)
              .eq('user_id', userId);
            await supabase
              .from('group_swipes')
              .delete()
              .eq('group_id', groupId)
              .eq('user_id', userId);
            await load();
          },
        },
      ]
    );
  };

  const handleTransfer = (newLeaderId: string, username?: string) => {
    Alert.alert(
      'Führerschaft übertragen',
      `Bist du sicher, dass du die Führerschaft an "${username ?? 'Mitglied'}" übergeben möchtest?`,
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Übertragen',
          onPress: async () => {
            await supabase
              .from('groups')
              .update({ leader_id: newLeaderId })
              .eq('id', groupId);
            setTransferVisible(false);
            await load();
          },
        },
      ]
    );
  };

  const handleRename = async () => {
    if (!newName.trim()) return;
    setRenaming(true);
    await supabase
      .from('groups')
      .update({ name: newName.trim() })
      .eq('id', groupId);
    setRenaming(false);
    setRenameVisible(false);
    await load();
  };

  const handleArchive = () => {
    Alert.alert(
      'Sitzung abschließen',
      'Die Gruppe wird deaktiviert und erscheint nicht mehr in der Übersicht. Matches bleiben gespeichert.',
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Abschließen',
          onPress: async () => {
            setArchiving(true);
            await supabase
              .from('groups')
              .update({ archived_at: new Date().toISOString() })
              .eq('id', groupId);
            navigation.goBack();
          },
        },
      ]
    );
  };

  const handleLeave = () => {
    Alert.alert(
      'Gruppe verlassen',
      'Möchtest du die Gruppe wirklich verlassen?',
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Verlassen',
          style: 'destructive',
          onPress: async () => {
            await supabase
              .from('group_members')
              .delete()
              .eq('group_id', groupId)
              .eq('user_id', currentUserId);
            navigation.goBack();
          },
        },
      ]
    );
  };

  const handleDelete = () => {
    Alert.alert(
      'Gruppe löschen',
      'Alle Mitglieder werden entfernt. Das kann nicht rückgängig gemacht werden.',
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Löschen',
          style: 'destructive',
          onPress: async () => {
            await supabase.from('groups').delete().eq('id', groupId);
            navigation.goBack();
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <ActivityIndicator color={theme.text} />
      </View>
    );
  }

  if (!group) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <Text style={{ color: theme.subtext }}>Gruppe nicht gefunden.</Text>
      </View>
    );
  }

  const isLeader = group.leader_id === currentUserId;
  const activeMembers = members.filter(m => !m.suspended_at);
  const suspendedMembers = members.filter(m => m.suspended_at);
  const transferCandidates = activeMembers.filter(m => m.user_id !== currentUserId);

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8, borderBottomColor: theme.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={[styles.backText, { color: theme.text }]}>‹</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
          {group.name}
        </Text>
        <View style={[styles.typeBadge, group.type === 'temporary' ? styles.typeTmp : styles.typePerm]}>
          <Text style={styles.typeBadgeText}>
            {group.type === 'temporary' ? 'Temporär' : 'Dauerhaft'}
          </Text>
        </View>
      </View>

      <View style={{ padding: 16, gap: 16 }}>
        {/* Einladungscode */}
        <View style={[styles.section, { backgroundColor: theme.card }]}>
          <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Einladungscode</Text>
          <View style={styles.codeRow}>
            <Text style={[styles.code, { color: theme.text }]}>{group.invite_code}</Text>
            <TouchableOpacity
              style={[styles.shareBtn, { backgroundColor: theme.accent }]}
              onPress={handleShare}
            >
              <Text style={[styles.shareBtnText, { color: theme.bg }]}>Teilen</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Aktive Mitglieder */}
        <View style={[styles.section, { backgroundColor: theme.card }]}>
          <Text style={[styles.sectionTitle, { color: theme.subtext }]}>
            Mitglieder ({activeMembers.length})
          </Text>
          {activeMembers.map((m, i) => (
            <View
              key={m.user_id}
              style={[
                styles.memberRow,
                { borderBottomColor: theme.border },
                i === activeMembers.length - 1 && { borderBottomWidth: 0 },
              ]}
            >
              <Text style={[styles.memberName, { color: theme.text }]}>{m.username}</Text>
              <View style={styles.memberMeta}>
                {m.user_id === group.leader_id && (
                  <Text style={[styles.leaderBadge, { color: theme.accent }]}>👑 Leiter</Text>
                )}
                {isLeader && m.user_id !== currentUserId && (
                  <TouchableOpacity
                    onPress={() => handleKick(m.user_id, m.username)}
                    style={styles.kickBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.kickBtnText}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))}
        </View>

        {/* Gesperrte Mitglieder (nur für Leiter sichtbar) */}
        {isLeader && suspendedMembers.length > 0 && (
          <View style={[styles.section, { backgroundColor: theme.card }]}>
            <Text style={[styles.sectionTitle, { color: theme.subtext }]}>
              Gesperrt ({suspendedMembers.length})
            </Text>
            {suspendedMembers.map((m, i) => (
              <View
                key={m.user_id}
                style={[
                  styles.memberRow,
                  { borderBottomColor: theme.border },
                  i === suspendedMembers.length - 1 && { borderBottomWidth: 0 },
                ]}
              >
                <Text style={[styles.memberName, { color: theme.subtext }]}>{m.username}</Text>
                <View style={styles.memberMeta}>
                  <TouchableOpacity
                    onPress={() => handleRestore(m.user_id, m.username)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={[styles.restoreBtn, { color: theme.accent }]}>Wiederherstellen</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handlePermanentRemove(m.user_id, m.username)}
                    style={styles.kickBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.kickBtnText}>🗑</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Mitglied einladen */}
        <View style={[styles.section, { backgroundColor: theme.card }]}>
          <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Mitglied einladen</Text>
          <View style={styles.inviteRow}>
            <TextInput
              style={[styles.inviteInput, { color: theme.text, borderColor: theme.border, backgroundColor: theme.bg }]}
              placeholder="Username"
              placeholderTextColor={theme.subtext}
              value={inviteUsername}
              onChangeText={setInviteUsername}
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={[styles.inviteBtn, { backgroundColor: theme.accent, opacity: (!inviteUsername.trim() || inviting) ? 0.5 : 1 }]}
              onPress={handleInvite}
              disabled={inviting || !inviteUsername.trim()}
            >
              <Text style={[styles.inviteBtnText, { color: theme.bg }]}>
                {inviting ? '…' : 'Einladen'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Leiter-Einstellungen */}
        {isLeader && (
          <View style={[styles.section, { backgroundColor: theme.card }]}>
            <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Leiter-Einstellungen</Text>
            <TouchableOpacity
              style={[styles.settingsRow, { borderBottomColor: theme.border }]}
              onPress={() => navigation.navigate('GroupPreferences', { groupId: group.id, groupName: group.name })}
            >
              <Text style={[styles.settingsRowText, { color: theme.text }]}>Gruppeneinstellungen</Text>
              <Text style={[styles.chevron, { color: theme.subtext }]}>›</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.settingsRow, { borderBottomColor: theme.border }]}
              onPress={() => { setNewName(group.name); setRenameVisible(true); }}
            >
              <Text style={[styles.settingsRowText, { color: theme.text }]}>Gruppe umbenennen</Text>
              <Text style={[styles.chevron, { color: theme.subtext }]}>›</Text>
            </TouchableOpacity>
            {transferCandidates.length > 0 && (
              <TouchableOpacity
                style={[styles.settingsRow, { borderBottomWidth: 0 }]}
                onPress={() => setTransferVisible(true)}
              >
                <Text style={[styles.settingsRowText, { color: theme.text }]}>Führerschaft übertragen</Text>
                <Text style={[styles.chevron, { color: theme.subtext }]}>›</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Aktionen */}
        <View style={[styles.section, { backgroundColor: theme.card }]}>
          <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Aktionen</Text>
          <TouchableOpacity
            style={[styles.actionRow, { borderBottomColor: theme.border }]}
            onPress={() => navigation.navigate('GroupSwipe', { groupId: group.id, groupName: group.name })}
          >
            <Text style={[styles.actionText, { color: theme.text }]}>Swipen starten</Text>
            <Text style={[styles.chevron, { color: theme.subtext }]}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionRow, { borderBottomWidth: 0 }]}
            onPress={() => navigation.navigate('GroupMatches', { groupId: group.id, groupName: group.name })}
          >
            <Text style={[styles.actionText, { color: theme.text }]}>Matches sehen</Text>
            <Text style={[styles.chevron, { color: theme.subtext }]}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Fortschritt + Archivieren für temporäre Gruppen */}
        {group.type === 'temporary' && (
          <View style={[styles.section, { backgroundColor: theme.card }]}>
            <Text style={[styles.sectionTitle, { color: theme.subtext }]}>Sitzungsfortschritt</Text>
            <Text style={[styles.progressText, { color: theme.text }]}>
              {swipedCount} von {members.length}{' '}
              {members.length === 1 ? 'Mitglied hat' : 'Mitgliedern haben'} geswipt
            </Text>
            {isLeader && (
              <TouchableOpacity
                style={[styles.archiveBtn, { opacity: archiving ? 0.5 : 1 }]}
                onPress={handleArchive}
                disabled={archiving}
              >
                <Text style={styles.archiveBtnText}>
                  {archiving ? 'Wird abgeschlossen…' : 'Sitzung abschließen'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Verlassen / Löschen */}
        {isLeader ? (
          <TouchableOpacity style={styles.dangerBtn} onPress={handleDelete}>
            <Text style={styles.dangerBtnText}>Gruppe löschen</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.dangerBtn} onPress={handleLeave}>
            <Text style={styles.dangerBtnText}>Gruppe verlassen</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={{ height: 40 }} />

      {/* Modal: Gruppe umbenennen */}
      <Modal visible={renameVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Gruppe umbenennen</Text>
            <TextInput
              style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.bg }]}
              value={newName}
              onChangeText={setNewName}
              autoFocus
              placeholder="Neuer Name"
              placeholderTextColor={theme.subtext}
            />
            <TouchableOpacity
              style={[styles.confirmBtn, { backgroundColor: theme.accent, opacity: (!newName.trim() || renaming) ? 0.5 : 1 }]}
              onPress={handleRename}
              disabled={renaming || !newName.trim()}
            >
              <Text style={[styles.confirmBtnText, { color: theme.bg }]}>
                {renaming ? 'Wird gespeichert…' : 'Speichern'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => setRenameVisible(false)}
            >
              <Text style={[styles.cancelBtnText, { color: theme.subtext }]}>Abbrechen</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal: Führerschaft übertragen */}
      <Modal visible={transferVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Führerschaft übertragen</Text>
            <Text style={[styles.modalSubtitle, { color: theme.subtext }]}>
              Wähle ein Mitglied das Gruppenleiter wird:
            </Text>
            <FlatList
              data={transferCandidates}
              keyExtractor={m => m.user_id}
              scrollEnabled={false}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.transferRow, { borderBottomColor: theme.border }]}
                  onPress={() => handleTransfer(item.user_id, item.username)}
                >
                  <Text style={[styles.transferName, { color: theme.text }]}>{item.username}</Text>
                  <Text style={[styles.chevron, { color: theme.subtext }]}>›</Text>
                </TouchableOpacity>
              )}
            />
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => setTransferVisible(false)}
            >
              <Text style={[styles.cancelBtnText, { color: theme.subtext }]}>Abbrechen</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 0.5,
    gap: 10,
  },
  backBtn: { padding: 4 },
  backText: { fontSize: 32, lineHeight: 36 },
  headerTitle: { fontFamily: fonts.display, flex: 1, fontSize: 20 },
  typeBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  typeTmp: { backgroundColor: '#fff3e0' },
  typePerm: { backgroundColor: '#e8f5e9' },
  typeBadgeText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: '#555' },
  section: { borderRadius: 12, padding: 16, gap: 8 },
  sectionTitle: {
    fontFamily: fonts.label,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  codeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  code: { fontFamily: fonts.label, fontSize: 28, letterSpacing: 4 },
  shareBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  shareBtnText: { fontFamily: fonts.bodyMedium, fontSize: 15 },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 0.5,
  },
  memberName: { fontFamily: fonts.body, fontSize: 16, flex: 1 },
  memberMeta: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  leaderBadge: { fontFamily: fonts.bodyMedium, fontSize: 13 },
  kickBtn: { padding: 4 },
  kickBtnText: { fontFamily: fonts.body, fontSize: 16, color: '#e24b4a' },
  restoreBtn: { fontFamily: fonts.bodyMedium, fontSize: 14 },
  inviteRow: { flexDirection: 'row', gap: 8 },
  inviteInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.body,
    fontSize: 15,
  },
  inviteBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, justifyContent: 'center' },
  inviteBtnText: { fontFamily: fonts.bodyMedium, fontSize: 15 },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 0.5,
  },
  settingsRowText: { fontFamily: fonts.body, fontSize: 16 },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 0.5,
  },
  actionText: { fontFamily: fonts.body, fontSize: 16 },
  chevron: { fontSize: 22, lineHeight: 24 },
  progressText: { fontFamily: fonts.body, fontSize: 15, marginBottom: 12 },
  archiveBtn: {
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#ff9800',
    alignItems: 'center',
  },
  archiveBtnText: { fontFamily: fonts.bodyMedium, fontSize: 15, color: '#fff' },
  dangerBtn: {
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#e24b4a',
    alignItems: 'center',
  },
  dangerBtnText: { fontFamily: fonts.bodyMedium, fontSize: 16, color: '#fff' },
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
  modalTitle: { fontFamily: fonts.display, fontSize: 20, marginBottom: 8 },
  modalSubtitle: { fontFamily: fonts.body, fontSize: 14, marginBottom: 16 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.body,
    fontSize: 16,
    marginBottom: 14,
  },
  confirmBtn: { paddingVertical: 14, borderRadius: 10, alignItems: 'center', marginBottom: 10 },
  confirmBtnText: { fontFamily: fonts.label, fontSize: 16 },
  cancelBtn: { paddingVertical: 10, alignItems: 'center' },
  cancelBtnText: { fontFamily: fonts.body, fontSize: 15 },
  transferRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 0.5,
  },
  transferName: { fontFamily: fonts.body, fontSize: 16 },
});
