import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { formatShortDate, formatTime, toDateKey } from '@/lib/format';

export interface SmsMessageProps {
  sender: string;
  body: string;
  receivedAt: number;
  /** Start open, e.g. when the message can't be read and its text is all there is. */
  initiallyOpen?: boolean;
  /** Shown in the same row as "View message", e.g. another action on the message. */
  trailing?: ReactNode;
  /** An app's notification rather than an SMS. */
  notification?: boolean;
}

/** "View message", which opens the bank SMS as a message bubble, so a parsed result can be checked against it. */
export function SmsMessage({ sender, body, receivedAt, initiallyOpen = false, trailing, notification = false }: SmsMessageProps) {
  const colors = useTheme();
  const t = useT();
  const [open, setOpen] = useState(initiallyOpen);
  const received = new Date(receivedAt);
  const hhmm = `${String(received.getHours()).padStart(2, '0')}:${String(received.getMinutes()).padStart(2, '0')}`;

  return (
    <View style={styles.root}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(!open)}
          hitSlop={6}
          style={({ pressed }) => [styles.toggle, { backgroundColor: `${colors.primary}14` }, pressed && styles.pressed]}>
          <Icon name={notification ? 'bell' : 'sms'} size={16} color={colors.primary} />
          <Text variant="caption" tone="primary" style={styles.toggleText}>
            {notification ? (open ? t('Hide notification') : t('View notification')) : open ? t('Hide message') : t('View message')}
          </Text>
          <Icon name={open ? 'chevronUp' : 'chevronDown'} size={16} color={colors.primary} />
        </Pressable>
        {trailing}
      </View>
      {open ? (
        <View style={[styles.bubble, { backgroundColor: colors.cardMuted }]}>
          <Text variant="caption" tone="muted">
            {`${sender} · ${formatShortDate(toDateKey(received))}, ${formatTime(hhmm)}`}
          </Text>
          <Text variant="caption" tone="secondary" selectable style={styles.body}>
            {body}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  toggle: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.pill,
  },
  toggleText: {
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.7,
  },
  bubble: {
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderTopLeftRadius: 4,
    gap: Spacing.xs,
  },
  body: {
    lineHeight: 19,
  },
});
