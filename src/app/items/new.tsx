import { router, Stack, useLocalSearchParams } from "expo-router";
import { DoneButton } from "@/components/form";
import { ItemForm } from "@/components/item-form";

export default function NewItem() {
  // Opened from a category page: start with that category picked.
  const { categoryId } = useLocalSearchParams<{ categoryId?: string }>();
  return (
    <>
      <Stack.Screen options={{ headerRight: () => <DoneButton onPress={() => router.back()} /> }} />
      <ItemForm defaultCategoryId={categoryId} />
    </>
  );
}
