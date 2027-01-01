import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Traky is how the app presents SMS import and notification reading: an assistant that adds payments
 * for you. Scripted, not AI; these pieces give its setup the look of a short chat.
 */

const AVATAR = 36;

export function TrakyAvatar() {
  const colors = useTheme();
  return (
    <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
      <Icon name="bot" size={20} color={colors.onPrimary} />
    </View>
  );
}

/** Fades in `step` beats after the screen opens, so a chat arrives one message at a time. */
export function TrakyStep({ step, children }: { step: number; children: ReactNode }) {
  return (
    <Animated.View entering={FadeInDown.delay(step * 350).duration(300)} style={styles.step}>
      {children}
    </Animated.View>
  );
}

/** A chat bubble from Traky. Follow-up bubbles leave out the avatar. */
export function TrakySays({ step = 0, avatar = true, children }: { step?: number; avatar?: boolean; children: string }) {
  const colors = useTheme();
  return (
    <TrakyStep step={step}>
      <View style={styles.row}>
        {avatar ? <TrakyAvatar /> : <View style={styles.spacer} />}
        <View style={[styles.bubble, { backgroundColor: colors.card }]}>
          <Text variant="body">{children}</Text>
        </View>
      </View>
    </TrakyStep>
  );
}

/** The user's side of the chat: their choice, shown as a reply on the right. */
export function YouSay({ step = 0, children }: { step?: number; children: string }) {
  const colors = useTheme();
  return (
    <TrakyStep step={step}>
      <View style={[styles.bubble, styles.you, { backgroundColor: colors.primary }]}>
        <Text variant="body" style={{ color: colors.onPrimary }}>
          {children}
        </Text>
      </View>
    </TrakyStep>
  );
}

const styles = StyleSheet.create({
  you: {
    alignSelf: 'flex-end',
    borderBottomLeftRadius: Radius.lg,
    borderBottomRightRadius: Spacing.xs,
  },
  step: {
    gap: Spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
  },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: {
    width: AVATAR,
  },
  bubble: {
    flexShrink: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.lg,
    borderBottomLeftRadius: Spacing.xs,
  },
});
