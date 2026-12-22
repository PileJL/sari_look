import { SymbolView } from "expo-symbols";
import type { ColorValue, StyleProp, ViewStyle } from "react-native";

// SF Symbols on iOS, Material Symbols on Android.
const icons = {
  items: { ios: "square.grid.2x2", android: "grid_view" },
  mic: { ios: "mic.fill", android: "mic" },
  debts: { ios: "list.bullet.rectangle", android: "receipt_long" },
  settings: { ios: "gearshape", android: "settings" },
  add: { ios: "plus", android: "add" },
  search: { ios: "magnifyingglass", android: "search" },
  close: { ios: "xmark", android: "close" },
  speaker: { ios: "speaker.wave.2.fill", android: "volume_up" },
  chevron: { ios: "chevron.right", android: "chevron_right" },
  edit: { ios: "pencil", android: "edit" },
  up: { ios: "arrow.up", android: "arrow_upward" },
  down: { ios: "arrow.down", android: "arrow_downward" },
  store: { ios: "storefront", android: "storefront" },
  logout: { ios: "rectangle.portrait.and.arrow.right", android: "logout" },
  tag: { ios: "tag", android: "sell" },
  folder: { ios: "folder", android: "folder" },
  notFound: { ios: "questionmark.circle", android: "help" },
  check: { ios: "checkmark", android: "check" },
  expand: { ios: "chevron.down", android: "expand_more" },
  show: { ios: "eye", android: "visibility" },
  hide: { ios: "eye.slash", android: "visibility_off" },
  drag: { ios: "line.3.horizontal", android: "drag_indicator" },
  person: { ios: "person.fill", android: "person" },
  cash: { ios: "banknote", android: "payments" },
  minus: { ios: "minus", android: "remove" },
  trash: { ios: "trash", android: "delete" },
} as const;

export type IconName = keyof typeof icons;

export function Icon({
  name,
  size = 22,
  color,
  style,
}: {
  name: IconName;
  size?: number;
  color: ColorValue;
  style?: StyleProp<ViewStyle>;
}) {
  return <SymbolView name={icons[name]} size={size} tintColor={color} style={style} />;
}
