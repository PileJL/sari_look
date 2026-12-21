import { type ReactNode, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { type SharedValue, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Icon } from "@/components/icon";
import { useColors } from "@/constants/theme";

export const SORTABLE_ROW_HEIGHT = 66;
const SPRING = { damping: 22, stiffness: 260 };

/**
 * A short list whose rows can be dragged by their handle to change the order.
 * Every row has the same height so positions are simple to work out.
 */
export function SortableList<T extends { id: string }>({
  data,
  renderRow,
  onReorder,
  onDragChange,
}: {
  data: T[];
  renderRow: (item: T, index: number) => ReactNode;
  /** Called once when a row is dropped somewhere new, with the ids in their new order. */
  onReorder: (ids: string[]) => void;
  /** True while a finger is on a handle, so the screen can stop scrolling. */
  onDragChange?: (dragging: boolean) => void;
}) {
  const colors = useColors();
  const idsKey = data.map((item) => item.id).join("|");
  const order = useSharedValue<string[]>(data.map((item) => item.id));

  // Follow the saved order (after a save, or when a failed save is undone).
  useEffect(() => {
    order.value = idsKey ? idsKey.split("|") : [];
  }, [idsKey, order]);

  function handleDrop(next: string[]) {
    if (next.join("|") !== idsKey) onReorder(next);
  }

  function handleDragChange(dragging: boolean) {
    onDragChange?.(dragging);
  }

  // For screen readers, which can't drag: "Move up" and "Move down" actions on the handle.
  function move(id: string, by: -1 | 1) {
    const ids = idsKey.split("|");
    const from = ids.indexOf(id);
    const to = from + by;
    if (from < 0 || to < 0 || to >= ids.length) return;
    ids.splice(from, 1);
    ids.splice(to, 0, id);
    onReorder(ids);
  }

  return (
    <View style={{ height: data.length * SORTABLE_ROW_HEIGHT }}>
      {data.map((item, index) => (
        <SortableRow
          key={item.id}
          id={item.id}
          count={data.length}
          order={order}
          onDrop={handleDrop}
          onDragChange={handleDragChange}
          onMove={(by) => move(item.id, by)}
          dividerColor={colors.border}
        >
          {renderRow(item, index)}
        </SortableRow>
      ))}
    </View>
  );
}

function SortableRow({
  id,
  count,
  order,
  onDrop,
  onDragChange,
  onMove,
  dividerColor,
  children,
}: {
  id: string;
  count: number;
  order: SharedValue<string[]>;
  onDrop: (ids: string[]) => void;
  onDragChange: (dragging: boolean) => void;
  onMove: (by: -1 | 1) => void;
  dividerColor: string;
  children: ReactNode;
}) {
  const colors = useColors();
  const dragging = useSharedValue(false);
  const dragTop = useSharedValue(0);
  const startTop = useSharedValue(0);

  const pan = usePanGesture({
    minDistance: 0,
    onBegin: () => {
      scheduleOnRN(onDragChange, true);
    },
    onActivate: () => {
      startTop.value = order.get().indexOf(id) * SORTABLE_ROW_HEIGHT;
      dragTop.value = startTop.value;
      dragging.value = true;
    },
    onUpdate: (event) => {
      const top = Math.min(Math.max(startTop.value + event.translationY, 0), (count - 1) * SORTABLE_ROW_HEIGHT);
      dragTop.value = top;
      // Move this row's slot when it passes halfway over a neighbour; the others slide out of the way.
      const to = Math.round(top / SORTABLE_ROW_HEIGHT);
      const from = order.get().indexOf(id);
      if (to !== from) {
        const next = order.get().slice();
        next.splice(from, 1);
        next.splice(to, 0, id);
        order.set(next);
      }
    },
    onDeactivate: () => {
      dragging.value = false;
      scheduleOnRN(onDrop, order.get().slice());
    },
    onFinalize: () => {
      scheduleOnRN(onDragChange, false);
    },
  });

  const rowStyle = useAnimatedStyle(() => {
    const slotTop = order.get().indexOf(id) * SORTABLE_ROW_HEIGHT;
    return {
      top: dragging.value ? dragTop.value : withSpring(slotTop, SPRING),
      zIndex: dragging.value ? 10 : 0,
      backgroundColor: dragging.value ? colors.surfaceMuted : colors.surface,
      borderTopColor: dragging.value || slotTop === 0 ? "transparent" : dividerColor,
      transform: [{ scale: withTiming(dragging.value ? 1.02 : 1, { duration: 120 }) }],
    };
  });

  return (
    <Animated.View style={[styles.row, rowStyle]}>
      <View style={styles.content}>{children}</View>
      <GestureDetector gesture={pan}>
        <View
          accessible
          accessibilityLabel="Drag to reorder"
          accessibilityActions={[
            { name: "moveUp", label: "Move up" },
            { name: "moveDown", label: "Move down" },
          ]}
          onAccessibilityAction={(event) => onMove(event.nativeEvent.actionName === "moveUp" ? -1 : 1)}
          style={styles.handle}
          hitSlop={6}
        >
          <Icon name="drag" size={24} color={colors.textMuted} />
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    position: "absolute",
    left: 0,
    right: 0,
    height: SORTABLE_ROW_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  content: { flex: 1, alignSelf: "stretch" },
  handle: { width: 52, alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
});
