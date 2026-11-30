import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ProfileAvatar } from '@/components/profile-avatar';
import { Button } from '@/components/ui/button';
import { FormScreen } from '@/components/ui/form-screen';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { updateSettings } from '@/db/settings';
import { useSettings } from '@/hooks/use-settings';
import { useT } from '@/i18n';
import { showDialog } from '@/lib/dialog';
import { deleteProfilePhoto, pickProfilePhoto } from '@/lib/profile-photo';
import type { Settings } from '@/types/models';

export default function ProfileScreen() {
  const settings = useSettings();
  if (!settings) return null;
  return <ProfileForm settings={settings} />;
}

function ProfileForm({ settings }: { settings: Settings }) {
  const db = useSQLiteContext();
  const t = useT();
  const [name, setName] = useState(settings.profileName ?? '');
  const [busy, setBusy] = useState(false);

  async function save() {
    await updateSettings(db, { profileName: name.trim() || null });
    router.back();
  }

  async function choosePhoto() {
    setBusy(true);
    try {
      const uri = await pickProfilePhoto();
      if (uri) {
        const previous = settings.profilePhotoUri;
        await updateSettings(db, { profilePhotoUri: uri });
        deleteProfilePhoto(previous);
      }
    } catch (error) {
      showDialog(t('Could not use that photo'), error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  function removePhoto() {
    showDialog(t('Remove profile photo?'), t('The default picture will be shown instead.'), [
      { text: t('Cancel'), style: 'cancel' },
      {
        text: t('Remove'),
        style: 'destructive',
        onPress: async () => {
          const previous = settings.profilePhotoUri;
          await updateSettings(db, { profilePhotoUri: null });
          deleteProfilePhoto(previous);
        },
      },
    ]);
  }

  return (
    <FormScreen footer={<Button label={t('Save')} icon="check" onPress={save} />}>
      <View style={styles.photo}>
        <ProfileAvatar size={112} photoUri={settings.profilePhotoUri} />
        <View style={styles.photoActions}>
          <Button
            label={busy ? t('Preparing…') : settings.profilePhotoUri ? t('Change photo') : t('Choose from gallery')}
            icon="photo"
            size="small"
            variant="secondary"
            disabled={busy}
            onPress={choosePhoto}
          />
          {settings.profilePhotoUri ? (
            <Button label={t('Remove')} icon="delete" size="small" variant="destructive" disabled={busy} onPress={removePhoto} />
          ) : null}
        </View>
        <Text variant="caption" tone="secondary" style={styles.center}>
          {t("Large photos are resized automatically. The photo stays on this phone and isn't included in backups.")}
        </Text>
      </View>
      <TextField
        label={t('Your name')}
        hint={t('Shown in the greeting on the Home screen.')}
        value={name}
        onChangeText={setName}
        placeholder={t('Enter your name')}
        maxLength={40}
        returnKeyType="done"
        onSubmitEditing={save}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  photo: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  photoActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  center: {
    textAlign: 'center',
  },
});
