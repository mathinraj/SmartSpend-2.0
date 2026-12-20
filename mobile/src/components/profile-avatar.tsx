import { useState } from 'react';
import { Image, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AvatarSvg } from '@/components/avatar-svg';
import { avatarXml } from '@/constants/avatars';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

export interface ProfileAvatarProps {
  size?: number;
  /** A photo the user chose themselves; it always wins. */
  photoUri?: string | null;
  /** Built-in avatar, shown when there's no photo. */
  avatarId?: string | null;
  /** Used only when there's neither, e.g. the Google account picture. */
  fallbackUri?: string | null;
}

/** The user's profile picture: their photo, else their avatar, else the fallback photo, else a default illustration. */
export function ProfileAvatar({ size = 44, photoUri, avatarId, fallbackUri }: ProfileAvatarProps) {
  const colors = useTheme();
  const t = useT();
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const avatar = avatarXml(avatarId);
  const uri = photoUri && photoUri !== failedUri ? photoUri : !avatar && fallbackUri && fallbackUri !== failedUri ? fallbackUri : null;
  const frame = { width: size, height: size, borderRadius: size / 2, overflow: 'hidden' as const };

  if (uri) {
    return (
      <Image
        source={{ uri }}
        onError={() => setFailedUri(uri)}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        accessibilityIgnoresInvertColors
      />
    );
  }

  if (avatar) {
    return (
      <View accessible accessibilityLabel={t('Profile picture')} style={frame}>
        <AvatarSvg xml={avatar} size={size} />
      </View>
    );
  }

  return (
    <View accessible accessibilityLabel={t('Profile picture')} style={frame}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Circle cx={32} cy={32} r={32} fill={colors.primaryLight} />
        <Circle cx={32} cy={25} r={11} fill={colors.onPrimary} />
        <Path d="M10 58c2-11.5 11-18 22-18s20 6.5 22 18a32 32 0 0 1-44 0z" fill={colors.onPrimary} />
      </Svg>
    </View>
  );
}
