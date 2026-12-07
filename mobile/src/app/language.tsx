import { useSQLiteContext } from 'expo-sqlite';

import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { updateSettings } from '@/db/settings';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { LANGUAGES, deviceLanguage, useT, type LanguagePreference } from '@/i18n';
import { track } from '@/lib/analytics';
import { router } from '@/lib/router';

export default function LanguageScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const settings = useSettings();
  const t = useT();
  if (!settings) return null;

  const phone = LANGUAGES.find((l) => l.code === deviceLanguage())!;
  const options: { value: LanguagePreference; title: string; subtitle?: string }[] = [
    { value: 'system', title: t('System default'), subtitle: phone.native },
    ...LANGUAGES.map((l) => ({ value: l.code, title: l.native, subtitle: l.native === l.name ? undefined : l.name })),
  ];

  function choose(value: LanguagePreference) {
    updateSettings(db, { language: value });
    track('language_changed', { language: value });
    router.back();
  }

  return (
    <Screen variant="stack">
      <Card flush>
        {options.map((o, i) => (
          <ListRow
            key={o.value}
            divider={i > 0}
            title={o.title}
            subtitle={o.subtitle}
            trailing={settings.language === o.value ? <Icon name="check" color={colors.primary} /> : <></>}
            onPress={() => choose(o.value)}
          />
        ))}
        <ListRow
          divider
          leading={<Icon name="globe" color={colors.textSecondary} />}
          title={t('More languages coming soon')}
          subtitle={t('Tell us which language you’d like next')}
          onPress={() => router.push('/feedback')}
        />
      </Card>
      <Text variant="caption" tone="secondary">
        {t('Category names you typed yourself stay as they are.')}
      </Text>
    </Screen>
  );
}
