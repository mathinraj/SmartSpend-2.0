import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { CONTRIBUTE_URL, PROJECTS, type Project } from '@/constants/projects';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t, useT } from '@/i18n';
import { showDialog } from '@/lib/dialog';
import { PLAY_BUILD } from '@/lib/distribution';
import { APP_VERSION } from '@/lib/updates';
import { router } from '@/lib/router';

function open(url: string) {
  Linking.openURL(url).catch(() => showDialog(t("Couldn't open the link"), url));
}

/** A full-bleed gradient behind a card's content. */
function GradientFill({ from, to, id }: { from: string; to: string; id: string }) {
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={from} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#${id})`} />
      <Circle cx="96" cy="4" r="30" fill="#FFFFFF" opacity={0.09} />
      <Circle cx="2" cy="100" r="24" fill="#FFFFFF" opacity={0.07} />
    </Svg>
  );
}

function ProjectRow({ project, divider }: { project: Project; divider: boolean }) {
  const colors = useTheme();
  const t = useT();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${project.name}: ${project.description}`}
      onPress={() => open(project.url)}
      android_ripple={{ color: colors.border }}
      style={[styles.project, divider && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
      {project.icon ? (
        <Image source={project.icon} style={styles.projectIcon} />
      ) : (
        <View style={[styles.projectIcon, styles.projectEmoji, { backgroundColor: `${project.tint}26` }]}>
          <Text style={styles.emoji}>{project.emoji}</Text>
        </View>
      )}
      <View style={styles.flex}>
        <View style={styles.projectTitle}>
          <Text variant="bodyStrong">{project.name}</Text>
          {project.current ? (
            <View style={[styles.hereTag, { backgroundColor: `${colors.primary}1F` }]}>
              <Text variant="caption" tone="primary" style={styles.bold}>
                {t("You're here")}
              </Text>
            </View>
          ) : null}
        </View>
        <Text variant="caption" tone="secondary">
          {project.description}
        </Text>
      </View>
      <Icon name="openInNew" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

/** Other free apps from SpendTrak's maker, without personal details. */
export default function MoreAppsScreen() {
  const t = useT();

  return (
    <Screen variant="stack">
      <View style={styles.hero}>
        <GradientFill id="hero" from="#6C5CE7" to="#A855F7" />
        <Text variant="title" tone="onPrimary" style={styles.center}>
          {t('More free apps')}
        </Text>
        <Text tone="onPrimary" style={[styles.center, styles.heroText]}>
          {t('Privacy-first tools from the maker of SpendTrak. No ads, no sign-up.')}
        </Text>
      </View>

      <Card flush>
        {PROJECTS.map((project, i) => (
          <ProjectRow key={project.name} project={project} divider={i > 0} />
        ))}
      </Card>

      <Card style={styles.note}>
        <Text>{t("Almost every feature started as someone's suggestion. If something doesn't work, or you wish it did more, say so.")}</Text>
        <Button label={t('Send feedback')} icon="feedback" size="small" variant="secondary" onPress={() => router.push('/feedback')} />
      </Card>

      {PLAY_BUILD ? null : (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={t('Contribute to SpendTrak')}
          onPress={() => open(CONTRIBUTE_URL)}
          style={({ pressed }) => [styles.support, pressed && styles.pressed]}>
          <GradientFill id="support" from="#F59E0B" to="#F97316" />
          <View style={styles.supportIcon}>
            <Text style={styles.supportEmoji}>☕</Text>
          </View>
          <View style={styles.flex}>
            <Text variant="heading" tone="onPrimary">
              {t('Fuel the next build')}
            </Text>
            <Text tone="onPrimary" style={styles.supportText}>
              {t('SpendTrak is free and ad-free. If it helps you, a small contribution keeps the coffee and the commits flowing.')}
            </Text>
            <View style={styles.cta}>
              <Text variant="bodyStrong" style={styles.ctaText}>
                {t('Contribute')}
              </Text>
              <Icon name="arrowForward" size={16} color="#C2410C" />
            </View>
          </View>
        </Pressable>
      )}

      <Text variant="caption" tone="muted" style={styles.center}>
        SpendTrak v{APP_VERSION}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  center: {
    textAlign: 'center',
  },
  bold: {
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.85,
  },
  hero: {
    borderRadius: Radius.xl,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  heroText: {
    opacity: 0.95,
    lineHeight: 22,
  },
  note: {
    gap: Spacing.md,
    alignItems: 'flex-start',
  },
  project: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  projectIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderCurve: 'continuous',
  },
  projectEmoji: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 22,
    lineHeight: 28,
  },
  projectTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  hereTag: {
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 1,
  },
  support: {
    flexDirection: 'row',
    gap: Spacing.md,
    borderRadius: Radius.xl,
    borderCurve: 'continuous',
    overflow: 'hidden',
    padding: Spacing.lg,
  },
  supportIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  supportEmoji: {
    fontSize: 24,
    lineHeight: 30,
  },
  supportText: {
    marginTop: Spacing.xs,
    opacity: 0.95,
  },
  cta: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.md,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  ctaText: {
    color: '#C2410C',
  },
});
