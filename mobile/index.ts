// Expo Router's entry, plus the background handler Android calls to draw home-screen widgets.
import 'expo-router/entry';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { widgetTaskHandler } from '@/widgets/task-handler';

registerWidgetTaskHandler(widgetTaskHandler);
