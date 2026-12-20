import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import WebView from 'react-native-webview';

/**
 * Draws a built-in avatar. Animated ones (CSS keyframes from DiceBear, which react-native-svg ignores) play
 * in a WebView laid over the still drawing, so nothing flashes while it loads. JavaScript stays off.
 */
export function AvatarSvg({ xml, size }: { xml: string; size: number }) {
  const still = <SvgXml xml={xml} width={size} height={size} />;
  if (!xml.includes('@keyframes')) return still;
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}svg{display:block;width:${size}px;height:${size}px}</style></head><body>${xml}</body></html>`;
  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      {still}
      <WebView
        source={{ html }}
        style={[StyleSheet.absoluteFill, styles.web]}
        containerStyle={styles.web}
        javaScriptEnabled={false}
        scrollEnabled={false}
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        importantForAccessibility="no-hide-descendants"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  web: {
    backgroundColor: 'transparent',
  },
});
