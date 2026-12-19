import { useLocalSearchParams } from "expo-router";
import { ItemForm } from "@/components/item-form";
import { Message } from "@/components/message";
import { useItems } from "@/lib/store-data";

export default function EditItem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: items, isLoading } = useItems();
  const item = items?.find((candidate) => candidate.id === id);

  if (item) return <ItemForm key={item.id} item={item} />;
  if (isLoading) return <Message loading />;
  return <Message title="Item not found" text="It may have been deleted on another phone." />;
}
