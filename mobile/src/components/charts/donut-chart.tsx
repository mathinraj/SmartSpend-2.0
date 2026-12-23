import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

export interface DonutSegment {
  key: string;
  value: number;
  color: string;
}

export interface DonutChartProps {
  segments: DonutSegment[];
  size?: number;
  thickness?: number;
  /** Rendered in the hole, e.g. the total. */
  children?: ReactNode;
  /** Highlights one segment: the others fade and it grows. */
  selectedKey?: string | null;
  /** Makes the ring tappable: a segment selects it; the same one again, or anywhere off the ring, clears. */
  onSelect?: (key: string | null) => void;
}

/** Gap between segments, in px along the ring. */
const GAP = 3;
/** How much thicker the selected segment is; kept free around the ring so it isn't clipped. */
const POP = 8;
/** Taps this far outside the ring still count, so thin rings are easy to hit. */
const SLOP = 10;

export function DonutChart({ segments, size = 200, thickness = 24, children, selectedKey, onSelect }: DonutChartProps) {
  const colors = useTheme();
  const radius = (size - thickness - POP) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const gap = segments.length > 1 ? GAP : 0;

  let offset = 0;
  const arcs = total > 0
    ? segments.map((s) => {
        const length = (s.value / total) * circumference;
        const dash = Math.max(length - gap, 0.5);
        const selected = selectedKey === s.key;
        const arc = (
          <Circle
            key={s.key}
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={s.color}
            strokeWidth={selected ? thickness + POP : thickness}
            strokeDasharray={`${dash} ${circumference - dash}`}
            strokeDashoffset={-offset}
            opacity={selectedKey && !selected ? 0.25 : 1}
          />
        );
        offset += length;
        return arc;
      })
    : null;

  /** The segment under a tap, by its angle from the top going clockwise (the way the ring is drawn). */
  function handlePress(event: GestureResponderEvent) {
    if (!onSelect || total <= 0) return;
    const dx = event.nativeEvent.locationX - center;
    const dy = event.nativeEvent.locationY - center;
    const distance = Math.hypot(dx, dy);
    if (distance < radius - thickness / 2 - SLOP || distance > radius + thickness / 2 + POP / 2 + SLOP) {
      onSelect(null);
      return;
    }
    const turn = ((Math.atan2(dy, dx) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI);
    let reached = 0;
    const hit = segments.find((s) => (reached += s.value / total) >= turn) ?? segments[segments.length - 1];
    onSelect(hit.key === selectedKey ? null : hit.key);
  }

  const ring = (
    <>
      <Svg width={size} height={size}>
        <G rotation={-90} origin={`${center}, ${center}`}>
          <Circle cx={center} cy={center} r={radius} fill="none" stroke={colors.cardMuted} strokeWidth={thickness} />
          {arcs}
        </G>
      </Svg>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.hole]}>
        {children}
      </View>
    </>
  );

  return onSelect ? (
    <Pressable onPress={handlePress} style={{ width: size, height: size }}>
      {ring}
    </Pressable>
  ) : (
    <View style={{ width: size, height: size }}>{ring}</View>
  );
}

const styles = StyleSheet.create({
  hole: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
